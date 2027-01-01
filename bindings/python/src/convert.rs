use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, OnceLock, mpsc};
use std::thread::JoinHandle;
use std::time::{Duration, Instant};

use layerstream_core::hf::{DownloadProgress, HfError, ProgressCallback};
use layerstream_core::{
    ChatMessage, IncomingChatMessage, LsSampleParams, StreamDelta, json_schema_to_gbnf,
};
use parking_lot::Mutex;
use pyo3::exceptions::{PyFileNotFoundError, PyTypeError, PyValueError};
use pyo3::prelude::*;
use pyo3::types::{
    PyBool, PyDict, PyFloat, PyInt, PyList, PyMapping, PySequence, PyString, PyType,
};
use serde::Serialize;
use serde_json::{Map as JsonMap, Number as JsonNumber, Value as JsonValue};

use crate::LayerStreamError;

pub(crate) fn json_to_py<'py>(py: Python<'py>, val: &JsonValue) -> PyResult<Bound<'py, PyAny>> {
    match val {
        JsonValue::Null => Ok(py.None().into_bound(py)),
        JsonValue::Bool(b) => Ok((*b).into_pyobject(py)?.to_owned().into_any()),
        JsonValue::Number(n) => {
            if let Some(i) = n.as_i64() {
                Ok(i.into_pyobject(py)?.into_any())
            } else if let Some(u) = n.as_u64() {
                Ok(u.into_pyobject(py)?.into_any())
            } else if let Some(f) = n.as_f64() {
                Ok(f.into_pyobject(py)?.into_any())
            } else {
                Ok(py.None().into_bound(py))
            }
        }
        JsonValue::String(s) => Ok(PyString::new(py, s).into_any()),
        JsonValue::Array(items) => {
            let list = PyList::empty(py);
            for item in items {
                list.append(json_to_py(py, item)?)?;
            }
            Ok(list.into_any())
        }
        JsonValue::Object(map) => {
            let dict = PyDict::new(py);
            for (k, v) in map {
                dict.set_item(k, json_to_py(py, v)?)?;
            }
            Ok(dict.into_any())
        }
    }
}

pub(crate) fn serialize_to_py<'py, T: Serialize>(
    py: Python<'py>,
    value: &T,
) -> PyResult<Bound<'py, PyAny>> {
    let val = serde_json::to_value(value)
        .map_err(|e| LayerStreamError::new_err(format!("JSON serialization failed: {e}")))?;
    json_to_py(py, &val)
}

pub(crate) fn serialize_to_pydict<'py, T: Serialize>(
    py: Python<'py>,
    value: &T,
) -> PyResult<Bound<'py, PyDict>> {
    serialize_to_py(py, value)?
        .cast_into::<PyDict>()
        .map_err(|_| LayerStreamError::new_err("expected serialized object dict"))
}

pub(crate) fn deltas_to_pylist<'py>(
    py: Python<'py>,
    deltas: &[StreamDelta],
) -> PyResult<Bound<'py, PyList>> {
    let list = PyList::empty(py);
    for d in deltas {
        let item = PyDict::new(py);
        match d {
            StreamDelta::Content(text) => {
                item.set_item("type", "content")?;
                item.set_item("text", text)?;
            }
            StreamDelta::Reasoning(text) => {
                item.set_item("type", "reasoning")?;
                item.set_item("text", text)?;
            }
            StreamDelta::ToolCall {
                index,
                id,
                name,
                arguments,
            } => {
                item.set_item("type", "tool_call")?;
                item.set_item("index", *index)?;
                item.set_item("id", id)?;
                item.set_item("name", name)?;
                item.set_item("arguments", arguments)?;
            }
        }
        list.append(item)?;
    }
    Ok(list)
}

pub(crate) fn pyany_to_json_value(obj: &Bound<'_, PyAny>, depth: usize) -> PyResult<JsonValue> {
    if depth > 64 {
        return Err(PyValueError::new_err("JSON value nesting depth exceeds 64"));
    }
    if obj.is_none() {
        return Ok(JsonValue::Null);
    }
    if obj.is_instance_of::<PyBool>() {
        return Ok(JsonValue::Bool(obj.extract::<bool>()?));
    }
    if obj.is_instance_of::<PyInt>() {
        if let Ok(i) = obj.extract::<i64>() {
            return Ok(JsonValue::Number(i.into()));
        }
        let u = obj.extract::<u64>()?;
        return Ok(JsonValue::Number(u.into()));
    }
    if obj.is_instance_of::<PyFloat>() {
        let f = obj.extract::<f64>()?;
        let num = JsonNumber::from_f64(f)
            .ok_or_else(|| PyValueError::new_err("non-finite float is not valid JSON"))?;
        return Ok(JsonValue::Number(num));
    }
    if let Ok(s) = obj.cast::<PyString>() {
        return Ok(JsonValue::String(s.extract::<String>()?));
    }
    // Support Pydantic v2 (`model_json_schema`) and v1 (`schema`) model classes.
    if obj.is_instance_of::<PyType>() {
        if obj.hasattr("model_json_schema")? {
            let schema_dict = obj.call_method0("model_json_schema")?;
            return pyany_to_json_value(&schema_dict, depth + 1);
        }
        if obj.hasattr("schema")? {
            let schema_dict = obj.call_method0("schema")?;
            return pyany_to_json_value(&schema_dict, depth + 1);
        }
    }
    if let Ok(map) = obj.cast::<PyMapping>() {
        let keys = map.keys()?;
        let mut out = JsonMap::with_capacity(keys.len());
        for k in keys.iter() {
            let key_str: String = k
                .extract()
                .map_err(|_| PyTypeError::new_err("JSON object keys must be strings"))?;
            let val = map.get_item(&k)?;
            out.insert(key_str, pyany_to_json_value(&val, depth + 1)?);
        }
        return Ok(JsonValue::Object(out));
    }
    if let Ok(seq) = obj.cast::<PySequence>() {
        let len = seq.len()?;
        let mut out = Vec::with_capacity(len);
        for i in 0..len {
            let item = seq.get_item(i)?;
            out.push(pyany_to_json_value(&item, depth + 1)?);
        }
        return Ok(JsonValue::Array(out));
    }
    Err(PyTypeError::new_err(format!(
        "cannot convert Python type '{}' to JSON",
        obj.get_type().name()?
    )))
}

pub(crate) fn extract_json_schema_value(obj: &Bound<'_, PyAny>) -> PyResult<JsonValue> {
    if let Ok(s) = obj.cast::<PyString>() {
        let raw = s.extract::<String>()?;
        return serde_json::from_str(&raw)
            .map_err(|e| PyValueError::new_err(format!("invalid JSON schema string: {e}")));
    }
    pyany_to_json_value(obj, 0)
}

pub(crate) fn resolve_grammar_arg(
    grammar: Option<&str>,
    json_schema: Option<&Bound<'_, PyAny>>,
) -> PyResult<Option<String>> {
    if grammar.is_some() && json_schema.is_some() {
        return Err(PyValueError::new_err(
            "pass at most one of 'grammar' or 'json_schema', not both",
        ));
    }
    if let Some(g) = grammar {
        if g.trim().is_empty() {
            return Err(PyValueError::new_err("grammar must not be empty"));
        }
        return Ok(Some(g.to_string()));
    }
    if let Some(schema_obj) = json_schema {
        if schema_obj.is_none() {
            return Ok(None);
        }
        let schema_val = extract_json_schema_value(schema_obj)?;
        let compiled = json_schema_to_gbnf(&schema_val)
            .map_err(|e| PyValueError::new_err(format!("invalid json_schema: {e:#}")))?;
        return Ok(Some(compiled));
    }
    Ok(None)
}

#[derive(Clone, Copy, Debug)]
pub(crate) enum VramBudgetArg {
    Auto,
    Bytes(u64),
}

impl<'a, 'py> FromPyObject<'a, 'py> for VramBudgetArg {
    type Error = PyErr;

    fn extract(obj: Borrowed<'a, 'py, PyAny>) -> PyResult<Self> {
        if obj.is_none() {
            return Ok(Self::Bytes(0));
        }
        if obj.is_instance_of::<PyBool>() {
            return Err(PyTypeError::new_err(
                "vram_budget_mb must be 'auto', None, or a non-negative integer MiB (not bool)",
            ));
        }
        if let Ok(s) = obj.cast::<PyString>() {
            let owned = s.extract::<String>()?;
            let raw = owned.trim();
            if raw.eq_ignore_ascii_case("auto") {
                return Ok(Self::Auto);
            }
            let mb: u64 = raw.parse().map_err(|_| {
                PyValueError::new_err(format!(
                    "invalid vram_budget_mb '{raw}' (expected 'auto' or non-negative integer MiB)"
                ))
            })?;
            return Ok(Self::Bytes(mb.saturating_mul(1024 * 1024)));
        }
        if let Ok(mb) = obj.extract::<i64>() {
            if mb < 0 {
                return Err(PyValueError::new_err("vram_budget_mb must be non-negative"));
            }
            return Ok(Self::Bytes((mb as u64).saturating_mul(1024 * 1024)));
        }
        Err(PyTypeError::new_err(
            "vram_budget_mb must be 'auto', None, or a non-negative integer MiB",
        ))
    }
}

pub(crate) fn parse_stop_sequences(obj: Option<&Bound<'_, PyAny>>) -> PyResult<Vec<String>> {
    let Some(val) = obj else {
        return Ok(Vec::new());
    };
    if val.is_none() {
        return Ok(Vec::new());
    }
    if let Ok(s) = val.cast::<PyString>() {
        return Ok(vec![s.extract::<String>()?]);
    }
    val.extract::<Vec<String>>()
        .map_err(|_| PyTypeError::new_err("stop must be None, a string, or a sequence of strings"))
}

#[expect(
    clippy::too_many_arguments,
    reason = "PyO3 keyword-argument binding signature"
)]
pub(crate) fn build_sample_params(
    temperature: f32,
    top_p: f32,
    min_p: f32,
    top_k: i32,
    repeat_penalty: f32,
    frequency_penalty: f32,
    presence_penalty: f32,
    penalty_last_n: i32,
    seed: u32,
) -> PyResult<LsSampleParams> {
    let sample = LsSampleParams {
        temperature,
        top_p,
        min_p,
        top_k,
        repeat_penalty,
        frequency_penalty,
        presence_penalty,
        penalty_last_n,
        seed,
    };
    sample.validate().map_err(PyValueError::new_err)?;
    Ok(sample)
}

pub(crate) type PyErrSlot = Arc<Mutex<Option<PyErr>>>;

pub(crate) fn build_progress_callback(
    on_progress: Option<&Bound<'_, PyAny>>,
) -> PyResult<(Option<ProgressCallback>, PyErrSlot)> {
    let err_slot: PyErrSlot = Arc::new(Mutex::new(None));
    let Some(cb_bound) = on_progress else {
        return Ok((None, err_slot));
    };
    if cb_bound.is_none() {
        return Ok((None, err_slot));
    }
    if !cb_bound.is_callable() {
        return Err(PyTypeError::new_err(
            "on_progress must be None or a callable accepting a progress dict",
        ));
    }
    let py_cb: Py<PyAny> = cb_bound.clone().unbind();
    let slot_clone = err_slot.clone();
    let cb: ProgressCallback = Arc::new(move |ev: &DownloadProgress| {
        Python::attach(|py| -> layerstream_core::hf::Result<()> {
            let call_res: PyResult<()> = (|| {
                let d = serialize_to_pydict(py, ev)?;
                py_cb.bind(py).call1((d,))?;
                Ok(())
            })();
            if let Err(py_err) = call_res {
                *slot_clone.lock() = Some(py_err);
                return Err(HfError::Cancelled(
                    "on_progress callback raised Python exception".into(),
                ));
            }
            Ok(())
        })
    });
    Ok((Some(cb), err_slot))
}

static DETACHED_WORKERS: OnceLock<Mutex<Vec<JoinHandle<()>>>> = OnceLock::new();

fn detached_workers() -> &'static Mutex<Vec<JoinHandle<()>>> {
    DETACHED_WORKERS.get_or_init(|| Mutex::new(Vec::new()))
}

fn track_detached_worker(worker: JoinHandle<()>) {
    let mut guard = detached_workers().lock();
    let mut finished = Vec::new();
    let mut i = 0;
    while i < guard.len() {
        if guard[i].is_finished() {
            finished.push(guard.swap_remove(i));
        } else {
            i += 1;
        }
    }
    guard.push(worker);
    drop(guard);
    for h in finished {
        let _ = h.join();
    }
}

pub(crate) fn drain_detached_workers() {
    let handles = {
        let mut guard = detached_workers().lock();
        std::mem::take(&mut *guard)
    };
    for h in handles {
        let _ = h.join();
    }
}

#[pyfunction(name = "drain_pending_workers")]
pub(crate) fn py_drain_pending_workers(py: Python<'_>) {
    py.detach(drain_detached_workers);
}

/// Runs a potentially long-running download/model-open closure on a background worker thread
/// while polling `py.check_signals()` on the calling thread, combining a cooperative cancel flag
/// with any user-supplied `on_progress` callback.
pub(crate) fn run_interruptible_with_progress<T, F>(
    py: Python<'_>,
    user_progress: Option<ProgressCallback>,
    cb_err_slot: &PyErrSlot,
    f: F,
) -> PyResult<anyhow::Result<T>>
where
    T: Send + 'static,
    F: FnOnce(ProgressCallback, Arc<AtomicBool>) -> anyhow::Result<T> + Send + 'static,
{
    let cancel = Arc::new(AtomicBool::new(false));
    let effective_progress_cb: ProgressCallback = match user_progress {
        Some(user_cb) => {
            let cancel_flag = Arc::clone(&cancel);
            Arc::new(move |ev: &DownloadProgress| {
                if cancel_flag.load(Ordering::Acquire) {
                    return Err(HfError::Cancelled("cancelled by user".into()));
                }
                user_cb(ev)
            })
        }
        None => crate::cli::build_cancel_progress_cb(Arc::clone(&cancel)),
    };

    let (tx, rx) = mpsc::sync_channel::<anyhow::Result<T>>(1);
    let rx = Mutex::new(rx);
    let worker_cancel = Arc::clone(&cancel);
    let mut worker = Some(std::thread::spawn(move || {
        let res = f(effective_progress_cb, worker_cancel);
        let _ = tx.send(res);
    }));

    let op_res = loop {
        if let Err(err) = py.check_signals() {
            cancel.store(true, Ordering::Release);
            let grace_deadline = Instant::now() + Duration::from_secs(2);
            while Instant::now() < grace_deadline {
                match py.detach(|| rx.lock().recv_timeout(Duration::from_millis(25))) {
                    Ok(_) | Err(mpsc::RecvTimeoutError::Disconnected) => {
                        if let Some(h) = worker.take() {
                            py.detach(move || {
                                let _ = h.join();
                            });
                        }
                        break;
                    }
                    Err(mpsc::RecvTimeoutError::Timeout) => {}
                }
            }
            if let Some(h) = worker.take() {
                track_detached_worker(h);
            }
            return Err(err);
        }
        match py.detach(|| rx.lock().recv_timeout(Duration::from_millis(25))) {
            Ok(res) => {
                if let Some(h) = worker.take() {
                    py.detach(move || {
                        let _ = h.join();
                    });
                }
                break res;
            }
            Err(mpsc::RecvTimeoutError::Timeout) => continue,
            Err(mpsc::RecvTimeoutError::Disconnected) => {
                if let Some(h) = worker.take() {
                    py.detach(move || {
                        let _ = h.join();
                    });
                }
                return Err(LayerStreamError::new_err(
                    "background operation thread terminated unexpectedly",
                ));
            }
        }
    };

    if let Some(py_err) = cb_err_slot.lock().take() {
        return Err(py_err);
    }
    Ok(op_res)
}

pub(crate) fn parse_incoming_chat_messages(
    messages: &Bound<'_, PyAny>,
) -> PyResult<Vec<IncomingChatMessage>> {
    if messages.is_instance_of::<PyString>() {
        return Err(PyTypeError::new_err(
            "messages must be an iterable of {'role': str, 'content': str} dicts",
        ));
    }
    let iter = messages.try_iter().map_err(|_| {
        PyTypeError::new_err("messages must be an iterable of {'role': str, 'content': str} dicts")
    })?;
    let mut out = Vec::new();
    for item in iter {
        let item = item?;
        let role: String = item
            .get_item("role")
            .map_err(|_| PyValueError::new_err("each message must contain a 'role' string"))?
            .extract()
            .map_err(|_| PyTypeError::new_err("message 'role' must be a string"))?;

        let content_val = match item.get_item("content") {
            Ok(c) => pyany_to_json_value(&c, 0)?,
            Err(_) if item.get_item("tool_calls").is_ok() => JsonValue::Null,
            Err(_) => {
                return Err(PyValueError::new_err(
                    "each message must contain a 'content' string",
                ));
            }
        };
        let tool_calls = match item.get_item("tool_calls") {
            Ok(tc) if !tc.is_none() => match pyany_to_json_value(&tc, 0)? {
                JsonValue::Array(arr) => Some(arr),
                _ => return Err(PyTypeError::new_err("tool_calls must be a sequence")),
            },
            _ => None,
        };
        let name = match item.get_item("name") {
            Ok(n) if !n.is_none() => Some(
                n.extract::<String>()
                    .map_err(|_| PyTypeError::new_err("message 'name' must be a string"))?,
            ),
            _ => None,
        };
        let tool_call_id = match item.get_item("tool_call_id") {
            Ok(id) if !id.is_none() => Some(
                id.extract::<String>()
                    .map_err(|_| PyTypeError::new_err("message 'tool_call_id' must be a string"))?,
            ),
            _ => None,
        };

        out.push(IncomingChatMessage {
            role,
            content: content_val,
            tool_calls,
            tool_call_id,
            name,
        });
    }
    if out.is_empty() {
        return Err(PyValueError::new_err("messages must not be empty"));
    }
    Ok(out)
}

pub(crate) fn parse_chat_messages(messages: &Bound<'_, PyAny>) -> PyResult<Vec<ChatMessage>> {
    parse_incoming_chat_messages(messages)?
        .into_iter()
        .map(|incoming| incoming.to_chat_message().map_err(PyValueError::new_err))
        .collect()
}

pub(crate) fn parse_tools_arg(tools: Option<&Bound<'_, PyAny>>) -> PyResult<Vec<JsonValue>> {
    let Some(t_obj) = tools else {
        return Ok(Vec::new());
    };
    if t_obj.is_none() {
        return Ok(Vec::new());
    }
    let val = pyany_to_json_value(t_obj, 0)?;
    match val {
        JsonValue::Array(items) => {
            for item in &items {
                if !item.is_object() {
                    return Err(PyTypeError::new_err(
                        "each entry in 'tools' must be a dict/mapping",
                    ));
                }
            }
            Ok(items)
        }
        _ => Err(PyTypeError::new_err(
            "tools must be a sequence of tool dicts",
        )),
    }
}

pub(crate) fn map_open_err(err: anyhow::Error) -> PyErr {
    let msg = format!("{err:#}");
    if msg.contains("local GGUF model not found") {
        PyFileNotFoundError::new_err(msg)
    } else {
        LayerStreamError::new_err(msg)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn drain_detached_workers_waits_for_in_flight_threads() {
        let finished = Arc::new(AtomicBool::new(false));
        let finished_bg = Arc::clone(&finished);
        let handle = std::thread::spawn(move || {
            std::thread::sleep(Duration::from_millis(40));
            finished_bg.store(true, Ordering::Release);
        });
        track_detached_worker(handle);
        drain_detached_workers();
        assert!(
            finished.load(Ordering::Acquire),
            "drain_detached_workers must join tracked in-flight workers before returning"
        );
    }
}
