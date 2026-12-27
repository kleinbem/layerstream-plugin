//! Server-Sent Events (SSE) delivery helpers with cancellation and graceful shutdown awareness.

use std::convert::Infallible;
use std::sync::atomic::{AtomicBool, Ordering};

use axum::response::sse::Event;
use serde_json::json;
use tokio::sync::mpsc;

use crate::parse::StreamDelta;

pub(crate) fn send_sse_event(
    tx: &mpsc::Sender<Result<Event, Infallible>>,
    event: Event,
    cancel: &AtomicBool,
    shutdown_rx: &mut tokio::sync::watch::Receiver<bool>,
) -> bool {
    if cancel.load(Ordering::Relaxed) || *shutdown_rx.borrow() {
        return false;
    }
    tokio::runtime::Handle::current().block_on(async {
        let mut ev = Some(event);
        loop {
            tokio::select! {
                biased;
                res = shutdown_rx.changed() => {
                    if res.is_err() || *shutdown_rx.borrow() {
                        return false;
                    }
                }
                permit = tx.reserve() => {
                    match permit {
                        Ok(permit) => {
                            permit.send(Ok(ev.take().expect("event present")));
                            return true;
                        }
                        Err(_) => return false,
                    }
                }
            }
        }
    })
}

pub(crate) fn emit_stream_deltas(
    deltas: Vec<StreamDelta>,
    req_id: &str,
    created: u64,
    model: &str,
    tx: &mpsc::Sender<Result<Event, Infallible>>,
    cancel: &AtomicBool,
    shutdown_rx: &mut tokio::sync::watch::Receiver<bool>,
) -> bool {
    for d in deltas {
        let delta_json = match d {
            StreamDelta::Content(s) if !s.is_empty() => json!({ "content": s }),
            StreamDelta::Reasoning(s) if !s.is_empty() => json!({ "reasoning_content": s }),
            StreamDelta::ToolCall {
                index,
                id,
                name,
                arguments,
            } => json!({
                "tool_calls": [{
                    "index": index,
                    "id": id,
                    "type": "function",
                    "function": {
                        "name": name,
                        "arguments": arguments,
                    }
                }]
            }),
            _ => continue,
        };
        let chunk = json!({
            "id": req_id,
            "object": "chat.completion.chunk",
            "created": created,
            "model": model,
            "choices": [{
                "index": 0,
                "delta": delta_json,
                "finish_reason": null,
            }]
        });
        if !send_sse_event(
            tx,
            Event::default().data(chunk.to_string()),
            cancel,
            shutdown_rx,
        ) {
            return false;
        }
    }
    true
}
