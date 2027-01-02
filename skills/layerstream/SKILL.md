---
name: layerstream
description: "Operate the layerstream out-of-core GGUF streaming plugin or CLI: check GPU/NVMe readiness, inspect local or HF GGUF headers without downloading, recommend optimal quants, tune O_DIRECT I/O threads, unload models to 0 MB VRAM, and manage cached GGUFs."
---

# layerstream

Out-of-core GGUF layer-streaming inference provider (`endpoint:inference/openai_compatible`, `backend:layerstream`) for Mesh-LLM and standalone OpenAI-compatible serving. Every operator task works either via `mesh-llm plugins call layerstream <op>` (or MCP tool `layerstream.<op>`) or directly via the `layerstream` CLI.

## Core Invariants

- **Keep 0 MB idle VRAM:** Isolated worker mode (default in `serve` and `plugin`) spawns the GPU worker lazily on inference and reaps it on `idle_timeout_secs` or `unload`, freeing both weights and GPU driver contexts.
- **Inspect before pulling:** Always run `inspect` or `recommend` before pulling multi-gigabyte Hugging Face GGUFs so MoE, hybrid-SSM, built-in MTP heads, and NVMe/VRAM fit are verified up front (~256 KiB Range read).
- **Guard against slow storage:** Oversize models (`>= 1 GiB` exceeding free VRAM) require NVMe (`>= 150 MiB/s`). Run `check` and `tune` on new hosts before serving; use `allow_slow` only for deliberate offline batch jobs.
- **Never delete active cached models:** `cache_delete` refuses paths outside `cache_dir` or backing a currently registered model; inspect with `cache_list` first.

## Standard Operator Workflow

1. **Check host & models:** Run `layerstream check --model <spec>` (or plugin op `check`) to verify GPU VRAM/UMA, NVMe `O_DIRECT` throughput, and per-model streaming verdicts. Use plugin op `status` (or `GET /health` / `GET /metrics`) to inspect live worker PID, residency state, and recent telemetry.
2. **Recommend & inspect a GGUF:**
   - Query a Hugging Face repo: `layerstream recommend <org/repo> --json` (op: `recommend`).
   - Inspect a specific file without downloading: `layerstream inspect hf://<org/repo>:<file.gguf> --json` (op: `inspect`).
3. **Tune storage I/O (once per host):** Run `layerstream tune --json` (op: `tune` with `mode: "run"`) to benchmark `io_threads` and `prefer_direct_io` and persist the winning profile by hardware fingerprint. Use `mode: "inspect"` to check an existing profile without benchmarking.
4. **Reclaim VRAM or disk space:**
   - Immediately drop to 0 MB VRAM: `POST /v1/unload` or plugin op `unload`.
   - Inspect and clean cached Hugging Face GGUFs: plugin ops `cache_list` and `cache_delete`.

## Plugin Operation Map

| Task | Plugin op (`mesh-llm plugins call layerstream <op>`) | CLI / HTTP equivalent |
| --- | --- | --- |
| Live status & telemetry | `status` | `GET /health`, `GET /metrics` |
| Hardware & model preflight | `check` | `layerstream check --model <spec>` |
| Immediate 0 MB VRAM eviction | `unload` | `POST /v1/unload` |
| Zero-download GGUF inspection | `inspect` | `layerstream inspect <spec> --json` |
| HF quant recommendation | `recommend` | `layerstream recommend <repo> --json` |
| Storage I/O profile & benchmark | `tune` | `layerstream tune --json` |
| Cached GGUF inventory & cleanup | `cache_list`, `cache_delete` | `$XDG_CACHE_HOME/layerstream/models` |
| Download HF GGUF into cache | `pull` | `layerstream pull <hf://...>` |
| Quick inference smoke test | `smoke_test` | `POST /v1/chat/completions` |
| Live Hugging Face GGUF search | `search_hf` | Hugging Face Hub `filter=gguf` API |
| Activate cached GGUF at runtime | `register_cached` | `layerstream serve --model <cached.gguf>` |
| Live Prometheus metrics snapshot | `metrics` | `GET /metrics` |

Use `layerstream <subcommand> --help` for full CLI flags rather than guessing flag names.
