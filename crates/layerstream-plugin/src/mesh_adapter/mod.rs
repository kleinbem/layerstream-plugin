//! Native Mesh-LLM v3 plugin adapter hosting `layerstream-server` on an ephemeral
//! loopback port (0 MB VRAM/UMA and 0 MB GPU driver context while idle via
//! on-demand worker isolation, or opt-in `--in-process` mode), plus typed operations,
//! `config_schema`, `plugin_status.v1`, and the Svelte 5 Web UI bundle manifest.

pub mod args;
pub mod cache;
#[cfg(test)]
mod contract_fixtures_test;
pub mod manifest;
pub(crate) mod ops;
mod telemetry;

use std::path::PathBuf;
use std::sync::Arc;
use std::time::Duration;

use anyhow::{Context, Result};
use layerstream_core::{
    HardwareProfile, KvCacheType, ProfileOverride, TunedProfile, default_tuning_dir,
    hardware_fingerprint,
};
use layerstream_server::{
    AppState, InferenceTelemetry, ModelRegistry, ServerConfig, serve_with_state,
};
use mesh_llm_plugin::models::ASSET_CAPABILITY;
use mesh_llm_plugin::{
    PROTOCOL_VERSION, Plugin, PluginContext, PluginError, PluginInitializeRequest, PluginMetadata,
    PluginResult, PluginRuntime, PluginStartupPolicy, SimplePlugin, async_trait, host_capabilities,
    plugin_server_info, proto,
};
use parking_lot::RwLock as StdRwLock;
use tokio::net::TcpListener;
use tokio::sync::{Mutex, oneshot};
use tokio::task::JoinHandle;

use crate::config::DeferredPullPlan;
use crate::managed_models::{ManagedModelPlan, prepare_managed_models};
use crate::worker::{WorkerCoordinator, serve_with_coordinator};

use args::NegotiatedCaps;
use manifest::{build_manifest, build_manifest_with_mode};
use ops::build_operation_router;
use telemetry::{StatusPublisherHandle, spawn_status_publisher};

pub const VERSION: &str = env!("CARGO_PKG_VERSION");
const DEFAULT_PLUGIN_NAME: &str = "layerstream";

/// Startup CLI hints retained across `InitializeRequest.settings_json` updates so
/// omitted settings or unrelated updates (such as `cache_dir`) preserve explicit CLI choices.
#[derive(Debug, Clone, Copy, Default)]
pub struct InitialSettingsFlags {
    pub low_vram: bool,
    pub explicit_batch_size: bool,
}

#[derive(Debug, Clone)]
pub struct ManagedStartupConfig {
    pub plans: Vec<ManagedModelPlan>,
    pub config_error: Option<String>,
    pub default_draft_model: Option<String>,
    pub cache_root: PathBuf,
    pub use_gpu: bool,
    pub allow_slow: bool,
    pub initial_profile: ProfileOverride,
    pub initial_flags: InitialSettingsFlags,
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
            initial_profile: ProfileOverride::Auto,
            initial_flags: InitialSettingsFlags::default(),
        }
    }
}

#[derive(Clone)]
pub enum BackendHandle {
    Isolated(WorkerCoordinator),
    InProcess(Arc<StdRwLock<AppState>>),
}

impl BackendHandle {
    pub fn in_process(state: AppState) -> Self {
        Self::InProcess(Arc::new(StdRwLock::new(state)))
    }

    pub(crate) fn is_isolated(&self) -> bool {
        matches!(self, Self::Isolated(_))
    }

    pub(crate) fn config_snapshot(&self) -> ServerConfig {
        match self {
            Self::Isolated(c) => c.config_snapshot(),
            Self::InProcess(s) => s.read().config.as_ref().clone(),
        }
    }

    pub(crate) fn update_config(&self, f: impl FnOnce(&mut ServerConfig)) {
        match self {
            Self::Isolated(c) => c.update_config(f),
            Self::InProcess(s) => {
                let mut guard = s.write();
                let mut cfg = guard.config.as_ref().clone();
                cfg.registry = guard.registry_snapshot();
                f(&mut cfg);
                *guard = AppState::new(cfg);
            }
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
            Self::Isolated(c) => c.telemetry_snapshot(),
            Self::InProcess(s) => s.read().telemetry_snapshot(),
        }
    }

    pub(crate) async fn evict_now(&self) -> bool {
        match self {
            Self::Isolated(c) => c.evict_now().await,
            Self::InProcess(s) => {
                let state = s.read().clone();
                state.residency.evict_now().await
            }
        }
    }

    fn model_count(&self) -> usize {
        match self {
            Self::Isolated(c) => c.model_count(),
            Self::InProcess(s) => s.read().model_count(),
        }
    }

    fn is_loaded(&self) -> bool {
        match self {
            Self::Isolated(c) => c.is_loaded(),
            Self::InProcess(s) => s.read().residency.is_loaded(),
        }
    }

    fn registry_snapshot(&self) -> ModelRegistry {
        match self {
            Self::Isolated(c) => c.registry_snapshot(),
            Self::InProcess(s) => s.read().registry_snapshot(),
        }
    }

    fn set_registry(&self, registry: ModelRegistry) {
        match self {
            Self::Isolated(c) => c.set_registry(registry),
            Self::InProcess(s) => s.read().set_registry(registry),
        }
    }

    pub(crate) fn update_registry<T>(&self, f: impl FnOnce(&mut ModelRegistry) -> (T, bool)) -> T {
        match self {
            Self::Isolated(c) => c.update_registry(f),
            Self::InProcess(s) => s.read().update_registry(|reg| f(reg).0),
        }
    }

    fn set_loading_status(&self, status: Option<String>) {
        match self {
            Self::Isolated(c) => c.set_loading_status(status),
            Self::InProcess(s) => s.read().set_loading_status(status),
        }
    }

    fn set_loading_failed(&self, err: String) {
        match self {
            Self::Isolated(c) => c.set_loading_failed(err),
            Self::InProcess(s) => s.read().set_loading_failed(err),
        }
    }

    fn loading_snapshot(&self) -> (Option<String>, Option<String>) {
        match self {
            Self::Isolated(c) => c.loading_snapshot(),
            Self::InProcess(s) => s.read().loading_snapshot(),
        }
    }

    async fn shutdown_cleanly(&self) {
        match self {
            Self::Isolated(c) => c.shutdown_cleanly().await,
            Self::InProcess(s) => s.read().request_shutdown(),
        }
    }

    async fn serve(self, listener: TcpListener) -> Result<()> {
        match self {
            Self::Isolated(c) => serve_with_coordinator(listener, c).await,
            Self::InProcess(s) => {
                let state = s.read().clone();
                serve_with_state(listener, state).await
            }
        }
    }
}

/// Normalizes and validates an external `layerstream serve` URL for attach mode.
///
/// Enforces `http://` or `https://`, a non-empty host, no embedded credentials, no query or
/// fragment components, and ensures the returned base URL ends with `/v1`.
pub fn normalize_attach_url(raw: &str) -> Result<String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        anyhow::bail!("attach URL must not be empty");
    }
    if trimmed.chars().any(char::is_whitespace) || trimmed.chars().any(char::is_control) {
        anyhow::bail!("attach URL must not contain whitespace or control characters");
    }
    if trimmed.contains('?') || trimmed.contains('#') {
        anyhow::bail!("attach URL must not contain query parameters or fragments");
    }
    let (scheme, rest) = if let Some(r) = trimmed.strip_prefix("http://") {
        ("http://", r)
    } else if let Some(r) = trimmed.strip_prefix("https://") {
        ("https://", r)
    } else {
        anyhow::bail!("attach URL must start with http:// or https://");
    };
    let (authority, path) = match rest.find('/') {
        Some(idx) => (&rest[..idx], &rest[idx..]),
        None => (rest, ""),
    };
    if authority.is_empty() || authority.starts_with(':') {
        anyhow::bail!("attach URL must include a host");
    }
    if authority.contains('@') {
        anyhow::bail!("attach URL must not include embedded credentials");
    }
    let clean_path = path.trim_end_matches('/');
    let base = format!("{scheme}{authority}{clean_path}");
    if base.ends_with("/v1") {
        Ok(base)
    } else {
        Ok(format!("{base}/v1"))
    }
}

pub(crate) fn extract_settings_attach_url(
    raw: &str,
) -> std::result::Result<Option<String>, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    let parsed: serde_json::Value =
        serde_json::from_str(trimmed).map_err(|e| format!("invalid plugin settings_json: {e}"))?;
    let Some(obj) = parsed.as_object() else {
        return Err("plugin settings_json must be a JSON object".to_string());
    };
    let Some(val) = obj.get("url") else {
        return Ok(None);
    };
    if val.is_null() {
        return Ok(None);
    }
    let s = val
        .as_str()
        .ok_or_else(|| "invalid url setting: expected string".to_string())?
        .trim();
    if s.is_empty() {
        return Ok(None);
    }
    normalize_attach_url(s)
        .map(Some)
        .map_err(|e| format!("invalid url setting: {e}"))
}

/// Validates and applies saved Mesh-LLM `[plugin.settings]` delivered in `InitializeRequest.settings_json`
/// before the HTTP server, worker subprocess, or managed model preparation start.
pub(crate) fn apply_settings_json(
    raw: &str,
    state: &BackendHandle,
    cache_dir: &StdRwLock<PathBuf>,
    profile_override: &StdRwLock<ProfileOverride>,
    settings_flags: &StdRwLock<InitialSettingsFlags>,
    managed: &mut Option<ManagedStartupConfig>,
    deferred: &mut Option<DeferredPullPlan>,
) -> std::result::Result<(), String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(());
    }
    let parsed: serde_json::Value =
        serde_json::from_str(trimmed).map_err(|e| format!("invalid plugin settings_json: {e}"))?;
    let obj = parsed
        .as_object()
        .ok_or_else(|| "plugin settings_json must be a JSON object".to_string())?;
    if obj.is_empty() {
        return Ok(());
    }

    let mut vram_update: Option<(bool, u64)> = None;
    let mut idle_timeout_update: Option<Duration> = None;
    let mut kv_update: Option<KvCacheType> = None;
    let mut profile_update: Option<ProfileOverride> = None;
    let mut low_vram_update: Option<bool> = None;
    let mut allow_slow_update: Option<bool> = None;
    let mut draft_update: Option<Option<String>> = None;
    let mut cache_dir_update: Option<PathBuf> = None;

    if let Some(val) = obj.get("vram_budget_mb")
        && !val.is_null()
    {
        if let Some(s) = val.as_str() {
            let s = s.trim();
            if s.is_empty() {
                // Blank string leaves the current VRAM budget unchanged (matches other string settings).
            } else if s.eq_ignore_ascii_case("auto") {
                vram_update = Some((true, 0));
            } else if let Ok(mb) = s.parse::<u64>() {
                vram_update = Some((false, mb.saturating_mul(1024 * 1024)));
            } else {
                return Err(format!(
                    "invalid vram_budget_mb setting '{s}': expected 'auto' or non-negative integer MiB"
                ));
            }
        } else if let Some(mb) = val.as_u64() {
            vram_update = Some((false, mb.saturating_mul(1024 * 1024)));
        } else {
            return Err(
                "invalid vram_budget_mb setting: expected 'auto' or integer MiB".to_string(),
            );
        }
    }

    if let Some(val) = obj.get("idle_timeout_secs")
        && !val.is_null()
    {
        let secs = val.as_u64().ok_or_else(|| {
            "invalid idle_timeout_secs setting: expected non-negative integer".to_string()
        })?;
        idle_timeout_update = Some(Duration::from_secs(secs));
    }

    if let Some(val) = obj.get("kv_cache_type")
        && !val.is_null()
    {
        let s = val
            .as_str()
            .ok_or_else(|| "invalid kv_cache_type setting: expected string".to_string())?
            .trim();
        let kv: KvCacheType = s.parse().map_err(|_| {
            format!("invalid kv_cache_type setting '{s}': expected f16, q8_0, or q4_0")
        })?;
        kv_update = Some(kv);
    }

    if let Some(val) = obj.get("profile")
        && !val.is_null()
    {
        let s = val
            .as_str()
            .ok_or_else(|| "invalid profile setting: expected string".to_string())?
            .trim();
        let parsed_profile: ProfileOverride = s
            .parse()
            .map_err(|e| format!("invalid profile setting '{s}': {e}"))?;
        profile_update = Some(parsed_profile);
    }

    if let Some(val) = obj.get("low_vram")
        && !val.is_null()
    {
        low_vram_update = Some(
            val.as_bool()
                .ok_or_else(|| "invalid low_vram setting: expected boolean".to_string())?,
        );
    }

    if let Some(val) = obj.get("allow_slow")
        && !val.is_null()
    {
        allow_slow_update = Some(
            val.as_bool()
                .ok_or_else(|| "invalid allow_slow setting: expected boolean".to_string())?,
        );
    }

    if let Some(val) = obj.get("draft_model")
        && !val.is_null()
    {
        let s = val
            .as_str()
            .ok_or_else(|| "invalid draft_model setting: expected string".to_string())?
            .trim();
        draft_update = Some((!s.is_empty()).then(|| s.to_string()));
    }

    if let Some(val) = obj.get("cache_dir")
        && !val.is_null()
    {
        let s = val
            .as_str()
            .ok_or_else(|| "invalid cache_dir setting: expected string".to_string())?
            .trim();
        if !s.is_empty() {
            cache_dir_update = Some(PathBuf::from(s));
        }
    }

    let effective_profile = profile_update.unwrap_or_else(|| *profile_override.read());
    let effective_cache_dir = cache_dir_update
        .clone()
        .unwrap_or_else(|| cache_dir.read().clone());
    let recompute_profile =
        profile_update.is_some() || low_vram_update.is_some() || cache_dir_update.is_some();
    let resolved_hw_and_tuning = if recompute_profile {
        let cfg_snap = state.config_snapshot();
        let reg_snap = state.registry_snapshot();
        let probe_path = reg_snap
            .list()
            .first()
            .map(|m| m.path.clone())
            .or_else(|| {
                deferred
                    .as_ref()
                    .and_then(DeferredPullPlan::storage_probe_path)
            })
            .unwrap_or(effective_cache_dir);
        let hw = HardwareProfile::detect(&probe_path, cfg_snap.use_gpu, false, effective_profile);
        let fp = hardware_fingerprint(&hw);
        let saved_tuning = TunedProfile::load(&default_tuning_dir(), &fp)
            .ok()
            .flatten();
        Some((hw, saved_tuning))
    } else {
        None
    };

    let current_flags = *settings_flags.read();
    let effective_low_vram = low_vram_update.unwrap_or(current_flags.low_vram);

    // Apply all validated settings atomically.
    state.update_config(|cfg| {
        if let Some((auto, bytes)) = vram_update {
            cfg.vram_budget_auto = auto;
            cfg.vram_budget_bytes = bytes;
        }
        if let Some(timeout) = idle_timeout_update {
            cfg.idle_timeout = timeout;
        }
        if let Some(kv) = kv_update {
            cfg.kv_cache_type = kv;
        }
        if let Some((ref hw, ref saved_tuning)) = resolved_hw_and_tuning {
            if profile_update.is_some() || cache_dir_update.is_some() {
                if !current_flags.explicit_batch_size {
                    cfg.n_batch = hw.recommended_n_batch;
                }
                cfg.prefer_direct_io = saved_tuning
                    .as_ref()
                    .map(|t| t.best_prefer_direct_io)
                    .unwrap_or(true);
                cfg.io_threads = Some(
                    saved_tuning
                        .as_ref()
                        .map(|t| t.best_io_threads)
                        .unwrap_or(hw.recommended_io_threads),
                );
            }
            if profile_update.is_some() || low_vram_update.is_some() {
                cfg.cpu_embeddings = effective_low_vram || hw.recommended_cpu_embeddings;
                cfg.stream_head = effective_low_vram || hw.recommended_stream_head;
            }
        }
        if let Some(allow_slow) = allow_slow_update {
            cfg.allow_slow = allow_slow;
        }
    });

    if let Some(prof) = profile_update {
        *profile_override.write() = prof;
    }
    if let Some(low_vram) = low_vram_update {
        settings_flags.write().low_vram = low_vram;
    }
    if let Some(ref dir) = cache_dir_update {
        *cache_dir.write() = dir.clone();
        if let Some(ref mut m) = *managed {
            m.cache_root = dir.clone();
        }
        if let Some(ref mut d) = *deferred {
            d.cache_root = dir.clone();
        }
    }
    if let Some(allow_slow) = allow_slow_update {
        if let Some(ref mut m) = *managed {
            m.allow_slow = allow_slow;
        }
        // Only apply non-default allow_slow=true to the deferred CLI plan so schema default
        // allow_slow=false does not overwrite an explicit CLI --allow-slow flag.
        if allow_slow && let Some(ref mut d) = *deferred {
            d.allow_slow = true;
        }
    }
    if let Some(draft) = draft_update {
        if let Some(ref mut m) = *managed {
            m.default_draft_model = draft.clone();
        }
        // Treat blank draft_model="" (the schema default) as unset for the deferred CLI plan so
        // it does not clear an explicit CLI --draft-model flag.
        if let Some(non_empty_draft) = draft
            && let Some(ref mut d) = *deferred
        {
            d.draft_model = Some(non_empty_draft);
        }
    }

    Ok(())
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

    let initial_cache_dir = deferred_pull
        .as_ref()
        .map(|p| p.cache_root.clone())
        .unwrap_or_else(|| managed_startup.cache_root.clone());
    let cache_dir = Arc::new(StdRwLock::new(initial_cache_dir));
    let profile_override = Arc::new(StdRwLock::new(managed_startup.initial_profile));
    let settings_flags = Arc::new(StdRwLock::new(managed_startup.initial_flags));
    let caps = Arc::new(Mutex::new(NegotiatedCaps::default()));
    let router = build_operation_router(
        plugin_name,
        endpoint_base.clone(),
        state.clone(),
        cache_dir.clone(),
        profile_override.clone(),
        caps.clone(),
    );

    let startup_state = state.clone();
    let init_state = state.clone();
    let health_state = state;
    let health_handle = server_handle_slot.clone();
    let health_endpoint = endpoint_base.clone();
    let deferred_slot = Arc::new(Mutex::new(deferred_pull));
    let has_managed_models = !managed_startup.plans.is_empty();
    let managed_config_error = managed_startup.config_error.clone();
    let managed_slot = Arc::new(Mutex::new(Some(managed_startup)));
    let init_caps = caps;
    let init_cache_dir = cache_dir;
    let init_profile = profile_override;
    let init_flags = settings_flags;
    let init_managed_slot = managed_slot.clone();
    let init_deferred_slot = deferred_slot.clone();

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
            let init_state = init_state.clone();
            let init_cache_dir = init_cache_dir.clone();
            let init_profile = init_profile.clone();
            let init_flags = init_flags.clone();
            let init_managed_slot = init_managed_slot.clone();
            let init_deferred_slot = init_deferred_slot.clone();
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
                {
                    let mut managed_guard = init_managed_slot.lock().await;
                    let mut deferred_guard = init_deferred_slot.lock().await;
                    apply_settings_json(
                        &request.settings_json,
                        &init_state,
                        &init_cache_dir,
                        &init_profile,
                        &init_flags,
                        &mut managed_guard,
                        &mut deferred_guard,
                    )
                    .map_err(PluginError::startup_disabled)?;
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

/// Builds a non-managed `SimplePlugin` attached to an already-running `layerstream serve` URL.
pub fn build_attached_plugin(
    attach_url: String,
    state: BackendHandle,
    cache_root: PathBuf,
    initial_profile: ProfileOverride,
    initial_flags: InitialSettingsFlags,
    status_pub_handle: StatusPublisherHandle,
) -> SimplePlugin {
    let plugin_name = std::env::var("MESH_LLM_PLUGIN_NAME")
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| DEFAULT_PLUGIN_NAME.to_string());

    let manifest = build_manifest_with_mode(&plugin_name, Some(&attach_url), false);
    let capabilities = manifest.capabilities.clone();
    let metadata = PluginMetadata::new(
        plugin_name.clone(),
        VERSION,
        plugin_server_info(
            plugin_name.clone(),
            VERSION,
            "Layerstream GGUF NVMe Streaming Provider (Attached)",
            "Attached to an already-running layerstream serve OpenAI-compatible endpoint.",
            Some(
                "Attached via --url or [plugin.settings] url. LayerStream will not start or stop the external server.",
            ),
        ),
    )
    .with_capabilities(capabilities)
    .with_manifest(manifest)
    .with_startup_policy(PluginStartupPolicy::Any);

    let negotiated_caps = Arc::new(Mutex::new(NegotiatedCaps::default()));
    let cache_dir = Arc::new(StdRwLock::new(cache_root));
    let profile_override = Arc::new(StdRwLock::new(initial_profile));
    let settings_flags = Arc::new(StdRwLock::new(initial_flags));
    let op_router = build_operation_router(
        plugin_name,
        attach_url.clone(),
        state.clone(),
        cache_dir.clone(),
        profile_override.clone(),
        negotiated_caps.clone(),
    );

    let init_caps = negotiated_caps;
    let init_state = state.clone();
    let init_cache_dir = cache_dir;
    let init_profile = profile_override;
    let init_flags = settings_flags;
    let health_url = attach_url.clone();
    let startup_url = attach_url;
    let startup_state = state;

    SimplePlugin::new(metadata)
        .with_operation_router(op_router)
        .with_health(move |_| {
            let health_url = health_url.clone();
            Box::pin(async move { Ok(format!("external_url={health_url} state=attached")) })
        })
        .on_initialize(move |request, _| {
            let init_caps = init_caps.clone();
            let init_state = init_state.clone();
            let init_cache_dir = init_cache_dir.clone();
            let init_profile = init_profile.clone();
            let init_flags = init_flags.clone();
            Box::pin(async move {
                if request.host_protocol_version != PROTOCOL_VERSION {
                    return Err(PluginError::startup_disabled(format!(
                        "incompatible Mesh plugin protocol: host={}, plugin={PROTOCOL_VERSION}",
                        request.host_protocol_version
                    )));
                }
                let mut no_managed = None;
                let mut no_deferred = None;
                apply_settings_json(
                    &request.settings_json,
                    &init_state,
                    &init_cache_dir,
                    &init_profile,
                    &init_flags,
                    &mut no_managed,
                    &mut no_deferred,
                )
                .map_err(PluginError::startup_disabled)?;
                let has_cap = |c: &str| request.host_capabilities.iter().any(|hc| hc == c);
                let mut guard = init_caps.lock().await;
                guard.model_assets = has_cap(ASSET_CAPABILITY);
                guard.plugin_status = has_cap(host_capabilities::PLUGIN_STATUS);
                Ok(())
            })
        })
        .on_initialized(move |context| {
            let startup_state = startup_state.clone();
            let status_pub_handle = status_pub_handle.clone();
            let startup_url = startup_url.clone();
            let owned_ctx = context.owned();
            Box::pin(async move {
                if owned_ctx.host_supports(host_capabilities::PLUGIN_STATUS) {
                    let (stop_tx, stop_rx) = tokio::sync::watch::channel(false);
                    let pub_handle =
                        spawn_status_publisher(owned_ctx, startup_state, startup_url, stop_rx);
                    status_pub_handle.install(stop_tx, pub_handle).await;
                }
                Ok(())
            })
        })
}

/// Delegating `Plugin` wrapper that switches cleanly to attach mode when `[plugin.settings].url`
/// is delivered in `InitializeRequest.settings_json` (in addition to CLI `--url`).
#[derive(Clone)]
struct LayerstreamPlugin {
    plugin_id: String,
    inner: Arc<StdRwLock<SimplePlugin>>,
    has_cli_model_sources: bool,
    cli_attach_url: Option<String>,
    state: BackendHandle,
    cache_root: PathBuf,
    initial_profile: ProfileOverride,
    initial_flags: InitialSettingsFlags,
    status_pub_handle: StatusPublisherHandle,
}

#[async_trait]
impl Plugin for LayerstreamPlugin {
    fn plugin_id(&self) -> &str {
        &self.plugin_id
    }

    fn plugin_version(&self) -> String {
        VERSION.to_string()
    }

    fn server_info(&self) -> rmcp::model::ServerConfig {
        Plugin::server_info(&*self.inner.read())
    }

    fn capabilities(&self) -> Vec<String> {
        Plugin::capabilities(&*self.inner.read())
    }

    fn manifest(&self) -> Option<proto::PluginManifest> {
        Plugin::manifest(&*self.inner.read())
    }

    async fn initialize(
        &mut self,
        request: PluginInitializeRequest,
        context: &mut PluginContext<'_>,
    ) -> PluginResult<()> {
        if let Some(settings_url) = extract_settings_attach_url(&request.settings_json)
            .map_err(PluginError::startup_disabled)?
        {
            if self.has_cli_model_sources {
                return Err(PluginError::startup_disabled(
                    "cannot combine [plugin.settings].url (attach mode) with --model or --models-dir",
                ));
            }
            if self.cli_attach_url.is_none() {
                let attached = build_attached_plugin(
                    settings_url,
                    self.state.clone(),
                    self.cache_root.clone(),
                    self.initial_profile,
                    self.initial_flags,
                    self.status_pub_handle.clone(),
                );
                *self.inner.write() = attached;
            }
        }
        let mut inner = self.inner.read().clone();
        Plugin::initialize(&mut inner, request, context).await
    }

    async fn on_initialized(&mut self, context: &mut PluginContext<'_>) -> Result<()> {
        let mut inner = self.inner.read().clone();
        Plugin::on_initialized(&mut inner, context).await
    }

    async fn health(&mut self, context: &mut PluginContext<'_>) -> Result<String> {
        let mut inner = self.inner.read().clone();
        Plugin::health(&mut inner, context).await
    }

    async fn invoke_service(
        &mut self,
        request: proto::InvokeServiceRequest,
        context: &mut PluginContext<'_>,
    ) -> PluginResult<Option<proto::InvokeServiceResponse>> {
        let mut inner = self.inner.read().clone();
        Plugin::invoke_service(&mut inner, request, context).await
    }
}

pub async fn run_mesh_plugin(
    server_config: ServerConfig,
    in_process: bool,
    has_cli_model_sources: bool,
    deferred_pull: Option<DeferredPullPlan>,
    managed_startup: ManagedStartupConfig,
    attach_url: Option<String>,
) -> Result<()> {
    let state = if in_process {
        BackendHandle::in_process(AppState::new(server_config))
    } else {
        BackendHandle::Isolated(WorkerCoordinator::new(server_config)?)
    };
    let (shutdown_tx, shutdown_rx) = oneshot::channel();
    let shutdown_rx_slot = Arc::new(Mutex::new(Some(shutdown_rx)));
    let server_handle_slot = Arc::new(Mutex::new(None));
    let prep_handle_slot = Arc::new(Mutex::new(None));
    let status_pub_handle = StatusPublisherHandle::default();
    let cache_root = managed_startup.cache_root.clone();
    let initial_profile = managed_startup.initial_profile;
    let initial_flags = managed_startup.initial_flags;

    let initial_plugin = if let Some(ref ext_url) = attach_url {
        build_attached_plugin(
            ext_url.clone(),
            state.clone(),
            cache_root.clone(),
            initial_profile,
            initial_flags,
            status_pub_handle.clone(),
        )
    } else {
        let listener = TcpListener::bind("127.0.0.1:0")
            .await
            .context("bind ephemeral loopback port for layerstream plugin")?;
        let port = listener.local_addr()?.port();
        let endpoint_base = format!("http://127.0.0.1:{port}/v1");
        let listener_slot = Arc::new(Mutex::new(Some(listener)));
        build_plugin(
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
        )
    };

    let plugin = LayerstreamPlugin {
        plugin_id: initial_plugin.plugin_id().to_string(),
        inner: Arc::new(StdRwLock::new(initial_plugin)),
        has_cli_model_sources,
        cli_attach_url: attach_url,
        state: state.clone(),
        cache_root,
        initial_profile,
        initial_flags,
        status_pub_handle: status_pub_handle.clone(),
    };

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
