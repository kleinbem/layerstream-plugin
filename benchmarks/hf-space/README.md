---
title: LayerStream Edge LLM Benchmarks
emoji: ⚡
colorFrom: indigo
colorTo: blue
sdk: gradio
sdk_version: 5.31.0
app_file: app.py
pinned: false
license: apache-2.0
mcp_server: true
datasets:
  - kleinbem/layerstream-orin-nano-benchmarks
tags:
  - benchmarks
  - gguf
  - edge-ai
  - jetson
  - llama-cpp
  - layer-streaming
  - moe
  - mcp-server-track
short_description: 5-engine NVMe LLM benchmark explorer & live GGUF MCP server
---

# LayerStream Edge LLM Benchmarks & Live GGUF Fit Estimator (Gradio + MCP)

Interactive Gradio 5 dashboard and native **Model Context Protocol (MCP)** server (`https://kleinbem-layerstream-benchmarks.hf.space/gradio_api/mcp/sse`) running on `cpu-basic` ($0/hr, included with Hugging Face PRO) for **[`layerstream-plugin`](https://github.com/kleinbem/layerstream-plugin)** (`v0.6.3`), backed by the bare-metal NVIDIA Jetson Orin Nano dataset **[`kleinbem/layerstream-orin-nano-benchmarks`](https://huggingface.co/datasets/kleinbem/layerstream-orin-nano-benchmarks)** (**185 runs × 85 columns** across `layerstream-plugin`, stock `llama.cpp`, `colibri v2.2.0`, Hugging Face `accelerate`, and `AirLLM 4.0.0`, plus 26 `layerstream-plugin` tuning runs on a 96 GB RTX PRO 6000 behind the Hardware filter).
