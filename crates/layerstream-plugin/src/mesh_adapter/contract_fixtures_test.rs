//! Manifest, operation-schema, and Web UI contract tests for `layerstream-plugin`.

use std::fs;
use std::path::PathBuf;
use std::time::Duration;

use layerstream_core::tuning::{TUNING_SCHEMA_VERSION, TuneCandidateResult, TunedProfile};
use layerstream_core::{KvCacheType, hf};
use layerstream_server::{AppState, InferenceTelemetry, ModelRegistry, ServerConfig};
use mesh_llm_plugin::Plugin;
use serde_json::{Value, json};

use super::args::{
    CacheDeleteResponse, CacheEntry, CacheListResponse, CheckModelVerdict, CheckResponse,
    HardwareProfileSummary, MetricsResponse, ModelStatusEntry, NegotiatedCaps, PullResponse,
    RecommendResponse, RegisterCachedResponse, SearchHfResponse, SmokeTestResponse, StatusResponse,
    TuneResponse, UnloadResponse,
};
use super::manifest::build_manifest;
use super::{
    BackendHandle, ManagedStartupConfig, StatusPublisherHandle, VERSION, build_plugin,
    package_manifest_json,
};

fn sample_server_config() -> ServerConfig {
    ServerConfig {
        registry: ModelRegistry::default(),
        n_ctx: 4096,
        n_batch: 512,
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
        io_threads: Some(4),
        expert_cache_bytes: None,
        idle_timeout: Duration::from_secs(60),
        enable_ngram_speculation: true,
        max_draft_tokens: 8,
        max_queued_requests: 4,
    }
}

#[test]
fn manifest_registers_inference_provider_web_ui_config_schema_and_all_ops() {
    let plugin = build_plugin(
        "http://127.0.0.1:1/v1".to_string(),
        BackendHandle::in_process(AppState::new(sample_server_config())),
        true,
        std::sync::Arc::new(tokio::sync::Mutex::new(None)),
        std::sync::Arc::new(tokio::sync::Mutex::new(None)),
        std::sync::Arc::new(tokio::sync::Mutex::new(None)),
        std::sync::Arc::new(tokio::sync::Mutex::new(None)),
        StatusPublisherHandle::default(),
        None,
        ManagedStartupConfig::default(),
    );
    let manifest = plugin.manifest().expect("manifest");
    assert_eq!(manifest.endpoints.len(), 1);
    assert!(manifest.endpoints[0].managed_by_plugin);
    assert_eq!(
        manifest.endpoints[0].protocol.as_deref(),
        Some("openai_compatible")
    );

    let web_ui = manifest.web_ui.as_ref().expect("web_ui manifest");
    assert_eq!(web_ui.bundles.len(), 1);
    assert_eq!(web_ui.bundles[0].id, "main");
    assert_eq!(web_ui.bundles[0].root_path, "bundle");
    assert_eq!(web_ui.pages.len(), 1);
    assert_eq!(web_ui.pages[0].id, "streaming");
    assert_eq!(web_ui.pages[0].entry_script, "register-mesh-plugin-ui.js");
    assert_eq!(web_ui.config_sections.len(), 1);
    assert_eq!(web_ui.config_sections[0].id, "settings");
    assert_eq!(
        web_ui.config_sections[0].parent_tab.as_deref(),
        Some("integrations")
    );
    assert_eq!(web_ui.contributions.len(), 1);
    assert_eq!(web_ui.contributions[0].id, "logs-streaming");
    assert_eq!(web_ui.contributions[0].slot, "logs_request");

    let schema = manifest
        .config_schema
        .as_ref()
        .expect("config_schema manifest");
    let setting_keys: Vec<&str> = schema.settings.iter().map(|s| s.key.as_str()).collect();
    for expected in [
        "vram_budget_mb",
        "idle_timeout_secs",
        "kv_cache_type",
        "profile",
        "low_vram",
        "allow_slow",
        "draft_model",
        "cache_dir",
        "url",
    ] {
        assert!(
            setting_keys.contains(&expected),
            "missing config setting {expected}"
        );
    }

    let op_names: Vec<&str> = manifest
        .operations
        .iter()
        .map(|o| o.name.as_str())
        .collect();
    for expected in [
        "status",
        "check",
        "unload",
        "inspect",
        "recommend",
        "tune",
        "cache_list",
        "cache_delete",
        "pull",
        "smoke_test",
        "search_hf",
        "register_cached",
        "metrics",
    ] {
        assert!(op_names.contains(&expected), "missing operation {expected}");
    }
}

#[test]
fn package_manifest_json_contains_web_ui_and_config_schema() {
    let raw = package_manifest_json().expect("serialize package manifest");
    let parsed: Value = serde_json::from_str(&raw).expect("valid package manifest json");
    assert!(parsed.is_object(), "expected JSON object, got {parsed}");
    let web_ui = parsed
        .get("web_ui")
        .expect("web_ui field in package manifest");
    assert_eq!(web_ui["bundles"][0]["id"], "main");
    assert_eq!(web_ui["bundles"][0]["root_path"], "bundle");
    assert_eq!(web_ui["pages"][0]["id"], "streaming");
    assert_eq!(web_ui["config_sections"][0]["id"], "settings");
    let schema = parsed
        .get("config_schema")
        .expect("config_schema field in package manifest");
    assert_eq!(
        schema["settings"].as_array().expect("settings array").len(),
        9
    );
}

#[test]
fn web_ui_contract_fixture_matches_rust_dto_shapes() {
    let hw = HardwareProfileSummary {
        label: "edge-unified-cuda-nvme".to_string(),
        memory_tier: "edge".to_string(),
        topology: "unified".to_string(),
        storage: "nvme".to_string(),
        backend: "cuda".to_string(),
        recommended_n_batch: 256,
        recommended_io_threads: 4,
        recommended_cpu_embeddings: true,
        recommended_stream_head: true,
    };
    let tuned = TunedProfile {
        schema_version: TUNING_SCHEMA_VERSION,
        fingerprint: "edge-unified-cuda-nvme-01234567".to_string(),
        hardware_label: hw.label.clone(),
        best_n_batch: 256,
        best_io_threads: 4,
        best_prefer_direct_io: true,
        measured_mib_per_s: 3200.0,
        candidates: vec![TuneCandidateResult {
            prefer_direct_io: true,
            io_threads: 4,
            direct_io_active: true,
            measured_mib_per_s: 3200.0,
            elapsed_ms: 10,
            cache_influenced: false,
        }],
    };
    let status = StatusResponse {
        plugin_name: "layerstream".to_string(),
        version: VERSION.to_string(),
        endpoint_url: "http://127.0.0.1:41234/v1".to_string(),
        state: "idle_0mb_vram".to_string(),
        loaded: false,
        worker_isolated: true,
        worker_pid: None,
        loading_status: None,
        loading_error: None,
        idle_timeout_secs: 60,
        vram_budget_auto: true,
        vram_budget_mb: 0,
        kv_cache_type: "q8_0".to_string(),
        prefer_direct_io: true,
        io_threads: Some(4),
        cache_dir: "/home/user/.cache/layerstream/models".to_string(),
        hardware_profile: hw.clone(),
        tuned_profile_loaded: true,
        tuned_profile: Some(tuned.clone()),
        models: vec![ModelStatusEntry {
            id: "qwen2.5-14b-q4_k_m".to_string(),
            path: "/home/user/.cache/layerstream/models/qwen2.5-14b-q4_k_m.gguf".to_string(),
            architecture: "qwen2".to_string(),
            n_layers: 48,
            context_length: Some(32768),
            file_bytes: 8_988_115_328,
            file_gib: 8.37,
            has_draft: true,
            has_mtp: false,
        }],
        telemetry: InferenceTelemetry {
            requests_total: 12,
            last_model_id: Some("qwen2.5-14b-q4_k_m".to_string()),
            last_prompt_tokens: 128,
            last_completion_tokens: 64,
            last_elapsed_secs: 5.0,
            last_decode_tok_s: 12.8,
            last_io_mib_s: 3150.0,
            last_resident_layers: 18,
            last_total_layers: 48,
            last_finish_reason: Some("stop".to_string()),
            last_updated_unix_secs: Some(1_760_000_000),
        },
        negotiated_capabilities: NegotiatedCaps {
            model_assets: true,
            plugin_status: true,
        },
    };
    let check = CheckResponse {
        use_gpu: true,
        gpu_free_mib: Some(6_144),
        gpu_total_mib: Some(8_192),
        cache_dir: "/home/user/.cache/layerstream/models".to_string(),
        cache_storage_mib_s: Some(3_200.0),
        hardware_profile: hw.clone(),
        hardware_fingerprint: tuned.fingerprint.clone(),
        tuned_profile_loaded: true,
        models: vec![CheckModelVerdict {
            id: "qwen2.5-14b-q4_k_m".to_string(),
            path: "/home/user/.cache/layerstream/models/qwen2.5-14b-q4_k_m.gguf".to_string(),
            size_gib: 8.37,
            fits_in_vram: false,
            storage_mib_s: 3_200.0,
            direct_io: true,
            est_base_tps: 0.62,
            verdict: "ok".to_string(),
            warning: None,
        }],
    };
    let unload = UnloadResponse {
        unloaded: true,
        loaded: false,
        worker_isolated: true,
    };
    let inspect_meta = hf::RemoteGgufMetadata {
        gguf_version: 3,
        tensor_count: 579,
        kv_count: 28,
        architecture: "qwen2".to_string(),
        name: Some("Qwen2.5-14B-Instruct".to_string()),
        block_count: Some(48),
        context_length: Some(32768),
        embedding_length: Some(5120),
        expert_count: Some(64),
        expert_used_count: Some(8),
        mtp_layers: 1,
        has_mtp: true,
        is_moe: true,
        is_hybrid_ssm: false,
        file_type: Some(15),
        quantization_version: Some(2),
    };
    let mut inspect = serde_json::to_value(&inspect_meta).expect("serialize inspect metadata");
    inspect
        .as_object_mut()
        .expect("inspect json object")
        .insert(
            "summary_line".to_string(),
            json!(inspect_meta.summary_line()),
        );
    let recommend = RecommendResponse {
        repo_id: "Qwen/Qwen2.5-14B-Instruct-GGUF".to_string(),
        revision: "main".to_string(),
        free_vram_gib: 6.0,
        vram_fallback: false,
        storage_mib_s: 3_200.0,
        draft_enabled: true,
        header_peek: Some("arch=qwen2 layers=48 ctx=32768 size=8.37 GiB".to_string()),
        candidates: vec![hf::QuantRecommendation {
            candidate: hf::HfGgufCandidate {
                quant: "Q4_K_M".to_string(),
                primary_file: "qwen2.5-14b-instruct-q4_k_m.gguf".to_string(),
                shard_count: 1,
                total_bytes: 8_988_115_328,
            },
            hf_uri: "hf://Qwen/Qwen2.5-14B-Instruct-GGUF:qwen2.5-14b-instruct-q4_k_m.gguf"
                .to_string(),
            verdict: "Hybrid Stream".to_string(),
            pinned_pct: 38,
            est_load_s: 2.8,
            est_tps_low: 1.4,
            est_tps_high: 3.1,
            recommended: true,
            score: 85,
        }],
    };
    let tune = TuneResponse {
        mode: "inspect".to_string(),
        hardware_profile: hw,
        hardware_fingerprint: tuned.fingerprint.clone(),
        tuning_dir: "/home/user/.config/layerstream/tuning".to_string(),
        saved_path: None,
        profile: Some(tuned),
    };
    let cache_list = CacheListResponse {
        cache_dir: "/home/user/.cache/layerstream/models".to_string(),
        total_bytes: 8_988_115_328,
        total_gib: 8.37,
        entry_count: 1,
        entries: vec![CacheEntry {
            relative_path: "Qwen--Qwen2.5-14B-Instruct-GGUF@main/qwen2.5-14b-instruct-q4_k_m.gguf"
                .to_string(),
            filename: "qwen2.5-14b-instruct-q4_k_m.gguf".to_string(),
            size_bytes: 8_988_115_328,
            size_gib: 8.37,
            modified_unix_secs: Some(1_760_000_000),
            active: true,
        }],
    };
    let cache_delete = CacheDeleteResponse {
        deleted: "old--model@main/stale.gguf".to_string(),
        freed_bytes: 4_294_967_296,
        freed_gib: 4.0,
    };
    let pull = PullResponse {
        spec: "hf://Qwen/Qwen2.5-14B-Instruct-GGUF:qwen2.5-14b-instruct-q4_k_m.gguf".to_string(),
        local_path: "/home/user/.cache/layerstream/models/Qwen--Qwen2.5-14B-Instruct-GGUF@main/qwen2.5-14b-instruct-q4_k_m.gguf".to_string(),
        shard_count: 1,
        total_bytes: 8_988_115_328,
        total_gib: 8.37,
    };
    let smoke_test = SmokeTestResponse {
        model: "qwen2.5-14b-q4_k_m".to_string(),
        reply: "Hello! LayerStream is streaming cleanly.".to_string(),
        prompt_tokens: 18,
        completion_tokens: 9,
        finish_reason: Some("stop".to_string()),
        elapsed_secs: 0.72,
        decode_tok_s: 12.5,
        io_mib_s: 3150.0,
        resident_layers: 18,
        total_layers: 48,
    };
    let search_hf = SearchHfResponse {
        query: "Qwen2.5".to_string(),
        items: vec![hf::HfSearchItem {
            id: "Qwen/Qwen2.5-14B-Instruct-GGUF".to_string(),
            downloads: 125_000,
            likes: 850,
            pipeline_tag: Some("text-generation".to_string()),
            gated: false,
            url: "https://huggingface.co/Qwen/Qwen2.5-14B-Instruct-GGUF".to_string(),
        }],
    };
    let register_cached = RegisterCachedResponse {
        model: status.models[0].clone(),
        already_registered: false,
    };
    let metrics = MetricsResponse {
        endpoint_url: "http://127.0.0.1:41234/v1".to_string(),
        metrics_url: "http://127.0.0.1:41234/metrics".to_string(),
        text: "layerstream_requests_total 12\n".to_string(),
        requests_total: 12,
        loaded: false,
        worker_isolated: true,
        worker_pid: None,
    };

    let bundle = json!({
        "manifest_ops": build_manifest("layerstream", None)
            .operations
            .into_iter()
            .map(|o| o.name)
            .collect::<Vec<_>>(),
        "status": status,
        "check": check,
        "unload": unload,
        "inspect": inspect,
        "recommend": recommend,
        "tune": tune,
        "cache_list": cache_list,
        "cache_delete": cache_delete,
        "pull": pull,
        "smoke_test": smoke_test,
        "search_hf": search_hf,
        "register_cached": register_cached,
        "metrics": metrics,
    });

    fn assert_json_shape_eq(path: &str, expected: &Value, actual: &Value) {
        match (expected, actual) {
            (Value::Object(exp_map), Value::Object(act_map)) => {
                let exp_keys: std::collections::BTreeSet<&str> =
                    exp_map.keys().map(String::as_str).collect();
                let act_keys: std::collections::BTreeSet<&str> =
                    act_map.keys().map(String::as_str).collect();
                assert_eq!(act_keys, exp_keys, "fixture keys drifted at '{path}'");
                for (k, exp_v) in exp_map {
                    let act_v = &act_map[k];
                    assert_json_shape_eq(&format!("{path}.{k}"), exp_v, act_v);
                }
            }
            (Value::Array(exp_arr), Value::Array(act_arr)) => {
                assert!(
                    !exp_arr.is_empty() && !act_arr.is_empty(),
                    "expected non-empty array at '{path}'"
                );
                assert_json_shape_eq(&format!("{path}[0]"), &exp_arr[0], &act_arr[0]);
            }
            (Value::Null, Value::Null)
            | (Value::Bool(_), Value::Bool(_))
            | (Value::Number(_), Value::Number(_))
            | (Value::String(_), Value::String(_)) => {}
            (exp_other, act_other) => {
                panic!(
                    "fixture JSON type drifted at '{path}': expected {exp_other:?}, got {act_other:?}"
                );
            }
        }
    }

    let fixture_path = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("../../web-ui/tests/fixtures/rust-contracts.json");
    let existing_raw =
        fs::read_to_string(&fixture_path).expect("read web-ui/tests/fixtures/rust-contracts.json");
    let existing: Value =
        serde_json::from_str(&existing_raw).expect("valid rust-contracts.json fixture");
    assert_eq!(
        existing["manifest_ops"], bundle["manifest_ops"],
        "web-ui/tests/fixtures/rust-contracts.json manifest_ops drifted from Rust manifest"
    );
    for key in [
        "status",
        "check",
        "unload",
        "inspect",
        "recommend",
        "tune",
        "cache_list",
        "cache_delete",
        "pull",
        "smoke_test",
        "search_hf",
        "register_cached",
        "metrics",
    ] {
        assert_json_shape_eq(key, &bundle[key], &existing[key]);
    }
}

fn write_test_gguf(path: &std::path::Path) {
    fn push_str(buf: &mut Vec<u8>, s: &str) {
        buf.extend_from_slice(&(s.len() as u64).to_le_bytes());
        buf.extend_from_slice(s.as_bytes());
    }
    let mut bytes = Vec::new();
    bytes.extend_from_slice(b"GGUF");
    bytes.extend_from_slice(&3u32.to_le_bytes());
    bytes.extend_from_slice(&0u64.to_le_bytes());
    bytes.extend_from_slice(&2u64.to_le_bytes());
    push_str(&mut bytes, "general.architecture");
    bytes.extend_from_slice(&8u32.to_le_bytes());
    push_str(&mut bytes, "llama");
    push_str(&mut bytes, "llama.block_count");
    bytes.extend_from_slice(&4u32.to_le_bytes());
    bytes.extend_from_slice(&4u32.to_le_bytes());
    while bytes.len() % 32 != 0 {
        bytes.push(0);
    }
    fs::write(path, bytes).expect("write minimal test gguf");
}

#[tokio::test]
async fn status_builder_dependencies_and_publisher_handle_lifecycle() {
    use super::ops::{active_model_dependency_paths, build_status_response};
    use layerstream_core::{ModelMeta, ProfileOverride};
    use layerstream_server::ModelEntry;

    let tmp = tempfile::tempdir().expect("tempdir");
    let cache_dir = tmp.path().join("cache");
    fs::create_dir_all(&cache_dir).expect("mkdir cache");
    let active_gguf = cache_dir.join("active-00001-of-00002.gguf");
    let shard2_gguf = cache_dir.join("active-00002-of-00002.gguf");
    let draft_gguf = cache_dir.join("draft.gguf");
    write_test_gguf(&active_gguf);
    write_test_gguf(&shard2_gguf);
    write_test_gguf(&draft_gguf);

    let mut cfg = sample_server_config();
    cfg.registry.register_entry(ModelEntry {
        id: "sharded-demo".to_string(),
        path: active_gguf.clone(),
        draft_path: Some(draft_gguf.clone()),
        meta: ModelMeta {
            architecture: "llama".to_string(),
            name: Some("sharded-demo".to_string()),
            n_layers: 4,
            context_length: Some(4096),
            total_file_bytes: 128,
            has_mtp: false,
        },
    });
    let deps = active_model_dependency_paths(&cfg.registry);
    assert!(deps.contains(&active_gguf), "{deps:?}");
    assert!(
        deps.contains(&shard2_gguf),
        "secondary shard must be protected: {deps:?}"
    );
    assert!(
        deps.contains(&draft_gguf),
        "draft file must be protected: {deps:?}"
    );

    let state = BackendHandle::in_process(AppState::new(cfg));
    let caps = NegotiatedCaps {
        model_assets: true,
        plugin_status: true,
    };

    let idle_resp = build_status_response(
        "layerstream",
        "http://127.0.0.1:41234/v1",
        &state,
        &cache_dir,
        ProfileOverride::Auto,
        &caps,
    );
    assert_eq!(idle_resp.state, "idle_0mb_vram");
    assert_eq!(idle_resp.models.len(), 1);
    assert!(idle_resp.negotiated_capabilities.model_assets);

    state.set_loading_status(Some("pulling".to_string()));
    let dl_resp = build_status_response(
        "layerstream",
        "http://127.0.0.1:41234/v1",
        &state,
        &cache_dir,
        ProfileOverride::Auto,
        &caps,
    );
    assert_eq!(dl_resp.state, "downloading");

    state.set_loading_failed("boom".to_string());
    let err_resp = build_status_response(
        "layerstream",
        "http://127.0.0.1:41234/v1",
        &state,
        &cache_dir,
        ProfileOverride::Auto,
        &caps,
    );
    assert_eq!(err_resp.state, "error");
    assert_eq!(err_resp.loading_error.as_deref(), Some("boom"));

    let pub_handle = StatusPublisherHandle::default();
    pub_handle.shutdown().await;
    let (stop_tx, mut stop_rx) = tokio::sync::watch::channel(false);
    let jh = tokio::spawn(async move {
        let _ = stop_rx.changed().await;
    });
    pub_handle.install(stop_tx, jh).await;
    pub_handle.shutdown().await;
}

#[test]
fn normalize_attach_url_and_extract_settings_validate_and_normalize() {
    use super::{extract_settings_attach_url, normalize_attach_url};

    assert_eq!(
        normalize_attach_url("http://127.0.0.1:8080").expect("append v1"),
        "http://127.0.0.1:8080/v1"
    );
    assert_eq!(
        normalize_attach_url("https://gpu-box.lan:8443/v1/").expect("strip trailing slash"),
        "https://gpu-box.lan:8443/v1"
    );
    assert!(normalize_attach_url("").is_err());
    assert!(normalize_attach_url("tcp://127.0.0.1:8080").is_err());
    assert!(normalize_attach_url("http://user:pass@127.0.0.1:8080/v1").is_err());
    assert!(normalize_attach_url("http://127.0.0.1:8080/v1?foo=bar").is_err());
    assert!(normalize_attach_url("http://127.0.0.1:8080/v1#frag").is_err());
    assert!(normalize_attach_url("http://:8080/v1").is_err());

    assert_eq!(extract_settings_attach_url("{}").expect("empty"), None);
    assert_eq!(
        extract_settings_attach_url(r#"{"url":"   "}"#).expect("blank"),
        None
    );
    assert_eq!(
        extract_settings_attach_url(r#"{"url":"http://127.0.0.1:8080"}"#)
            .expect("valid")
            .as_deref(),
        Some("http://127.0.0.1:8080/v1")
    );
    assert!(extract_settings_attach_url(r#"{"url":"ftp://bad"}"#).is_err());
}

#[test]
fn apply_settings_json_recomputes_profile_preserves_cli_overrides_and_executes_auto_draft() {
    use super::{InitialSettingsFlags, apply_settings_json};
    use crate::config::DeferredPullPlan;
    use layerstream_core::ProfileOverride;
    use parking_lot::RwLock as StdRwLock;

    let tmp = tempfile::tempdir().expect("tempdir");
    let local_model = tmp.path().join("target.gguf");
    write_test_gguf(&local_model);

    let state = BackendHandle::in_process(AppState::new(sample_server_config()));
    let cache_dir = StdRwLock::new(tmp.path().to_path_buf());
    let profile_override = StdRwLock::new(ProfileOverride::Auto);
    let settings_flags = StdRwLock::new(InitialSettingsFlags::default());
    let mut managed = Some(ManagedStartupConfig {
        cache_root: tmp.path().to_path_buf(),
        ..ManagedStartupConfig::default()
    });
    let mut deferred = Some(DeferredPullPlan {
        models: vec![local_model.display().to_string()],
        models_dir: None,
        draft_model: None,
        cache_root: tmp.path().to_path_buf(),
        use_gpu: false,
        allow_slow: false,
    });

    // Edge profile + schema default low_vram=false must compute Edge n_batch=256 and preserve
    // edge stream_head defaults; blank vram_budget_mb must not error.
    apply_settings_json(
        r#"{"vram_budget_mb":"   ","profile":"edge","low_vram":false,"allow_slow":true,"draft_model":"auto"}"#,
        &state,
        &cache_dir,
        &profile_override,
        &settings_flags,
        &mut managed,
        &mut deferred,
    )
    .expect("apply settings");

    assert_eq!(*profile_override.read(), ProfileOverride::Edge);
    let cfg = state.config_snapshot();
    assert_eq!(cfg.n_batch, 256);
    assert!(
        cfg.stream_head,
        "edge stream_head default must not be clobbered by schema default low_vram=false"
    );
    assert!(cfg.allow_slow);
    assert!(cfg.vram_budget_auto);
    assert_eq!(
        managed
            .as_ref()
            .expect("managed")
            .default_draft_model
            .as_deref(),
        Some("auto")
    );
    let def = deferred.as_ref().expect("deferred");
    assert!(def.allow_slow, "allow_slow must propagate to deferred plan");
    assert_eq!(
        def.draft_model.as_deref(),
        Some("auto"),
        "draft_model must propagate to deferred plan"
    );

    // Executing the deferred plan with draft_model="auto" must resolve automatic draft policy
    // rather than failing on literal path "auto" and must register the CLI model cleanly.
    let reg = def
        .execute()
        .expect("deferred plan with draft_model=auto must register CLI model");
    assert_eq!(reg.len(), 1);
    let registered = reg.get("target").expect("registered target model");
    assert!(
        registered.draft_path.is_none(),
        "tiny test GGUF falls back cleanly to n-gram speculation under draft_model=auto"
    );

    // Schema defaults (allow_slow=false, draft_model="") must not overwrite CLI/deferred values.
    apply_settings_json(
        r#"{"allow_slow":false,"draft_model":""}"#,
        &state,
        &cache_dir,
        &profile_override,
        &settings_flags,
        &mut managed,
        &mut deferred,
    )
    .expect("apply schema defaults");
    let def = deferred.as_ref().expect("deferred");
    assert!(
        def.allow_slow,
        "schema default allow_slow=false must not clear CLI/deferred allow_slow"
    );
    assert_eq!(
        def.draft_model.as_deref(),
        Some("auto"),
        "blank draft_model must not clear CLI/deferred draft_model"
    );

    // Explicit low_vram=true enables both cpu_embeddings and stream_head on any profile, and
    // persists across a subsequent profile-only update where low_vram is omitted.
    apply_settings_json(
        r#"{"profile":"performance","low_vram":true}"#,
        &state,
        &cache_dir,
        &profile_override,
        &settings_flags,
        &mut managed,
        &mut deferred,
    )
    .expect("apply low_vram=true");
    let cfg = state.config_snapshot();
    assert!(cfg.cpu_embeddings && cfg.stream_head);
    assert!(
        cfg.n_batch >= 512,
        "performance profile must raise n_batch above edge's 256, got {}",
        cfg.n_batch
    );

    apply_settings_json(
        r#"{"profile":"performance"}"#,
        &state,
        &cache_dir,
        &profile_override,
        &settings_flags,
        &mut managed,
        &mut deferred,
    )
    .expect("profile-only update must preserve retained low_vram");
    let cfg = state.config_snapshot();
    assert!(
        cfg.cpu_embeddings && cfg.stream_head,
        "omitted low_vram must preserve previously enabled low_vram"
    );

    // Explicit CLI --batch-size must be preserved across cache_dir and profile updates.
    let mut custom_batch_cfg = sample_server_config();
    custom_batch_cfg.n_batch = 64;
    let custom_state = BackendHandle::in_process(AppState::new(custom_batch_cfg));
    let custom_flags = StdRwLock::new(InitialSettingsFlags {
        low_vram: false,
        explicit_batch_size: true,
    });
    let custom_profile = StdRwLock::new(ProfileOverride::Auto);
    let custom_cache = StdRwLock::new(tmp.path().to_path_buf());
    let alt_cache = tmp.path().join("alt-cache");
    let mut no_managed = None;
    let mut no_deferred = None;
    apply_settings_json(
        &json!({ "cache_dir": alt_cache.to_string_lossy() }).to_string(),
        &custom_state,
        &custom_cache,
        &custom_profile,
        &custom_flags,
        &mut no_managed,
        &mut no_deferred,
    )
    .expect("cache_dir update with explicit batch size");
    assert_eq!(
        custom_state.config_snapshot().n_batch,
        64,
        "explicit CLI --batch-size must be preserved across cache_dir updates"
    );
}
