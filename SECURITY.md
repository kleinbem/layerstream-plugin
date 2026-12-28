# Security Policy

## Reporting a Vulnerability

Please report security vulnerabilities through GitHub's private vulnerability
reporting on this repository: **Security tab -> Report a vulnerability**.

Please do not open public issues for security vulnerabilities, and do not
disclose details publicly until the maintainers have investigated and released
a fix.

## What to Include

- A description of the issue and its potential impact
- Steps to reproduce, or a proof of concept
- The affected version(s) or commit(s)
- Any suggested mitigation, if you have one

## Scope

This policy covers the `layerstream-plugin` Rust workspace crates
(`gguf-direct-io`, `hf-gguf`, `json-schema-gbnf`, `layerstream-core`,
`layerstream-ffi`, `layerstream-server`, `layerstream-plugin`), the C++23
`llama.cpp` integration shim (`crates/layerstream-core/cpp/`), the native
Python and Node.js bindings (`bindings/python`, `bindings/python-cuda13`,
`bindings/node`), and packaged release archives/wheels.

Vulnerabilities in the Mesh-LLM host or mesh protocol should be reported to
[Mesh-LLM/mesh-llm](https://github.com/Mesh-LLM/mesh-llm/security/advisories/new).
Vulnerabilities in `llama.cpp` or other third-party dependencies should be
reported to the respective upstream project.

## Trust Boundaries

- **GGUF models and KV-cache snapshots (`save_state` / `load_state`):** Model
  loading and state restoration pass file contents to C++ `llama.cpp` and native
  GPU drivers. Treat GGUF model files and `.kv` snapshots as trusted artifacts,
  and do not pass untrusted caller-supplied file paths to SDK `save_state` or
  `load_state` APIs. (The OpenAI HTTP server does not expose state snapshot
  endpoints.)
- **Dynamic native backend discovery:** Environment variables such as
  `LAYERSTREAM_BACKEND_DIR`, `LAYERSTREAM_BACKEND_DIRS`,
  `MESH_LLM_NATIVE_RUNTIME_BUNDLE_DIR`, and (on NixOS) `NIX_LD_LIBRARY_PATH`
  control dynamic loading of native `ggml` backend shared libraries. They carry
  the same trust boundary as `LD_LIBRARY_PATH`; do not run `layerstream-plugin`
  with untrusted environment variables or elevated privileges.
- **Standalone HTTP server (`serve` / `start_server`):** Binds to `127.0.0.1` by
  default. When binding to a non-loopback address, configure `--api-key`
  (`LAYERSTREAM_API_KEY`) and place a TLS-terminating reverse proxy with rate
  limiting in front if reachable from untrusted networks. `/health` remains
  intentionally unauthenticated for liveness probes.

## What to Expect

Reports are handled through GitHub's private advisory thread, where the
maintainers can investigate, discuss, and coordinate a fix directly.
Maintainers may credit reporters in the release notes when a fix ships; let
them know if you prefer to remain anonymous.
