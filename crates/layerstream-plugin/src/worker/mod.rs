//! On-demand isolated GPU worker subprocess coordinator & worker entrypoint.
//!
//! Keeping GPU inference inside a lazily spawned child process guarantees that
//! the coordinator process (`layerstream plugin` / `layerstream serve`) never
//! initializes CUDA/Vulkan/Metal drivers or loads `libggml-cuda.so` /
//! `libcublasLt.so`. When the worker exits on idle timeout (or synchronously
//! before HTTP response EOF when `--idle-timeout-secs 0`), the OS kernel
//! immediately reclaims 100% of VRAM/UMA, GPU driver contexts, and host heap
//! arenas — dropping idle footprint from ~524 MiB down to ~10–15 MiB.

mod coordinator;
mod process;
mod proxy;
mod spec;

pub use coordinator::WorkerCoordinator;
pub use process::run_worker_process;
pub use proxy::{serve_with_coordinator, serve_with_coordinator_and_api_key};

#[cfg(test)]
mod tests {
    use std::convert::Infallible;
    use std::net::SocketAddr;
    use std::path::PathBuf;
    use std::sync::Arc;
    use std::time::Duration;

    use anyhow::{Context, Result};
    use axum::http::StatusCode;
    use axum::response::IntoResponse;
    use axum::routing::{get, post};
    use axum::{Json, Router};
    use layerstream_core::{KvCacheType, ModelMeta};
    use layerstream_server::{
        InferenceTelemetry, ModelEntry, ModelRegistry, ServerConfig, WORKER_TOKEN_HEADER, api_error,
    };
    use parking_lot::Mutex as StdMutex;
    use serde_json::{Value, json};
    use tokio::io::{AsyncBufReadExt, AsyncReadExt, AsyncWriteExt, BufReader};
    use tokio::net::{TcpListener, TcpStream};
    use tokio::sync::{mpsc, oneshot};

    use super::spec::{WORKER_READY_PREFIX, WorkerModelSpec, WorkerSpec, build_worker_registry};
    use super::{WorkerCoordinator, serve_with_coordinator, serve_with_coordinator_and_api_key};

    const MOCK_WORKER_ENV: &str = "LAYERSTREAM_MOCK_WORKER_CHILD";

    fn mock_registry() -> ModelRegistry {
        let mut reg = ModelRegistry::default();
        reg.register_entry(ModelEntry {
            id: "mock-14b".to_string(),
            path: PathBuf::from("/nonexistent/mock-14b.gguf"),
            draft_path: None,
            meta: ModelMeta {
                architecture: "qwen2".to_string(),
                name: Some("mock-14b".to_string()),
                n_layers: 48,
                context_length: Some(32768),
                total_file_bytes: 8 * 1024 * 1024 * 1024,
                has_mtp: false,
            },
        });
        reg
    }

    fn mock_coordinator(idle_timeout: Duration, max_queued: usize) -> WorkerCoordinator {
        let cfg = ServerConfig {
            registry: mock_registry(),
            n_ctx: 512,
            n_batch: 128,
            n_threads: 2,
            resident_layers: Some(0),
            vram_budget_bytes: 0,
            vram_budget_auto: false,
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
            idle_timeout,
            enable_ngram_speculation: true,
            max_draft_tokens: 4,
            max_queued_requests: max_queued,
        };
        let exe = std::env::current_exe().expect("test exe");
        let mut coord = WorkerCoordinator::with_worker_exe(cfg, exe);
        coord.worker_args = Arc::new(vec![
            "--exact".to_string(),
            "worker::tests::mock_worker_child_entry".to_string(),
            "--nocapture".to_string(),
        ]);
        coord.worker_env = Arc::new(vec![(MOCK_WORKER_ENV.to_string(), "1".to_string())]);
        coord
    }

    #[cfg(unix)]
    fn pid_is_alive(pid: u32) -> bool {
        // SAFETY: `kill(pid, 0)` only probes process existence without sending a signal.
        unsafe { libc::kill(pid as libc::pid_t, 0) == 0 }
    }

    async fn http_post_raw(addr: SocketAddr, path: &str, body: &str) -> Result<String> {
        let mut s = TcpStream::connect(addr).await?;
        let req = format!(
            "POST {path} HTTP/1.1\r\nHost: 127.0.0.1\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
            body.len()
        );
        s.write_all(req.as_bytes()).await?;
        let mut out = String::new();
        s.read_to_string(&mut out).await?;
        Ok(out)
    }

    async fn http_get_raw(addr: SocketAddr, path: &str) -> Result<String> {
        let mut s = TcpStream::connect(addr).await?;
        let req = format!("GET {path} HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n");
        s.write_all(req.as_bytes()).await?;
        let mut out = String::new();
        s.read_to_string(&mut out).await?;
        Ok(out)
    }

    fn split_http_body(raw: &str) -> &str {
        raw.split_once("\r\n\r\n").map(|(_, b)| b).unwrap_or("")
    }

    /// Dual-purpose test function: returns immediately during normal `cargo test`,
    /// and acts as a real subprocess mock worker when `LAYERSTREAM_MOCK_WORKER_CHILD=1`.
    #[test]
    fn mock_worker_child_entry() {
        if std::env::var(MOCK_WORKER_ENV).as_deref() != Ok("1") {
            return;
        }
        let rt = tokio::runtime::Builder::new_current_thread()
            .enable_all()
            .build()
            .expect("mock worker rt");
        rt.block_on(async {
            let mut stdin_reader = BufReader::new(tokio::io::stdin());
            let mut line = String::new();
            let n = stdin_reader.read_line(&mut line).await.expect("read spec");
            assert!(n > 0, "empty spec");
            let spec: WorkerSpec = serde_json::from_str(line.trim()).expect("parse spec");
            let expected = Arc::new(spec.worker_token.into_bytes());
            let pid = std::process::id();

            let listener = TcpListener::bind("127.0.0.1:0").await.expect("bind");
            let addr = listener.local_addr().expect("addr");

            let (shutdown_tx, shutdown_rx) = oneshot::channel::<()>();
            let shutdown_tx = Arc::new(StdMutex::new(Some(shutdown_tx)));
            let tx_eof = shutdown_tx.clone();
            tokio::spawn(async move {
                let mut buf = [0u8; 32];
                loop {
                    match stdin_reader.read(&mut buf).await {
                        Ok(0) | Err(_) => {
                            if let Some(tx) = tx_eof.lock().take() {
                                let _ = tx.send(());
                            }
                            break;
                        }
                        Ok(_) => {}
                    }
                }
            });

            let telemetry = Arc::new(StdMutex::new(InferenceTelemetry::default()));
            let telemetry_post = telemetry.clone();
            let telemetry_get = telemetry;

            let app = Router::new()
                .route(
                    "/_telemetry",
                    get(move || {
                        let snap = telemetry_get.lock().clone();
                        async move { Json(snap) }
                    }),
                )
                .route(
                    "/v1/chat/completions",
                    post(move |Json(body): Json<Value>| {
                        let telemetry_post = telemetry_post.clone();
                        async move {
                            if body
                                .get("fail_400")
                                .and_then(Value::as_bool)
                                .unwrap_or(false)
                            {
                                return api_error(StatusCode::BAD_REQUEST, "missing messages");
                            }
                            let delay_ms =
                                body.get("delay_ms").and_then(Value::as_u64).unwrap_or(0);
                            if delay_ms > 0 {
                                tokio::time::sleep(Duration::from_millis(delay_ms)).await;
                            }
                            let model_id = body
                                .get("model")
                                .and_then(Value::as_str)
                                .map(str::to_string);
                            let record = move |t: &StdMutex<InferenceTelemetry>| {
                                let mut g = t.lock();
                                g.requests_total += 1;
                                g.last_model_id = model_id.clone();
                                g.last_prompt_tokens = 32;
                                g.last_completion_tokens = 16;
                                g.last_elapsed_secs = 1.0;
                                g.last_decode_tok_s = 16.0;
                                g.last_io_mib_s = 2800.0;
                                g.last_resident_layers = 16;
                                g.last_total_layers = 48;
                                g.last_finish_reason = Some("stop".to_string());
                                g.last_updated_unix_secs = Some(1_760_000_000);
                            };
                            if body.get("stream").and_then(Value::as_bool).unwrap_or(false) {
                                let (tx, rx) = mpsc::unbounded_channel::<
                                    std::result::Result<axum::response::sse::Event, Infallible>,
                                >();
                                tokio::spawn(async move {
                                    let chunk = json!({
                                        "worker_pid": pid,
                                        "choices": [{"delta": {"content": "hello"}}]
                                    });
                                    let _ = tx.send(Ok(axum::response::sse::Event::default()
                                        .data(chunk.to_string())));
                                    record(&telemetry_post);
                                    let _ = tx.send(Ok(
                                        axum::response::sse::Event::default().data("[DONE]")
                                    ));
                                });
                                return axum::response::Sse::new(
                                    tokio_stream::wrappers::UnboundedReceiverStream::new(rx),
                                )
                                .into_response();
                            }
                            record(&telemetry_post);
                            Json(json!({
                                "ok": true,
                                "worker_pid": pid,
                                "model": body.get("model").cloned().unwrap_or(Value::Null),
                            }))
                            .into_response()
                        }
                    }),
                )
                .layer(axum::middleware::from_fn(
                    move |req: axum::extract::Request, next: axum::middleware::Next| {
                        let expected = expected.clone();
                        async move {
                            let ok = req
                                .headers()
                                .get(WORKER_TOKEN_HEADER)
                                .map(|v| v.as_bytes() == expected.as_slice())
                                .unwrap_or(false);
                            if !ok {
                                return api_error(StatusCode::FORBIDDEN, "bad token");
                            }
                            next.run(req).await
                        }
                    },
                ));

            let mut stdout = tokio::io::stdout();
            // Leading newline prevents libtest's single-threaded prefix (`test ... `) from
            // sharing a line with `WORKER_READY_PREFIX` under `RUST_TEST_THREADS=1`.
            stdout
                .write_all(format!("\n{WORKER_READY_PREFIX}http://{addr}\n").as_bytes())
                .await
                .expect("write ready");
            stdout.flush().await.expect("flush ready");

            let _ = axum::serve(listener, app)
                .with_graceful_shutdown(async move {
                    let _ = shutdown_rx.await;
                })
                .await;
        });
        std::process::exit(0);
    }

    async fn spawn_coord_server(
        coord: WorkerCoordinator,
    ) -> (SocketAddr, tokio::task::JoinHandle<()>) {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        let handle = tokio::spawn(async move {
            let _ = serve_with_coordinator(listener, coord).await;
        });
        (addr, handle)
    }

    #[tokio::test]
    async fn immediate_evict_reaps_worker_before_json_response_completes() -> Result<()> {
        let coord = mock_coordinator(Duration::ZERO, 4);
        let (addr, server) = spawn_coord_server(coord.clone()).await;

        assert!(!coord.is_loaded());
        let resp = http_post_raw(
            addr,
            "/v1/chat/completions",
            r#"{"model":"mock-14b","messages":[{"role":"user","content":"hi"}]}"#,
        )
        .await?;
        assert!(resp.starts_with("HTTP/1.1 200"), "{resp}");
        let body: Value = serde_json::from_str(split_http_body(&resp))?;
        let pid = body["worker_pid"].as_u64().context("worker_pid")? as u32;

        // By the time the HTTP 200 response completes, the worker MUST ALREADY be reaped.
        assert!(
            !coord.is_loaded(),
            "worker still marked loaded after JSON response"
        );
        #[cfg(unix)]
        assert!(
            !pid_is_alive(pid),
            "worker pid {pid} still alive after idle_timeout=0 JSON response"
        );

        coord.shutdown_cleanly().await;
        server.abort();
        Ok(())
    }

    #[tokio::test]
    async fn immediate_evict_reaps_worker_before_sse_eof() -> Result<()> {
        let coord = mock_coordinator(Duration::ZERO, 4);
        let (addr, server) = spawn_coord_server(coord.clone()).await;

        let resp = http_post_raw(
            addr,
            "/v1/chat/completions",
            r#"{"model":"mock-14b","stream":true,"messages":[{"role":"user","content":"hi"}]}"#,
        )
        .await?;
        assert!(resp.starts_with("HTTP/1.1 200"), "{resp}");
        assert!(resp.contains("text/event-stream"), "{resp}");
        assert!(resp.contains("data: [DONE]"), "{resp}");

        let pid = resp
            .lines()
            .filter_map(|l| l.strip_prefix("data: "))
            .filter_map(|d| serde_json::from_str::<Value>(d).ok())
            .find_map(|v| v["worker_pid"].as_u64())
            .context("worker_pid in SSE")? as u32;

        // By the time HTTP chunked EOF arrives, the worker MUST ALREADY be dead & reaped.
        assert!(
            !coord.is_loaded(),
            "worker still marked loaded after SSE EOF"
        );
        #[cfg(unix)]
        assert!(
            !pid_is_alive(pid),
            "worker pid {pid} still alive after idle_timeout=0 SSE EOF"
        );

        coord.shutdown_cleanly().await;
        server.abort();
        Ok(())
    }

    #[tokio::test]
    async fn warm_worker_reused_then_reaped_by_idle_reaper() -> Result<()> {
        let coord = mock_coordinator(Duration::from_millis(600), 4);
        let (addr, server) = spawn_coord_server(coord.clone()).await;

        // Back-to-back requests reuse the same warm worker PID.
        let r1 = http_post_raw(
            addr,
            "/v1/chat/completions",
            r#"{"model":"mock-14b","messages":[{"role":"user","content":"1"}]}"#,
        )
        .await?;
        let pid1 = serde_json::from_str::<Value>(split_http_body(&r1))?["worker_pid"]
            .as_u64()
            .context("pid1")? as u32;
        assert!(coord.is_loaded());

        let r2 = http_post_raw(
            addr,
            "/v1/chat/completions",
            r#"{"model":"mock-14b","messages":[{"role":"user","content":"2"}]}"#,
        )
        .await?;
        let pid2 = serde_json::from_str::<Value>(split_http_body(&r2))?["worker_pid"]
            .as_u64()
            .context("pid2")? as u32;
        assert_eq!(
            pid1, pid2,
            "warm worker should be reused within idle_timeout"
        );

        // Wait for idle reaper to terminate & reap the worker.
        tokio::time::sleep(Duration::from_millis(1400)).await;
        assert!(!coord.is_loaded(), "idle reaper did not evict worker");
        #[cfg(unix)]
        assert!(!pid_is_alive(pid1), "reaped worker pid {pid1} still alive");

        // Next request cleanly spawns a fresh worker PID.
        let r3 = http_post_raw(
            addr,
            "/v1/chat/completions",
            r#"{"model":"mock-14b","messages":[{"role":"user","content":"3"}]}"#,
        )
        .await?;
        let pid3 = serde_json::from_str::<Value>(split_http_body(&r3))?["worker_pid"]
            .as_u64()
            .context("pid3")? as u32;
        assert_ne!(pid1, pid3, "fresh worker should spawn after idle eviction");

        coord.shutdown_cleanly().await;
        server.abort();
        Ok(())
    }

    #[tokio::test]
    async fn explicit_unload_endpoint_terminates_warm_worker() -> Result<()> {
        let coord = mock_coordinator(Duration::from_secs(60), 4);
        let (addr, server) = spawn_coord_server(coord.clone()).await;

        // Idle /v1/unload reports unloaded=false without spawning anything.
        let u0 = http_post_raw(addr, "/v1/unload", "").await?;
        assert!(u0.starts_with("HTTP/1.1 200"), "{u0}");
        let v0: Value = serde_json::from_str(split_http_body(&u0))?;
        assert_eq!(v0["unloaded"], false);
        assert_eq!(v0["worker_isolated"], true);

        // Inference spawns worker.
        let r1 = http_post_raw(
            addr,
            "/v1/chat/completions",
            r#"{"model":"mock-14b","messages":[{"role":"user","content":"hi"}]}"#,
        )
        .await?;
        let pid = serde_json::from_str::<Value>(split_http_body(&r1))?["worker_pid"]
            .as_u64()
            .context("pid")? as u32;
        let h1 = http_get_raw(addr, "/health").await?;
        let hv1: Value = serde_json::from_str(split_http_body(&h1))?;
        assert_eq!(hv1["loaded"], true);

        // Explicit /v1/unload kills & reaps worker immediately.
        let u1 = http_post_raw(addr, "/v1/unload", "").await?;
        let v1: Value = serde_json::from_str(split_http_body(&u1))?;
        assert_eq!(v1["unloaded"], true);
        assert_eq!(v1["loaded"], false);
        #[cfg(unix)]
        assert!(
            !pid_is_alive(pid),
            "worker pid {pid} still alive after /v1/unload"
        );

        coord.shutdown_cleanly().await;
        server.abort();
        Ok(())
    }

    #[tokio::test]
    async fn queue_full_returns_503_synchronously() -> Result<()> {
        let coord = mock_coordinator(Duration::from_secs(60), 2);
        let (addr, server) = spawn_coord_server(coord.clone()).await;

        let slow_body =
            r#"{"model":"mock-14b","delay_ms":800,"messages":[{"role":"user","content":"slow"}]}"#;
        let t1 = tokio::spawn(http_post_raw(addr, "/v1/chat/completions", slow_body));
        let t2 = tokio::spawn(http_post_raw(addr, "/v1/chat/completions", slow_body));
        tokio::time::sleep(Duration::from_millis(200)).await;

        let r3 = http_post_raw(
            addr,
            "/v1/chat/completions",
            r#"{"model":"mock-14b","messages":[{"role":"user","content":"overflow"}]}"#,
        )
        .await?;
        assert!(
            r3.starts_with("HTTP/1.1 503"),
            "expected 503 when queue is full, got: {}",
            r3.lines().next().unwrap_or("")
        );

        let _ = t1.await;
        let _ = t2.await;
        coord.shutdown_cleanly().await;
        server.abort();
        Ok(())
    }

    #[tokio::test]
    async fn coordinator_api_key_enforces_bearer_auth_while_keeping_worker_isolated() -> Result<()>
    {
        let coord = mock_coordinator(Duration::from_secs(60), 2);
        let listener = TcpListener::bind("127.0.0.1:0").await?;
        let addr = listener.local_addr()?;
        let server_coord = coord.clone();
        let server = tokio::spawn(async move {
            let _ = serve_with_coordinator_and_api_key(
                listener,
                server_coord,
                Some("secret-token".to_string()),
            )
            .await;
        });

        async fn send_get(addr: SocketAddr, path: &str, auth: Option<&str>) -> Result<String> {
            let mut stream = TcpStream::connect(addr).await?;
            let auth_hdr = auth
                .map(|v| format!("Authorization: {v}\r\n"))
                .unwrap_or_default();
            let req = format!(
                "GET {path} HTTP/1.1\r\nHost: localhost\r\n{auth_hdr}Connection: close\r\n\r\n"
            );
            stream.write_all(req.as_bytes()).await?;
            let mut buf = Vec::new();
            stream.read_to_end(&mut buf).await?;
            Ok(String::from_utf8_lossy(&buf).into_owned())
        }

        let health = send_get(addr, "/health", None).await?;
        assert!(health.starts_with("HTTP/1.1 200"), "{health}");
        let health_json: Value = serde_json::from_str(split_http_body(&health))?;
        assert_eq!(health_json["worker_isolated"], true);

        let unauth = send_get(addr, "/v1/models", None).await?;
        assert!(unauth.starts_with("HTTP/1.1 401"), "{unauth}");

        let wrong = send_get(addr, "/v1/models", Some("Bearer wrong-token")).await?;
        assert!(wrong.starts_with("HTTP/1.1 401"), "{wrong}");

        let ok = send_get(addr, "/v1/models", Some("Bearer secret-token")).await?;
        assert!(ok.starts_with("HTTP/1.1 200"), "{ok}");

        coord.shutdown_cleanly().await;
        server.abort();
        Ok(())
    }

    #[tokio::test]
    async fn zero_timeout_drops_worker_when_final_permit_drops_while_locked() -> Result<()> {
        let coord = mock_coordinator(Duration::ZERO, 2);

        let p1 = coord.try_acquire_admission()?;
        let p2 = coord.try_acquire_admission()?;
        let mut guard = coord.worker.clone().lock_owned().await;
        let _ = coord.ensure_worker(&mut guard).await?;
        assert!(coord.is_loaded());
        drop(p1);
        // Dropping the final permit while the worker lock is held schedules cleanup once unlocked.
        drop(p2);
        drop(guard);
        for _ in 0..50 {
            if !coord.is_loaded() {
                break;
            }
            tokio::time::sleep(Duration::from_millis(20)).await;
        }
        assert!(!coord.is_loaded());

        // Also cover the uncontended try_lock_owned() branch when the final permit drops.
        let p3 = coord.try_acquire_admission()?;
        {
            let mut guard = coord.worker.clone().lock_owned().await;
            let _ = coord.ensure_worker(&mut guard).await?;
            assert!(coord.is_loaded());
        }
        drop(p3);
        for _ in 0..50 {
            if !coord.is_loaded() {
                break;
            }
            tokio::time::sleep(Duration::from_millis(20)).await;
        }
        assert!(!coord.is_loaded());
        Ok(())
    }

    #[test]
    fn build_worker_registry_rejects_any_unavailable_model() {
        let dir = std::env::temp_dir().join(format!("ls-worker-reg-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).expect("mkdir");
        let valid = dir.join("valid.gguf");
        std::fs::write(
            &valid,
            b"GGUF\x03\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00",
        )
        .expect("write gguf");
        let missing = dir.join("missing.gguf");

        // Missing default model (index 0) must fail rather than promoting index 1.
        let err = build_worker_registry(&[
            WorkerModelSpec {
                id: "default-missing".to_string(),
                path: missing.clone(),
                draft_path: None,
            },
            WorkerModelSpec {
                id: "secondary".to_string(),
                path: valid.clone(),
                draft_path: None,
            },
        ])
        .expect_err("missing default model must bail");
        assert!(err.to_string().contains("default-missing"), "{err:#}");

        // Missing secondary model must also fail closed so the coordinator and worker registries
        // can never diverge.
        let sec_err = build_worker_registry(&[
            WorkerModelSpec {
                id: "primary".to_string(),
                path: valid.clone(),
                draft_path: None,
            },
            WorkerModelSpec {
                id: "secondary-missing".to_string(),
                path: missing,
                draft_path: None,
            },
        ])
        .expect_err("missing secondary model must bail");
        assert!(
            sec_err.to_string().contains("secondary-missing"),
            "{sec_err:#}"
        );

        // Valid configured model registers cleanly.
        let reg = build_worker_registry(&[WorkerModelSpec {
            id: "primary".to_string(),
            path: valid,
            draft_path: None,
        }])
        .expect("valid model registers");
        assert_eq!(reg.first().map(|m| m.id.as_str()), Some("primary"));
        assert_eq!(reg.len(), 1);

        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn worker_spec_forwards_allow_slow_and_defaults_false_when_omitted() {
        let mut cfg = ServerConfig {
            registry: mock_registry(),
            n_ctx: 512,
            n_batch: 128,
            n_threads: 2,
            resident_layers: Some(0),
            vram_budget_bytes: 0,
            vram_budget_auto: false,
            kv_cache_type: KvCacheType::Q8_0,
            use_gpu: true,
            allow_slow: false,
            prefer_direct_io: true,
            cpu_embeddings: false,
            cpu_head: false,
            stream_head: false,
            moe_active_streaming: true,
            io_threads: None,
            expert_cache_bytes: None,
            idle_timeout: Duration::ZERO,
            enable_ngram_speculation: true,
            max_draft_tokens: 4,
            max_queued_requests: 4,
        };
        let coord_strict = WorkerCoordinator::with_worker_exe(cfg.clone(), PathBuf::from("mock"));
        let (spec_strict, _) = coord_strict.build_worker_spec("tok".to_string()).unwrap();
        assert!(!spec_strict.allow_slow);

        cfg.allow_slow = true;
        let coord_allow = WorkerCoordinator::with_worker_exe(cfg, PathBuf::from("mock"));
        let (spec_allow, _) = coord_allow.build_worker_spec("tok".to_string()).unwrap();
        assert!(spec_allow.allow_slow);

        // Older worker spec payloads without `allow_slow` default to strict (`false`).
        let mut val = serde_json::to_value(&spec_allow).unwrap();
        val.as_object_mut().unwrap().remove("allow_slow");
        let parsed: WorkerSpec = serde_json::from_value(val).unwrap();
        assert!(!parsed.allow_slow);
    }

    #[tokio::test]
    async fn coordinator_metrics_endpoint_reports_isolated_worker_state() -> Result<()> {
        let coord = mock_coordinator(Duration::from_secs(60), 2);
        let listener = TcpListener::bind("127.0.0.1:0").await?;
        let addr = listener.local_addr()?;
        let srv_coord = coord.clone();
        let srv = tokio::spawn(async move {
            let _ = serve_with_coordinator(listener, srv_coord).await;
        });

        let raw = http_get_raw(addr, "/metrics").await?;
        assert!(raw.starts_with("HTTP/1.1 200 OK"), "{raw}");
        assert!(raw.contains("text/plain; version=0.0.4"), "{raw}");
        assert!(raw.contains("layerstream_worker_isolated 1"), "{raw}");
        assert!(raw.contains("layerstream_model_loaded 0"), "{raw}");
        assert!(raw.contains("layerstream_models_registered 1"), "{raw}");
        assert!(coord.worker_pid().is_none());

        coord.shutdown_cleanly().await;
        srv.abort();
        Ok(())
    }

    #[tokio::test]
    async fn immediate_evict_preserves_telemetry_reports_live_pid_and_skips_failed_requests()
    -> Result<()> {
        let coord = mock_coordinator(Duration::ZERO, 2);
        let (addr, srv) = spawn_coord_server(coord.clone()).await;

        // 1. A 400 error from the worker must NOT increment completed requests_total.
        let bad = http_post_raw(
            addr,
            "/v1/chat/completions",
            r#"{"model":"mock-14b","fail_400":true}"#,
        )
        .await?;
        assert!(bad.starts_with("HTTP/1.1 400"), "{bad}");
        assert_eq!(coord.telemetry_snapshot().requests_total, 0);

        // 2. While an inference holds the worker lock, worker_pid() still reports Some(pid).
        let slow_req = tokio::spawn(http_post_raw(
            addr,
            "/v1/chat/completions",
            r#"{"model":"mock-14b","delay_ms":250}"#,
        ));
        let mut saw_live_pid = false;
        for _ in 0..40 {
            if coord.worker_pid().is_some() {
                saw_live_pid = true;
                break;
            }
            tokio::time::sleep(Duration::from_millis(15)).await;
        }
        let ok = slow_req.await??;
        assert!(ok.starts_with("HTTP/1.1 200 OK"), "{ok}");
        assert!(
            saw_live_pid,
            "worker_pid() should be visible during active inference"
        );

        // 3. Even though idle_timeout == 0 immediately reaped the worker, telemetry persists.
        assert!(!coord.is_loaded());
        assert!(coord.worker_pid().is_none());
        let snap = coord.telemetry_snapshot();
        assert_eq!(snap.requests_total, 1);
        assert_eq!(snap.last_model_id.as_deref(), Some("mock-14b"));
        assert!((snap.last_decode_tok_s - 16.0).abs() < 1e-6);
        assert!((snap.last_io_mib_s - 2800.0).abs() < 1e-6);
        assert_eq!(snap.last_resident_layers, 16);
        assert_eq!(snap.last_total_layers, 48);

        let metrics = http_get_raw(addr, "/metrics").await?;
        assert!(
            metrics.contains("layerstream_requests_total 1"),
            "{metrics}"
        );
        assert!(
            metrics.contains("layerstream_last_decode_tok_s 16.0000"),
            "{metrics}"
        );
        assert!(
            metrics.contains("layerstream_last_io_mib_s 2800.00"),
            "{metrics}"
        );
        assert!(
            metrics.contains("layerstream_resident_layers 16"),
            "{metrics}"
        );
        assert!(metrics.contains("layerstream_total_layers 48"), "{metrics}");

        coord.shutdown_cleanly().await;
        srv.abort();
        Ok(())
    }
}
