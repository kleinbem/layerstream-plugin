use layerstream_core::{
    ChatMessage, GenerateOptions, GenerateSummary, IncomingChatMessage, LsSampleParams,
    ParsedAssistantOutput, StreamDelta, inject_tools_into_messages as core_inject_tools,
};
use napi::bindgen_prelude::*;
use napi_derive::napi;
use serde::Deserialize;
use serde_json::Value as JsonValue;

pub(crate) fn invalid_arg(msg: impl Into<String>) -> Error {
    Error::new(Status::InvalidArg, msg.into())
}

pub(crate) fn generic_err(msg: impl Into<String>) -> Error {
    Error::new(Status::GenericFailure, msg.into())
}

pub(crate) fn map_anyhow_err(err: anyhow::Error) -> Error {
    let msg = format!("{err:#}");
    if msg.contains("local GGUF model not found") || msg.contains("KV state file not found") {
        Error::new(Status::GenericFailure, format!("ENOENT: {msg}"))
    } else {
        Error::new(Status::GenericFailure, msg)
    }
}

pub(crate) async fn run_blocking<T, F>(f: F) -> Result<T>
where
    T: Send + 'static,
    F: FnOnce() -> Result<T> + Send + 'static,
{
    tokio::task::spawn_blocking(f)
        .await
        .map_err(|e| generic_err(format!("background worker panicked: {e}")))?
}

#[napi(object)]
#[derive(Clone, Debug)]
pub struct SpeculationStatsJs {
    pub sweeps: u32,
    pub drafted_tokens: u32,
    pub accepted_tokens: u32,
}

#[napi(object)]
#[derive(Clone, Debug)]
pub struct GenerateSummaryJs {
    pub prompt_tokens: u32,
    pub completion_tokens: u32,
    pub finish_reason: String,
    pub speculation: SpeculationStatsJs,
}

pub(crate) fn summary_to_js(s: &GenerateSummary) -> GenerateSummaryJs {
    GenerateSummaryJs {
        prompt_tokens: s.prompt_tokens.min(u32::MAX as usize) as u32,
        completion_tokens: s.completion_tokens.min(u32::MAX as usize) as u32,
        finish_reason: s.finish_reason.clone(),
        speculation: SpeculationStatsJs {
            sweeps: s.speculation.sweeps.min(u32::MAX as usize) as u32,
            drafted_tokens: s.speculation.drafted_tokens.min(u32::MAX as usize) as u32,
            accepted_tokens: s.speculation.accepted_tokens.min(u32::MAX as usize) as u32,
        },
    }
}

#[napi(object)]
#[derive(Clone, Debug)]
pub struct IoStatsJs {
    pub bytes_read: f64,
    pub span_reads: f64,
    pub pread_us: f64,
    pub cache_hits: f64,
    pub cache_misses: f64,
    pub cache_bytes_served: f64,
    pub direct_io_active: bool,
}

#[napi(object)]
#[derive(Clone, Debug)]
pub struct EngineStatsJs {
    pub loaded: bool,
    pub isolated_worker: bool,
    pub worker_pid: Option<u32>,
    pub backend_name: Option<String>,
    pub cached_kv_tokens: Option<u32>,
    pub model_path: Option<String>,
    pub draft_model_path: Option<String>,
    pub source_uri: Option<String>,
    pub resolved_repo: Option<String>,
    pub selected_quant: Option<String>,
    pub n_ctx: Option<u32>,
    pub vocab_size: Option<i32>,
    pub n_layers: Option<u32>,
    pub resident_layers: Option<u32>,
    pub streamed_layers: Option<u32>,
    pub resident_bytes: Option<f64>,
    pub cpu_resident_bytes: Option<f64>,
    pub slot_bytes: Option<f64>,
    pub expert_slot_bytes: Option<f64>,
    pub total_layer_loads: Option<f64>,
    pub moe_layers: Option<u32>,
    pub moe_experts_loaded: Option<f64>,
    pub moe_experts_total: Option<f64>,
    pub head_streamed: Option<bool>,
    pub moe_active_streaming: Option<bool>,
    pub is_uma_zero_copy: Option<bool>,
    pub is_unified_memory: Option<bool>,
    pub using_gpu: Option<bool>,
    pub can_speculate: Option<bool>,
    pub io: Option<IoStatsJs>,
}

#[napi(object)]
#[derive(Clone, Debug)]
pub struct GpuMemoryJs {
    pub free_bytes: f64,
    pub total_bytes: f64,
}

#[napi(object)]
#[derive(Clone, Debug)]
pub struct GgufInfoJs {
    pub architecture: String,
    pub name: Option<String>,
    pub n_layers: u32,
    pub context_length: Option<u32>,
    pub total_file_bytes: f64,
    pub shard_count: u32,
    pub tensor_count: u32,
}

#[napi(object)]
#[derive(Clone, Debug)]
pub struct QuantRecommendationJs {
    pub resolved_repo: String,
    pub quant: String,
    pub primary_file: String,
    pub total_bytes: f64,
    pub shard_count: u32,
    pub hf_uri: String,
    pub verdict: String,
    pub pinned_pct: u32,
    pub est_load_s: f64,
    pub est_tps_low: f64,
    pub est_tps_high: f64,
    pub recommended: bool,
    pub score: i32,
}

#[napi(object)]
#[derive(Clone, Debug)]
pub struct CheckReportJs {
    pub ok: bool,
    pub verdict: String,
    pub summary: String,
    pub model_path: String,
    pub draft_model_path: Option<String>,
    pub architecture: String,
    pub n_layers: u32,
    pub context_length: Option<u32>,
    pub total_file_bytes: f64,
    pub storage_mib_s: f64,
    pub direct_io: bool,
    pub gpu_free_bytes: Option<f64>,
    pub gpu_total_bytes: Option<f64>,
    pub fits_in_vram: bool,
    pub est_tps_low: f64,
    pub est_tps_high: f64,
}

#[napi(object)]
#[derive(Clone, Debug)]
pub struct ToolCallFunctionJs {
    pub name: String,
    pub arguments: String,
}

#[napi(object)]
#[derive(Clone, Debug)]
pub struct ToolCallJs {
    pub id: String,
    #[napi(js_name = "type")]
    pub kind: String,
    pub function: ToolCallFunctionJs,
}

#[napi(object)]
#[derive(Clone, Debug)]
pub struct ParsedAssistantOutputJs {
    pub content: String,
    pub reasoning_content: Option<String>,
    pub tool_calls: Vec<ToolCallJs>,
}

pub(crate) fn parsed_to_js(p: ParsedAssistantOutput) -> ParsedAssistantOutputJs {
    ParsedAssistantOutputJs {
        content: p.content,
        reasoning_content: p.reasoning_content,
        tool_calls: p
            .tool_calls
            .into_iter()
            .map(|tc| ToolCallJs {
                id: tc.id,
                kind: tc.kind,
                function: ToolCallFunctionJs {
                    name: tc.function.name,
                    arguments: tc.function.arguments,
                },
            })
            .collect(),
    }
}

#[napi(object)]
#[derive(Clone, Debug)]
pub struct StreamDeltaJs {
    #[napi(js_name = "type")]
    pub kind: String,
    pub text: Option<String>,
    pub index: Option<u32>,
    pub id: Option<String>,
    pub name: Option<String>,
    pub arguments: Option<String>,
}

pub(crate) fn deltas_to_js(deltas: Vec<StreamDelta>) -> Vec<StreamDeltaJs> {
    deltas
        .into_iter()
        .map(|d| match d {
            StreamDelta::Content(text) => StreamDeltaJs {
                kind: "content".to_string(),
                text: Some(text),
                index: None,
                id: None,
                name: None,
                arguments: None,
            },
            StreamDelta::Reasoning(text) => StreamDeltaJs {
                kind: "reasoning".to_string(),
                text: Some(text),
                index: None,
                id: None,
                name: None,
                arguments: None,
            },
            StreamDelta::ToolCall {
                index,
                id,
                name,
                arguments,
            } => StreamDeltaJs {
                kind: "tool_call".to_string(),
                text: None,
                index: Some(index.min(u32::MAX as usize) as u32),
                id: Some(id),
                name: Some(name),
                arguments: Some(arguments),
            },
        })
        .collect()
}

#[napi(object)]
#[derive(Clone, Debug)]
pub struct GenerateResultJs {
    pub text: String,
    pub summary: GenerateSummaryJs,
}

#[napi(object)]
#[derive(Clone, Debug)]
pub struct ChatResultJs {
    pub text: String,
    pub parsed: Option<ParsedAssistantOutputJs>,
    pub summary: GenerateSummaryJs,
}

#[derive(Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub(crate) struct OpenOptionsWire {
    pub(crate) draft_model: Option<String>,
    pub(crate) quant: Option<String>,
    pub(crate) revision: Option<String>,
    pub(crate) cache_dir: Option<String>,
    pub(crate) vram_budget_auto: Option<bool>,
    pub(crate) vram_budget_bytes: Option<u64>,
    pub(crate) resident_layers: Option<u32>,
    pub(crate) ctx_size: Option<u32>,
    pub(crate) batch_size: Option<u32>,
    pub(crate) threads: Option<u32>,
    pub(crate) kv_cache_type: Option<String>,
    pub(crate) use_gpu: Option<bool>,
    pub(crate) prefer_direct_io: Option<bool>,
    pub(crate) cpu_embeddings: Option<bool>,
    pub(crate) cpu_head: Option<bool>,
    pub(crate) stream_head: Option<bool>,
    pub(crate) moe_active_streaming: Option<bool>,
    pub(crate) max_draft_tokens: Option<usize>,
    pub(crate) verbose: Option<bool>,
}

#[derive(Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub(crate) struct GenerateOptionsWire {
    pub(crate) max_tokens: Option<usize>,
    pub(crate) temperature: Option<f32>,
    pub(crate) top_p: Option<f32>,
    pub(crate) min_p: Option<f32>,
    pub(crate) top_k: Option<i32>,
    pub(crate) repeat_penalty: Option<f32>,
    pub(crate) frequency_penalty: Option<f32>,
    pub(crate) presence_penalty: Option<f32>,
    pub(crate) penalty_last_n: Option<i32>,
    pub(crate) seed: Option<u32>,
    pub(crate) stop: Option<Vec<String>>,
    pub(crate) ngram_speculation: Option<bool>,
    pub(crate) max_draft_tokens: Option<usize>,
    pub(crate) grammar: Option<String>,
    pub(crate) add_generation_prompt: Option<bool>,
    pub(crate) tools: Option<Vec<JsonValue>>,
    pub(crate) parse_output: Option<bool>,
}

pub(crate) fn parse_wire_messages(raw_json: &str) -> Result<Vec<ChatMessage>> {
    let items: Vec<IncomingChatMessage> = serde_json::from_str(raw_json)
        .map_err(|e| invalid_arg(format!("invalid chat messages payload: {e}")))?;
    if items.is_empty() {
        return Err(invalid_arg("messages must not be empty"));
    }
    items
        .iter()
        .map(|m| m.to_chat_message().map_err(invalid_arg))
        .collect()
}

pub(crate) fn inject_tools_into_messages(
    messages: &mut Vec<ChatMessage>,
    tools: &[JsonValue],
) -> Result<()> {
    for t in tools {
        if !t.is_object() {
            return Err(invalid_arg("each entry in 'tools' must be an object"));
        }
    }
    core_inject_tools(messages, tools);
    Ok(())
}

pub(crate) fn build_generate_options(wire: &GenerateOptionsWire) -> Result<GenerateOptions> {
    let grammar = match wire.grammar.as_deref() {
        None => None,
        Some(raw) => {
            if raw.trim().is_empty() {
                return Err(invalid_arg("grammar must not be empty"));
            }
            Some(raw.to_string())
        }
    };
    let sample = LsSampleParams {
        temperature: wire.temperature.unwrap_or(0.0),
        top_p: wire.top_p.unwrap_or(0.95),
        min_p: wire.min_p.unwrap_or(0.0),
        top_k: wire.top_k.unwrap_or(40),
        repeat_penalty: wire.repeat_penalty.unwrap_or(1.0),
        frequency_penalty: wire.frequency_penalty.unwrap_or(0.0),
        presence_penalty: wire.presence_penalty.unwrap_or(0.0),
        penalty_last_n: wire.penalty_last_n.unwrap_or(64),
        seed: wire.seed.unwrap_or(42),
    };
    sample.validate().map_err(invalid_arg)?;
    Ok(GenerateOptions {
        max_tokens: wire.max_tokens.unwrap_or(256),
        sample,
        stop: wire.stop.clone().unwrap_or_default(),
        enable_ngram_speculation: wire.ngram_speculation.unwrap_or(true),
        max_draft_tokens: wire.max_draft_tokens.unwrap_or(0),
        grammar,
    })
}
