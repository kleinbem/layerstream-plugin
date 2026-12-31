# layerstream-cuda13

Companion CUDA 13.5 backend plugin package (`libggml-cuda.so`) for [`layerstream`](https://pypi.org/project/layerstream/) on Linux `x86_64` and `aarch64` (`manylinux_2_34`), targeting Ampere (`sm_80`) through Blackwell (`sm_120a` / `sm_121a`, including NVIDIA Jetson Orin on JetPack 7 and DGX Spark GB10).

Requires an NVIDIA CUDA 13 host driver (`>= 580` for native SASS targets: `sm_89` Ada / `sm_120a` Blackwell on `x86_64`, `sm_87` Jetson Orin / `sm_121a` DGX Spark on `aarch64`; PTX-only targets `sm_80` Ampere on `x86_64` only and `sm_90` Hopper require a CUDA 13.5+ driver since minor-version compatibility does not cover newer PTX JIT, and the `aarch64` wheel has no `sm_80` support; older GPUs or drivers use the Vulkan backend bundled in `layerstream`). Install via the `cuda` extra (no local CUDA Toolkit or `nvcc` required):

```bash
pip install "layerstream[cuda]"
```

When installed alongside `layerstream`, `layerstream` automatically preloads `nvidia-cuda-runtime` and `nvidia-cublas` (`nvidia.cu13`) from your Python environment, registers `CUDA0` ahead of the bundled Vulkan fallback, and activates `cudaHostAlloc` + `cudaMemcpyAsync` overlapped NVMe-to-VRAM layer streaming.

For standalone CLI / `mesh-llm` plugin users on Linux NVIDIA (`x86_64` or Jetson Orin / DGX Spark `aarch64`), GitHub Releases also ship a companion `layerstream-cuda13-<target>.tar.gz` archive containing `layerstream-cuda13-<target>/libggml-cuda.so`:

- Extract `libggml-cuda.so` directly beside the `layerstream` binary (`tar xzf layerstream-cuda13-<target>.tar.gz --strip-components=1 -C /path/to/layerstream-dir`), or extract anywhere and set `LAYERSTREAM_BACKEND_DIR=/path/to/layerstream-cuda13-<target>`.
- Unlike `pip install "layerstream[cuda]"` (which pulls `nvidia-cuda-runtime` and `nvidia-cublas` automatically), standalone binaries rely on CUDA 13 user-space libraries (`libcudart.so.13`, `libcublas.so.13`, `libcublasLt.so.13`) being visible to the dynamic linker (e.g. system CUDA 13 runtime or `LD_LIBRARY_PATH`). If those libraries are missing, `layerstream` falls back to Vulkan or CPU — verify CUDA activation in startup logs (`CUDA0`) or `layerstream check`.
