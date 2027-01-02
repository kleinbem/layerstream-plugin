//! OpenAI `/v1/chat/completions` handler (streaming SSE and non-streaming JSON).

use std::convert::Infallible;
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};

use anyhow::Result;
use axum::Json;
use axum::extract::State;
use axum::http::StatusCode;
use axum::response::sse::{Event, KeepAlive, Sse};
use axum::response::{IntoResponse, Response};
use layerstream_core::{
    CancelledError, ChatMessage, GenerateOptions, LsSampleParams, PromptTooLongError,
};
use serde::Deserialize;
use serde_json::{Value, json};
use tokio::sync::mpsc;
use tokio_stream::wrappers::ReceiverStream;

use crate::parse::{
    IncomingChatMessage, StreamDelta, StreamTagParser, inject_tools_into_messages,
    parse_assistant_output,
};

use super::auth::api_error;
use super::resolve_model;
use super::sse::{emit_stream_deltas, send_sse_event};
use super::state::{
    AppState, CancelOnDrop, StopSpec, next_random_seed, residency_key, unix_now, unix_now_nanos,
};

#[derive(Debug, Deserialize)]
pub(crate) struct ChatCompletionRequest {
    model: Option<String>,
    messages: Vec<IncomingChatMessage>,
    #[serde(default)]
    tools: Option<Vec<Value>>,
    #[serde(default)]
    tool_choice: Option<Value>,
    #[serde(default)]
    stream: bool,
    #[serde(default)]
    max_tokens: Option<usize>,
    #[serde(default)]
    max_completion_tokens: Option<usize>,
    #[serde(default)]
    temperature: Option<f32>,
    #[serde(default)]
    top_p: Option<f32>,
    #[serde(default)]
    min_p: Option<f32>,
    #[serde(default)]
    top_k: Option<i32>,
    #[serde(default)]
    repeat_penalty: Option<f32>,
    #[serde(default)]
    frequency_penalty: Option<f32>,
    #[serde(default)]
    presence_penalty: Option<f32>,
    #[serde(default)]
    penalty_last_n: Option<i32>,
    #[serde(default)]
    seed: Option<u32>,
    #[serde(default)]
    stop: Option<StopSpec>,
    #[serde(default)]
    response_format: Option<Value>,
    #[serde(default)]
    enable_thinking: Option<bool>,
    #[serde(default)]
    reasoning_effort: Option<String>,
    #[serde(default)]
    chat_template_kwargs: Option<serde_json::Map<String, Value>>,
}

/// Resolves whether reasoning/thinking tokens should be suppressed for this request.
///
/// Precedence:
/// 1. Explicit top-level `enable_thinking` boolean.
/// 2. `chat_template_kwargs.enable_thinking` boolean (the form Mesh-LLM forwards).
/// 3. `reasoning_effort` (`"none"` / `"off"` / `"disabled"` disables thinking;
///    `"low"` / `"medium"` / `"high"` keeps thinking enabled).
pub(crate) fn resolve_disable_thinking(
    enable_thinking: Option<bool>,
    reasoning_effort: Option<&str>,
    chat_template_kwargs: Option<&serde_json::Map<String, Value>>,
) -> std::result::Result<bool, String> {
    if let Some(enabled) = enable_thinking {
        return Ok(!enabled);
    }
    if let Some(kwargs) = chat_template_kwargs
        && let Some(val) = kwargs.get("enable_thinking")
        && !val.is_null()
    {
        let enabled = val
            .as_bool()
            .ok_or_else(|| "chat_template_kwargs.enable_thinking must be a boolean".to_string())?;
        return Ok(!enabled);
    }
    if let Some(effort) = reasoning_effort {
        match effort.trim().to_ascii_lowercase().as_str() {
            "none" | "off" | "disabled" => return Ok(true),
            "low" | "medium" | "high" => return Ok(false),
            other => {
                return Err(format!(
                    "unsupported reasoning_effort '{other}'; expected none, low, medium, or high"
                ));
            }
        }
    }
    Ok(false)
}

/// Appends an empty `<think></think>` prefill block when thinking is disabled so
/// Qwen3 / DeepSeek-R1 style thinking models emit direct assistant content immediately.
pub(crate) fn apply_thinking_prefill(mut prompt: String, disable_thinking: bool) -> String {
    if !disable_thinking || prompt.ends_with("</think>\n") {
        return prompt;
    }
    if prompt.ends_with("<think>\n") {
        prompt.push_str("\n</think>\n");
    } else if prompt.ends_with("<think>") {
        prompt.push_str("\n\n</think>\n");
    } else {
        prompt.push_str("<think>\n\n</think>\n");
    }
    prompt
}

#[derive(Debug, Clone, PartialEq, Eq)]
enum ToolChoicePolicy {
    Auto,
    None,
    Required,
    Named(String),
}

fn tool_def_name(tool: &Value) -> Option<&str> {
    tool.get("function")
        .and_then(|f| f.get("name"))
        .and_then(Value::as_str)
        .or_else(|| tool.get("name").and_then(Value::as_str))
        .map(str::trim)
        .filter(|s| !s.is_empty())
}

fn parse_tool_choice(
    tool_choice: Option<&Value>,
    tools: Option<&[Value]>,
) -> std::result::Result<ToolChoicePolicy, String> {
    match tool_choice {
        None => Ok(ToolChoicePolicy::Auto),
        Some(Value::String(s)) if s == "auto" => Ok(ToolChoicePolicy::Auto),
        Some(Value::String(s)) if s == "none" => Ok(ToolChoicePolicy::None),
        Some(Value::String(s)) if s == "required" => {
            if tools.is_none_or(<[Value]>::is_empty) {
                return Err(
                    "tool_choice \"required\" requires at least one tool in `tools`".to_string(),
                );
            }
            Ok(ToolChoicePolicy::Required)
        }
        Some(Value::Object(map)) => {
            let kind = map.get("type").and_then(Value::as_str);
            let name = map
                .get("function")
                .and_then(|f| f.get("name"))
                .and_then(Value::as_str)
                .map(str::trim)
                .filter(|s| !s.is_empty());
            match (kind, name) {
                (Some("function"), Some(fn_name)) => {
                    let exists = tools
                        .unwrap_or(&[])
                        .iter()
                        .any(|t| tool_def_name(t) == Some(fn_name));
                    if !exists {
                        return Err(format!(
                            "tool_choice function '{fn_name}' is not present in `tools`"
                        ));
                    }
                    Ok(ToolChoicePolicy::Named(fn_name.to_string()))
                }
                _ => Err(format!(
                    "unsupported tool_choice {}; expected \"auto\", \"none\", \"required\", or {{\"type\": \"function\", \"function\": {{\"name\": \"...\"}}}}",
                    Value::Object(map.clone())
                )),
            }
        }
        Some(other) => Err(format!(
            "unsupported tool_choice {other}; expected \"auto\", \"none\", \"required\", or {{\"type\": \"function\", \"function\": {{\"name\": \"...\"}}}}"
        )),
    }
}

impl ToolChoicePolicy {
    fn allows_tool_call(&self, name: &str) -> bool {
        match self {
            Self::Auto | Self::Required => true,
            Self::None => false,
            Self::Named(expected) => expected == name,
        }
    }

    fn inject_into_messages(&self, messages: &mut Vec<ChatMessage>, tools: Option<&[Value]>) {
        let Some(tools) = tools.filter(|t| !t.is_empty()) else {
            return;
        };
        match self {
            Self::None => {}
            Self::Auto => inject_tools_into_messages(messages, tools),
            Self::Required => {
                inject_tools_into_messages(messages, tools);
                if let Some(sys) = messages.first_mut()
                    && sys.role == "system"
                {
                    sys.content
                        .push_str("\nYou must call one of the provided tools.");
                }
            }
            Self::Named(target) => {
                let focused: Vec<Value> = tools
                    .iter()
                    .filter(|t| tool_def_name(t) == Some(target.as_str()))
                    .cloned()
                    .collect();
                inject_tools_into_messages(
                    messages,
                    if focused.is_empty() { tools } else { &focused },
                );
                if let Some(sys) = messages.first_mut()
                    && sys.role == "system"
                {
                    sys.content
                        .push_str(&format!("\nYou must call the `{target}` tool."));
                }
            }
        }
    }

    fn filter_stream_deltas(
        &self,
        deltas: Vec<StreamDelta>,
        next_tool_call_index: &mut usize,
    ) -> Vec<StreamDelta> {
        let mut out = Vec::with_capacity(deltas.len());
        for delta in deltas {
            match delta {
                StreamDelta::ToolCall {
                    id,
                    name,
                    arguments,
                    ..
                } => {
                    if self.allows_tool_call(&name) {
                        let index = *next_tool_call_index;
                        *next_tool_call_index += 1;
                        out.push(StreamDelta::ToolCall {
                            index,
                            id,
                            name,
                            arguments,
                        });
                    }
                }
                other => out.push(other),
            }
        }
        out
    }
}

pub(crate) async fn chat_completions(
    State(state): State<AppState>,
    Json(req): Json<ChatCompletionRequest>,
) -> Response {
    let entry = match resolve_model(&state, req.model.as_deref()) {
        Ok(e) => e,
        Err(resp) => return *resp,
    };

    let tool_choice_policy = match parse_tool_choice(req.tool_choice.as_ref(), req.tools.as_deref())
    {
        Ok(p) => p,
        Err(msg) => return api_error(StatusCode::BAD_REQUEST, msg),
    };

    let sample = LsSampleParams {
        temperature: req.temperature.unwrap_or(0.0),
        top_p: req.top_p.unwrap_or(0.95),
        min_p: req.min_p.unwrap_or(0.0),
        top_k: req.top_k.unwrap_or(40),
        repeat_penalty: req.repeat_penalty.unwrap_or(1.0),
        frequency_penalty: req.frequency_penalty.unwrap_or(0.0),
        presence_penalty: req.presence_penalty.unwrap_or(0.0),
        penalty_last_n: req.penalty_last_n.unwrap_or(64),
        seed: req.seed.unwrap_or_else(next_random_seed),
    };
    if let Err(msg) = sample.validate() {
        return api_error(StatusCode::BAD_REQUEST, msg);
    }
    let disable_thinking = match resolve_disable_thinking(
        req.enable_thinking,
        req.reasoning_effort.as_deref(),
        req.chat_template_kwargs.as_ref(),
    ) {
        Ok(v) => v,
        Err(msg) => return api_error(StatusCode::BAD_REQUEST, msg),
    };

    let mut messages: Vec<ChatMessage> = match req
        .messages
        .iter()
        .map(IncomingChatMessage::to_chat_message)
        .collect::<std::result::Result<Vec<_>, _>>()
    {
        Ok(msgs) => msgs,
        Err(msg) => return api_error(StatusCode::BAD_REQUEST, msg),
    };

    tool_choice_policy.inject_into_messages(&mut messages, req.tools.as_deref());

    let effective_ctx = if state.config.n_ctx == 0 {
        2048
    } else {
        state.config.n_ctx
    } as usize;
    let max_tokens = req
        .max_completion_tokens
        .or(req.max_tokens)
        .unwrap_or(512)
        .clamp(1, effective_ctx);
    let compiled_rf = match req.response_format.as_ref() {
        Some(rf) => match layerstream_core::compile_response_format(rf, false) {
            Ok(c) => Some(c),
            Err(e) => return api_error(StatusCode::BAD_REQUEST, format!("{e:#}")),
        },
        None => None,
    };
    let (expects_json, grammar) = match compiled_rf {
        Some(c) => (c.expects_json, c.grammar),
        None => (false, None),
    };
    // Acquire queue admission permit SYNCHRONOUSLY after all 400 validation checks and before
    // returning 200 OK SSE headers so invalid payloads always get 400 and queue saturation gets 503.
    let permit = match state.residency.try_acquire_admission() {
        Ok(p) => p,
        Err(err) => return api_error(StatusCode::SERVICE_UNAVAILABLE, err.to_string()),
    };
    let opts = GenerateOptions {
        max_tokens,
        sample,
        stop: req.stop.map(StopSpec::into_vec).unwrap_or_default(),
        enable_ngram_speculation: state.config.enable_ngram_speculation,
        max_draft_tokens: state.config.max_draft_tokens,
        grammar,
    };

    let req_id = format!("chatcmpl-ls-{}", unix_now_nanos());
    let created = unix_now();
    let model_id = entry.id.clone();

    if req.stream {
        let (tx, rx) = mpsc::channel::<Result<Event, Infallible>>(64);
        let cancelled = Arc::new(AtomicBool::new(state.shutdown.load(Ordering::SeqCst)));
        let cancel_worker = cancelled.clone();
        let state_bg = state.clone();

        tokio::spawn(async move {
            let mut lease = tokio::select! {
                biased;
                _ = tx.closed() => return,
                lease = state_bg.residency.lock_with_permit(permit) => lease,
            };
            if cancel_worker.load(Ordering::Relaxed)
                || state_bg.shutdown.load(Ordering::Relaxed)
                || tx.is_closed()
            {
                return;
            }
            let _active_guard = state_bg.register_active_cancel(cancel_worker.clone());

            let state_load = state_bg.clone();
            let entry_bg = entry.clone();
            let model_bg = model_id.clone();
            let req_id_bg = req_id.clone();
            let tx_stream = tx.clone();
            let mut shutdown_rx = state_bg.subscribe_shutdown();

            let _ = tokio::task::spawn_blocking(move || {
                if cancel_worker.load(Ordering::Relaxed) {
                    return;
                }
                let pair = match lease
                    .get_or_load(&residency_key(&entry_bg), || state_load.load_pair(&entry_bg))
                {
                    Ok(p) => p,
                    Err(err) => {
                        tracing::error!("model load error: {err:#}");
                        let err_chunk =
                            json!({"error": {"message": format!("{err:#}"), "type": "server_error"}});
                        let _ = send_sse_event(
                            &tx_stream,
                            Event::default().data(err_chunk.to_string()),
                            &cancel_worker,
                            &mut shutdown_rx,
                        );
                        return;
                    }
                };

                let prompt = match pair.target.apply_chat_template(&messages, true) {
                    Ok(p) => apply_thinking_prefill(p, disable_thinking),
                    Err(err) => {
                        tracing::error!("chat template error: {err:#}");
                        let err_chunk =
                            json!({"error": {"message": format!("{err:#}"), "type": "server_error"}});
                        let _ = send_sse_event(
                            &tx_stream,
                            Event::default().data(err_chunk.to_string()),
                            &cancel_worker,
                            &mut shutdown_rx,
                        );
                        return;
                    }
                };

                // Initial role delta
                let role_chunk = json!({
                    "id": req_id_bg,
                    "object": "chat.completion.chunk",
                    "created": created,
                    "model": model_bg,
                    "choices": [{
                        "index": 0,
                        "delta": { "role": "assistant" },
                        "finish_reason": null,
                    }]
                });
                if !send_sse_event(
                    &tx_stream,
                    Event::default().data(role_chunk.to_string()),
                    &cancel_worker,
                    &mut shutdown_rx,
                ) {
                    return;
                }

                let t0 = std::time::Instant::now();
                let mut tag_parser = StreamTagParser::new();
                let mut emitted_tool_call = false;
                let mut next_tool_call_index = 0usize;
                let res = pair.target.generate_stream_with_cancel(
                    &prompt,
                    &opts,
                    pair.draft.as_mut(),
                    Some(&cancel_worker),
                    |_tok, piece| {
                        if cancel_worker.load(Ordering::Relaxed) {
                            return false;
                        }
                        if expects_json {
                            emit_stream_deltas(
                                vec![StreamDelta::Content(piece.to_string())],
                                &req_id_bg,
                                created,
                                &model_bg,
                                &tx_stream,
                                &cancel_worker,
                                &mut shutdown_rx,
                            )
                        } else {
                            let deltas = tool_choice_policy.filter_stream_deltas(
                                tag_parser.push(piece),
                                &mut next_tool_call_index,
                            );
                            if deltas
                                .iter()
                                .any(|d| matches!(d, StreamDelta::ToolCall { .. }))
                            {
                                emitted_tool_call = true;
                            }
                            emit_stream_deltas(
                                deltas,
                                &req_id_bg,
                                created,
                                &model_bg,
                                &tx_stream,
                                &cancel_worker,
                                &mut shutdown_rx,
                            )
                        }
                    },
                );

                let finish = match res {
                    Ok(summary) => {
                        if summary.finish_reason == "cancelled" {
                            false
                        } else {
                            state_load.record_inference(
                                &model_bg,
                                &summary,
                                t0.elapsed(),
                                &pair.target,
                            );
                            let flushed_ok = if !expects_json {
                                let flushed = tool_choice_policy.filter_stream_deltas(
                                    tag_parser.flush(),
                                    &mut next_tool_call_index,
                                );
                                if flushed
                                    .iter()
                                    .any(|d| matches!(d, StreamDelta::ToolCall { .. }))
                                {
                                    emitted_tool_call = true;
                                }
                                emit_stream_deltas(
                                    flushed,
                                    &req_id_bg,
                                    created,
                                    &model_bg,
                                    &tx_stream,
                                    &cancel_worker,
                                    &mut shutdown_rx,
                                )
                            } else {
                                true
                            };
                            if !flushed_ok {
                                false
                            } else {
                                let finish_reason = if !expects_json && emitted_tool_call {
                                    "tool_calls".to_string()
                                } else {
                                    summary.finish_reason
                                };
                                let final_chunk = json!({
                                    "id": req_id_bg,
                                    "object": "chat.completion.chunk",
                                    "created": created,
                                    "model": model_bg,
                                    "choices": [{
                                        "index": 0,
                                        "delta": {},
                                        "finish_reason": finish_reason,
                                    }],
                                    "usage": {
                                        "prompt_tokens": summary.prompt_tokens,
                                        "completion_tokens": summary.completion_tokens,
                                        "total_tokens": summary.prompt_tokens + summary.completion_tokens,
                                    }
                                });
                                send_sse_event(
                                    &tx_stream,
                                    Event::default().data(final_chunk.to_string()),
                                    &cancel_worker,
                                    &mut shutdown_rx,
                                )
                            }
                        }
                    }
                    Err(err) if err.downcast_ref::<CancelledError>().is_some() => false,
                    Err(err) => {
                        tracing::error!("stream generation failed: {err:#}");
                        let kind = if err.downcast_ref::<PromptTooLongError>().is_some() {
                            "invalid_request_error"
                        } else {
                            "server_error"
                        };
                        let err_chunk = json!({"error": {"message": format!("{err:#}"), "type": kind}});
                        let _ = send_sse_event(
                            &tx_stream,
                            Event::default().data(err_chunk.to_string()),
                            &cancel_worker,
                            &mut shutdown_rx,
                        );
                        false
                    }
                };
                if finish {
                    let _ = send_sse_event(
                        &tx_stream,
                        Event::default().data("[DONE]"),
                        &cancel_worker,
                        &mut shutdown_rx,
                    );
                }
            })
            .await;
        });

        let guard = Arc::new(CancelOnDrop(cancelled));
        let stream = tokio_stream::StreamExt::map(ReceiverStream::new(rx), move |ev| {
            let _keep_guard = &guard;
            ev
        });
        return Sse::new(stream)
            .keep_alive(KeepAlive::default())
            .into_response();
    }

    // Non-streaming JSON response (with CancelOnDrop so client TCP disconnect aborts prefill/decode!).
    let cancelled = Arc::new(AtomicBool::new(state.shutdown.load(Ordering::SeqCst)));
    let _cancel_guard = CancelOnDrop(cancelled.clone());
    let mut lease = state.residency.lock_with_permit(permit).await;
    if cancelled.load(Ordering::Relaxed) || state.shutdown.load(Ordering::Relaxed) {
        return api_error(StatusCode::SERVICE_UNAVAILABLE, "request cancelled");
    }
    let _active_guard = state.register_active_cancel(cancelled.clone());

    let state_bg = state.clone();
    let cancel_worker = cancelled.clone();
    let result = tokio::task::spawn_blocking(
        move || -> Result<(String, layerstream_core::GenerateSummary)> {
            if cancel_worker.load(Ordering::Relaxed) {
                return Err(CancelledError.into());
            }
            let pair = lease.get_or_load(&residency_key(&entry), || state_bg.load_pair(&entry))?;
            let prompt = apply_thinking_prefill(
                pair.target.apply_chat_template(&messages, true)?,
                disable_thinking,
            );
            let mut raw_output = String::new();
            let t0 = std::time::Instant::now();
            let summary = pair.target.generate_stream_with_cancel(
                &prompt,
                &opts,
                pair.draft.as_mut(),
                Some(&cancel_worker),
                |_tok, piece| {
                    if cancel_worker.load(Ordering::Relaxed) {
                        return false;
                    }
                    raw_output.push_str(piece);
                    true
                },
            )?;
            if summary.finish_reason != "cancelled" {
                state_bg.record_inference(&entry.id, &summary, t0.elapsed(), &pair.target);
            }
            Ok((raw_output, summary))
        },
    )
    .await;

    match result {
        Ok(Ok((raw_output, summary))) => {
            if summary.finish_reason == "cancelled" {
                return api_error(StatusCode::SERVICE_UNAVAILABLE, "request cancelled");
            }
            let parsed = if expects_json {
                layerstream_core::ParsedAssistantOutput {
                    content: raw_output,
                    reasoning_content: None,
                    tool_calls: Vec::new(),
                }
            } else {
                parse_assistant_output(&raw_output)
            };
            let tool_calls: Vec<_> = parsed
                .tool_calls
                .into_iter()
                .filter(|tc| tool_choice_policy.allows_tool_call(&tc.function.name))
                .collect();
            let finish_reason = if !tool_calls.is_empty() {
                "tool_calls".to_string()
            } else {
                summary.finish_reason
            };
            let mut msg = json!({
                "role": "assistant",
                "content": if parsed.content.is_empty() && !tool_calls.is_empty() {
                    Value::Null
                } else {
                    json!(parsed.content)
                },
            });
            if let Some(rc) = parsed.reasoning_content {
                msg["reasoning_content"] = json!(rc);
            }
            if !tool_calls.is_empty() {
                msg["tool_calls"] = json!(tool_calls);
            }

            Json(json!({
                "id": req_id,
                "object": "chat.completion",
                "created": created,
                "model": model_id,
                "choices": [{
                    "index": 0,
                    "message": msg,
                    "finish_reason": finish_reason,
                }],
                "usage": {
                    "prompt_tokens": summary.prompt_tokens,
                    "completion_tokens": summary.completion_tokens,
                    "total_tokens": summary.prompt_tokens + summary.completion_tokens,
                }
            }))
            .into_response()
        }
        Ok(Err(err)) if err.downcast_ref::<PromptTooLongError>().is_some() => {
            api_error(StatusCode::BAD_REQUEST, format!("{err:#}"))
        }
        Ok(Err(err)) if err.downcast_ref::<CancelledError>().is_some() => {
            api_error(StatusCode::SERVICE_UNAVAILABLE, "request cancelled")
        }
        Ok(Err(err)) => api_error(StatusCode::INTERNAL_SERVER_ERROR, format!("{err:#}")),
        Err(err) => api_error(
            StatusCode::INTERNAL_SERVER_ERROR,
            format!("worker panicked: {err}"),
        ),
    }
}

#[cfg(test)]
mod tests {
    use layerstream_core::ChatMessage;
    use serde_json::{Map, Value, json};

    use super::{
        StreamDelta, ToolChoicePolicy, apply_thinking_prefill, parse_tool_choice,
        resolve_disable_thinking,
    };

    #[test]
    fn resolve_disable_thinking_honors_precedence_and_validates_inputs() {
        assert!(!resolve_disable_thinking(None, None, None).unwrap());
        assert!(resolve_disable_thinking(Some(false), Some("high"), None).unwrap());
        assert!(!resolve_disable_thinking(Some(true), Some("none"), None).unwrap());

        let mut kwargs = Map::new();
        kwargs.insert("enable_thinking".into(), json!(false));
        assert!(resolve_disable_thinking(None, Some("high"), Some(&kwargs)).unwrap());

        kwargs.insert("enable_thinking".into(), json!("nope"));
        assert!(resolve_disable_thinking(None, None, Some(&kwargs)).is_err());

        assert!(resolve_disable_thinking(None, Some("none"), None).unwrap());
        assert!(resolve_disable_thinking(None, Some("OFF"), None).unwrap());
        assert!(!resolve_disable_thinking(None, Some("medium"), None).unwrap());
        assert!(resolve_disable_thinking(None, Some("turbo"), None).is_err());

        let mut null_kwargs = Map::new();
        null_kwargs.insert("enable_thinking".into(), Value::Null);
        assert!(resolve_disable_thinking(None, Some("disabled"), Some(&null_kwargs)).unwrap());
    }

    #[test]
    fn apply_thinking_prefill_appends_empty_think_block_once() {
        let base = "<|im_start|>assistant\n".to_string();
        assert_eq!(apply_thinking_prefill(base.clone(), false), base);
        let disabled = apply_thinking_prefill(base, true);
        assert!(disabled.ends_with("<think>\n\n</think>\n"));
        assert_eq!(apply_thinking_prefill(disabled.clone(), true), disabled);
    }

    #[test]
    fn parse_tool_choice_supports_required_and_named_function_strictly() {
        let tools = vec![
            json!({"type": "function", "function": {"name": "get_weather", "parameters": {}}}),
            json!({"type": "function", "function": {"name": "search_docs", "parameters": {}}}),
        ];

        assert_eq!(
            parse_tool_choice(None, Some(&tools)).unwrap(),
            ToolChoicePolicy::Auto
        );
        assert_eq!(
            parse_tool_choice(Some(&json!("auto")), Some(&tools)).unwrap(),
            ToolChoicePolicy::Auto
        );
        assert_eq!(
            parse_tool_choice(Some(&json!("none")), Some(&tools)).unwrap(),
            ToolChoicePolicy::None
        );
        assert_eq!(
            parse_tool_choice(Some(&json!("required")), Some(&tools)).unwrap(),
            ToolChoicePolicy::Required
        );
        assert!(parse_tool_choice(Some(&json!("required")), None).is_err());
        assert!(parse_tool_choice(Some(&json!("required")), Some(&[])).is_err());

        let named = json!({"type": "function", "function": {"name": "get_weather"}});
        let policy = parse_tool_choice(Some(&named), Some(&tools)).unwrap();
        assert_eq!(policy, ToolChoicePolicy::Named("get_weather".to_string()));
        assert!(policy.allows_tool_call("get_weather"));
        assert!(!policy.allows_tool_call("search_docs"));

        // Unknown function name or invalid object shapes fail closed.
        let missing = json!({"type": "function", "function": {"name": "not_defined"}});
        assert!(parse_tool_choice(Some(&missing), Some(&tools)).is_err());
        assert!(parse_tool_choice(Some(&json!({"type": "custom"})), Some(&tools)).is_err());
        assert!(parse_tool_choice(Some(&json!("bogus")), Some(&tools)).is_err());

        // Named policy focuses the system prompt and filters mismatched tool deltas.
        let mut msgs = vec![ChatMessage {
            role: "user".to_string(),
            content: "weather?".to_string(),
        }];
        policy.inject_into_messages(&mut msgs, Some(&tools));
        assert_eq!(msgs[0].role, "system");
        assert!(msgs[0].content.contains("get_weather"));
        assert!(!msgs[0].content.contains("search_docs"));
        assert!(
            msgs[0]
                .content
                .contains("You must call the `get_weather` tool.")
        );

        let mut next_idx = 0usize;
        let filtered = policy.filter_stream_deltas(
            vec![
                StreamDelta::Content("hi".to_string()),
                StreamDelta::ToolCall {
                    index: 0,
                    id: "call_1".to_string(),
                    name: "search_docs".to_string(),
                    arguments: "{}".to_string(),
                },
                StreamDelta::ToolCall {
                    index: 1,
                    id: "call_2".to_string(),
                    name: "get_weather".to_string(),
                    arguments: "{}".to_string(),
                },
            ],
            &mut next_idx,
        );
        assert_eq!(filtered.len(), 2);
        assert_eq!(next_idx, 1);
        assert!(
            matches!(filtered[1], StreamDelta::ToolCall { index: 0, ref name, .. } if name == "get_weather"),
            "kept tool call must be re-indexed contiguously from 0: {filtered:?}"
        );
    }

    #[test]
    fn apply_thinking_prefill_does_not_duplicate_open_think_tag() {
        assert_eq!(
            apply_thinking_prefill("<|im_start|>assistant\n".to_string(), true),
            "<|im_start|>assistant\n<think>\n\n</think>\n"
        );
        assert_eq!(
            apply_thinking_prefill("<|im_start|>assistant\n<think>\n".to_string(), true),
            "<|im_start|>assistant\n<think>\n\n</think>\n"
        );
        assert_eq!(
            apply_thinking_prefill("<|im_start|>assistant\n<think>".to_string(), true),
            "<|im_start|>assistant\n<think>\n\n</think>\n"
        );
        assert_eq!(
            apply_thinking_prefill(
                "<|im_start|>assistant\n<think>\n\n</think>\n".to_string(),
                true
            ),
            "<|im_start|>assistant\n<think>\n\n</think>\n"
        );
    }
}
