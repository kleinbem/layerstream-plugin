use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Weak};

use layerstream_core::sdk::{LoadedSession, OpenSessionOptions};
use layerstream_core::{
    GenerateOptions, GenerateSummary, KvCacheType, StreamEngine,
    parse_assistant_output as core_parse_assistant_output,
};
use napi::bindgen_prelude::*;
use napi_derive::napi;
use parking_lot::Mutex;
use serde_json::Value as JsonValue;

use crate::stream::{
    CancelState, EngineGate, NativeCancelToken, NativeTokenStream, StreamShared, WorkerExitGuard,
};
use crate::types::{
    ChatResultJs, EngineStatsJs, GenerateOptionsWire, GenerateResultJs, GenerateSummaryJs,
    IoStatsJs, OpenOptionsWire, build_generate_options, generic_err, inject_tools_into_messages,
    invalid_arg, map_anyhow_err, parse_wire_messages, parsed_to_js, run_blocking, summary_to_js,
};

#[napi]
pub struct NativeAutoModel {
    inner: Arc<Mutex<Option<LoadedSession>>>,
    gate: Arc<EngineGate>,
    loaded: Arc<AtomicBool>,
    cached_model_path: Arc<Mutex<Option<String>>>,
    last_summary: Arc<Mutex<Option<GenerateSummaryJs>>>,
    active_streams: Arc<Mutex<Vec<Weak<StreamShared>>>>,
}

#[napi]
impl NativeAutoModel {
    #[napi(factory)]
    pub async fn open(model: String, opts_json: String) -> Result<Self> {
        let opts: OpenOptionsWire = serde_json::from_str(&opts_json)
            .map_err(|e| invalid_arg(format!("invalid open options: {e}")))?;

        StreamEngine::set_log_verbose(opts.verbose.unwrap_or(false));
        let kv_type: KvCacheType = opts
            .kv_cache_type
            .as_deref()
            .unwrap_or("q8_0")
            .parse()
            .map_err(|e: anyhow::Error| invalid_arg(e.to_string()))?;

        let open_opts = OpenSessionOptions {
            draft_model: opts.draft_model,
            quant: opts.quant,
            revision: opts.revision,
            cache_dir: opts.cache_dir.map(PathBuf::from),
            vram_budget_auto: opts.vram_budget_auto.unwrap_or(true),
            vram_budget_bytes: opts.vram_budget_bytes.unwrap_or(0),
            resident_layers: opts.resident_layers,
            ctx_size: opts.ctx_size.unwrap_or(4096),
            batch_size: opts.batch_size.unwrap_or(512),
            threads: opts.threads,
            kv_cache_type: kv_type,
            use_gpu: opts.use_gpu.unwrap_or(true),
            prefer_direct_io: opts.prefer_direct_io.unwrap_or(true),
            cpu_embeddings: opts.cpu_embeddings.unwrap_or(false),
            cpu_head: opts.cpu_head.unwrap_or(false),
            stream_head: opts.stream_head.unwrap_or(false),
            moe_active_streaming: opts.moe_active_streaming.unwrap_or(true),
            max_draft_tokens: opts.max_draft_tokens.unwrap_or(5).max(1),
            on_progress: None,
        };

        let loaded = run_blocking(move || {
            LoadedSession::open(&model, open_opts).map_err(|e| {
                let msg = format!("{e:#}").replace("draft_model", "draftModel");
                if msg.contains("local GGUF model not found") {
                    Error::new(Status::GenericFailure, format!("ENOENT: {msg}"))
                } else {
                    Error::new(Status::GenericFailure, msg)
                }
            })
        })
        .await?;

        let path_str = loaded.model_path.to_string_lossy().into_owned();
        Ok(Self {
            inner: Arc::new(Mutex::new(Some(loaded))),
            gate: Arc::new(EngineGate::new()),
            loaded: Arc::new(AtomicBool::new(true)),
            cached_model_path: Arc::new(Mutex::new(Some(path_str))),
            last_summary: Arc::new(Mutex::new(None)),
            active_streams: Arc::new(Mutex::new(Vec::new())),
        })
    }

    #[napi]
    pub async fn generate_with_summary(
        &self,
        prompt: String,
        opts_json: String,
        cancel_token: Option<&NativeCancelToken>,
    ) -> Result<GenerateResultJs> {
        let wire: GenerateOptionsWire = serde_json::from_str(&opts_json)
            .map_err(|e| invalid_arg(format!("invalid generate options: {e}")))?;
        let mut opts = build_generate_options(&wire)?;
        let cancel = cancel_token
            .map(|t| t.state.clone())
            .unwrap_or_else(|| Arc::new(CancelState::new()));

        let permit = self.gate.acquire_async(Some(&cancel)).await?;
        let inner = self.inner.clone();
        let last_summary = self.last_summary.clone();

        run_blocking(move || {
            let _permit = permit;
            let (text, summary) = (|| -> anyhow::Result<(String, GenerateSummary)> {
                let mut guard = inner.lock();
                let loaded = guard
                    .as_mut()
                    .ok_or_else(|| anyhow::anyhow!("model has been unloaded"))?;
                if opts.max_draft_tokens == 0 {
                    opts.max_draft_tokens = loaded.default_max_draft_tokens;
                }
                let mut out = String::new();
                let summary = loaded.engine.generate_stream_with_cancel(
                    &prompt,
                    &opts,
                    loaded.draft.as_mut(),
                    Some(&cancel.flag),
                    |_tok, piece| {
                        if cancel.is_cancelled() {
                            return false;
                        }
                        out.push_str(piece);
                        true
                    },
                )?;
                Ok((out, summary))
            })()
            .map_err(map_anyhow_err)?;

            let js_summary = summary_to_js(&summary);
            *last_summary.lock() = Some(js_summary.clone());
            Ok(GenerateResultJs {
                text,
                summary: js_summary,
            })
        })
        .await
    }

    #[napi]
    pub fn generate_stream(&self, prompt: String, opts_json: String) -> Result<NativeTokenStream> {
        if !self.loaded.load(Ordering::Acquire) {
            return Err(generic_err("model has been unloaded"));
        }
        let wire: GenerateOptionsWire = serde_json::from_str(&opts_json)
            .map_err(|e| invalid_arg(format!("invalid generate options: {e}")))?;
        let opts = build_generate_options(&wire)?;
        self.spawn_token_stream(prompt, opts, None)
    }

    #[napi]
    pub async fn chat_with_summary(
        &self,
        messages_json: String,
        opts_json: String,
        cancel_token: Option<&NativeCancelToken>,
    ) -> Result<ChatResultJs> {
        let mut messages = parse_wire_messages(&messages_json)?;
        let wire: GenerateOptionsWire = serde_json::from_str(&opts_json)
            .map_err(|e| invalid_arg(format!("invalid chat options: {e}")))?;
        if let Some(ref tools) = wire.tools {
            inject_tools_into_messages(&mut messages, tools)?;
        }
        let add_gen = wire.add_generation_prompt.unwrap_or(true);
        let parse_out = wire.parse_output.unwrap_or(false);
        let mut opts = build_generate_options(&wire)?;

        let cancel = cancel_token
            .map(|t| t.state.clone())
            .unwrap_or_else(|| Arc::new(CancelState::new()));
        let permit = self.gate.acquire_async(Some(&cancel)).await?;
        let inner = self.inner.clone();
        let last_summary = self.last_summary.clone();

        run_blocking(move || {
            let _permit = permit;
            let (text, summary) = (|| -> anyhow::Result<(String, GenerateSummary)> {
                let mut guard = inner.lock();
                let loaded = guard
                    .as_mut()
                    .ok_or_else(|| anyhow::anyhow!("model has been unloaded"))?;
                let prompt = loaded.engine.apply_chat_template(&messages, add_gen)?;
                if opts.max_draft_tokens == 0 {
                    opts.max_draft_tokens = loaded.default_max_draft_tokens;
                }
                let mut out = String::new();
                let summary = loaded.engine.generate_stream_with_cancel(
                    &prompt,
                    &opts,
                    loaded.draft.as_mut(),
                    Some(&cancel.flag),
                    |_tok, piece| {
                        if cancel.is_cancelled() {
                            return false;
                        }
                        out.push_str(piece);
                        true
                    },
                )?;
                Ok((out, summary))
            })()
            .map_err(map_anyhow_err)?;

            let js_summary = summary_to_js(&summary);
            *last_summary.lock() = Some(js_summary.clone());
            let parsed = if parse_out {
                Some(parsed_to_js(core_parse_assistant_output(&text)))
            } else {
                None
            };
            Ok(ChatResultJs {
                text,
                parsed,
                summary: js_summary,
            })
        })
        .await
    }

    #[napi]
    pub async fn chat_stream(
        &self,
        messages_json: String,
        opts_json: String,
        cancel_token: Option<&NativeCancelToken>,
    ) -> Result<NativeTokenStream> {
        if !self.loaded.load(Ordering::Acquire) {
            return Err(generic_err("model has been unloaded"));
        }
        let mut messages = parse_wire_messages(&messages_json)?;
        let wire: GenerateOptionsWire = serde_json::from_str(&opts_json)
            .map_err(|e| invalid_arg(format!("invalid chat options: {e}")))?;
        if wire.parse_output.unwrap_or(false) {
            return Err(invalid_arg(
                "parseOutput=true cannot be combined with stream=true (use StreamTagParser or OpenAI)",
            ));
        }
        if let Some(ref tools) = wire.tools {
            inject_tools_into_messages(&mut messages, tools)?;
        }
        let add_gen = wire.add_generation_prompt.unwrap_or(true);
        let opts = build_generate_options(&wire)?;

        let cancel = cancel_token.map(|t| t.state.clone());
        let permit = self.gate.acquire_async(cancel.as_ref()).await?;
        let inner = self.inner.clone();
        let prompt = run_blocking(move || {
            let _permit = permit;
            let guard = inner.lock();
            let loaded = guard
                .as_ref()
                .ok_or_else(|| generic_err("model has been unloaded"))?;
            loaded
                .engine
                .apply_chat_template(&messages, add_gen)
                .map_err(map_anyhow_err)
        })
        .await?;

        if let Some(ref c) = cancel
            && c.is_cancelled()
        {
            return Err(generic_err("ABORT_ERR: operation aborted"));
        }
        self.spawn_token_stream(prompt, opts, cancel)
    }

    fn spawn_token_stream(
        &self,
        prompt: String,
        mut opts: GenerateOptions,
        parent_cancel: Option<Arc<CancelState>>,
    ) -> Result<NativeTokenStream> {
        let cancel = Arc::new(CancelState::new());
        let shared = Arc::new(StreamShared::new(cancel.clone()));
        {
            let mut active = self.active_streams.lock();
            if !self.loaded.load(Ordering::Acquire) {
                return Err(generic_err("model has been unloaded"));
            }
            active.retain(|w| w.strong_count() > 0);
            active.push(Arc::downgrade(&shared));
        }

        let parent_cancel_cb = parent_cancel.and_then(|parent| {
            let weak_shared = Arc::downgrade(&shared);
            let cb_id = parent.register_callback(move || {
                if let Some(st) = weak_shared.upgrade() {
                    st.cancel_and_disconnect();
                }
            });
            cb_id.map(|id| (parent, id))
        });
        let exit_guard = WorkerExitGuard {
            shared: Arc::clone(&shared),
            parent_cancel_cb,
        };

        let worker_shared = Arc::clone(&shared);
        let gate = Arc::clone(&self.gate);
        let inner = Arc::clone(&self.inner);
        let last_summary = Arc::clone(&self.last_summary);

        std::thread::Builder::new()
            .name("layerstream-node-stream".to_string())
            .spawn(move || {
                let _exit_guard = exit_guard;
                let permit = gate.acquire_sync(&cancel);
                let res = match permit.as_ref() {
                    None => Ok(None),
                    Some(_) => (|| -> anyhow::Result<Option<GenerateSummary>> {
                        let mut guard = inner.lock();
                        let loaded = guard
                            .as_mut()
                            .ok_or_else(|| anyhow::anyhow!("model has been unloaded"))?;
                        if opts.max_draft_tokens == 0 {
                            opts.max_draft_tokens = loaded.default_max_draft_tokens;
                        }
                        let summary = loaded.engine.generate_stream_with_cancel(
                            &prompt,
                            &opts,
                            loaded.draft.as_mut(),
                            Some(&cancel.flag),
                            |_tok, piece| {
                                if cancel.is_cancelled() {
                                    return false;
                                }
                                if piece.is_empty() {
                                    return true;
                                }
                                worker_shared.send_chunk(piece.to_string())
                            },
                        )?;
                        Ok(Some(summary))
                    })(),
                };

                // Publish `last_summary` before releasing `permit` so summaries commit strictly
                // in engine-generation order.
                worker_shared.finish_producer(res, &last_summary);
                drop(permit);
            })
            .map_err(|e| generic_err(format!("failed to start stream worker thread: {e}")))?;

        Ok(NativeTokenStream { shared })
    }

    #[napi]
    pub async fn tokenize(
        &self,
        text: String,
        add_special: bool,
        parse_special: bool,
    ) -> Result<Vec<i32>> {
        let permit = self.gate.acquire_async(None).await?;
        let inner = self.inner.clone();
        run_blocking(move || {
            let _permit = permit;
            let guard = inner.lock();
            let loaded = guard
                .as_ref()
                .ok_or_else(|| generic_err("model has been unloaded"))?;
            loaded
                .engine
                .tokenize(&text, add_special, parse_special)
                .map_err(map_anyhow_err)
        })
        .await
    }

    #[napi]
    pub async fn detokenize(&self, tokens: Vec<i32>) -> Result<String> {
        let permit = self.gate.acquire_async(None).await?;
        let inner = self.inner.clone();
        run_blocking(move || {
            let _permit = permit;
            let guard = inner.lock();
            let loaded = guard
                .as_ref()
                .ok_or_else(|| generic_err("model has been unloaded"))?;
            loaded.engine.detokenize(&tokens).map_err(map_anyhow_err)
        })
        .await
    }

    #[napi]
    pub async fn apply_chat_template(
        &self,
        messages_json: String,
        add_generation_prompt: bool,
        tools_json: Option<String>,
    ) -> Result<String> {
        let mut messages = parse_wire_messages(&messages_json)?;
        if let Some(raw_tools) = tools_json {
            let tools: Vec<JsonValue> = serde_json::from_str(&raw_tools)
                .map_err(|e| invalid_arg(format!("invalid tools JSON: {e}")))?;
            inject_tools_into_messages(&mut messages, &tools)?;
        }
        let permit = self.gate.acquire_async(None).await?;
        let inner = self.inner.clone();
        run_blocking(move || {
            let _permit = permit;
            let guard = inner.lock();
            let loaded = guard
                .as_ref()
                .ok_or_else(|| generic_err("model has been unloaded"))?;
            loaded
                .engine
                .apply_chat_template(&messages, add_generation_prompt)
                .map_err(map_anyhow_err)
        })
        .await
    }

    #[napi]
    pub async fn kv_clear(&self) -> Result<()> {
        let permit = self.gate.acquire_async(None).await?;
        let inner = self.inner.clone();
        run_blocking(move || {
            let _permit = permit;
            let mut guard = inner.lock();
            let loaded = guard
                .as_mut()
                .ok_or_else(|| generic_err("model has been unloaded"))?;
            loaded.engine.kv_clear();
            if let Some(ref mut d) = loaded.draft {
                d.reset();
            }
            Ok(())
        })
        .await
    }

    #[napi]
    pub async fn kv_trim(&self, pos_min: i32) -> Result<bool> {
        if pos_min < 0 {
            return Err(invalid_arg("posMin must be non-negative"));
        }
        let permit = self.gate.acquire_async(None).await?;
        let inner = self.inner.clone();
        run_blocking(move || {
            let _permit = permit;
            let mut guard = inner.lock();
            let loaded = guard
                .as_mut()
                .ok_or_else(|| generic_err("model has been unloaded"))?;
            let ok = loaded.engine.kv_trim(pos_min);
            if ok && let Some(ref mut d) = loaded.draft {
                d.trim_to(pos_min as usize);
            }
            Ok(ok)
        })
        .await
    }

    #[napi]
    pub async fn save_state(&self, path: String) -> Result<u32> {
        if path.trim().is_empty() {
            return Err(invalid_arg("path must be a non-empty string"));
        }
        let permit = self.gate.acquire_async(None).await?;
        let inner = self.inner.clone();
        run_blocking(move || {
            let _permit = permit;
            let mut guard = inner.lock();
            let loaded = guard
                .as_mut()
                .ok_or_else(|| generic_err("model has been unloaded"))?;
            let n = loaded.engine.save_state(&path).map_err(map_anyhow_err)?;
            Ok(n.min(u32::MAX as usize) as u32)
        })
        .await
    }

    #[napi]
    pub async fn load_state(&self, path: String) -> Result<u32> {
        if path.trim().is_empty() {
            return Err(invalid_arg("path must be a non-empty string"));
        }
        let permit = self.gate.acquire_async(None).await?;
        let inner = self.inner.clone();
        run_blocking(move || {
            let _permit = permit;
            let p = PathBuf::from(&path);
            if !p.is_file() {
                return Err(Error::new(
                    Status::GenericFailure,
                    format!("ENOENT: KV state file not found: '{path}'"),
                ));
            }
            let mut guard = inner.lock();
            let loaded = guard
                .as_mut()
                .ok_or_else(|| generic_err("model has been unloaded"))?;
            let n = loaded.engine.load_state(&p).map_err(map_anyhow_err)?;
            if let Some(ref mut d) = loaded.draft {
                d.reset();
            }
            Ok(n.min(u32::MAX as usize) as u32)
        })
        .await
    }

    #[napi]
    pub async fn stats(&self) -> Result<EngineStatsJs> {
        let permit = self.gate.acquire_async(None).await?;
        let inner = self.inner.clone();
        run_blocking(move || {
            let _permit = permit;
            let guard = inner.lock();
            let Some(loaded) = guard.as_ref() else {
                return Ok(EngineStatsJs {
                    loaded: false,
                    isolated_worker: false,
                    worker_pid: None,
                    backend_name: None,
                    cached_kv_tokens: None,
                    model_path: None,
                    draft_model_path: None,
                    source_uri: None,
                    resolved_repo: None,
                    selected_quant: None,
                    n_ctx: None,
                    vocab_size: None,
                    n_layers: None,
                    resident_layers: None,
                    streamed_layers: None,
                    resident_bytes: None,
                    cpu_resident_bytes: None,
                    slot_bytes: None,
                    expert_slot_bytes: None,
                    total_layer_loads: None,
                    moe_layers: None,
                    moe_experts_loaded: None,
                    moe_experts_total: None,
                    head_streamed: None,
                    moe_active_streaming: None,
                    is_uma_zero_copy: None,
                    is_unified_memory: None,
                    using_gpu: None,
                    can_speculate: None,
                    io: None,
                });
            };
            let st = loaded.engine.stats();
            let io = loaded.engine.io_stats();
            Ok(EngineStatsJs {
                loaded: true,
                isolated_worker: false,
                worker_pid: None,
                backend_name: Some(st.backend_name_str()),
                cached_kv_tokens: Some(loaded.engine.cached_kv_len().min(u32::MAX as usize) as u32),
                model_path: Some(loaded.model_path.to_string_lossy().into_owned()),
                draft_model_path: loaded
                    .draft_model_path
                    .as_ref()
                    .map(|p| p.to_string_lossy().into_owned()),
                source_uri: loaded.source_uri.clone(),
                resolved_repo: loaded.resolved_repo.clone(),
                selected_quant: loaded.selected_quant.clone(),
                n_ctx: Some(loaded.engine.n_ctx()),
                vocab_size: Some(loaded.engine.vocab_size()),
                n_layers: Some(st.n_layers),
                resident_layers: Some(st.resident_layers),
                streamed_layers: Some(st.streamed_layers),
                resident_bytes: Some(st.resident_bytes as f64),
                cpu_resident_bytes: Some(st.cpu_resident_bytes as f64),
                slot_bytes: Some(st.slot_bytes as f64),
                expert_slot_bytes: Some(st.expert_slot_bytes as f64),
                total_layer_loads: Some(st.total_layer_loads as f64),
                moe_layers: Some(st.moe_layers),
                moe_experts_loaded: Some(st.moe_experts_loaded as f64),
                moe_experts_total: Some(st.moe_experts_total as f64),
                head_streamed: Some(st.head_streamed),
                moe_active_streaming: Some(st.moe_active_streaming),
                is_uma_zero_copy: Some(st.is_uma_zero_copy),
                is_unified_memory: Some(st.is_unified_memory),
                using_gpu: Some(st.using_gpu),
                can_speculate: Some(st.can_speculate),
                io: Some(IoStatsJs {
                    bytes_read: io.bytes_read as f64,
                    span_reads: io.span_reads as f64,
                    pread_us: io.pread_us as f64,
                    cache_hits: io.cache_hits as f64,
                    cache_misses: io.cache_misses as f64,
                    cache_bytes_served: io.cache_bytes_served as f64,
                    direct_io_active: io.direct_io_active,
                }),
            })
        })
        .await
    }

    #[napi(getter)]
    pub fn is_loaded(&self) -> bool {
        self.loaded.load(Ordering::Acquire)
    }

    #[napi(getter)]
    pub fn model_path(&self) -> Option<String> {
        if !self.loaded.load(Ordering::Acquire) {
            return None;
        }
        self.cached_model_path.lock().clone()
    }

    #[napi(getter)]
    pub fn last_summary(&self) -> Option<GenerateSummaryJs> {
        self.last_summary.lock().clone()
    }

    #[napi]
    pub async fn unload(&self) -> Result<()> {
        let streams_to_stop: Vec<Arc<StreamShared>> = {
            let mut active = self.active_streams.lock();
            self.loaded.store(false, Ordering::Release);
            active.drain(..).filter_map(|weak| weak.upgrade()).collect()
        };
        for st in &streams_to_stop {
            st.cancel_and_disconnect();
        }
        for st in &streams_to_stop {
            st.wait_worker_exited().await;
        }

        let permit = self.gate.acquire_async(None).await?;
        let inner = self.inner.clone();
        let cached_path = self.cached_model_path.clone();
        let last_summary = self.last_summary.clone();
        run_blocking(move || {
            let _permit = permit;
            let dropped = {
                let mut guard = inner.lock();
                *cached_path.lock() = None;
                *last_summary.lock() = None;
                guard.take()
            };
            drop(dropped);
            Ok(())
        })
        .await
    }
}
