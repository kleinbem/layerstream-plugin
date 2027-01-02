//! End-to-end Mesh-LLM plugin IPC protocol tests against the real `layerstream-plugin` binary
//! (modeled on official Mesh-LLM plugin protocol/lifecycle suites).

use std::collections::BTreeMap;
use std::path::Path;
use std::process::Stdio;
use std::time::Duration;

mod common;

use anyhow::{Context, Result, bail};
use common::HostListener;
use mesh_llm_plugin::models::{ASSET_CAPABILITY, AssetPlan, CONFIG_ENV, PreparedModelAssets};
use mesh_llm_plugin::{LocalStream, PROTOCOL_VERSION, proto, read_envelope, write_envelope};
use serde_json::{Value, json};
use tokio::process::Command;
use tokio::time::timeout;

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
    assert_eq!(response.request_id, id);
    response.payload.context("missing response payload")
}

fn plugin_command(host: &HostListener) -> Command {
    let mut cmd = Command::new(env!("CARGO_BIN_EXE_layerstream"));
    host.configure(&mut cmd);
    cmd.env("MESH_LLM_PLUGIN_NAME", "layerstream-plugin")
        .env_remove(CONFIG_ENV)
        .stdin(Stdio::null())
        .kill_on_drop(true);
    cmd
}

/// Writes a minimal valid GGUF v3 header parseable by `GgufIndex::open` (0 tensors, 2 KV pairs).
fn write_minimal_gguf(path: &Path) -> Result<()> {
    fn push_str(buf: &mut Vec<u8>, s: &str) {
        buf.extend_from_slice(&(s.len() as u64).to_le_bytes());
        buf.extend_from_slice(s.as_bytes());
    }

    let mut bytes = Vec::new();
    bytes.extend_from_slice(b"GGUF");
    bytes.extend_from_slice(&3u32.to_le_bytes()); // version 3
    bytes.extend_from_slice(&0u64.to_le_bytes()); // tensor_count = 0
    bytes.extend_from_slice(&2u64.to_le_bytes()); // kv_count = 2

    // KV 1: general.architecture = "llama" (GGUF_TYPE_STRING = 8)
    push_str(&mut bytes, "general.architecture");
    bytes.extend_from_slice(&8u32.to_le_bytes());
    push_str(&mut bytes, "llama");

    // KV 2: llama.block_count = 4 (GGUF_TYPE_UINT32 = 4)
    push_str(&mut bytes, "llama.block_count");
    bytes.extend_from_slice(&4u32.to_le_bytes());
    bytes.extend_from_slice(&4u32.to_le_bytes());

    while bytes.len() % 32 != 0 {
        bytes.push(0);
    }
    std::fs::write(path, bytes)?;
    Ok(())
}

#[tokio::test]
async fn executable_handshake_health_and_clean_shutdown() -> Result<()> {
    let dir = tempfile::tempdir()?;
    let models_dir = dir.path().join("models");
    std::fs::create_dir_all(&models_dir)?;
    let listener = HostListener::bind(dir.path())?;

    let mut child = plugin_command(&listener)
        .args([
            "--no-gpu",
            "--models-dir",
            &models_dir.display().to_string(),
        ])
        .spawn()?;
    let mut stream = timeout(Duration::from_secs(10), listener.accept()).await??;

    // 1. Initialize handshake.
    let init = exchange(
        &mut stream,
        1,
        proto::envelope::Payload::InitializeRequest(proto::InitializeRequest {
            host_protocol_version: PROTOCOL_VERSION,
            host_version: "layerstream-protocol-test".into(),
            ..Default::default()
        }),
    )
    .await?;
    let proto::envelope::Payload::InitializeResponse(init_resp) = init else {
        bail!("unexpected initialize response: {init:?}");
    };
    assert_eq!(init_resp.plugin_protocol_version, PROTOCOL_VERSION);
    let manifest = init_resp.manifest.context("missing manifest")?;
    assert_eq!(manifest.endpoints.len(), 1);
    assert!(manifest.endpoints[0].managed_by_plugin);
    assert_eq!(
        manifest.endpoints[0].protocol.as_deref(),
        Some("openai_compatible")
    );
    let endpoint_url = manifest.endpoints[0]
        .address
        .clone()
        .context("missing endpoint address")?;
    assert!(endpoint_url.starts_with("http://127.0.0.1:"));
    assert!(endpoint_url.ends_with("/v1"));

    // 2. Health check reports idle 0 MB VRAM.
    let health = exchange(
        &mut stream,
        2,
        proto::envelope::Payload::HealthRequest(proto::HealthRequest {}),
    )
    .await?;
    let proto::envelope::Payload::HealthResponse(health_resp) = health else {
        bail!("unexpected health response: {health:?}");
    };
    assert!(health_resp.detail.contains("idle_0mb_vram"));

    // 3. Clean shutdown tears down the plugin cleanly.
    let shutdown = exchange(
        &mut stream,
        3,
        proto::envelope::Payload::ShutdownRequest(proto::ShutdownRequest {
            reason: "protocol test complete".into(),
        }),
    )
    .await?;
    assert!(matches!(
        shutdown,
        proto::envelope::Payload::ShutdownResponse(_)
    ));
    drop(stream);

    let status = timeout(Duration::from_secs(10), child.wait()).await??;
    assert!(status.success(), "plugin exited with {status}");
    Ok(())
}

#[tokio::test]
async fn managed_models_prepare_assets_and_register_via_model_assets_v1() -> Result<()> {
    let dir = tempfile::tempdir()?;
    let snapshot_dir = dir.path().join("hf-snapshot");
    std::fs::create_dir_all(&snapshot_dir)?;
    let shard1 = snapshot_dir.join("demo-00001-of-00002.gguf");
    let shard2 = snapshot_dir.join("demo-00002-of-00002.gguf");
    write_minimal_gguf(&shard1)?;
    write_minimal_gguf(&shard2)?;

    let local_gguf = dir.path().join("cli-local.gguf");
    write_minimal_gguf(&local_gguf)?;

    let listener = HostListener::bind(dir.path())?;
    let managed_env = serde_json::to_string(&json!([
        {
            "model": "org/demo-gguf@v1",
            "provider": "layerstream-plugin",
            "variant": "demo-00001-of-00002.gguf",
            "lifecycle": {
                "load": "on_demand",
                "idle_timeout_secs": 30,
                "prefetch": true
            }
        }
    ]))?;

    let mut child = plugin_command(&listener)
        .env(CONFIG_ENV, managed_env)
        .args([
            "--no-gpu",
            "--model",
            &format!("cli-model={}", local_gguf.display()),
        ])
        .spawn()?;
    let mut stream = timeout(Duration::from_secs(10), listener.accept()).await??;

    // 1. Initialize handshake advertising model_assets.v1.
    let init = exchange(
        &mut stream,
        1,
        proto::envelope::Payload::InitializeRequest(proto::InitializeRequest {
            host_protocol_version: PROTOCOL_VERSION,
            host_version: "layerstream-protocol-test".into(),
            host_capabilities: vec![ASSET_CAPABILITY.into()],
            ..Default::default()
        }),
    )
    .await?;
    let proto::envelope::Payload::InitializeResponse(init_resp) = init else {
        bail!("unexpected initialize response: {init:?}");
    };
    let endpoint_url = init_resp
        .manifest
        .context("missing manifest")?
        .endpoints
        .into_iter()
        .next()
        .and_then(|e| e.address)
        .context("missing endpoint address")?;

    // 2. Receive plugin-originated PrepareModelAssetsRequest and verify shard expansion.
    let asset_req = timeout(Duration::from_secs(10), read_envelope(&mut stream)).await??;
    let Some(proto::envelope::Payload::PrepareModelAssetsRequest(body)) = asset_req.payload else {
        bail!("expected PrepareModelAssetsRequest, got: {asset_req:?}");
    };
    let plan: AssetPlan = serde_json::from_str(&body.plan_json)?;
    assert_eq!(plan.model, "org/demo-gguf@v1");
    assert_eq!(plan.repo, "org/demo-gguf");
    assert_eq!(plan.revision, "v1");
    assert_eq!(
        plan.files,
        vec![
            "demo-00001-of-00002.gguf".to_string(),
            "demo-00002-of-00002.gguf".to_string(),
        ]
    );

    // 3. Respond with PreparedModelAssets pointing to the local synthetic GGUF shards.
    let assets = PreparedModelAssets {
        directory: snapshot_dir.clone(),
        files: BTreeMap::from([
            ("demo-00001-of-00002.gguf".into(), shard1.clone()),
            ("demo-00002-of-00002.gguf".into(), shard2.clone()),
        ]),
        revision: "0123456789abcdef0123456789abcdef01234567".into(),
    };
    write_envelope(
        &mut stream,
        &proto::Envelope {
            protocol_version: PROTOCOL_VERSION,
            plugin_id: "layerstream-plugin".into(),
            request_id: asset_req.request_id,
            payload: Some(proto::envelope::Payload::PrepareModelAssetsResponse(
                proto::PrepareModelAssetsResponse {
                    assets_json: serde_json::to_string(&assets)?,
                },
            )),
        },
    )
    .await?;

    // 4. Poll HealthRequest until both CLI and managed models are registered at 0 MB VRAM.
    let mut ready_detail = String::new();
    for attempt in 0..40 {
        let health = exchange(
            &mut stream,
            10 + attempt,
            proto::envelope::Payload::HealthRequest(proto::HealthRequest {}),
        )
        .await?;
        let proto::envelope::Payload::HealthResponse(resp) = health else {
            bail!("unexpected health response: {health:?}");
        };
        if resp.detail.contains("models=2") && resp.detail.contains("state=idle_0mb_vram") {
            ready_detail = resp.detail;
            break;
        }
        tokio::time::sleep(Duration::from_millis(50)).await;
    }
    assert!(
        ready_detail.contains("models=2") && ready_detail.contains("state=idle_0mb_vram"),
        "merged CLI + managed models never reached idle_0mb_vram: {ready_detail:?}"
    );

    // 5. Verify GET /v1/models lists both CLI and managed models with Mesh-LLM inventory fields.
    let models_url = format!("{endpoint_url}/models");
    let models_json: Value = tokio::task::spawn_blocking(move || -> Result<Value> {
        let mut resp = ureq::get(&models_url).call()?;
        let body = resp.body_mut().read_to_string()?;
        Ok(serde_json::from_str(&body)?)
    })
    .await??;
    let data = models_json["data"]
        .as_array()
        .context("missing data array")?;
    assert_eq!(data.len(), 2);
    let managed_entry = data
        .iter()
        .find(|entry| entry["id"] == "org/demo-gguf@v1")
        .context("missing managed model in /v1/models")?;
    assert_eq!(managed_entry["workload_class"], "causal_generation");
    assert_eq!(managed_entry["availability"], "loadable");
    assert_eq!(managed_entry["meta"]["architecture"], "llama");
    assert_eq!(managed_entry["meta"]["n_layers"], 4);
    assert!(
        data.iter().any(|entry| entry["id"] == "cli-model"),
        "CLI --model entry should be preserved alongside managed models: {data:?}"
    );

    // 6. Clean shutdown.
    let shutdown = exchange(
        &mut stream,
        99,
        proto::envelope::Payload::ShutdownRequest(proto::ShutdownRequest {
            reason: "managed model test complete".into(),
        }),
    )
    .await?;
    assert!(matches!(
        shutdown,
        proto::envelope::Payload::ShutdownResponse(_)
    ));
    drop(stream);

    let status = timeout(Duration::from_secs(10), child.wait()).await??;
    assert!(status.success(), "plugin exited with {status}");
    Ok(())
}

#[tokio::test]
async fn managed_models_without_host_capability_returns_startup_disabled() -> Result<()> {
    let dir = tempfile::tempdir()?;
    let listener = HostListener::bind(dir.path())?;
    let managed_env = serde_json::to_string(&json!([
        {
            "model": "org/demo-gguf",
            "provider": "layerstream-plugin",
            "variant": "demo.gguf"
        }
    ]))?;

    let mut child = plugin_command(&listener)
        .env(CONFIG_ENV, managed_env)
        .args(["--no-gpu"])
        .spawn()?;
    let mut stream = timeout(Duration::from_secs(10), listener.accept()).await??;

    let resp = exchange(
        &mut stream,
        1,
        proto::envelope::Payload::InitializeRequest(proto::InitializeRequest {
            host_protocol_version: PROTOCOL_VERSION,
            host_version: "older-host".into(),
            host_capabilities: vec![],
            ..Default::default()
        }),
    )
    .await?;
    let proto::envelope::Payload::ErrorResponse(err) = resp else {
        bail!("expected ErrorResponse when host lacks model_assets.v1, got: {resp:?}");
    };
    assert_eq!(
        err.code,
        mesh_llm_plugin::PluginError::startup_disabled("").code
    );
    assert!(err.message.contains(ASSET_CAPABILITY), "{}", err.message);
    drop(stream);
    let _ = timeout(Duration::from_secs(5), child.wait()).await;
    Ok(())
}

#[tokio::test]
async fn invalid_managed_model_config_returns_startup_disabled() -> Result<()> {
    let dir = tempfile::tempdir()?;
    let listener = HostListener::bind(dir.path())?;
    let managed_env = serde_json::to_string(&json!([
        {
            "model": "org/demo-gguf",
            "provider": "layerstream-plugin"
        }
    ]))?;

    let mut child = plugin_command(&listener)
        .env(CONFIG_ENV, managed_env)
        .args(["--no-gpu"])
        .spawn()?;
    let mut stream = timeout(Duration::from_secs(10), listener.accept()).await??;

    let resp = exchange(
        &mut stream,
        1,
        proto::envelope::Payload::InitializeRequest(proto::InitializeRequest {
            host_protocol_version: PROTOCOL_VERSION,
            host_version: "layerstream-protocol-test".into(),
            host_capabilities: vec![ASSET_CAPABILITY.into()],
            ..Default::default()
        }),
    )
    .await?;
    let proto::envelope::Payload::ErrorResponse(err) = resp else {
        bail!("expected ErrorResponse for invalid managed config, got: {resp:?}");
    };
    assert_eq!(
        err.code,
        mesh_llm_plugin::PluginError::startup_disabled("").code
    );
    assert!(
        err.message.contains("invalid managed model configuration"),
        "{}",
        err.message
    );
    drop(stream);
    let _ = timeout(Duration::from_secs(5), child.wait()).await;
    Ok(())
}

#[tokio::test]
async fn managed_model_host_error_surfaces_in_health() -> Result<()> {
    let dir = tempfile::tempdir()?;
    let listener = HostListener::bind(dir.path())?;
    let managed_env = serde_json::to_string(&json!([
        {
            "model": "org/demo-gguf",
            "provider": "layerstream-plugin",
            "variant": "demo.gguf"
        }
    ]))?;

    let mut child = plugin_command(&listener)
        .env(CONFIG_ENV, managed_env)
        .args(["--no-gpu"])
        .spawn()?;
    let mut stream = timeout(Duration::from_secs(10), listener.accept()).await??;

    let init = exchange(
        &mut stream,
        1,
        proto::envelope::Payload::InitializeRequest(proto::InitializeRequest {
            host_protocol_version: PROTOCOL_VERSION,
            host_version: "layerstream-protocol-test".into(),
            host_capabilities: vec![ASSET_CAPABILITY.into()],
            ..Default::default()
        }),
    )
    .await?;
    assert!(matches!(
        init,
        proto::envelope::Payload::InitializeResponse(_)
    ));

    let asset_req = timeout(Duration::from_secs(10), read_envelope(&mut stream)).await??;
    assert!(matches!(
        asset_req.payload,
        Some(proto::envelope::Payload::PrepareModelAssetsRequest(_))
    ));
    write_envelope(
        &mut stream,
        &proto::Envelope {
            protocol_version: PROTOCOL_VERSION,
            plugin_id: "layerstream-plugin".into(),
            request_id: asset_req.request_id,
            payload: Some(proto::envelope::Payload::ErrorResponse(
                proto::ErrorResponse {
                    code: -32602,
                    message: "model assets: offline cache miss".into(),
                    data_json: String::new(),
                },
            )),
        },
    )
    .await?;

    let mut saw_error = None;
    for attempt in 0..40 {
        let health = exchange(
            &mut stream,
            20 + attempt,
            proto::envelope::Payload::HealthRequest(proto::HealthRequest {}),
        )
        .await?;
        if let proto::envelope::Payload::ErrorResponse(err) = health {
            saw_error = Some(err.message);
            break;
        }
        tokio::time::sleep(Duration::from_millis(50)).await;
    }
    let msg = saw_error.context("expected health check to report asset preparation failure")?;
    assert!(msg.contains("offline cache miss"), "{msg}");

    drop(stream);
    let _ = timeout(Duration::from_secs(5), child.wait()).await;
    Ok(())
}

#[tokio::test]
async fn zero_models_returns_startup_disabled() -> Result<()> {
    let dir = tempfile::tempdir()?;
    let listener = HostListener::bind(dir.path())?;

    let mut child = plugin_command(&listener).args(["--no-gpu"]).spawn()?;
    let mut stream = timeout(Duration::from_secs(10), listener.accept()).await??;

    let resp = exchange(
        &mut stream,
        1,
        proto::envelope::Payload::InitializeRequest(proto::InitializeRequest {
            host_protocol_version: PROTOCOL_VERSION,
            host_version: "layerstream-protocol-test".into(),
            ..Default::default()
        }),
    )
    .await?;
    let proto::envelope::Payload::ErrorResponse(err) = resp else {
        bail!("expected ErrorResponse for 0 configured models, got: {resp:?}");
    };
    assert_eq!(
        err.code,
        mesh_llm_plugin::PluginError::startup_disabled("").code,
        "0 models must return startup_disabled (not crash-loop), got: {err:?}"
    );
    drop(stream);
    let _ = timeout(Duration::from_secs(5), child.wait()).await;
    Ok(())
}

#[tokio::test]
async fn incompatible_host_protocol_is_rejected() -> Result<()> {
    let dir = tempfile::tempdir()?;
    let listener = HostListener::bind(dir.path())?;

    let mut child = plugin_command(&listener).args(["--no-gpu"]).spawn()?;
    let mut stream = timeout(Duration::from_secs(10), listener.accept()).await??;

    let resp = exchange(
        &mut stream,
        1,
        proto::envelope::Payload::InitializeRequest(proto::InitializeRequest {
            host_protocol_version: PROTOCOL_VERSION + 99,
            host_version: "incompatible-host".into(),
            ..Default::default()
        }),
    )
    .await?;
    let proto::envelope::Payload::ErrorResponse(err) = resp else {
        bail!("expected ErrorResponse for incompatible host protocol, got: {resp:?}");
    };
    assert_eq!(
        err.code,
        mesh_llm_plugin::PluginError::startup_disabled("").code,
        "protocol mismatch must return startup_disabled (not crash-loop), got: {err:?}"
    );
    drop(stream);
    let _ = timeout(Duration::from_secs(5), child.wait()).await;
    Ok(())
}

async fn exchange_handling_status(
    stream: &mut LocalStream,
    id: u64,
    payload: proto::envelope::Payload,
    saw_status: &mut bool,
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
    loop {
        let response = timeout(Duration::from_secs(15), read_envelope(stream)).await??;
        if let Some(proto::envelope::Payload::PublishPluginStatusRequest(_)) = response.payload {
            *saw_status = true;
            write_envelope(
                stream,
                &proto::Envelope {
                    protocol_version: PROTOCOL_VERSION,
                    plugin_id: "layerstream-plugin".into(),
                    request_id: response.request_id,
                    payload: Some(proto::envelope::Payload::PublishPluginStatusResponse(
                        proto::PublishPluginStatusResponse::default(),
                    )),
                },
            )
            .await?;
            continue;
        }
        assert_eq!(response.request_id, id);
        return response.payload.context("missing response payload");
    }
}

async fn invoke_op(
    stream: &mut LocalStream,
    id: u64,
    op: &str,
    input: Value,
    saw_status: &mut bool,
) -> Result<Value> {
    let payload = exchange_handling_status(
        stream,
        id,
        proto::envelope::Payload::InvokeServiceRequest(proto::InvokeServiceRequest {
            kind: proto::ServiceKind::Operation as i32,
            service_name: op.into(),
            input_json: input.to_string(),
            invocation_id: None,
        }),
        saw_status,
    )
    .await?;
    let proto::envelope::Payload::InvokeServiceResponse(resp) = payload else {
        bail!("expected InvokeServiceResponse for {op}, got {payload:?}");
    };
    if resp.is_error {
        bail!("operation {op} returned error: {}", resp.output_json);
    }
    let parsed: Value = serde_json::from_str(&resp.output_json)?;
    Ok(parsed.get("structuredContent").cloned().unwrap_or(parsed))
}

async fn invoke_op_expect_error(
    stream: &mut LocalStream,
    id: u64,
    op: &str,
    input: Value,
    expected_substr: &str,
    saw_status: &mut bool,
) -> Result<()> {
    let payload = exchange_handling_status(
        stream,
        id,
        proto::envelope::Payload::InvokeServiceRequest(proto::InvokeServiceRequest {
            kind: proto::ServiceKind::Operation as i32,
            service_name: op.into(),
            input_json: input.to_string(),
            invocation_id: None,
        }),
        saw_status,
    )
    .await?;
    match payload {
        proto::envelope::Payload::ErrorResponse(err) => {
            if !err.message.contains(expected_substr) {
                bail!(
                    "operation {op} ErrorResponse(code={}) did not contain '{expected_substr}': {}",
                    err.code,
                    err.message
                );
            }
            Ok(())
        }
        proto::envelope::Payload::InvokeServiceResponse(resp) => {
            if !resp.is_error {
                bail!(
                    "expected operation {op} to fail with '{expected_substr}', but succeeded: {}",
                    resp.output_json
                );
            }
            if !resp.output_json.contains(expected_substr) {
                bail!(
                    "operation {op} error did not contain '{expected_substr}': {}",
                    resp.output_json
                );
            }
            Ok(())
        }
        other => bail!("expected ErrorResponse or InvokeServiceResponse for {op}, got {other:?}"),
    }
}

#[tokio::test]
async fn ipc_operations_web_ui_manifest_and_plugin_status_roundtrip() -> Result<()> {
    let dir = tempfile::tempdir()?;
    let cache_dir = dir.path().join("cache");
    std::fs::create_dir_all(&cache_dir)?;
    let active_gguf = cache_dir.join("active.gguf");
    let stale_gguf = cache_dir.join("stale.gguf");
    write_minimal_gguf(&active_gguf)?;
    write_minimal_gguf(&stale_gguf)?;

    let listener = HostListener::bind(dir.path())?;
    let mut child = plugin_command(&listener)
        .args([
            "--no-gpu",
            "--model",
            &active_gguf.display().to_string(),
            "--cache-dir",
            &cache_dir.display().to_string(),
        ])
        .spawn()?;
    let mut stream = timeout(Duration::from_secs(10), listener.accept()).await??;
    let mut saw_status = false;

    let init = exchange_handling_status(
        &mut stream,
        1,
        proto::envelope::Payload::InitializeRequest(proto::InitializeRequest {
            host_protocol_version: PROTOCOL_VERSION,
            host_version: "layerstream-ops-test".into(),
            host_capabilities: vec![mesh_llm_plugin::host_capabilities::PLUGIN_STATUS.into()],
            ..Default::default()
        }),
        &mut saw_status,
    )
    .await?;
    let proto::envelope::Payload::InitializeResponse(init_resp) = init else {
        bail!("unexpected initialize response: {init:?}");
    };
    let manifest = init_resp.manifest.context("missing manifest")?;
    let web_ui = manifest.web_ui.as_ref().context("missing web_ui")?;
    assert_eq!(web_ui.pages[0].id, "streaming");
    assert_eq!(web_ui.contributions.len(), 1);
    assert_eq!(web_ui.contributions[0].slot, "logs_request");
    assert_eq!(manifest.operations.len(), 13);

    // 1. status (wait briefly for background model registration to finish)
    let mut req_id = 2u64;
    let deadline = tokio::time::Instant::now() + Duration::from_secs(5);
    let st = loop {
        let cur = invoke_op(&mut stream, req_id, "status", json!({}), &mut saw_status).await?;
        req_id += 1;
        if cur["state"] == "idle_0mb_vram" {
            break cur;
        }
        if tokio::time::Instant::now() >= deadline {
            bail!("timed out waiting for status state=idle_0mb_vram, last: {cur}");
        }
        tokio::time::sleep(Duration::from_millis(20)).await;
    };
    assert_eq!(st["state"], "idle_0mb_vram");
    assert_eq!(st["models"].as_array().map(Vec::len), Some(1));
    assert_eq!(st["negotiated_capabilities"]["plugin_status"], true);

    // 2. check
    let ck = invoke_op(&mut stream, req_id, "check", json!({}), &mut saw_status).await?;
    req_id += 1;
    assert_eq!(ck["use_gpu"], false);
    assert_eq!(ck["models"].as_array().map(Vec::len), Some(1));

    // 3. unload
    let ul = invoke_op(&mut stream, req_id, "unload", json!({}), &mut saw_status).await?;
    req_id += 1;
    assert_eq!(ul["loaded"], false);

    // 4. inspect (valid local file + blank validation error)
    let insp = invoke_op(
        &mut stream,
        req_id,
        "inspect",
        json!({ "spec": active_gguf.display().to_string() }),
        &mut saw_status,
    )
    .await?;
    req_id += 1;
    assert_eq!(insp["architecture"], "llama");
    assert!(
        insp["summary_line"]
            .as_str()
            .unwrap_or_default()
            .contains("arch=llama")
    );
    invoke_op_expect_error(
        &mut stream,
        req_id,
        "inspect",
        json!({ "spec": " " }),
        "spec must not be empty",
        &mut saw_status,
    )
    .await?;
    req_id += 1;

    // 5. recommend (blank repo validation error)
    invoke_op_expect_error(
        &mut stream,
        req_id,
        "recommend",
        json!({ "repo": " " }),
        "repo must not be empty",
        &mut saw_status,
    )
    .await?;
    req_id += 1;

    // 6. tune (inspect + invalid mode + dry-run benchmark)
    let ti = invoke_op(
        &mut stream,
        req_id,
        "tune",
        json!({ "mode": "inspect" }),
        &mut saw_status,
    )
    .await?;
    req_id += 1;
    assert_eq!(ti["mode"], "inspect");
    invoke_op_expect_error(
        &mut stream,
        req_id,
        "tune",
        json!({ "mode": "invalid" }),
        "mode must be 'inspect' or 'run'",
        &mut saw_status,
    )
    .await?;
    req_id += 1;
    let tr = invoke_op(
        &mut stream,
        req_id,
        "tune",
        json!({ "mode": "run", "no_save": true }),
        &mut saw_status,
    )
    .await?;
    req_id += 1;
    assert_eq!(tr["mode"], "run");
    assert!(tr["saved_path"].is_null());
    assert!(tr["profile"].is_object());

    // 7. cache_list & 8. cache_delete (active guard + stale delete)
    let cl = invoke_op(
        &mut stream,
        req_id,
        "cache_list",
        json!({}),
        &mut saw_status,
    )
    .await?;
    req_id += 1;
    assert_eq!(cl["entry_count"], 2);
    invoke_op_expect_error(
        &mut stream,
        req_id,
        "cache_delete",
        json!({ "relative_path": "active.gguf" }),
        "currently registered in active models",
        &mut saw_status,
    )
    .await?;
    req_id += 1;
    let cd = invoke_op(
        &mut stream,
        req_id,
        "cache_delete",
        json!({ "relative_path": "stale.gguf" }),
        &mut saw_status,
    )
    .await?;
    req_id += 1;
    assert_eq!(cd["deleted"], "stale.gguf");
    assert!(!stale_gguf.exists());

    // 9. pull (scheme & spec validation + offline cache hit)
    invoke_op_expect_error(
        &mut stream,
        req_id,
        "pull",
        json!({ "spec": "/local/model.gguf" }),
        "must be a Hugging Face URI",
        &mut saw_status,
    )
    .await?;
    req_id += 1;
    invoke_op_expect_error(
        &mut stream,
        req_id,
        "pull",
        json!({ "spec": "hf://invalid-no-slash" }),
        "invalid",
        &mut saw_status,
    )
    .await?;
    req_id += 1;
    let cached_hf_gguf =
        layerstream_core::hf::HfSpec::parse("hf://demo/repo:model.gguf")?.cache_path(&cache_dir);
    if let Some(parent) = cached_hf_gguf.parent() {
        std::fs::create_dir_all(parent)?;
    }
    std::fs::write(&cached_hf_gguf, vec![0u8; 1024])?;
    let pulled = invoke_op(
        &mut stream,
        req_id,
        "pull",
        json!({ "spec": "hf://demo/repo:model.gguf" }),
        &mut saw_status,
    )
    .await?;
    req_id += 1;
    assert_eq!(pulled["spec"], "hf://demo/repo:model.gguf");
    assert_eq!(pulled["shard_count"], 1);
    assert_eq!(pulled["total_bytes"], 1024);

    // 10. smoke_test (validation guards + loopback dispatch)
    invoke_op_expect_error(
        &mut stream,
        req_id,
        "smoke_test",
        json!({ "prompt": "   " }),
        "prompt must not be empty",
        &mut saw_status,
    )
    .await?;
    req_id += 1;
    invoke_op_expect_error(
        &mut stream,
        req_id,
        "smoke_test",
        json!({ "prompt": "a".repeat(4097) }),
        "exceeds maximum length",
        &mut saw_status,
    )
    .await?;
    req_id += 1;
    invoke_op_expect_error(
        &mut stream,
        req_id,
        "smoke_test",
        json!({ "prompt": "hi", "temperature": 3.5 }),
        "temperature must be between 0.0 and 2.0",
        &mut saw_status,
    )
    .await?;
    req_id += 1;
    invoke_op_expect_error(
        &mut stream,
        req_id,
        "smoke_test",
        json!({ "prompt": "hi", "model": "nonexistent" }),
        "is not registered",
        &mut saw_status,
    )
    .await?;
    req_id += 1;
    // Dispatching smoke_test against the synthetic minimal GGUF exercises the full
    // default-model resolution and loopback HTTP path, returning an HTTP error cleanly.
    invoke_op_expect_error(
        &mut stream,
        req_id,
        "smoke_test",
        json!({ "prompt": "hi", "max_tokens": 2 }),
        "HTTP ",
        &mut saw_status,
    )
    .await?;
    req_id += 1;

    // 11. search_hf (blank query validation)
    invoke_op_expect_error(
        &mut stream,
        req_id,
        "search_hf",
        json!({ "query": "   " }),
        "query must not be empty",
        &mut saw_status,
    )
    .await?;
    req_id += 1;

    // 12. register_cached (containment guard + new GGUF activation + idempotent re-register)
    invoke_op_expect_error(
        &mut stream,
        req_id,
        "register_cached",
        json!({ "relative_path": "../escape.gguf" }),
        "traversal",
        &mut saw_status,
    )
    .await?;
    req_id += 1;
    let extra_gguf = cache_dir.join("extra.gguf");
    write_minimal_gguf(&extra_gguf)?;
    let reg = invoke_op(
        &mut stream,
        req_id,
        "register_cached",
        json!({ "relative_path": "extra.gguf", "model_id": "extra-runtime" }),
        &mut saw_status,
    )
    .await?;
    req_id += 1;
    assert_eq!(reg["already_registered"], false);
    assert_eq!(reg["model"]["id"], "extra-runtime");
    let reg_again = invoke_op(
        &mut stream,
        req_id,
        "register_cached",
        json!({ "relative_path": "extra.gguf" }),
        &mut saw_status,
    )
    .await?;
    req_id += 1;
    assert_eq!(reg_again["already_registered"], true);
    assert_eq!(reg_again["model"]["id"], "extra-runtime");

    // 13. metrics (live Prometheus exposition snapshot)
    let met = invoke_op(&mut stream, req_id, "metrics", json!({}), &mut saw_status).await?;
    req_id += 1;
    assert!(
        met["metrics_url"]
            .as_str()
            .unwrap_or_default()
            .ends_with("/metrics")
    );
    assert!(
        met["text"]
            .as_str()
            .unwrap_or_default()
            .contains("layerstream_requests_total")
    );

    // Clean shutdown
    let shutdown = exchange_handling_status(
        &mut stream,
        req_id,
        proto::envelope::Payload::ShutdownRequest(proto::ShutdownRequest {
            reason: "ipc ops test complete".into(),
        }),
        &mut saw_status,
    )
    .await?;
    assert!(matches!(
        shutdown,
        proto::envelope::Payload::ShutdownResponse(_)
    ));
    drop(stream);

    let exit = timeout(Duration::from_secs(10), child.wait()).await??;
    assert!(exit.success(), "plugin exited with {exit}");
    assert!(
        saw_status,
        "expected at least one PublishPluginStatusRequest"
    );
    Ok(())
}

#[tokio::test]
async fn saved_settings_json_applies_to_backend_and_rejects_invalid_values() -> Result<()> {
    let dir = tempfile::tempdir()?;
    let models_dir = dir.path().join("models");
    let custom_cache = dir.path().join("custom-cache");
    std::fs::create_dir_all(&models_dir)?;
    std::fs::create_dir_all(&custom_cache)?;
    write_minimal_gguf(&models_dir.join("demo.gguf"))?;

    // 1. Valid saved Mesh settings take effect on plugin initialize/restart.
    let listener = HostListener::bind(dir.path())?;
    let mut child = plugin_command(&listener)
        .args([
            "--no-gpu",
            "--models-dir",
            &models_dir.display().to_string(),
        ])
        .spawn()?;
    let mut stream = timeout(Duration::from_secs(10), listener.accept()).await??;
    let mut saw_status = false;

    let init = exchange_handling_status(
        &mut stream,
        1,
        proto::envelope::Payload::InitializeRequest(proto::InitializeRequest {
            host_protocol_version: PROTOCOL_VERSION,
            host_version: "layerstream-settings-test".into(),
            settings_json: json!({
                "idle_timeout_secs": 0,
                "vram_budget_mb": "4096",
                "kv_cache_type": "q4_0",
                "profile": "edge",
                "low_vram": true,
                "allow_slow": true,
                "cache_dir": custom_cache.display().to_string(),
            })
            .to_string(),
            ..Default::default()
        }),
        &mut saw_status,
    )
    .await?;
    assert!(matches!(
        init,
        proto::envelope::Payload::InitializeResponse(_)
    ));

    let st = invoke_op(&mut stream, 2, "status", json!({}), &mut saw_status).await?;
    assert_eq!(st["idle_timeout_secs"], 0);
    assert_eq!(st["vram_budget_auto"], false);
    assert_eq!(st["vram_budget_mb"], 4096);
    assert_eq!(st["kv_cache_type"], "q4_0");
    assert_eq!(st["cache_dir"], custom_cache.display().to_string());
    assert_eq!(st["hardware_profile"]["memory_tier"], "edge");

    let _ = exchange_handling_status(
        &mut stream,
        3,
        proto::envelope::Payload::ShutdownRequest(proto::ShutdownRequest {
            reason: "settings test done".into(),
        }),
        &mut saw_status,
    )
    .await?;
    drop(stream);
    let exit = timeout(Duration::from_secs(10), child.wait()).await??;
    assert!(exit.success());

    // 2. Invalid saved setting fails closed with startup_disabled.
    let bad_dir = tempfile::tempdir()?;
    let bad_listener = HostListener::bind(bad_dir.path())?;
    let mut bad_child = plugin_command(&bad_listener)
        .args([
            "--no-gpu",
            "--models-dir",
            &models_dir.display().to_string(),
        ])
        .spawn()?;
    let mut bad_stream = timeout(Duration::from_secs(10), bad_listener.accept()).await??;
    let bad_resp = exchange(
        &mut bad_stream,
        1,
        proto::envelope::Payload::InitializeRequest(proto::InitializeRequest {
            host_protocol_version: PROTOCOL_VERSION,
            host_version: "layerstream-settings-test".into(),
            settings_json: json!({ "kv_cache_type": "bogus" }).to_string(),
            ..Default::default()
        }),
    )
    .await?;
    let proto::envelope::Payload::ErrorResponse(err) = bad_resp else {
        bail!("expected ErrorResponse for invalid settings_json, got: {bad_resp:?}");
    };
    assert_eq!(
        err.code,
        mesh_llm_plugin::PluginError::startup_disabled("").code
    );
    drop(bad_stream);
    let _ = timeout(Duration::from_secs(5), bad_child.wait()).await;
    Ok(())
}

#[tokio::test]
async fn attach_mode_supports_cli_url_and_settings_url_without_local_server() -> Result<()> {
    // 1. CLI --url attach mode
    let dir = tempfile::tempdir()?;
    let listener = HostListener::bind(dir.path())?;
    let mut child = plugin_command(&listener)
        .args(["--url", "http://127.0.0.1:18080"])
        .spawn()?;
    let mut stream = timeout(Duration::from_secs(10), listener.accept()).await??;
    let init = exchange(
        &mut stream,
        1,
        proto::envelope::Payload::InitializeRequest(proto::InitializeRequest {
            host_protocol_version: PROTOCOL_VERSION,
            host_version: "layerstream-attach-test".into(),
            ..Default::default()
        }),
    )
    .await?;
    let proto::envelope::Payload::InitializeResponse(init_resp) = init else {
        bail!("expected InitializeResponse, got {init:?}");
    };
    let manifest = init_resp.manifest.context("missing manifest")?;
    assert_eq!(manifest.endpoints.len(), 1);
    assert!(!manifest.endpoints[0].managed_by_plugin);
    assert_eq!(
        manifest.endpoints[0].address.as_deref(),
        Some("http://127.0.0.1:18080/v1")
    );

    let health = exchange(
        &mut stream,
        2,
        proto::envelope::Payload::HealthRequest(proto::HealthRequest {}),
    )
    .await?;
    let proto::envelope::Payload::HealthResponse(hr) = health else {
        bail!("expected HealthResponse, got {health:?}");
    };
    assert!(hr.detail.contains("external_url=http://127.0.0.1:18080/v1"));
    assert!(hr.detail.contains("state=attached"));

    let _ = exchange(
        &mut stream,
        3,
        proto::envelope::Payload::ShutdownRequest(proto::ShutdownRequest {
            reason: "attach cli test done".into(),
        }),
    )
    .await?;
    drop(stream);
    let exit = timeout(Duration::from_secs(10), child.wait()).await??;
    assert!(exit.success());

    // 2. [plugin.settings].url attach mode (no CLI --model or --url)
    let dir2 = tempfile::tempdir()?;
    let listener2 = HostListener::bind(dir2.path())?;
    let mut child2 = plugin_command(&listener2).spawn()?;
    let mut stream2 = timeout(Duration::from_secs(10), listener2.accept()).await??;
    let init2 = exchange(
        &mut stream2,
        1,
        proto::envelope::Payload::InitializeRequest(proto::InitializeRequest {
            host_protocol_version: PROTOCOL_VERSION,
            host_version: "layerstream-attach-settings-test".into(),
            settings_json: json!({ "url": "http://127.0.0.1:18081/v1/" }).to_string(),
            ..Default::default()
        }),
    )
    .await?;
    let proto::envelope::Payload::InitializeResponse(init_resp2) = init2 else {
        bail!("expected InitializeResponse for settings.url, got {init2:?}");
    };
    let manifest2 = init_resp2.manifest.context("missing manifest2")?;
    assert_eq!(manifest2.endpoints.len(), 1);
    assert!(!manifest2.endpoints[0].managed_by_plugin);
    assert_eq!(
        manifest2.endpoints[0].address.as_deref(),
        Some("http://127.0.0.1:18081/v1")
    );

    let _ = exchange(
        &mut stream2,
        2,
        proto::envelope::Payload::ShutdownRequest(proto::ShutdownRequest {
            reason: "attach settings test done".into(),
        }),
    )
    .await?;
    drop(stream2);
    let exit2 = timeout(Duration::from_secs(10), child2.wait()).await??;
    assert!(exit2.success());
    Ok(())
}
