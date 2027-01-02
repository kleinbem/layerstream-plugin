pub mod parse;
pub mod registry;
pub mod routes;

use anyhow::Result;
use tokio::net::TcpListener;

pub use registry::{ModelEntry, ModelRegistry};
pub use routes::{
    AppState, InferenceTelemetry, MAX_REQUEST_BODY_BYTES, MIN_STREAMING_STORAGE_MIB_S,
    OVERSIZE_GUARD_BYTES, ServerConfig, VRAM_FIT_HEADROOM_BYTES, WORKER_TOKEN_HEADER, api_error,
    build_router, build_router_with_api_key, build_router_with_token, evaluate_slow_storage_guard,
    format_prometheus_metrics, models_list_json, with_api_key_auth,
};

pub async fn serve(listener: TcpListener, config: ServerConfig) -> Result<()> {
    serve_with_api_key(listener, config, None).await
}

pub async fn serve_with_api_key(
    listener: TcpListener,
    config: ServerConfig,
    api_key: Option<String>,
) -> Result<()> {
    let state = AppState::new(config);
    serve_with_state_and_api_key(listener, state, api_key).await
}

struct AbortOnDrop(Option<tokio::task::JoinHandle<()>>);

impl Drop for AbortOnDrop {
    fn drop(&mut self) {
        if let Some(handle) = self.0.take() {
            handle.abort();
        }
    }
}

pub async fn serve_with_state(listener: TcpListener, state: AppState) -> Result<()> {
    serve_with_state_and_api_key(listener, state, None).await
}

pub async fn serve_with_state_and_api_key(
    listener: TcpListener,
    state: AppState,
    api_key: Option<String>,
) -> Result<()> {
    let _reaper = AbortOnDrop(state.spawn_reaper());
    let app = build_router_with_api_key(state, api_key);
    axum::serve(listener, app).await?;
    Ok(())
}

/// Serves the OpenAI-compatible HTTP/SSE router until `shutdown` resolves, then waits up to
/// 5 seconds for in-flight connections to drain before returning and evicting loaded residency.
///
/// Note: dropping `axum::serve`'s future stops accepting new connections, while already-stalled
/// connection tasks close once their clients disconnect or the caller's Tokio runtime shuts down.
pub async fn serve_with_state_until<F>(
    listener: TcpListener,
    state: AppState,
    api_key: Option<String>,
    shutdown: F,
) -> Result<()>
where
    F: std::future::Future<Output = ()> + Send + 'static,
{
    serve_with_state_until_drain(
        listener,
        state,
        api_key,
        shutdown,
        std::time::Duration::from_secs(5),
    )
    .await
}

async fn serve_with_state_until_drain<F>(
    listener: TcpListener,
    state: AppState,
    api_key: Option<String>,
    shutdown: F,
    drain_timeout: std::time::Duration,
) -> Result<()>
where
    F: std::future::Future<Output = ()> + Send + 'static,
{
    let _reaper = AbortOnDrop(state.spawn_reaper());
    let evict_state = state.clone();
    let app = build_router_with_api_key(state, api_key);
    let (drain_tx, drain_rx) = tokio::sync::oneshot::channel::<()>();
    let shutdown_state = evict_state.clone();
    let shutdown_signal = async move {
        shutdown.await;
        shutdown_state.request_shutdown();
        let _ = drain_tx.send(());
    };
    let mut serve_fut = std::pin::pin!(std::future::IntoFuture::into_future(
        axum::serve(listener, app).with_graceful_shutdown(shutdown_signal)
    ));
    let res = tokio::select! {
        res = &mut serve_fut => res,
        _ = drain_rx => {
            // Bound connection drain so stalled SSE/HTTP clients cannot wedge teardown.
            match tokio::time::timeout(drain_timeout, serve_fut).await {
                Ok(res) => res,
                Err(_) => {
                    tracing::warn!(
                        timeout_ms = drain_timeout.as_millis() as u64,
                        "graceful shutdown drain timed out; returning without waiting for remaining connections"
                    );
                    Ok(())
                }
            }
        }
    };
    if evict_state
        .residency
        .evict_now_with_timeout(drain_timeout)
        .await
        .is_err()
    {
        tracing::warn!(
            timeout_ms = drain_timeout.as_millis() as u64,
            "residency eviction timed out during shutdown while a model load was still in flight"
        );
        res?;
        anyhow::bail!(
            "shutdown residency eviction timed out after {}ms",
            drain_timeout.as_millis()
        );
    }
    res?;
    Ok(())
}

pub async fn serve_with_state_and_token(
    listener: TcpListener,
    state: AppState,
    token: String,
) -> Result<()> {
    let _reaper = AbortOnDrop(state.spawn_reaper());
    let app = build_router_with_token(state, token);
    axum::serve(listener, app).await?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn abort_on_drop_and_graceful_shutdown_work() {
        let handle = tokio::spawn(async {
            tokio::time::sleep(std::time::Duration::from_secs(60)).await;
        });
        let guard = AbortOnDrop(Some(handle));
        drop(guard);

        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let state = AppState::new(ServerConfig {
            registry: ModelRegistry::default(),
            n_ctx: 256,
            n_batch: 64,
            n_threads: 1,
            io_threads: Some(1),
            resident_layers: Some(0),
            vram_budget_bytes: 0,
            vram_budget_auto: false,
            use_gpu: false,
            allow_slow: false,
            prefer_direct_io: false,
            kv_cache_type: layerstream_core::KvCacheType::F16,
            moe_active_streaming: true,
            expert_cache_bytes: Some(0),
            cpu_embeddings: false,
            cpu_head: false,
            stream_head: false,
            idle_timeout: std::time::Duration::from_secs(0),
            enable_ngram_speculation: false,
            max_draft_tokens: 4,
            max_queued_requests: 8,
        });
        serve_with_state_until(listener, state.clone(), None, async {})
            .await
            .unwrap();

        // Stalled client connection must not wedge shutdown past the drain deadline.
        let listener2 = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr2 = listener2.local_addr().unwrap();
        let mut stalled = tokio::net::TcpStream::connect(addr2).await.unwrap();
        use tokio::io::AsyncWriteExt;
        stalled
            .write_all(
                b"POST /v1/chat/completions HTTP/1.1\r\nHost: localhost\r\nContent-Type: application/json\r\nContent-Length: 100\r\n\r\n{",
            )
            .await
            .unwrap();
        let (sd_tx, sd_rx) = tokio::sync::oneshot::channel::<()>();
        tokio::spawn(async move {
            tokio::time::sleep(std::time::Duration::from_millis(10)).await;
            let _ = sd_tx.send(());
        });
        serve_with_state_until_drain(
            listener2,
            state,
            None,
            async move {
                let _ = sd_rx.await;
            },
            std::time::Duration::from_millis(40),
        )
        .await
        .unwrap();
    }
}
