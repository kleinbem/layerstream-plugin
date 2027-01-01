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
- **~256 KiB remote header inspection (`inspect`) & quant ranking (`recommend`):** Agents can inspect architecture, MoE expert counts, hybrid-SSM state, and built-in MTP heads — and rank every quantization in a Hugging Face repo for the host's GPU + NVMe — before downloading a single gigabyte.
- **Explicit dry-run tuning (`tune`):** Agents can inspect saved hardware tuning profiles (`mode: "inspect"`) or dry-run I/O scheduling sweeps (`mode: "run", no_save: true`) without modifying host configuration.
- **Self-describing schemas (8 typed operations):** Every operation publishes strict JSON Schema arguments (`schemars`) verified in lockstep against the Web UI contract fixtures (`web-ui/tests/fixtures/rust-contracts.json`).

## Safe Agent Workflow

1. **Orient first:** Call `status` and `check` to inspect live residency (`idle_0mb_vram` vs `loaded`), hardware profile, `O_DIRECT` status, NVMe bandwidth, and registered models.
2. **Pick a quant before downloading:** Call `recommend` with the target Hugging Face repo (and `inspect` on the top candidate to check MoE / MTP / hybrid-SSM metadata).
3. **Tune storage safely:** Call `tune` with `mode: "inspect"` first; preview changes with `mode: "run", no_save: true` before persisting a profile.
4. **Manage NVMe cache safely:** Call `cache_list` before `cache_delete`. Deletion is fail-closed against active models, sibling shards, configured draft models, and path traversal.
5. **Reclaim GPU memory on demand:** Call `unload` to evict and reap any warm isolated worker back to `0 MB` VRAM immediately.

## Read-Only vs. Mutating Operations

| Mode | Operations |
| --- | --- |
| **Read-only** (safe to call freely) | `status`, `check`, `inspect`, `recommend`, `cache_list`, `tune` (`mode: "inspect"`) |
| **Preview / dry-run** | `tune` (`mode: "run", no_save: true`) |
| **Mutating** (explicit operator intent) | `unload`, `tune` (`mode: "run", no_save: false`), `cache_delete` |

## Observability

- **Prometheus metrics:** `GET /metrics` on the coordinator endpoint (derived from `status.endpoint_url`, replacing `/v1` with `/metrics`) exports residency, worker PID, total requests, last decode `tok/s`, streaming I/O `MiB/s`, and pinned-vs-total layers.
- **Mesh-LLM status heartbeats:** `layerstream` publishes `plugin_status.v1` state transitions (`idle_0mb_vram`, `loaded`, `downloading`, `error`) automatically to the host console.
