//! Lifecycle, cancellation, queue-admission, and non-blocking `hf://` pull integration tests
//! against the real `layerstream-plugin` binary with a mock Mesh-LLM host.
//!
//! Model-backed tests need `LAYERSTREAM_TEST_MODEL=/path/to/small.gguf`
//! (e.g. `qwen2.5-0.5b-instruct-q4_k_m.gguf`) and run on CPU (`--no-gpu`).
//! Run: `cargo test --release -p layerstream-plugin --test lifecycle -- --nocapture --test-threads 1`

use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::time::{Duration, Instant};

mod common;

use anyhow::{Context, Result, bail};
use common::HostListener;
use mesh_llm_plugin::{LocalStream, PROTOCOL_VERSION, proto, read_envelope, write_envelope};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream};
use tokio::process::{Child, Command};
use tokio::time::{sleep, timeout};

/// Mesh-LLM host default (`DEFAULT_PLUGIN_CONNECT_TIMEOUT_SECS`).
const HOST_CONNECT_TIMEOUT: Duration = Duration::from_secs(10);

fn test_model() -> Result<Option<PathBuf>> {
    let Some(raw) = std::env::var_os("LAYERSTREAM_TEST_MODEL") else {
        return Ok(None);
    };
    let path = PathBuf::from(raw);
    if !path.is_file() {
        bail!(
            "LAYERSTREAM_TEST_MODEL={} does not exist or is not a file",
            path.display()
        );
    }
    Ok(Some(path))
}

fn plugin_command(host: &HostListener) -> Command {
    let mut cmd = Command::new(env!("CARGO_BIN_EXE_layerstream"));
    host.configure(&mut cmd);
    cmd.env("MESH_LLM_PLUGIN_NAME", "layerstream-plugin")
        .env("RUST_LOG", "warn")
        .stdin(Stdio::null())
        .kill_on_drop(true);
    cmd
}

async fn exchange(
    stream: &mut LocalStream,
    id: u64,
    payload: proto::envelope::Payload,
) -> Result<proto::envelope::Payload> {
    write_envelope(
        stream,
        &proto::Envelope {
            protocol_version: PROTOCOL_VERSION,
            plugin_id: "layerstream-plugin".into(),
            request_id: id,
            payload: Some(payload),
        },
    )
    .await?;
    let response = timeout(Duration::from_secs(10), read_envelope(stream)).await??;
    response.payload.context("missing response payload")
}

struct Running {
    child: Child,
    ipc: Option<LocalStream>,
    port: u16,
    _dir: tempfile::TempDir,
}

async fn start_plugin(model: &Path, extra: &[&str]) -> Result<Running> {
    let dir = tempfile::tempdir()?;
    let listener = HostListener::bind(dir.path())?;
    let mut args: Vec<String> = vec![
        "--model".into(),
        model.display().to_string(),
        "--no-gpu".into(),
        "--vram-budget-mb".into(),
        "0".into(),
        "--ctx-size".into(),
        "4096".into(),
    ];
    args.extend(extra.iter().map(|s| s.to_string()));
    let child = plugin_command(&listener).args(&args).spawn()?;
    let mut stream = timeout(HOST_CONNECT_TIMEOUT, listener.accept()).await??;
    let init = exchange(
        &mut stream,
        1,
        proto::envelope::Payload::InitializeRequest(proto::InitializeRequest {
            host_protocol_version: PROTOCOL_VERSION,
            host_version: "layerstream-lifecycle-test".into(),
            ..Default::default()
        }),
    )
    .await?;
    let proto::envelope::Payload::InitializeResponse(resp) = init else {
        bail!("unexpected initialize response: {init:?}");
    };
    let url = resp.manifest.context("manifest")?.endpoints[0]
        .address
        .clone()
        .context("endpoint address")?;
    let port: u16 = url
        .trim_start_matches("http://127.0.0.1:")
        .trim_end_matches("/v1")
        .parse()?;

    // Wait for background preflight/model preparation to finish before running inference.
    let ready_deadline = tokio::time::Instant::now() + Duration::from_secs(15);
    loop {
        if let Ok(mut sock) = TcpStream::connect(("127.0.0.1", port)).await {
            let req = "GET /health HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n";
            if sock.write_all(req.as_bytes()).await.is_ok() {
                let mut raw = String::new();
                if sock.read_to_string(&mut raw).await.is_ok() {
                    if raw.starts_with("HTTP/1.1 200") {
                        break;
                    }
                    if raw.starts_with("HTTP/1.1 500") {
                        bail!("plugin background preparation failed: {raw}");
                    }
                }
            }
        }
        if tokio::time::Instant::now() >= ready_deadline {
            bail!("plugin /health did not become 200 OK within 15s on port {port}");
        }
        sleep(Duration::from_millis(25)).await;
    }

    Ok(Running {
        child,
        ipc: Some(stream),
        port,
        _dir: dir,
    })
}

fn chat_body(max_tokens: usize, stream: bool) -> String {
    format!(
        r#"{{"messages":[{{"role":"user","content":"Write a detailed chronological history of European maritime navigation from antiquity to the twentieth century."}}],"max_tokens":{max_tokens},"stream":{stream},"temperature":0}}"#
    )
}

async fn post(port: u16, path: &str, body: &str) -> Result<TcpStream> {
    let mut s = TcpStream::connect(("127.0.0.1", port)).await?;
    let req = format!(
        "POST {path} HTTP/1.1\r\nHost: 127.0.0.1\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
        body.len()
    );
    s.write_all(req.as_bytes()).await?;
    Ok(s)
}

async fn read_some(s: &mut TcpStream, min_bytes: usize, limit: Duration) -> Result<String> {
    let mut buf = Vec::new();
    let deadline = Instant::now() + limit;
    let mut chunk = [0u8; 4096];
    while buf.len() < min_bytes {
        let left = deadline.saturating_duration_since(Instant::now());
        if left.is_zero() {
            break;
        }
        match timeout(left, s.read(&mut chunk)).await {
            Ok(Ok(0)) => break,
            Ok(Ok(n)) => buf.extend_from_slice(&chunk[..n]),
            _ => break,
        }
    }
    Ok(String::from_utf8_lossy(&buf).into_owned())
}

async fn read_to_end(s: &mut TcpStream, limit: Duration) -> Result<String> {
    let mut buf = Vec::new();
    timeout(limit, s.read_to_end(&mut buf)).await??;
    Ok(String::from_utf8_lossy(&buf).into_owned())
}

async fn wait_exit(child: &mut Child, limit: Duration) -> Option<Duration> {
    let t0 = Instant::now();
    match timeout(limit, child.wait()).await {
        Ok(_) => Some(t0.elapsed()),
        Err(_) => None,
    }
}

#[tokio::test]
async fn host_eof_during_generation_exits_promptly() -> Result<()> {
    let Some(model) = test_model()? else {
        eprintln!("skipped: LAYERSTREAM_TEST_MODEL not set");
        return Ok(());
    };
    let mut p = start_plugin(&model, &[]).await?;
    let mut req = post(p.port, "/v1/chat/completions", &chat_body(900, false)).await?;
    sleep(Duration::from_secs(3)).await;
    drop(p.ipc.take());
    let exited = wait_exit(&mut p.child, Duration::from_secs(15)).await;
    let _ = read_some(&mut req, 1, Duration::from_millis(10)).await;
    match exited {
        Some(d) => {
            assert!(
                d < Duration::from_secs(5),
                "plugin lingered {:.1}s after host EOF",
                d.as_secs_f64()
            );
        }
        None => {
            let _ = p.child.kill().await;
            panic!("plugin still running 15s after host EOF");
        }
    }
    Ok(())
}

#[tokio::test]
async fn sigterm_during_generation_exits_promptly() -> Result<()> {
    let Some(model) = test_model()? else {
        eprintln!("skipped: LAYERSTREAM_TEST_MODEL not set");
        return Ok(());
    };
    if !cfg!(unix) {
        eprintln!("skipped: Windows has no SIGTERM");
        return Ok(());
    }
    let mut p = start_plugin(&model, &[]).await?;
    let _req = post(p.port, "/v1/chat/completions", &chat_body(900, false)).await?;
    sleep(Duration::from_secs(3)).await;
    let pid = p.child.id().context("pid")?;
    std::process::Command::new("kill")
        .args(["-TERM", &pid.to_string()])
        .status()?;
    let exited = wait_exit(&mut p.child, Duration::from_secs(15)).await;
    match exited {
        Some(d) => {
            assert!(
                d < Duration::from_secs(5),
                "plugin lingered {:.1}s after SIGTERM",
                d.as_secs_f64()
            );
        }
        None => {
            let _ = p.child.kill().await;
            panic!("plugin still running 15s after SIGTERM");
        }
    }
    Ok(())
}

#[tokio::test]
async fn non_streaming_client_disconnect_cancels_generation() -> Result<()> {
    let Some(model) = test_model()? else {
        eprintln!("skipped: LAYERSTREAM_TEST_MODEL not set");
        return Ok(());
    };
    let mut p = start_plugin(&model, &[]).await?;
    let req = post(p.port, "/v1/chat/completions", &chat_body(900, false)).await?;
    sleep(Duration::from_secs(3)).await;
    drop(req);
    let t0 = Instant::now();
    let mut probe = post(p.port, "/v1/chat/completions", &chat_body(1, false)).await?;
    let resp = read_to_end(&mut probe, Duration::from_secs(30)).await?;
    let waited = t0.elapsed();
    let _ = p.child.kill().await;
    assert!(
        resp.starts_with("HTTP/1.1 200"),
        "expected 200 OK on follow-up request, got: {}",
        resp.lines().next().unwrap_or("")
    );
    assert!(
        waited < Duration::from_secs(10),
        "abandoned non-streaming request kept engine busy for {:.1}s",
        waited.as_secs_f64()
    );
    Ok(())
}

#[tokio::test]
async fn streaming_request_with_full_queue_gets_503() -> Result<()> {
    let Some(model) = test_model()? else {
        eprintln!("skipped: LAYERSTREAM_TEST_MODEL not set");
        return Ok(());
    };
    let mut p = start_plugin(&model, &[]).await?;
    // Open the first holder and confirm its 200 OK headers so it deterministically owns the
    // exclusive worker lock, then launch 8 concurrent requests against the 7 remaining queue
    // permits. Whichever concurrent request arrives last must immediately receive HTTP 503
    // while the other 7 remain queued behind `first_holder`.
    let body = chat_body(2000, true);
    let mut first_holder = post(p.port, "/v1/chat/completions", &body).await?;
    let first_head = read_some(&mut first_holder, 1, Duration::from_secs(10)).await?;
    assert!(
        first_head.starts_with("HTTP/1.1 200"),
        "expected first holder to stream 200 OK, got: {}",
        first_head.lines().next().unwrap_or("")
    );
    let mut racers = tokio::task::JoinSet::new();
    for _ in 0..8 {
        let port = p.port;
        let b = body.clone();
        racers.spawn(async move {
            let mut sock = post(port, "/v1/chat/completions", &b).await?;
            read_to_end(&mut sock, Duration::from_secs(15)).await
        });
    }
    let first_resp = racers
        .join_next()
        .await
        .expect("at least one concurrent request must complete")??;
    let status = first_resp.lines().next().unwrap_or("").to_string();
    racers.abort_all();
    drop(first_holder);
    let _ = p.child.kill().await;
    assert!(
        status.contains(" 503 "),
        "queue-full streaming request must return 503 Service Unavailable, got: {status:?}"
    );
    Ok(())
}

#[tokio::test]
async fn hf_model_download_does_not_block_host_connect() -> Result<()> {
    let mock = TcpListener::bind("127.0.0.1:0").await?;
    let mock_addr = mock.local_addr()?;
    let server = tokio::spawn(async move {
        while let Ok((mut sock, _)) = mock.accept().await {
            tokio::spawn(async move {
                let mut req = [0u8; 4096];
                let _ = sock.read(&mut req).await;
                let header =
                    "HTTP/1.1 200 OK\r\nContent-Length: 1073741824\r\nConnection: close\r\n\r\n";
                if sock.write_all(header.as_bytes()).await.is_err() {
                    return;
                }
                let chunk = vec![0u8; 64 * 1024];
                loop {
                    if sock.write_all(&chunk).await.is_err() {
                        return;
                    }
                    sleep(Duration::from_secs(1)).await;
                }
            });
        }
    });

    let dir = tempfile::tempdir()?;
    let listener = HostListener::bind(dir.path())?;
    let cache = dir.path().join("cache");
    let mut child = plugin_command(&listener)
        .env("HF_ENDPOINT", format!("http://{mock_addr}"))
        .env("LAYERSTREAM_CACHE_DIR", &cache)
        .env_remove("HF_TOKEN")
        .args(["--no-gpu", "--model", "hf://testorg/testrepo:model.gguf"])
        .spawn()?;
    let connected = timeout(HOST_CONNECT_TIMEOUT, listener.accept()).await;
    let _ = child.kill().await;
    server.abort();
    let _stream = connected.with_context(|| {
        format!(
            "plugin did not connect to host within {HOST_CONNECT_TIMEOUT:?} while hf:// pull was pending"
        )
    })??;
    Ok(())
}

#[cfg(unix)]
#[tokio::test]
async fn plugin_connects_to_host_before_local_model_preflight_finishes() -> Result<()> {
    // A FIFO blocks any synchronous open/read until a writer attaches; if plugin startup probed
    // local model storage before connecting to the host, `listener.accept()` would time out.
    let dir = tempfile::tempdir()?;
    let fifo_path = dir.path().join("slow-local.gguf");
    let c_path = std::ffi::CString::new(fifo_path.to_str().context("utf8 fifo path")?)?;
    // SAFETY: `c_path` is a valid NUL-terminated path for `mkfifo`.
    let rc = unsafe { libc::mkfifo(c_path.as_ptr(), 0o600) };
    anyhow::ensure!(
        rc == 0,
        "mkfifo failed: {}",
        std::io::Error::last_os_error()
    );

    let listener = HostListener::bind(dir.path())?;
    let mut child = plugin_command(&listener)
        .args([
            "--no-gpu",
            "--allow-slow",
            "--model",
            &fifo_path.display().to_string(),
        ])
        .spawn()?;

    let connected = timeout(HOST_CONNECT_TIMEOUT, listener.accept()).await;
    let mut stream = match connected {
        Ok(Ok(s)) => s,
        Ok(Err(err)) => {
            let _ = child.kill().await;
            bail!("host listener accept failed while local-model preflight was pending: {err:#}");
        }
        Err(_) => {
            let _ = child.kill().await;
            bail!(
                "plugin did not connect within {HOST_CONNECT_TIMEOUT:?} while local-model preflight was pending"
            );
        }
    };

    let init = exchange(
        &mut stream,
        1,
        proto::envelope::Payload::InitializeRequest(proto::InitializeRequest {
            host_protocol_version: PROTOCOL_VERSION,
            host_version: "layerstream-lifecycle-test".into(),
            ..Default::default()
        }),
    )
    .await?;
    let proto::envelope::Payload::InitializeResponse(resp) = init else {
        let _ = child.kill().await;
        bail!("unexpected initialize response: {init:?}");
    };
    let url = resp.manifest.context("manifest")?.endpoints[0]
        .address
        .clone()
        .context("endpoint address")?;
    let port: u16 = url
        .trim_start_matches("http://127.0.0.1:")
        .trim_end_matches("/v1")
        .parse()?;

    // Inference must stay gated (503 Service Unavailable) while background preflight is blocked.
    let mut sock = post(port, "/v1/chat/completions", &chat_body(4, false)).await?;
    let mut raw = String::new();
    sock.read_to_string(&mut raw).await?;
    let _ = child.kill().await;
    assert!(
        raw.starts_with("HTTP/1.1 503"),
        "expected 503 while local preflight is still pending, got: {raw}"
    );
    Ok(())
}

#[tokio::test]
async fn print_package_manifest_exits_zero_with_json_object() -> Result<()> {
    let out = Command::new(env!("CARGO_BIN_EXE_layerstream"))
        .arg("--print-package-manifest")
        .output()
        .await
        .context("spawn layerstream-plugin --print-package-manifest")?;
    assert!(
        out.status.success(),
        "expected exit 0, got {} (stderr: {})",
        out.status,
        String::from_utf8_lossy(&out.stderr)
    );
    let parsed: serde_json::Value =
        serde_json::from_slice(&out.stdout).context("parse --print-package-manifest stdout")?;
    assert!(
        parsed.is_object(),
        "expected JSON object from --print-package-manifest, got {parsed}"
    );
    Ok(())
}
