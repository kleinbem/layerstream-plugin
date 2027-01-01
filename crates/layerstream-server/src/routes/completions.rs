//! OpenAI `/v1/completions` handler (streaming SSE and non-streaming JSON).

use std::convert::Infallible;
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};

use anyhow::Result;
use axum::Json;
use axum::extract::State;
use axum::http::StatusCode;
use axum::response::sse::{Event, KeepAlive, Sse};
use axum::response::{IntoResponse, Response};
use layerstream_core::{CancelledError, GenerateOptions, LsSampleParams, PromptTooLongError};
use serde::Deserialize;
use serde_json::{Value, json};
use tokio::sync::mpsc;
use tokio_stream::wrappers::ReceiverStream;

use super::auth::api_error;
use super::resolve_model;
use super::sse::send_sse_event;
use super::state::{
    AppState, CancelOnDrop, StopSpec, next_random_seed, residency_key, unix_now, unix_now_nanos,
};

#[derive(Debug, Deserialize)]
pub(crate) struct TextCompletionRequest {
    model: Option<String>,
    prompt: String,
    #[serde(default)]
    stream: bool,
    #[serde(default)]
    max_tokens: Option<usize>,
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
}

pub(crate) async fn text_completions(
    State(state): State<AppState>,
    Json(req): Json<TextCompletionRequest>,
) -> Response {
    let entry = match resolve_model(&state, req.model.as_deref()) {
        Ok(e) => e,
        Err(resp) => return *resp,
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

    let permit = match state.residency.try_acquire_admission() {
        Ok(p) => p,
        Err(err) => return api_error(StatusCode::SERVICE_UNAVAILABLE, err.to_string()),
    };

    let compiled_rf = match req.response_format.as_ref() {
        Some(rf) => match layerstream_core::compile_response_format(rf, false) {
            Ok(c) => Some(c),
            Err(e) => return api_error(StatusCode::BAD_REQUEST, format!("{e:#}")),
        },
        None => None,
    };
    let effective_ctx = if state.config.n_ctx == 0 {
        2048
    } else {
        state.config.n_ctx
    } as usize;
    let opts = GenerateOptions {
        max_tokens: req.max_tokens.unwrap_or(256).clamp(1, effective_ctx),
        sample,
        stop: req.stop.map(StopSpec::into_vec).unwrap_or_default(),
        enable_ngram_speculation: state.config.enable_ngram_speculation,
        max_draft_tokens: state.config.max_draft_tokens,
        grammar: compiled_rf.and_then(|c| c.grammar),
    };

    let req_id = format!("cmpl-ls-{}", unix_now_nanos());
    let created = unix_now();
    let model_id = entry.id.clone();

    if req.stream {
        let (tx, rx) = mpsc::channel::<Result<Event, Infallible>>(64);
        let cancelled = Arc::new(AtomicBool::new(state.shutdown.load(Ordering::SeqCst)));
        let cancel_worker = cancelled.clone();
        let state_bg = state.clone();
        let prompt = req.prompt;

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
                let t0 = std::time::Instant::now();
                match pair.target.generate_stream_with_cancel(
                    &prompt,
                    &opts,
                    pair.draft.as_mut(),
                    Some(&cancel_worker),
                    |_tok, piece| {
                        if cancel_worker.load(Ordering::Relaxed) {
                            return false;
                        }
                        let chunk = json!({
                            "id": req_id_bg,
                            "object": "text_completion",
                            "created": created,
                            "model": model_bg,
                            "choices": [{
                                "text": piece,
                                "index": 0,
                                "finish_reason": null,
                            }]
                        });
                        send_sse_event(
                            &tx_stream,
                            Event::default().data(chunk.to_string()),
                            &cancel_worker,
                            &mut shutdown_rx,
                        )
                    },
                ) {
                    Ok(summary) if summary.finish_reason != "cancelled" => {
                        state_load.record_inference(
                            &model_bg,
                            &summary,
                            t0.elapsed(),
                            &pair.target,
                        );
                        let final_chunk = json!({
                            "id": req_id_bg,
                            "object": "text_completion",
                            "created": created,
                            "model": model_bg,
                            "choices": [{
                                "text": "",
                                "index": 0,
                                "finish_reason": summary.finish_reason,
                            }]
                        });
                        if send_sse_event(
                            &tx_stream,
                            Event::default().data(final_chunk.to_string()),
                            &cancel_worker,
                            &mut shutdown_rx,
                        ) {
                            let _ = send_sse_event(
                                &tx_stream,
                                Event::default().data("[DONE]"),
                                &cancel_worker,
                                &mut shutdown_rx,
                            );
                        }
                    }
                    Ok(_) => {}
                    Err(err) if err.downcast_ref::<CancelledError>().is_some() => {}
                    Err(err) => {
                        tracing::error!("text stream generation failed: {err:#}");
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
                    }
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

    let cancelled = Arc::new(AtomicBool::new(state.shutdown.load(Ordering::SeqCst)));
    let _cancel_guard = CancelOnDrop(cancelled.clone());
    let mut lease = state.residency.lock_with_permit(permit).await;
    if cancelled.load(Ordering::Relaxed) || state.shutdown.load(Ordering::Relaxed) {
        return api_error(StatusCode::SERVICE_UNAVAILABLE, "request cancelled");
    }
    let _active_guard = state.register_active_cancel(cancelled.clone());

    let state_bg = state.clone();
    let cancel_worker = cancelled.clone();
    let prompt = req.prompt;

    let result = tokio::task::spawn_blocking(
        move || -> Result<(String, layerstream_core::GenerateSummary)> {
            if cancel_worker.load(Ordering::Relaxed) {
                return Err(CancelledError.into());
            }
            let pair = lease.get_or_load(&residency_key(&entry), || state_bg.load_pair(&entry))?;
            let mut text = String::new();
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
                    text.push_str(piece);
                    true
                },
            )?;
            if summary.finish_reason != "cancelled" {
                state_bg.record_inference(&entry.id, &summary, t0.elapsed(), &pair.target);
            }
            Ok((text, summary))
        },
    )
    .await;

    match result {
        Ok(Ok((text, summary))) => {
            if summary.finish_reason == "cancelled" {
                return api_error(StatusCode::SERVICE_UNAVAILABLE, "request cancelled");
            }
            Json(json!({
                "id": req_id,
                "object": "text_completion",
                "created": created,
                "model": model_id,
                "choices": [{
                    "text": text,
                    "index": 0,
                    "finish_reason": summary.finish_reason,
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
