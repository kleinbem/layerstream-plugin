# Comparing LayerStream to Similar Local LLM Runtimes

LayerStream is an out-of-core GGUF layer-streaming inference engine and native Mesh-LLM v3 plugin built for machines where the target model exceeds GPU VRAM (and often system DRAM), while guaranteeing **0 MB idle VRAM / GPU driver context** so co-resident GPU workloads (Mesh-LLM, PyTorch, Whisper, ComfyUI) keep full headroom when LayerStream is idle.

## Feature & Architecture Matrix

| Capability | LayerStream | `llama-server` (llama.cpp) | `llama-swap` | Ollama | LM Studio | AirLLM | KTransformers |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Core execution model** | Out-of-core `O_DIRECT`/`F_NOCACHE` + `io_uring` layer & MoE active-expert streaming | Full RAM/VRAM residency (`mmap` + `-ngl` layer offload) | Multi-backend HTTP proxy spawning `llama-server` on demand | Managed `llama.cpp` daemon with on-demand load/evict | Desktop app wrapping `llama.cpp` / MLX | Python layer-by-layer disk streaming | Hybrid CPU (AMX/AVX) + GPU sparse MoE runtime |
| **Runs models larger than RAM + VRAM** | **Yes** (bounded RSS via `O_DIRECT` + double-buffered NVMe ring) | Degrades to OS page thrashing (`mmap`) | Inherits backend | Inherits `llama.cpp` | Inherits `llama.cpp` | **Yes** (slow Python loop) | Requires host DRAM ≥ model weights |
| **0 MB idle VRAM & driver context** | **Yes** (on-demand isolated worker process reaped on idle / unload) | No (single-process resident) | **Yes** (stops child server on TTL) | Releases weights; runner exits after `keep_alive` | Manual/idle unload | N/A (library) | No (resident server) |
| **MoE active-expert streaming** | **Yes** (streams only routed experts per token + adaptive RAM expert cache) | Partial (`-ot` tensor offload to RAM) | N/A | Partial | Partial | Experimental | **Yes** (DRAM/AMX + GPU overlap) |
| **Built-in speculative decoding** | **Yes** (auto-matched draft GGUF, n-gram, and built-in MTP heads) | **Yes** (draft + n-gram) | Via backend flags | Limited | Limited | No | Draft/MTP support |
| **Mesh-LLM v3 plugin & Svelte 5 Web UI** | **Yes** (`web_ui` bundle, Settings UI, `plugin_status.v1`, 8 MCP/UI tools) | Built-in standalone SvelteKit WebUI | Minimal status/log proxy UI | External UIs (Open WebUI) | Full desktop GUI | None | None |
| **Hardware fit advisor & GGUF inspector** | **Yes** (~256 KiB HTTP Range inspect + VRAM/NVMe quant recommender in CLI/SDK/UI) | External scripts | No | Registry tags only | **Yes** (visual HF browser & fit check) | No | No |
| **Local cache manager** | **Yes** (`cache_list` / `cache_delete` in plugin ops & Web UI) | Manual filesystem | Manual filesystem | **Yes** (`ollama list` / `rm`) | **Yes** (GUI manager) | Manual | Manual |
| **Prometheus `/metrics`** | **Yes** (`GET /metrics` in OpenMetrics/Prometheus text format) | **Yes** (`--metrics`) | Basic stats | No native Prometheus | No | No | Partial |
| **Storage I/O auto-tuning** | **Yes** (`layerstream tune` persists `io_threads` & `O_DIRECT` per hardware fingerprint) | Manual CLI flags | Manual CLI flags | Automatic heuristics | Manual GUI sliders | No | Manual NUMA/thread flags |
| **Language SDKs** | Native **Python** (`abi3`), **Node.js** (N-API), **C ABI**, and OpenAI HTTP | HTTP / C++ | HTTP proxy | HTTP / Python / JS | HTTP / JS / Python | Python only | Python / HTTP |

## Where LayerStream Excels

1. **Bounded-memory edge & workstation hardware:** Unlike KTransformers (which assumes 128–512 GB host DRAM) or `llama-server` `mmap` (which triggers OS page-cache thrashing and OOM kills on 8–32 GB machines), LayerStream streams directly from NVMe with `O_DIRECT`/`F_NOCACHE` and double-buffered pinned staging buffers.
2. **True 0 MB idle VRAM handoff:** Isolated worker spawning + idle reaping frees both weights *and* the ~300–524 MiB CUDA/Vulkan primary driver context, making LayerStream safe to co-locate alongside Mesh-LLM's primary models or local training/vision pipelines.
3. **Zero-download inspection & hardware-aware recommendations:** Inspect any local or Hugging Face GGUF (~256 KiB Range request) for MoE, hybrid-SSM, and MTP support, and rank quants against live GPU VRAM and NVMe bandwidth before downloading tens of gigabytes.

## Features Adopted from the Ecosystem

Studying `llama-server`, `llama-swap`, Ollama, LM Studio, and `Mesh-LLM/distill-plugin` highlighted high-value operator ergonomics now built into LayerStream:

- **Svelte 5 Mesh-LLM Web UI (`web-ui/` → `bundle/register-mesh-plugin-ui.js`):** Primary console page with live residency/VRAM cards, registered model list with one-click unload to 0 MB VRAM, interactive HF Quant Advisor & GGUF Inspector, Local Cache Manager, Storage Tuning panel, and live Settings section under Mesh-LLM Integrations.
- **Prometheus `/metrics` endpoint:** Standard scrapeable metrics (`layerstream_model_loaded`, `layerstream_models_registered`, `layerstream_requests_total`, `layerstream_last_decode_tok_s`, `layerstream_last_prompt_tok_s`, `layerstream_last_io_mib_s`, `layerstream_resident_layers`, `layerstream_total_layers`, `layerstream_worker_isolated`) matching `llama-server` / vLLM observability workflows.
- **Local GGUF Cache Manager (`cache_list` / `cache_delete`):** Ollama/LM Studio-style visibility into cached GGUFs and disk usage with safe, containment-checked deletion.
- **Live host status (`plugin_status.v1`) & runtime config schema:** Zero-TOML configuration editing and live idle/loaded/downloading visibility inside the Mesh-LLM host console.

## Candidate Future Roadmap

- **Per-request KV cache slots & prompt-cache persistence across worker restarts:** Save/restore hot system-prompt KV prefixes automatically when an isolated worker re-spawns after idle eviction.
- **Multimodal vision (`mmproj`) streaming:** Stream vision projector weights on demand without holding them resident during text-only turns.
- **Live token/IO sparkline telemetry:** Stream per-step decode tok/s and NVMe bandwidth snapshots during long generations to the Mesh-LLM Web UI.
