use std::path::PathBuf;

use layerstream_core::sdk::{
    CheckOptions, RecommendOptions, check_model, inspect_gguf_file, pull_model, recommend_repo,
};
use layerstream_core::worker_ipc::run_worker_server as core_run_worker_server;
use layerstream_core::{
    StreamEngine, compile_response_format as core_compile_response_format,
    format_tools_system_prompt as core_format_tools, json_object_gbnf as core_json_object_gbnf,
    json_schema_to_gbnf as core_json_schema_to_gbnf,
    normalize_kv_cache_type as core_normalize_kv_cache_type,
    normalize_vram_budget_mb as core_normalize_vram_budget_mb,
    parse_assistant_output as core_parse_assistant_output,
};
use napi::bindgen_prelude::*;
use napi_derive::napi;
use serde_json::Value as JsonValue;

use crate::types::{
    CheckReportJs, GgufInfoJs, GpuMemoryJs, ParsedAssistantOutputJs, QuantRecommendationJs,
    invalid_arg, map_anyhow_err, parsed_to_js, run_blocking,
};
use crate::worker::map_worker_err;

#[napi]
pub fn version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}

#[napi]
pub async fn probe_gpu_memory(use_gpu: Option<bool>) -> Result<Option<GpuMemoryJs>> {
    let flag = use_gpu.unwrap_or(true);
    run_blocking(move || {
        Ok(
            StreamEngine::probe_gpu_memory(flag).map(|(free_b, total_b)| GpuMemoryJs {
                free_bytes: free_b as f64,
                total_bytes: total_b as f64,
            }),
        )
    })
    .await
}

#[napi]
pub async fn inspect_gguf(path: String) -> Result<GgufInfoJs> {
    run_blocking(move || {
        let pb = PathBuf::from(&path);
        let info = inspect_gguf_file(&pb).map_err(map_anyhow_err)?;
        Ok(GgufInfoJs {
            architecture: info.architecture,
            name: info.name,
            n_layers: info.n_layers,
            context_length: info.context_length,
            total_file_bytes: info.total_file_bytes as f64,
            shard_count: info.shard_count as u32,
            tensor_count: info.tensor_count as u32,
        })
    })
    .await
}

#[napi]
pub async fn pull(spec: String, cache_dir: Option<String>) -> Result<String> {
    run_blocking(move || {
        let local = pull_model(&spec, cache_dir.map(PathBuf::from), None, None, None)
            .map_err(map_anyhow_err)?;
        Ok(local.to_string_lossy().into_owned())
    })
    .await
}

#[napi(object)]
#[derive(Clone, Debug, Default)]
pub struct RecommendOptionsJs {
    pub revision: Option<String>,
    pub free_ram_gb: Option<f64>,
    pub nvme_mib_s: Option<f64>,
    pub has_draft: Option<bool>,
    pub cache_dir: Option<String>,
    pub use_gpu: Option<bool>,
}

#[napi]
pub async fn recommend(
    repo: String,
    opts: Option<RecommendOptionsJs>,
) -> Result<Vec<QuantRecommendationJs>> {
    let o = opts.unwrap_or_default();
    if let Some(gb) = o.free_ram_gb
        && (!gb.is_finite() || gb <= 0.0)
    {
        return Err(invalid_arg("freeRamGb must be positive"));
    }
    if let Some(bw) = o.nvme_mib_s
        && (!bw.is_finite() || bw <= 0.0)
    {
        return Err(invalid_arg("nvmeMibS must be positive"));
    }
    let rec_opts = RecommendOptions {
        revision: o.revision,
        free_ram_gb: o.free_ram_gb,
        nvme_mib_s: o.nvme_mib_s,
        has_draft: o.has_draft.unwrap_or(true),
        cache_dir: o.cache_dir.map(PathBuf::from),
        use_gpu: o.use_gpu.unwrap_or(true),
    };
    run_blocking(move || {
        let (_effective_repo, recs) = recommend_repo(&repo, rec_opts).map_err(map_anyhow_err)?;
        Ok(recs
            .into_iter()
            .map(|r| QuantRecommendationJs {
                resolved_repo: r.resolved_repo,
                quant: r.quant,
                primary_file: r.primary_file,
                total_bytes: r.total_bytes as f64,
                shard_count: r.shard_count,
                hf_uri: r.hf_uri,
                verdict: r.verdict,
                pinned_pct: r.pinned_pct as u32,
                est_load_s: r.est_load_s,
                est_tps_low: r.est_tps_low,
                est_tps_high: r.est_tps_high,
                recommended: r.recommended,
                score: r.score,
            })
            .collect())
    })
    .await
}

#[napi(object)]
#[derive(Clone, Debug, Default)]
pub struct CheckOptionsJs {
    pub draft_model: Option<String>,
    pub quant: Option<String>,
    pub revision: Option<String>,
    pub cache_dir: Option<String>,
    pub use_gpu: Option<bool>,
    pub allow_slow: Option<bool>,
}

#[napi]
pub async fn check(model: String, opts: Option<CheckOptionsJs>) -> Result<CheckReportJs> {
    let o = opts.unwrap_or_default();
    let chk_opts = CheckOptions {
        draft_model: o.draft_model,
        quant: o.quant,
        revision: o.revision,
        cache_dir: o.cache_dir.map(PathBuf::from),
        use_gpu: o.use_gpu.unwrap_or(true),
        allow_slow: o.allow_slow.unwrap_or(false),
    };
    run_blocking(move || {
        let rep = check_model(&model, chk_opts).map_err(|e| {
            let msg = format!("{e:#}").replace("draft_model", "draftModel");
            if msg.contains("local GGUF model not found") {
                Error::new(Status::GenericFailure, format!("ENOENT: {msg}"))
            } else {
                Error::new(Status::GenericFailure, msg)
            }
        })?;
        Ok(CheckReportJs {
            ok: rep.ok,
            verdict: rep.verdict,
            summary: rep.summary,
            model_path: rep.model_path,
            draft_model_path: rep.draft_model_path,
            architecture: rep.architecture,
            n_layers: rep.n_layers,
            context_length: rep.context_length,
            total_file_bytes: rep.total_file_bytes as f64,
            storage_mib_s: rep.storage_mib_s,
            direct_io: rep.direct_io,
            gpu_free_bytes: rep.gpu_free_bytes.map(|b| b as f64),
            gpu_total_bytes: rep.gpu_total_bytes.map(|b| b as f64),
            fits_in_vram: rep.fits_in_vram,
            est_tps_low: rep.est_tps_low,
            est_tps_high: rep.est_tps_high,
        })
    })
    .await
}

#[napi]
pub fn json_object_gbnf() -> String {
    core_json_object_gbnf()
}

#[napi]
pub fn json_schema_to_gbnf(schema_json: String) -> Result<String> {
    let val: JsonValue = serde_json::from_str(&schema_json)
        .map_err(|e| invalid_arg(format!("invalid JSON schema string: {e}")))?;
    core_json_schema_to_gbnf(&val).map_err(|e| invalid_arg(format!("invalid jsonSchema: {e:#}")))
}

#[napi]
pub fn parse_assistant_output(raw: String) -> ParsedAssistantOutputJs {
    parsed_to_js(core_parse_assistant_output(&raw))
}

#[napi(object)]
pub struct CompiledResponseFormatJs {
    pub grammar: Option<String>,
    pub expects_json: bool,
}

#[napi(object)]
pub struct NormalizedBudgetAndKvJs {
    pub vram_budget_auto: bool,
    pub vram_budget_bytes: f64,
    pub kv_cache_type: String,
}

#[napi]
pub fn normalize_open_budget_and_kv(
    vram_budget_json: String,
    kv_cache_type: String,
) -> Result<NormalizedBudgetAndKvJs> {
    let val: JsonValue = serde_json::from_str(&vram_budget_json)
        .map_err(|e| invalid_arg(format!("invalid vramBudgetMb JSON: {e}")))?;
    let (vram_budget_auto, bytes) =
        core_normalize_vram_budget_mb(&val).map_err(|e| invalid_arg(format!("{e:#}")))?;
    let kv =
        core_normalize_kv_cache_type(&kv_cache_type).map_err(|e| invalid_arg(format!("{e:#}")))?;
    Ok(NormalizedBudgetAndKvJs {
        vram_budget_auto,
        vram_budget_bytes: bytes as f64,
        kv_cache_type: kv.to_string(),
    })
}

#[napi]
pub fn compile_response_format(
    rf_json: String,
    allow_raw_schema: Option<bool>,
) -> Result<CompiledResponseFormatJs> {
    let val: JsonValue = serde_json::from_str(&rf_json)
        .map_err(|e| invalid_arg(format!("invalid response_format JSON: {e}")))?;
    let compiled = core_compile_response_format(&val, allow_raw_schema.unwrap_or(true))
        .map_err(|e| invalid_arg(format!("{e:#}")))?;
    Ok(CompiledResponseFormatJs {
        grammar: compiled.grammar,
        expects_json: compiled.expects_json,
    })
}

#[napi]
pub fn run_worker_server(port: u32) -> Result<()> {
    let port_u16 = u16::try_from(port).map_err(|_| invalid_arg("invalid worker port"))?;
    core_run_worker_server(port_u16).map_err(map_worker_err)
}

#[napi]
pub fn format_tools_system_prompt(tools_json: String) -> Result<String> {
    let val: JsonValue = serde_json::from_str(&tools_json)
        .map_err(|e| invalid_arg(format!("invalid tools JSON: {e}")))?;
    let JsonValue::Array(items) = val else {
        return Err(invalid_arg("tools must be an array of tool objects"));
    };
    for item in &items {
        if !item.is_object() {
            return Err(invalid_arg("each entry in 'tools' must be an object"));
        }
    }
    Ok(core_format_tools(&items))
}
