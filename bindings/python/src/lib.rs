use layerstream_core::StreamEngine;
use pyo3::exceptions::PyRuntimeError;
use pyo3::prelude::*;

pyo3::create_exception!(layerstream._layerstream, LayerStreamError, PyRuntimeError);

mod cli;
mod convert;
mod helpers;
mod model;
mod server;
mod stream;
mod worker;

use helpers::{
    check, inspect_gguf, probe_gpu_device, probe_gpu_memory, pull, py_build_chat_completion_dict,
    py_compile_response_format, py_format_tools_system_prompt, py_json_object_gbnf,
    py_json_schema_to_gbnf, py_normalize_finish_reason, py_parse_assistant_output,
    py_run_worker_server, recommend,
};
use model::AutoModel;
use server::{ServerHandle, start_server};
use stream::{PyStreamTagParser, TokenStream};
use worker::{PyWorkerClient, PyWorkerStream};

#[pymodule]
fn _layerstream(m: &Bound<'_, PyModule>) -> PyResult<()> {
    StreamEngine::set_log_verbose(false);
    m.add("__version__", env!("CARGO_PKG_VERSION"))?;
    m.add("LayerStreamError", m.py().get_type::<LayerStreamError>())?;
    m.add_class::<AutoModel>()?;
    m.add_class::<TokenStream>()?;
    m.add_class::<PyWorkerClient>()?;
    m.add_class::<PyWorkerStream>()?;
    m.add_class::<PyStreamTagParser>()?;
    m.add_class::<ServerHandle>()?;
    m.add_function(wrap_pyfunction!(cli::run_cli, m)?)?;
    m.add_function(wrap_pyfunction!(convert::py_drain_pending_workers, m)?)?;
    m.add_function(wrap_pyfunction!(py_run_worker_server, m)?)?;
    m.add_function(wrap_pyfunction!(start_server, m)?)?;
    m.add_function(wrap_pyfunction!(probe_gpu_memory, m)?)?;
    m.add_function(wrap_pyfunction!(probe_gpu_device, m)?)?;
    m.add_function(wrap_pyfunction!(inspect_gguf, m)?)?;
    m.add_function(wrap_pyfunction!(pull, m)?)?;
    m.add_function(wrap_pyfunction!(recommend, m)?)?;
    m.add_function(wrap_pyfunction!(check, m)?)?;
    m.add_function(wrap_pyfunction!(py_json_schema_to_gbnf, m)?)?;
    m.add_function(wrap_pyfunction!(py_json_object_gbnf, m)?)?;
    m.add_function(wrap_pyfunction!(py_compile_response_format, m)?)?;
    m.add_function(wrap_pyfunction!(py_parse_assistant_output, m)?)?;
    m.add_function(wrap_pyfunction!(py_format_tools_system_prompt, m)?)?;
    m.add_function(wrap_pyfunction!(py_normalize_finish_reason, m)?)?;
    m.add_function(wrap_pyfunction!(py_build_chat_completion_dict, m)?)?;
    Ok(())
}
