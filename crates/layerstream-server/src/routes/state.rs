//! Server configuration, model residency state, request cancellation guards, and time/seed helpers.

use std::sync::Arc;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use anyhow::{Result, bail};
use layerstream_core::{
    DraftModelProposer, EngineConfig, GenerateSummary, KvCacheType, Residency, StreamEngine,
};
use parking_lot::{Mutex as StdMutex, RwLock};
use serde::{Deserialize, Serialize};

use crate::registry::{ModelEntry, ModelRegistry};

static SEED_COUNTER: AtomicU64 = AtomicU64::new(1);

pub(crate) fn next_random_seed() -> u32 {
    let n = SEED_COUNTER.fetch_add(1, Ordering::Relaxed);
    let mut x = (unix_now_nanos() as u64)
        ^ n.wrapping_mul(0x9E37_79B9_7F4A_7C15)
        ^ (std::process::id() as u64).wrapping_mul(0xBF58_476D_1CE4_E5B9);
    // SplitMix64 finalizer for well-distributed per-request seeds.
    x = (x ^ (x >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
    x = (x ^ (x >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
    x ^= x >> 31;
    (x as u32) ^ ((x >> 32) as u32)
}

pub(crate) fn unix_now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs()
}

pub(crate) fn unix_now_nanos() -> u128 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_nanos()
}

#[derive(Debug, Deserialize)]
#[serde(untagged)]
pub(crate) enum StopSpec {
    Single(String),
    Many(Vec<String>),
}

impl StopSpec {
    pub(crate) fn into_vec(self) -> Vec<String> {
        match self {
            Self::Single(s) => vec![s],
            Self::Many(v) => v,
        }
    }
}

pub const MIN_STREAMING_STORAGE_MIB_S: f64 = 150.0;
pub const OVERSIZE_GUARD_BYTES: u64 = 1024 * 1024 * 1024; // 1 GiB
pub const VRAM_FIT_HEADROOM_BYTES: u64 = 768 * 1024 * 1024; // 768 MiB

/// Evaluates whether an oversized model (`>= 1 GiB`) that does not fit in free GPU memory
/// should warn or fail closed on slow storage (`< 150 MiB/s`).
///
/// Returns `Ok(None)` when storage is fast enough or the model fits in VRAM / is not GPU-streamed,
/// `Ok(Some(warning))` when `allow_slow` is set or `gpu_probe_skipped` is true (GPU-free parent
/// preflight), and `Err(...)` otherwise when the model does not fit in VRAM, storage is slow, and
/// `--allow-slow` was not passed.
pub fn evaluate_slow_storage_guard(
    model_id: &str,
    size_bytes: u64,
    use_gpu: bool,
    allow_slow: bool,
    gpu_mem: Option<(u64, u64)>,
    gpu_probe_skipped: bool,
    measured_mib_s: Option<f64>,
) -> Result<Option<String>> {
    let fits_in_vram = gpu_mem
        .map(|(free_b, _)| size_bytes.saturating_add(VRAM_FIT_HEADROOM_BYTES) < free_b)
        .unwrap_or(false);
    let is_oversize = size_bytes >= OVERSIZE_GUARD_BYTES && !fits_in_vram;
    let Some(mib_s) = measured_mib_s else {
        return Ok(None);
    };
    if !(is_oversize && use_gpu && mib_s > 0.0 && mib_s < MIN_STREAMING_STORAGE_MIB_S) {
        return Ok(None);
    }
    let size_gib = size_bytes as f64 / (1024.0 * 1024.0 * 1024.0);
    let msg = format!(
        "storage for '{model_id}' ({size_gib:.1} GiB) measured only {mib_s:.0} MiB/s \
         (minimum recommended {MIN_STREAMING_STORAGE_MIB_S:.0} MiB/s NVMe; \
         estimated decode would be <0.02 tok/s). Move the GGUF to local NVMe \
         or pass --allow-slow for offline batch use."
    );
    if allow_slow || gpu_probe_skipped {
        Ok(Some(msg))
    } else {
        bail!("{msg}");
    }
}

#[derive(Debug, Clone)]
#[expect(
    clippy::struct_excessive_bools,
    reason = "public server config struct mirrors CLI flags"
)]
pub struct ServerConfig {
    pub registry: ModelRegistry,
    pub n_ctx: u32,
    pub n_batch: u32,
    pub n_threads: u32,
    pub resident_layers: Option<u32>,
    pub vram_budget_bytes: u64,
    pub vram_budget_auto: bool,
    pub kv_cache_type: KvCacheType,
    pub use_gpu: bool,
    pub allow_slow: bool,
    pub prefer_direct_io: bool,
    pub cpu_embeddings: bool,
    pub cpu_head: bool,
    pub stream_head: bool,
    pub moe_active_streaming: bool,
    pub io_threads: Option<usize>,
    pub expert_cache_bytes: Option<usize>,
    pub idle_timeout: Duration,
    pub enable_ngram_speculation: bool,
    pub max_draft_tokens: usize,
    pub max_queued_requests: usize,
}

pub struct LoadedPair {
    pub target: StreamEngine,
    pub draft: Option<DraftModelProposer>,
}

/// Snapshot of cumulative request count and most recent completed inference metrics.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct InferenceTelemetry {
    pub requests_total: u64,
    pub last_model_id: Option<String>,
    pub last_prompt_tokens: usize,
    pub last_completion_tokens: usize,
    pub last_elapsed_secs: f64,
    pub last_decode_tok_s: f64,
    pub last_io_mib_s: f64,
    pub last_resident_layers: u32,
    pub last_total_layers: u32,
    pub last_finish_reason: Option<String>,
    pub last_updated_unix_secs: Option<u64>,
}

/// Formats LayerStream runtime gauges/counters in Prometheus text exposition format (`0.0.4`).
pub fn format_prometheus_metrics(
    loaded: bool,
    models_registered: usize,
    worker_isolated: bool,
    telemetry: &InferenceTelemetry,
) -> String {
    format!(
        "# HELP layerstream_model_loaded Whether a model/worker is currently resident (1) or at 0 MB idle VRAM (0).\n\
         # TYPE layerstream_model_loaded gauge\n\
         layerstream_model_loaded {}\n\
         # HELP layerstream_models_registered Number of models currently registered.\n\
         # TYPE layerstream_models_registered gauge\n\
         layerstream_models_registered {}\n\
         # HELP layerstream_worker_isolated Whether isolated GPU worker mode is active (1) or in-process (0).\n\
         # TYPE layerstream_worker_isolated gauge\n\
         layerstream_worker_isolated {}\n\
         # HELP layerstream_requests_total Total completed inference requests served.\n\
         # TYPE layerstream_requests_total counter\n\
         layerstream_requests_total {}\n\
         # HELP layerstream_last_decode_tok_s Tokens per second of the most recent completed generation.\n\
         # TYPE layerstream_last_decode_tok_s gauge\n\
         layerstream_last_decode_tok_s {:.4}\n\
         # HELP layerstream_last_io_mib_s Sustained NVMe streaming throughput (MiB/s) of the loaded engine.\n\
         # TYPE layerstream_last_io_mib_s gauge\n\
         layerstream_last_io_mib_s {:.2}\n\
         # HELP layerstream_resident_layers GPU-resident layers in the most recent loaded engine.\n\
         # TYPE layerstream_resident_layers gauge\n\
         layerstream_resident_layers {}\n\
         # HELP layerstream_total_layers Total transformer layers in the most recent loaded engine.\n\
         # TYPE layerstream_total_layers gauge\n\
         layerstream_total_layers {}\n",
        u8::from(loaded),
        models_registered,
        u8::from(worker_isolated),
        telemetry.requests_total,
        telemetry.last_decode_tok_s,
        telemetry.last_io_mib_s,
        telemetry.last_resident_layers,
        telemetry.last_total_layers,
    )
}

#[derive(Clone)]
pub struct AppState {
    pub config: Arc<ServerConfig>,
    pub registry: Arc<RwLock<ModelRegistry>>,
    loading: Arc<RwLock<(Option<String>, Option<String>)>>,
    pub residency: Arc<Residency<LoadedPair>>,
    pub shutdown: Arc<AtomicBool>,
    shutdown_tx: tokio::sync::watch::Sender<bool>,
    active_cancel: Arc<StdMutex<Option<Arc<AtomicBool>>>>,
    telemetry: Arc<StdMutex<InferenceTelemetry>>,
}

impl AppState {
    pub fn new(config: ServerConfig) -> Self {
        let registry = Arc::new(RwLock::new(config.registry.clone()));
        let residency = Arc::new(Residency::new(
            config.idle_timeout,
            config.max_queued_requests.max(1),
        ));
        let (shutdown_tx, _) = tokio::sync::watch::channel(false);
        Self {
            config: Arc::new(config),
            registry,
            loading: Arc::new(RwLock::new((None, None))),
            residency,
            shutdown: Arc::new(AtomicBool::new(false)),
            shutdown_tx,
            active_cancel: Arc::new(StdMutex::new(None)),
            telemetry: Arc::new(StdMutex::new(InferenceTelemetry::default())),
        }
    }

    pub fn telemetry_snapshot(&self) -> InferenceTelemetry {
        self.telemetry.lock().clone()
    }

    pub(crate) fn record_inference(
        &self,
        model_id: &str,
        summary: &GenerateSummary,
        elapsed: Duration,
        engine: &StreamEngine,
    ) {
        let eng_stats = engine.stats();
        let io = engine.io_stats();
        let io_mib_s = if io.pread_us > 0 {
            (io.bytes_read as f64 / (1024.0 * 1024.0)) / (io.pread_us as f64 / 1_000_000.0)
        } else {
            0.0
        };
        self.record_inference_metrics(
            model_id,
            summary.prompt_tokens,
            summary.completion_tokens,
            elapsed.as_secs_f64(),
            io_mib_s,
            eng_stats.resident_layers,
            eng_stats.n_layers,
            &summary.finish_reason,
        );
    }

    #[expect(
        clippy::too_many_arguments,
        reason = "internal helper records flat telemetry snapshot fields"
    )]
    pub(crate) fn record_inference_metrics(
        &self,
        model_id: &str,
        prompt_tokens: usize,
        completion_tokens: usize,
        elapsed_secs: f64,
        io_mib_s: f64,
        resident_layers: u32,
        total_layers: u32,
        finish_reason: &str,
    ) {
        let decode_tok_s = if elapsed_secs > 1e-6 && completion_tokens > 0 {
            completion_tokens as f64 / elapsed_secs
        } else {
            0.0
        };
        let mut t = self.telemetry.lock();
        t.requests_total = t.requests_total.saturating_add(1);
        t.last_model_id = Some(model_id.to_string());
        t.last_prompt_tokens = prompt_tokens;
        t.last_completion_tokens = completion_tokens;
        t.last_elapsed_secs = elapsed_secs;
        t.last_decode_tok_s = decode_tok_s;
        t.last_io_mib_s = io_mib_s;
        t.last_resident_layers = resident_layers;
        t.last_total_layers = total_layers;
        t.last_finish_reason = Some(finish_reason.to_string());
        t.last_updated_unix_secs = Some(unix_now());
    }

    pub fn request_shutdown(&self) {
        self.shutdown.store(true, Ordering::SeqCst);
        let _ = self.shutdown_tx.send_replace(true);
        if let Some(flag) = self.active_cancel.lock().as_ref() {
            flag.store(true, Ordering::SeqCst);
        }
    }

    pub(crate) fn subscribe_shutdown(&self) -> tokio::sync::watch::Receiver<bool> {
        self.shutdown_tx.subscribe()
    }

    pub fn model_count(&self) -> usize {
        self.registry.read().len()
    }

    pub fn registry_snapshot(&self) -> ModelRegistry {
        self.registry.read().clone()
    }

    pub fn set_registry(&self, new_registry: ModelRegistry) {
        *self.registry.write() = new_registry;
    }

    pub fn update_registry<T>(&self, f: impl FnOnce(&mut ModelRegistry) -> T) -> T {
        let mut guard = self.registry.write();
        f(&mut guard)
    }

    pub fn set_loading_status(&self, status: Option<String>) {
        self.loading.write().0 = status;
    }

    pub fn set_loading_error(&self, err: Option<String>) {
        self.loading.write().1 = err;
    }

    /// Atomically publishes a background pull failure and clears `loading_status` under
    /// a single lock so concurrent readers never observe neither status nor error.
    pub fn set_loading_failed(&self, err: String) {
        tracing::error!(error = %err, "background model loading failed");
        let mut guard = self.loading.write();
        guard.1 = Some(err);
        guard.0 = None;
    }

    /// Reads `(loading_status, loading_error)` as a single atomic snapshot.
    pub fn loading_snapshot(&self) -> (Option<String>, Option<String>) {
        self.loading.read().clone()
    }

    pub fn loading_status(&self) -> Option<String> {
        self.loading.read().0.clone()
    }

    pub fn loading_error(&self) -> Option<String> {
        self.loading.read().1.clone()
    }

    pub(crate) fn register_active_cancel(&self, flag: Arc<AtomicBool>) -> ActiveCancelGuard {
        let mut guard = self.active_cancel.lock();
        if self.shutdown.load(Ordering::SeqCst) {
            flag.store(true, Ordering::SeqCst);
        }
        *guard = Some(flag.clone());
        drop(guard);
        ActiveCancelGuard {
            slot: self.active_cancel.clone(),
            flag,
        }
    }

    pub fn spawn_reaper(&self) -> Option<tokio::task::JoinHandle<()>> {
        if self.config.idle_timeout.is_zero() {
            return None;
        }
        let residency = self.residency.clone();
        let shutdown = self.shutdown.clone();
        Some(tokio::spawn(async move {
            let mut interval = tokio::time::interval(Duration::from_secs(5));
            loop {
                interval.tick().await;
                if shutdown.load(Ordering::Relaxed) {
                    break;
                }
                if residency.evict_idle(Instant::now()) {
                    tracing::info!(
                        "evicted idle layerstream model (0 MB model/KV weights; driver context only)"
                    );
                }
            }
        }))
    }

    pub(crate) fn enforce_slow_storage_for_entry<G, S>(
        &self,
        entry: &ModelEntry,
        probe_gpu: G,
        probe_storage: S,
    ) -> Result<Option<(u64, u64)>>
    where
        G: FnOnce(bool) -> Option<(u64, u64)>,
        S: FnOnce(&std::path::Path, bool) -> Option<f64>,
    {
        let needs_slow_check = self.config.use_gpu
            && !self.config.allow_slow
            && entry.meta.total_file_bytes >= OVERSIZE_GUARD_BYTES;
        let gpu_mem = if self.config.use_gpu && (needs_slow_check || entry.draft_path.is_some()) {
            probe_gpu(true)
        } else {
            None
        };
        let fits_in_vram = gpu_mem
            .map(|(free_b, _)| {
                entry
                    .meta
                    .total_file_bytes
                    .saturating_add(VRAM_FIT_HEADROOM_BYTES)
                    < free_b
            })
            .unwrap_or(false);
        if needs_slow_check && !fits_in_vram {
            let mib_s = probe_storage(&entry.path, self.config.prefer_direct_io);
            evaluate_slow_storage_guard(
                &entry.id,
                entry.meta.total_file_bytes,
                self.config.use_gpu,
                self.config.allow_slow,
                gpu_mem,
                false,
                mib_s,
            )?;
        }
        Ok(gpu_mem)
    }

    pub(crate) fn load_pair(&self, entry: &ModelEntry) -> Result<LoadedPair> {
        let gpu_mem = self.enforce_slow_storage_for_entry(
            entry,
            StreamEngine::probe_gpu_memory,
            |path, prefer_direct| {
                layerstream_core::io_reader::probe_storage_mib_per_s(path, prefer_direct)
                    .ok()
                    .map(|(mib_s, _)| mib_s)
            },
        )?;
        let mut cfg = EngineConfig::streaming(&entry.path);
        cfg.n_ctx = self.config.n_ctx;
        cfg.n_batch = self.config.n_batch;
        cfg.n_threads = self.config.n_threads;
        cfg.resident_layers = self.config.resident_layers;
        cfg.vram_budget_auto = self.config.vram_budget_auto;
        let draft_reserve = entry.draft_path.as_ref().map_or(0, |draft_path| {
            layerstream_core::estimate_draft_vram_reserve_bytes(
                draft_path,
                self.config.n_ctx,
                self.config.kv_cache_type,
            )
        });
        if let Some(draft_path) = &entry.draft_path
            && let Some((free_b, _)) = gpu_mem
            && draft_reserve * 10 > free_b * 3
        {
            tracing::warn!(
                draft = %draft_path.display(),
                draft_mib = draft_reserve / (1024 * 1024),
                free_vram_mib = free_b / (1024 * 1024),
                "draft model uses >30% of available GPU memory; consider a smaller ~0.5B draft GGUF so more target layers stay resident"
            );
        }
        cfg.vram_budget_bytes = layerstream_core::resolve_target_vram_budget(
            self.config.vram_budget_bytes,
            self.config.vram_budget_auto,
            draft_reserve,
        )?;
        cfg.kv_cache_type = self.config.kv_cache_type;
        cfg.use_gpu = self.config.use_gpu;
        cfg.prefer_direct_io = self.config.prefer_direct_io;
        cfg.cpu_embeddings = self.config.cpu_embeddings;
        cfg.cpu_head = self.config.cpu_head;
        cfg.stream_head = self.config.stream_head;
        cfg.moe_active_streaming = self.config.moe_active_streaming;
        cfg.io_threads = self.config.io_threads;
        cfg.expert_cache_bytes = self.config.expert_cache_bytes;

        let target = StreamEngine::open(&cfg)?;
        let draft = match &entry.draft_path {
            Some(draft_path) => {
                let mut dcfg = EngineConfig::reference(draft_path);
                dcfg.n_ctx = self.config.n_ctx;
                dcfg.n_batch = self.config.n_batch;
                dcfg.n_threads = self.config.n_threads;
                dcfg.kv_cache_type = self.config.kv_cache_type;
                dcfg.use_gpu = self.config.use_gpu;
                let proposer = DraftModelProposer::open(dcfg, self.config.max_draft_tokens)?;
                if let Err(reason) = target.check_draft_compatible(proposer.engine()) {
                    bail!(
                        "incompatible --draft-model {} for {}: {reason}",
                        draft_path.display(),
                        entry.id
                    );
                }
                Some(proposer)
            }
            None => None,
        };

        let stats = target.stats();
        tracing::info!(
            model = %entry.id,
            n_layers = stats.n_layers,
            resident_layers = stats.resident_layers,
            streamed_layers = stats.streamed_layers,
            resident_mb = stats.resident_bytes / (1024 * 1024),
            cpu_resident_mb = stats.cpu_resident_bytes / (1024 * 1024),
            slot_mb = stats.slot_bytes / (1024 * 1024),
            expert_slot_mb = stats.expert_slot_bytes / (1024 * 1024),
            head_streamed = stats.head_streamed,
            moe_layers = stats.moe_layers,
            moe_active_streaming = stats.moe_active_streaming,
            uma_zero_copy = stats.is_uma_zero_copy,
            unified_memory = stats.is_unified_memory,
            gpu = stats.using_gpu,
            can_speculate = stats.can_speculate,
            "loaded layerstream model"
        );
        Ok(LoadedPair { target, draft })
    }
}

pub(crate) struct ActiveCancelGuard {
    slot: Arc<StdMutex<Option<Arc<AtomicBool>>>>,
    flag: Arc<AtomicBool>,
}

impl Drop for ActiveCancelGuard {
    fn drop(&mut self) {
        let mut guard = self.slot.lock();
        if guard.as_ref().is_some_and(|f| Arc::ptr_eq(f, &self.flag)) {
            *guard = None;
        }
    }
}

pub(crate) struct CancelOnDrop(pub(crate) Arc<AtomicBool>);

impl Drop for CancelOnDrop {
    fn drop(&mut self) {
        self.0.store(true, Ordering::SeqCst);
    }
}

pub(crate) fn residency_key(entry: &ModelEntry) -> String {
    match entry.draft_path.as_deref() {
        Some(draft) => format!(
            "{}\0{}\0{}",
            entry.id,
            entry.path.display(),
            draft.display()
        ),
        None => format!("{}\0{}\0", entry.id, entry.path.display()),
    }
}
