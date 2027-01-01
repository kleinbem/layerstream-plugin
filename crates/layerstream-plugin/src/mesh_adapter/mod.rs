//! Native Mesh-LLM v3 plugin adapter hosting `layerstream-server` on an ephemeral
//! loopback port (0 MB VRAM/UMA and 0 MB GPU driver context while idle via
//! on-demand worker isolation, or opt-in `--in-process` mode), plus typed operations,
//! `config_schema`, `plugin_status.v1`, and the Svelte 5 Web UI bundle manifest.

pub mod args;
pub mod cache;
#[cfg(test)]
mod contract_fixtures_test;
pub mod manifest;
mod ops;
mod telemetry;

use std::path::PathBuf;
use std::sync::Arc;
use std::time::Duration;

use anyhow::{Context, Result};
use layerstream_server::{
    AppState, InferenceTelemetry, ModelRegistry, ServerConfig, serve_with_state,
};
use mesh_llm_plugin::models::ASSET_CAPABILITY;
use mesh_llm_plugin::{
    PROTOCOL_VERSION, PluginError, PluginMetadata, PluginRuntime, PluginStartupPolicy,
    SimplePlugin, host_capabilities, plugin_server_info,
};
use tokio::net::TcpListener;
use tokio::sync::{Mutex, oneshot};
use tokio::task::JoinHandle;

use crate::config::DeferredPullPlan;
use crate::managed_models::{ManagedModelPlan, prepare_managed_models};
use crate::worker::{WorkerCoordinator, serve_with_coordinator};

use args::NegotiatedCaps;
use manifest::build_manifest;
use ops::build_operation_router;
use telemetry::{StatusPublisherHandle, spawn_status_publisher};

pub const VERSION: &str = env!("CARGO_PKG_VERSION");
const DEFAULT_PLUGIN_NAME: &str = "layerstream";

#[derive(Debug, Clone)]
pub struct ManagedStartupConfig {
    pub plans: Vec<ManagedModelPlan>,
    pub config_error: Option<String>,
    pub default_draft_model: Option<String>,
    pub cache_root: PathBuf,
    pub use_gpu: bool,
    pub allow_slow: bool,
}

impl Default for ManagedStartupConfig {
    fn default() -> Self {
        Self {
            plans: Vec::new(),
            config_error: None,
            default_draft_model: None,
            cache_root: layerstream_core::hf::default_cache_dir(),
            use_gpu: false,
            allow_slow: false,
        }
    }
}

#[derive(Clone)]
pub enum BackendHandle {
    Isolated(WorkerCoordinator),
    InProcess(AppState),
}

impl BackendHandle {
    pub(crate) fn is_isolated(&self) -> bool {
        matches!(self, Self::Isolated(_))
    }

    pub(crate) fn config(&self) -> &ServerConfig {
        match self {
            Self::Isolated(c) => c.config(),
            Self::InProcess(s) => &s.config,
        }
    }

    pub(crate) fn worker_pid(&self) -> Option<u32> {
        match self {
            Self::Isolated(c) => c.worker_pid(),
            Self::InProcess(_) => None,
        }
    }

    pub(crate) fn telemetry_snapshot(&self) -> InferenceTelemetry {
        match self {
            Self::Isolated(c) => InferenceTelemetry {
                requests_total: c.requests_total(),
                ..InferenceTelemetry::default()
            },
            Self::InProcess(s) => s.telemetry_snapshot(),
        }
    }

    pub(crate) async fn evict_now(&self) -> bool {
        match self {
            Self::Isolated(c) => c.evict_now().await,
            Self::InProcess(s) => s.residency.evict_now().await,
        }
    }

    fn model_count(&self) -> usize {
        match self {
            Self::Isolated(c) => c.model_count(),
            Self::InProcess(s) => s.model_count(),
        }
    }

    fn is_loaded(&self) -> bool {
        match self {
            Self::Isolated(c) => c.is_loaded(),
            Self::InProcess(s) => s.residency.is_loaded(),
        }
    }

    fn registry_snapshot(&self) -> ModelRegistry {
        match self {
            Self::Isolated(c) => c.registry_snapshot(),
            Self::InProcess(s) => s.registry_snapshot(),
        }
    }

    fn set_registry(&self, registry: ModelRegistry) {
        match self {
            Self::Isolated(c) => c.set_registry(registry),
            Self::InProcess(s) => s.set_registry(registry),
        }
    }

    fn set_loading_status(&self, status: Option<String>) {
        match self {
            Self::Isolated(c) => c.set_loading_status(status),
            Self::InProcess(s) => s.set_loading_status(status),
        }
    }

    fn set_loading_failed(&self, err: String) {
        match self {
            Self::Isolated(c) => c.set_loading_failed(err),
            Self::InProcess(s) => s.set_loading_failed(err),
        }
    }

    fn loading_snapshot(&self) -> (Option<String>, Option<String>) {
        match self {
            Self::Isolated(c) => c.loading_snapshot(),
            Self::InProcess(s) => s.loading_snapshot(),
        }
    }

    async fn shutdown_cleanly(&self) {
        match self {
            Self::Isolated(c) => c.shutdown_cleanly().await,
            Self::InProcess(s) => s.request_shutdown(),
        }
    }

    async fn serve(self, listener: TcpListener) -> Result<()> {
        match self {
            Self::Isolated(c) => serve_with_coordinator(listener, c).await,
            Self::InProcess(s) => serve_with_state(listener, s).await,
        }
    }
}

/// Serialize the static packaged `PluginManifest` JSON for `mesh-llm` command-plugin probing
/// (`--print-package-manifest`) and `plugin-manifest.json` release packaging.
pub fn package_manifest_json() -> Result<String> {
    let manifest = build_manifest(DEFAULT_PLUGIN_NAME, None);
    mesh_llm_plugin::package_manifest_json(&manifest)
}

#[expect(
    clippy::too_many_arguments,
    reason = "adapter entrypoint forwards explicit CLI/runtime flags"
)]
pub fn build_plugin(
    endpoint_base: String,
    state: BackendHandle,
    has_cli_model_sources: bool,
    listener_slot: Arc<Mutex<Option<TcpListener>>>,
    shutdown_rx_slot: Arc<Mutex<Option<oneshot::Receiver<()>>>>,
    server_handle_slot: Arc<Mutex<Option<JoinHandle<()>>>>,
    prep_handle_slot: Arc<Mutex<Option<JoinHandle<()>>>>,
    status_pub_handle: StatusPublisherHandle,
    deferred_pull: Option<DeferredPullPlan>,
    managed_startup: ManagedStartupConfig,
) -> SimplePlugin {
    let plugin_name = std::env::var("MESH_LLM_PLUGIN_NAME")
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| DEFAULT_PLUGIN_NAME.to_string());

    let manifest = build_manifest(&plugin_name, Some(&endpoint_base));
    let capabilities = manifest.capabilities.clone();
    let metadata = PluginMetadata::new(
        plugin_name.clone(),
        VERSION,
        plugin_server_info(
            plugin_name.clone(),
            VERSION,
            "Layerstream GGUF NVMe Streaming Provider",
            "Runs oversized dense & MoE GGUF models via GPU layer streaming with 0 MB idle model weights.",
            Some(
                "Configure [[models]] with provider = \"layerstream\" (uses mesh-llm's shared \
                 Hugging Face cache via model_assets.v1), or pass args such as \
                 [\"--model\", \"hf://org/repo:model.gguf\"].",
            ),
        ),
    )
    .with_startup_policy(PluginStartupPolicy::Any)
    .with_capabilities(capabilities)
    .with_manifest(manifest);

    let cache_dir = deferred_pull
        .as_ref()
        .map(|p| p.cache_root.clone())
        .unwrap_or_else(|| managed_startup.cache_root.clone());
    let caps = Arc::new(Mutex::new(NegotiatedCaps::default()));
    let router = build_operation_router(
        plugin_name,
        endpoint_base.clone(),
        state.clone(),
        cache_dir,
        caps.clone(),
    );

    let startup_state = state.clone();
    let health_state = state;
    let health_handle = server_handle_slot.clone();
    let health_endpoint = endpoint_base.clone();
    let deferred_slot = Arc::new(Mutex::new(deferred_pull));
    let has_managed_models = !managed_startup.plans.is_empty();
    let managed_config_error = managed_startup.config_error.clone();
    let managed_slot = Arc::new(Mutex::new(Some(managed_startup)));
    let init_caps = caps;

    SimplePlugin::new(metadata)
        .with_operation_router(router)
        .with_health(move |_context| {
            let health_state = health_state.clone();
            let health_handle = health_handle.clone();
            let endpoint_base = health_endpoint.clone();
            Box::pin(async move {
                if let Some(handle) = health_handle.lock().await.as_ref()
                    && handle.is_finished()
                {
                    anyhow::bail!("layerstream HTTP server task exited unexpectedly");
                }
                let (loading_status, loading_error) = health_state.loading_snapshot();
                if let Some(err) = loading_error {
                    anyhow::bail!("background model preparation failed: {err}");
                }
                if let Some(status) = loading_status {
                    return Ok(format!(
                        "endpoint={endpoint_base} models={} state=downloading detail={status}",
                        health_state.model_count()
                    ));
                }
                let loaded = if health_state.is_loaded() {
                    "loaded"
                } else {
                    "idle_0mb_vram"
                };
                Ok(format!(
                    "endpoint={endpoint_base} models={} state={loaded}",
                    health_state.model_count()
                ))
            })
        })
        .on_initialize(move |request, _| {
            let managed_config_error = managed_config_error.clone();
            let init_caps = init_caps.clone();
            Box::pin(async move {
                if request.host_protocol_version != PROTOCOL_VERSION {
                    return Err(PluginError::startup_disabled(format!(
                        "incompatible Mesh plugin protocol: host={}, plugin={PROTOCOL_VERSION}",
                        request.host_protocol_version
                    )));
                }
                if let Some(err) = managed_config_error {
                    return Err(PluginError::startup_disabled(format!(
                        "invalid managed model configuration: {err}"
                    )));
                }
                if !has_cli_model_sources && !has_managed_models {
                    return Err(PluginError::startup_disabled(
                        "no models configured; configure [[models]] with provider = \"layerstream\", \
                         or pass --model <GGUF_OR_HF> / --models-dir <DIR>",
                    ));
                }
                let has_cap = |c: &str| request.host_capabilities.iter().any(|hc| hc == c);
                let supports_assets = has_cap(ASSET_CAPABILITY);
                if has_managed_models && !supports_assets {
                    return Err(PluginError::startup_disabled(format!(
                        "managed models require host capability {ASSET_CAPABILITY}; \
                         upgrade mesh-llm or pass --model/--models-dir"
                    )));
                }
                let mut guard = init_caps.lock().await;
                guard.model_assets = supports_assets;
                guard.plugin_status = has_cap(host_capabilities::PLUGIN_STATUS);
                Ok(())
            })
        })
        .on_initialized(move |context| {
            let startup_state = startup_state.clone();
            let listener_slot = listener_slot.clone();
            let shutdown_rx_slot = shutdown_rx_slot.clone();
            let server_handle_slot = server_handle_slot.clone();
            let prep_handle_slot = prep_handle_slot.clone();
            let deferred_slot = deferred_slot.clone();
            let managed_slot = managed_slot.clone();
            let status_pub_handle = status_pub_handle.clone();
            let endpoint_base = endpoint_base.clone();
            let owned_ctx = context.owned();
            Box::pin(async move {
                if owned_ctx.host_supports(host_capabilities::PLUGIN_STATUS) {
                    let (stop_tx, stop_rx) = tokio::sync::watch::channel(false);
                    let pub_handle = spawn_status_publisher(
                        owned_ctx.clone(),
                        startup_state.clone(),
                        endpoint_base,
                        stop_rx,
                    );
                    status_pub_handle.install(stop_tx, pub_handle).await;
                }

                let Some(listener) = listener_slot.lock().await.take() else {
                    return Ok(());
                };
                let deferred_plan = deferred_slot.lock().await.take();
                let managed_cfg = managed_slot
                    .lock()
                    .await
                    .take()
                    .filter(|cfg| !cfg.plans.is_empty());

                if deferred_plan.is_some() || managed_cfg.is_some() {
                    let initial_status = match (&deferred_plan, &managed_cfg) {
                        (Some(cli_plan), Some(managed)) => format!(
                            "preparing {} CLI and {} host-managed model(s)",
                            cli_plan.models.len(),
                            managed.plans.len()
                        ),
                        (None, Some(managed)) => format!(
                            "preparing {} host-managed model(s) via {ASSET_CAPABILITY}",
                            managed.plans.len()
                        ),
                        (Some(cli_plan), None) => format!(
                            "pulling {} model(s) from Hugging Face",
                            cli_plan.models.len()
                        ),
                        (None, None) => unreachable!(),
                    };
                    startup_state.set_loading_status(Some(initial_status));
                }

                let shutdown_rx = shutdown_rx_slot.lock().await.take();
                let serve_state = startup_state.clone();
                let handle = tokio::spawn(async move {
                    let serve_fut = serve_state.serve(listener);
                    tokio::pin!(serve_fut);
                    if let Some(rx) = shutdown_rx {
                        tokio::select! {
                            res = &mut serve_fut => {
                                if let Err(err) = res {
                                    tracing::error!("layerstream HTTP server exited with error: {err:#}");
                                }
                            }
                            _ = rx => {
                                tracing::info!("layerstream HTTP server shutting down cleanly");
                            }
                        }
                    } else if let Err(err) = serve_fut.await {
                        tracing::error!("layerstream HTTP server exited with error: {err:#}");
                    }
                });
                *server_handle_slot.lock().await = Some(handle);

                if deferred_plan.is_some() || managed_cfg.is_some() {
                    let pull_state = startup_state;
                    let prep_handle = tokio::spawn(async move {
                        let result: Result<ModelRegistry> = async {
                            let base_registry = if let Some(plan) = deferred_plan {
                                tokio::task::spawn_blocking(move || plan.execute())
                                    .await
                                    .context("join background model pull task")??
                            } else {
                                pull_state.registry_snapshot()
                            };

                            if let Some(managed) = managed_cfg {
                                let status_state = pull_state.clone();
                                prepare_managed_models(
                                    &owned_ctx,
                                    &managed.plans,
                                    base_registry,
                                    managed.default_draft_model,
                                    managed.cache_root,
                                    managed.use_gpu,
                                    managed.allow_slow,
                                    move |msg| status_state.set_loading_status(Some(msg)),
                                )
                                .await
                            } else {
                                Ok(base_registry)
                            }
                        }
                        .await;

                        match result {
                            Ok(registry) => {
                                let count = registry.len();
                                pull_state.set_registry(registry);
                                pull_state.set_loading_status(None);
                                tracing::info!(
                                    models = count,
                                    "background model preparation complete; ready to serve"
                                );
                            }
                            Err(err) => {
                                tracing::error!("background model preparation failed: {err:#}");
                                pull_state.set_loading_failed(format!("{err:#}"));
                            }
                        }
                    });
                    *prep_handle_slot.lock().await = Some(prep_handle);
                }
                Ok(())
            })
        })
}

pub async fn run_mesh_plugin(
    server_config: ServerConfig,
    in_process: bool,
    has_cli_model_sources: bool,
    deferred_pull: Option<DeferredPullPlan>,
    managed_startup: ManagedStartupConfig,
) -> Result<()> {
    let listener = TcpListener::bind("127.0.0.1:0")
        .await
        .context("bind ephemeral loopback port for layerstream plugin")?;
    let port = listener.local_addr()?.port();
    let endpoint_base = format!("http://127.0.0.1:{port}/v1");

    let state = if in_process {
        BackendHandle::InProcess(AppState::new(server_config))
    } else {
        BackendHandle::Isolated(WorkerCoordinator::new(server_config)?)
    };
    let listener_slot = Arc::new(Mutex::new(Some(listener)));
    let (shutdown_tx, shutdown_rx) = oneshot::channel();
    let shutdown_rx_slot = Arc::new(Mutex::new(Some(shutdown_rx)));
    let server_handle_slot = Arc::new(Mutex::new(None));
    let prep_handle_slot = Arc::new(Mutex::new(None));
    let status_pub_handle = StatusPublisherHandle::default();

    let plugin = build_plugin(
        endpoint_base,
        state.clone(),
        has_cli_model_sources,
        listener_slot,
        shutdown_rx_slot,
        server_handle_slot.clone(),
        prep_handle_slot.clone(),
        status_pub_handle.clone(),
        deferred_pull,
        managed_startup,
    );

    let result = tokio::select! {
        res = PluginRuntime::run(plugin) => res,
        _ = shutdown_signal() => Ok(()),
    };

    status_pub_handle.shutdown().await;
    if let Some(prep_handle) = prep_handle_slot.lock().await.take() {
        prep_handle.abort();
    }

    // Immediately cancel any in-flight prefill/decode and reap any isolated GPU worker
    // so GPU/RAM buffers and driver contexts are released promptly on host EOF,
    // ShutdownRequest, or SIGTERM.
    state.shutdown_cleanly().await;
    let _ = shutdown_tx.send(());
    if let Some(handle) = server_handle_slot.lock().await.take() {
        let _ = tokio::time::timeout(Duration::from_secs(2), handle).await;
    }
    result
}

pub(crate) async fn shutdown_signal() {
    #[cfg(unix)]
    {
        if let Ok(mut term) =
            tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
        {
            tokio::select! {
                _ = term.recv() => {},
                _ = tokio::signal::ctrl_c() => {},
            }
            return;
        }
    }
    let _ = tokio::signal::ctrl_c().await;
}
