use std::collections::VecDeque;
use std::future::poll_fn;
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};
use std::task::{Poll, Waker};
use std::time::Duration;

use layerstream_core::{GenerateSummary, StreamTagParser as CoreStreamTagParser};
use napi::bindgen_prelude::*;
use napi_derive::napi;
use parking_lot::{Condvar, Mutex};

use crate::types::{GenerateSummaryJs, StreamDeltaJs, deltas_to_js, generic_err, summary_to_js};

fn push_waker(list: &mut Vec<Waker>, waker: &Waker) {
    if !list.iter().any(|w| w.will_wake(waker)) {
        list.push(waker.clone());
    }
}

pub(crate) struct CancelState {
    pub(crate) flag: AtomicBool,
    wakers: Mutex<Vec<Waker>>,
}

impl CancelState {
    pub(crate) fn new() -> Self {
        Self {
            flag: AtomicBool::new(false),
            wakers: Mutex::new(Vec::new()),
        }
    }

    pub(crate) fn cancel(&self) {
        self.flag.store(true, Ordering::Release);
        let drained = {
            let mut list = self.wakers.lock();
            std::mem::take(&mut *list)
        };
        for w in drained {
            w.wake();
        }
    }

    pub(crate) fn is_cancelled(&self) -> bool {
        self.flag.load(Ordering::Acquire)
    }

    pub(crate) fn register_waker(&self, waker: &Waker) {
        let mut list = self.wakers.lock();
        push_waker(&mut list, waker);
    }
}

/// Cooperative cancellation handle flipped synchronously from JS `AbortSignal` listeners.
#[napi]
pub struct NativeCancelToken {
    pub(crate) state: Arc<CancelState>,
}

#[napi]
impl NativeCancelToken {
    #[napi(constructor)]
    pub fn new() -> Self {
        Self {
            state: Arc::new(CancelState::new()),
        }
    }

    #[napi]
    pub fn cancel(&self) {
        self.state.cancel();
    }

    #[napi(getter)]
    pub fn is_cancelled(&self) -> bool {
        self.state.is_cancelled()
    }
}

impl Default for NativeCancelToken {
    fn default() -> Self {
        Self::new()
    }
}

#[napi]
pub struct StreamTagParser {
    inner: Mutex<CoreStreamTagParser>,
}

#[napi]
impl StreamTagParser {
    #[napi(constructor)]
    pub fn new() -> Self {
        Self {
            inner: Mutex::new(CoreStreamTagParser::new()),
        }
    }

    #[napi(getter)]
    pub fn has_tool_calls(&self) -> Result<bool> {
        Ok(self.inner.lock().has_tool_calls())
    }

    #[napi]
    pub fn push(&self, piece: String) -> Result<Vec<StreamDeltaJs>> {
        Ok(deltas_to_js(self.inner.lock().push(&piece)))
    }

    #[napi]
    pub fn flush(&self) -> Result<Vec<StreamDeltaJs>> {
        Ok(deltas_to_js(self.inner.lock().flush()))
    }
}

impl Default for StreamTagParser {
    fn default() -> Self {
        Self::new()
    }
}

const STREAM_BUFFER_CAPACITY: usize = 64;

pub(crate) struct StreamInner {
    queue: VecDeque<String>,
    closed_by_consumer: bool,
    producer_finished: bool,
    worker_exited: bool,
    error: Option<String>,
    summary: Option<GenerateSummaryJs>,
    read_wakers: Vec<Waker>,
    exit_wakers: Vec<Waker>,
}

pub(crate) struct StreamShared {
    inner: Mutex<StreamInner>,
    not_full_cv: Condvar,
    cancel: Arc<CancelState>,
}

impl StreamShared {
    pub(crate) fn new(cancel: Arc<CancelState>) -> Self {
        Self {
            inner: Mutex::new(StreamInner {
                queue: VecDeque::with_capacity(STREAM_BUFFER_CAPACITY),
                closed_by_consumer: false,
                producer_finished: false,
                worker_exited: false,
                error: None,
                summary: None,
                read_wakers: Vec::new(),
                exit_wakers: Vec::new(),
            }),
            not_full_cv: Condvar::new(),
            cancel,
        }
    }

    pub(crate) fn send_chunk(&self, text: String) -> bool {
        let mut st = self.inner.lock();
        while !st.closed_by_consumer
            && !self.cancel.is_cancelled()
            && st.queue.len() >= STREAM_BUFFER_CAPACITY
        {
            self.not_full_cv.wait(&mut st);
        }
        if st.closed_by_consumer || self.cancel.is_cancelled() {
            return false;
        }
        st.queue.push_back(text);
        let wakers = std::mem::take(&mut st.read_wakers);
        drop(st);
        for w in wakers {
            w.wake();
        }
        true
    }

    pub(crate) fn finish_producer(
        &self,
        res: anyhow::Result<Option<GenerateSummary>>,
        model_last_summary: &Mutex<Option<GenerateSummaryJs>>,
    ) {
        let mut st = self.inner.lock();
        match res {
            Ok(Some(sum)) => {
                let js_sum = summary_to_js(&sum);
                *model_last_summary.lock() = Some(js_sum.clone());
                st.summary = Some(js_sum);
            }
            Ok(None) => {}
            Err(e) => {
                if !st.closed_by_consumer && !self.cancel.is_cancelled() {
                    st.error = Some(format!("{e:#}"));
                }
            }
        }
        st.producer_finished = true;
        let wakers = std::mem::take(&mut st.read_wakers);
        drop(st);
        for w in wakers {
            w.wake();
        }
    }

    pub(crate) fn mark_worker_exited(&self) {
        let (read_wakers, exit_wakers) = {
            let mut st = self.inner.lock();
            st.producer_finished = true;
            st.worker_exited = true;
            (
                std::mem::take(&mut st.read_wakers),
                std::mem::take(&mut st.exit_wakers),
            )
        };
        for w in read_wakers {
            w.wake();
        }
        for w in exit_wakers {
            w.wake();
        }
    }

    pub(crate) fn cancel_and_disconnect(&self) {
        self.cancel.cancel();
        let wakers = {
            let mut st = self.inner.lock();
            st.closed_by_consumer = true;
            st.queue.clear();
            std::mem::take(&mut st.read_wakers)
        };
        self.not_full_cv.notify_all();
        for w in wakers {
            w.wake();
        }
    }

    async fn next_chunk(&self) -> Result<Option<String>> {
        poll_fn(|cx| {
            if self.cancel.is_cancelled() {
                return Poll::Ready(Ok(None));
            }
            self.cancel.register_waker(cx.waker());
            if self.cancel.is_cancelled() {
                return Poll::Ready(Ok(None));
            }
            let mut st = self.inner.lock();
            if st.closed_by_consumer {
                return Poll::Ready(Ok(None));
            }
            if let Some(chunk) = st.queue.pop_front() {
                drop(st);
                self.not_full_cv.notify_one();
                return Poll::Ready(Ok(Some(chunk)));
            }
            if let Some(err) = st.error.take() {
                return Poll::Ready(Err(generic_err(err)));
            }
            if st.producer_finished || st.worker_exited {
                return Poll::Ready(Ok(None));
            }
            push_waker(&mut st.read_wakers, cx.waker());
            Poll::Pending
        })
        .await
    }

    pub(crate) async fn wait_worker_exited(&self) {
        poll_fn(|cx| {
            let mut st = self.inner.lock();
            if st.worker_exited {
                return Poll::Ready(());
            }
            push_waker(&mut st.exit_wakers, cx.waker());
            Poll::Pending
        })
        .await;
    }
}

pub(crate) struct WorkerExitGuard {
    pub(crate) shared: Arc<StreamShared>,
}

impl Drop for WorkerExitGuard {
    fn drop(&mut self) {
        self.shared.mark_worker_exited();
    }
}

#[napi]
pub struct NativeTokenStream {
    pub(crate) shared: Arc<StreamShared>,
}

impl Drop for NativeTokenStream {
    fn drop(&mut self) {
        self.shared.cancel_and_disconnect();
    }
}

#[napi]
impl NativeTokenStream {
    /// Synchronously signals the underlying C++ / NVMe engine to abort and wakes any full-buffer send.
    #[napi]
    pub fn cancel(&self) {
        self.shared.cancel_and_disconnect();
    }

    #[napi(getter)]
    pub fn summary(&self) -> Result<Option<GenerateSummaryJs>> {
        Ok(self.shared.inner.lock().summary.clone())
    }

    #[napi]
    pub async fn close(&self) -> Result<()> {
        self.shared.cancel_and_disconnect();
        self.shared.wait_worker_exited().await;
        Ok(())
    }

    #[napi]
    pub async fn next_chunk(&self) -> Result<Option<String>> {
        self.shared.next_chunk().await
    }
}

struct GateInner {
    busy: bool,
    wakers: Vec<Waker>,
}

pub(crate) struct EngineGate {
    inner: Mutex<GateInner>,
    cv: Condvar,
}

pub(crate) struct EnginePermit {
    gate: Arc<EngineGate>,
}

impl Drop for EnginePermit {
    fn drop(&mut self) {
        let wakers = {
            let mut g = self.gate.inner.lock();
            g.busy = false;
            std::mem::take(&mut g.wakers)
        };
        self.gate.cv.notify_one();
        for w in wakers {
            w.wake();
        }
    }
}

impl EngineGate {
    pub(crate) fn new() -> Self {
        Self {
            inner: Mutex::new(GateInner {
                busy: false,
                wakers: Vec::new(),
            }),
            cv: Condvar::new(),
        }
    }

    pub(crate) async fn acquire_async(
        self: &Arc<Self>,
        cancel: Option<&Arc<CancelState>>,
    ) -> Result<EnginePermit> {
        poll_fn(|cx| {
            if let Some(c) = cancel {
                if c.is_cancelled() {
                    return Poll::Ready(Err(generic_err("ABORT_ERR: operation aborted")));
                }
                c.register_waker(cx.waker());
                if c.is_cancelled() {
                    return Poll::Ready(Err(generic_err("ABORT_ERR: operation aborted")));
                }
            }
            let mut g = self.inner.lock();
            if !g.busy {
                g.busy = true;
                return Poll::Ready(Ok(EnginePermit {
                    gate: Arc::clone(self),
                }));
            }
            push_waker(&mut g.wakers, cx.waker());
            Poll::Pending
        })
        .await
    }

    pub(crate) fn acquire_sync(
        self: &Arc<Self>,
        cancel: &Arc<CancelState>,
    ) -> Option<EnginePermit> {
        let mut g = self.inner.lock();
        while g.busy {
            if cancel.is_cancelled() {
                return None;
            }
            self.cv.wait_for(&mut g, Duration::from_millis(5));
        }
        if cancel.is_cancelled() {
            return None;
        }
        g.busy = true;
        Some(EnginePermit {
            gate: Arc::clone(self),
        })
    }
}
