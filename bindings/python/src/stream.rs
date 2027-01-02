use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{self, RecvTimeoutError};
use std::thread::JoinHandle;
use std::time::Duration;

use layerstream_core::{GenerateSummary, StreamTagParser};
use parking_lot::Mutex;
use pyo3::prelude::*;
use pyo3::types::{PyDict, PyList};

use crate::LayerStreamError;
use crate::convert::{deltas_to_pylist, serialize_to_pydict};

pub(crate) enum StreamEvent {
    Chunk(String),
    Done(GenerateSummary),
    Err(String),
}

pub(crate) struct StreamState {
    pub(crate) rx: Option<mpsc::Receiver<StreamEvent>>,
    pub(crate) worker: Option<JoinHandle<()>>,
    pub(crate) done: bool,
    pub(crate) summary: Option<GenerateSummary>,
}

/// Streaming token iterator returned by `AutoModel.generate(..., stream=True)` and
/// `AutoModel.chat(..., stream=True)`. Releases the Python GIL while waiting for each
/// token and cancels underlying C++/NVMe execution immediately on `.close()` or drop.
#[pyclass]
pub struct TokenStream {
    pub(crate) state: Mutex<StreamState>,
    pub(crate) cancel: Arc<AtomicBool>,
}

impl Drop for TokenStream {
    fn drop(&mut self) {
        self.cancel.store(true, Ordering::Release);
        let handle = {
            let mut st = self.state.lock();
            st.rx = None;
            st.done = true;
            st.worker.take()
        };
        if let Some(h) = handle {
            let mut slot = Some(h);
            let _ = Python::try_attach(|py| {
                if let Some(h) = slot.take() {
                    py.detach(move || {
                        let _ = h.join();
                    });
                }
            });
            if let Some(h) = slot {
                let _ = h.join();
            }
        }
    }
}

#[pymethods]
impl TokenStream {
    fn __iter__(slf: PyRef<'_, Self>) -> PyRef<'_, Self> {
        slf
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
        self.close(py)?;
        Ok(false)
    }

    /// Cancels generation and waits (with the GIL released) for the background worker to exit.
    fn close(&self, py: Python<'_>) -> PyResult<()> {
        self.cancel.store(true, Ordering::Relaxed);
        let handle = {
            let mut st = self.state.lock();
            st.rx = None;
            st.done = true;
            st.worker.take()
        };
        if let Some(h) = handle {
            py.detach(move || {
                let _ = h.join();
            });
        }
        Ok(())
    }

    #[getter]
    fn summary<'py>(&self, py: Python<'py>) -> PyResult<Option<Bound<'py, PyDict>>> {
        let sum = self.state.lock().summary.clone();
        match sum {
            Some(s) => Ok(Some(serialize_to_pydict(py, &s)?)),
            None => Ok(None),
        }
    }

    fn __next__(&self, py: Python<'_>) -> PyResult<Option<String>> {
        loop {
            if let Err(err) = py.check_signals() {
                let _ = self.close(py);
                return Err(err);
            }

            let recv_result = py.detach(|| {
                let st = self.state.lock();
                if st.done {
                    return None;
                }
                let rx = st.rx.as_ref()?;
                match rx.recv_timeout(Duration::from_millis(25)) {
                    Ok(ev) => Some(Ok(ev)),
                    Err(RecvTimeoutError::Timeout) => Some(Err(true)),
                    Err(RecvTimeoutError::Disconnected) => None,
                }
            });

            match recv_result {
                None => {
                    self.finish_stream(py);
                    return Ok(None);
                }
                Some(Ok(StreamEvent::Done(summary))) => {
                    self.state.lock().summary = Some(summary);
                    self.finish_stream(py);
                    return Ok(None);
                }
                Some(Ok(StreamEvent::Chunk(text))) => return Ok(Some(text)),
                Some(Ok(StreamEvent::Err(msg))) => {
                    self.finish_stream(py);
                    return Err(LayerStreamError::new_err(msg));
                }
                Some(Err(_timeout)) => continue,
            }
        }
    }
}

impl TokenStream {
    fn finish_stream(&self, py: Python<'_>) {
        let handle = {
            let mut st = self.state.lock();
            st.done = true;
            st.rx = None;
            st.worker.take()
        };
        if let Some(h) = handle {
            py.detach(move || {
                let _ = h.join();
            });
        }
    }
}

/// Stateful incremental parser splitting `<think>...</think>` reasoning blocks and
/// `<tool_call>...</tool_call>` JSON payloads across arbitrary token boundaries.
#[pyclass(name = "StreamTagParser")]
pub struct PyStreamTagParser {
    inner: Mutex<StreamTagParser>,
}

#[pymethods]
impl PyStreamTagParser {
    #[new]
    fn new() -> Self {
        Self {
            inner: Mutex::new(StreamTagParser::new()),
        }
    }

    #[getter]
    fn has_tool_calls(&self) -> PyResult<bool> {
        Ok(self.inner.lock().has_tool_calls())
    }

    fn push<'py>(&self, py: Python<'py>, piece: &str) -> PyResult<Bound<'py, PyList>> {
        let deltas = self.inner.lock().push(piece);
        deltas_to_pylist(py, &deltas)
    }

    fn flush<'py>(&self, py: Python<'py>) -> PyResult<Bound<'py, PyList>> {
        let deltas = self.inner.lock().flush();
        deltas_to_pylist(py, &deltas)
    }
}

pub(crate) fn send_event_or_cancel(
    tx: &mpsc::SyncSender<StreamEvent>,
    mut ev: StreamEvent,
    cancel: &AtomicBool,
) -> bool {
    loop {
        if cancel.load(Ordering::Acquire) {
            return false;
        }
        match tx.try_send(ev) {
            Ok(()) => return true,
            Err(mpsc::TrySendError::Full(returned)) => {
                ev = returned;
                std::thread::sleep(Duration::from_millis(5));
            }
            Err(mpsc::TrySendError::Disconnected(_)) => return false,
        }
    }
}
