# layerstream-plugin (`layerstream` binary)

Dual-mode standalone CLI and [Mesh-LLM](https://github.com/Mesh-LLM/mesh-llm) v3 plugin binary (`layerstream`) for out-of-core GGUF layer streaming with 0 MB idle VRAM.

## Subcommands

- `layerstream serve` — run the standalone OpenAI-compatible HTTP/SSE server (with process-isolated GPU worker by default, or `--in-process`).
- `layerstream plugin` — run as a Mesh-LLM v3 plugin (`model_assets.v1`, `plugin_status.v1`, `config_schema`, 8 typed MCP operations, Svelte Web UI assets).
- `layerstream check` — run live GPU/UMA and NVMe `O_DIRECT` preflight diagnostics.
- `layerstream inspect <spec>` — inspect a local `.gguf` or `hf://` header (~256 KiB Range read) without downloading weights.
- `layerstream recommend <repo>` — rank Hugging Face GGUF quantizations for the host's VRAM and NVMe speed.
- `layerstream pull <hf://...>` — download and verify GGUF shards into the local cache.
- `layerstream tune` — sweep `O_DIRECT` vs buffered reads and I/O thread counts to save a hardware tuning profile.
- `layerstream --print-package-manifest` — emit `plugin-manifest.json` for `mesh-llm-plugin-manager` release archives.

## Key Modules

- `src/worker/` — `WorkerCoordinator`, child process management, idle reaper, HTTP proxy, and `/metrics` telemetry sync.
- `src/mesh_adapter/` — Mesh-LLM v3 plugin adapter (`mod.rs`, `manifest.rs`, `args.rs`, `ops.rs`, `cache.rs`, `contract_fixtures_test.rs`).
- `src/managed_models.rs` — `model_assets.v1` host-managed `[[models]]` planner.
- `src/config.rs` — CLI/settings parsing, hardware profile resolution, and preflight checks.

## License

Apache-2.0
