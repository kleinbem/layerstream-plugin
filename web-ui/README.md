# layerstream Web UI

Mesh-LLM v3 console Web UI for [`layerstream-plugin`](https://github.com/Mesh-LLM/layerstream-plugin), built with **Svelte 5** (runes mode), TypeScript, Vite, and Vitest.

Compiles into the single self-contained ES module [`../bundle/register-mesh-plugin-ui.js`](../bundle/register-mesh-plugin-ui.js), which `mesh-llm >= 0.80.0` mounts at:

- **Primary page:** `/plugins/layerstream/streaming` (`LayerStreamPage.svelte`)
- **Settings section:** Settings -> Integrations -> **LayerStream Settings** (`SettingsSection.svelte`)
- **Host Logs contribution:** `logs_request` slot (`LogsStreamingContribution.svelte`)

## Development & Verification

Requires Node.js `>= 22`.

```bash
cd web-ui
npm ci
npm run check   # svelte-check + scripts/check-ui-tokens.mjs
npm test        # Vitest unit & component suite (Testing Library + jsdom)
npm run build   # emits ../bundle/register-mesh-plugin-ui.js
```

CI (`CI / Web UI (Svelte)` and `Release / Verify Web UI bundle`) runs `npm audit --audit-level=high`, `npm run check`, `npm test`, `npm run build`, and `git diff --exit-code ../bundle/register-mesh-plugin-ui.js` to ensure the committed bundle never drifts from `web-ui/src/`.

## Contract Lockstep

TypeScript DTOs in [`src/lib/api.ts`](src/lib/api.ts) stay locked to Rust operation payloads in [`crates/layerstream-plugin/src/mesh_adapter/`](../crates/layerstream-plugin/src/mesh_adapter/) via [`tests/fixtures/rust-contracts.json`](tests/fixtures/rust-contracts.json):

- Rust verifies recursive JSON object/array shapes against `rust-contracts.json` in `web_ui_contract_fixture_matches_rust_dto_shapes`.
- Vitest verifies TypeScript assignability and helper behavior against the same fixture in [`src/lib/api.test.ts`](src/lib/api.test.ts).

## Live Preview in `mesh-llm`

1. Build the plugin binary and UI bundle (`cargo build -p layerstream-plugin --bin layerstream` and `cd web-ui && npm run build`).
2. Package a local preview archive containing `layerstream`, `plugin.toml`, `plugin-manifest.json` (`./layerstream --print-package-manifest`), `bundle/`, and `skills/`.
3. Install into a test `mesh-llm` home and start the console:

```bash
mesh-llm plugins install --archive layerstream-preview.tar.gz --name layerstream --version 0.7.0
mesh-llm client --console 3131 --port 9337
# Open http://127.0.0.1:3131/plugins/layerstream/streaming
```

## License

Apache-2.0
