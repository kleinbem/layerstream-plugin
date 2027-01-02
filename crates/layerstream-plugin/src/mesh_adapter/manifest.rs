//! Mesh-LLM v3 plugin manifest, config schema, and Web UI registration builders.

use mesh_llm_plugin::plugin_status::plugin_status;
use mesh_llm_plugin::{
    capability, config_boolean, config_integer, config_path, config_schema, config_setting,
    config_string, config_url, openai_http_inference_endpoint, operation, plugin_manifest, proto,
    web_ui, web_ui_bundle, web_ui_config_section, web_ui_contribution, web_ui_page,
};
use serde_json::json;

use super::args::{
    CacheDeleteOpArgs, EmptyArgs, InspectOpArgs, PullOpArgs, RecommendOpArgs, RegisterCachedOpArgs,
    SearchHfOpArgs, SmokeTestOpArgs, TuneOpArgs,
};

pub const ENDPOINT_ID: &str = "layerstream";

fn build_config_schema(plugin_name: &str) -> mesh_llm_plugin::PluginConfigSchemaBuilder {
    config_schema(plugin_name)
        .setting(
            config_setting("vram_budget_mb", config_string())
                .description(
                    "GPU VRAM budget in MiB (`auto` for live dynamic probing, or a non-negative integer MiB).",
                )
                .default_value(&json!("auto")),
        )
        .setting(
            config_setting("idle_timeout_secs", config_integer())
                .description(
                    "Seconds of inactivity before evicting the GPU worker back to 0 MB VRAM (0 evicts immediately after each request).",
                )
                .default_value(&json!(60)),
        )
        .setting(
            config_setting("kv_cache_type", config_string())
                .description(
                    "KV cache quantization format (`f16`, `q8_0`, or `q4_0`).",
                )
                .default_value(&json!("q8_0")),
        )
        .setting(
            config_setting("profile", config_string())
                .description(
                    "Hardware/OS scheduling profile (`auto`, `edge`, `balanced`, or `performance`).",
                )
                .default_value(&json!("auto")),
        )
        .setting(
            config_setting("low_vram", config_boolean())
                .description(
                    "Enable edge low-VRAM preset (streams output head and keeps embeddings on CPU).",
                )
                .default_value(&json!(false)),
        )
        .setting(
            config_setting("allow_slow", config_boolean())
                .description(
                    "Allow streaming oversized models from storage slower than 150 MiB/s (offline batch use).",
                )
                .default_value(&json!(false)),
        )
        .setting(
            config_setting("draft_model", config_string())
                .description(
                    "Optional default speculative draft GGUF (`auto`, local path, or `hf://` URI).",
                )
                .default_value(&json!("")),
        )
        .setting(
            config_setting("cache_dir", config_path()).description(
                "Hugging Face GGUF cache directory (defaults to $XDG_CACHE_HOME/layerstream/models).",
            ),
        )
        .setting(
            config_setting("url", config_url())
                .restart_scope(proto::PluginConfigRestartScope::PluginProcess)
                .label("Upstream URL")
                .description(
                    "Optional base URL of an already-running layerstream serve endpoint (attach mode; disables local managed serving).",
                )
                .default_value(&json!("")),
        )
}

fn build_web_ui_manifest() -> mesh_llm_plugin::PluginWebUiBuilder {
    web_ui()
        .bundle(web_ui_bundle("main", "bundle"))
        .page(
            web_ui_page(
                "streaming",
                "LayerStream",
                "streaming",
                "register-mesh-plugin-ui.js",
            )
            .bundle_id("main")
            .primary_placement()
            .host_header(false),
        )
        .config_section(
            web_ui_config_section(
                "settings",
                "LayerStream Settings",
                "register-mesh-plugin-ui.js",
            )
            .parent_tab("integrations")
            .bundle_id("main"),
        )
        .contribution(
            web_ui_contribution(
                "logs-streaming",
                "logs_request",
                "LayerStream",
                "register-mesh-plugin-ui.js",
            )
            .bundle_id("main"),
        )
}

/// Builds the Mesh-LLM v3 `PluginManifest` for `layerstream` in managed mode (or static package manifest).
#[must_use]
pub fn build_manifest(plugin_name: &str, endpoint_base: Option<&str>) -> proto::PluginManifest {
    build_manifest_with_mode(plugin_name, endpoint_base, true)
}

/// Builds the Mesh-LLM v3 `PluginManifest` with explicit managed vs. attached endpoint mode.
#[must_use]
pub fn build_manifest_with_mode(
    plugin_name: &str,
    endpoint_base: Option<&str>,
    managed_endpoint: bool,
) -> proto::PluginManifest {
    let mut builder = plugin_manifest()
        .item(capability("endpoint:inference"))
        .item(capability("endpoint:inference/openai_compatible"))
        .item(capability("backend:layerstream"))
        .item(capability("backend:ssd-layer-streaming"))
        .item(build_config_schema(plugin_name))
        .item(build_web_ui_manifest())
        .item(plugin_status(1).required(false))
        .item(operation::<EmptyArgs>(
            "status",
            "Return live LayerStream residency state (0 MB idle VRAM vs loaded), worker PID, hardware/tuning profiles, registered models, and recent inference telemetry.",
        ))
        .item(operation::<EmptyArgs>(
            "check",
            "Probe live GPU VRAM/UMA, NVMe O_DIRECT bandwidth, hardware profile, and per-model preflight verdicts.",
        ))
        .item(operation::<EmptyArgs>(
            "unload",
            "Immediately evict and reap any active LayerStream GPU worker back to 0 MB VRAM.",
        ))
        .item(operation::<InspectOpArgs>(
            "inspect",
            "Inspect a local or Hugging Face GGUF header (~256 KiB Range read) for architecture, layers, MoE, hybrid-SSM, and built-in MTP heads without downloading weights.",
        ))
        .item(operation::<RecommendOpArgs>(
            "recommend",
            "Query a Hugging Face GGUF repository and rank quants for the host's GPU VRAM and NVMe bandwidth with estimated decode speed.",
        ))
        .item(operation::<TuneOpArgs>(
            "tune",
            "Inspect the saved storage/I/O tuning profile or run the quality-preserving O_DIRECT I/O benchmark and persist the best profile.",
        ))
        .item(operation::<EmptyArgs>(
            "cache_list",
            "List cached GGUF artifacts inside cache_dir with disk usage and active-model status.",
        ))
        .item(operation::<CacheDeleteOpArgs>(
            "cache_delete",
            "Safely delete a cached GGUF file strictly inside cache_dir (refuses traversal or active registered models) to reclaim NVMe space.",
        ))
        .item(operation::<PullOpArgs>(
            "pull",
            "Download and verify a Hugging Face GGUF model (and all sibling shards) into cache_dir.",
        ))
        .item(operation::<SmokeTestOpArgs>(
            "smoke_test",
            "Run a bounded chat-completion smoke test against a registered model and return the reply alongside live decode tok/s and streaming I/O telemetry.",
        ))
        .item(operation::<SearchHfOpArgs>(
            "search_hf",
            "Search public Hugging Face Hub GGUF model repositories sorted by downloads without forwarding credentials.",
        ))
        .item(operation::<RegisterCachedOpArgs>(
            "register_cached",
            "Register a cached .gguf artifact strictly inside cache_dir into the live runtime registry with 0 MB idle VRAM.",
        ))
        .item(operation::<EmptyArgs>(
            "metrics",
            "Return the live Prometheus /metrics exposition snapshot alongside residency and request totals.",
        ));

    if let Some(addr) = endpoint_base {
        builder = builder.item(
            openai_http_inference_endpoint(ENDPOINT_ID, addr).managed_by_plugin(managed_endpoint),
        );
    }

    builder.build()
}
