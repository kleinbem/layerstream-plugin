//! Isolated child `_worker` process entrypoint and parent-EOF / signal shutdown handling.

use std::sync::Arc;
use std::time::Duration;

use anyhow::{Context, Result, bail};
use layerstream_server::{AppState, ServerConfig, build_router_with_token};
use tokio::io::{AsyncBufReadExt, AsyncReadExt, AsyncWriteExt, BufReader};
use tokio::net::TcpListener;
use tokio::sync::watch;

use super::spec::{WORKER_READY_PREFIX, WorkerSpec, build_worker_registry, parse_kv_cache_type};

/// Maximum time the worker waits for in-flight HTTP connections to drain after stdin EOF or signal.
const WORKER_SHUTDOWN_DRAIN_GRACE: Duration = Duration::from_secs(3);

/// Entrypoint for the hidden `layerstream _worker` subprocess.
pub async fn run_worker_process() -> Result<()> {
    let mut stdin_reader = BufReader::new(tokio::io::stdin());
    let mut spec_line = String::new();
    let n = tokio::time::timeout(
        Duration::from_secs(10),
        stdin_reader.read_line(&mut spec_line),
    )
    .await
    .context("timed out waiting for worker spec on stdin")?
    .context("read worker spec from stdin")?;
    if n == 0 {
        bail!("worker stdin closed before receiving spec");
    }
    let spec: WorkerSpec =
        serde_json::from_str(spec_line.trim()).context("parse worker spec JSON")?;

    let registry = build_worker_registry(&spec.models)?;

    let cfg = ServerConfig {
        registry,
        n_ctx: spec.n_ctx,
        n_batch: spec.n_batch,
        n_threads: spec.n_threads,
        resident_layers: spec.resident_layers,
        vram_budget_bytes: spec.vram_budget_bytes,
        vram_budget_auto: spec.vram_budget_auto,
        kv_cache_type: parse_kv_cache_type(&spec.kv_cache_type)?,
        use_gpu: spec.use_gpu,
        allow_slow: spec.allow_slow,
        prefer_direct_io: spec.prefer_direct_io,
        cpu_embeddings: spec.cpu_embeddings,
        cpu_head: spec.cpu_head,
        stream_head: spec.stream_head,
        moe_active_streaming: spec.moe_active_streaming,
        io_threads: spec.io_threads,
        expert_cache_bytes: spec.expert_cache_bytes,
        // Parent supervisor owns idle eviction and terminates the entire worker process.
        idle_timeout: Duration::from_secs(86_400),
        enable_ngram_speculation: spec.enable_ngram_speculation,
        max_draft_tokens: spec.max_draft_tokens,
        max_queued_requests: spec.max_queued_requests.max(1),
    };

    let listener = TcpListener::bind("127.0.0.1:0")
        .await
        .context("bind ephemeral loopback port for layerstream worker")?;
    let local_addr = listener.local_addr()?;

    let state = AppState::new(cfg);
    let (shutdown_tx, mut shutdown_rx) = watch::channel(false);
    let shutdown_tx = Arc::new(shutdown_tx);

    let trigger_shutdown = {
        let state = state.clone();
        let shutdown_tx = shutdown_tx.clone();
        move || {
            state.request_shutdown();
            let _ = shutdown_tx.send(true);
        }
    };

    // Parent death / graceful stop watcher: closing parent's stdin pipe triggers immediate EOF.
    let eof_trigger = trigger_shutdown.clone();
    tokio::spawn(async move {
        let mut buf = [0u8; 64];
        loop {
            match stdin_reader.read(&mut buf).await {
                Ok(0) | Err(_) => {
                    eof_trigger();
                    break;
                }
                Ok(_) => {}
            }
        }
    });

    // OS signal watcher (SIGTERM / Ctrl-C).
    let sig_trigger = trigger_shutdown.clone();
    tokio::spawn(async move {
        worker_shutdown_signal().await;
        sig_trigger();
    });

    // Signal readiness to parent coordinator on stdout.
    {
        let mut stdout = tokio::io::stdout();
        stdout
            .write_all(format!("{WORKER_READY_PREFIX}http://{local_addr}\n").as_bytes())
            .await
            .context("write worker readiness line")?;
        stdout
            .flush()
            .await
            .context("flush worker readiness line")?;
    }

    let app = build_router_with_token(state.clone(), spec.worker_token);
    let mut graceful_rx = shutdown_rx.clone();
    let server = std::future::IntoFuture::into_future(
        axum::serve(listener, app).with_graceful_shutdown(async move {
            let _ = graceful_rx.wait_for(|&stopped| stopped).await;
        }),
    );

    // Run server; if graceful shutdown is triggered while a request or stalled client socket is
    // still open, enforce a bounded drain window so the worker always exits promptly.
    tokio::pin!(server);
    let res = tokio::select! {
        res = &mut server => res,
        _ = shutdown_rx.wait_for(|&stopped| stopped) => {
            state.request_shutdown();
            match tokio::time::timeout(WORKER_SHUTDOWN_DRAIN_GRACE, &mut server).await {
                Ok(res) => res,
                Err(_) => {
                    tracing::warn!(
                        grace_secs = WORKER_SHUTDOWN_DRAIN_GRACE.as_secs(),
                        "layerstream worker drain exceeded grace window; forcing exit"
                    );
                    Ok(())
                }
            }
        }
    };
    state.request_shutdown();
    res.context("layerstream worker HTTP server error")
}

async fn worker_shutdown_signal() {
    #[cfg(unix)]
    {
        if let Ok(mut term) =
            tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
        {
            tokio::select! {
                _ = term.recv() => {},
                _ = tokio::signal::ctrl_c() => {},
            }
            return;
        }
    }
    let _ = tokio::signal::ctrl_c().await;
}
