# layerstream-plugin

Out-of-core GGUF layer-streaming LLM inference engine, Axum OpenAI HTTP/SSE server, Mesh-LLM v3 plugin, C ABI (`layerstream-ffi`), and native Python 3.12+ / Node.js 22+ SDKs.

## Layout

| Path | What lives here |
|---|---|
| `crates/gguf-direct-io/` | Zero-copy `O_DIRECT` + `io_uring` / `pread` GGUF v3 index, parallel span reader, adaptive expert-slice cache, and storage speed probe. |
| `crates/hf-gguf/` | Hugging Face Hub GGUF resolver, resumable/locked downloader, remote header inspection, quant recommendation, and auto-draft lookup. |
| `crates/json-schema-gbnf/` | Pure-Rust JSON Schema to `llama.cpp` GBNF grammar compiler supporting OpenAI `response_format` and Pydantic schemas. |
| `crates/layerstream-core/` | Out-of-core layer-streaming inference engine, residency/eviction manager, Rust sampler, isolated worker IPC, and zero-patch C++23 `llama.cpp` shim (`crates/layerstream-core/cpp/`, with all `llama-model.h` access isolated in `crates/layerstream-core/cpp/llama_compat.hpp`). |
| `crates/layerstream-ffi/` | C ABI shared/static library (`cdylib` + `staticlib`) and C11/C++ header (`crates/layerstream-ffi/include/layerstream.h`) for Go, C/C++, Swift, C#, and Zig. |
| `crates/layerstream-server/` | Axum OpenAI-compatible HTTP/SSE server (`/health`, `/metrics`, `/v1/models`, `/v1/unload`, `/v1/chat/completions`, `/v1/completions`) and constant-time Bearer/worker auth. |
| `crates/layerstream-plugin/` | Standalone CLI (`serve`, `plugin`, `check`, `pull`, `inspect`, `recommend`, `tune`, `--print-package-manifest`), Mesh-LLM v3 adapter (`crates/layerstream-plugin/src/mesh_adapter/`), and `WorkerCoordinator` process-isolated GPU worker for 0 MB idle VRAM. |
| `web-ui/` & `bundle/` | Mesh-LLM v3 Svelte 5 console UI (`LayerStreamPage.svelte`, `SettingsSection.svelte`), lockstep contract fixtures (`web-ui/tests/fixtures/rust-contracts.json`), and compiled bundle (`bundle/register-mesh-plugin-ui.js`). |
| `skills/layerstream/` | Bundled Mesh-LLM agent skill (`SKILL.md`) for plugin installation, diagnostics, and operations. |
| `bindings/python/` | `layerstream` PyPI package (`PyO3` `abi3-py312`, `maturin`, bundled Vulkan + all CPU SIMD variants on Linux `manylinux_2_34` / Windows x64, Metal on macOS 15+). |
| `bindings/python-cuda13/` | `layerstream-cuda13` companion PyPI wheel & standalone tarball (`libggml-cuda.so` for CUDA 13.5+, `sm_80+` on `x86_64` / `sm_87`/`sm_90`/`sm_121a` on `aarch64`, `manylinux_2_34`). |
| `bindings/node/` | `layerstream` Node-API (`napi9`, Node.js `>=22`, `ES2024`, Vulkan on Linux/Windows, Metal on macOS 15+) SDK and TypeScript definitions. |
| `xtask/` | Zero-dependency pure-Rust task runner (`cargo xtask ...`). |
| `patches/` | Opt-in `LAYERSTREAM_PATCHES` A/B benchmark overlay for local `llama.cpp` experiments (never required for default builds). |
| `docs/` | Architecture map (`docs/architecture.md`), AI agent guide (`docs/ai-agents.md`), competitive comparison (`docs/COMPARISON.md`), Web UI preview (`docs/web-ui-preview.png`), hardware benchmarks (`docs/DETAILS.md`), and upstream `llama.cpp` tracking (`docs/UPSTREAM_LLAMA_CPP.md`). |
| `CHANGELOG.md` | Curated release notes (prepended to GitHub Release notes automatically by `release.yml`). |
| `flake.nix` | Nix devShells (`default`, `python`, `node`, `cuda`) pinning `llama-cpp-src`. |

## Conventions & Floors

- **Modern stack floors:** Rust Edition 2024 (`rust-version = "1.99"`), C++23, Python `>=3.12` (`abi3-py312`, `pathlib`, `pyright strict`, Ruff), Linux `manylinux_2_34` (`glibc >= 2.34`), CUDA `13.5+` toolkit (native SASS targets run on `driver >= 580` via CUDA minor-version compatibility; PTX-only targets — `sm_80` on `x86_64`, `sm_90` on both arches — require a CUDA `13.5+` driver; `aarch64` does not ship `sm_80`), macOS `15.0+` Apple Silicon only, Node.js `>=22.12.0` (pure ESM with unflagged `require(esm)`).
- **Zero-patch `llama.cpp`:** Never fork or patch `llama.cpp` directly. Keep all integration inside `crates/layerstream-core/cpp/` (isolating internal `llama-model.h` access in `llama_compat.hpp`), track upstream PRs/issues in `docs/UPSTREAM_LLAMA_CPP.md`, and keep `flake.nix`, `flake.lock`, and `.github/workflows/*.yml` pinned to the same `llama.cpp` `master` commit SHA (`cargo xtask check-versions`).
- **Rust safety & lints:** Enforced via `[workspace.lints.clippy]` (`unwrap_used`, `undocumented_unsafe_blocks`, `multiple_unsafe_ops_per_block`, `allow_attributes`, `allow_attributes_without_reason`, `wildcard_imports`, `redundant_clone`, `dbg_macro`, `todo`) with `-D warnings` — no `.unwrap()` in production code and every `unsafe` block/impl requires a `// SAFETY:` comment.
- **8 synced version manifests:** `Cargo.toml`, `plugin.toml`, `bindings/python/Cargo.toml`, `bindings/python/pyproject.toml`, `bindings/python-cuda13/pyproject.toml`, `bindings/node/Cargo.toml`, `bindings/node/package.json`, and `web-ui/package.json` must match (`cargo xtask check-versions` / `cargo xtask bump X.Y.Z`).
- **Workarounds need links:** Every workaround comment must include an open `upstream: Owner/repo#123` or `tracking: Owner/repo#123` link. Never use closing keywords (`fix:`, `closes:`) before external repo links.
- **Max 2,000 LoC per source file:** Keep every tracked source file (`.rs`, `.cpp`, `.hpp`, `.py`, `.js`, `.ts`) at or below 2,000 lines (`cargo xtask check-loc`, enforced in CI). Split larger modules into submodules before adding new code.
- **Mesh-LLM plugin metadata:** Keep `plugin.toml` (`name`, `version`, `command`, `min_host_version`) and `--print-package-manifest` (`plugin-manifest.json` in release archives) compatible with `mesh-llm-plugin-manager`.

## Common Commands

- `cargo xtask check-versions` / `cargo xtask check-loc` — portable manifest version sync, `llama.cpp` pin sync, and 2,000 LoC gate.
- `cargo clippy --workspace --all-targets --locked -- -D warnings && cargo test --workspace --locked` — portable Rust lint and test suite (requires `LLAMA_CPP_DIR`).
- `cargo xtask preflight` — Nix-backed all-in-one check (version/pin sync, LoC cap, Rust/Python/Node/Nix formatting, `ruff`, `pyright`, `biome`).
- `cargo xtask test-rust` — Nix + Linux idle-priority workspace `clippy -D warnings` + unit/protocol/lifecycle tests.
- `(cd web-ui && npm ci && npm run check && npm test && npm run build)` — Svelte 5 typecheck, UI token audit, Vitest suite, and compiled `bundle/register-mesh-plugin-ui.js` parity check.
- `cargo xtask test-python-fast` — fast pure-Python unit tests (`layerstream-cuda13`).
- `cargo xtask audit-wheel-elf <wheel.whl>` — strict Linux wheel ELF / RUNPATH / PyPI 100 MiB auditor.
- `LAYERSTREAM_TEST_GGUF=/path/to/model.gguf LAYERSTREAM_TEST_GPU=1 cargo xtask gpu-smoke vulkan` (or `cuda`) — real GPU `parity_test` on local hardware.
