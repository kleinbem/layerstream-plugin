//! Parent-side isolated GPU worker lifecycle manager, admission semaphore, and idle reaper.

use std::net::SocketAddr;
use std::path::PathBuf;
use std::process::Stdio;
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, AtomicU64, AtomicUsize, Ordering};
use std::time::{Duration, Instant};

use anyhow::{Context, Result, anyhow, bail};
use layerstream_server::{ModelRegistry, ServerConfig};
use parking_lot::{Mutex as StdMutex, RwLock};
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::process::{Child, ChildStdin, Command};
use tokio::sync::{Mutex as AsyncMutex, OwnedMutexGuard, OwnedSemaphorePermit, Semaphore, watch};

use super::spec::{
    WORKER_READY_PREFIX, WORKER_STARTUP_TIMEOUT, WORKER_STOP_GRACE, WorkerModelSpec, WorkerSpec,
    generate_worker_token, kv_cache_type_to_str,
};

pub(crate) struct RunningWorker {
    child: Child,
    stdin: Option<ChildStdin>,
    addr: SocketAddr,
    token: String,
    registry_generation: u64,
}

impl RunningWorker {
    fn is_alive(&mut self) -> bool {
        matches!(self.child.try_wait(), Ok(None))
    }

    fn pid(&self) -> Option<u32> {
        self.child.id()
    }

    async fn stop(mut self) {
        let pid = self.pid();
        // Close stdin first to trigger graceful EOF shutdown inside the worker.
        drop(self.stdin.take());
        match tokio::time::timeout(WORKER_STOP_GRACE, self.child.wait()).await {
            Ok(Ok(_)) => {}
            Ok(Err(err)) => {
                tracing::debug!(?pid, "worker wait returned error: {err}");
            }
            Err(_) => {
                tracing::warn!(
                    ?pid,
                    "layerstream worker did not exit within grace window; sending kill"
                );
                let _ = self.child.kill().await;
                let _ = tokio::time::timeout(Duration::from_secs(2), self.child.wait()).await;
            }
        }
    }
}

pub(crate) struct CoordinatorActivity {
    pub(crate) in_flight: AtomicUsize,
    last_finished: StdMutex<Instant>,
    worker: Arc<AsyncMutex<Option<RunningWorker>>>,
    loaded: Arc<AtomicBool>,
    evict_immediately: bool,
}

pub(crate) struct CoordinatorPermit {
    activity: Arc<CoordinatorActivity>,
    _permit: OwnedSemaphorePermit,
}

impl Drop for CoordinatorPermit {
    fn drop(&mut self) {
        *self.activity.last_finished.lock() = Instant::now();
        let prev = self.activity.in_flight.fetch_sub(1, Ordering::SeqCst);
        if prev == 1 && self.activity.evict_immediately {
            // If the last admitted request ends without synchronous eviction (e.g. cancelled
            // before acquiring the worker lock), ensure zero-timeout mode still stops the worker.
            if let Ok(mut guard) = self.activity.worker.clone().try_lock_owned() {
                if guard.is_some()
                    && let Ok(handle) = tokio::runtime::Handle::try_current()
                {
                    let loaded = self.activity.loaded.clone();
                    handle.spawn(async move {
                        stop_worker_locked(&mut guard, &loaded).await;
                    });
                }
            } else if let Ok(handle) = tokio::runtime::Handle::try_current() {
                let activity = self.activity.clone();
                handle.spawn(async move {
                    let mut guard = activity.worker.clone().lock_owned().await;
                    if activity.in_flight.load(Ordering::SeqCst) == 0 {
                        stop_worker_locked(&mut guard, &activity.loaded).await;
                    }
                });
            }
        }
    }
}

pub(crate) struct DropAbort(pub(crate) Option<tokio::task::JoinHandle<()>>);

impl Drop for DropAbort {
    fn drop(&mut self) {
        if let Some(handle) = self.0.take() {
            handle.abort();
        }
    }
}

/// Parent HTTP coordinator that serves `/health`, `/v1/models`, and `/v1/unload`
/// with 0 MB GPU memory and lazily spawns an isolated `_worker` subprocess on
/// inference requests.
#[derive(Clone)]
pub struct WorkerCoordinator {
    pub(crate) config: Arc<ServerConfig>,
    pub(crate) registry: Arc<RwLock<ModelRegistry>>,
    registry_generation: Arc<AtomicU64>,
    loading: Arc<RwLock<(Option<String>, Option<String>)>>,
    pub(crate) shutdown: Arc<AtomicBool>,
    shutdown_tx: watch::Sender<bool>,
    pub(crate) worker: Arc<AsyncMutex<Option<RunningWorker>>>,
    pub(crate) loaded: Arc<AtomicBool>,
    requests_total: Arc<AtomicU64>,
    admission: Arc<Semaphore>,
    pub(crate) activity: Arc<CoordinatorActivity>,
    worker_exe: Arc<PathBuf>,
    #[cfg(test)]
    pub(crate) worker_args: Arc<Vec<String>>,
    #[cfg(test)]
    pub(crate) worker_env: Arc<Vec<(String, String)>>,
}

impl WorkerCoordinator {
    pub fn new(config: ServerConfig) -> Result<Self> {
        let worker_exe = std::env::current_exe()
            .context("resolve current executable path for isolated worker")?;
        Ok(Self::with_worker_exe(config, worker_exe))
    }

    pub fn with_worker_exe(config: ServerConfig, worker_exe: PathBuf) -> Self {
        let registry = Arc::new(RwLock::new(config.registry.clone()));
        let max_queued = config.max_queued_requests.max(1);
        let (shutdown_tx, _) = watch::channel(false);
        let worker = Arc::new(AsyncMutex::new(None));
        let loaded = Arc::new(AtomicBool::new(false));
        let evict_immediately = config.idle_timeout.is_zero();
        Self {
            config: Arc::new(config),
            registry,
            registry_generation: Arc::new(AtomicU64::new(0)),
            loading: Arc::new(RwLock::new((None, None))),
            shutdown: Arc::new(AtomicBool::new(false)),
            shutdown_tx,
            worker: worker.clone(),
            loaded: loaded.clone(),
            requests_total: Arc::new(AtomicU64::new(0)),
            admission: Arc::new(Semaphore::new(max_queued)),
            activity: Arc::new(CoordinatorActivity {
                in_flight: AtomicUsize::new(0),
                last_finished: StdMutex::new(Instant::now()),
                worker,
                loaded,
                evict_immediately,
            }),
            worker_exe: Arc::new(worker_exe),
            #[cfg(test)]
            worker_args: Arc::new(vec!["_worker".to_string()]),
            #[cfg(test)]
            worker_env: Arc::new(Vec::new()),
        }
    }

    pub fn is_loaded(&self) -> bool {
        self.loaded.load(Ordering::SeqCst)
    }

    pub fn requests_total(&self) -> u64 {
        self.requests_total.load(Ordering::Relaxed)
    }

    pub fn worker_pid(&self) -> Option<u32> {
        self.worker
            .try_lock()
            .ok()
            .and_then(|guard| guard.as_ref().and_then(RunningWorker::pid))
    }

    pub fn config(&self) -> &ServerConfig {
        &self.config
    }

    pub fn model_count(&self) -> usize {
        self.registry.read().len()
    }

    pub fn registry_snapshot(&self) -> ModelRegistry {
        self.registry.read().clone()
    }

    pub fn set_registry(&self, new_registry: ModelRegistry) {
        *self.registry.write() = new_registry;
        self.registry_generation.fetch_add(1, Ordering::SeqCst);
    }

    pub fn set_loading_status(&self, status: Option<String>) {
        self.loading.write().0 = status;
    }

    pub fn set_loading_failed(&self, err: String) {
        tracing::error!(error = %err, "background model loading failed");
        let mut guard = self.loading.write();
        guard.1 = Some(err);
        guard.0 = None;
    }

    pub fn loading_snapshot(&self) -> (Option<String>, Option<String>) {
        self.loading.read().clone()
    }

    pub fn request_shutdown(&self) {
        self.shutdown.store(true, Ordering::SeqCst);
        let _ = self.shutdown_tx.send(true);
    }

    pub(crate) async fn wait_shutdown(&self) {
        let mut rx = self.shutdown_tx.subscribe();
        if self.shutdown.load(Ordering::SeqCst) {
            return;
        }
        let _ = rx.wait_for(|&shutting_down| shutting_down).await;
    }

    /// Cancels any active proxy request and terminates + reaps the worker subprocess.
    pub async fn shutdown_cleanly(&self) {
        self.request_shutdown();
        if let Ok(mut guard) =
            tokio::time::timeout(Duration::from_secs(2), self.worker.clone().lock_owned()).await
        {
            stop_worker_locked(&mut guard, &self.loaded).await;
        }
    }

    /// Explicitly evicts any running worker subprocess once exclusive access is acquired.
    pub async fn evict_now(&self) -> bool {
        let mut guard = self.worker.clone().lock_owned().await;
        stop_worker_locked(&mut guard, &self.loaded).await
    }

    pub(crate) fn try_acquire_admission(&self) -> Result<CoordinatorPermit> {
        let permit = self
            .admission
            .clone()
            .try_acquire_owned()
            .map_err(|_| anyhow!("layerstream request queue is full"))?;
        self.activity.in_flight.fetch_add(1, Ordering::SeqCst);
        self.requests_total.fetch_add(1, Ordering::Relaxed);
        Ok(CoordinatorPermit {
            activity: self.activity.clone(),
            _permit: permit,
        })
    }

    pub fn spawn_reaper(&self) -> Option<tokio::task::JoinHandle<()>> {
        if self.config.idle_timeout.is_zero() {
            return None;
        }
        let state = self.clone();
        let tick = (self.config.idle_timeout / 2)
            .clamp(Duration::from_millis(200), Duration::from_secs(5));
        Some(tokio::spawn(async move {
            let mut interval = tokio::time::interval(tick);
            loop {
                interval.tick().await;
                if state.shutdown.load(Ordering::Relaxed) {
                    break;
                }
                if state.evict_idle_if_due(Instant::now()).await {
                    tracing::info!(
                        "terminated idle layerstream worker (0 MB VRAM/UMA and 0 MB GPU driver context)"
                    );
                }
            }
        }))
    }

    async fn evict_idle_if_due(&self, now: Instant) -> bool {
        let Ok(mut guard) = self.worker.clone().try_lock_owned() else {
            return false;
        };
        if guard.is_none() || self.activity.in_flight.load(Ordering::SeqCst) != 0 {
            return false;
        }
        let expired = now.saturating_duration_since(*self.activity.last_finished.lock())
            >= self.config.idle_timeout;
        if !expired {
            return false;
        }
        stop_worker_locked(&mut guard, &self.loaded).await
    }

    pub(crate) fn build_worker_spec(&self, token: String) -> Result<(WorkerSpec, u64)> {
        let generation = self.registry_generation.load(Ordering::SeqCst);
        let models: Vec<WorkerModelSpec> = self
            .registry
            .read()
            .list()
            .into_iter()
            .map(|entry| WorkerModelSpec {
                id: entry.id.clone(),
                path: entry.path.clone(),
                draft_path: entry.draft_path.clone(),
            })
            .collect();
        let spec = WorkerSpec {
            models,
            n_ctx: self.config.n_ctx,
            n_batch: self.config.n_batch,
            n_threads: self.config.n_threads,
            resident_layers: self.config.resident_layers,
            vram_budget_bytes: self.config.vram_budget_bytes,
            vram_budget_auto: self.config.vram_budget_auto,
            kv_cache_type: kv_cache_type_to_str(self.config.kv_cache_type).to_string(),
            use_gpu: self.config.use_gpu,
            allow_slow: self.config.allow_slow,
            prefer_direct_io: self.config.prefer_direct_io,
            cpu_embeddings: self.config.cpu_embeddings,
            cpu_head: self.config.cpu_head,
            stream_head: self.config.stream_head,
            moe_active_streaming: self.config.moe_active_streaming,
            io_threads: self.config.io_threads,
            expert_cache_bytes: self.config.expert_cache_bytes,
            enable_ngram_speculation: self.config.enable_ngram_speculation,
            max_draft_tokens: self.config.max_draft_tokens,
            max_queued_requests: self.config.max_queued_requests,
            worker_token: token,
        };
        Ok((spec, generation))
    }

    pub(crate) async fn ensure_worker(
        &self,
        guard: &mut OwnedMutexGuard<Option<RunningWorker>>,
    ) -> Result<(SocketAddr, String)> {
        let current_gen = self.registry_generation.load(Ordering::SeqCst);
        if let Some(existing) = guard.as_mut() {
            if existing.is_alive() && existing.registry_generation == current_gen {
                return Ok((existing.addr, existing.token.clone()));
            }
            stop_worker_locked(guard, &self.loaded).await;
        }

        let worker = self.spawn_worker().await?;
        self.loaded.store(true, Ordering::SeqCst);
        let running = guard.insert(worker);
        Ok((running.addr, running.token.clone()))
    }

    async fn spawn_worker(&self) -> Result<RunningWorker> {
        let token = generate_worker_token()?;
        let (spec, generation) = self.build_worker_spec(token.clone())?;
        let mut spec_json = serde_json::to_string(&spec).context("serialize worker spec")?;
        spec_json.push('\n');

        let mut cmd = Command::new(self.worker_exe.as_ref());
        #[cfg(not(test))]
        cmd.arg("_worker");
        #[cfg(test)]
        {
            cmd.args(self.worker_args.as_ref());
            for (k, v) in self.worker_env.as_ref() {
                cmd.env(k, v);
            }
        }
        cmd.stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::inherit())
            .kill_on_drop(true);

        let mut child = cmd.spawn().with_context(|| {
            format!(
                "spawn isolated layerstream worker ({})",
                self.worker_exe.display()
            )
        })?;
        let mut stdin = child.stdin.take().context("capture worker stdin")?;
        let stdout = child.stdout.take().context("capture worker stdout")?;

        stdin
            .write_all(spec_json.as_bytes())
            .await
            .context("write spec to worker stdin")?;
        stdin.flush().await.context("flush worker stdin")?;

        let mut reader = BufReader::new(stdout);
        let mut ready_line = String::new();
        let read_res = tokio::time::timeout(WORKER_STARTUP_TIMEOUT, async {
            loop {
                ready_line.clear();
                let n = reader.read_line(&mut ready_line).await?;
                if n == 0 {
                    bail!("layerstream worker exited before becoming ready");
                }
                if let Some(url) = ready_line.trim().strip_prefix(WORKER_READY_PREFIX) {
                    let addr_str = url
                        .strip_prefix("http://")
                        .ok_or_else(|| anyhow!("unexpected worker ready URL: {url}"))?;
                    let addr: SocketAddr = addr_str
                        .parse()
                        .with_context(|| format!("parse worker ready socket addr '{addr_str}'"))?;
                    return Ok(addr);
                }
            }
        })
        .await;

        let addr = match read_res {
            Ok(Ok(addr)) => addr,
            Ok(Err(err)) => {
                drop(stdin);
                let _ = child.kill().await;
                let _ = child.wait().await;
                return Err(err);
            }
            Err(_) => {
                drop(stdin);
                let _ = child.kill().await;
                let _ = child.wait().await;
                bail!(
                    "layerstream worker did not become ready within {}s",
                    WORKER_STARTUP_TIMEOUT.as_secs()
                );
            }
        };

        // Keep draining worker stdout in the background so stray library prints never trigger SIGPIPE.
        tokio::spawn(async move {
            let mut line = String::new();
            while let Ok(n) = reader.read_line(&mut line).await {
                if n == 0 {
                    break;
                }
                let trimmed = line.trim();
                if !trimmed.is_empty() {
                    tracing::debug!(worker_stdout = %trimmed, "layerstream worker stdout");
                }
                line.clear();
            }
        });

        tracing::info!(
            pid = ?child.id(),
            addr = %addr,
            "spawned isolated layerstream GPU worker"
        );

        Ok(RunningWorker {
            child,
            stdin: Some(stdin),
            addr,
            token,
            registry_generation: generation,
        })
    }
}

pub(crate) async fn stop_worker_locked(
    guard: &mut OwnedMutexGuard<Option<RunningWorker>>,
    loaded: &AtomicBool,
) -> bool {
    struct ClearLoadedOnDrop<'a>(&'a AtomicBool);
    impl Drop for ClearLoadedOnDrop<'_> {
        fn drop(&mut self) {
            self.0.store(false, Ordering::SeqCst);
        }
    }

    let Some(worker) = guard.take() else {
        loaded.store(false, Ordering::SeqCst);
        return false;
    };
    let _clear_guard = ClearLoadedOnDrop(loaded);
    let pid = worker.pid();
    worker.stop().await;
    tracing::debug!(?pid, "reaped isolated layerstream GPU worker");
    true
}
