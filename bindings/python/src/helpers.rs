use std::path::PathBuf;

use layerstream_core::sdk::{
    CheckOptions, RecommendOptions, check_model, inspect_gguf_file, pull_model, recommend_repo,
};
use layerstream_core::worker_ipc::run_worker_server;
use layerstream_core::{
    StreamEngine, compile_response_format, format_tools_system_prompt, json_object_gbnf,
    json_schema_to_gbnf, parse_assistant_output,
};
use pyo3::exceptions::{PyFileNotFoundError, PyValueError};
use pyo3::prelude::*;
use pyo3::types::{PyDict, PyList};

use crate::LayerStreamError;
use crate::convert::{
    build_progress_callback, extract_json_schema_value, json_to_py, map_open_err, parse_tools_arg,
    pyany_to_json_value, serialize_to_py, serialize_to_pydict,
};
use crate::worker::map_worker_err;

#[pyfunction]
#[pyo3(signature = (use_gpu=true))]
pub(crate) fn probe_gpu_memory(py: Python<'_>, use_gpu: bool) -> Option<(u64, u64)> {
    py.detach(|| StreamEngine::probe_gpu_memory(use_gpu))
}

#[pyfunction]
#[pyo3(signature = (use_gpu=true))]
pub(crate) fn probe_gpu_device(py: Python<'_>, use_gpu: bool) -> Option<(u64, u64, String)> {
    py.detach(|| StreamEngine::probe_gpu_device(use_gpu))
}

#[pyfunction]
pub(crate) fn inspect_gguf<'py>(py: Python<'py>, path: PathBuf) -> PyResult<Bound<'py, PyDict>> {
    if !path.is_file() {
        return Err(PyFileNotFoundError::new_err(format!(
            "local GGUF model not found: '{}'",
            path.display()
        )));
    }
    let info = py
        .detach(move || inspect_gguf_file(&path))
        .map_err(|e| LayerStreamError::new_err(format!("{e:#}")))?;
    serialize_to_pydict(py, &info)
}

#[pyfunction]
#[pyo3(signature = (spec, *, cache_dir=None, quant=None, revision=None, on_progress=None))]
pub(crate) fn pull(
    py: Python<'_>,
    spec: &str,
    cache_dir: Option<PathBuf>,
    quant: Option<&str>,
    revision: Option<&str>,
    on_progress: Option<&Bound<'_, PyAny>>,
) -> PyResult<String> {
    let (progress_cb, cb_err_slot) = build_progress_callback(on_progress)?;
    let spec_owned = spec.to_string();
    let quant_owned = quant.map(str::to_string);
    let rev_owned = revision.map(str::to_string);
    let local_res =
        py.detach(move || pull_model(&spec_owned, cache_dir, quant_owned, rev_owned, progress_cb));
    if let Some(py_err) = cb_err_slot.lock().take() {
        return Err(py_err);
    }
    let local = local_res.map_err(|e| LayerStreamError::new_err(format!("{e:#}")))?;
    Ok(local.to_string_lossy().into_owned())
}

#[pyfunction]
#[pyo3(signature = (
    repo,
    *,
    revision=None,
    free_ram_gb=None,
    nvme_mib_s=None,
    has_draft=true,
    cache_dir=None,
    use_gpu=true,
))]
#[expect(
    clippy::too_many_arguments,
    reason = "PyO3 keyword-argument binding signature"
)]
pub(crate) fn recommend<'py>(
    py: Python<'py>,
    repo: &str,
    revision: Option<&str>,
    free_ram_gb: Option<f64>,
    nvme_mib_s: Option<f64>,
    has_draft: bool,
    cache_dir: Option<PathBuf>,
    use_gpu: bool,
) -> PyResult<Bound<'py, PyList>> {
    if let Some(gb) = free_ram_gb
        && (!gb.is_finite() || gb <= 0.0)
    {
        return Err(PyValueError::new_err("free_ram_gb must be positive"));
    }
    if let Some(bw) = nvme_mib_s
        && (!bw.is_finite() || bw <= 0.0)
    {
        return Err(PyValueError::new_err("nvme_mib_s must be positive"));
    }
    let repo_owned = repo.to_string();
    let opts = RecommendOptions {
        revision: revision.map(str::to_string),
        free_ram_gb,
        nvme_mib_s,
        has_draft,
        cache_dir,
        use_gpu,
    };
    let (_resolved_repo, recs) = py
        .detach(move || recommend_repo(&repo_owned, opts))
        .map_err(|e| LayerStreamError::new_err(format!("{e:#}")))?;
    serialize_to_py(py, &recs)?
        .cast_into::<PyList>()
        .map_err(|_| LayerStreamError::new_err("expected recommendation list"))
}

#[pyfunction]
#[pyo3(signature = (
    model,
    *,
    draft_model=None,
    quant=None,
    revision=None,
    cache_dir=None,
    use_gpu=true,
    allow_slow=false,
))]
#[expect(
    clippy::too_many_arguments,
    reason = "PyO3 keyword-argument binding signature"
)]
pub(crate) fn check<'py>(
    py: Python<'py>,
    model: &str,
    draft_model: Option<&str>,
    quant: Option<&str>,
    revision: Option<&str>,
    cache_dir: Option<PathBuf>,
    use_gpu: bool,
    allow_slow: bool,
) -> PyResult<Bound<'py, PyDict>> {
    let model_owned = model.to_string();
    let opts = CheckOptions {
        draft_model: draft_model.map(str::to_string),
        quant: quant.map(str::to_string),
        revision: revision.map(str::to_string),
        cache_dir,
        use_gpu,
        allow_slow,
    };
    let report = py
        .detach(move || check_model(&model_owned, opts))
        .map_err(map_open_err)?;
    serialize_to_pydict(py, &report)
}

#[pyfunction(name = "json_schema_to_gbnf")]
pub(crate) fn py_json_schema_to_gbnf(schema: &Bound<'_, PyAny>) -> PyResult<String> {
    let val = extract_json_schema_value(schema)?;
    json_schema_to_gbnf(&val).map_err(|e| PyValueError::new_err(format!("{e:#}")))
}

#[pyfunction(name = "json_object_gbnf")]
pub(crate) fn py_json_object_gbnf() -> String {
    json_object_gbnf()
}

#[pyfunction(name = "parse_assistant_output")]
pub(crate) fn py_parse_assistant_output<'py>(
    py: Python<'py>,
    raw: &str,
) -> PyResult<Bound<'py, PyDict>> {
    let parsed = parse_assistant_output(raw);
    serialize_to_pydict(py, &parsed)
}

#[pyfunction(name = "format_tools_system_prompt")]
pub(crate) fn py_format_tools_system_prompt(tools: &Bound<'_, PyAny>) -> PyResult<String> {
    let parsed = parse_tools_arg(Some(tools))?;
    Ok(format_tools_system_prompt(&parsed))
}

#[pyfunction(name = "normalize_finish_reason")]
pub(crate) fn py_normalize_finish_reason(raw: &str, has_tool_calls: bool) -> &'static str {
    layerstream_core::normalize_finish_reason(raw, has_tool_calls)
}

#[pyfunction(name = "build_chat_completion_dict")]
#[pyo3(signature = (req_id, created, model_id, raw, structured_json, summary=None))]
pub(crate) fn py_build_chat_completion_dict<'py>(
    py: Python<'py>,
    req_id: &str,
    created: i64,
    model_id: &str,
    raw: &str,
    structured_json: bool,
    summary: Option<&Bound<'_, PyAny>>,
) -> PyResult<Bound<'py, PyDict>> {
    let summary_val = match summary {
        Some(obj) if !obj.is_none() => Some(pyany_to_json_value(obj, 0)?),
        _ => None,
    };
    let val = layerstream_core::openai::build_chat_completion_value(
        req_id,
        created,
        model_id,
        raw,
        structured_json,
        summary_val.as_ref(),
    );
    json_to_py(py, &val)?
        .cast_into::<PyDict>()
        .map_err(|_| LayerStreamError::new_err("expected dict from build_chat_completion_value"))
}

#[pyfunction(name = "compile_response_format")]
#[pyo3(signature = (response_format, allow_raw_schema=false))]
pub(crate) fn py_compile_response_format(
    response_format: &Bound<'_, PyAny>,
    allow_raw_schema: bool,
) -> PyResult<(Option<String>, bool)> {
    let val = pyany_to_json_value(response_format, 0)?;
    let compiled = compile_response_format(&val, allow_raw_schema)
        .map_err(|e| PyValueError::new_err(format!("{e:#}")))?;
    Ok((compiled.grammar, compiled.expects_json))
}

#[pyfunction(name = "run_worker_server")]
pub(crate) fn py_run_worker_server(py: Python<'_>, port: u16) -> PyResult<()> {
    py.detach(move || run_worker_server(port))
        .map_err(map_worker_err)
}
