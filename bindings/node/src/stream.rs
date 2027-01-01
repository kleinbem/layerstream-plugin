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

struct CancelInner {
    next_id: u64,
    wakers: Vec<(u64, Waker)>,
    callbacks: Vec<(u64, Box<dyn FnOnce() + Send>)>,
}

pub(crate) struct CancelState {
    pub(crate) flag: AtomicBool,
    inner: Mutex<CancelInner>,
}

impl CancelState {
    pub(crate) fn new() -> Self {
        Self {
            flag: AtomicBool::new(false),
            inner: Mutex::new(CancelInner {
                next_id: 0,
                wakers: Vec::new(),
                callbacks: Vec::new(),
            }),
        }
    }

    pub(crate) fn cancel(&self) {
        let (drained_wakers, drained_callbacks) = {
            let mut inner = self.inner.lock();
            self.flag.store(true, Ordering::Release);
            (
                std::mem::take(&mut inner.wakers),
                std::mem::take(&mut inner.callbacks),
            )
        };
        for (_, w) in drained_wakers {
            w.wake();
        }
        for (_, cb) in drained_callbacks {
            cb();
        }
    }

    pub(crate) fn is_cancelled(&self) -> bool {
        self.flag.load(Ordering::Acquire)
    }

    /// Registers or refreshes a keyed waker slot while not yet cancelled.
    /// Returns `false` if already cancelled.
    pub(crate) fn upsert_waker(&self, slot: &mut Option<u64>, waker: &Waker) -> bool {
        let mut inner = self.inner.lock();
        if self.is_cancelled() {
            return false;
        }
        if let Some(id) = *slot
            && let Some((_, existing)) = inner.wakers.iter_mut().find(|(k, _)| *k == id)
        {
            if !existing.will_wake(waker) {
                *existing = waker.clone();
            }
            return true;
        }
        let id = inner.next_id;
        inner.next_id += 1;
        inner.wakers.push((id, waker.clone()));
        *slot = Some(id);
        true
    }

    pub(crate) fn remove_waker(&self, id: u64) {
        let mut inner = self.inner.lock();
        if let Some(pos) = inner.wakers.iter().position(|(k, _)| *k == id) {
            inner.wakers.swap_remove(pos);
        }
    }

    /// Registers a one-shot callback invoked when `cancel()` fires. If already cancelled,
    /// invokes `cb` immediately after releasing the lock and returns `None`.
    pub(crate) fn register_callback(&self, cb: impl FnOnce() + Send + 'static) -> Option<u64> {
        let mut inner = self.inner.lock();
        if self.is_cancelled() {
            drop(inner);
            cb();
            return None;
        }
        let id = inner.next_id;
        inner.next_id += 1;
        inner.callbacks.push((id, Box::new(cb)));
        Some(id)
    }

    pub(crate) fn remove_callback(&self, id: u64) {
        let removed = {
            let mut inner = self.inner.lock();
            inner
                .callbacks
                .iter()
                .position(|(k, _)| *k == id)
                .map(|pos| inner.callbacks.swap_remove(pos))
        };
        drop(removed);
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
    pub(crate) parent_cancel_cb: Option<(Arc<CancelState>, u64)>,
}

impl Drop for WorkerExitGuard {
    fn drop(&mut self) {
        self.shared.mark_worker_exited();
        if let Some((parent, cb_id)) = self.parent_cancel_cb.take() {
            parent.remove_callback(cb_id);
        }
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
        struct CancelWakerGuard<'a> {
            cancel: Option<&'a Arc<CancelState>>,
            id: Option<u64>,
        }
        impl Drop for CancelWakerGuard<'_> {
            fn drop(&mut self) {
                if let (Some(c), Some(id)) = (self.cancel, self.id.take()) {
                    c.remove_waker(id);
                }
            }
        }
        let mut cancel_guard = CancelWakerGuard { cancel, id: None };
        poll_fn(|cx| {
            if let Some(c) = cancel
                && c.is_cancelled()
            {
                return Poll::Ready(Err(generic_err("ABORT_ERR: operation aborted")));
            }
            let mut g = self.inner.lock();
            if !g.busy {
                g.busy = true;
                return Poll::Ready(Ok(EnginePermit {
                    gate: Arc::clone(self),
                }));
            }
            push_waker(&mut g.wakers, cx.waker());
            drop(g);
            if let Some(c) = cancel
                && !c.upsert_waker(&mut cancel_guard.id, cx.waker())
            {
                return Poll::Ready(Err(generic_err("ABORT_ERR: operation aborted")));
            }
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

#[cfg(test)]
mod tests {
    use super::*;

    #[cfg(test)]
    impl CancelState {
        fn waker_count(&self) -> usize {
            self.inner.lock().wakers.len()
        }

        fn callback_count(&self) -> usize {
            self.inner.lock().callbacks.len()
        }
    }

    #[test]
    fn reused_cancel_token_does_not_accumulate_wakers_or_callbacks() {
        let rt = tokio::runtime::Builder::new_current_thread()
            .enable_all()
            .build()
            .expect("test tokio runtime");
        let gate = Arc::new(EngineGate::new());
        let reused_cancel = Arc::new(CancelState::new());

        // Uncontended acquisitions never register wakers.
        rt.block_on(async {
            for _ in 0..8 {
                let permit = gate
                    .acquire_async(Some(&reused_cancel))
                    .await
                    .expect("uncontended permit");
                assert_eq!(reused_cancel.waker_count(), 0);
                drop(permit);
            }
        });

        // Contended acquisition registers while pending and cleans up once acquired or dropped.
        rt.block_on(async {
            let held = gate.acquire_async(None).await.expect("initial permit");
            let gate_waiter = Arc::clone(&gate);
            let cancel_waiter = Arc::clone(&reused_cancel);
            let waiter = tokio::spawn(async move {
                gate_waiter
                    .acquire_async(Some(&cancel_waiter))
                    .await
                    .expect("contended permit")
            });
            tokio::task::yield_now().await;
            assert_eq!(reused_cancel.waker_count(), 1);
            drop(held);
            let acquired = waiter.await.expect("waiter task");
            assert_eq!(reused_cancel.waker_count(), 0);

            // Dropped contended future also removes its waker slot.
            let gate_dropped = Arc::clone(&gate);
            let cancel_dropped = Arc::clone(&reused_cancel);
            let dropped_task =
                tokio::spawn(
                    async move { gate_dropped.acquire_async(Some(&cancel_dropped)).await },
                );
            tokio::task::yield_now().await;
            assert_eq!(reused_cancel.waker_count(), 1);
            dropped_task.abort();
            let _ = dropped_task.await;
            assert_eq!(reused_cancel.waker_count(), 0);
            drop(acquired);
        });

        // Stream cancellation is strictly one-way (parent -> stream) and cleans up on exit.
        let child_cancel = Arc::new(CancelState::new());
        let shared = Arc::new(StreamShared::new(Arc::clone(&child_cancel)));
        let weak_shared = Arc::downgrade(&shared);
        let cb_id = reused_cancel
            .register_callback(move || {
                if let Some(st) = weak_shared.upgrade() {
                    st.cancel_and_disconnect();
                }
            })
            .expect("callback registered");
        assert_eq!(reused_cancel.callback_count(), 1);
        let guard = WorkerExitGuard {
            shared: Arc::clone(&shared),
            parent_cancel_cb: Some((Arc::clone(&reused_cancel), cb_id)),
        };
        shared.cancel_and_disconnect();
        assert!(!reused_cancel.is_cancelled());
        drop(guard);
        assert_eq!(reused_cancel.callback_count(), 0);

        // Cancelling the parent token cancels an active stream and unblocks a full buffer.
        let parent2 = Arc::new(CancelState::new());
        let child2 = Arc::new(CancelState::new());
        let shared2 = Arc::new(StreamShared::new(Arc::clone(&child2)));
        for i in 0..STREAM_BUFFER_CAPACITY {
            assert!(shared2.send_chunk(format!("c{i}")));
        }
        let weak2 = Arc::downgrade(&shared2);
        let _ = parent2.register_callback(move || {
            if let Some(st) = weak2.upgrade() {
                st.cancel_and_disconnect();
            }
        });
        let producer_shared = Arc::clone(&shared2);
        let producer = std::thread::spawn(move || producer_shared.send_chunk("overflow".into()));
        std::thread::sleep(Duration::from_millis(15));
        parent2.cancel();
        assert!(!producer.join().expect("producer thread"));
        assert!(child2.is_cancelled());
    }
}
