//! Mock Mesh-LLM host endpoint for the protocol and lifecycle tests: a Unix socket on Unix and
//! a named pipe on Windows, matching what the real host hands its plugins.

use std::path::Path;

use anyhow::Result;
use mesh_llm_plugin::LocalStream;
use tokio::process::Command;

pub struct HostListener {
    endpoint: String,
    #[cfg(unix)]
    listener: tokio::net::UnixListener,
    #[cfg(windows)]
    server: tokio::net::windows::named_pipe::NamedPipeServer,
}

impl HostListener {
    /// Binds in `dir`, which should come from `tempfile::tempdir()`: the default temp dir is
    /// what real plugins get (a ~49-byte `$TMPDIR` on macOS, where `sun_path` holds 104 bytes).
    #[cfg(unix)]
    pub fn bind(dir: &Path) -> Result<Self> {
        let path = dir.join("host.sock");
        let listener = tokio::net::UnixListener::bind(&path)?;
        Ok(Self {
            endpoint: path.display().to_string(),
            listener,
        })
    }

    #[cfg(windows)]
    pub fn bind(_dir: &Path) -> Result<Self> {
        use std::sync::atomic::{AtomicU64, Ordering};
        static NEXT: AtomicU64 = AtomicU64::new(0);
        let endpoint = format!(
            r"\\.\pipe\layerstream-test-{}-{}",
            std::process::id(),
            NEXT.fetch_add(1, Ordering::Relaxed)
        );
        let server = tokio::net::windows::named_pipe::ServerOptions::new()
            .first_pipe_instance(true)
            .create(&endpoint)?;
        Ok(Self { endpoint, server })
    }

    /// Points the plugin at this endpoint the way the Mesh-LLM host does.
    pub fn configure(&self, cmd: &mut Command) {
        let transport = if cfg!(windows) { "pipe" } else { "unix" };
        cmd.env("MESH_LLM_PLUGIN_ENDPOINT", &self.endpoint)
            .env("MESH_LLM_PLUGIN_TRANSPORT", transport);
    }

    pub async fn accept(self) -> Result<LocalStream> {
        #[cfg(unix)]
        {
            let (stream, _) = self.listener.accept().await?;
            Ok(LocalStream::Unix(stream))
        }
        #[cfg(windows)]
        {
            self.server.connect().await?;
            Ok(LocalStream::PipeServer(self.server))
        }
    }
}
