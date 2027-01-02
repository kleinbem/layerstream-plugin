## Summary

<!-- Briefly describe what changed and why. -->

## Verification

- [ ] `cargo xtask check-versions && cargo xtask check-loc`
- [ ] `cargo fmt --all -- --check`
- [ ] `cargo clippy --locked --workspace --all-targets -- -D warnings`
- [ ] `cargo test --locked --workspace`
- [ ] `cargo xtask preflight` (if on Linux with Nix)
- [ ] Web UI (`cd web-ui && npm ci && npm audit --audit-level=high && npm run check && npm test && npm run build`) — if `web-ui/` changed
- [ ] Python / Node bindings (`ruff`, `pyright`, `pytest` / `biome`, `tsc`) — if `bindings/` changed
