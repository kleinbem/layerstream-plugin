use std::path::PathBuf;
use std::time::Duration;

use anyhow::{Result, bail};
use clap::Args;
use layerstream_core::{
    HardwareProfile, KvCacheType, ProfileOverride, StreamEngine, hf, probe_storage_mib_per_s,
};
use layerstream_server::{
    ModelRegistry, OVERSIZE_GUARD_BYTES, ServerConfig, VRAM_FIT_HEADROOM_BYTES,
    evaluate_slow_storage_guard,
};

#[derive(Debug, Clone, Args)]
#[expect(clippy::struct_excessive_bools, reason = "clap CLI flags struct")]
pub struct EngineArgs {
    /// GGUF model path or `hf://org/repo:file.gguf` (optionally prefixed with `alias=`). Repeatable.
    #[arg(long = "model", value_name = "SPEC")]
    pub models: Vec<String>,

    /// Directory containing `.gguf` models to advertise lazily (0 MB model/KV weights idle).
    #[arg(long, env = "LAYERSTREAM_MODELS_DIR")]
    pub models_dir: Option<PathBuf>,

    /// Optional tiny resident draft GGUF (local path or `hf://org/repo:file.gguf`) for speculative verification.
    #[arg(long, env = "LAYERSTREAM_DRAFT_MODEL", value_name = "PATH_OR_HF")]
    pub draft_model: Option<String>,

    /// Local cache directory for `hf://` model pulls (defaults to `$XDG_CACHE_HOME/layerstream/models`).
    #[arg(long, env = "LAYERSTREAM_CACHE_DIR")]
    pub cache_dir: Option<PathBuf>,

    /// Context window size in tokens.
    #[arg(long, default_value_t = 4096)]
    pub ctx_size: u32,

    /// VRAM budget in MiB for automatic hybrid partial-residency (`auto` probes free GPU memory safely, `0` = minimum VRAM).
    #[arg(long, default_value = "auto", value_name = "AUTO_OR_MB")]
    pub vram_budget_mb: String,

    /// KV cache quantization type: f16, q8_0 (2x smaller, recommended), or q4_0 (4x smaller).
    #[arg(long, default_value = "q8_0")]
    pub kv_cache_type: String,

    /// Seconds of idle time before freeing model/KV GPU buffers and terminating the GPU worker
    /// (default: 60; 0 = free immediately after each request so host runtimes reclaim 100% of VRAM/UMA).
    #[arg(long)]
    pub idle_timeout_secs: Option<u64>,

    /// Run GPU inference in-process instead of an isolated on-demand worker subprocess
    /// (retains GPU driver/CUDA context memory after idle eviction).
    #[arg(long)]
    pub in_process: bool,

    /// Allow streaming oversize models even on slow storage (<150 MiB/s) or non-O_DIRECT mounts (for batch jobs).
    #[arg(long)]
    pub allow_slow: bool,

    /// Hardware/OS capability profile: `auto` (probe RAM, GPU topology & storage), `edge`, `balanced`, or `performance`.
    #[arg(long, env = "LAYERSTREAM_HARDWARE_PROFILE", default_value = "auto")]
    pub profile: String,

    /// Optional explicit TinyLFU hot-expert RAM cache cap in MiB (defaults to RAM-tier auto).
    #[arg(long, env = "LAYERSTREAM_EXPERT_CACHE_MB")]
    pub expert_cache_mb: Option<usize>,

    /// Attach plugin mode to an already-running `layerstream serve` OpenAI endpoint URL
    /// (e.g. `http://127.0.0.1:8080/v1`) instead of spawning a local managed server.
    #[arg(long, env = "LAYERSTREAM_ATTACH_URL", value_name = "URL")]
    pub url: Option<String>,

    // Hidden internal/CI flags kept out of normal `--help` to prevent footguns.
    #[arg(long, hide = true)]
    pub batch_size: Option<u32>,

    #[arg(long, hide = true)]
    pub threads: Option<u32>,

    #[arg(long, hide = true)]
    pub no_gpu: bool,

    #[arg(long, hide = true)]
    pub low_vram: bool,

    #[arg(long, default_value_t = 8, hide = true)]
    pub max_draft_tokens: usize,
}

/// Returns true when a `--draft-model` / `[plugin.settings].draft_model` value requests
/// automatic family-matched draft model discovery (`"auto"`, case-insensitive).
pub fn is_auto_draft_spec(spec: &str) -> bool {
    spec.trim().eq_ignore_ascii_case("auto")
}

/// Resolves `draft_model="auto"` for a single target GGUF using isolated GPU probing
/// (never pinning a CUDA/Vulkan driver context in the parent coordinator process).
pub fn resolve_auto_draft_for_target(
    target_path: &std::path::Path,
    cache_root: &std::path::Path,
    use_gpu: bool,
    cached_free_vram: &mut Option<Option<u64>>,
) -> Result<Option<PathBuf>> {
    let target = hf::ResolvedModel {
        local_path: target_path.to_path_buf(),
        source_uri: None,
        resolved_repo: None,
        selected_quant: None,
    };
    let resolved = hf::resolve_auto_draft_model_with_probe(
        &target,
        Some(cache_root.to_path_buf()),
        None,
        use_gpu,
        None,
        || {
            *cached_free_vram.get_or_insert_with(|| {
                crate::mesh_adapter::ops::probe_gpu_memory_for_state(true, true)
                    .map(|(free, _)| free)
            })
        },
    )?;
    Ok(resolved.map(|m| m.local_path))
}

#[derive(Debug, Clone)]
pub struct DeferredPullPlan {
    pub models: Vec<String>,
    pub models_dir: Option<PathBuf>,
    pub draft_model: Option<String>,
    pub cache_root: PathBuf,
    pub use_gpu: bool,
    pub allow_slow: bool,
}

impl DeferredPullPlan {
    pub fn has_sources(&self) -> bool {
        !self.models.is_empty() || self.models_dir.is_some()
    }

    /// Returns a filesystem path suitable for `HardwareProfile::detect` (mount / dm-crypt
    /// inspection) without opening or reading any GGUF file, preserving model-storage profiling
    /// when local models are deferred for background preflight.
    pub fn storage_probe_path(&self) -> Option<PathBuf> {
        for spec in &self.models {
            let raw = match spec.split_once('=') {
                Some((_, rhs)) if !rhs.is_empty() => rhs,
                _ => spec.as_str(),
            };
            if raw.starts_with("hf://") {
                continue;
            }
            let p = PathBuf::from(raw);
            if p.is_dir() {
                return Some(p);
            }
            if let Some(parent) = p
                .parent()
                .filter(|d| !d.as_os_str().is_empty() && d.exists())
            {
                return Some(parent.to_path_buf());
            }
            if p.exists() {
                return Some(p);
            }
        }
        self.models_dir.clone()
    }

    pub fn execute(&self) -> Result<ModelRegistry> {
        let mut resolved_models = Vec::with_capacity(self.models.len());
        for spec in &self.models {
            resolved_models.push(hf::resolve_model_spec(spec, &self.cache_root)?);
        }
        let auto_draft =
            self.has_sources() && self.draft_model.as_deref().is_some_and(is_auto_draft_spec);
        let resolved_draft = if self.has_sources() && !auto_draft {
            match self.draft_model.as_deref() {
                Some(spec) => Some(hf::resolve_path_or_hf(spec, &self.cache_root)?),
                None => None,
            }
        } else {
            None
        };
        let mut registry = ModelRegistry::from_sources(
            &resolved_models,
            self.models_dir.as_deref(),
            resolved_draft,
        )?;
        if auto_draft {
            let targets: Vec<(String, PathBuf)> = registry
                .list()
                .into_iter()
                .map(|m| (m.id.clone(), m.path.clone()))
                .collect();
            let mut cached_free_vram = None;
            for (id, path) in targets {
                if let Some(draft_path) = resolve_auto_draft_for_target(
                    &path,
                    &self.cache_root,
                    self.use_gpu,
                    &mut cached_free_vram,
                )? {
                    registry.set_draft_path(&id, draft_path);
                }
            }
        }
        run_preflight_checks(&registry, self.use_gpu, self.allow_slow, false)?;
        Ok(registry)
    }

    /// Cache-only counterpart to `execute` for tests: never triggers network downloads.
    #[cfg(test)]
    pub fn try_execute_cached(&self) -> Result<Option<ModelRegistry>> {
        let mut resolved_models = Vec::with_capacity(self.models.len());
        for spec in &self.models {
            let Some(resolved) = hf::resolve_model_spec_cached_only(spec, &self.cache_root) else {
                return Ok(None);
            };
            resolved_models.push(resolved);
        }
        let resolved_draft = if self.has_sources() {
            match self.draft_model.as_deref() {
                Some(spec) if is_auto_draft_spec(spec) => None,
                Some(spec) => match hf::resolve_path_or_hf_cached_only(spec, &self.cache_root) {
                    Some(path) => Some(path),
                    None => return Ok(None),
                },
                None => None,
            }
        } else {
            None
        };
        let registry = ModelRegistry::from_sources(
            &resolved_models,
            self.models_dir.as_deref(),
            resolved_draft,
        )?;
        run_preflight_checks(&registry, self.use_gpu, self.allow_slow, false)?;
        Ok(Some(registry))
    }
}

fn dir_has_gguf_entries(dir: &std::path::Path) -> bool {
    let Ok(entries) = std::fs::read_dir(dir) else {
        return true;
    };
    entries.filter_map(Result::ok).any(|entry| {
        entry
            .path()
            .extension()
            .and_then(|s| s.to_str())
            .is_some_and(|ext| ext.eq_ignore_ascii_case("gguf"))
    })
}

impl EngineArgs {
    /// Returns true if any configured `--model` or `--draft-model` requires a network `hf://` pull.
    #[cfg(test)]
    pub fn has_uncached_hf(&self) -> bool {
        if !self.has_model_sources() {
            return false;
        }
        let cache_root = self.cache_dir.clone().unwrap_or_else(hf::default_cache_dir);
        if self
            .models
            .iter()
            .any(|spec| !hf::is_model_spec_cached(spec, &cache_root))
        {
            return true;
        }
        if let Some(draft) = self.draft_model.as_deref()
            && !is_auto_draft_spec(draft)
            && !hf::is_path_or_hf_cached(draft, &cache_root)
        {
            return true;
        }
        false
    }

    /// Returns true if at least one model source (`--model` or `--models-dir`) was configured.
    pub fn has_model_sources(&self) -> bool {
        !self.models.is_empty() || self.models_dir.is_some()
    }

    pub fn into_server_config(self) -> Result<ServerConfig> {
        let (mut cfg, deferred) = self.into_server_config_with_deferred(false, None)?;
        if let Some(plan) = deferred {
            cfg.registry = plan.execute()?;
        }
        Ok(cfg)
    }

    /// Builds a `ServerConfig`; when `defer_uncached_hf == true` (Mesh-LLM plugin mode),
    /// uncached `hf://` pulls are deferred to a background task so the plugin connects to
    /// `MESH_LLM_PLUGIN_ENDPOINT` immediately without tripping the host's 10 s connect timeout.
    ///
    /// Note: intentionally does NOT probe GPU drivers at startup so the coordinator process stays
    /// at ~10 MiB RSS / 0 B GPU driver context while idle. Explicit GPU checks happen in `check`
    /// / `recommend` and lazily inside the GPU worker on first inference request.
    pub fn into_server_config_with_deferred(
        self,
        defer_uncached_hf: bool,
        managed_idle_timeout_secs: Option<u64>,
    ) -> Result<(ServerConfig, Option<DeferredPullPlan>)> {
        let use_gpu = !self.no_gpu;

        let cache_root = self.cache_dir.clone().unwrap_or_else(hf::default_cache_dir);

        let n_threads = self.threads.unwrap_or_else(|| {
            if use_gpu {
                // Keep CPU cores free for kernel NVMe/dm-crypt BIOs and HTTP serving when GPU executes layers.
                2
            } else {
                std::thread::available_parallelism()
                    .map(|n| n.get().min(8) as u32)
                    .unwrap_or(4)
            }
        });

        let kv_cache_type: KvCacheType = self
            .kv_cache_type
            .parse()
            .map_err(|e| anyhow::anyhow!("invalid --kv-cache-type: {e}"))?;

        let (vram_budget_auto, vram_budget_bytes) =
            if self.vram_budget_mb.eq_ignore_ascii_case("auto") {
                (true, 0u64)
            } else {
                let mb: u64 = self.vram_budget_mb.parse().map_err(|_| {
                anyhow::anyhow!(
                    "invalid --vram-budget-mb '{}' (expected 'auto' or non-negative integer MiB)",
                    self.vram_budget_mb
                )
            })?;
                (false, mb.saturating_mul(1024 * 1024))
            };

        let effective_idle_timeout_secs = self
            .idle_timeout_secs
            .or(managed_idle_timeout_secs)
            .unwrap_or(60);

        let profile_override: ProfileOverride = self
            .profile
            .parse()
            .map_err(|e| anyhow::anyhow!("invalid --profile: {e}"))?;
        let effective_override = if self.low_vram && profile_override == ProfileOverride::Auto {
            ProfileOverride::Edge
        } else {
            profile_override
        };

        let has_sources = self.has_model_sources();
        let plan = DeferredPullPlan {
            models: self.models,
            models_dir: self.models_dir,
            draft_model: if has_sources { self.draft_model } else { None },
            cache_root: cache_root.clone(),
            use_gpu,
            allow_slow: self.allow_slow,
        };
        let (registry, deferred) = if defer_uncached_hf {
            // Defer CLI model preparation (including local/cached storage preflight probes) to
            // background preparation so the plugin connects to MESH_LLM_PLUGIN_ENDPOINT within
            // the host's connect timeout even on slow storage.
            let needs_bg_prep = !plan.models.is_empty()
                || plan.models_dir.as_deref().is_some_and(dir_has_gguf_entries);
            if needs_bg_prep {
                (ModelRegistry::default(), Some(plan))
            } else {
                (ModelRegistry::default(), None)
            }
        } else {
            (plan.execute()?, None)
        };

        let deferred_probe_path = deferred
            .as_ref()
            .and_then(DeferredPullPlan::storage_probe_path);
        let probe_path = registry
            .list()
            .first()
            .map(|m| m.path.as_path())
            .or(deferred_probe_path.as_deref())
            .unwrap_or(cache_root.as_path());
        let hw_profile = HardwareProfile::detect(probe_path, use_gpu, false, effective_override);
        let fp = layerstream_core::hardware_fingerprint(&hw_profile);
        let saved_tuning =
            layerstream_core::TunedProfile::load(&layerstream_core::default_tuning_dir(), &fp)
                .ok()
                .flatten();
        let prefer_direct_io = saved_tuning
            .as_ref()
            .map(|t| t.best_prefer_direct_io)
            .unwrap_or(true);
        let n_batch = self.batch_size.unwrap_or(hw_profile.recommended_n_batch);
        let cpu_embeddings = self.low_vram || hw_profile.recommended_cpu_embeddings;
        let stream_head = self.low_vram || hw_profile.recommended_stream_head;
        let io_threads = saved_tuning
            .as_ref()
            .map(|t| t.best_io_threads)
            .unwrap_or(hw_profile.recommended_io_threads);
        let expert_cache_bytes = self
            .expert_cache_mb
            .map(|mb| mb.saturating_mul(1024 * 1024));
        tracing::info!(
            profile = %hw_profile.label(),
            n_batch,
            recommended_io_threads = io_threads,
            prefer_direct_io,
            expert_cache_mb = ?self.expert_cache_mb,
            tuned_profile_loaded = saved_tuning.is_some(),
            cpu_embeddings,
            stream_head,
            "resolved hardware/OS capability profile"
        );

        Ok((
            ServerConfig {
                registry,
                n_ctx: self.ctx_size,
                n_batch,
                n_threads,
                resident_layers: None,
                vram_budget_bytes,
                vram_budget_auto,
                kv_cache_type,
                use_gpu,
                allow_slow: self.allow_slow,
                prefer_direct_io,
                cpu_embeddings,
                cpu_head: false,
                stream_head,
                moe_active_streaming: true,
                io_threads: Some(io_threads),
                expert_cache_bytes,
                idle_timeout: Duration::from_secs(effective_idle_timeout_secs),
                enable_ngram_speculation: true,
                max_draft_tokens: self.max_draft_tokens,
                max_queued_requests: 8,
            },
            deferred,
        ))
    }
}

/// Validates storage throughput, GPU memory, and draft pairings at startup and logs a clear
/// performance verdict so users know up front whether a setup will be fast or slow (and why).
pub fn run_preflight_checks(
    registry: &ModelRegistry,
    use_gpu: bool,
    allow_slow: bool,
    print_report: bool,
) -> Result<()> {
    // Only initialize the GPU driver during explicit `check` reports; in `serve` / `plugin`
    // startup keep cold GPU memory strictly at 0 MB (no ~325 MiB CUDA primary context pinned
    // while idle) so resident runtimes like Mesh-LLM Skippy have full headroom.
    let gpu_mem = if print_report {
        StreamEngine::probe_gpu_memory(use_gpu)
    } else {
        None
    };
    if print_report {
        match gpu_mem {
            Some((free_b, total_b)) => {
                println!(
                    "GPU memory: {} MiB free / {} MiB total",
                    free_b / (1024 * 1024),
                    total_b / (1024 * 1024)
                );
            }
            None if use_gpu => {
                bail!("no usable GPU device found (CUDA/Vulkan/Metal)");
            }
            None => {
                println!("GPU memory: disabled (--no-gpu test mode)");
            }
        }
        let check_path = registry
            .list()
            .first()
            .map(|m| m.path.as_path())
            .unwrap_or_else(|| std::path::Path::new("."));
        let prof = HardwareProfile::detect(check_path, use_gpu, false, ProfileOverride::Auto);
        println!(
            "Hardware profile: {} (recommended n_batch={}, io_threads={})",
            prof.label(),
            prof.recommended_n_batch,
            prof.recommended_io_threads
        );
    }

    for entry in registry.list() {
        let size_bytes = entry.meta.total_file_bytes;
        let size_gib = size_bytes as f64 / (1024.0 * 1024.0 * 1024.0);
        let fits_in_vram = gpu_mem
            .map(|(free_b, _)| size_bytes.saturating_add(VRAM_FIT_HEADROOM_BYTES) < free_b)
            .unwrap_or(false);

        let probe_res = probe_storage_mib_per_s(&entry.path, true).ok();
        let (mib_s, direct_ok) = probe_res.unwrap_or((0.0, false));
        let is_oversize = size_bytes >= OVERSIZE_GUARD_BYTES && !fits_in_vram;

        // In GPU-free parent startup (`print_report == false`, `gpu_mem == None`), emit an early
        // advisory warning here while deferring VRAM-aware rejection to the inference process
        // (`AppState::load_pair`) so the idle parent never pins a GPU driver context.
        if let Some(warn_msg) = evaluate_slow_storage_guard(
            &entry.id,
            size_bytes,
            use_gpu,
            allow_slow,
            gpu_mem,
            !print_report,
            probe_res.map(|(m, _)| m),
        )? {
            tracing::warn!("{warn_msg}");
        }

        if is_oversize && !direct_ok {
            tracing::warn!(
                model = %entry.id,
                path = %entry.path.display(),
                "O_DIRECT/F_NOCACHE unavailable on this mount (e.g. tmpfs/FUSE/NFS); OS page cache may grow during streaming"
            );
        }

        let est_stream_mib = (size_bytes as f64 / (1024.0 * 1024.0)).saturating_sub_f64(
            gpu_mem.map_or(0.0, |(f, _)| (f as f64 * 0.45) / (1024.0 * 1024.0)),
        );
        let base_tps = if est_stream_mib > 1.0 && mib_s > 1.0 {
            mib_s / est_stream_mib
        } else {
            0.0
        };

        let verdict = if fits_in_vram {
            format!(
                "GOOD (100% resident in VRAM, {size_gib:.2} GiB — no SSD streaming needed; native mesh-llm/Skippy also works directly)"
            )
        } else if entry.draft_path.is_some() {
            format!(
                "GOOD ({size_gib:.2} GiB streamed + draft speculator, storage={mib_s:.0} MiB/s, direct_io={direct_ok}, est ~{:.2}-{:.2} tok/s)",
                base_tps * 2.5,
                base_tps * 5.0
            )
        } else if size_bytes >= 4 * 1024 * 1024 * 1024 {
            format!(
                "SLOW ({size_gib:.2} GiB streamed without --draft-model, storage={mib_s:.0} MiB/s, est ~{base_tps:.2} tok/s; add a small same-family --draft-model for 3-5x speedup or use a sparse MoE GGUF)"
            )
        } else {
            format!("OK ({size_gib:.2} GiB, storage={mib_s:.0} MiB/s, direct_io={direct_ok})")
        };

        if print_report {
            println!("Model '{}': {verdict}", entry.id);
        } else if verdict.starts_with("SLOW") {
            tracing::warn!(model = %entry.id, "{verdict}");
        } else {
            tracing::info!(model = %entry.id, "{verdict}");
        }
    }
    Ok(())
}

trait SaturatingSubF64 {
    fn saturating_sub_f64(self, rhs: f64) -> f64;
}

impl SaturatingSubF64 for f64 {
    fn saturating_sub_f64(self, rhs: f64) -> f64 {
        (self - rhs).max(0.0)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn base_args() -> EngineArgs {
        EngineArgs {
            models: Vec::new(),
            models_dir: None,
            draft_model: None,
            cache_dir: Some(std::env::temp_dir().join("ls-cfg-test-cache")),
            ctx_size: 2048,
            vram_budget_mb: "auto".to_string(),
            kv_cache_type: "q8_0".to_string(),
            idle_timeout_secs: None,
            in_process: false,
            allow_slow: true,
            profile: "auto".to_string(),
            expert_cache_mb: None,
            url: None,
            batch_size: Some(256),
            threads: None,
            no_gpu: true,
            low_vram: false,
            max_draft_tokens: 4,
        }
    }

    #[test]
    fn engine_args_validation_vram_budget_and_deferred_hf_detection() {
        let mut args = base_args();
        assert!(!args.has_model_sources());
        assert!(!args.has_uncached_hf());

        // Numeric vram_budget_mb + managed_idle_timeout_secs fallback
        args.vram_budget_mb = "2048".to_string();
        args.no_gpu = false;
        let (cfg, deferred) = args
            .into_server_config_with_deferred(false, Some(45))
            .expect("valid numeric vram budget");
        assert!(deferred.is_none());
        assert!(!cfg.vram_budget_auto);
        assert_eq!(cfg.vram_budget_bytes, 2048 * 1024 * 1024);
        assert_eq!(cfg.idle_timeout, Duration::from_secs(45));
        assert_eq!(cfg.n_threads, 2);

        // Invalid vram_budget_mb -> error
        let mut bad_vram = base_args();
        bad_vram.vram_budget_mb = "not-a-number".to_string();
        assert!(bad_vram.into_server_config().is_err());

        // Invalid kv_cache_type -> error
        let mut bad_kv = base_args();
        bad_kv.kv_cache_type = "fp99".to_string();
        assert!(bad_kv.into_server_config().is_err());

        // Uncached hf:// draft model with no CLI target sources is skipped (#1636);
        // supplying a CLI target source (such as models_dir) still detects the uncached draft.
        let mut draft_only_hf = base_args();
        draft_only_hf.models.clear();
        draft_only_hf.draft_model = Some("hf://org/nonexistent-repo:draft.gguf".to_string());
        assert!(!draft_only_hf.has_model_sources());
        assert!(!draft_only_hf.has_uncached_hf());
        let (_cfg_draft_only, deferred_draft_only) = draft_only_hf
            .clone()
            .into_server_config_with_deferred(true, None)
            .expect("draft-only managed startup skips CLI draft resolution");
        assert!(deferred_draft_only.is_none());
        draft_only_hf.models_dir = Some(std::env::temp_dir());
        assert!(draft_only_hf.has_model_sources());
        assert!(draft_only_hf.has_uncached_hf());
        draft_only_hf.draft_model = None;
        assert!(!draft_only_hf.has_uncached_hf());

        // Uncached hf:// model + draft triggers deferred pull plan
        let mut hf_args = base_args();
        hf_args.models = vec!["hf://org/nonexistent-repo:model.gguf".to_string()];
        hf_args.draft_model = Some("hf://org/nonexistent-repo:draft.gguf".to_string());
        assert!(hf_args.has_model_sources());
        assert!(hf_args.has_uncached_hf());
        let (_cfg2, deferred2) = hf_args
            .into_server_config_with_deferred(true, None)
            .expect("deferred hf plan");
        let plan2 = deferred2.expect("deferred hf plan");
        assert!(plan2.try_execute_cached().unwrap().is_none());

        let draft_miss_plan = DeferredPullPlan {
            models: Vec::new(),
            models_dir: Some(std::env::temp_dir()),
            draft_model: Some("hf://org/nonexistent-repo:draft.gguf".to_string()),
            cache_root: plan2.cache_root.clone(),
            use_gpu: false,
            allow_slow: false,
        };
        assert!(draft_miss_plan.try_execute_cached().unwrap().is_none());

        // Draft-only plan with no CLI sources succeeds with an empty registry without resolving draft.
        let empty_sources_plan = DeferredPullPlan {
            models: Vec::new(),
            models_dir: None,
            draft_model: Some("hf://org/nonexistent-repo:draft.gguf".to_string()),
            cache_root: plan2.cache_root,
            use_gpu: false,
            allow_slow: false,
        };
        assert!(
            empty_sources_plan
                .try_execute_cached()
                .unwrap()
                .expect("empty sources cache hit")
                .is_empty()
        );

        // Invalid --profile -> error
        let mut bad_prof = base_args();
        bad_prof.profile = "turbo-invalid".to_string();
        assert!(bad_prof.into_server_config().is_err());

        // --low-vram with auto profile upgrades to Edge; explicit profile is preserved
        let mut low_vram_args = base_args();
        low_vram_args.batch_size = None;
        low_vram_args.low_vram = true;
        let (low_cfg, _) = low_vram_args
            .into_server_config_with_deferred(false, None)
            .expect("low_vram auto profile");
        assert_eq!(low_cfg.n_batch, 256);
        assert!(low_cfg.cpu_embeddings);
        assert!(low_cfg.stream_head);
        assert!(low_cfg.n_threads >= 1);

        let mut perf_args = base_args();
        perf_args.batch_size = None;
        perf_args.no_gpu = false;
        perf_args.profile = "performance".to_string();
        let (perf_cfg, _) = perf_args
            .into_server_config_with_deferred(false, None)
            .expect("performance profile");
        assert!(perf_cfg.n_batch >= 512);

        // SaturatingSubF64 clamps negative values to 0.0
        assert_eq!(10.0_f64.saturating_sub_f64(25.0), 0.0);
        assert_eq!(25.0_f64.saturating_sub_f64(10.0), 15.0);
    }

    #[test]
    fn preflight_checks_cover_report_logging_and_draft_paths() {
        let dir = std::env::temp_dir().join(format!("ls-preflight-test-{}", std::process::id()));
        let _ = std::fs::create_dir_all(&dir);
        let model_path = dir.join("tiny.gguf");
        let draft_path = dir.join("draft.gguf");
        // Write a minimal valid GGUF v3 header with tokenizer.ggml.tokens array so draft compat passes
        let mut gguf = Vec::with_capacity(8192);
        gguf.extend_from_slice(b"GGUF");
        gguf.extend_from_slice(&3u32.to_le_bytes());
        gguf.extend_from_slice(&0u64.to_le_bytes());
        gguf.extend_from_slice(&1u64.to_le_bytes()); // 1 KV
        let k = b"tokenizer.ggml.tokens";
        gguf.extend_from_slice(&(k.len() as u64).to_le_bytes());
        gguf.extend_from_slice(k);
        gguf.extend_from_slice(&9u32.to_le_bytes()); // array
        gguf.extend_from_slice(&8u32.to_le_bytes()); // element type = string
        gguf.extend_from_slice(&2u64.to_le_bytes()); // len = 2
        for tok in [b"a".as_slice(), b"b".as_slice()] {
            gguf.extend_from_slice(&(tok.len() as u64).to_le_bytes());
            gguf.extend_from_slice(tok);
        }
        gguf.resize(8192, 0);
        std::fs::write(&model_path, &gguf).expect("write tiny gguf");
        std::fs::write(&draft_path, &gguf).expect("write draft gguf");

        let plan = DeferredPullPlan {
            models: vec![format!("tiny={}", model_path.display())],
            models_dir: None,
            draft_model: Some(draft_path.display().to_string()),
            cache_root: dir.clone(),
            use_gpu: false,
            allow_slow: true,
        };
        let registry = plan.execute().expect("execute local plan");
        assert_eq!(registry.len(), 1);
        let cached_reg = plan
            .try_execute_cached()
            .expect("try_execute_cached")
            .expect("local cache hit");
        assert_eq!(cached_reg.len(), 1);
        let (defer_cfg, defer_plan) = EngineArgs {
            models: vec![format!("tiny={}", model_path.display())],
            draft_model: Some(draft_path.display().to_string()),
            cache_dir: Some(dir.clone()),
            no_gpu: true,
            allow_slow: true,
            ..base_args()
        }
        .into_server_config_with_deferred(true, None)
        .expect("defer_uncached_hf with local model");
        // Local models defer preflight to background preparation so host connect never blocks (#1637).
        assert!(defer_cfg.registry.is_empty());
        let deferred_local = defer_plan.expect("local model deferred for background preflight");
        assert_eq!(
            deferred_local.storage_probe_path().as_deref(),
            Some(dir.as_path()),
            "deferred local model must preserve its mount path for HardwareProfile::detect"
        );
        let hf_only_plan = DeferredPullPlan {
            models: vec!["hf://org/repo:model.gguf".to_string()],
            models_dir: None,
            draft_model: None,
            cache_root: dir.clone(),
            use_gpu: false,
            allow_slow: true,
        };
        assert_eq!(hf_only_plan.storage_probe_path(), None);
        assert_eq!(deferred_local.execute().expect("bg execute").len(), 1);
        run_preflight_checks(&registry, false, true, true).expect("print_report=true");
        run_preflight_checks(&registry, false, false, false).expect("print_report=false");

        let _ = std::fs::remove_dir_all(&dir);
    }
}
