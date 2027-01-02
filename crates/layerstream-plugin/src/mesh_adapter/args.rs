//! Typed JSON-schema operation arguments and response DTOs for `layerstream` Mesh-LLM v3 tools.

use layerstream_core::tuning::TunedProfile;
use layerstream_server::InferenceTelemetry;
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

/// Empty argument object for parameterless operations (`status`, `check`, `unload`, `cache_list`).
#[derive(Debug, Default, Clone, Deserialize, Serialize, JsonSchema)]
pub struct EmptyArgs {}

/// Arguments for the `inspect` operation (~256 KiB Range header inspection).
#[derive(Debug, Clone, Deserialize, Serialize, JsonSchema)]
pub struct InspectOpArgs {
    /// Local `.gguf` file path or Hugging Face URI (`hf://org/repo:file.gguf[@rev]`).
    pub spec: String,
}

/// Arguments for the `recommend` operation (Hugging Face quant advisor).
#[derive(Debug, Clone, Deserialize, Serialize, JsonSchema)]
pub struct RecommendOpArgs {
    /// Hugging Face repository (`org/repo`, `hf://org/repo@rev`, or HTTPS URL).
    pub repo: String,
    /// Optional branch, tag, or commit SHA (defaults to `main`).
    #[serde(default)]
    pub revision: Option<String>,
    /// Override free GPU/UMA memory in GiB (defaults to live GPU probe).
    #[serde(default)]
    pub free_ram_gb: Option<f64>,
    /// Override sustained NVMe bandwidth in MiB/s (defaults to live storage probe).
    #[serde(default)]
    pub nvme_mib_s: Option<f64>,
    /// Assume no draft speculator (conservative 1-token/sweep floor).
    #[serde(default)]
    pub no_draft: bool,
}

/// Supported execution modes for the `tune` operation.
#[derive(Debug, Default, Clone, Copy, PartialEq, Eq, Serialize, JsonSchema)]
#[serde(rename_all = "lowercase")]
pub enum TuneMode {
    /// Read-only inspection of any persisted profile for the host hardware fingerprint.
    #[default]
    Inspect,
    /// Execute the quality-preserving storage/I/O sweep benchmark.
    Run,
}

impl TuneMode {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Inspect => "inspect",
            Self::Run => "run",
        }
    }
}

impl<'de> Deserialize<'de> for TuneMode {
    fn deserialize<D>(deserializer: D) -> Result<Self, D::Error>
    where
        D: serde::Deserializer<'de>,
    {
        let raw = String::deserialize(deserializer)?;
        match raw.trim() {
            "" | "inspect" => Ok(Self::Inspect),
            "run" => Ok(Self::Run),
            other => Err(serde::de::Error::custom(format!(
                "mode must be 'inspect' or 'run' (got '{other}')"
            ))),
        }
    }
}

/// Arguments for the `tune` operation (inspect or run the I/O scheduling benchmark).
#[derive(Debug, Default, Clone, Deserialize, Serialize, JsonSchema)]
pub struct TuneOpArgs {
    /// `"inspect"` (default, read-only) to view the saved profile, or `"run"` to execute the benchmark.
    #[serde(default)]
    pub mode: Option<TuneMode>,
    /// Optional local `.gguf` path to benchmark against (defaults to a temporary probe file in `cache_dir`).
    #[serde(default)]
    pub model: Option<String>,
    /// Optional profile override (`auto`, `edge`, `balanced`, or `performance`).
    #[serde(default)]
    pub profile: Option<String>,
    /// Do not persist the tuned profile to disk when `mode == "run"`.
    #[serde(default)]
    pub no_save: bool,
}

/// Arguments for the `cache_delete` operation.
#[derive(Debug, Clone, Deserialize, Serialize, JsonSchema)]
pub struct CacheDeleteOpArgs {
    /// Relative path inside `cache_dir` (as returned by `cache_list`) to delete.
    pub relative_path: String,
}

/// Arguments for the `pull` operation (download a Hugging Face GGUF artifact into `cache_dir`).
#[derive(Debug, Clone, Deserialize, Serialize, JsonSchema)]
pub struct PullOpArgs {
    /// Hugging Face GGUF URI (`hf://org/repo:file.gguf[@rev]`).
    pub spec: String,
}

/// Arguments for the `smoke_test` operation (send a bounded chat completion to a registered model).
#[derive(Debug, Clone, Deserialize, Serialize, JsonSchema)]
pub struct SmokeTestOpArgs {
    /// Registered model ID (defaults to the first registered model when omitted).
    #[serde(default)]
    pub model: Option<String>,
    /// User prompt to send (max 4,096 characters).
    pub prompt: String,
    /// Maximum tokens to generate (clamped to `1..=256`, default `32`).
    #[serde(default)]
    pub max_tokens: Option<u32>,
    /// Sampling temperature (`0.0..=2.0`, default `0.0` greedy).
    #[serde(default)]
    pub temperature: Option<f32>,
    /// Optional thinking-mode toggle (`false` suppresses `<think>` tokens on Qwen3 / R1 models).
    #[serde(default)]
    pub enable_thinking: Option<bool>,
}

/// Arguments for the `search_hf` operation (read-only Hugging Face Hub GGUF repository search).
#[derive(Debug, Clone, Deserialize, Serialize, JsonSchema)]
pub struct SearchHfOpArgs {
    /// Free-text query for public GGUF repositories (e.g. `Qwen3`, `Llama-3.3-70B`).
    pub query: String,
    /// Maximum results to return (clamped to `1..=15`, default `8`).
    #[serde(default)]
    pub limit: Option<usize>,
}

/// Arguments for the `register_cached` operation (activate a cached `.gguf` inside `cache_dir`).
#[derive(Debug, Clone, Deserialize, Serialize, JsonSchema)]
pub struct RegisterCachedOpArgs {
    /// Relative path inside `cache_dir` (as returned by `cache_list`) to register at runtime.
    pub relative_path: String,
    /// Optional explicit model ID alias (defaults to the GGUF filename stem).
    #[serde(default)]
    pub model_id: Option<String>,
}

/// Negotiated optional host capabilities observed during `initialize`.
#[derive(Debug, Default, Clone, Serialize, Deserialize)]
pub struct NegotiatedCaps {
    pub model_assets: bool,
    pub plugin_status: bool,
}

/// Summary of a registered GGUF model served by LayerStream.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ModelStatusEntry {
    pub id: String,
    pub path: String,
    pub architecture: String,
    pub n_layers: u32,
    pub context_length: Option<u32>,
    pub file_bytes: u64,
    pub file_gib: f64,
    pub has_draft: bool,
    pub has_mtp: bool,
}

/// Summary of the detected hardware/OS profile used for scheduling defaults.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HardwareProfileSummary {
    pub label: String,
    pub memory_tier: String,
    pub topology: String,
    pub storage: String,
    pub backend: String,
    pub recommended_n_batch: u32,
    pub recommended_io_threads: usize,
    pub recommended_cpu_embeddings: bool,
    pub recommended_stream_head: bool,
}

/// Response payload for the `status` operation.
#[expect(
    clippy::struct_excessive_bools,
    reason = "flat JSON status DTO mirrored by the Web UI contract"
)]
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StatusResponse {
    pub plugin_name: String,
    pub version: String,
    pub endpoint_url: String,
    pub state: String,
    pub loaded: bool,
    pub worker_isolated: bool,
    pub worker_pid: Option<u32>,
    pub loading_status: Option<String>,
    pub loading_error: Option<String>,
    pub idle_timeout_secs: u64,
    pub vram_budget_auto: bool,
    pub vram_budget_mb: u64,
    pub kv_cache_type: String,
    pub prefer_direct_io: bool,
    pub io_threads: Option<usize>,
    pub cache_dir: String,
    pub hardware_profile: HardwareProfileSummary,
    pub tuned_profile_loaded: bool,
    pub tuned_profile: Option<TunedProfile>,
    pub models: Vec<ModelStatusEntry>,
    pub telemetry: InferenceTelemetry,
    pub negotiated_capabilities: NegotiatedCaps,
}

/// Per-model preflight check verdict returned by `check`.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CheckModelVerdict {
    pub id: String,
    pub path: String,
    pub size_gib: f64,
    pub fits_in_vram: bool,
    pub storage_mib_s: f64,
    pub direct_io: bool,
    pub est_base_tps: f64,
    pub verdict: String,
    pub warning: Option<String>,
}

/// Response payload for the `check` operation.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CheckResponse {
    pub use_gpu: bool,
    pub gpu_free_mib: Option<u64>,
    pub gpu_total_mib: Option<u64>,
    pub cache_dir: String,
    pub cache_storage_mib_s: Option<f64>,
    pub hardware_profile: HardwareProfileSummary,
    pub hardware_fingerprint: String,
    pub tuned_profile_loaded: bool,
    pub models: Vec<CheckModelVerdict>,
}

/// Response payload for the `unload` operation.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UnloadResponse {
    pub unloaded: bool,
    pub loaded: bool,
    pub worker_isolated: bool,
}

/// Response payload for the `recommend` operation.
#[derive(Debug, Clone, Serialize)]
pub struct RecommendResponse {
    pub repo_id: String,
    pub revision: String,
    pub free_vram_gib: f64,
    pub vram_fallback: bool,
    pub storage_mib_s: f64,
    pub draft_enabled: bool,
    pub header_peek: Option<String>,
    pub candidates: Vec<layerstream_core::hf::QuantRecommendation>,
}

/// Response payload for the `tune` operation.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TuneResponse {
    pub mode: String,
    pub hardware_profile: HardwareProfileSummary,
    pub hardware_fingerprint: String,
    pub tuning_dir: String,
    pub saved_path: Option<String>,
    pub profile: Option<TunedProfile>,
}

/// Single cached GGUF artifact inside `cache_dir`.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CacheEntry {
    pub relative_path: String,
    pub filename: String,
    pub size_bytes: u64,
    pub size_gib: f64,
    pub modified_unix_secs: Option<u64>,
    pub active: bool,
}

/// Response payload for `cache_list`.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CacheListResponse {
    pub cache_dir: String,
    pub total_bytes: u64,
    pub total_gib: f64,
    pub entry_count: usize,
    pub entries: Vec<CacheEntry>,
}

/// Response payload for `cache_delete`.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CacheDeleteResponse {
    pub deleted: String,
    pub freed_bytes: u64,
    pub freed_gib: f64,
}

/// Response payload for `pull`.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PullResponse {
    pub spec: String,
    pub local_path: String,
    pub shard_count: usize,
    pub total_bytes: u64,
    pub total_gib: f64,
}

/// Response payload for `smoke_test`.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SmokeTestResponse {
    pub model: String,
    pub reply: String,
    pub prompt_tokens: u64,
    pub completion_tokens: u64,
    pub finish_reason: Option<String>,
    pub elapsed_secs: f64,
    pub decode_tok_s: f64,
    pub io_mib_s: f64,
    pub resident_layers: u32,
    pub total_layers: u32,
}

/// Response payload for `search_hf`.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SearchHfResponse {
    pub query: String,
    pub items: Vec<layerstream_core::hf::HfSearchItem>,
}

/// Response payload for `register_cached`.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RegisterCachedResponse {
    pub model: ModelStatusEntry,
    pub already_registered: bool,
}

/// Response payload for `metrics` (live Prometheus exposition snapshot).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MetricsResponse {
    pub endpoint_url: String,
    pub metrics_url: String,
    pub text: String,
    pub requests_total: u64,
    pub loaded: bool,
    pub worker_isolated: bool,
    pub worker_pid: Option<u32>,
}

pub(super) fn trim_non_blank(raw: Option<String>) -> Option<String> {
    raw.map(|s| s.trim().to_string()).filter(|s| !s.is_empty())
}
