//! Background `plugin_status.v1` publisher for live Mesh-LLM host UI telemetry.

use std::sync::Arc;
use std::time::Duration;

use mesh_llm_plugin::PluginContext;
use serde_json::json;
use tokio::sync::{Mutex, watch};
use tokio::task::JoinHandle;

use super::{BackendHandle, VERSION};

const STATUS_FRESH_FOR: Duration = Duration::from_secs(60);
const STATUS_HEARTBEAT_INTERVAL: Duration = Duration::from_secs(20);

struct PublisherTask {
    stop_tx: watch::Sender<bool>,
    handle: JoinHandle<()>,
}

impl Drop for PublisherTask {
    fn drop(&mut self) {
        let _ = self.stop_tx.send(true);
        self.handle.abort();
    }
}

/// Owns the optional background `plugin_status.v1` publisher task and tears it down cleanly.
#[derive(Clone, Default)]
pub struct StatusPublisherHandle(Arc<Mutex<Option<PublisherTask>>>);

impl StatusPublisherHandle {
    pub(super) async fn install(&self, stop_tx: watch::Sender<bool>, handle: JoinHandle<()>) {
        *self.0.lock().await = Some(PublisherTask { stop_tx, handle });
    }

    pub async fn shutdown(&self) {
        if let Some(mut task) = self.0.lock().await.take() {
            let _ = task.stop_tx.send(true);
            if tokio::time::timeout(Duration::from_secs(2), &mut task.handle)
                .await
                .is_err()
            {
                task.handle.abort();
            }
        }
    }
}

async fn wait_for_stop(stop_rx: &mut watch::Receiver<bool>) {
    if *stop_rx.borrow() {
        return;
    }
    while stop_rx.changed().await.is_ok() {
        if *stop_rx.borrow() {
            return;
        }
    }
}

pub(super) fn spawn_status_publisher(
    mut context: PluginContext<'static>,
    state: BackendHandle,
    endpoint_base: String,
    mut stop_rx: watch::Receiver<bool>,
) -> JoinHandle<()> {
    tokio::spawn(async move {
        loop {
            if *stop_rx.borrow() {
                let _ = context.withdraw_status().await;
                return;
            }
            let (loading_status, loading_error) = state.loading_snapshot();
            let loaded = state.is_loaded();
            let phase = if loading_error.is_some() {
                "error"
            } else if loading_status.is_some() {
                "downloading"
            } else if loaded {
                "loaded"
            } else {
                "idle_0mb_vram"
            };
            let telemetry = state.telemetry_snapshot();
            let payload = json!({
                "version": VERSION,
                "state": phase,
                "loaded": loaded,
                "worker_isolated": state.is_isolated(),
                "worker_pid": state.worker_pid(),
                "models": state.model_count(),
                "endpoint": endpoint_base,
                "loading_status": loading_status,
                "loading_error": loading_error,
                "requests_total": telemetry.requests_total,
                "last_decode_tok_s": telemetry.last_decode_tok_s,
            });
            if let Err(err) = context.publish_status(&payload, STATUS_FRESH_FOR).await {
                tracing::debug!("plugin_status.v1 publish skipped: {err}");
            }

            tokio::select! {
                biased;
                () = wait_for_stop(&mut stop_rx) => {
                    let _ = context.withdraw_status().await;
                    return;
                }
                () = tokio::time::sleep(STATUS_HEARTBEAT_INTERVAL) => {}
            }
        }
    })
}
