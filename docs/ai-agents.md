# Using `layerstream` with AI Agents

`layerstream` is built for tool-calling AI agents (Mesh-LLM chat, Claude, Goose, OpenCode, Cursor, Antigravity) over Mesh-LLM v3 MCP operations, `mesh-llm plugins call`, and the standalone CLI.

## Connecting an Agent

1. **Install the plugin in Mesh-LLM:**
   ```bash
   mesh-llm plugins install Mesh-LLM/layerstream-plugin
   ```
2. **Install the portable agent skill** (bundled in every `v0.7.0+` release archive under `skills/layerstream/SKILL.md`):
   ```bash
   mesh-llm skills install layerstream
   ```
3. **Call operations directly from the CLI or MCP client:**
   ```bash
   mesh-llm plugins call layerstream status
   mesh-llm plugins call layerstream check
   ```

## Built-In AI Ergonomics

- **Zero-VRAM discovery:** Startup parses only GGUF headers (~20–50 ms, `0 MB` VRAM). Agents can inspect registered models, hardware capability profiles, and cached files without touching the GPU.
- **Live Hugging Face GGUF discovery (`search_hf`), ~256 KiB remote header inspection (`inspect`), & quant ranking (`recommend`):** Agents can search public GGUF repositories without forwarding credentials, inspect architecture, MoE expert counts, hybrid-SSM state, and built-in MTP heads — and rank every quantization for the host's GPU + NVMe — before downloading a single gigabyte.
- **Explicit dry-run tuning (`tune`):** Agents can inspect saved hardware tuning profiles (`mode: "inspect"`) or dry-run I/O scheduling sweeps (`mode: "run", no_save: true`) without modifying host configuration.
- **Self-describing schemas (13 typed operations):** Every operation publishes strict JSON Schema arguments (`schemars`) verified in lockstep against the Web UI contract fixtures (`web-ui/tests/fixtures/rust-contracts.json`).

## Safe Agent Workflow

1. **Orient first:** Call `status`, `check`, and `metrics` to inspect live residency (`idle_0mb_vram` vs `loaded`), hardware profile, `O_DIRECT` status, NVMe bandwidth, Prometheus counters, and registered models.
2. **Search and pick a quant before downloading:** Call `search_hf` to find GGUF repos, then `recommend` (and `inspect` on the top candidate to check MoE / MTP / hybrid-SSM metadata).
3. **Pull, activate, and verify:** Call `pull` to download into `cache_dir`, `register_cached` to activate a cached GGUF at runtime (0 MB idle VRAM), and `smoke_test` to verify live generation and streaming telemetry.
4. **Tune storage safely:** Call `tune` with `mode: "inspect"` first; preview changes with `mode: "run", no_save: true` before persisting a profile.
5. **Manage NVMe cache safely:** Call `cache_list` before `cache_delete`. Both `cache_delete` and `register_cached` are fail-closed against path traversal, symlinks, and non-GGUF paths (`cache_delete` also guards active models, sibling shards, and configured draft models).
6. **Reclaim GPU memory on demand:** Call `unload` to evict and reap any warm isolated worker back to `0 MB` VRAM immediately.

## Read-Only vs. Mutating Operations

| Mode | Operations |
| --- | --- |
| **Read-only** (safe to call freely) | `status`, `check`, `metrics`, `search_hf`, `inspect`, `recommend`, `cache_list`, `tune` (`mode: "inspect"`) |
| **Preview / bounded test** | `tune` (`mode: "run", no_save: true`), `smoke_test` |
| **Mutating** (explicit operator intent) | `pull`, `register_cached`, `unload`, `tune` (`mode: "run", no_save: false`), `cache_delete` |

## Observability

- **Prometheus metrics:** Both the `metrics` plugin operation and `GET /metrics` on the coordinator endpoint (derived from `status.endpoint_url`, replacing `/v1` with `/metrics`) export residency, worker PID, total requests, last decode `tok/s`, streaming I/O `MiB/s`, and pinned-vs-total layers.
- **Mesh-LLM status heartbeats:** `layerstream` publishes `plugin_status.v1` state transitions (`idle_0mb_vram`, `loaded`, `downloading`, `error`) automatically to the host console.
