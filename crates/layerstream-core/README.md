# layerstream-core

Zero-patch `llama.cpp` out-of-core layer-streaming inference engine for [`layerstream-plugin`](https://github.com/Mesh-LLM/layerstream-plugin).

## Responsibilities

- **Zero-patch C++23 `llama.cpp` shim (`cpp/`):** loads GGUF models with `no_alloc = true`, binds layers to double-buffered ping-pong GPU slots, synchronizes via a race-free `cb_eval` tensor-pointer hook, and isolates all internal `llama-model.h` access inside `cpp/llama_compat.hpp`.
- **Hybrid residency & speculative verification (`src/engine/`):** auto-sizes VRAM budgets (`--vram-budget-mb auto`), pins early layers `blk.0..R-1`, streams remaining dense layers or active sparse MoE experts via [`gguf-direct-io`](../gguf-direct-io), and supports built-in n-gram, external draft, and MTP speculation.
- **Pure-Rust sampling & structured outputs:** temperature/top-k/top-p/min-p sampling (`src/sampler.rs`), chat/tool/reasoning tag parsing, and GBNF grammar enforcement via [`json-schema-gbnf`](../json-schema-gbnf).
- **Hardware auto-profiles & I/O tuning (`src/profile.rs`, `src/tuning.rs`):** classifies memory tiers, GPU topology (discrete vs unified/UMA), and storage stacks (`nvme`, `dmcrypt`, `macos_nocache`, `win_nobuf`) and persists quality-preserving I/O benchmark profiles.

## Features

| Feature | Purpose |
| --- | --- |
| `vulkan` | Build with Vulkan GPU backend |
| `cuda` | Build with CUDA 13.5+ GPU backend |
| `metal` | Build with Apple Metal GPU backend (macOS 15+ Apple Silicon) |
| `dynamic-backends` | Load GGML GPU/CPU backend shared libraries dynamically at runtime |
| `hf` | Enable Hugging Face Hub resolution via [`hf-gguf`](../hf-gguf) |

Requires `LLAMA_CPP_DIR` pointing at the pinned `ggml-org/llama.cpp` checkout (set automatically inside `nix develop`).

## License

Apache-2.0
