# Releasing `layerstream-plugin`

Releases are built and published from GitHub Actions ([.github/workflows/release.yml](.github/workflows/release.yml)) whenever a `vX.Y.Z` tag is pushed to `main`.

## Pre-Release Checklist

1. **Sync all 8 version manifests** (`Cargo.toml`, `plugin.toml`, `bindings/python/{Cargo.toml,pyproject.toml}`, `bindings/python-cuda13/pyproject.toml`, `bindings/node/{Cargo.toml,package.json}`, `web-ui/package.json`) and verify with `cargo xtask check-versions`.
2. **Rebuild & verify the Svelte 5 Web UI bundle:**
   ```bash
   (cd web-ui && npm ci && npm run check && npm test && npm run build)
   git diff --exit-code bundle/register-mesh-plugin-ui.js
   ```
3. **Stamp `CHANGELOG.md`:** move `## [X.Y.Z] - Unreleased` to `## [X.Y.Z] - YYYY-MM-DD` and confirm `release.yml` extracts the section cleanly.
4. **Run full local verification** (`cargo xtask preflight` and `cargo test --workspace --locked`) and confirm CI on `main` is green.

## Cutting a Release

```bash
git tag -s vX.Y.Z -m "Release vX.Y.Z"
git push origin vX.Y.Z
```

Each release publishes:
- Native `layerstream` plugin archives (Linux x86_64/aarch64 Vulkan, macOS arm64 Metal, Windows x86_64 Vulkan) containing `layerstream`, `plugin.toml`, `plugin-manifest.json`, `bundle/register-mesh-plugin-ui.js`, and `skills/layerstream/SKILL.md`, plus companion Linux CUDA 13.5+ backend tarballs (`layerstream-cuda13-<target>.tar.gz` containing `libggml-cuda.so`).
- Python wheels (`layerstream`, `layerstream-cuda13`) and Node.js N-API tarballs & addons (`layerstream` package: `layerstream-node-<version>-<triple>.tgz` and `layerstream.<triple>.node`).
- Per-artifact `.sha256` checksums and a consolidated `SHA256SUMS` uploaded last after all assets succeed.

## Recovering an Interrupted Release

If a workflow job fails transiently after pushing a tag:
1. Check the partial GitHub Release draft/assets before re-running.
2. Re-run only the failed job(s) in the `Release` workflow run on the validated tag commit, or trigger `workflow_dispatch` against `--ref vX.Y.Z` with `version=vX.Y.Z` after confirming no conflicting assets were published.
3. Verify `SHA256SUMS` matches every published archive with `sha256sum -c SHA256SUMS`.
