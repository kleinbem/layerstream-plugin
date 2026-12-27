use std::env;
use std::path::{Path, PathBuf};

fn should_patch_component(spec: &str, component: &str) -> bool {
    let mut enabled = false;
    for raw in spec.split(',') {
        let tok = raw.trim().to_ascii_lowercase();
        if tok.is_empty() || tok == "none" {
            enabled = false;
        } else if tok == "all" || tok == component {
            enabled = true;
        } else if let Some(neg) = tok.strip_prefix('-')
            && (neg == "all" || neg == component)
        {
            enabled = false;
        }
    }
    enabled
}

fn copy_tree_skip_git(src: &Path, dst: &Path) {
    std::fs::create_dir_all(dst).unwrap_or_else(|e| {
        panic!("failed to create patched dir {}: {e}", dst.display());
    });
    let entries = std::fs::read_dir(src).unwrap_or_else(|e| {
        panic!("failed to read source dir {}: {e}", src.display());
    });
    for entry in entries.flatten() {
        let name = entry.file_name();
        if name == ".git" || name == "build" {
            continue;
        }
        let s = entry.path();
        let d = dst.join(&name);
        let Ok(ft) = entry.file_type() else {
            continue;
        };
        if ft.is_dir() {
            copy_tree_skip_git(&s, &d);
        } else if ft.is_file() {
            let need_copy = match (std::fs::metadata(&s), std::fs::metadata(&d)) {
                (Ok(sm), Ok(dm)) => {
                    sm.len() != dm.len() || std::fs::read(&s).ok() != std::fs::read(&d).ok()
                }
                _ => true,
            };
            if need_copy {
                std::fs::copy(&s, &d).unwrap_or_else(|e| {
                    panic!("failed to copy {} -> {}: {e}", s.display(), d.display());
                });
            }
        }
    }
}

fn prepare_llama_source(llama_dir: &Path) -> (PathBuf, String) {
    println!("cargo:rerun-if-env-changed=LAYERSTREAM_PATCHES");
    let manifest_dir = PathBuf::from(
        env::var("CARGO_MANIFEST_DIR").expect("CARGO_MANIFEST_DIR must be set by Cargo"),
    );
    let patches_dir = manifest_dir.join("../../patches/llama.cpp");
    if patches_dir.is_dir() {
        println!("cargo:rerun-if-changed={}", patches_dir.display());
    }

    let spec = env::var("LAYERSTREAM_PATCHES").unwrap_or_default();
    if !should_patch_component(&spec, "llama") || !patches_dir.is_dir() {
        return (llama_dir.to_path_buf(), "none".to_string());
    }

    let mut patch_files: Vec<PathBuf> = std::fs::read_dir(&patches_dir)
        .ok()
        .into_iter()
        .flatten()
        .flatten()
        .map(|e| e.path())
        .filter(|p| p.extension().and_then(|e| e.to_str()) == Some("patch"))
        .collect();
    patch_files.sort();
    if patch_files.is_empty() {
        return (llama_dir.to_path_buf(), "none".to_string());
    }

    let out_dir = PathBuf::from(env::var("OUT_DIR").expect("OUT_DIR must be set by Cargo"));
    let patched_dir = out_dir.join("llama-cpp-patched");
    // Reset any previously patched files by syncing from clean upstream before re-applying.
    copy_tree_skip_git(llama_dir, &patched_dir);

    let mut applied = Vec::with_capacity(patch_files.len());
    for patch in &patch_files {
        println!("cargo:rerun-if-changed={}", patch.display());
        let status = std::process::Command::new("git")
            .env_remove("GIT_DIR")
            .env_remove("GIT_WORK_TREE")
            .env("GIT_CEILING_DIRECTORIES", &out_dir)
            .arg("apply")
            .arg("--whitespace=nowarn")
            .arg(patch)
            .current_dir(&patched_dir)
            .status()
            .unwrap_or_else(|e| panic!("failed to run `git apply` for {}: {e}", patch.display()));
        assert!(
            status.success(),
            "opt-in llama.cpp patch {} failed to apply cleanly (LAYERSTREAM_PATCHES={spec})",
            patch.display()
        );
        if let Some(stem) = patch.file_stem().and_then(|s| s.to_str()) {
            applied.push(format!("llama:{stem}"));
        }
    }
    let summary = applied.join(",");
    println!("cargo:warning=layerstream-core built with opt-in patches: {summary}");
    (patched_dir, summary)
}

fn resolve_llama_cpp_dir() -> PathBuf {
    if let Ok(dir) = env::var("LLAMA_CPP_DIR") {
        let path = PathBuf::from(dir);
        if path.join("CMakeLists.txt").is_file() {
            return path;
        }
    }

    let manifest_dir = PathBuf::from(
        env::var("CARGO_MANIFEST_DIR").expect("CARGO_MANIFEST_DIR must be set by Cargo"),
    );
    let local_vendor = manifest_dir.join("../../third_party/llama.cpp");
    if local_vendor.join("CMakeLists.txt").is_file() {
        return local_vendor;
    }

    panic!(
        "Could not locate pinned llama.cpp source tree. \
         Set LLAMA_CPP_DIR, checkout third_party/llama.cpp, or enter `nix develop`."
    );
}

fn find_libs_with_filter(root: &Path, out: &mut Vec<PathBuf>, pred: &dyn Fn(&Path) -> bool) {
    let Ok(entries) = std::fs::read_dir(root) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_dir() {
            find_libs_with_filter(&path, out, pred);
        } else if pred(&path) {
            out.push(path);
        }
    }
}

fn is_static_lib(path: &Path) -> bool {
    matches!(path.extension().and_then(|e| e.to_str()), Some("a" | "lib"))
}

fn is_shared_lib(path: &Path) -> bool {
    let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
        return false;
    };
    name.ends_with(".so")
        || name.contains(".so.")
        || name.ends_with(".dylib")
        || name.ends_with(".dll")
}

fn resolve_profile_dir(out_path: &Path) -> Option<&Path> {
    // Handles both legacy `target/<profile>/build/<pkg>-<hash>/out` and
    // newer Cargo `target/<profile>/build/<pkg>/<hash>/out` layouts.
    for anc in out_path.ancestors() {
        if anc.file_name().and_then(|n| n.to_str()) == Some("build") {
            return anc.parent();
        }
    }
    out_path.ancestors().nth(3)
}

fn stage_shared_libs(shared_libs: &[PathBuf], stage_dir: &Path) {
    let _ = std::fs::create_dir_all(stage_dir);
    for src in shared_libs {
        let Some(fname) = src.file_name().and_then(|n| n.to_str()) else {
            continue;
        };
        if !(fname.starts_with("libggml")
            || fname.starts_with("libllama")
            || fname.starts_with("ggml")
            || fname.starts_with("llama"))
        {
            continue;
        }
        let dst = stage_dir.join(fname);
        // Copy dereferenced contents if symlink, or regular file, so archives stay self-contained.
        if let Ok(meta) = std::fs::metadata(src)
            && meta.is_file()
        {
            let _ = std::fs::copy(src, &dst);
        }
    }
}

fn is_core_soname_stem(fname: &str) -> Option<&'static str> {
    for stem in ["libllama", "libggml-base", "libggml"] {
        if fname == format!("{stem}.so")
            || fname.starts_with(&format!("{stem}.so."))
            || fname == format!("{stem}.dylib")
            || (fname.starts_with(&format!("{stem}.")) && fname.ends_with(".dylib"))
        {
            return Some(stem);
        }
    }
    None
}

/// Stages a single canonical copy of each shared library / backend plugin into a Python wheel's
/// `_backends` directory (avoiding 3x zip duplication from `.so` / `.so.0` / `.so.0.x.y` symlinks).
/// Workaround: `auditwheel repair` renames/hashes runtime-`dlopen`ed `libggml-*.so` backend plugins
/// (upstream: pypa/auditwheel#594).
fn stage_python_wheel_backends(shared_libs: &[PathBuf], stage_dir: &Path, target_os: &str) {
    if let Ok(entries) = std::fs::read_dir(stage_dir) {
        for entry in entries {
            let entry = entry.unwrap_or_else(|e| {
                panic!(
                    "failed reading staged backend dir {}: {e}",
                    stage_dir.display()
                )
            });
            let p = entry.path();
            if let Some(name) = p.file_name().and_then(|n| n.to_str())
                && (name.starts_with("libggml")
                    || name.starts_with("libllama")
                    || name.starts_with("ggml")
                    || name.starts_with("llama"))
            {
                std::fs::remove_file(&p).unwrap_or_else(|e| {
                    panic!("failed removing stale staged library {}: {e}", p.display())
                });
            }
        }
    }
    std::fs::create_dir_all(stage_dir).unwrap_or_else(|e| {
        panic!(
            "failed creating Python wheel _backends stage dir {}: {e}",
            stage_dir.display()
        )
    });

    for src in shared_libs {
        let Some(fname) = src.file_name().and_then(|n| n.to_str()) else {
            continue;
        };
        if !(fname.starts_with("libggml")
            || fname.starts_with("libllama")
            || fname.starts_with("ggml")
            || fname.starts_with("llama"))
        {
            continue;
        }

        let keep = if target_os == "linux" {
            if let Some(stem) = is_core_soname_stem(fname) {
                // Core libraries (`libllama`, `libggml`, `libggml-base`) are linked via DT_SONAME
                // `lib<stem>.so.<major>` (single numeric component after `.so.`).
                let prefix = format!("{stem}.so.");
                if let Some(rest) = fname.strip_prefix(&prefix) {
                    !rest.is_empty() && rest.bytes().all(|b| b.is_ascii_digit())
                } else {
                    !shared_libs.iter().any(|other| {
                        other
                            .file_name()
                            .and_then(|n| n.to_str())
                            .and_then(|n| n.strip_prefix(&prefix))
                            .is_some_and(|r| !r.is_empty() && r.bytes().all(|b| b.is_ascii_digit()))
                    }) && fname == format!("{stem}.so")
                }
            } else {
                // Backend plugins (`libggml-cpu.so`, `libggml-vulkan.so`, `libggml-cuda.so`) are
                // opened by `ggml_backend_load_best` via exact unversioned `.so` name.
                fname.ends_with(".so")
            }
        } else if target_os == "macos" {
            fname.ends_with(".so") || (fname.ends_with(".dylib") && fname.matches('.').count() <= 2)
        } else {
            fname.ends_with(".dll")
        };

        if !keep {
            continue;
        }
        let dst = stage_dir.join(fname);
        let meta = std::fs::metadata(src)
            .unwrap_or_else(|e| panic!("failed statting shared library {}: {e}", src.display()));
        if meta.is_file() {
            std::fs::copy(src, &dst).unwrap_or_else(|e| {
                panic!(
                    "failed staging shared library {} -> {}: {e}",
                    src.display(),
                    dst.display()
                )
            });
            println!("cargo:rerun-if-changed={}", dst.display());
        }
    }
}

fn main() {
    println!("cargo:rerun-if-env-changed=LLAMA_CPP_DIR");
    println!("cargo:rerun-if-env-changed=LAYERSTREAM_BACKEND_STAGE_DIR");
    println!("cargo:rerun-if-env-changed=LAYERSTREAM_PORTABLE_WHEEL");
    println!("cargo:rerun-if-env-changed=CUDA_PATH");
    println!("cargo:rerun-if-env-changed=CUDAToolkit_ROOT");
    println!("cargo:rerun-if-env-changed=CUDA_HOME");
    println!("cargo:rerun-if-env-changed=CMAKE_CUDA_ARCHITECTURES");
    println!("cargo:rerun-if-env-changed=CMAKE_CUDA_COMPILER");
    println!("cargo:rerun-if-env-changed=CMAKE_CUDA_HOST_COMPILER");
    println!("cargo:rerun-if-env-changed=LAYERSTREAM_CPP_COVERAGE");
    for cpp_file in [
        "cpp/stream_engine.h",
        "cpp/stream_engine_state.hpp",
        "cpp/llama_compat.hpp",
        "cpp/cuda_shim.hpp",
        "cpp/engine_internal.hpp",
        "cpp/backend_loader.cpp",
        "cpp/stream_engine.cpp",
    ] {
        println!("cargo:rerun-if-changed={cpp_file}");
    }

    let raw_llama_dir = resolve_llama_cpp_dir();
    let (llama_dir, active_patches) = prepare_llama_source(&raw_llama_dir);
    println!("cargo:rustc-env=LAYERSTREAM_ACTIVE_PATCHES={active_patches}");
    let use_vulkan = env::var("CARGO_FEATURE_VULKAN").is_ok();
    let use_cuda = env::var("CARGO_FEATURE_CUDA").is_ok();
    let use_metal = env::var("CARGO_FEATURE_METAL").is_ok();
    let dynamic_backends = env::var("CARGO_FEATURE_DYNAMIC_BACKENDS").is_ok();

    let mut cfg = cmake::Config::new(&llama_dir);
    cfg.profile("Release")
        .define(
            "BUILD_SHARED_LIBS",
            if dynamic_backends { "ON" } else { "OFF" },
        )
        .define(
            "GGML_BACKEND_DL",
            if dynamic_backends { "ON" } else { "OFF" },
        )
        .define(
            "GGML_CPU_ALL_VARIANTS",
            if dynamic_backends { "ON" } else { "OFF" },
        )
        .define("LLAMA_BUILD_TESTS", "OFF")
        .define("LLAMA_BUILD_EXAMPLES", "OFF")
        .define("LLAMA_BUILD_TOOLS", "OFF")
        .define("LLAMA_BUILD_SERVER", "OFF")
        .define("LLAMA_BUILD_COMMON", "OFF")
        .define("LLAMA_BUILD_APP", "OFF")
        .define("LLAMA_CURL", "OFF")
        .define("GGML_NATIVE", "OFF")
        .define("GGML_OPENMP", "OFF")
        .define("GGML_VULKAN", if use_vulkan { "ON" } else { "OFF" })
        .define("GGML_CUDA", if use_cuda { "ON" } else { "OFF" })
        .define("GGML_CCACHE", if use_cuda { "OFF" } else { "ON" })
        // Workaround: CUDA graphs hang sm_120 channels under sustained load and churn on sparse MoE
        // pointer updates (upstream: ggml-org/llama.cpp#27330).
        .define("GGML_CUDA_GRAPHS", "OFF")
        .define("GGML_METAL", if use_metal { "ON" } else { "OFF" })
        .define(
            "GGML_METAL_EMBED_LIBRARY",
            if use_metal { "ON" } else { "OFF" },
        )
        .define("GGML_METAL_NDEBUG", "ON");

    if !dynamic_backends {
        cfg.build_target("llama");
        if env::var("CARGO_CFG_TARGET_ARCH").ok().as_deref() == Some("x86_64") {
            cfg.define("GGML_AVX", "ON")
                .define("GGML_AVX2", "ON")
                .define("GGML_FMA", "ON")
                .define("GGML_F16C", "ON")
                .define("GGML_BMI2", "ON");
        }
    }

    let target_os = env::var("CARGO_CFG_TARGET_OS").unwrap_or_default();

    if dynamic_backends && target_os == "linux" {
        // Ensure staged `libggml-*.so` MODULE/SHARED libraries resolve sibling `libggml-base.so`
        // via `$ORIGIN` (relocatable tarballs/wheels) and, on NixOS local dev builds (when not
        // building portable PyPI wheels), the host GPU driver directory `/run/opengl-driver/lib`.
        let portable_wheel = env::var("LAYERSTREAM_PORTABLE_WHEEL").ok().as_deref() == Some("1");
        let has_opengl_dir = !portable_wheel && Path::new("/run/opengl-driver/lib").is_dir();
        let build_rpath = if has_opengl_dir {
            "$ORIGIN;/run/opengl-driver/lib"
        } else {
            "$ORIGIN"
        };
        cfg.define("CMAKE_BUILD_RPATH", build_rpath);
        cfg.define("CMAKE_INSTALL_RPATH", build_rpath);
        cfg.define("CMAKE_BUILD_WITH_INSTALL_RPATH", "ON");
    }

    if use_cuda {
        if let Ok(archs) = env::var("CMAKE_CUDA_ARCHITECTURES") {
            cfg.define("CMAKE_CUDA_ARCHITECTURES", archs);
        }
        if let Ok(root) = env::var("CUDAToolkit_ROOT").or_else(|_| env::var("CUDA_PATH")) {
            cfg.define("CUDAToolkit_ROOT", root);
        }
        if let Ok(compiler) = env::var("CMAKE_CUDA_COMPILER") {
            cfg.define("CMAKE_CUDA_COMPILER", compiler);
        }
        if let Ok(host_cc) = env::var("CMAKE_CUDA_HOST_COMPILER") {
            cfg.define("CMAKE_CUDA_HOST_COMPILER", host_cc);
        }
        // Workaround: on NixOS with a live host CUDA driver, point CMake's `FindCUDAToolkit` at
        // the real driver instead of `lib/stubs/libcuda.so` so Nix `ld-wrapper` never records
        // `lib/stubs` into `DT_RUNPATH` (upstream: NixOS/nixpkgs#323619).
        if Path::new("/run/opengl-driver/lib/libcuda.so.1").exists() {
            cfg.define(
                "CUDA_cuda_driver_LIBRARY",
                "/run/opengl-driver/lib/libcuda.so.1",
            );
        }
    }

    if target_os == "linux"
        && !dynamic_backends
        && env::var("LAYERSTREAM_CPP_COVERAGE").ok().as_deref() != Some("1")
    {
        // Emit per-function/data sections in static C/C++ libraries so the linker's default
        // `--gc-sections` pass can dead-strip unused llama.cpp/ggml symbols from final binaries.
        cfg.cflag("-ffunction-sections")
            .cflag("-fdata-sections")
            .cxxflag("-ffunction-sections")
            .cxxflag("-fdata-sections");
    }

    let has_explicit_gen = env::var("CMAKE_GENERATOR")
        .ok()
        .is_some_and(|v| !v.trim().is_empty());
    if target_os != "windows" && !has_explicit_gen && which_ninja() {
        cfg.generator("Ninja");
    }

    let dst = cfg.build();

    // Compile our thin zero-patch C++ shim against llama.cpp headers (including internal llama-model.h).
    let mut cc_build = cc::Build::new();
    cc_build
        .cpp(true)
        .std("c++23")
        .file("cpp/backend_loader.cpp")
        .file("cpp/stream_engine.cpp")
        .include("cpp")
        .warnings(true)
        .extra_warnings(true);

    let compiler = cc_build.get_compiler();
    let llama_includes = [
        llama_dir.join("include"),
        llama_dir.join("src"),
        llama_dir.join("ggml/include"),
        llama_dir.join("ggml/src"),
    ];
    if compiler.is_like_msvc() {
        for dir in &llama_includes {
            cc_build.include(dir);
        }
    } else {
        // Mark third-party llama.cpp headers as system headers so strict warnings apply to our cpp/ files only.
        for dir in &llama_includes {
            cc_build.flag("-isystem").flag(dir);
        }
        cc_build
            .flag_if_supported("-Wshadow")
            .flag_if_supported("-Wformat=2")
            .flag_if_supported("-Wnull-dereference")
            .flag_if_supported("-Wnon-virtual-dtor");
        if env::var("LAYERSTREAM_CPP_COVERAGE").ok().as_deref() == Some("1") {
            cc_build
                .flag("--coverage")
                .flag("-U_FORTIFY_SOURCE")
                .opt_level(0)
                .debug(true);
            if compiler.is_like_gnu() {
                println!("cargo:rustc-link-lib=gcov");
            } else {
                println!("cargo:rustc-link-arg=--coverage");
            }
        }
    }

    if dynamic_backends {
        cc_build.define("LAYERSTREAM_DYNAMIC_BACKENDS", None);
    }

    if dynamic_backends && (use_cuda || target_os == "linux") {
        // Resolve libcudart symbols lazily via dlopen/dlsym ONLY once `libggml-cuda.so` is
        // loaded at runtime (e.g., via `layerstream-cuda13` or `MESH_LLM_NATIVE_RUNTIME_BUNDLE_DIR`),
        // keeping the base binary/wheel free of compile-time CUDA headers and CUDA DT_NEEDED!
        cc_build.define("LAYERSTREAM_USE_CUDA_DYNAMIC", None);
    } else if use_cuda && !dynamic_backends {
        cc_build.define("LAYERSTREAM_USE_CUDA", None);
        let has_nixos_driver = Path::new("/run/opengl-driver/lib/libcuda.so.1").exists();
        if Path::new("/run/opengl-driver/lib").is_dir() {
            println!("cargo:rustc-link-search=native=/run/opengl-driver/lib");
            println!("cargo:rustc-link-arg-tests=-Wl,-rpath,/run/opengl-driver/lib");
            println!("cargo:rustc-link-arg-examples=-Wl,-rpath,/run/opengl-driver/lib");
        }
        if let Ok(cuda_path) = env::var("CUDA_PATH")
            .or_else(|_| env::var("CUDAToolkit_ROOT"))
            .or_else(|_| env::var("CUDA_HOME"))
        {
            cc_build.include(Path::new(&cuda_path).join("include"));
            for sub in ["lib", "lib64"] {
                let d = Path::new(&cuda_path).join(sub);
                if d.is_dir() {
                    println!("cargo:rustc-link-search=native={}", d.display());
                }
            }
            // Only fall back to CUDA link-time stubs when no real host driver library
            // is present (e.g., pure sandbox / cross-build). Putting Nix store stub dirs
            // in -L causes ld-wrapper to record them in DT_RUNPATH, overriding the host
            // libcuda.so.1 at runtime when spawned outside `nix develop .#cuda`!
            if !has_nixos_driver {
                for sub in ["lib/stubs", "lib64/stubs"] {
                    let d = Path::new(&cuda_path).join(sub);
                    if d.is_dir() {
                        println!("cargo:rustc-link-search=native={}", d.display());
                    }
                }
            }
        }
    }
    if use_vulkan {
        cc_build.define("LAYERSTREAM_USE_VULKAN", None);
    }
    if use_metal {
        cc_build.define("LAYERSTREAM_USE_METAL", None);
    }

    cc_build.compile("layerstream_cpp");

    if dynamic_backends {
        let mut shared_libs = Vec::new();
        for subdir in ["lib", "lib64", "bin"] {
            let dir = dst.join(subdir);
            if dir.is_dir() {
                find_libs_with_filter(&dir, &mut shared_libs, &is_shared_lib);
            }
        }
        if shared_libs.is_empty() {
            let build_dir = dst.join("build");
            if build_dir.is_dir() {
                find_libs_with_filter(&build_dir, &mut shared_libs, &is_shared_lib);
            }
        }
        let mut link_dirs = std::collections::BTreeSet::new();
        for lib in &shared_libs {
            if let Some(parent) = lib.parent() {
                link_dirs.insert(parent.to_path_buf());
            }
        }
        if target_os == "windows" {
            let mut import_libs = Vec::new();
            for subdir in ["lib", "lib64", "build"] {
                let dir = dst.join(subdir);
                if dir.is_dir() {
                    find_libs_with_filter(&dir, &mut import_libs, &is_static_lib);
                }
            }
            for lib in &import_libs {
                if let Some(parent) = lib.parent() {
                    link_dirs.insert(parent.to_path_buf());
                }
            }
        }
        for dir in &link_dirs {
            println!("cargo:rustc-link-search=native={}", dir.display());
        }

        // Stage sibling dynamic backend plugins (`libggml-*.so`, `libllama.so`, etc.)
        // right next to Cargo's output binaries so `$ORIGIN` / `@loader_path` finds them.
        if let Ok(out_dir) = env::var("OUT_DIR") {
            let out_path = PathBuf::from(out_dir);
            if let Some(profile_dir) = resolve_profile_dir(&out_path) {
                stage_shared_libs(&shared_libs, profile_dir);
                stage_shared_libs(&shared_libs, &profile_dir.join("deps"));
                stage_shared_libs(&shared_libs, &profile_dir.join("examples"));
            }
        }
        if let Ok(custom_stage) = env::var("LAYERSTREAM_BACKEND_STAGE_DIR")
            && !custom_stage.trim().is_empty()
        {
            stage_shared_libs(&shared_libs, Path::new(&custom_stage));
        }
        if env::var("CARGO_FEATURE_PYTHON_STAGE_BACKENDS").is_ok() {
            let manifest_dir = PathBuf::from(
                env::var("CARGO_MANIFEST_DIR").expect("CARGO_MANIFEST_DIR must be set by Cargo"),
            );
            let py_stage = manifest_dir.join("../../bindings/python/python/layerstream/_backends");
            stage_python_wheel_backends(&shared_libs, &py_stage, &target_os);
        }

        for name in ["llama", "ggml", "ggml-base"] {
            println!("cargo:rustc-link-lib=dylib={name}");
        }

        if target_os == "linux" {
            println!("cargo:rustc-link-arg-tests=-Wl,-rpath,$ORIGIN");
            println!("cargo:rustc-link-arg-examples=-Wl,-rpath,$ORIGIN");
            println!("cargo:rustc-link-lib=stdc++");
            println!("cargo:rustc-link-lib=m");
            println!("cargo:rustc-link-lib=pthread");
            println!("cargo:rustc-link-lib=dl");
        } else if target_os == "macos" {
            println!("cargo:rustc-link-arg-tests=-Wl,-rpath,@loader_path");
            println!("cargo:rustc-link-arg-examples=-Wl,-rpath,@loader_path");
            println!("cargo:rustc-link-lib=c++");
        }
        return;
    }

    // Link static archives built by llama.cpp in dependency order.
    let mut lib_dirs = std::collections::BTreeSet::new();
    let mut libs = Vec::new();
    for subdir in ["lib", "lib64", "build"] {
        let dir = dst.join(subdir);
        if dir.is_dir() {
            find_libs_with_filter(&dir, &mut libs, &is_static_lib);
        }
    }
    for lib in &libs {
        if let Some(parent) = lib.parent() {
            lib_dirs.insert(parent.to_path_buf());
        }
    }
    for dir in lib_dirs {
        println!("cargo:rustc-link-search=native={}", dir.display());
    }

    let ordered_names = [
        "llama",
        "ggml",
        "ggml-cpu",
        "ggml-cuda",
        "ggml-vulkan",
        "ggml-metal",
        "ggml-blas",
        "ggml-base",
    ];
    let has_static_archive = |name: &str| {
        let unix_archive = format!("lib{name}.a");
        let win_archive = format!("{name}.lib");
        libs.iter().any(|p| {
            matches!(
                p.file_name().and_then(|f| f.to_str()),
                Some(f) if f == unix_archive || f == win_archive
            )
        })
    };
    for name in ordered_names {
        if has_static_archive(name) {
            println!("cargo:rustc-link-lib=static={name}");
            // Static ggml-vulkan embeds runtime shader compilation via shaderc.
            if name == "ggml-vulkan" && use_vulkan {
                if has_static_archive("ggml-vulkan-shaderc-combined") {
                    println!("cargo:rustc-link-lib=static=ggml-vulkan-shaderc-combined");
                } else if has_static_archive("shaderc_combined") {
                    println!("cargo:rustc-link-lib=static=shaderc_combined");
                }
            }
        }
    }

    // Link platform & backend runtime libraries.
    if target_os == "linux" {
        println!("cargo:rustc-link-lib=stdc++");
        println!("cargo:rustc-link-lib=m");
        println!("cargo:rustc-link-lib=pthread");
        println!("cargo:rustc-link-lib=dl");
        if use_vulkan {
            println!("cargo:rerun-if-env-changed=VULKAN_SDK");
            if let Ok(vulkan_sdk) = env::var("VULKAN_SDK") {
                let lib_dir = PathBuf::from(&vulkan_sdk).join("lib");
                if lib_dir.is_dir() {
                    println!("cargo:rustc-link-search=native={}", lib_dir.display());
                }
            }
            println!("cargo:rustc-link-lib=vulkan");
        }
        if use_cuda {
            println!("cargo:rustc-link-lib=cuda");
            println!("cargo:rustc-link-lib=cudart");
            println!("cargo:rustc-link-lib=cublas");
            println!("cargo:rustc-link-lib=cublasLt");
        }
    } else if target_os == "macos" {
        println!("cargo:rustc-link-lib=c++");
        println!("cargo:rustc-link-lib=framework=Accelerate");
        if use_metal {
            println!("cargo:rustc-link-lib=framework=Metal");
            println!("cargo:rustc-link-lib=framework=Foundation");
            println!("cargo:rustc-link-lib=framework=MetalKit");
        }
    } else if target_os == "windows" {
        println!("cargo:rustc-link-lib=advapi32");
        if use_vulkan {
            println!("cargo:rerun-if-env-changed=VULKAN_SDK");
            if let Ok(vulkan_sdk) = env::var("VULKAN_SDK") {
                let lib_dir = PathBuf::from(&vulkan_sdk).join("Lib");
                if lib_dir.is_dir() {
                    println!("cargo:rustc-link-search=native={}", lib_dir.display());
                }
            }
            println!("cargo:rustc-link-lib=vulkan-1");
        }
        if use_cuda {
            println!("cargo:rustc-link-lib=cuda");
            println!("cargo:rustc-link-lib=cudart");
            println!("cargo:rustc-link-lib=cublas");
            println!("cargo:rustc-link-lib=cublasLt");
        }
    }
}

fn which_ninja() -> bool {
    std::process::Command::new("ninja")
        .arg("--version")
        .output()
        .map(|o| o.status.success())
        .unwrap_or(false)
}
