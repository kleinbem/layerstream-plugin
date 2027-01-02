---
pretty_name: "Out-of-Core NVMe Layer Streaming on 8 GB Edge GPU: layerstream-plugin vs. llama.cpp, HF accelerate & AirLLM"
language:
  - en
license: apache-2.0
task_categories:
  - text-generation
tags:
  - llm-inference
  - edge-ai
  - jetson
  - llama-cpp
  - airllm
  - accelerate
  - nvme-streaming
  - moe
  - speculative-decoding
  - benchmark
  - power-efficiency
  - gguf
  - xet
  - mcp
configs:
  - config_name: default
    data_files:
      - split: train
        path: data/train-00000-of-00001.parquet
---

# Out-of-Core NVMe Layer Streaming on an 8 GB Jetson Orin Nano: 5-Engine Hardware Benchmark Dataset

**Source code & latest release (`v0.7.0`):** [github.com/kleinbem/layerstream-plugin](https://github.com/kleinbem/layerstream-plugin) ([`v0.7.0` release](https://github.com/kleinbem/layerstream-plugin/releases/tag/v0.7.0) · [engineering details](https://github.com/kleinbem/layerstream-plugin/blob/main/docs/DETAILS.md)) · **Interactive Gradio + MCP Explorer:** [kleinbem/layerstream-benchmarks Space](https://huggingface.co/spaces/kleinbem/layerstream-benchmarks) · **Collection:** [LayerStream Edge LLM Collection](https://huggingface.co/collections/kleinbem/layerstream-edge-out-of-core-llm-benchmarks-6b00a3f994c2e1c552883a46)

> **Latest release (`v0.7.0`):** ships the unified `layerstream` binary, a native Mesh-LLM v3 Svelte 5 console Web UI (`13` typed plugin/MCP ops, live HF GGUF search, Quant Advisor, Cache Manager, I/O Tuning, Quick Smoke Test with thinking-mode controls, and Prometheus `/metrics`), attach mode (`--url`), and `exclusive_gpu` 0 MB idle VRAM handoff. The latest bare-metal Orin Nano benchmark round in this dataset (`round12_v063`) was recorded on `0.6.2`/`v0.6.3` (same core streaming engine).

Reproducible benchmark dataset (**211 normalized runs, 88 columns** in Parquet + JSON + JSONL, plus reproduction scripts in `scripts/`). **185 bare-metal runs** compare **five** inference approaches on an **8 GB NVIDIA Jetson Orin Nano** running oversized dense and sparse MoE models (**7B MoE, 14B at 8.37 GiB, 30B-A3B MoE at 17.3 GiB, and 32B at 18.49 GiB — 2.53× total system RAM**):

1. **`layerstream-plugin`** (`163` rows across iterative tuning rounds R2–R12: R2–R8 on `v0.1.0`, R9 on `v0.2.1`, R10–R11 on `v0.6.0`/`v0.6.1`, **R12 (`round12_v063`) recorded on `0.6.2` (`acf86059d73b`, tagged `v0.6.3` without engine code changes)** built with **CUDA 13.4 + GCC 16.2 + C++23 + `llama.cpp 1.1.0`**; `0.6.2`/`v0.6.3` restores the 2 GiB Edge MoE expert cache cap, adds a pure-Rust `cargo xtask bench-round` + `zram` physical-memory preflight guard, and shrinks the `aarch64` CUDA wheel to `73.13 MiB` — setting all-time clean-host records across `OLMoE-1B-7B` at **`15.077 tok/s`** (`1.04 J/tok`, `100%` cache hit, `0 MiB` swap), `Qwen2.5-14B b5400` at **`4.873 tok/s`** (`code_edit`, `3.49 J/tok`, `+267.0 MiB` swap delta), **`1.702 tok/s`** (`open_ended`, `-0.5 MiB` swap), and **`0.987 tok/s`** (`prompt_heavy`, `+100.6%`, `0.0 MiB` swap), `Qwen3-30B-A3B` at **`1.662 tok/s`** (`9.09 J/tok`, `0 MiB` swap), and `Qwen2.5-32B` at **`1.588 tok/s`** `code_edit` and **`0.381 tok/s`** `prompt_heavy` (`+24.5%`)) — Native Rust + stock unpatched `llama.cpp` with page-aligned `O_DIRECT → cudaHostAlloc` async ping-pong GPU streaming, auto-sized hybrid partial-residency, sparse MoE active-expert streaming + scan-resistant TinyLFU hot-expert RAM cache, and speculative verification (n-gram, external draft, and built-in MTP).
2. **Stock `llama.cpp`** (`0693dbfb`, CUDA `sm_87`, `12` rows) — Standard `mmap` + `-ngl` / `-ot exps=CPU` partial offload (also representing the underlying GGUF runtime used by Ollama and LM Studio).
3. **Hugging Face `accelerate`** (`transformers 5.23.0 + bitsandbytes 0.50.2`, `1` row) — `device_map="auto"` + `offload_folder` + 4-bit NF4 disk offloading.
4. **`AirLLM 4.0.0`** (`torch 2.14.1+cu126`, `bitsandbytes 0.50.2`, `transformers 5.23.0`, `4` rows) — Python layer-by-layer sharded streaming (`4bit` & `BF16`).
5. **`JustVugg/colibri` (`v2.2.0`)** (`5` rows) — Pure-C hierarchical MoE streaming engine (`c/olmoe` & `c/qwen36` with `CUDA=1 sm_87`, `--mode link` directly on the same GGUFs).

Every Orin row was measured directly on bare metal with `VmHWM` peak RSS, `/proc/meminfo` page-cache & swap deltas, kernel `pread_mib_s` I/O telemetry (Round 8), and **Jetson INA3221 hardware power-rail telemetry (`idle_watts`, `avg_watts`, `net_watts`, gross & net `J/tok`)**. Both wins and honest losses/limitations are reported transparently. The other 26 rows are `layerstream-plugin` tuning runs on a 96 GB RTX PRO 6000 in a Colab VM, without power or memory telemetry (section 5).

---

## Hardware & Environment

| Property | Value |
|---|---|
| **Device** | NVIDIA Jetson Orin Nano (`aarch64`, 6× Cortex-A78AE @ 1.728 GHz `performance`) |
| **Memory** | 7.3 GiB usable unified LPDDR5 (68 GB/s), Ampere 1024-core GPU (`sm_87` @ 1,020 MHz) |
| **Storage** | Crucial T500 PCIe NVMe SSD behind **LUKS2 `dm-crypt` (AES-XTS)** (`ext4` on LVM) |
| **OS / Stack** | NixOS 26.11 (`aarch64-linux`), JetPack 6.2 / CUDA 12.6, INA3221 `hwmon` `VDD_IN` rail (`~7.7–8.1 W` idle) |
| **Models** | `Qwen2.5-14B-Instruct` (`Q4_K_M` 8.37 GiB GGUF vs. HF safetensors `4bit`/`BF16`), `Qwen2.5-32B-Instruct-Q4_K_M` (18.49 GiB GGUF), `OLMoE-1B-7B-0125-Instruct-Q2_K` (2.5 GiB, 64 experts), `Qwen3-30B-A3B-Q4_K_M` (17.3 GiB, 128 experts), plus `Qwen2.5-0.5B` / `1.5B` & `Qwen3-0.6B` draft models |

### Standardized Workloads (Exact Same Prompts Across Engines)
1. **`prompt_heavy`** (`340` prompt tokens → `32` generated tokens): Systems-architecture summarization.
2. **`code_edit`** (`106–113` prompt tokens → `48` generated tokens): Verbatim Rust struct edit (high structural overlap).
3. **`open_ended`** (`31` prompt tokens → `48` generated tokens): Technical explanation from scratch (unconstrained prose).
4. **`multi_turn_prefix_reuse`** (`1,377` Turn-1 tokens → `1,414` Turn-2 tokens): Multi-turn KV prefix reuse latency test.

---

## 1. Headline 4-Engine Comparison (`Qwen2.5-14B-Instruct`, 8.37 GiB on 7.3 GiB Orin Nano)

*Round 8 (`v0.1.0`) rows report median across `--reps 3` with `--warmup`, exact `pread_mib_s`, live `swap_delta_mib`, and gross / net `J/tok` (subtracting measured idle board watts).*

| Engine & Configuration | Workload | `R` | Load | TTFT | Decode (`tok/s`) | `pread` BW | Peak RSS | Swap $\Delta$ | Power (Idle) | Gross / Net `J/tok` |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Stock `llama.cpp`** (`-ngl 12`/`18`, `-b 512`)* | all 3 | — | — | OOM | `error_rc_1` | — | 5,978 MiB | +3,711 MiB | 9.9 W (8.0 W) | — |
| **Stock `llama.cpp`** (`-ngl 0 -dev none -b 512`)* | `open_ended` | — | — | >300 s | `timeout` | — | 6,110 MiB | +363 MiB | 10.6 W (7.9 W) | — |
| **HF `accelerate`** (`4-bit NF4` disk offload)† | `open_ended` | — | 144.0 s | >156 s | `timeout_300s` | — | — | — | — | — |
| **AirLLM 4.0.0** (`4bit`, cold first-run)‡ | `prompt_heavy` | — | 365.53 s | 32.09 s | 0.032 *(32 tok)* | — | 5,391 MiB | — | — | — |
| **AirLLM 4.0.0** (`4bit`, warm shards)‡ | `code_edit` | — | 2.55 s | 33.37 s | 0.033 *(8 tok)* | — | 3,536 MiB | — | 9.30 W | 288.2 / — |
| **AirLLM 4.0.0** (`4bit`, warm shards)‡ | `open_ended` | — | 2.57 s | 32.86 s | 0.033 *(8 tok)* | — | 3,531 MiB | — | 9.33 W | 287.1 / — |
| **AirLLM 4.0.0** (`BF16`, `prefetching=True`)‡ | `open_ended` | — | 81.81 s | 45.41 s | 0.023 *(4 tok)* | — | 5,218 MiB | — | 9.31 W | 412.4 / — |
| **`layerstream` R8** (`R=0` pure stream, `reps=2`) | `open_ended` | 0/48 | 2.99 s | 5.97 s | **0.174** *(16 tok)* | 1,427 MiB/s | **2,458 MiB** | **-3.0 MiB** | 10.37 W (7.71 W) | 59.75 / 15.33 |
| **`layerstream` R8** (`auto` + `0.5B`, `reps=3`) | `prompt_heavy` | 4/48 | 4.94 s | 4.47 s | **0.760** *(0.755–0.760)* | 2,796 MiB/s | 3,709 MiB | **-0.3 MiB** | 13.21 W (7.77 W) | 18.69 / 7.69 |
| **`layerstream` R8** (`auto` + `0.5B`, `reps=3`) | `open_ended` | 4/48 | 4.94 s | 2.95 s | **1.578** *(1.564–1.582)* | 2,794 MiB/s | 3,716 MiB | **0.0 MiB** | 12.84 W (7.77 W) | 8.75 / 3.45 |
| **`layerstream` R8** (`auto` + `0.5B`, `reps=3`) | `code_edit` | 4/48 | 4.94 s | 3.26 s | **3.158** *(2.244–3.159)* | 2,800 MiB/s | 3,714 MiB | **-0.3 MiB** | 12.88 W (7.77 W) | 4.87 / 1.93 |
| **`layerstream` R8** (`b5400` + `0.5B`, `reps=3`) | `prompt_heavy` | 7/48 | 4.58 s | 4.24 s | **0.824** *(0.817–0.827)* | **2,924 MiB/s** | 4,171 MiB | **0.0 MiB** | 13.29 W (7.70 W) | 17.51 / 7.37 |
| **`layerstream` R8** (`b5400` + `0.5B`, `reps=3`) | `open_ended` | 7/48 | 4.58 s | **2.74 s** | **1.699** *(1.685–1.713)* | **2,932 MiB/s** | 4,178 MiB | **0.0 MiB** | 13.29 W (7.70 W) | 8.42 / 3.54 |
| **`layerstream` R8** (`b5400` + `0.5B`, `reps=3`) | `code_edit` | 7/48 | 4.58 s | 3.01 s | **3.405** *(3.284–3.414)* | **2,961 MiB/s** | 4,176 MiB | **0.0 MiB** | 13.16 W (7.70 W) | **4.61 / 1.91** |
| **`layerstream` R6** (`R=20` + `0.5B`, max `R`) | `code_edit` | 20/48 | 6.75 s | 2.31 s | **5.974** *(open: 2.109)* | — | 6,153 MiB | — | 12.89 W | 2.73 / — |

- \*Stock `llama.cpp` also represents the underlying GGUF runtime used by Ollama and LM Studio.
- †HF `accelerate` and ‡AirLLM 4.0.0 ran in the same `torch 2.14.1+cu126` Python venv (which emits a Jetson `CC 8.7` unsupported-build warning). AirLLM warm runs generated `8` tokens (`BF16`: `4` tokens) vs. `48` tokens for `layerstream-plugin`, and AirLLM uses `bnb 4-bit` (`36.8 GiB` total disk footprint including HF cache + shards) vs. `GGUF Q4_K_M` (`8.37 GiB` single file, zero conversion).
- **Multi-turn KV prefix reuse (`r8_14b_auto_draft05b_multiturn`):** Turn 1 (`1,377` tokens) `14.877 s` → Turn 2 (`1,414` tokens) **`2.993 s`** (**`4.97×` faster**).

---

## 2. Running a 32B Model (`18.49 GiB`, 2.53× Total System RAM) on 7.3 GiB Orin Nano

| Engine & Mode (`Qwen2.5-32B-Instruct-Q4_K_M`) | Workload | `R` | Load | TTFT | Decode (`tok/s`) | `pread` BW | Peak RSS | Swap $\Delta$ | Gross / Net `J/tok` |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| **Stock `llama.cpp`** (`-ngl 10`) | `open_ended` | — | — | >300 s | `timeout` | — | 5,715 MiB | **+17,243 MiB** | — |
| **`layerstream` R6** (`R=0`, 0 draft) | `prompt_heavy` | 0/64 | **2.14 s** | 14.48 s | **0.094** *(559.7 GiB read)* | — | **2,957 MiB** | — | 119.1 / — |
| **`layerstream` R8** (`b5400` + `0.5B`, `reps=2`) | `prompt_heavy` | 2/64 | 3.76 s | 18.01 s | **0.171** *(0.156–0.185)* | 1,229 MiB/s | 4,109 MiB | **0.0 MiB** | 64.13 / 14.21 |
| **`layerstream` R8** (`b5400` + `0.5B`, `reps=2`) | `open_ended` | 2/64 | 3.76 s | 16.56 s | **0.304** *(0.304–0.304)* | 1,311 MiB/s | 4,115 MiB | **0.0 MiB** | 36.61 / 8.30 |
| **`layerstream` R8** (`b5400` + `0.5B`, `reps=2`) | `code_edit` | 2/64 | 3.76 s | 14.70 s | **0.840** *(0.838–0.841)* | 1,338 MiB/s | 4,113 MiB | **-0.5 MiB** | 15.51 / 3.82 |
| **`layerstream` R6** (`b5600` + `0.5B`, clean RAM) | `code_edit` | 6/64 | 6.84 s | 8.42 s | **0.944** *(open: 0.506)* | — | 5,294 MiB | — | 14.3 / — |

*(Note: `573,082 MiB` read in `r6_32b_stream_r0` equals **`559.7 GiB`**.)*

---

## 3. Sparse MoE Benchmarks (`OLMoE-1B-7B` & `Qwen3-30B-A3B`)

| Model & Engine | Workload | `R` | Load | TTFT | Decode (`tok/s`) | Cache Hit | `pread` BW | Peak RSS | Swap $\Delta$ | Gross / Net `J/tok` |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **OLMoE-1B-7B** (`Q2_K`) — `layerstream` full-layer | `open_ended` | 0/16 | 0.51 s | 1.45 s | 0.763 | — | 1,943 MiB/s | 1,312 MiB | -2.0 MiB | 14.34 / 4.01 |
| **OLMoE-1B-7B** (`Q2_K`) — `layerstream` **sparse + TinyLFU** | `prompt_heavy` | 0/16 | 0.68 s | 2.08 s | **13.667** *(13.65–13.92)* | **100%** | 1,405 MiB/s | 2,921 MiB | **0.0 MiB** | **1.67 / 0.57** |
| **OLMoE-1B-7B** (`Q2_K`) — `layerstream` **sparse + TinyLFU** | `code_edit` | 0/16 | 0.68 s | 1.87 s | **13.054** *(12.45–13.24)* | **99.3%** | 1,269 MiB/s | 2,953 MiB | **0.0 MiB** | **1.44 / 0.51** |
| **OLMoE-1B-7B** (`Q2_K`) — `layerstream` **sparse + TinyLFU** | `open_ended` | 0/16 | 0.68 s | 1.72 s | **12.047** *(11.45–12.51)* | **98.0%** | 1,168 MiB/s | 2,971 MiB | **0.0 MiB** | **1.40 / 0.45** |
| **OLMoE-1B-7B** (`Q2_K`) — `layerstream` **sparse + TinyLFU (`v0.2.1`)** | `open_ended` | 0/16 | 0.80 s | 2.07 s | **12.535** *(11.78–12.69)* | **98.1%** | 1,032 MiB/s | 3,097 MiB | **0.0 MiB** | **1.44 / 0.49** |
| **Qwen3-30B-A3B** (`17.3 GiB`) — Stock `llama.cpp` GPU MoE | `open_ended` | — | — | OOM | `error_rc_1` | — | — | 6,014 MiB | +12,342 MiB | — |
| **Qwen3-30B-A3B** (`17.3 GiB`) — Stock `llama.cpp` **CPU `mmap`** | `open_ended` | — | 25.34 s | 17.37 s | 1.270 | OS cache | — | 6,071 MiB | +248 MiB | 15.26 / — |
| **Qwen3-30B-A3B** (`17.3 GiB`) — `layerstream` R8 (`v0.1.0`) + `0.6B` | `open_ended` | 0/48 | 3.26 s | 11.24 s | 0.317 *(0.233–0.400)* | 23.3% | 708 MiB/s | 3,969 MiB | 0.0 MiB | 32.98 / 3.21 |
| **Qwen3-30B-A3B** (`17.3 GiB`) — `layerstream` R8 (`v0.1.0`) + `0.6B` | `code_edit` | 0/48 | 33.06 s | 13.60 s | 0.113 *(0.066–0.159)* | 16.0% | 267 MiB/s | 3,974 MiB | -2.0 MiB | 89.98 / 5.21 |
| **OLMoE-1B-7B** (`Q2_K`) — `layerstream` **R11 (`v0.6.1`, all-GPU)** | `open_ended` | 0/16 | 0.79 s | **0.92 s** | **15.092** *(4.15× vs colibri)* | **98%+** | 2,824 MiB/s | 3,390 MiB | **0.0 MiB** | **1.02 / —** |
| **OLMoE-1B-7B** (`Q2_K`) — `layerstream` **R11 (`v0.6.1`, all-GPU)** | `code_edit` | 0/16 | 0.79 s | **1.02 s** | **15.072** *(4.17× vs colibri)* | **99%+** | 2,807 MiB/s | 3,314 MiB | **0.0 MiB** | **1.13 / —** |
| **OLMoE-1B-7B** (`Q2_K`) — **`colibri v2.2.0`** (`c/olmoe`) | `open_ended` | — | 0.54 s | 2.69 s | 3.637 *(code: 3.611)* | 64/64 | — | **2,644 MiB** | **0.0 MiB** | — |
| **Qwen3-30B-A3B** (`17.3 GiB`) — `layerstream` **R11 (`v0.6.1`) + `0.6B`** | **`open_ended`** | 0/48 | **3.82 s** | **7.02 s** | **1.621** *(2.49× vs colibri, wins!)* | — | 1,577 MiB/s | 4,169 MiB | **0 MiB** | **9.47 / —** |
| **Qwen3-30B-A3B** (`17.3 GiB`) — **`colibri v2.2.0`** (`c/qwen36`) | `open_ended` | — | 3.55 s | 23.45 s | 0.650 *(code: 0.648)* | 8/128 | — | **2,319 MiB** | **0.0 MiB** | — |
| **Qwen3-30B-A3B** (`17.3 GiB`) — `layerstream` **R9 (`v0.2.1`) + `0.6B`** | **`open_ended`** | 0/48 | **3.59 s** | **12.13 s** | **1.446** *(1.431–1.461)* | 5.8% | **1,266 MiB/s** | **4,045 MiB** | +4.4 MiB | **11.55 / 3.29** |
| **Qwen3-30B-A3B** (`17.3 GiB`) — `layerstream` **R9 (`v0.2.1`) + `0.6B`** | **`code_edit`** | 0/48 | **3.44 s** | **12.21 s** | **0.948** *(0.940–0.956, 8.4×)* | 9.2% | **1,261 MiB/s** | **4,091 MiB** | +6.6 MiB | **15.92 / 4.77** |

---

## 4. Honest Trade-Offs & Limitations

- **`Qwen3-30B-A3B` Tegra NVMe stall (resolved in `v0.2.1`):** On `v0.1.0` (Round 8), stock `llama.cpp` CPU `mmap` (`1.270 tok/s`, `6,071 MiB` RSS, `+248 MiB` swap) beat `layerstream-plugin` (`0.317` / `0.113 tok/s`) because single-threaded small random `O_DIRECT` slices triggered 30-second Tegra PCIe/NVMe IRQ timeouts (`nvme1: I/O tag ... timeout, completion polled`) and the 25% full-layer threshold bypassed `expert_cache` on speculative sweeps. In `v0.2.1` (Round 9), switching Linux sparse MoE slices to parallel `POSIX_FADV_RANDOM` + immediate `POSIX_FADV_DONTNEED` reads (`6` threads, zero-copy single-slice `pread`, `-7.6 MiB` page-cache delta, `0` NVMe timeouts) and raising the full-layer threshold to 50% lifted `Qwen3-30B-A3B` to **`1.446 tok/s`** (`open_ended`, **4.56× faster**, beating stock `llama.cpp` CPU `mmap` with 2 GiB less RSS and 24% lower gross `J/tok`) and **`0.948 tok/s`** (`code_edit`, **8.39× faster**) — measured even with Frigate NVR active on `orin-nano`.
- **Jetson CUDA `uma_zero_copy=false`:** Upstream `llama.cpp` disabled `CUDA_Host` unified memory on Jetson in merged PR `ggml-org/llama.cpp#16308` (closing `ggml-org/llama.cpp#15034`, with no active upstream re-enablement PR yet). All Jetson CUDA rows in this dataset (measured on stock `llama.cpp` `0693dbfb` and `layerstream-plugin` builds through R12 `llama.cpp 1.1.0`) therefore keep `uma_zero_copy: false` and `is_unified_memory: true` by default, using pinned `cudaHostAlloc` + `cudaMemcpyAsync` instead of host-mapped device memory.
- **Post-eviction CUDA driver context (resolved in `v0.2.0`):** In `v0.1.0` (and `v0.2.0 --in-process`), after serving and idle eviction all model/KV/slot buffers were freed while CUDA's primary runtime context retained `~230–325 MiB` (`524 MiB` total process RSS on Jetson Orin Nano). In `v0.2.0`, GPU inference runs by default inside an on-demand `layerstream _worker` subprocess that is reaped on idle timeout or `POST /v1/unload`, reclaiming **100% of VRAM/UMA and CUDA driver contexts** (verified on bare-metal Orin Nano CUDA `14B + 0.5B`: **`524 MiB` → `33.1 MiB` VmRSS / `24.5 MiB` `RssAnon`, `0` children** after eviction).
- **Host `dm-crypt` bandwidth variance & workqueue tuning:** On `orin-nano` (6-core Cortex-A78AE), keeping default `dm-crypt` `kcryptd` workqueues ON spreads AES-XTS decryption across all 6 cores (`2,794–2,987 MiB/s` under clean memory conditions), whereas enabling `no-read-workqueue` bottlenecks decryption onto 1–2 NVMe IRQ/softirq cores (`1,535–2,076 MiB/s`, **`-33%`** slower). Under `zram` pressure (`r8_14b_*_temp07`, `r8_32b_*`), throughput drops to `1,025–1,338 MiB/s`; every Round 8+ row records exact `pread_mib_s` alongside throughput so bandwidth effects are never hidden.
- **Single-sweep latency floor on dense `R=0`:** Without hybrid residency or speculation, dense NVMe streaming is strictly bounded by `model_size / nvme_bw` (`~0.17–0.19 tok/s` on 14B, `~0.094 tok/s` on 32B).

---

## 5. Large Discrete GPU: RTX PRO 6000 Blackwell 96 GB (Colab G4)

26 rows (`hardware_id = colab-g4-rtx-pro-6000-96gb-cuda`, round `g4_rtx_pro_6000_v064`, workload `long_prompt_3k`), used to tune the discrete-GPU profile in [PR #142](https://github.com/kleinbem/layerstream-plugin/pull/142). Each row has the same ~3k-token prompt at temperature 0. The wheel rows come from `layerstream` `v0.6.4`. The branch rows come from a source build of #142 (Nix `.#cuda`, host driver 580.82.07).

**Caveat:** the Colab VM has 176 GB RAM, so GGUF reads for streamed layers mostly hit the page cache. Decode and prefill rates here are not disk-bound and don't compare with the Orin NVMe rows. The Space shows these rows when the Hardware filter is set to `colab-g4-rtx-pro-6000-96gb-cuda` or `all`.

| Model | Setting | Resident layers | Decode (`tok/s`) | Prefill (`tok/s`) |
|---|---|---:|---:|---:|
| `Qwen2.5-72B` Q4_K_M | 24 GB budget, batch 512 → 1024 | 37 → 37 | 0.86 → 0.87 | 249 → 437 |
| `Qwen2.5-72B` Q4_K_M | fully resident, batch 512 | 80 | 35.0 | 1,779 |
| `Qwen3-235B-A22B` Q4_K_M | budget 58 / 70 / 82 GB | 35 / 44 / 52 | 2.12 / 2.58 / 3.31 | 126 / 156 / 205 |
| `Qwen3-235B-A22B` Q4_K_M | #142 branch, old vs. new auto budget (82 → 92.6 GB) | 52 → 59 | 3.67 → 4.68 | — |
| `Qwen3-235B-A22B` Q4_K_M | `moe_active_streaming=False` | 52 | 0.28 | 81 |

The active-streaming `Qwen3-235B` wheel rows (`moe_active_streaming = true`) are warm-only: the first rep ran cold (140 GB of model pages and the expert cache not yet warm) and is left out (`warmup = true`, `reps = 2`). The `moe_active_streaming = False` control row (`warmup = false`, `reps = 2`) disables the expert cache and retained both repetitions, executed later in `sweep2` after the 140 GB GGUF was already warm in the VM page cache (`load_time_s = 54.4 s` vs. `1793.0 s` cold, `0.27–0.29 tok/s`). Prefill is missing from the branch rows because the server reused the cached prompt across reps. The 72B fully-resident rows from the first sweep are left out: a rerun with alternating order didn't reproduce them.

---

## 6. Dataset Schema (88 Columns), Data Studio SQL & Reproduction

Each of the **211 rows** (185 Orin Nano, 26 Colab G4) in `data/train-00000-of-00001.parquet` (`benchmarks.json`, `benchmarks.jsonl`) includes:
`round`, `source_file`, `hardware`, `hardware_id`, `engine`, `engine_version`, `git_rev`, `backend_name`, `mode`, `status`, `model`, `draft_model`, `workload`, `chat_template_applied`, `warmup`, `reps`, `temperature`, `seed`, `threads`, `ngl`, `extra_args`, `max_memory`, `kv_cache_type`, `vram_budget_auto`, `vram_budget_mb`, `prompt_tokens`, `completion_tokens`, `load_time_s`, `ttft_s`, `ttft_s_min`, `ttft_s_max`, `decode_time_s`, `total_time_s`, `decode_tok_per_s`, `decode_tok_per_s_min`, `decode_tok_per_s_max`, `prefill_tok_per_s`, `n_batch`, `total_tok_per_s`, `total_tok_per_s_min`, `total_tok_per_s_max`, `sweeps`, `drafted_tokens`, `accepted_tokens`, `draft_acceptance_rate`, `tokens_per_sweep`, `mtp_layers`, `rs_rollback_max`, `resident_layers`, `streamed_layers`, `n_layers`, `resident_mib`, `slot_mib`, `expert_slot_mib`, `io_mib_read`, `pread_mib_s`, `effective_io_mib_s`, `expert_cache_hits`, `expert_cache_misses`, `expert_cache_hit_rate`, `expert_cache_mib_saved`, `moe_layers`, `moe_active_streaming`, `uma_zero_copy`, `is_unified_memory`, `direct_io_active`, `peak_rss_mib`, `current_rss_mib`, `mem_avail_before_mib`, `mem_avail_after_mib`, `swap_used_before_mib`, `swap_delta_mib`, `dirty_swap_override`, `cuda_max_allocated_mib`, `page_cache_delta_mib`, `page_cache_delta_since_start_mib`, `idle_watts`, `avg_watts`, `net_watts`, `joules_per_tok`, `net_joules_per_tok`, `turn1_prompt_tokens`, `turn1_ttft_s`, `turn2_prompt_tokens`, `turn2_ttft_s`, `ttft_speedup_x`, `notes`, `output_preview`.

### Instant Query via Hugging Face Data Studio / DuckDB / Polars

```sql
-- Paste directly into Hugging Face Data Studio or DuckDB CLI:
SELECT round, engine, model, workload,
       ROUND(decode_tok_per_s, 3) AS tok_s,
       ROUND(peak_rss_mib, 0) AS rss_mib,
       ROUND(joules_per_tok, 2) AS j_per_tok
FROM 'hf://datasets/kleinbem/layerstream-orin-nano-benchmarks/data/train-00000-of-00001.parquet'
WHERE round = 'round12_v063'
ORDER BY decode_tok_per_s DESC;
```

```python
import polars as pl

df = pl.read_parquet(
    "hf://datasets/kleinbem/layerstream-orin-nano-benchmarks/data/train-00000-of-00001.parquet"
)
print(
    df.filter(pl.col("round") == "round12_v063").select(
        "model", "workload", "decode_tok_per_s", "joules_per_tok"
    )
)
```

### Bare-Metal Reproduction

```bash
# Reproduce full clean-host Round 12 suite into a fresh output directory outside benchmarks/results (includes physical zram guard)
cargo xtask bench-round --bench target/release/examples/bench --models-dir /mnt/models --out-dir /tmp/round12_repro --round r12
cargo run --release -p layerstream-core --example bench --features cuda -- \
  --model Qwen2.5-14B-Instruct-Q4_K_M.gguf \
  --draft-model qwen2.5-0.5b-instruct-q4_k_m.gguf \
  --vram-budget-mb auto --kv-cache-type q8_0 --threads 4 --warmup --reps 3 --multi-turn

# Reproduce stock llama.cpp competitor baseline
python3 benchmarks/bench_llama_cpp.py \
  --bin ./llama-completion --model Qwen2.5-14B-Instruct-Q4_K_M.gguf \
  --ngl 12 --extra-arg=-b --extra-arg 512 --extra-arg=-ub --extra-arg 512

# Reproduce HF accelerate baseline (300s wall timeout; runner only emits JSON after the loop completes,
# so a `timeout 300` exit status 124 records the timed-out baseline)
timeout 300 python3 benchmarks/bench_accelerate.py \
  --model Qwen/Qwen2.5-14B-Instruct --offload-dir ./accel-offload \
  --gpu-max-mem 3GiB --cpu-max-mem 1GiB \
  --workload open_ended --max-tokens 16

# Reproduce AirLLM 4.0.0 warm baseline (separate runs reusing existing shards with 8 generated tokens)
python3 benchmarks/bench_airllm.py \
  --model Qwen/Qwen2.5-14B-Instruct --compression 4bit \
  --layer-shards-dir ./airllm-shards --workload open_ended --max-tokens 8
python3 benchmarks/bench_airllm.py \
  --model Qwen/Qwen2.5-14B-Instruct --compression 4bit \
  --layer-shards-dir ./airllm-shards --workload code_edit --max-tokens 8

# Regenerate normalized JSON / JSONL / Parquet dataset (requires pyarrow)
python3 benchmarks/export_hf_dataset.py \
  --results-dir benchmarks/results --out-dir benchmarks/hf-dataset --require-parquet
```
