//! Coordinator HTTP router, liveness/model/unload endpoints, and streaming inference proxy.

use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};

use anyhow::Result;
use axum::body::Body;
use axum::extract::{DefaultBodyLimit, State};
use axum::http::{HeaderValue, Request, StatusCode, header};
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use axum::{Json, Router};
use bytes::Bytes;
use http_body_util::{BodyExt, Full};
use hyper::client::conn::http1;
use hyper_util::rt::TokioIo;
use layerstream_server::{
    MAX_REQUEST_BODY_BYTES, WORKER_TOKEN_HEADER, api_error, format_prometheus_metrics,
    models_list_json, with_api_key_auth,
};
use serde_json::{Value, json};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::{OwnedMutexGuard, mpsc};
use tokio_stream::wrappers::ReceiverStream;

use super::coordinator::{
    CoordinatorActivity, DropAbort, RunningWorker, WorkerCoordinator, stop_worker_locked,
};

fn build_coordinator_router(state: WorkerCoordinator) -> Router {
    Router::new()
        .route("/health", get(coord_health))
        .route("/metrics", get(coord_metrics))
        .route("/v1/models", get(coord_list_models))
        .route("/v1/unload", post(coord_unload))
        .route("/v1/chat/completions", post(coord_proxy_inference))
        .route("/v1/completions", post(coord_proxy_inference))
        .layer(DefaultBodyLimit::max(MAX_REQUEST_BODY_BYTES))
        .with_state(state)
}

async fn coord_metrics(State(state): State<WorkerCoordinator>) -> impl IntoResponse {
    let snap = state.telemetry_snapshot();
    let body = format_prometheus_metrics(state.is_loaded(), state.model_count(), true, &snap);
    (
        [(
            header::CONTENT_TYPE,
            "text/plain; version=0.0.4; charset=utf-8",
        )],
        body,
    )
}

fn build_coordinator_router_with_api_key(
    state: WorkerCoordinator,
    api_key: Option<String>,
) -> Router {
    with_api_key_auth(build_coordinator_router(state), api_key)
}

pub async fn serve_with_coordinator(
    listener: TcpListener,
    coordinator: WorkerCoordinator,
) -> Result<()> {
    serve_with_coordinator_and_api_key(listener, coordinator, None).await
}

pub async fn serve_with_coordinator_and_api_key(
    listener: TcpListener,
    coordinator: WorkerCoordinator,
    api_key: Option<String>,
) -> Result<()> {
    let _reaper = DropAbort(coordinator.spawn_reaper());
    let app = build_coordinator_router_with_api_key(coordinator, api_key);
    axum::serve(listener, app).await?;
    Ok(())
}

async fn coord_health(State(state): State<WorkerCoordinator>) -> impl IntoResponse {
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
                "loaded": state.is_loaded(),
                "worker_isolated": true,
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
                "worker_isolated": true,
            })),
        )
            .into_response();
    }
    Json(json!({
        "status": "ok",
        "models": state.model_count(),
        "loaded": state.is_loaded(),
        "worker_isolated": true,
    }))
    .into_response()
}

async fn coord_list_models(State(state): State<WorkerCoordinator>) -> impl IntoResponse {
    let payload = models_list_json(&state.registry.read());
    Json(payload)
}

async fn coord_unload(State(state): State<WorkerCoordinator>) -> impl IntoResponse {
    let unloaded = state.evict_now().await;
    if unloaded {
        tracing::info!(
            "unloaded isolated layerstream worker via /v1/unload (0 MB VRAM/UMA and 0 MB GPU driver context)"
        );
    }
    Json(json!({
        "unloaded": unloaded,
        "loaded": state.is_loaded(),
        "worker_isolated": true,
    }))
}

/// Guard that ensures an abnormally cancelled non-streaming request still reaps the
/// worker when `idle_timeout == 0` instead of leaving a warm GPU worker behind.
struct EvictOnAbnormalDrop {
    guard: Option<OwnedMutexGuard<Option<RunningWorker>>>,
    loaded: Arc<AtomicBool>,
    activity: Arc<CoordinatorActivity>,
    evict_immediately: bool,
}

impl EvictOnAbnormalDrop {
    fn take(mut self) -> OwnedMutexGuard<Option<RunningWorker>> {
        self.guard.take().expect("guard present")
    }
}

impl Drop for EvictOnAbnormalDrop {
    fn drop(&mut self) {
        if let Some(mut guard) = self.guard.take()
            && self.evict_immediately
            && self.activity.in_flight.load(Ordering::SeqCst) <= 1
        {
            let loaded = self.loaded.clone();
            let worker_pid = self.activity.worker_pid.clone();
            if let Ok(handle) = tokio::runtime::Handle::try_current() {
                handle.spawn(async move {
                    stop_worker_locked(&mut guard, &loaded, &worker_pid).await;
                });
            }
        }
    }
}

async fn coord_proxy_inference(
    State(state): State<WorkerCoordinator>,
    req: Request<Body>,
) -> Response {
    let (loading_status, loading_error) = state.loading_snapshot();
    if let Some(err) = loading_error {
        return api_error(
            StatusCode::INTERNAL_SERVER_ERROR,
            format!("background model download failed: {err}"),
        );
    }
    if let Some(status) = loading_status {
        return api_error(
            StatusCode::SERVICE_UNAVAILABLE,
            format!("model is still downloading: {status}"),
        );
    }

    let path_and_query = req
        .uri()
        .path_and_query()
        .map(|pq| pq.as_str().to_string())
        .unwrap_or_else(|| "/v1/chat/completions".to_string());
    let content_type = req
        .headers()
        .get(header::CONTENT_TYPE)
        .cloned()
        .unwrap_or_else(|| HeaderValue::from_static("application/json"));

    let body_bytes = match axum::body::to_bytes(req.into_body(), MAX_REQUEST_BODY_BYTES).await {
        Ok(b) => b,
        Err(err) => {
            let is_too_large =
                std::iter::successors(Some(&err as &(dyn std::error::Error + 'static)), |e| {
                    e.source()
                })
                .any(|e| e.is::<http_body_util::LengthLimitError>());
            let status = if is_too_large {
                StatusCode::PAYLOAD_TOO_LARGE
            } else {
                StatusCode::BAD_REQUEST
            };
            return api_error(status, format!("failed to read request body: {err}"));
        }
    };

    // Validate JSON & model existence in the parent before waking any GPU worker.
    let parsed: Value = match serde_json::from_slice(&body_bytes) {
        Ok(v) => v,
        Err(err) => {
            return api_error(StatusCode::BAD_REQUEST, format!("invalid JSON body: {err}"));
        }
    };
    let requested_model = parsed.get("model").and_then(Value::as_str);
    {
        let registry = state.registry.read();
        if let Some(id) = requested_model {
            if registry.get(id).is_none() {
                return api_error(
                    StatusCode::NOT_FOUND,
                    format!("model '{id}' not found in layerstream registry"),
                );
            }
        } else if registry.first().is_none() {
            return api_error(StatusCode::NOT_FOUND, "no models configured in layerstream");
        }
    }

    // Acquire queue admission synchronously before waiting on worker execution so queue
    // saturation always returns 503 Service Unavailable immediately.
    let permit = match state.try_acquire_admission() {
        Ok(p) => p,
        Err(err) => return api_error(StatusCode::SERVICE_UNAVAILABLE, err.to_string()),
    };

    let worker_guard = tokio::select! {
        biased;
        _ = state.wait_shutdown() => {
            return api_error(StatusCode::SERVICE_UNAVAILABLE, "layerstream shutting down");
        }
        guard = state.worker.clone().lock_owned() => guard,
    };

    if state.shutdown.load(Ordering::SeqCst) {
        return api_error(StatusCode::SERVICE_UNAVAILABLE, "layerstream shutting down");
    }

    let evict_immediately = state.config_snapshot().idle_timeout.is_zero();
    let mut guard_holder = EvictOnAbnormalDrop {
        guard: Some(worker_guard),
        loaded: state.loaded.clone(),
        activity: state.activity.clone(),
        evict_immediately,
    };

    let (worker_addr, worker_token) = tokio::select! {
        biased;
        _ = state.wait_shutdown() => {
            return api_error(StatusCode::SERVICE_UNAVAILABLE, "layerstream shutting down");
        }
        res = state.ensure_worker(guard_holder.guard.as_mut().expect("guard present")) => match res {
            Ok(v) => v,
            Err(err) => {
                tracing::error!("failed to start layerstream worker: {err:#}");
                return api_error(
                    StatusCode::SERVICE_UNAVAILABLE,
                    format!("failed to start layerstream worker: {err:#}"),
                );
            }
        }
    };

    let tcp = match TcpStream::connect(worker_addr).await {
        Ok(s) => s,
        Err(err) => {
            tracing::error!(addr = %worker_addr, "failed to connect to layerstream worker: {err}");
            stop_worker_locked(
                guard_holder.guard.as_mut().expect("guard present"),
                &state.loaded,
                &state.activity.worker_pid,
            )
            .await;
            return api_error(
                StatusCode::SERVICE_UNAVAILABLE,
                format!("failed to connect to layerstream worker: {err}"),
            );
        }
    };

    let (mut sender, conn) = match http1::handshake(TokioIo::new(tcp)).await {
        Ok(pair) => pair,
        Err(err) => {
            stop_worker_locked(
                guard_holder.guard.as_mut().expect("guard present"),
                &state.loaded,
                &state.activity.worker_pid,
            )
            .await;
            return api_error(
                StatusCode::BAD_GATEWAY,
                format!("worker HTTP handshake failed: {err}"),
            );
        }
    };

    let conn_driver = DropAbort(Some(tokio::spawn(async move {
        let _ = conn.await;
    })));

    let upstream_req = match http::Request::builder()
        .method(http::Method::POST)
        .uri(&path_and_query)
        .header(header::HOST, format!("127.0.0.1:{}", worker_addr.port()))
        .header(header::CONTENT_TYPE, content_type)
        .header(WORKER_TOKEN_HEADER, &worker_token)
        .body(Full::new(body_bytes))
    {
        Ok(r) => r,
        Err(err) => {
            return api_error(
                StatusCode::INTERNAL_SERVER_ERROR,
                format!("failed to build worker request: {err}"),
            );
        }
    };

    let upstream_resp = tokio::select! {
        biased;
        _ = state.wait_shutdown() => {
            return api_error(StatusCode::SERVICE_UNAVAILABLE, "layerstream shutting down");
        }
        res = sender.send_request(upstream_req) => match res {
            Ok(r) => r,
            Err(err) => {
                tracing::error!("worker request failed: {err}");
                stop_worker_locked(
                    guard_holder.guard.as_mut().expect("guard present"),
                    &state.loaded,
                    &state.activity.worker_pid,
                )
                .await;
                return api_error(
                    StatusCode::BAD_GATEWAY,
                    format!("worker request failed: {err}"),
                );
            }
        }
    };

    let status = upstream_resp.status();
    let resp_ct = upstream_resp
        .headers()
        .get(header::CONTENT_TYPE)
        .cloned()
        .unwrap_or_else(|| HeaderValue::from_static("application/json"));
    let is_sse = resp_ct
        .to_str()
        .map(|v| v.to_ascii_lowercase().starts_with("text/event-stream"))
        .unwrap_or(false);

    if is_sse {
        let mut worker_guard = guard_holder.take();
        let (tx, rx) = mpsc::channel::<std::result::Result<Bytes, std::io::Error>>(32);
        let state_bg = state.clone();
        let telemetry_addr = worker_addr;
        let telemetry_token = worker_token.clone();
        tokio::spawn(async move {
            let _permit = permit;
            let _driver = conn_driver;
            let mut body = upstream_resp.into_body();
            let mut client_disconnected = false;
            let mut shutdown_hit = false;
            let mut stream_err = false;

            loop {
                tokio::select! {
                    biased;
                    _ = state_bg.wait_shutdown() => {
                        shutdown_hit = true;
                        break;
                    }
                    _ = tx.closed() => {
                        client_disconnected = true;
                        break;
                    }
                    next = body.frame() => {
                        match next {
                            Some(Ok(frame)) => {
                                if let Ok(data) = frame.into_data()
                                    && !data.is_empty()
                                {
                                    let send_res = tokio::select! {
                                        biased;
                                        _ = state_bg.wait_shutdown() => {
                                            shutdown_hit = true;
                                            break;
                                        }
                                        res = tx.send(Ok(data)) => res,
                                    };
                                    if send_res.is_err() {
                                        client_disconnected = true;
                                        break;
                                    }
                                }
                            }
                            Some(Err(err)) => {
                                stream_err = true;
                                tokio::select! {
                                    biased;
                                    _ = state_bg.wait_shutdown() => {
                                        shutdown_hit = true;
                                    }
                                    _ = tx.send(Err(std::io::Error::other(err.to_string()))) => {}
                                }
                                break;
                            }
                            None => break,
                        }
                    }
                }
            }

            // Close upstream connection before syncing telemetry / tearing down worker.
            drop(body);
            drop(_driver);

            if status.is_success() && !client_disconnected && !shutdown_hit && !stream_err {
                state_bg
                    .sync_telemetry_from_worker(telemetry_addr, &telemetry_token)
                    .await;
            }

            // For `--idle-timeout-secs 0` (when no other request is queued behind us),
            // synchronously reap the worker BEFORE dropping `tx` (HTTP chunked EOF) so
            // callers like Mesh-LLM `exclusive_gpu` (tracking: Mesh-LLM/mesh-llm#3174,
            // upstream: Mesh-LLM/mesh-llm#3195) see 0 MB VRAM the instant the stream ends.
            if (evict_immediately && state_bg.activity.in_flight.load(Ordering::SeqCst) <= 1)
                || shutdown_hit
            {
                stop_worker_locked(
                    &mut worker_guard,
                    &state_bg.loaded,
                    &state_bg.activity.worker_pid,
                )
                .await;
            } else if client_disconnected {
                tracing::debug!("SSE client disconnected; worker generation cancelled");
            }
            drop(worker_guard);
            drop(_permit);
            drop(tx);
        });

        let stream = ReceiverStream::new(rx);
        return Response::builder()
            .status(status)
            .header(header::CONTENT_TYPE, resp_ct)
            .header(header::CACHE_CONTROL, "no-cache")
            .body(Body::from_stream(stream))
            .unwrap_or_else(|_| {
                api_error(StatusCode::INTERNAL_SERVER_ERROR, "response build error")
            });
    }

    // Non-streaming response: buffer full response, pull worker telemetry, reap worker if
    // idle_timeout == 0, then return the HTTP response so VRAM is guaranteed free before client receives it.
    let collected = tokio::select! {
        biased;
        _ = state.wait_shutdown() => {
            return api_error(StatusCode::SERVICE_UNAVAILABLE, "layerstream shutting down");
        }
        res = upstream_resp.into_body().collect() => match res {
            Ok(c) => c.to_bytes(),
            Err(err) => {
                stop_worker_locked(
                    guard_holder.guard.as_mut().expect("guard present"),
                    &state.loaded,
                    &state.activity.worker_pid,
                )
                .await;
                return api_error(
                    StatusCode::BAD_GATEWAY,
                    format!("failed reading worker response: {err}"),
                );
            }
        }
    };

    drop(conn_driver);
    let mut worker_guard = guard_holder.take();
    if status.is_success() {
        state
            .sync_telemetry_from_worker(worker_addr, &worker_token)
            .await;
    }
    if evict_immediately && state.activity.in_flight.load(Ordering::SeqCst) <= 1 {
        stop_worker_locked(&mut worker_guard, &state.loaded, &state.activity.worker_pid).await;
    }
    drop(worker_guard);
    drop(permit);

    Response::builder()
        .status(status)
        .header(header::CONTENT_TYPE, resp_ct)
        .body(Body::from(collected))
        .unwrap_or_else(|_| api_error(StatusCode::INTERNAL_SERVER_ERROR, "response build error"))
}
