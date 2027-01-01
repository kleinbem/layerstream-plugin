//! OperationRouter handlers backing both Mesh-LLM MCP/CLI calls and the Svelte 5 Web UI.

use std::path::{Path, PathBuf};
use std::sync::Arc;

use layerstream_core::{
    HardwareProfile, ProfileOverride, StreamEngine, TunedProfile, default_tuning_dir,
    hardware_fingerprint, hf, probe_dir_storage_mib_per_s, probe_storage_mib_per_s,
    run_dir_storage_sweep, run_storage_sweep,
};
use layerstream_server::{
    ModelRegistry, OVERSIZE_GUARD_BYTES, VRAM_FIT_HEADROOM_BYTES, evaluate_slow_storage_guard,
};
use mesh_llm_plugin::{OperationRouter, PluginError, json_schema_operation};
use parking_lot::RwLock as StdRwLock;
use serde_json::{Value, json};
use tokio::sync::Mutex;

use super::BackendHandle;
use super::VERSION;
use super::args::{
    CacheDeleteOpArgs, CheckModelVerdict, CheckResponse, EmptyArgs, HardwareProfileSummary,
    InspectOpArgs, ModelStatusEntry, NegotiatedCaps, RecommendOpArgs, RecommendResponse,
    StatusResponse, TuneMode, TuneOpArgs, TuneResponse, UnloadResponse, trim_non_blank,
};
use super::cache::{delete_cached_model, list_cached_models};

const BYTES_PER_GIB: f64 = 1024.0 * 1024.0 * 1024.0;
const BYTES_PER_MIB: u64 = 1024 * 1024;

/// Collects every on-disk GGUF file required by currently registered models, including
/// primary weights, every shard of split GGUFs, and optional speculative draft models.
pub(super) fn active_model_dependency_paths(registry: &ModelRegistry) -> Vec<PathBuf> {
    fn push_with_shards(path: &Path, out: &mut Vec<PathBuf>) {
        out.push(path.to_path_buf());
        if let (Some(parent), Some(fname)) =
            (path.parent(), path.file_name().and_then(|s| s.to_str()))
        {
            for shard in hf::expand_gguf_shard_filename(fname) {
                let sibling = parent.join(shard);
                if sibling != path {
                    out.push(sibling);
                }
            }
        }
    }

    let mut out = Vec::new();
    for entry in registry.list() {
        push_with_shards(&entry.path, &mut out);
        if let Some(ref draft) = entry.draft_path {
            push_with_shards(draft, &mut out);
        }
    }
    out
}

pub(super) fn summarize_hw_profile(p: &HardwareProfile) -> HardwareProfileSummary {
    HardwareProfileSummary {
        label: p.label(),
        memory_tier: p.memory_tier.as_str().to_string(),
        topology: p.topology.as_str().to_string(),
        storage: p.storage.as_str().to_string(),
        backend: p.backend.clone(),
        recommended_n_batch: p.recommended_n_batch,
        recommended_io_threads: p.recommended_io_threads,
        recommended_cpu_embeddings: p.recommended_cpu_embeddings,
        recommended_stream_head: p.recommended_stream_head,
    }
}

fn kv_cache_type_label(kv: layerstream_core::KvCacheType) -> String {
    match kv {
        layerstream_core::KvCacheType::F16 => "f16",
        layerstream_core::KvCacheType::Q8_0 => "q8_0",
        layerstream_core::KvCacheType::Q4_0 => "q4_0",
    }
    .to_string()
}

pub(super) fn build_status_response(
    plugin_name: &str,
    endpoint_url: &str,
    state: &BackendHandle,
    cache_dir: &Path,
    profile_override: ProfileOverride,
    caps: &NegotiatedCaps,
) -> StatusResponse {
    let cfg = state.config_snapshot();
    let registry = state.registry_snapshot();
    let (loading_status, loading_error) = state.loading_snapshot();
    let loaded = state.is_loaded();
    let state_label = if loading_error.is_some() {
        "error"
    } else if loading_status.is_some() {
        "downloading"
    } else if loaded {
        "loaded"
    } else {
        "idle_0mb_vram"
    };

    let probe_path = registry
        .list()
        .first()
        .map(|m| m.path.as_path())
        .unwrap_or(cache_dir);
    let hw_profile = HardwareProfile::detect(probe_path, cfg.use_gpu, false, profile_override);
    let fp = hardware_fingerprint(&hw_profile);
    let tuned_profile = TunedProfile::load(&default_tuning_dir(), &fp)
        .ok()
        .flatten();

    let models: Vec<ModelStatusEntry> = registry
        .list()
        .into_iter()
        .map(|m| ModelStatusEntry {
            id: m.id.clone(),
            path: m.path.display().to_string(),
            architecture: m.meta.architecture.clone(),
            n_layers: m.meta.n_layers,
            context_length: m.meta.context_length,
            file_bytes: m.meta.total_file_bytes,
            file_gib: m.meta.total_file_bytes as f64 / BYTES_PER_GIB,
            has_draft: m.draft_path.is_some(),
            has_mtp: m.meta.has_mtp,
        })
        .collect();

    StatusResponse {
        plugin_name: plugin_name.to_string(),
        version: VERSION.to_string(),
        endpoint_url: endpoint_url.to_string(),
        state: state_label.to_string(),
        loaded,
        worker_isolated: state.is_isolated(),
        worker_pid: state.worker_pid(),
        loading_status,
        loading_error,
        idle_timeout_secs: cfg.idle_timeout.as_secs(),
        vram_budget_auto: cfg.vram_budget_auto,
        vram_budget_mb: cfg.vram_budget_bytes / BYTES_PER_MIB,
        kv_cache_type: kv_cache_type_label(cfg.kv_cache_type),
        prefer_direct_io: cfg.prefer_direct_io,
        io_threads: cfg.io_threads,
        cache_dir: cache_dir.display().to_string(),
        hardware_profile: summarize_hw_profile(&hw_profile),
        tuned_profile_loaded: tuned_profile.is_some(),
        tuned_profile,
        models,
        telemetry: state.telemetry_snapshot(),
        negotiated_capabilities: caps.clone(),
    }
}

pub(super) fn build_operation_router(
    plugin_name: String,
    endpoint_url: String,
    state: BackendHandle,
    cache_dir: Arc<StdRwLock<PathBuf>>,
    profile_override: Arc<StdRwLock<ProfileOverride>>,
    caps: Arc<Mutex<NegotiatedCaps>>,
) -> OperationRouter {
    let mut router = OperationRouter::new();

    // 1. status
    {
        let state = state.clone();
        let cache_dir = cache_dir.clone();
        let profile_override = profile_override.clone();
        router.add_json_default::<EmptyArgs, Value, _>(
            json_schema_operation::<EmptyArgs>(
                "status",
                "Return live LayerStream residency state (0 MB idle VRAM vs loaded), worker PID, hardware/tuning profiles, registered models, and recent inference telemetry.",
            ),
            move |_args, _ctx| {
                let plugin_name = plugin_name.clone();
                let endpoint_url = endpoint_url.clone();
                let state = state.clone();
                let cache_dir = cache_dir.read().clone();
                let prof = *profile_override.read();
                let caps = caps.clone();
                Box::pin(async move {
                    let negotiated = caps.lock().await.clone();
                    let resp = tokio::task::spawn_blocking(move || {
                        build_status_response(
                            &plugin_name,
                            &endpoint_url,
                            &state,
                            &cache_dir,
                            prof,
                            &negotiated,
                        )
                    })
                    .await
                    .map_err(|e| PluginError::internal(format!("status task failed: {e}")))?;
                    serde_json::to_value(resp).map_err(|e| PluginError::internal(e.to_string()))
                })
            },
        );
    }

    // 2. check
    {
        let state = state.clone();
        let cache_dir = cache_dir.clone();
        let profile_override = profile_override.clone();
        router.add_json_default::<EmptyArgs, Value, _>(
            json_schema_operation::<EmptyArgs>(
                "check",
                "Probe live GPU VRAM/UMA, NVMe O_DIRECT bandwidth, hardware profile, and per-model preflight verdicts.",
            ),
            move |_args, _ctx| {
                let state = state.clone();
                let cache_dir = cache_dir.read().clone();
                let prof = *profile_override.read();
                Box::pin(async move {
                    let resp = tokio::task::spawn_blocking(move || {
                        let cfg = state.config_snapshot();
                        let registry = state.registry_snapshot();
                        let gpu_mem = if cfg.use_gpu {
                            StreamEngine::probe_gpu_memory(true)
                        } else {
                            None
                        };
                        let probe_path = registry
                            .list()
                            .first()
                            .map(|m| m.path.as_path())
                            .unwrap_or(cache_dir.as_path());
                        let hw = HardwareProfile::detect(probe_path, cfg.use_gpu, false, prof);
                        let fp = hardware_fingerprint(&hw);
                        let tuned_loaded = TunedProfile::load(&default_tuning_dir(), &fp)
                            .ok()
                            .flatten()
                            .is_some();
                        let _ = std::fs::create_dir_all(&cache_dir);
                        let cache_storage_mib_s = probe_dir_storage_mib_per_s(&cache_dir);

                        let mut models = Vec::new();
                        for entry in registry.list() {
                            let size_bytes = entry.meta.total_file_bytes;
                            let size_gib = size_bytes as f64 / BYTES_PER_GIB;
                            let fits_in_vram = gpu_mem.is_some_and(|(free_b, _)| {
                                size_bytes.saturating_add(VRAM_FIT_HEADROOM_BYTES) < free_b
                            });
                            let (mib_s, direct_io, probe_err) =
                                match probe_storage_mib_per_s(&entry.path, true) {
                                    Ok((m, dio)) => (m, dio, None),
                                    Err(err) => (0.0, false, Some(format!("storage probe failed: {err:#}"))),
                                };
                            let warning = if let Some(err_msg) = probe_err.clone() {
                                Some(err_msg)
                            } else {
                                match evaluate_slow_storage_guard(
                                    &entry.id,
                                    size_bytes,
                                    cfg.use_gpu,
                                    true, // report warning rather than failing the check RPC
                                    gpu_mem,
                                    false,
                                    Some(mib_s),
                                ) {
                                    Ok(w) => w,
                                    Err(e) => Some(format!("{e:#}")),
                                }
                            };
                            let is_oversize = size_bytes >= OVERSIZE_GUARD_BYTES && !fits_in_vram;
                            let est_stream_mib = ((size_bytes as f64) / (1024.0 * 1024.0)
                                - gpu_mem.map_or(0.0, |(f, _)| (f as f64 * 0.45) / (1024.0 * 1024.0)))
                            .max(0.0);
                            let est_base_tps = if est_stream_mib > 1.0 && mib_s > 1.0 {
                                mib_s / est_stream_mib
                            } else {
                                0.0
                            };
                            let verdict = if probe_err.is_some() {
                                "probe_failed"
                            } else if fits_in_vram {
                                "resident_vram"
                            } else if warning.is_some() {
                                "slow_storage"
                            } else if is_oversize && !direct_io {
                                "no_direct_io"
                            } else {
                                "ok"
                            };
                            models.push(CheckModelVerdict {
                                id: entry.id.clone(),
                                path: entry.path.display().to_string(),
                                size_gib,
                                fits_in_vram,
                                storage_mib_s: mib_s,
                                direct_io,
                                est_base_tps,
                                verdict: verdict.to_string(),
                                warning,
                            });
                        }

                        CheckResponse {
                            use_gpu: cfg.use_gpu,
                            gpu_free_mib: gpu_mem.map(|(f, _)| f / BYTES_PER_MIB),
                            gpu_total_mib: gpu_mem.map(|(_, t)| t / BYTES_PER_MIB),
                            cache_dir: cache_dir.display().to_string(),
                            cache_storage_mib_s,
                            hardware_profile: summarize_hw_profile(&hw),
                            hardware_fingerprint: fp,
                            tuned_profile_loaded: tuned_loaded,
                            models,
                        }
                    })
                    .await
                    .map_err(|e| PluginError::internal(format!("check task failed: {e}")))?;
                    serde_json::to_value(resp).map_err(|e| PluginError::internal(e.to_string()))
                })
            },
        );
    }

    // 3. unload
    {
        let state = state.clone();
        router.add_json_default::<EmptyArgs, Value, _>(
            json_schema_operation::<EmptyArgs>(
                "unload",
                "Immediately evict and reap any active LayerStream GPU worker back to 0 MB VRAM.",
            ),
            move |_args, _ctx| {
                let state = state.clone();
                Box::pin(async move {
                    let unloaded = state.evict_now().await;
                    let resp = UnloadResponse {
                        unloaded,
                        loaded: state.is_loaded(),
                        worker_isolated: state.is_isolated(),
                    };
                    serde_json::to_value(resp).map_err(|e| PluginError::internal(e.to_string()))
                })
            },
        );
    }

    // 4. inspect
    {
        router.add_json::<InspectOpArgs, Value, _>(
            json_schema_operation::<InspectOpArgs>(
                "inspect",
                "Inspect a local or Hugging Face GGUF header (~256 KiB Range read) for architecture, layers, MoE, hybrid-SSM, and built-in MTP heads without downloading weights.",
            ),
            move |args, _ctx| {
                Box::pin(async move {
                    let spec = args.spec.trim().to_string();
                    if spec.is_empty() {
                        return Err(PluginError::invalid_params("spec must not be empty"));
                    }
                    let meta = tokio::task::spawn_blocking(move || {
                        if spec.starts_with("hf://") {
                            let parsed = hf::HfSpec::parse(&spec)?;
                            hf::inspect_remote_gguf(&parsed)
                        } else {
                            hf::inspect_local_gguf(std::path::Path::new(&spec))
                        }
                    })
                    .await
                    .map_err(|e| PluginError::internal(format!("inspect join failed: {e}")))?
                    .map_err(|e| PluginError::invalid_params(format!("{e:#}")))?;

                    let summary = meta.summary_line();
                    let mut val = serde_json::to_value(&meta)
                        .map_err(|e| PluginError::internal(e.to_string()))?;
                    if let Some(obj) = val.as_object_mut() {
                        obj.insert("summary_line".to_string(), json!(summary));
                    }
                    Ok(val)
                })
            },
        );
    }

    // 5. recommend
    {
        let cache_dir = cache_dir.clone();
        router.add_json::<RecommendOpArgs, Value, _>(
            json_schema_operation::<RecommendOpArgs>(
                "recommend",
                "Query a Hugging Face GGUF repository and rank quants for the host's GPU VRAM and NVMe bandwidth with estimated decode speed.",
            ),
            move |args, _ctx| {
                let cache_dir = cache_dir.read().clone();
                Box::pin(async move {
                    let repo = args.repo.trim().to_string();
                    if repo.is_empty() {
                        return Err(PluginError::invalid_params("repo must not be empty"));
                    }
                    let revision = trim_non_blank(args.revision);
                    let free_ram_gb = args.free_ram_gb;
                    let nvme_mib_s = args.nvme_mib_s;
                    let no_draft = args.no_draft;

                    let resp = tokio::task::spawn_blocking(move || -> anyhow::Result<RecommendResponse> {
                        let (repo_id, rev) = hf::parse_repo_and_revision(&repo, revision.as_deref())?;
                        let (free_vram_bytes, vram_fallback) = if let Some(gb) = free_ram_gb {
                            ((gb.max(0.5) * BYTES_PER_GIB) as u64, false)
                        } else if let Some((free, _)) = StreamEngine::probe_gpu_memory(true) {
                            (free, false)
                        } else {
                            // Graceful fallback for headless/CPU-only/iGPU hosts so UI advisor stays usable.
                            ((8.0 * BYTES_PER_GIB) as u64, true)
                        };
                        let storage_bw = if let Some(bw) = nvme_mib_s {
                            bw.max(10.0)
                        } else {
                            let _ = std::fs::create_dir_all(&cache_dir);
                            probe_dir_storage_mib_per_s(&cache_dir).unwrap_or(1500.0)
                        };
                        let candidates = hf::list_hf_gguf_candidates(&repo_id, &rev)?;
                        if candidates.is_empty() {
                            anyhow::bail!("no GGUF files found in {repo_id}@{rev}");
                        }
                        let recs = hf::recommend_candidates(
                            &repo_id,
                            &rev,
                            &candidates,
                            free_vram_bytes,
                            storage_bw,
                            !no_draft,
                        );
                        let header_peek = recs.iter().find(|r| r.recommended).and_then(|best| {
                            let parsed = hf::HfSpec::parse(&best.hf_uri).ok()?;
                            hf::inspect_remote_gguf(&parsed)
                                .ok()
                                .map(|meta| meta.summary_line())
                        });
                        Ok(RecommendResponse {
                            repo_id,
                            revision: rev,
                            free_vram_gib: free_vram_bytes as f64 / BYTES_PER_GIB,
                            vram_fallback,
                            storage_mib_s: storage_bw,
                            draft_enabled: !no_draft,
                            header_peek,
                            candidates: recs,
                        })
                    })
                    .await
                    .map_err(|e| PluginError::internal(format!("recommend join failed: {e}")))?
                    .map_err(|e| PluginError::invalid_params(format!("{e:#}")))?;

                    serde_json::to_value(resp).map_err(|e| PluginError::internal(e.to_string()))
                })
            },
        );
    }

    // 6. tune
    {
        let state = state.clone();
        let cache_dir = cache_dir.clone();
        router.add_json_default::<TuneOpArgs, Value, _>(
            json_schema_operation::<TuneOpArgs>(
                "tune",
                "Inspect the saved storage/I/O tuning profile or run the quality-preserving O_DIRECT I/O benchmark and persist the best profile.",
            ),
            move |args, _ctx| {
                let state = state.clone();
                let cache_dir = cache_dir.read().clone();
                let default_profile = *profile_override.read();
                Box::pin(async move {
                    let mode = args.mode.unwrap_or(TuneMode::Inspect);
                    let model_arg = trim_non_blank(args.model).map(PathBuf::from);
                    let profile_str = trim_non_blank(args.profile);
                    let no_save = args.no_save;

                    let resp = tokio::task::spawn_blocking(move || -> anyhow::Result<TuneResponse> {
                        let resolved_profile = match profile_str {
                            Some(s) => s
                                .parse()
                                .map_err(|e| anyhow::anyhow!("invalid profile: {e}"))?,
                            None => default_profile,
                        };
                        let cfg = state.config_snapshot();
                        let tuning_dir = default_tuning_dir();
                        // Profile the exact storage stack that will be benchmarked:
                        // explicit `model` path when given, otherwise `cache_dir` (the temporary
                        // probe file default) so the saved fingerprint matches the measured drive.
                        let _ = std::fs::create_dir_all(&cache_dir);
                        let probe_path = model_arg.as_deref().unwrap_or(cache_dir.as_path());
                        let hw =
                            HardwareProfile::detect(probe_path, cfg.use_gpu, false, resolved_profile);
                        let fp = hardware_fingerprint(&hw);

                        if mode == TuneMode::Inspect {
                            let existing = TunedProfile::load(&tuning_dir, &fp).ok().flatten();
                            return Ok(TuneResponse {
                                mode: mode.as_str().to_string(),
                                hardware_profile: summarize_hw_profile(&hw),
                                hardware_fingerprint: fp,
                                tuning_dir: tuning_dir.display().to_string(),
                                saved_path: None,
                                profile: existing,
                            });
                        }

                        let tuned = if let Some(ref mp) = model_arg {
                            run_storage_sweep(mp, &hw)?
                        } else {
                            run_dir_storage_sweep(&cache_dir, &hw)?
                        };
                        let saved_path = if no_save {
                            None
                        } else {
                            Some(tuned.save(&tuning_dir)?.display().to_string())
                        };
                        Ok(TuneResponse {
                            mode: mode.as_str().to_string(),
                            hardware_profile: summarize_hw_profile(&hw),
                            hardware_fingerprint: fp,
                            tuning_dir: tuning_dir.display().to_string(),
                            saved_path,
                            profile: Some(tuned),
                        })
                    })
                    .await
                    .map_err(|e| PluginError::internal(format!("tune join failed: {e}")))?
                    .map_err(|e| PluginError::invalid_params(format!("{e:#}")))?;

                    serde_json::to_value(resp).map_err(|e| PluginError::internal(e.to_string()))
                })
            },
        );
    }

    // 7. cache_list
    {
        let state = state.clone();
        let cache_dir = cache_dir.clone();
        router.add_json_default::<EmptyArgs, Value, _>(
            json_schema_operation::<EmptyArgs>(
                "cache_list",
                "List cached GGUF artifacts inside cache_dir with disk usage and active-model status.",
            ),
            move |_args, _ctx| {
                let state = state.clone();
                let cache_dir = cache_dir.read().clone();
                Box::pin(async move {
                    let active_paths = active_model_dependency_paths(&state.registry_snapshot());
                    let resp = tokio::task::spawn_blocking(move || {
                        list_cached_models(&cache_dir, &active_paths)
                    })
                    .await
                    .map_err(|e| PluginError::internal(format!("cache_list join failed: {e}")))?
                    .map_err(|e| PluginError::internal(format!("{e:#}")))?;
                    serde_json::to_value(resp).map_err(|e| PluginError::internal(e.to_string()))
                })
            },
        );
    }

    // 8. cache_delete
    {
        router.add_json::<CacheDeleteOpArgs, Value, _>(
            json_schema_operation::<CacheDeleteOpArgs>(
                "cache_delete",
                "Safely delete a cached GGUF file strictly inside cache_dir (refuses traversal or active registered models) to reclaim NVMe space.",
            ),
            move |args, _ctx| {
                let state = state.clone();
                let cache_dir = cache_dir.read().clone();
                Box::pin(async move {
                    let active_paths = active_model_dependency_paths(&state.registry_snapshot());
                    let rel = args.relative_path;
                    let resp = tokio::task::spawn_blocking(move || {
                        delete_cached_model(&cache_dir, &rel, &active_paths)
                    })
                    .await
                    .map_err(|e| PluginError::internal(format!("cache_delete join failed: {e}")))?
                    .map_err(|e| PluginError::invalid_params(format!("{e:#}")))?;
                    serde_json::to_value(resp).map_err(|e| PluginError::internal(e.to_string()))
                })
            },
        );
    }

    router
}
