# layerstream-server

Axum OpenAI-compatible HTTP/SSE server and multi-model GGUF registry for [`layerstream-plugin`](https://github.com/Mesh-LLM/layerstream-plugin).

## Endpoints

| Route | Purpose |
| --- | --- |
| `GET /health` | Liveness and residency status |
| `GET /metrics` | Prometheus text exposition metrics (residency, requests, decode `tok/s`, streaming I/O `MiB/s`, pinned layers) |
| `GET /v1/models` | Lists all registered GGUF models (header-only discovery at 0 MB VRAM) |
| `POST /v1/chat/completions` | OpenAI-compatible chat completions (streaming SSE and non-streaming, tool calls, `response_format` JSON Schema) |
| `POST /v1/completions` | OpenAI-compatible text completions |
| `POST /v1/unload` | Immediately evicts loaded model weights back to 0 MB VRAM |

## Security Boundaries

- When an API key is configured (`--api-key` / `LAYERSTREAM_API_KEY`), `/v1/*` routes enforce constant-time Bearer token verification (`src/routes/auth.rs`).
- Internal coordinator-to-worker requests require a per-spawn random token header (`X-Layerstream-Worker-Token`).

## License

Apache-2.0
