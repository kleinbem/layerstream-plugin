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
`layerstream-ffi`, `layerstream-server`, `layerstream-plugin`), the C++20
`llama.cpp` integration shim (`crates/layerstream-core/cpp/`), the native
Python and Node.js bindings (`bindings/python`, `bindings/python-cuda13`,
`bindings/node`), and packaged release archives/wheels.

Vulnerabilities in the Mesh-LLM host or mesh protocol should be reported to
[Mesh-LLM/mesh-llm](https://github.com/Mesh-LLM/mesh-llm/security/advisories/new).
Vulnerabilities in `llama.cpp` or other third-party dependencies should be
reported to the respective upstream project.

## What to Expect

Reports are handled through GitHub's private advisory thread, where the
maintainers can investigate, discuss, and coordinate a fix directly.
Maintainers may credit reporters in the release notes when a fix ships; let
them know if you prefer to remain anonymous.
