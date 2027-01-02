use std::path::PathBuf;
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{self, RecvTimeoutError};
use std::time::Duration;

use layerstream_core::sdk::{EngineStatsSnapshot, LoadedSession, OpenSessionOptions};
use layerstream_core::{
    GenerateOptions, GenerateSummary, KvCacheType, StreamEngine, inject_tools_into_messages,
    parse_assistant_output,
};
use parking_lot::{Mutex, MutexGuard};
use pyo3::exceptions::{PyFileNotFoundError, PyValueError};
use pyo3::prelude::*;
use pyo3::types::{PyDict, PyString, PyType};

use crate::LayerStreamError;
use crate::convert::{
    VramBudgetArg, build_progress_callback, build_sample_params, map_open_err, parse_chat_messages,
    parse_stop_sequences, parse_tools_arg, resolve_grammar_arg, run_interruptible_with_progress,
    serialize_to_py, serialize_to_pydict,
};
use crate::stream::{StreamEvent, StreamState, TokenStream, send_event_or_cancel};

/// Drop-in AirLLM-style interface to `layerstream-core`'s out-of-core GGUF streaming engine.
#[pyclass(name = "NativeAutoModel")]
pub struct AutoModel {
    inner: Arc<Mutex<Option<LoadedSession>>>,
    loaded: Arc<AtomicBool>,
    active_cancels: Arc<Mutex<Vec<std::sync::Weak<AtomicBool>>>>,
    model_path_cache: Arc<Mutex<Option<String>>>,
    last_summary_cache: Arc<Mutex<Option<GenerateSummary>>>,
    last_stats_cache: Arc<Mutex<Option<EngineStatsSnapshot>>>,
}

#[pymethods]
impl AutoModel {
    #[classmethod]
    #[pyo3(signature = (
        model,
        *,
        draft_model=None,
        quant=None,
        revision=None,
        cache_dir=None,
        vram_budget_mb=VramBudgetArg::Auto,
        resident_layers=None,
        ctx_size=4096,
        batch_size=512,
        threads=None,
        kv_cache_type="q8_0",
        use_gpu=true,
        prefer_direct_io=true,
        cpu_embeddings=false,
        cpu_head=false,
        stream_head=false,
        moe_active_streaming=true,
        max_draft_tokens=5,
        verbose=false,
        on_progress=None,
    ))]
    #[expect(
        clippy::too_many_arguments,
        reason = "PyO3 keyword-argument binding signature"
    )]
    fn from_pretrained(
        _cls: &Bound<'_, PyType>,
        py: Python<'_>,
        model: &str,
        draft_model: Option<&str>,
        quant: Option<&str>,
        revision: Option<&str>,
        cache_dir: Option<PathBuf>,
        vram_budget_mb: VramBudgetArg,
        resident_layers: Option<u32>,
        ctx_size: u32,
        batch_size: u32,
        threads: Option<u32>,
        kv_cache_type: &str,
        use_gpu: bool,
        prefer_direct_io: bool,
        cpu_embeddings: bool,
        cpu_head: bool,
        stream_head: bool,
        moe_active_streaming: bool,
        max_draft_tokens: usize,
        verbose: bool,
        on_progress: Option<&Bound<'_, PyAny>>,
    ) -> PyResult<Self> {
        StreamEngine::set_log_verbose(verbose);
        let kv_type: KvCacheType = kv_cache_type
            .parse()
            .map_err(|e: anyhow::Error| PyValueError::new_err(e.to_string()))?;
        let (progress_cb, cb_err_slot) = build_progress_callback(on_progress)?;
        let (vram_budget_auto, vram_budget_bytes) = match vram_budget_mb {
            VramBudgetArg::Auto => (true, 0u64),
            VramBudgetArg::Bytes(b) => (false, b),
        };

        let model_owned = model.to_string();
        let open_opts = OpenSessionOptions {
            draft_model: draft_model.map(str::to_string),
            quant: quant.map(str::to_string),
            revision: revision.map(str::to_string),
            cache_dir,
            vram_budget_auto,
            vram_budget_bytes,
            resident_layers,
            ctx_size,
            batch_size,
            threads,
            kv_cache_type: kv_type,
            use_gpu,
            prefer_direct_io,
            cpu_embeddings,
            cpu_head,
            stream_head,
            moe_active_streaming,
            max_draft_tokens,
            on_progress: None,
        };

        let loaded_res =
            run_interruptible_with_progress(py, progress_cb, &cb_err_slot, move |cb, cancel| {
                if cancel.load(Ordering::Acquire) {
                    return Err(anyhow::anyhow!(layerstream_core::hf::HfError::Cancelled(
                        "cancelled by user".into(),
                    )));
                }
                let mut open_opts = open_opts;
                open_opts.on_progress = Some(cb);
                LoadedSession::open(&model_owned, open_opts)
            })?;
        let loaded = loaded_res.map_err(map_open_err)?;
        let model_path = loaded.model_path.to_string_lossy().into_owned();
        let initial_stats = loaded.stats_snapshot();

        Ok(Self {
            inner: Arc::new(Mutex::new(Some(loaded))),
            loaded: Arc::new(AtomicBool::new(true)),
            active_cancels: Arc::new(Mutex::new(Vec::new())),
            model_path_cache: Arc::new(Mutex::new(Some(model_path))),
            last_summary_cache: Arc::new(Mutex::new(None)),
            last_stats_cache: Arc::new(Mutex::new(Some(initial_stats))),
        })
    }

    #[pyo3(signature = (
        prompt,
        *,
        max_tokens=256,
        temperature=0.0,
        top_p=0.95,
        min_p=0.0,
        top_k=40,
        repeat_penalty=1.0,
        frequency_penalty=0.0,
        presence_penalty=0.0,
        penalty_last_n=64,
        seed=42,
        stop=None,
        stream=false,
        ngram_speculation=true,
        max_draft_tokens=None,
        grammar=None,
        json_schema=None,
        return_summary=false,
    ))]
    #[expect(
        clippy::too_many_arguments,
        reason = "PyO3 keyword-argument binding signature"
    )]
    fn generate(
        &self,
        py: Python<'_>,
        prompt: &str,
        max_tokens: usize,
        temperature: f32,
        top_p: f32,
        min_p: f32,
        top_k: i32,
        repeat_penalty: f32,
        frequency_penalty: f32,
        presence_penalty: f32,
        penalty_last_n: i32,
        seed: u32,
        stop: Option<&Bound<'_, PyAny>>,
        stream: bool,
        ngram_speculation: bool,
        max_draft_tokens: Option<usize>,
        grammar: Option<&str>,
        json_schema: Option<&Bound<'_, PyAny>>,
        return_summary: bool,
    ) -> PyResult<Py<PyAny>> {
        let stop_seqs = parse_stop_sequences(stop)?;
        let resolved_grammar = resolve_grammar_arg(grammar, json_schema)?;
        let sample = build_sample_params(
            temperature,
            top_p,
            min_p,
            top_k,
            repeat_penalty,
            frequency_penalty,
            presence_penalty,
            penalty_last_n,
            seed,
        )?;
        let opts = GenerateOptions {
            max_tokens,
            sample,
            stop: stop_seqs,
            enable_ngram_speculation: ngram_speculation,
            max_draft_tokens: max_draft_tokens.unwrap_or(0),
            grammar: resolved_grammar,
        };
        self.run_generation(py, prompt.to_string(), opts, stream, false, return_summary)
    }

    #[pyo3(signature = (
        messages,
        *,
        max_tokens=256,
        temperature=0.0,
        top_p=0.95,
        min_p=0.0,
        top_k=40,
        repeat_penalty=1.0,
        frequency_penalty=0.0,
        presence_penalty=0.0,
        penalty_last_n=64,
        seed=42,
        stop=None,
        stream=false,
        add_generation_prompt=true,
        ngram_speculation=true,
        max_draft_tokens=None,
        tools=None,
        grammar=None,
        json_schema=None,
        parse_output=false,
        return_summary=false,
    ))]
    #[expect(
        clippy::too_many_arguments,
        reason = "PyO3 keyword-argument binding signature"
    )]
    fn chat(
        &self,
        py: Python<'_>,
        messages: &Bound<'_, PyAny>,
        max_tokens: usize,
        temperature: f32,
        top_p: f32,
        min_p: f32,
        top_k: i32,
        repeat_penalty: f32,
        frequency_penalty: f32,
        presence_penalty: f32,
        penalty_last_n: i32,
        seed: u32,
        stop: Option<&Bound<'_, PyAny>>,
        stream: bool,
        add_generation_prompt: bool,
        ngram_speculation: bool,
        max_draft_tokens: Option<usize>,
        tools: Option<&Bound<'_, PyAny>>,
        grammar: Option<&str>,
        json_schema: Option<&Bound<'_, PyAny>>,
        parse_output: bool,
        return_summary: bool,
    ) -> PyResult<Py<PyAny>> {
        if stream && parse_output {
            return Err(PyValueError::new_err(
                "parse_output=True cannot be combined with stream=True (use StreamTagParser or layerstream.OpenAI)",
            ));
        }
        let sample = build_sample_params(
            temperature,
            top_p,
            min_p,
            top_k,
            repeat_penalty,
            frequency_penalty,
            presence_penalty,
            penalty_last_n,
            seed,
        )?;
        let mut parsed_messages = parse_chat_messages(messages)?;
        let parsed_tools = parse_tools_arg(tools)?;
        inject_tools_into_messages(&mut parsed_messages, &parsed_tools);

        let stop_seqs = parse_stop_sequences(stop)?;
        let resolved_grammar = resolve_grammar_arg(grammar, json_schema)?;

        let prompt = with_engine_checking_signals(py, &self.inner, |guard| {
            let loaded = guard
                .as_ref()
                .ok_or_else(|| anyhow::anyhow!("model has been unloaded"))?;
            loaded
                .engine
                .apply_chat_template(&parsed_messages, add_generation_prompt)
        })?;

        let opts = GenerateOptions {
            max_tokens,
            sample,
            stop: stop_seqs,
            enable_ngram_speculation: ngram_speculation,
            max_draft_tokens: max_draft_tokens.unwrap_or(0),
            grammar: resolved_grammar,
        };
        self.run_generation(py, prompt, opts, stream, parse_output, return_summary)
    }

    #[pyo3(signature = (text, *, add_special=false, parse_special=false))]
    fn tokenize(
        &self,
        py: Python<'_>,
        text: &str,
        add_special: bool,
        parse_special: bool,
    ) -> PyResult<Vec<i32>> {
        let text_owned = text.to_string();
        with_engine_checking_signals(py, &self.inner, |guard| {
            let loaded = guard
                .as_ref()
                .ok_or_else(|| anyhow::anyhow!("model has been unloaded"))?;
            loaded
                .engine
                .tokenize(&text_owned, add_special, parse_special)
        })
    }

    fn detokenize(&self, py: Python<'_>, tokens: Vec<i32>) -> PyResult<String> {
        with_engine_checking_signals(py, &self.inner, |guard| {
            let loaded = guard
                .as_ref()
                .ok_or_else(|| anyhow::anyhow!("model has been unloaded"))?;
            loaded.engine.detokenize(&tokens)
        })
    }

    #[pyo3(signature = (messages, *, add_generation_prompt=true, tools=None))]
    fn apply_chat_template(
        &self,
        py: Python<'_>,
        messages: &Bound<'_, PyAny>,
        add_generation_prompt: bool,
        tools: Option<&Bound<'_, PyAny>>,
    ) -> PyResult<String> {
        let mut parsed_messages = parse_chat_messages(messages)?;
        let parsed_tools = parse_tools_arg(tools)?;
        inject_tools_into_messages(&mut parsed_messages, &parsed_tools);
        with_engine_checking_signals(py, &self.inner, |guard| {
            let loaded = guard
                .as_ref()
                .ok_or_else(|| anyhow::anyhow!("model has been unloaded"))?;
            loaded
                .engine
                .apply_chat_template(&parsed_messages, add_generation_prompt)
        })
    }

    fn kv_clear(&self, py: Python<'_>) -> PyResult<()> {
        let stats_cache = self.last_stats_cache.clone();
        with_engine_checking_signals(py, &self.inner, move |guard| {
            let loaded = guard
                .as_mut()
                .ok_or_else(|| anyhow::anyhow!("model has been unloaded"))?;
            loaded.engine.kv_clear();
            if let Some(ref mut d) = loaded.draft {
                d.reset();
            }
            *stats_cache.lock() = Some(loaded.stats_snapshot());
            Ok(())
        })
    }

    fn kv_trim(&self, py: Python<'_>, pos_min: i32) -> PyResult<bool> {
        if pos_min < 0 {
            return Err(PyValueError::new_err("pos_min must be non-negative"));
        }
        let stats_cache = self.last_stats_cache.clone();
        with_engine_checking_signals(py, &self.inner, move |guard| {
            let loaded = guard
                .as_mut()
                .ok_or_else(|| anyhow::anyhow!("model has been unloaded"))?;
            let ok = loaded.engine.kv_trim(pos_min);
            if ok && let Some(ref mut d) = loaded.draft {
                d.trim_to(pos_min as usize);
            }
            *stats_cache.lock() = Some(loaded.stats_snapshot());
            Ok(ok)
        })
    }

    fn save_state(&self, py: Python<'_>, path: PathBuf) -> PyResult<usize> {
        with_engine_checking_signals(py, &self.inner, |guard| {
            let loaded = guard
                .as_mut()
                .ok_or_else(|| anyhow::anyhow!("model has been unloaded"))?;
            loaded.engine.save_state(&path)
        })
    }

    fn load_state(&self, py: Python<'_>, path: PathBuf) -> PyResult<usize> {
        if !path.is_file() {
            return Err(PyFileNotFoundError::new_err(format!(
                "KV state file not found: '{}'",
                path.display()
            )));
        }
        let stats_cache = self.last_stats_cache.clone();
        with_engine_checking_signals(py, &self.inner, move |guard| {
            let loaded = guard
                .as_mut()
                .ok_or_else(|| anyhow::anyhow!("model has been unloaded"))?;
            let n = loaded.engine.load_state(&path)?;
            if let Some(ref mut d) = loaded.draft {
                d.reset();
            }
            *stats_cache.lock() = Some(loaded.stats_snapshot());
            Ok(n)
        })
    }

    fn stats<'py>(&self, py: Python<'py>) -> PyResult<Bound<'py, PyDict>> {
        if !self.loaded.load(Ordering::Acquire) {
            let dict = PyDict::new(py);
            dict.set_item("loaded", false)?;
            return Ok(dict);
        }
        // Never block behind an active or backpressured stream holding `self.inner`:
        // refresh via non-blocking `try_lock()`, falling back to the cached snapshot when busy.
        let snapshot = if let Some(guard) = self.inner.try_lock() {
            if let Some(loaded) = guard.as_ref() {
                let snap = loaded.stats_snapshot();
                *self.last_stats_cache.lock() = Some(snap.clone());
                Some(snap)
            } else {
                None
            }
        } else {
            self.last_stats_cache.lock().clone()
        };
        match snapshot {
            Some(snap) => serialize_to_pydict(py, &snap),
            None => {
                let dict = PyDict::new(py);
                dict.set_item("loaded", false)?;
                Ok(dict)
            }
        }
    }

    #[getter]
    fn last_summary<'py>(&self, py: Python<'py>) -> PyResult<Option<Bound<'py, PyDict>>> {
        if !self.loaded.load(Ordering::Acquire) {
            return Ok(None);
        }
        let summary = self.last_summary_cache.lock().clone();
        match summary {
            Some(s) => Ok(Some(serialize_to_pydict(py, &s)?)),
            None => Ok(None),
        }
    }

    #[getter]
    fn is_loaded(&self) -> bool {
        self.loaded.load(Ordering::Acquire)
    }

    #[getter]
    fn model_path(&self) -> Option<String> {
        if !self.loaded.load(Ordering::Acquire) {
            return None;
        }
        self.model_path_cache.lock().clone()
    }

    fn unload(&self, py: Python<'_>) -> PyResult<()> {
        self.loaded.store(false, Ordering::Release);
        *self.model_path_cache.lock() = None;
        *self.last_summary_cache.lock() = None;
        *self.last_stats_cache.lock() = None;
        {
            let mut cancels = self.active_cancels.lock();
            for weak in cancels.drain(..) {
                if let Some(flag) = weak.upgrade() {
                    flag.store(true, Ordering::Release);
                }
            }
        }
        let inner = self.inner.clone();
        py.detach(move || {
            let dropped = inner.lock().take();
            drop(dropped);
        });
        Ok(())
    }

    fn __enter__(slf: PyRef<'_, Self>) -> PyRef<'_, Self> {
        slf
    }

    #[pyo3(signature = (_exc_type=None, _exc_val=None, _exc_tb=None))]
    fn __exit__(
        &self,
        py: Python<'_>,
        _exc_type: Option<&Bound<'_, PyAny>>,
        _exc_val: Option<&Bound<'_, PyAny>>,
        _exc_tb: Option<&Bound<'_, PyAny>>,
    ) -> PyResult<bool> {
        self.unload(py)?;
        Ok(false)
    }

    fn __repr__(&self) -> String {
        match self.model_path() {
            Some(p) => format!("AutoModel(loaded=True, isolated_worker=False, model_path={p:?})"),
            None => "AutoModel(loaded=False)".to_string(),
        }
    }
}

fn with_engine_checking_signals<T, F>(
    py: Python<'_>,
    inner: &Arc<Mutex<Option<LoadedSession>>>,
    mut f: F,
) -> PyResult<T>
where
    T: Send,
    F: FnMut(&mut Option<LoadedSession>) -> anyhow::Result<T> + Send,
{
    enum Step<T> {
        Ready(anyhow::Result<T>),
        Busy,
    }

    loop {
        py.check_signals()?;
        let step = py.detach(|| match inner.try_lock() {
            Some(mut guard) => Step::Ready(f(&mut guard)),
            None => {
                std::thread::sleep(Duration::from_millis(5));
                Step::Busy
            }
        });
        match step {
            Step::Ready(res) => {
                return res.map_err(|e| LayerStreamError::new_err(format!("{e:#}")));
            }
            Step::Busy => continue,
        }
    }
}

fn lock_engine_with_cancel<'a>(
    inner: &'a Mutex<Option<LoadedSession>>,
    cancel: &AtomicBool,
) -> Option<MutexGuard<'a, Option<LoadedSession>>> {
    loop {
        if cancel.load(Ordering::Relaxed) {
            return None;
        }
        if let Some(guard) = inner.try_lock() {
            return Some(guard);
        }
        std::thread::sleep(Duration::from_millis(5));
    }
}

impl AutoModel {
    fn run_generation(
        &self,
        py: Python<'_>,
        prompt: String,
        mut opts: GenerateOptions,
        stream: bool,
        parse_output: bool,
        return_summary: bool,
    ) -> PyResult<Py<PyAny>> {
        if !stream {
            if !self.loaded.load(Ordering::Acquire) {
                return Err(LayerStreamError::new_err("model has been unloaded"));
            }
            let inner = self.inner.clone();
            let summary_cache = self.last_summary_cache.clone();
            let stats_cache = self.last_stats_cache.clone();
            let cancel = Arc::new(AtomicBool::new(false));
            {
                let mut cancels = self.active_cancels.lock();
                if !self.loaded.load(Ordering::Acquire) {
                    return Err(LayerStreamError::new_err("model has been unloaded"));
                }
                cancels.retain(|w| w.strong_count() > 0);
                cancels.push(Arc::downgrade(&cancel));
            }
            let worker_cancel = cancel.clone();
            let (tx, rx) = mpsc::sync_channel::<anyhow::Result<(String, GenerateSummary)>>(1);
            let rx = Mutex::new(rx);

            let worker = std::thread::spawn(move || {
                let res = (|| -> anyhow::Result<(String, GenerateSummary)> {
                    let Some(mut guard) = lock_engine_with_cancel(&inner, &worker_cancel) else {
                        return Ok((
                            String::new(),
                            GenerateSummary {
                                prompt_tokens: 0,
                                completion_tokens: 0,
                                finish_reason: "cancelled".to_string(),
                                speculation: Default::default(),
                            },
                        ));
                    };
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
                        Some(&worker_cancel),
                        |_tok, piece| {
                            if worker_cancel.load(Ordering::Relaxed) {
                                return false;
                            }
                            out.push_str(piece);
                            true
                        },
                    )?;
                    loaded.last_summary = Some(summary.clone());
                    *summary_cache.lock() = Some(summary.clone());
                    *stats_cache.lock() = Some(loaded.stats_snapshot());
                    Ok((out, summary))
                })();
                let _ = tx.send(res);
            });

            let result = loop {
                if let Err(err) = py.check_signals() {
                    cancel.store(true, Ordering::Relaxed);
                    py.detach(move || {
                        let _ = worker.join();
                    });
                    return Err(err);
                }
                match py.detach(|| rx.lock().recv_timeout(Duration::from_millis(25))) {
                    Ok(res) => {
                        py.detach(move || {
                            let _ = worker.join();
                        });
                        break res;
                    }
                    Err(RecvTimeoutError::Timeout) => continue,
                    Err(RecvTimeoutError::Disconnected) => {
                        py.detach(move || {
                            let _ = worker.join();
                        });
                        break Err(anyhow::anyhow!("generation worker exited unexpectedly"));
                    }
                }
            };
            let (output, summary) =
                result.map_err(|e| LayerStreamError::new_err(format!("{e:#}")))?;
            let payload_obj = if parse_output {
                let parsed = parse_assistant_output(&output);
                serialize_to_py(py, &parsed)?
            } else {
                PyString::new(py, &output).into_any()
            };
            if return_summary {
                let sum_dict = serialize_to_pydict(py, &summary)?;
                return Ok((payload_obj, sum_dict)
                    .into_pyobject(py)?
                    .into_any()
                    .unbind());
            }
            return Ok(payload_obj.unbind());
        }

        if !self.loaded.load(Ordering::Acquire) {
            return Err(LayerStreamError::new_err("model has been unloaded"));
        }

        let (tx, rx) = mpsc::sync_channel::<StreamEvent>(64);
        let cancel = Arc::new(AtomicBool::new(false));
        {
            let mut cancels = self.active_cancels.lock();
            if !self.loaded.load(Ordering::Acquire) {
                return Err(LayerStreamError::new_err("model has been unloaded"));
            }
            cancels.retain(|w| w.strong_count() > 0);
            cancels.push(Arc::downgrade(&cancel));
        }
        let worker_cancel = cancel.clone();
        let inner = self.inner.clone();
        let summary_cache = self.last_summary_cache.clone();
        let stats_cache = self.last_stats_cache.clone();

        let worker = std::thread::spawn(move || {
            let res = (|| -> anyhow::Result<Option<GenerateSummary>> {
                let Some(mut guard) = lock_engine_with_cancel(&inner, &worker_cancel) else {
                    return Ok(None);
                };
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
                    Some(&worker_cancel),
                    |_tok, piece| {
                        if worker_cancel.load(Ordering::Relaxed) {
                            return false;
                        }
                        if piece.is_empty() {
                            return true;
                        }
                        send_event_or_cancel(
                            &tx,
                            StreamEvent::Chunk(piece.to_string()),
                            &worker_cancel,
                        )
                    },
                )?;
                loaded.last_summary = Some(summary.clone());
                *summary_cache.lock() = Some(summary.clone());
                *stats_cache.lock() = Some(loaded.stats_snapshot());
                Ok(Some(summary))
            })();

            match res {
                Ok(Some(summary)) => {
                    let _ = send_event_or_cancel(&tx, StreamEvent::Done(summary), &worker_cancel);
                }
                Ok(None) => {}
                Err(e) => {
                    let _ = send_event_or_cancel(
                        &tx,
                        StreamEvent::Err(format!("{e:#}")),
                        &worker_cancel,
                    );
                }
            }
        });

        let stream_obj = TokenStream {
            state: Mutex::new(StreamState {
                rx: Some(rx),
                worker: Some(worker),
                done: false,
                summary: None,
            }),
            cancel,
        };
        Ok(Py::new(py, stream_obj)?.into_any())
    }
}
