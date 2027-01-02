# Architecture

High-level crate map, runtime boundaries, and navigation guide for `layerstream-plugin`. For detailed zero-patch `llama.cpp` internals and hardware benchmark numbers, see [DETAILS.md](DETAILS.md); for a competitive feature comparison, see [COMPARISON.md](COMPARISON.md); for upstream tracking items, see [UPSTREAM_LLAMA_CPP.md](UPSTREAM_LLAMA_CPP.md).

## System Overview

```mermaid
flowchart LR
  Clients["OpenAI HTTP Clients / Mesh-LLM v3"] --> Plugin["crates/layerstream-plugin (CLI + WorkerCoordinator)"]
  Plugin -->|"isolated worker child (0 MB idle VRAM)"| Server["crates/layerstream-server (Axum HTTP/SSE)"]
  PySDK["bindings/python (PyO3 abi3-py312)"] --> Core["crates/layerstream-core (Engine, Sampler, Speculator, Residency)"]
  NodeSDK["bindings/node (napi9 ESM)"] --> Core
  CABI["crates/layerstream-ffi (C11/C++ ABI)"] --> Core
  Server --> Core
  Core --> DirectIO["crates/gguf-direct-io (O_DIRECT / io_uring / TinyLFU)"]
  Core --> HF["crates/hf-gguf (HF Hub & Range inspect)"]
  Core --> GBNF["crates/json-schema-gbnf (JSON Schema -> GBNF)"]
  Core --> CppShim["crates/layerstream-core/cpp (stream_engine.cpp + llama.cpp)"]
```

## Workspace & Binding Crates

| Path | Role | Key Entry Points |
|---|---|---|
| `crates/gguf-direct-io/` | Pure-Rust GGUF v2/v3 header indexing, `O_DIRECT` / `io_uring` layer reads, storage probe, and TinyLFU sparse-MoE expert cache. | `crates/gguf-direct-io/src/lib.rs`, `crates/gguf-direct-io/src/io_reader.rs`, `crates/gguf-direct-io/src/expert_cache.rs` |
| `crates/hf-gguf/` | Hugging Face GGUF resolver, ~256 KiB HTTP Range header inspection, cache download, and quant recommender. | `crates/hf-gguf/src/lib.rs`, `crates/hf-gguf/src/hub.rs`, `crates/hf-gguf/src/inspect.rs` |
| `crates/json-schema-gbnf/` | Pure-Rust JSON Schema to GBNF grammar compiler for structured outputs. | `crates/json-schema-gbnf/src/lib.rs`, `crates/json-schema-gbnf/src/gbnf.rs` |
| `crates/layerstream-core/` | Core inference engine, FFI bridge to `cpp/stream_engine.cpp`, Rust sampler, speculative verification, chat/tool parsing, residency lease, and worker IPC framing. | `crates/layerstream-core/src/lib.rs`, `crates/layerstream-core/src/engine/mod.rs`, `crates/layerstream-core/cpp/stream_engine.cpp`, `crates/layerstream-core/cpp/llama_compat.hpp` |
| `crates/layerstream-ffi/` | C ABI (`cdylib` + `staticlib`) and C11/C++ header wrapping `layerstream-core`. | `crates/layerstream-ffi/src/lib.rs`, `crates/layerstream-ffi/include/layerstream.h` |
| `crates/layerstream-server/` | Axum OpenAI-compatible HTTP/SSE server (`/health`, `/metrics`, `/v1/models`, `/v1/unload`, `/v1/chat/completions`, `/v1/completions`), model registry, and constant-time auth middleware. | `crates/layerstream-server/src/lib.rs`, `crates/layerstream-server/src/routes/`, `crates/layerstream-server/src/registry.rs`, `crates/layerstream-server/src/parse.rs` |
| `crates/layerstream-plugin/` | Standalone CLI (`serve`, `plugin`, `check`, `pull`, `inspect`, `recommend`, `tune`), Mesh-LLM v3 plugin adapter (`config_schema`, `plugin_status.v1`, 13 typed ops), and process-isolated `WorkerCoordinator`. | `crates/layerstream-plugin/src/main.rs`, `crates/layerstream-plugin/src/worker/`, `crates/layerstream-plugin/src/mesh_adapter/`, `crates/layerstream-plugin/src/config.rs` |
| `web-ui/` & `bundle/` | Mesh-LLM v3 Svelte 5 console UI (`/plugins/layerstream/streaming` + Settings -> Integrations), lockstep contract fixtures, and compiled ES bundle. | `web-ui/src/LayerStreamPage.svelte`, `web-ui/src/SettingsSection.svelte`, `web-ui/src/lib/api.ts`, `bundle/register-mesh-plugin-ui.js` |
| `skills/layerstream/` | Bundled Mesh-LLM operator skill for CLI/plugin workflows and diagnostics. | `skills/layerstream/SKILL.md` |
| `bindings/python/` | PyO3 (`abi3-py312`) Python SDK and OpenAI drop-in client (excluded from root Cargo workspace; synced version). | `bindings/python/src/lib.rs`, `bindings/python/python/layerstream/__init__.py` |
| `bindings/python-cuda13/` | Companion CUDA 13.5+ runtime library wheel (`libggml-cuda.so`). | `bindings/python-cuda13/python/layerstream_cuda13/__init__.py` |
| `bindings/node/` | Node-API (`napi9`, ESM) SDK and TypeScript definitions (excluded from root Cargo workspace; synced version). | `bindings/node/src/lib.rs`, `bindings/node/index.js`, `bindings/node/index.d.ts` |
| `xtask/` | Zero-dependency Rust task runner for preflight, version sync, LoC checks, coverage, wheel auditing, and benchmark runs. | `xtask/src/main.rs`, `xtask/src/wheel_audit.rs`, `xtask/src/bench.rs` |

## Runtime Boundaries & Invariants

1. **Zero-patch `llama.cpp` isolation:** All internal `llama-model.h` access stays inside `crates/layerstream-core/cpp/llama_compat.hpp`. `flake.nix`, `flake.lock`, and `.github/workflows/*.yml` must stay pinned to the same `ggml-org/llama.cpp` commit SHA (verified by `cargo xtask preflight`).
2. **Process-isolated GPU residency:** `WorkerCoordinator` in `crates/layerstream-plugin/` spawns a child worker process on demand and terminates it on idle eviction or `/v1/unload`, returning GPU/CUDA driver context memory to `0 MB` idle.
3. **Authentication & transport boundaries:** `crates/layerstream-server/` guards `/v1/*` with constant-time Bearer token comparison (`with_api_key_auth`) whenever an API key is configured (`--api-key` / `LAYERSTREAM_API_KEY` on CLI, or explicit `api_key=...` in Python `start_server`). Without a configured key, `/v1/*` is served unauthenticated (a non-loopback bind emits a warning only), so operators must configure a key before exposing the server to untrusted clients. Internal coordinator-to-worker traffic always requires a per-spawn random token header (`X-Layerstream-Worker-Token`).
4. **Synced version manifests:** All 8 manifests (`Cargo.toml`, `plugin.toml`, `bindings/python/Cargo.toml`, `bindings/python/pyproject.toml`, `bindings/python-cuda13/pyproject.toml`, `bindings/node/Cargo.toml`, `bindings/node/package.json`, `web-ui/package.json`) share one version (`cargo xtask check-versions`).
5. **Per-crate coverage & size budgets:** CI enforces per-crate LLVM coverage gates, C++ `gcov` per-file gates on `crates/layerstream-core/cpp/`, ASan/UBSan + TSan parity runs, a 2,000 LoC file cap (`cargo xtask check-loc`), and release binary <= 14 MB / cold-start <= 250 ms.

## Where to Look

- **HTTP endpoints, SSE streaming, or API auth:** `crates/layerstream-server/src/routes/` (`mod.rs`, `state.rs`, `auth.rs`, `sse.rs`, `chat.rs`, `completions.rs`) and `crates/layerstream-server/src/parse.rs`
- **Worker lifecycle, idle VRAM eviction, or coordinator proxying:** `crates/layerstream-plugin/src/worker/` (`mod.rs`, `spec.rs`, `process.rs`, `coordinator.rs`, `proxy.rs`)
- **CLI subcommands, Mesh-LLM plugin protocol, or typed ops:** `crates/layerstream-plugin/src/main.rs` and `crates/layerstream-plugin/src/mesh_adapter/` (`mod.rs`, `manifest.rs`, `args.rs`, `ops.rs`, `cache.rs`, `telemetry.rs`, `contract_fixtures_test.rs`)
- **Mesh-LLM Svelte 5 Web UI:** `web-ui/src/` (`LayerStreamPage.svelte`, `SettingsSection.svelte`, `components/`, `lib/api.ts`) and compiled output `bundle/register-mesh-plugin-ui.js`
- **Generation loop, sampling, or speculative decoding:** `crates/layerstream-core/src/engine/generate.rs`, `crates/layerstream-core/src/sampler.rs`, `crates/layerstream-core/src/speculator.rs`
- **C++ ping-pong slots, `cb_eval`, or CUDA/Vulkan backend loading:** `crates/layerstream-core/cpp/stream_engine.cpp` and `crates/layerstream-core/cpp/backend_loader.cpp`
- **Disk I/O, `O_DIRECT`/`io_uring`, or MoE expert cache:** `crates/gguf-direct-io/src/io_reader.rs` and `crates/gguf-direct-io/src/expert_cache.rs`
