# Contributing

Thank you for your interest in contributing to `layerstream-plugin`. Before
starting on a major architecture change, new backend, or breaking SDK change,
open an issue to align on scope first.

## Prerequisites

- Rust stable (`edition = "2024"`, MSRV `1.99`) with `rustfmt` and `clippy`.
- C++23 compiler, `cmake`, `ninja`, `pkg-config`, and `protobuf` (`protoc`).
- Optional GPU toolkits: Vulkan (`libvulkan-dev`, `glslc`, `spirv-headers`),
  CUDA `13.5+` (`sm_80+`), or Apple Silicon macOS `15.0+` (Metal).
- Optional SDK toolchains: Python `>= 3.12` (`maturin`, `ruff`, `pyright`,
  `pytest`, `uv`) and Node.js `>= 22` (`biome`, TypeScript).
- Nix (`nix develop`, plus `.#python`, `.#node`, and `.#cuda`) provides pinned
  toolchains, sets `LLAMA_CPP_DIR` automatically, and is required for the
  `cargo xtask` shortcuts below (`preflight`, `test-rust`, `test-python-fast`,
  and `gpu-smoke`). On macOS, Windows, or non-Nix Linux, run the portable
  `cargo` commands directly with `LLAMA_CPP_DIR` pointed at the pinned
  `ggml-org/llama.cpp` checkout.

## Local Checks Before Opening a PR

Portable checks (Linux, macOS, Windows — no Nix required once `LLAMA_CPP_DIR`
is set):

```bash
cargo xtask check-versions
cargo xtask check-loc
cargo fmt --all -- --check
cargo clippy --workspace --all-targets --locked -- -D warnings
cargo test --workspace --locked
RUSTDOCFLAGS="-D warnings" cargo doc --no-deps --workspace --locked
```

With Nix on Linux, you can run the all-in-one shortcuts (note: `test-rust` and
`gpu-smoke` use Linux `chrt`/`ionice` for idle scheduling):

```bash
cargo xtask preflight
cargo xtask test-rust
```

`cargo xtask preflight` verifies:

- All 8 version manifests match (`Cargo.toml`, `plugin.toml`,
  `bindings/python/{Cargo.toml,pyproject.toml}`,
  `bindings/python-cuda13/pyproject.toml`,
  `bindings/node/{Cargo.toml,package.json}`,
  `web-ui/package.json`).
- The pinned `ggml-org/llama.cpp` SHA is synced across `flake.nix`,
  `flake.lock`, and `.github/workflows/*.yml`.
- Every tracked source file stays at or below 2,000 lines (`check-loc`).
- Rust formatting (`cargo fmt --check`), Python linting/typing (`ruff`,
  `pyright`), Node linting (`biome`), and Nix formatting (`nix fmt -- --ci`).

If you touch the Mesh-LLM Web UI (`web-ui/`), run the Web UI checks and commit
the rebuilt `bundle/register-mesh-plugin-ui.js`:

```bash
(cd web-ui && npm ci && npm audit --audit-level=high && npm run check && npm test && npm run build)
```

To test a local binary + Web UI bundle inside a live `mesh-llm` console, package a preview tarball containing `layerstream`, `plugin.toml`, `plugin-manifest.json` (`./layerstream --print-package-manifest`), `bundle/`, and `skills/` and install it with:

```bash
mesh-llm plugins install --archive layerstream-preview.tar.gz --name layerstream
```

For release cutting and interrupted-release recovery, see [`RELEASING.md`](RELEASING.md).

If you touch Python bindings or CUDA wheel packaging:

```bash
cargo xtask test-python-fast  # requires Nix; or: (cd bindings/python && pytest -v tests/test_cuda13_plugin.py)
```

If you have a local GGUF model and want to verify end-to-end streaming parity
(optionally with GPU):

```bash
LAYERSTREAM_TEST_GGUF=/path/to/model.gguf cargo test --locked --workspace -- --nocapture

# GPU parity smoke test (Linux + Nix shortcut; set both GGUF path and GPU flag):
LAYERSTREAM_TEST_GGUF=/path/to/model.gguf LAYERSTREAM_TEST_GPU=1 cargo xtask gpu-smoke vulkan  # or: cuda

# Portable GPU parity command (Vulkan on Linux/Windows, or --features metal on macOS):
LAYERSTREAM_TEST_GGUF=/path/to/model.gguf LAYERSTREAM_TEST_GPU=1 \
  cargo test --locked -p layerstream-core --features vulkan --test parity_test -- --test-threads 1
```

## CI / GitHub Actions

Pull requests run [`.github/workflows/ci.yml`](.github/workflows/ci.yml),
[`.github/workflows/python-wheels.yml`](.github/workflows/python-wheels.yml),
and [`.github/workflows/node-bindings.yml`](.github/workflows/node-bindings.yml):

| Job | What it checks |
| --- | --- |
| `check` | Version & `llama.cpp` pin sync, 2,000 LoC cap, `rustfmt`, opt-in patch check, `clippy -D warnings`, workspace tests, `cargo doc -D warnings`, Vulkan dynamic-backends release smoke archive (`--print-package-manifest` / `plugin-manifest.json`) |
| `Web UI (Svelte)` | `npm audit --audit-level=high`, `svelte-check`, UI token audit, Vitest suite, and `bundle/register-mesh-plugin-ui.js` rebuild parity |
| `plugin-protocol` | Mesh-LLM v3 IPC protocol & lifecycle tests on macOS (Unix socket) and Windows (named pipe) |
| `asan-ubsan` / `tsan` | C++23 `stream_engine.cpp` parity tests under ASan+UBSan and TSan |
| `audit` | `cargo-audit` across all 3 `Cargo.lock` files, `cargo-deny` (`deny.toml`), `osv-scanner`, and `zizmor --offline` workflow audit |
| `binary-size` | Stripped release binary (`<= 14,000 KB`) and `--version` cold-start (`<= 250 ms`) budgets |
| `coverage` / `coverage-cpp` / `coverage-rust-core` | Per-crate Rust and per-file C++ coverage gates |
| `nix-check` | `nix fmt -- --ci`, evaluation of all 7 devShell derivations, `actionlint`, and full-history `gitleaks` secret scan |
| `Python Wheels` / `Node Bindings` | `ruff`, `pyright`, `biome`, `tsc`, native wheel/addon builds, ELF audit, unit tests |

## Project Conventions

- **Zero-patch `llama.cpp`:** Never fork or patch `llama.cpp` directly. Keep
  all C++ integration inside `crates/layerstream-core/cpp/`, isolate internal
  `llama-model.h` access in `llama_compat.hpp`, and track upstream PRs/issues
  in [`docs/UPSTREAM_LLAMA_CPP.md`](docs/UPSTREAM_LLAMA_CPP.md).
- **Rust safety & lints ([`Cargo.toml`](Cargo.toml)):** `unwrap_used`,
  `undocumented_unsafe_blocks`, `multiple_unsafe_ops_per_block`,
  `allow_attributes`, `allow_attributes_without_reason`, `wildcard_imports`,
  `redundant_clone`, `dbg_macro`, and `todo` are enforced with `-D warnings`.
  Avoid `.unwrap()` outside tests, use `#[expect(..., reason = "...")]` instead
  of `#[allow(...)]`, and document every `unsafe` block with `// SAFETY:`.
- **File size cap:** Tracked source files (`.rs`, `.cpp`, `.hpp`, `.py`, `.js`,
  `.ts`) must stay at or below 2,000 lines (`cargo xtask check-loc`).
- **Dependencies:** New crates must pass [`deny.toml`](deny.toml) (licenses,
  yanked crates, advisories) and keep the stripped release binary within the
  14 MB budget.
- **External issue/PR links:** Reference external repos as `Owner/repo#N`
  prefixed with `upstream:` or `tracking:` rather than GitHub closing keywords
  so squash-merges do not auto-close upstream issues.

## Pull Requests

- Fork the repository and open a pull request against `main`.
- First-time fork pull requests require maintainer approval before GitHub Actions
  runs.
- Pull requests are squash-merged, so the PR title becomes the commit subject
  on `main`. Keep PRs focused on one logical change with tests covering new or
  fixed behavior.
- All contributions are licensed under [Apache-2.0](LICENSE).
