# Opt-In Upstream Patch Overlays

`layerstream-plugin` builds against **100% stock upstream** `llama.cpp` and `mesh-llm` by default.
This directory provides an opt-in, component-level patch overlay for clean A/B benchmarking
(`stock` vs. `patched`) without maintaining permanent forks.

## Selector Syntax (`LAYERSTREAM_PATCHES`)

Set `LAYERSTREAM_PATCHES` at build time using a comma-separated list of component tokens:

| Value | Effect |
|---|---|
| `none` *(default / unset)* | Stock upstream — no patches applied. |
| `all` | Apply all implemented component patch sets (`llama`). |
| `llama` | Apply only `patches/llama.cpp/*.patch`. |
| `all,-llama` | Exclude `llama.cpp` patches. |

*(Note: `patches/mesh-llm/` is reserved for future opt-in `mesh-llm` overlays; `build.rs` currently handles only the `llama` component.)*

At compile time, `build.rs` exports the active patch list into `layerstream_core::ACTIVE_PATCHES` (not yet logged by binary entrypoints).

## Patch Rules

1. **Upstream first:** every `.patch` file must reference its upstream tracking issue or PR
   (`upstream: Owner/repo#123`) in its header comment.
2. **Keep stacks small:** target 0–3 patches per component and delete a patch only after the
   pinned `llama.cpp` revision in `flake.nix` includes the fix.
3. **CI drift guard:** `CI/check` runs `git apply --check` on `patches/llama.cpp/*.patch`
   against the pinned `third_party/llama.cpp` on every PR.
