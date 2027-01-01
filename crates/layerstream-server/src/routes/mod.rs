//! OpenAI-compatible HTTP routes (`/v1/models`, `/v1/chat/completions`, `/v1/completions`, `/health`)
//! with SSE streaming, tool-call & thinking extraction, client-disconnect cancellation, and
//! lazy 0-VRAM idle residency.

mod auth;
mod chat;
mod completions;
mod sse;
mod state;

pub use auth::{
    WORKER_TOKEN_HEADER, api_error, build_router_with_api_key, build_router_with_token,
    with_api_key_auth,
};
pub use state::{
    AppState, InferenceTelemetry, LoadedPair, MIN_STREAMING_STORAGE_MIB_S, OVERSIZE_GUARD_BYTES,
    ServerConfig, VRAM_FIT_HEADROOM_BYTES, evaluate_slow_storage_guard, format_prometheus_metrics,
};

use axum::extract::{DefaultBodyLimit, State};
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use axum::{Json, Router};
use serde_json::{Value, json};

use crate::registry::{ModelEntry, ModelRegistry};

use chat::chat_completions;
use completions::text_completions;
use state::unix_now;

pub const MAX_REQUEST_BODY_BYTES: usize = 16 * 1024 * 1024;

pub fn build_router(state: AppState) -> Router {
    Router::new()
        .route("/health", get(health))
        .route("/metrics", get(metrics))
        .route("/v1/models", get(list_models))
        .route("/v1/unload", post(unload_model))
        .route("/v1/chat/completions", post(chat_completions))
        .route("/v1/completions", post(text_completions))
        .layer(DefaultBodyLimit::max(MAX_REQUEST_BODY_BYTES))
        .with_state(state)
}

async fn metrics(State(state): State<AppState>) -> impl IntoResponse {
    let body = format_prometheus_metrics(
        state.residency.is_loaded(),
        state.model_count(),
        false,
        &state.telemetry_snapshot(),
    );
    (
        [(
            axum::http::header::CONTENT_TYPE,
            "text/plain; version=0.0.4; charset=utf-8",
        )],
        body,
    )
}

async fn unload_model(State(state): State<AppState>) -> impl IntoResponse {
    let unloaded = state.residency.evict_now().await;
    if unloaded {
        tracing::info!("unloaded layerstream model via /v1/unload");
    }
    Json(json!({
        "unloaded": unloaded,
        "loaded": state.residency.is_loaded(),
        "worker_isolated": false,
    }))
}

async fn health(State(state): State<AppState>) -> impl IntoResponse {
    let (loading_status, loading_error) = state.loading_snapshot();
    if loading_error.is_some() {
        // `/health` is intentionally unauthenticated for liveness probes; keep raw OS/path
        // details in server logs (recorded once when loading fails) rather than exposing them here.
        return (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({
                "status": "error",
                "error": "model loading failed",
                "models": state.model_count(),
                "loaded": state.residency.is_loaded(),
            })),
        )
            .into_response();
    }
    if loading_status.is_some() {
        return (
            StatusCode::SERVICE_UNAVAILABLE,
            Json(json!({
                "status": "loading",
                "models": state.model_count(),
                "loaded": false,
            })),
        )
            .into_response();
    }
    Json(json!({
        "status": "ok",
        "models": state.model_count(),
        "loaded": state.residency.is_loaded(),
    }))
    .into_response()
}

pub fn models_list_json(registry: &ModelRegistry) -> Value {
    let now = unix_now();
    let data: Vec<Value> = registry
        .list()
        .into_iter()
        .map(|entry| {
            json!({
                "id": entry.id,
                "object": "model",
                "created": now,
                "owned_by": "layerstream",
                "workload_class": "causal_generation",
                "availability": "loadable",
                "meta": {
                    "architecture": entry.meta.architecture,
                    "n_layers": entry.meta.n_layers,
                    "context_length": entry.meta.context_length,
                    "file_bytes": entry.meta.total_file_bytes,
                }
            })
        })
        .collect();

    json!({
        "object": "list",
        "data": data,
    })
}

async fn list_models(State(state): State<AppState>) -> impl IntoResponse {
    let payload = models_list_json(&state.registry.read());
    Json(payload)
}

pub(crate) fn resolve_model(
    state: &AppState,
    requested: Option<&str>,
) -> std::result::Result<ModelEntry, Box<Response>> {
    let (loading_status, loading_error) = state.loading_snapshot();
    if let Some(err) = loading_error {
        return Err(Box::new(api_error(
            StatusCode::INTERNAL_SERVER_ERROR,
            format!("background model download failed: {err}"),
        )));
    }
    if let Some(status) = loading_status {
        return Err(Box::new(api_error(
            StatusCode::SERVICE_UNAVAILABLE,
            format!("model is still downloading: {status}"),
        )));
    }
    let registry = state.registry.read();
    if let Some(id) = requested {
        if let Some(entry) = registry.get(id) {
            return Ok(entry.clone());
        }
        return Err(Box::new(api_error(
            StatusCode::NOT_FOUND,
            format!("model '{id}' not found in layerstream registry"),
        )));
    }
    registry.first().cloned().ok_or_else(|| {
        Box::new(api_error(
            StatusCode::NOT_FOUND,
            "no models configured in layerstream",
        ))
    })
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;
    use std::sync::atomic::{AtomicBool, Ordering};
    use std::time::Duration;

    use axum::response::sse::Event;
    use layerstream_core::KvCacheType;
    use serde_json::json;
    use tokio::sync::mpsc;

    use crate::parse::IncomingChatMessage;
    use crate::registry::ModelRegistry;

    use super::sse::send_sse_event;
    use super::{AppState, ServerConfig, resolve_model};

    #[test]
    fn chat_message_accepts_text_parts_and_rejects_multimodal_parts() {
        let ok_msg = IncomingChatMessage {
            role: "user".to_string(),
            content: json!([
                {"type": "text", "text": "hello"},
                {"type": "text", "text": "world"}
            ]),
            tool_calls: None,
            tool_call_id: None,
            name: None,
        };
        let converted = ok_msg.to_chat_message().unwrap();
        assert_eq!(converted.content, "hello\nworld");

        let bad_msg = IncomingChatMessage {
            role: "user".to_string(),
            content: json!([
                {"type": "text", "text": "describe this"},
                {"type": "image_url", "image_url": {"url": "https://example.com/a.png"}}
            ]),
            tool_calls: None,
            tool_call_id: None,
            name: None,
        };
        let err = bad_msg.to_chat_message().unwrap_err();
        assert!(err.contains("image_url"), "unexpected error: {err}");
    }

    #[test]
    fn app_state_shutdown_cancels_active_and_late_requests_and_reaper_skips_zero_timeout() {
        let cfg = ServerConfig {
            registry: ModelRegistry::default(),
            n_ctx: 2048,
            n_batch: 256,
            n_threads: 1,
            resident_layers: None,
            vram_budget_bytes: 0,
            vram_budget_auto: false,
            kv_cache_type: KvCacheType::F16,
            use_gpu: false,
            allow_slow: false,
            prefer_direct_io: false,
            cpu_embeddings: false,
            cpu_head: false,
            stream_head: false,
            moe_active_streaming: false,
            io_threads: None,
            expert_cache_bytes: None,
            idle_timeout: Duration::ZERO,
            enable_ngram_speculation: false,
            max_draft_tokens: 0,
            max_queued_requests: 1,
        };
        let state = AppState::new(cfg);

        assert!(state.spawn_reaper().is_none());
        assert_eq!(state.model_count(), 0);
        assert!(state.registry_snapshot().is_empty());

        let active_flag = Arc::new(AtomicBool::new(false));
        let _guard = state.register_active_cancel(active_flag.clone());
        assert!(!active_flag.load(Ordering::SeqCst));

        state.request_shutdown();
        assert!(active_flag.load(Ordering::SeqCst));

        // Registering a cancel flag after shutdown immediately marks it cancelled.
        let late_flag = Arc::new(AtomicBool::new(false));
        let _late_guard = state.register_active_cancel(late_flag.clone());
        assert!(late_flag.load(Ordering::SeqCst));

        // Loading status / error transitions and resolve_model error paths.
        state.set_loading_status(Some("downloading".to_string()));
        assert!(resolve_model(&state, None).is_err());
        state.set_loading_failed("network error".to_string());
        assert!(state.loading_status().is_none());
        assert!(resolve_model(&state, None).is_err());
        state.set_loading_error(None);
        assert!(resolve_model(&state, Some("missing")).is_err());
        assert!(resolve_model(&state, None).is_err());
    }

    #[tokio::test]
    async fn send_sse_event_unblocks_on_shutdown_when_channel_full() {
        let state = AppState::new(ServerConfig {
            registry: ModelRegistry::default(),
            n_ctx: 2048,
            n_batch: 256,
            n_threads: 1,
            resident_layers: None,
            vram_budget_bytes: 0,
            vram_budget_auto: false,
            kv_cache_type: KvCacheType::F16,
            use_gpu: false,
            allow_slow: false,
            prefer_direct_io: false,
            cpu_embeddings: false,
            cpu_head: false,
            stream_head: false,
            moe_active_streaming: false,
            io_threads: None,
            expert_cache_bytes: None,
            idle_timeout: Duration::ZERO,
            enable_ngram_speculation: false,
            max_draft_tokens: 0,
            max_queued_requests: 1,
        });
        let (tx, rx) = mpsc::channel(1);
        tx.send(Ok(Event::default().data("fill"))).await.unwrap();
        let cancel = Arc::new(AtomicBool::new(false));
        let mut shutdown_rx = state.subscribe_shutdown();

        // Closed receiver returns false immediately.
        let (tx_closed, rx_closed) = mpsc::channel(1);
        drop(rx_closed);
        let cancel_closed = cancel.clone();
        let mut shutdown_rx_closed = shutdown_rx.clone();
        let sent_closed = tokio::task::spawn_blocking(move || {
            send_sse_event(
                &tx_closed,
                Event::default().data("closed"),
                &cancel_closed,
                &mut shutdown_rx_closed,
            )
        })
        .await
        .unwrap();
        assert!(!sent_closed);

        // Pre-cancelled flag returns false before blocking.
        let (tx_precancel, _rx_precancel) = mpsc::channel(1);
        let cancel_pre = Arc::new(AtomicBool::new(true));
        let mut shutdown_rx_pre = shutdown_rx.clone();
        let sent_pre = tokio::task::spawn_blocking(move || {
            send_sse_event(
                &tx_precancel,
                Event::default().data("precancel"),
                &cancel_pre,
                &mut shutdown_rx_pre,
            )
        })
        .await
        .unwrap();
        assert!(!sent_pre);

        let state_bg = state.clone();
        tokio::spawn(async move {
            tokio::time::sleep(Duration::from_millis(20)).await;
            state_bg.request_shutdown();
        });
        let sent = tokio::task::spawn_blocking(move || {
            send_sse_event(
                &tx,
                Event::default().data("blocked"),
                &cancel,
                &mut shutdown_rx,
            )
        })
        .await
        .unwrap();
        assert!(!sent);
        drop(rx);

        // #1641: Subscribers attaching after `request_shutdown()` with 0 prior receivers must
        // immediately observe `true` (via `send_replace`) instead of blocking on a full channel.
        let late_state = AppState::new(ServerConfig {
            registry: ModelRegistry::default(),
            n_ctx: 2048,
            n_batch: 256,
            n_threads: 1,
            resident_layers: None,
            vram_budget_bytes: 0,
            vram_budget_auto: false,
            kv_cache_type: KvCacheType::F16,
            use_gpu: false,
            allow_slow: false,
            prefer_direct_io: false,
            cpu_embeddings: false,
            cpu_head: false,
            stream_head: false,
            moe_active_streaming: false,
            io_threads: None,
            expert_cache_bytes: None,
            idle_timeout: Duration::ZERO,
            enable_ngram_speculation: false,
            max_draft_tokens: 0,
            max_queued_requests: 1,
        });
        late_state.request_shutdown();
        let mut late_rx = late_state.subscribe_shutdown();
        assert!(*late_rx.borrow());
        let (tx_late, _rx_late) = mpsc::channel(1);
        tx_late
            .send(Ok(Event::default().data("fill")))
            .await
            .unwrap();
        let late_cancel = Arc::new(AtomicBool::new(false));
        let sent_late = tokio::task::spawn_blocking(move || {
            send_sse_event(
                &tx_late,
                Event::default().data("late"),
                &late_cancel,
                &mut late_rx,
            )
        })
        .await
        .unwrap();
        assert!(!sent_late);
    }

    #[test]
    fn slow_storage_guard_enforces_in_inference_process_and_respects_vram_and_allow_slow() {
        use std::path::PathBuf;
        use std::sync::atomic::AtomicUsize;

        use layerstream_core::ModelMeta;

        use super::{ModelEntry, OVERSIZE_GUARD_BYTES, evaluate_slow_storage_guard};

        let big_bytes = 14 * 1024 * 1024 * 1024u64;
        let gpu_8g = Some((8 * 1024 * 1024 * 1024u64, 8 * 1024 * 1024 * 1024u64));
        let gpu_24g = Some((24 * 1024 * 1024 * 1024u64, 24 * 1024 * 1024 * 1024u64));

        // Direct evaluation: rejects oversize spill on slow storage when GPU probe ran
        // (including unknown GPU memory) and `--allow-slow` is false.
        let err =
            evaluate_slow_storage_guard("big", big_bytes, true, false, gpu_8g, false, Some(50.0))
                .expect_err("slow storage without --allow-slow must fail closed");
        assert!(err.to_string().contains("--allow-slow"), "{err:#}");
        assert!(err.to_string().contains("50 MiB/s"), "{err:#}");
        let err_unknown =
            evaluate_slow_storage_guard("big", big_bytes, true, false, None, false, Some(50.0))
                .expect_err("unknown GPU memory in inference process must still fail closed");
        assert!(
            err_unknown.to_string().contains("--allow-slow"),
            "{err_unknown:#}"
        );

        // `--allow-slow` or GPU-free parent (`gpu_probe_skipped == true`) downgrades to a warning.
        assert!(
            evaluate_slow_storage_guard("big", big_bytes, true, true, gpu_8g, false, Some(50.0))
                .unwrap()
                .is_some()
        );
        assert!(
            evaluate_slow_storage_guard("big", big_bytes, true, false, None, true, Some(50.0))
                .unwrap()
                .is_some()
        );

        // Model fits in VRAM, fast storage, small model, or `--no-gpu` all pass silently.
        assert!(
            evaluate_slow_storage_guard("big", big_bytes, true, false, gpu_24g, false, Some(50.0))
                .unwrap()
                .is_none()
        );
        assert!(
            evaluate_slow_storage_guard("big", big_bytes, true, false, gpu_8g, false, Some(500.0))
                .unwrap()
                .is_none()
        );
        assert!(
            evaluate_slow_storage_guard(
                "small",
                OVERSIZE_GUARD_BYTES - 1,
                true,
                false,
                gpu_8g,
                false,
                Some(50.0)
            )
            .unwrap()
            .is_none()
        );
        assert!(
            evaluate_slow_storage_guard("big", big_bytes, false, false, gpu_8g, false, Some(50.0))
                .unwrap()
                .is_none()
        );

        let make_state = |use_gpu: bool, allow_slow: bool| {
            AppState::new(ServerConfig {
                registry: ModelRegistry::default(),
                n_ctx: 2048,
                n_batch: 256,
                n_threads: 1,
                resident_layers: None,
                vram_budget_bytes: 0,
                vram_budget_auto: false,
                kv_cache_type: KvCacheType::F16,
                use_gpu,
                allow_slow,
                prefer_direct_io: true,
                cpu_embeddings: false,
                cpu_head: false,
                stream_head: false,
                moe_active_streaming: false,
                io_threads: None,
                expert_cache_bytes: None,
                idle_timeout: Duration::ZERO,
                enable_ngram_speculation: false,
                max_draft_tokens: 0,
                max_queued_requests: 1,
            })
        };
        let entry = ModelEntry {
            id: "big-14b".to_string(),
            path: PathBuf::from("/mnt/slow/big-14b.gguf"),
            draft_path: None,
            meta: ModelMeta {
                architecture: "qwen2".to_string(),
                name: Some("big-14b".to_string()),
                n_layers: 48,
                context_length: Some(32768),
                total_file_bytes: big_bytes,
                has_mtp: false,
            },
        };

        // Inference process guard rejects slow storage when `!allow_slow` and model exceeds VRAM,
        // including when `probe_gpu_memory` reports unknown memory (`None`).
        let strict_state = make_state(true, false);
        let err = strict_state
            .enforce_slow_storage_for_entry(&entry, |_| gpu_8g, |_, _| Some(50.0))
            .expect_err("worker load path must reject slow storage without --allow-slow");
        assert!(err.to_string().contains("big-14b"), "{err:#}");
        let err_none = strict_state
            .enforce_slow_storage_for_entry(&entry, |_| None, |_, _| Some(50.0))
            .expect_err("worker load path must not exempt unknown GPU memory");
        assert!(err_none.to_string().contains("big-14b"), "{err_none:#}");

        // Fast NVMe passes cleanly.
        assert_eq!(
            strict_state
                .enforce_slow_storage_for_entry(&entry, |_| gpu_8g, |_, _| Some(2000.0))
                .unwrap(),
            gpu_8g
        );

        // When model fits in VRAM, storage probe is skipped entirely.
        let storage_probes = AtomicUsize::new(0);
        assert_eq!(
            strict_state
                .enforce_slow_storage_for_entry(
                    &entry,
                    |_| gpu_24g,
                    |_, _| {
                        storage_probes.fetch_add(1, Ordering::Relaxed);
                        Some(50.0)
                    },
                )
                .unwrap(),
            gpu_24g
        );
        assert_eq!(storage_probes.load(Ordering::Relaxed), 0);

        // `--allow-slow` skips both GPU and storage probes.
        let gpu_probes = AtomicUsize::new(0);
        let allow_state = make_state(true, true);
        assert_eq!(
            allow_state
                .enforce_slow_storage_for_entry(
                    &entry,
                    |_| {
                        gpu_probes.fetch_add(1, Ordering::Relaxed);
                        gpu_8g
                    },
                    |_, _| {
                        storage_probes.fetch_add(1, Ordering::Relaxed);
                        Some(50.0)
                    },
                )
                .unwrap(),
            None
        );
        assert_eq!(gpu_probes.load(Ordering::Relaxed), 0);
        assert_eq!(storage_probes.load(Ordering::Relaxed), 0);
    }

    #[tokio::test]
    async fn metrics_endpoint_exports_prometheus_gauges_and_respects_api_key() {
        use axum::body::Body;
        use axum::http::{Request, StatusCode};
        use tower::ServiceExt;

        let state = AppState::new(ServerConfig {
            registry: ModelRegistry::default(),
            n_ctx: 512,
            n_batch: 64,
            n_threads: 2,
            resident_layers: Some(0),
            vram_budget_bytes: 0,
            vram_budget_auto: true,
            kv_cache_type: KvCacheType::Q8_0,
            use_gpu: false,
            allow_slow: false,
            prefer_direct_io: true,
            cpu_embeddings: false,
            cpu_head: false,
            stream_head: false,
            moe_active_streaming: true,
            io_threads: None,
            expert_cache_bytes: None,
            idle_timeout: Duration::from_secs(60),
            enable_ngram_speculation: false,
            max_draft_tokens: 0,
            max_queued_requests: 1,
        });
        state.record_inference_metrics("demo-14b", 120, 40, 2.0, 2500.0, 12, 48, "stop");
        let snap = state.telemetry_snapshot();
        assert_eq!(snap.requests_total, 1);
        assert_eq!(snap.last_model_id.as_deref(), Some("demo-14b"));
        assert!((snap.last_decode_tok_s - 20.0).abs() < 1e-6);

        let app = super::build_router_with_api_key(state, Some("secret-key".to_string()));
        let unauth = app
            .clone()
            .oneshot(
                Request::builder()
                    .uri("/metrics")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(unauth.status(), StatusCode::UNAUTHORIZED);

        let ok = app
            .oneshot(
                Request::builder()
                    .uri("/metrics")
                    .header("authorization", "Bearer secret-key")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(ok.status(), StatusCode::OK);
        let body = axum::body::to_bytes(ok.into_body(), 1024 * 64)
            .await
            .unwrap();
        let text = String::from_utf8(body.to_vec()).unwrap();
        assert!(text.contains("layerstream_requests_total 1"), "{text}");
        assert!(
            text.contains("layerstream_last_decode_tok_s 20.0000"),
            "{text}"
        );
        assert!(text.contains("layerstream_last_io_mib_s 2500.00"), "{text}");
        assert!(text.contains("layerstream_resident_layers 12"), "{text}");
        assert!(text.contains("layerstream_total_layers 48"), "{text}");
        assert!(text.contains("layerstream_worker_isolated 0"), "{text}");
    }
}
