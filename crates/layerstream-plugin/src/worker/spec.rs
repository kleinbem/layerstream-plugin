//! Worker launch specification, KV cache string parsing, token generation, and model registry builder.

use std::path::PathBuf;
use std::time::Duration;

use anyhow::{Result, anyhow, bail};
use layerstream_core::KvCacheType;
use layerstream_server::ModelRegistry;
use serde::{Deserialize, Serialize};

pub(crate) const WORKER_READY_PREFIX: &str = "LAYERSTREAM_WORKER_READY ";
pub(crate) const WORKER_STARTUP_TIMEOUT: Duration = Duration::from_secs(30);
pub(crate) const WORKER_STOP_GRACE: Duration = Duration::from_secs(2);

#[derive(Debug, Clone, Serialize, Deserialize)]
pub(crate) struct WorkerModelSpec {
    pub(crate) id: String,
    pub(crate) path: PathBuf,
    pub(crate) draft_path: Option<PathBuf>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[expect(
    clippy::struct_excessive_bools,
    reason = "worker launch spec mirrors EngineConfig flags"
)]
pub(crate) struct WorkerSpec {
    pub(crate) models: Vec<WorkerModelSpec>,
    pub(crate) n_ctx: u32,
    pub(crate) n_batch: u32,
    pub(crate) n_threads: u32,
    pub(crate) resident_layers: Option<u32>,
    pub(crate) vram_budget_bytes: u64,
    pub(crate) vram_budget_auto: bool,
    pub(crate) kv_cache_type: String,
    pub(crate) use_gpu: bool,
    pub(crate) prefer_direct_io: bool,
    pub(crate) cpu_embeddings: bool,
    pub(crate) cpu_head: bool,
    pub(crate) stream_head: bool,
    pub(crate) moe_active_streaming: bool,
    #[serde(default)]
    pub(crate) io_threads: Option<usize>,
    #[serde(default)]
    pub(crate) expert_cache_bytes: Option<usize>,
    pub(crate) enable_ngram_speculation: bool,
    pub(crate) max_draft_tokens: usize,
    pub(crate) max_queued_requests: usize,
    pub(crate) worker_token: String,
}

pub(crate) fn kv_cache_type_to_str(kv: KvCacheType) -> &'static str {
    match kv {
        KvCacheType::F16 => "f16",
        KvCacheType::Q8_0 => "q8_0",
        KvCacheType::Q4_0 => "q4_0",
    }
}

pub(crate) fn parse_kv_cache_type(s: &str) -> Result<KvCacheType> {
    match s {
        "f16" => Ok(KvCacheType::F16),
        "q8_0" => Ok(KvCacheType::Q8_0),
        "q4_0" => Ok(KvCacheType::Q4_0),
        other => bail!("invalid worker kv_cache_type '{other}'"),
    }
}

pub(crate) fn generate_worker_token() -> Result<String> {
    let mut bytes = [0u8; 32];
    getrandom::fill(&mut bytes)
        .map_err(|e| anyhow!("failed to generate worker auth token: {e}"))?;
    let mut hex = String::with_capacity(bytes.len() * 2);
    for b in bytes {
        use std::fmt::Write;
        let _ = write!(&mut hex, "{b:02x}");
    }
    Ok(hex)
}

pub(crate) fn build_worker_registry(models: &[WorkerModelSpec]) -> Result<ModelRegistry> {
    let mut registry = ModelRegistry::default();
    for (idx, m) in models.iter().enumerate() {
        if let Err(err) = registry.register_file(&m.path, Some(m.id.clone()), m.draft_path.clone())
        {
            if idx == 0 {
                bail!(
                    "default model '{}' ({}) failed to register in worker: {err:#}",
                    m.id,
                    m.path.display()
                );
            }
            tracing::warn!(model_id = %m.id, path = %m.path.display(), "skipping unavailable model in worker: {err:#}");
        }
    }
    if !models.is_empty() && registry.list().is_empty() {
        bail!("all configured models failed to register in worker");
    }
    Ok(registry)
}
