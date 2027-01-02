# Changelog

All notable changes to `layerstream-plugin` are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.7.0] - 2027-01-01

### Added
- **Mesh-LLM v3 Svelte 5 Web UI (`bundle/register-mesh-plugin-ui.js`, built from `web-ui/`):**
  - Primary console page (`/plugins/layerstream/streaming`) with **Simple** and **Advanced** modes, pinned status KPI cards (0 MB idle VRAM residency, hardware/tuning profile, last inference telemetry, model budget), and full Light & Dark host theme parity.
  - **Overview, Readiness Checklist, Preflight & Quick Smoke Test:** actionable **Readiness Checklist** (guides first model setup, I/O tuning sweeps, and `O_DIRECT` / slow-storage remediation), live registered models table (with accurate `Draft model` / `MTP + N-gram` / `N-gram` speculation badges), inline **Quick Inference Smoke Test** card with **Session Smoke-Test History** comparison table, live `Run Preflight Check` (GPU VRAM meter / UMA note, `O_DIRECT` status, NVMe speed, per-model verdicts), live **Prometheus `/metrics` viewer** (Advanced), and one-click `Unload to 0 MB VRAM`.
  - **Model Advisor, Live HF GGUF Search & GGUF Header Inspector:** browse public Hugging Face GGUF repositories live (`search_hf`), rank every GGUF quantization against host GPU VRAM and NVMe speed with resident-vs-streamed split bars, estimated decode speed, one-click `Pull` into `cache_dir`, `Copy TOML` Mesh snippets, and ~256 KiB Range header inspection (architecture, MoE experts, hybrid-SSM, built-in MTP heads) without downloading weights.
  - **Model Cache & I/O Tuning (Advanced):** activate cached GGUFs at runtime (`register_cached`, 0 MB idle VRAM), inspect headers, copy paths / TOML stanzas, delete unused Hugging Face GGUFs (with active-model and shard/draft safety guards), and run quality-preserving `O_DIRECT` vs buffered I/O scheduling sweeps with optional dry-run mode.
  - **Host Logs Contribution (`logs_request` slot) & Settings -> Integrations (`config_schema`):** compact live residency pill in Mesh-LLM's Logs tab plus validated settings panel (`vram_budget_mb`, `idle_timeout_secs`, `kv_cache_type`, `profile`, `low_vram`, `allow_slow`, `draft_model`, `cache_dir`, `url`).
- **Attach mode (`--url` / `[plugin.settings] url`):** connect Mesh-LLM to an already-running local or remote `layerstream serve` OpenAI endpoint without starting a managed local server (`managed_by_plugin = false`), with strict URL validation rejecting embedded credentials, queries, and fragments.
- **OpenAI thinking / reasoning controls:** `/v1/chat/completions` now supports `enable_thinking`, `chat_template_kwargs.enable_thinking` (forwarded by Mesh-LLM), and `reasoning_effort` (`none` / `low` / `medium` / `high`), plus a **Disable thinking** toggle in the Web UI Quick Smoke Test.
- **13 typed Mesh-LLM plugin operations (`mesh-llm-plugin` v0.81.0):** `status`, `check`, `unload`, `inspect`, `recommend`, `tune`, `cache_list`, `cache_delete`, `pull`, `smoke_test`, `search_hf`, `register_cached`, and `metrics`, plus `plugin_status.v1` heartbeats and lockstep Rust/TypeScript contract fixtures (`web-ui/tests/fixtures/rust-contracts.json`).
- **Prometheus metrics (`GET /metrics`) & live `InferenceTelemetry`:** exports residency state, worker PID, total requests, last decode `tok/s`, streaming I/O `MiB/s`, and pinned-vs-total layer counts (preserved across immediate worker eviction).
- **Competitive landscape & operator skill:** added [docs/COMPARISON.md](docs/COMPARISON.md) comparing LayerStream against `llama-server`, `llama-swap`, Ollama, LM Studio, AirLLM, and KTransformers, plus the bundled agent skill [skills/layerstream/SKILL.md](skills/layerstream/SKILL.md).
- **Hardware & metadata accuracy:**
  - `ModelMeta.has_mtp` parsed from GGUF `*.nextn_predict_layers` headers and surfaced in `status.models`.
  - Linux `/sys/class/drm` topology detection classifies Intel integrated GPUs (`0x8086` without dedicated VRAM sysfs) as `unified` rather than `discrete`.

### Changed
- **Unified binary name (`layerstream`):** renamed the plugin/CLI executable from `layerstream-plugin` to `layerstream` across `Cargo.toml`, `plugin.toml`, release archives, and documentation, and aligned workspace metadata for transfer to `Mesh-LLM/layerstream-plugin`.
- **Upgraded `mesh-llm-plugin` to `0.81.0`** (`min_host_version = "0.80.0"` in `plugin.toml`).
- **Split `mesh_adapter` into cohesive submodules** (`crates/layerstream-plugin/src/mesh_adapter/{mod,manifest,args,ops,cache}.rs`).

### Security & Reliability
- Hardened worker IPC handshake (`X-Layerstream-Worker-Token`), sanitized `/health` error responses, and documented trust boundaries in [SECURITY.md](SECURITY.md).
- Enforced the slow-storage preflight guard (`< 150 MiB/s` unless `--allow-slow`) inside the inference worker process itself, not only at CLI startup.
- Improved buffer-allocation OOM diagnostics to report the exact required resident MiB alongside live probed free/total GPU memory and actionable remediation hints (unload competing models, choose a smaller model/quant, or use `--vram-budget` / `--low-vram`).
- Resolved proactive CodeRabbit findings across crates, Python/Node bindings (SIGINT, async unload, Node cancellation), `xtask`, CI workflows, and benchmarks.

### Upgrade Notes
- **Binary & plugin command rename:** if your Mesh-LLM `config.toml` specifies a custom `command` path pointing at `layerstream-plugin`, update it to `layerstream` (or reinstall via `mesh-llm plugins install`, which reads `plugin.toml` automatically).
- **Web UI bundle in release archives:** `v0.7.0` release archives include `bundle/register-mesh-plugin-ui.js` and `skills/layerstream/SKILL.md` alongside `layerstream`, `plugin.toml`, and `plugin-manifest.json`.

## [0.6.5] - 2026-12-27

- Tuned discrete-GPU prefill (`n_batch = 1024`) and capped VRAM headroom; prevented MoE expert cache from self-pressure trimming.
- Prepared repository metadata, [CONTRIBUTING.md](CONTRIBUTING.md), [docs/architecture.md](docs/architecture.md), and module splits (`routes/`, `worker/`) ahead of `Mesh-LLM` transfer.
- Bumped pinned `llama.cpp` and `mesh-llm-plugin`; expanded CI sanitizer, coverage, and Python/Node wheel test coverage.

## [0.6.4] - 2026-11-30

- Hardened wheel packaging, ELF auditing, and release publishing pipelines for Linux, macOS, and Windows.

## [0.6.3] - 2026-11-27

- Expanded hardware tuning profiles, benchmark harnesses, and cross-platform CI checks.

## [0.6.1] - 2026-11-26

- Added Round 11 all-GPU Jetson Orin Nano benchmark results and refreshed `docs/DETAILS.md`.

## [0.6.0] - 2026-11-26

- Added hardware/OS capability auto-profiles, `layerstream tune` I/O scheduling benchmarks, and `layerstream-ffi` C11/C++ ABI crate.

## [0.5.0] - 2026-11-25

- Migrated sampling to pure Rust, added double-buffered GPU staging, Linux `io_uring` support, and updated pinned `llama.cpp`.

## [0.4.0] - 2026-11-23

- Shipped native Python 3.12+ (`PyO3` `abi3-py312`), companion `layerstream-cuda13` CUDA 13.5+ wheels, and Node.js 22+ (`napi9` ESM) SDKs.

## [0.3.0] - 2026-11-22

- Adopted Mesh-LLM `model_assets.v1` for host-managed `[[models]]` sharing `mesh-llm`'s Hugging Face cache and credentials.

## [0.2.1] - 2026-11-22

- Eliminated Tegra NVMe IRQ stalls on 128-expert sparse MoE models (`Qwen3-30B-A3B`) via parallel `POSIX_FADV_RANDOM` + `POSIX_FADV_DONTNEED` reads and a 50% full-layer threshold.

## [0.2.0] - 2026-11-22

- Added sparse MoE active-expert streaming with a scan-resistant TinyLFU hot-expert RAM cache and multi-turn KV prefix reuse.

## [0.1.0] - 2026-11-20

- Initial release: zero-patch `llama.cpp` ping-pong GPU layer streaming, page-aligned `O_DIRECT` I/O, auto-sized hybrid partial residency, speculative decoding, and process-isolated 0 MB idle VRAM workers.
