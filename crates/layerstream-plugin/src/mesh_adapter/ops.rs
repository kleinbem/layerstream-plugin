//! OperationRouter handlers backing both Mesh-LLM MCP/CLI calls and the Svelte 5 Web UI.

use std::path::{Path, PathBuf};
use std::process::{Command as StdCommand, Stdio};
use std::sync::Arc;
use std::time::{Duration, Instant};

use bytes::Bytes;
use http_body_util::{BodyExt, Full};
use hyper::{Method, Request, header};
use hyper_util::rt::TokioIo;
use layerstream_core::{
    HardwareProfile, ProfileOverride, StreamEngine, TunedProfile, default_tuning_dir,
    hardware_fingerprint, hf, probe_dir_storage_mib_per_s, probe_storage_mib_per_s,
    run_dir_storage_sweep, run_storage_sweep,
};
use layerstream_server::{
    ModelEntry, ModelRegistry, OVERSIZE_GUARD_BYTES, VRAM_FIT_HEADROOM_BYTES,
    evaluate_slow_storage_guard, format_prometheus_metrics,
};
use mesh_llm_plugin::{OperationRouter, PluginError, json_schema_operation};
use parking_lot::RwLock as StdRwLock;
use serde_json::{Value, json};
use tokio::net::TcpStream;
use tokio::sync::Mutex;

use super::BackendHandle;
use super::VERSION;
use super::args::{
    CacheDeleteOpArgs, CheckModelVerdict, CheckResponse, EmptyArgs, HardwareProfileSummary,
    InspectOpArgs, MetricsResponse, ModelStatusEntry, NegotiatedCaps, PullOpArgs, PullResponse,
    RecommendOpArgs, RecommendResponse, RegisterCachedOpArgs, RegisterCachedResponse,
    SearchHfOpArgs, SearchHfResponse, SmokeTestOpArgs, SmokeTestResponse, StatusResponse, TuneMode,
    TuneOpArgs, TuneResponse, UnloadResponse, trim_non_blank,
};
use super::cache::{delete_cached_model, list_cached_models, resolve_cached_gguf};

const BYTES_PER_GIB: f64 = 1024.0 * 1024.0 * 1024.0;
const BYTES_PER_MIB: u64 = 1024 * 1024;
const MAX_SMOKE_PROMPT_CHARS: usize = 4096;
const MAX_SMOKE_TOKENS: u32 = 256;
const SMOKE_TEST_TIMEOUT: Duration = Duration::from_secs(180);
const GPU_PROBE_TIMEOUT: Duration = Duration::from_secs(10);

impl From<&ModelEntry> for ModelStatusEntry {
    fn from(entry: &ModelEntry) -> Self {
        Self {
            id: entry.id.clone(),
            path: entry.path.display().to_string(),
            architecture: entry.meta.architecture.clone(),
            n_layers: entry.meta.n_layers,
            context_length: entry.meta.context_length,
            file_bytes: entry.meta.total_file_bytes,
            file_gib: entry.meta.total_file_bytes as f64 / BYTES_PER_GIB,
            has_draft: entry.draft_path.is_some(),
            has_mtp: entry.meta.has_mtp,
        }
    }
}

fn parse_gpu_probe_output(stdout: &str) -> Option<(u64, u64)> {
    let mut parts = stdout.split_whitespace();
    let free = parts.next()?.parse::<u64>().ok()?;
    let total = parts.next()?.parse::<u64>().ok()?;
    (total > 0 && parts.next().is_none()).then_some((free, total))
}

/// Probes GPU memory without pinning a persistent CUDA/Vulkan driver context in the
/// parent coordinator process when isolated worker mode is active.
pub(crate) fn probe_gpu_memory_for_state(use_gpu: bool, isolated: bool) -> Option<(u64, u64)> {
    if !use_gpu {
        return None;
    }
    if !isolated {
        return StreamEngine::probe_gpu_memory(true);
    }
    let exe = std::env::current_exe().ok()?;
    let mut child = StdCommand::new(exe)
        .arg("_probe_gpu")
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .ok()?;
    let deadline = Instant::now() + GPU_PROBE_TIMEOUT;
    loop {
        match child.try_wait() {
            Ok(Some(status)) => {
                if !status.success() {
                    return None;
                }
                let mut stdout = String::new();
                if let Some(mut pipe) = child.stdout.take() {
                    let _ = std::io::Read::read_to_string(&mut pipe, &mut stdout);
                }
                return parse_gpu_probe_output(&stdout);
            }
            Ok(None) => {
                if Instant::now() >= deadline {
                    let _ = child.kill();
                    let _ = child.wait();
                    tracing::warn!("isolated GPU memory probe timed out");
                    return None;
                }
                std::thread::sleep(Duration::from_millis(25));
            }
            Err(_) => {
                let _ = child.kill();
                let _ = child.wait();
                return None;
            }
        }
    }
}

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
        .map(ModelStatusEntry::from)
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
        let endpoint_url = endpoint_url.clone();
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
                        let gpu_mem =
                            probe_gpu_memory_for_state(cfg.use_gpu, state.is_isolated());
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
        let state = state.clone();
        let cache_dir = cache_dir.clone();
        router.add_json::<RecommendOpArgs, Value, _>(
            json_schema_operation::<RecommendOpArgs>(
                "recommend",
                "Query a Hugging Face GGUF repository and rank quants for the host's GPU VRAM and NVMe bandwidth with estimated decode speed.",
            ),
            move |args, _ctx| {
                let state = state.clone();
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
                        let cfg = state.config_snapshot();
                        let (repo_id, rev) = hf::parse_repo_and_revision(&repo, revision.as_deref())?;
                        let (free_vram_bytes, vram_fallback) = if let Some(gb) = free_ram_gb {
                            ((gb.max(0.5) * BYTES_PER_GIB) as u64, false)
                        } else if let Some((free, _)) =
                            probe_gpu_memory_for_state(cfg.use_gpu, state.is_isolated())
                        {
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
                        // Keep `TuneMode::Inspect` strictly read-only without creating directories.
                        if mode == TuneMode::Run && model_arg.is_none() {
                            let _ = std::fs::create_dir_all(&cache_dir);
                        }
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
        let state = state.clone();
        let cache_dir = cache_dir.clone();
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

    // 9. pull
    {
        let cache_dir = cache_dir.clone();
        router.add_json::<PullOpArgs, Value, _>(
            json_schema_operation::<PullOpArgs>(
                "pull",
                "Download and verify a Hugging Face GGUF model (and all sibling shards) into cache_dir.",
            ),
            move |args, _ctx| {
                let cache_dir = cache_dir.read().clone();
                Box::pin(async move {
                    let spec = args.spec.trim().to_string();
                    if !spec.starts_with("hf://") {
                        return Err(PluginError::invalid_params(
                            "spec must be a Hugging Face URI starting with 'hf://'",
                        ));
                    }
                    hf::HfSpec::parse(&spec)
                        .map_err(|e| PluginError::invalid_params(format!("{e:#}")))?;

                    let resp = tokio::task::spawn_blocking(move || -> anyhow::Result<PullResponse> {
                        let local_path = hf::ensure_hf_downloaded(&spec, &cache_dir)?;
                        let (shard_count, total_bytes) = measure_downloaded_shards(&local_path);
                        Ok(PullResponse {
                            spec,
                            local_path: local_path.display().to_string(),
                            shard_count,
                            total_bytes,
                            total_gib: total_bytes as f64 / BYTES_PER_GIB,
                        })
                    })
                    .await
                    .map_err(|e| PluginError::internal(format!("pull join failed: {e}")))?
                    .map_err(|e| PluginError::internal(format!("{e:#}")))?;
                    serde_json::to_value(resp).map_err(|e| PluginError::internal(e.to_string()))
                })
            },
        );
    }

    // 10. smoke_test
    {
        let endpoint_url = endpoint_url.clone();
        let state = state.clone();
        router.add_json::<SmokeTestOpArgs, Value, _>(
            json_schema_operation::<SmokeTestOpArgs>(
                "smoke_test",
                "Run a bounded chat-completion smoke test against a registered model and return the reply alongside live decode tok/s and streaming I/O telemetry.",
            ),
            move |args, _ctx| {
                let endpoint_url = endpoint_url.clone();
                let state = state.clone();
                Box::pin(async move {
                    let prompt = args.prompt.trim().to_string();
                    if prompt.is_empty() {
                        return Err(PluginError::invalid_params("prompt must not be empty"));
                    }
                    if prompt.chars().count() > MAX_SMOKE_PROMPT_CHARS {
                        return Err(PluginError::invalid_params(format!(
                            "prompt exceeds maximum length of {MAX_SMOKE_PROMPT_CHARS} characters"
                        )));
                    }
                    let max_tokens = args.max_tokens.unwrap_or(32).clamp(1, MAX_SMOKE_TOKENS);
                    let temperature = args.temperature.unwrap_or(0.0);
                    if !temperature.is_finite() || !(0.0..=2.0).contains(&temperature) {
                        return Err(PluginError::invalid_params(
                            "temperature must be between 0.0 and 2.0",
                        ));
                    }

                    let registry = state.registry_snapshot();
                    let requested = trim_non_blank(args.model);
                    let model_id = match requested {
                        Some(id) => {
                            if registry.get(&id).is_none() {
                                return Err(PluginError::invalid_params(format!(
                                    "model '{id}' is not registered"
                                )));
                            }
                            id
                        }
                        None => registry
                            .list()
                            .first()
                            .map(|m| m.id.clone())
                            .ok_or_else(|| {
                                PluginError::invalid_params(
                                    "no models are registered for smoke_test",
                                )
                            })?,
                    };

                    let resp = run_loopback_smoke_test(
                        &endpoint_url,
                        &state,
                        &model_id,
                        &prompt,
                        max_tokens,
                        temperature,
                        args.enable_thinking,
                    )
                    .await
                    .map_err(|e| PluginError::internal(format!("{e:#}")))?;

                    serde_json::to_value(resp).map_err(|e| PluginError::internal(e.to_string()))
                })
            },
        );
    }

    // 11. search_hf
    {
        router.add_json::<SearchHfOpArgs, Value, _>(
            json_schema_operation::<SearchHfOpArgs>(
                "search_hf",
                "Search public Hugging Face Hub GGUF model repositories sorted by downloads without forwarding credentials.",
            ),
            move |args, _ctx| {
                Box::pin(async move {
                    let query = args.query.trim().to_string();
                    if query.is_empty() {
                        return Err(PluginError::invalid_params("query must not be empty"));
                    }
                    let limit = args.limit.unwrap_or(8).clamp(1, 15);
                    let query_for_task = query.clone();
                    let items = tokio::task::spawn_blocking(move || {
                        hf::search_hf_gguf_repos(&query_for_task, limit)
                    })
                    .await
                    .map_err(|e| PluginError::internal(format!("search_hf join failed: {e}")))?
                    .map_err(|e| PluginError::internal(format!("{e:#}")))?;

                    let resp = SearchHfResponse { query, items };
                    serde_json::to_value(resp).map_err(|e| PluginError::internal(e.to_string()))
                })
            },
        );
    }

    // 12. register_cached
    {
        let state = state.clone();
        router.add_json::<RegisterCachedOpArgs, Value, _>(
            json_schema_operation::<RegisterCachedOpArgs>(
                "register_cached",
                "Register a cached .gguf artifact strictly inside cache_dir into the live runtime registry with 0 MB idle VRAM.",
            ),
            move |args, _ctx| {
                let state = state.clone();
                let cache_dir = cache_dir.read().clone();
                Box::pin(async move {
                    let rel = args.relative_path;
                    let explicit_id = trim_non_blank(args.model_id);
                    let resp = tokio::task::spawn_blocking(move || {
                        register_cached_model(&state, &cache_dir, &rel, explicit_id)
                    })
                    .await
                    .map_err(|e| {
                        PluginError::internal(format!("register_cached join failed: {e}"))
                    })?
                    .map_err(|e| PluginError::invalid_params(format!("{e:#}")))?;

                    serde_json::to_value(resp).map_err(|e| PluginError::internal(e.to_string()))
                })
            },
        );
    }

    // 13. metrics
    {
        router.add_json_default::<EmptyArgs, Value, _>(
            json_schema_operation::<EmptyArgs>(
                "metrics",
                "Return the live Prometheus /metrics exposition snapshot alongside residency and request totals.",
            ),
            move |_args, _ctx| {
                let endpoint_url = endpoint_url.clone();
                let state = state.clone();
                Box::pin(async move {
                    let resp = build_metrics_response(&endpoint_url, &state);
                    serde_json::to_value(resp).map_err(|e| PluginError::internal(e.to_string()))
                })
            },
        );
    }

    router
}

fn metrics_url_from_endpoint(endpoint_url: &str) -> String {
    let trimmed = endpoint_url.trim_end_matches('/');
    if let Some(prefix) = trimmed.strip_suffix("/v1") {
        format!("{prefix}/metrics")
    } else {
        format!("{trimmed}/metrics")
    }
}

fn build_metrics_response(endpoint_url: &str, state: &BackendHandle) -> MetricsResponse {
    let loaded = state.is_loaded();
    let worker_isolated = state.is_isolated();
    let telemetry = state.telemetry_snapshot();
    let text = format_prometheus_metrics(loaded, state.model_count(), worker_isolated, &telemetry);
    MetricsResponse {
        endpoint_url: endpoint_url.to_string(),
        metrics_url: metrics_url_from_endpoint(endpoint_url),
        text,
        requests_total: telemetry.requests_total,
        loaded,
        worker_isolated,
        worker_pid: state.worker_pid(),
    }
}

fn register_cached_model(
    state: &BackendHandle,
    cache_dir: &Path,
    relative_path: &str,
    explicit_id: Option<String>,
) -> anyhow::Result<RegisterCachedResponse> {
    let (_canon_root, canon_target, _) = resolve_cached_gguf(cache_dir, relative_path)?;

    if let Some(existing) =
        state.registry_snapshot().list().into_iter().find(|m| {
            std::fs::canonicalize(&m.path).unwrap_or_else(|_| m.path.clone()) == canon_target
        })
    {
        return Ok(RegisterCachedResponse {
            model: ModelStatusEntry::from(existing),
            already_registered: true,
        });
    }

    // Validate GGUF headers and reject secondary shards outside the registry write lock.
    let prepared = ModelRegistry::prepare_file_entry(&canon_target, explicit_id, None)?;

    state.update_registry(|registry| {
        if let Some(existing) = registry.list().into_iter().find(|m| {
            std::fs::canonicalize(&m.path).unwrap_or_else(|_| m.path.clone()) == canon_target
        }) {
            return (
                Ok(RegisterCachedResponse {
                    model: ModelStatusEntry::from(existing),
                    already_registered: true,
                }),
                false,
            );
        }
        if let Some(conflict) = registry.get(&prepared.id) {
            return (
                Err(anyhow::anyhow!(
                    "model id '{}' is already registered for '{}'; pass an explicit id to register '{}'",
                    prepared.id,
                    conflict.path.display(),
                    relative_path
                )),
                false,
            );
        }
        let status_entry = ModelStatusEntry::from(&prepared);
        registry.register_entry(prepared);
        (
            Ok(RegisterCachedResponse {
                model: status_entry,
                already_registered: false,
            }),
            true,
        )
    })
}

fn measure_downloaded_shards(primary: &Path) -> (usize, u64) {
    let Some(parent) = primary.parent() else {
        let len = std::fs::metadata(primary).map(|m| m.len()).unwrap_or(0);
        return (1, len);
    };
    let Some(fname) = primary.file_name().and_then(|s| s.to_str()) else {
        let len = std::fs::metadata(primary).map(|m| m.len()).unwrap_or(0);
        return (1, len);
    };
    let expanded = hf::expand_gguf_shard_filename(fname);
    let mut count = 0usize;
    let mut total = 0u64;
    for shard in expanded {
        if let Ok(meta) = std::fs::metadata(parent.join(shard)) {
            count += 1;
            total = total.saturating_add(meta.len());
        }
    }
    if count == 0 {
        let len = std::fs::metadata(primary).map(|m| m.len()).unwrap_or(0);
        (1, len)
    } else {
        (count, total)
    }
}

fn parse_loopback_host_port(endpoint_url: &str) -> anyhow::Result<String> {
    let rest = endpoint_url
        .strip_prefix("http://")
        .ok_or_else(|| anyhow::anyhow!("endpoint_url must use http:// loopback"))?;
    let host_port = rest.split('/').next().unwrap_or("");
    if !(host_port.starts_with("127.0.0.1:") || host_port.starts_with("[::1]:")) {
        anyhow::bail!("refusing non-loopback smoke_test endpoint '{host_port}'");
    }
    Ok(host_port.to_string())
}

async fn run_loopback_smoke_test(
    endpoint_url: &str,
    state: &BackendHandle,
    model_id: &str,
    prompt: &str,
    max_tokens: u32,
    temperature: f32,
    enable_thinking: Option<bool>,
) -> anyhow::Result<SmokeTestResponse> {
    let host_port = parse_loopback_host_port(endpoint_url)?;
    let started = Instant::now();
    let mut body = json!({
        "model": model_id,
        "messages": [{"role": "user", "content": prompt}],
        "max_tokens": max_tokens,
        "temperature": temperature,
        "stream": false
    });
    if let Some(thinking) = enable_thinking
        && let Some(obj) = body.as_object_mut()
    {
        obj.insert("enable_thinking".to_string(), json!(thinking));
    }
    let payload = serde_json::to_vec(&body)?;

    let (status_code, body_bytes) = tokio::time::timeout(SMOKE_TEST_TIMEOUT, async move {
        let stream = TcpStream::connect(&host_port).await?;
        let io = TokioIo::new(stream);
        let (mut sender, conn) = hyper::client::conn::http1::handshake(io).await?;
        tokio::spawn(async move {
            let _ = conn.await;
        });
        let req = Request::builder()
            .method(Method::POST)
            .uri("/v1/chat/completions")
            .header(header::HOST, &host_port)
            .header(header::CONTENT_TYPE, "application/json")
            .body(Full::new(Bytes::from(payload)))?;
        let res = sender.send_request(req).await?;
        let status = res.status();
        let body = res.into_body().collect().await?.to_bytes();
        Ok::<_, anyhow::Error>((status, body))
    })
    .await
    .map_err(|_| {
        anyhow::anyhow!(
            "smoke_test timed out after {}s",
            SMOKE_TEST_TIMEOUT.as_secs()
        )
    })??;

    let parsed: Value = serde_json::from_slice(&body_bytes).unwrap_or_else(
        |_| json!({ "error": { "message": String::from_utf8_lossy(&body_bytes).to_string() } }),
    );
    if !status_code.is_success() {
        let msg = parsed
            .pointer("/error/message")
            .and_then(Value::as_str)
            .unwrap_or("inference request failed");
        anyhow::bail!("HTTP {}: {msg}", status_code.as_u16());
    }

    let content = parsed
        .pointer("/choices/0/message/content")
        .and_then(Value::as_str)
        .unwrap_or("");
    let reasoning = parsed
        .pointer("/choices/0/message/reasoning_content")
        .and_then(Value::as_str)
        .unwrap_or("");
    let reply = if !content.is_empty() {
        content.to_string()
    } else if !reasoning.is_empty() {
        format!("[reasoning] {reasoning}")
    } else {
        String::new()
    };
    let finish_reason = parsed
        .pointer("/choices/0/finish_reason")
        .and_then(Value::as_str)
        .map(ToString::to_string);
    let prompt_tokens = parsed
        .pointer("/usage/prompt_tokens")
        .and_then(Value::as_u64)
        .unwrap_or(0);
    let completion_tokens = parsed
        .pointer("/usage/completion_tokens")
        .and_then(Value::as_u64)
        .unwrap_or(0);
    let elapsed_secs = started.elapsed().as_secs_f64();
    let telemetry = state.telemetry_snapshot();
    let decode_tok_s = if telemetry.last_decode_tok_s > 0.0 {
        telemetry.last_decode_tok_s
    } else if elapsed_secs > 0.0 && completion_tokens > 0 {
        completion_tokens as f64 / elapsed_secs
    } else {
        0.0
    };

    Ok(SmokeTestResponse {
        model: model_id.to_string(),
        reply,
        prompt_tokens,
        completion_tokens,
        finish_reason,
        elapsed_secs,
        decode_tok_s,
        io_mib_s: telemetry.last_io_mib_s,
        resident_layers: telemetry.last_resident_layers,
        total_layers: telemetry.last_total_layers,
    })
}

#[cfg(test)]
mod tests {
    use std::path::Path;
    use std::time::Duration;

    use axum::{Json, Router, http::StatusCode, routing::post};
    use layerstream_core::KvCacheType;
    use layerstream_server::{AppState, ModelRegistry, ServerConfig};
    use serde_json::{Value, json};
    use tokio::net::TcpListener;

    use super::{
        BackendHandle, build_metrics_response, measure_downloaded_shards,
        metrics_url_from_endpoint, parse_gpu_probe_output, parse_loopback_host_port,
        register_cached_model, run_loopback_smoke_test,
    };

    fn test_backend_handle() -> BackendHandle {
        BackendHandle::in_process(AppState::new(ServerConfig {
            registry: ModelRegistry::default(),
            n_ctx: 4096,
            n_batch: 512,
            n_threads: 2,
            resident_layers: Some(0),
            vram_budget_bytes: 0,
            vram_budget_auto: true,
            kv_cache_type: KvCacheType::Q8_0,
            use_gpu: false,
            allow_slow: false,
            prefer_direct_io: true,
            cpu_embeddings: false,
            cpu_head: false,
            stream_head: false,
            moe_active_streaming: true,
            io_threads: Some(4),
            expert_cache_bytes: None,
            idle_timeout: Duration::from_secs(60),
            enable_ngram_speculation: true,
            max_draft_tokens: 8,
            max_queued_requests: 4,
        }))
    }

    #[test]
    fn loopback_endpoint_parser_rejects_remote_hosts() {
        assert_eq!(
            parse_loopback_host_port("http://127.0.0.1:41234/v1").expect("ipv4 loopback"),
            "127.0.0.1:41234"
        );
        assert_eq!(
            parse_loopback_host_port("http://[::1]:41234/v1").expect("ipv6 loopback"),
            "[::1]:41234"
        );
        assert!(parse_loopback_host_port("https://127.0.0.1:41234/v1").is_err());
        assert!(parse_loopback_host_port("http://example.com:80/v1").is_err());
    }

    #[test]
    fn measure_downloaded_shards_sums_multipart_and_single_ggufs() {
        let dir = tempfile::tempdir().expect("tempdir");
        let s1 = dir.path().join("model-00001-of-00002.gguf");
        let s2 = dir.path().join("model-00002-of-00002.gguf");
        std::fs::write(&s1, vec![0u8; 1024]).expect("write s1");
        std::fs::write(&s2, vec![0u8; 2048]).expect("write s2");
        assert_eq!(measure_downloaded_shards(&s1), (2, 3072));

        let single = dir.path().join("single.gguf");
        std::fs::write(&single, vec![0u8; 512]).expect("write single");
        assert_eq!(measure_downloaded_shards(&single), (1, 512));

        let missing = dir.path().join("missing.gguf");
        assert_eq!(measure_downloaded_shards(&missing), (1, 0));
    }

    #[tokio::test]
    async fn run_loopback_smoke_test_handles_content_reasoning_empty_and_errors() {
        async fn mock_chat(Json(body): Json<Value>) -> (StatusCode, String) {
            match body["model"].as_str().unwrap_or("") {
                "content-model" => (
                    StatusCode::OK,
                    json!({
                        "choices": [{"message": {"content": "4"}, "finish_reason": "stop"}],
                        "usage": {"prompt_tokens": 10, "completion_tokens": 1}
                    })
                    .to_string(),
                ),
                "thinking-model" => (
                    StatusCode::OK,
                    json!({
                        "choices": [{"message": {"content": "", "reasoning_content": "2+2=4"}, "finish_reason": "length"}],
                        "usage": {"prompt_tokens": 10, "completion_tokens": 4}
                    })
                    .to_string(),
                ),
                "empty-model" => (
                    StatusCode::OK,
                    json!({
                        "choices": [{"message": {"content": ""}, "finish_reason": "stop"}],
                        "usage": {"prompt_tokens": 5, "completion_tokens": 0}
                    })
                    .to_string(),
                ),
                "err-model" => (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    json!({"error": {"message": "worker OOM"}}).to_string(),
                ),
                _ => (StatusCode::BAD_GATEWAY, "upstream died".to_string()),
            }
        }

        let app = Router::new().route("/v1/chat/completions", post(mock_chat));
        let listener = TcpListener::bind("127.0.0.1:0").await.expect("bind");
        let addr = listener.local_addr().expect("addr");
        let srv = tokio::spawn(async move {
            let _ = axum::serve(listener, app).await;
        });

        let endpoint = format!("http://{addr}/v1");
        let state = test_backend_handle();

        let ok = run_loopback_smoke_test(
            &endpoint,
            &state,
            "content-model",
            "2+2?",
            8,
            0.0,
            Some(false),
        )
        .await
        .expect("content smoke test");
        assert_eq!(ok.reply, "4");
        assert_eq!(ok.prompt_tokens, 10);
        assert_eq!(ok.completion_tokens, 1);
        assert_eq!(ok.finish_reason.as_deref(), Some("stop"));
        assert!(ok.decode_tok_s > 0.0);

        let think =
            run_loopback_smoke_test(&endpoint, &state, "thinking-model", "2+2?", 4, 0.0, None)
                .await
                .expect("thinking smoke test");
        assert_eq!(think.reply, "[reasoning] 2+2=4");
        assert_eq!(think.completion_tokens, 4);

        let empty = run_loopback_smoke_test(&endpoint, &state, "empty-model", "hi", 4, 0.0, None)
            .await
            .expect("empty smoke test");
        assert_eq!(empty.reply, "");
        assert_eq!(empty.decode_tok_s, 0.0);

        let err = run_loopback_smoke_test(&endpoint, &state, "err-model", "hi", 4, 0.0, None)
            .await
            .expect_err("500 error");
        assert!(err.to_string().contains("HTTP 500: worker OOM"), "{err}");

        let bad_json = run_loopback_smoke_test(&endpoint, &state, "bad-json", "hi", 4, 0.0, None)
            .await
            .expect_err("502 error");
        assert!(
            bad_json.to_string().contains("HTTP 502: upstream died"),
            "{bad_json}"
        );

        let remote_err = run_loopback_smoke_test(
            "http://example.com:80/v1",
            &state,
            "content-model",
            "hi",
            4,
            0.0,
            None,
        )
        .await
        .expect_err("non-loopback error");
        assert!(
            remote_err.to_string().contains("non-loopback"),
            "{remote_err}"
        );

        srv.abort();
    }

    #[test]
    fn metrics_response_derives_url_and_formats_prometheus_text() {
        assert_eq!(
            metrics_url_from_endpoint("http://127.0.0.1:41234/v1/"),
            "http://127.0.0.1:41234/metrics"
        );
        assert_eq!(
            metrics_url_from_endpoint("http://127.0.0.1:41234"),
            "http://127.0.0.1:41234/metrics"
        );
        let state = test_backend_handle();
        let resp = build_metrics_response("http://127.0.0.1:41234/v1", &state);
        assert_eq!(resp.metrics_url, "http://127.0.0.1:41234/metrics");
        assert!(!resp.loaded);
        assert!(resp.text.contains("layerstream_requests_total 0"));
    }

    #[test]
    fn parse_gpu_probe_output_validates_format() {
        assert_eq!(parse_gpu_probe_output("4096 8192\n"), Some((4096, 8192)));
        assert_eq!(parse_gpu_probe_output("0 8192"), Some((0, 8192)));
        assert_eq!(parse_gpu_probe_output("4096 0"), None);
        assert_eq!(parse_gpu_probe_output("4096 8192 extra"), None);
        assert_eq!(parse_gpu_probe_output("bad"), None);
    }

    #[test]
    fn register_cached_model_rejects_secondary_shards_and_id_collisions() {
        fn write_tiny_gguf(path: &Path) {
            let mut bytes = Vec::new();
            bytes.extend_from_slice(b"GGUF");
            bytes.extend_from_slice(&3u32.to_le_bytes());
            bytes.extend_from_slice(&0u64.to_le_bytes());
            bytes.extend_from_slice(&2u64.to_le_bytes());
            for (k, v_str, v_u32) in [
                ("general.architecture", Some("llama"), None),
                ("llama.block_count", None, Some(4u32)),
            ] {
                bytes.extend_from_slice(&(k.len() as u64).to_le_bytes());
                bytes.extend_from_slice(k.as_bytes());
                if let Some(s) = v_str {
                    bytes.extend_from_slice(&8u32.to_le_bytes());
                    bytes.extend_from_slice(&(s.len() as u64).to_le_bytes());
                    bytes.extend_from_slice(s.as_bytes());
                } else if let Some(n) = v_u32 {
                    bytes.extend_from_slice(&4u32.to_le_bytes());
                    bytes.extend_from_slice(&n.to_le_bytes());
                }
            }
            while bytes.len() % 32 != 0 {
                bytes.push(0);
            }
            std::fs::write(path, bytes).expect("write tiny gguf");
        }

        let tmp = tempfile::tempdir().expect("tempdir");
        let dir_a = tmp.path().join("org-a");
        let dir_b = tmp.path().join("org-b");
        std::fs::create_dir_all(&dir_a).expect("mkdir a");
        std::fs::create_dir_all(&dir_b).expect("mkdir b");
        write_tiny_gguf(&dir_a.join("shared.gguf"));
        write_tiny_gguf(&dir_b.join("shared.gguf"));
        write_tiny_gguf(&dir_a.join("split-00001-of-00002.gguf"));
        write_tiny_gguf(&dir_a.join("split-00002-of-00002.gguf"));

        let coord = crate::worker::WorkerCoordinator::new(test_backend_handle().config_snapshot())
            .expect("isolated coordinator");
        let state = BackendHandle::Isolated(coord.clone());
        let gen0 = coord.registry_generation();

        // Secondary shard is rejected cleanly without bumping registry_generation.
        let shard_err =
            register_cached_model(&state, tmp.path(), "org-a/split-00002-of-00002.gguf", None)
                .expect_err("secondary shard must be rejected");
        assert!(
            shard_err.to_string().contains("secondary GGUF shard"),
            "{shard_err}"
        );
        assert_eq!(coord.registry_generation(), gen0);

        // First registration succeeds and increments registry_generation; duplicate is a no-op.
        let first =
            register_cached_model(&state, tmp.path(), "org-a/shared.gguf", None).expect("first");
        assert!(!first.already_registered);
        assert_eq!(first.model.id, "shared");
        let gen1 = coord.registry_generation();
        assert_eq!(gen1, gen0 + 1);

        let again =
            register_cached_model(&state, tmp.path(), "org-a/shared.gguf", None).expect("again");
        assert!(again.already_registered);
        assert_eq!(coord.registry_generation(), gen1);

        // Second file with colliding default ID fails without bumping registry_generation.
        let collision = register_cached_model(&state, tmp.path(), "org-b/shared.gguf", None)
            .expect_err("implicit ID collision must fail");
        assert!(
            collision.to_string().contains("already registered"),
            "{collision}"
        );
        assert_eq!(coord.registry_generation(), gen1);

        // Explicit colliding ID also fails without bumping registry_generation.
        let explicit_collision = register_cached_model(
            &state,
            tmp.path(),
            "org-b/shared.gguf",
            Some("shared".to_string()),
        )
        .expect_err("explicit ID collision must fail");
        assert!(
            explicit_collision
                .to_string()
                .contains("already registered"),
            "{explicit_collision}"
        );
        assert_eq!(coord.registry_generation(), gen1);

        // Distinct explicit ID succeeds, increments generation, and preserves the first model.
        let second = register_cached_model(
            &state,
            tmp.path(),
            "org-b/shared.gguf",
            Some("shared-b".to_string()),
        )
        .expect("distinct explicit id");
        assert!(!second.already_registered);
        assert_eq!(state.registry_snapshot().len(), 2);
        assert_eq!(coord.registry_generation(), gen1 + 1);
    }
}
