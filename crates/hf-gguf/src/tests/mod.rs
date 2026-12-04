use std::cell::RefCell;
use std::ffi::{OsStr, OsString};
use std::io::Read;
use std::net::TcpStream;
use std::path::Path;
use std::sync::Mutex;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::mpsc::Sender;

pub(crate) static ENV_LOCK: Mutex<()> = Mutex::new(());
pub(crate) static POST_LOCK_CACHE_HITS: AtomicUsize = AtomicUsize::new(0);

thread_local! {
    static BEFORE_PART_LOCK_TX: RefCell<Option<Sender<()>>> = const { RefCell::new(None) };
}

pub(crate) fn set_before_part_lock_signal(tx: Option<Sender<()>>) {
    BEFORE_PART_LOCK_TX.with(|cell| *cell.borrow_mut() = tx);
}

pub(crate) fn notify_before_part_lock() {
    BEFORE_PART_LOCK_TX.with(|cell| {
        if let Some(tx) = cell.borrow_mut().take() {
            let _ = tx.send(());
        }
    });
}

pub(crate) fn record_post_lock_cache_hit() {
    POST_LOCK_CACHE_HITS.fetch_add(1, Ordering::SeqCst);
}

pub(crate) struct EnvGuard {
    saved: Vec<(&'static str, Option<OsString>)>,
}

impl EnvGuard {
    pub(crate) fn new() -> Self {
        Self { saved: Vec::new() }
    }

    pub(crate) fn set(&mut self, key: &'static str, val: impl AsRef<OsStr>) {
        if !self.saved.iter().any(|(k, _)| *k == key) {
            self.saved.push((key, std::env::var_os(key)));
        }
        // SAFETY: callers hold `ENV_LOCK` for the lifetime of `EnvGuard`.
        unsafe { std::env::set_var(key, val) };
    }

    pub(crate) fn isolate_hf_cache(&mut self, root: &Path) {
        self.set("HF_HUB_CACHE", root.join("hf_hub_cache"));
        self.set("HF_HOME", root.join("hf_home"));
        self.set("XDG_CACHE_HOME", root.join("xdg_cache"));
        self.set("HOME", root.join("home"));
        self.set("LAYERSTREAM_CACHE_DIR", root.join("ls_cache"));
        #[cfg(windows)]
        self.set("USERPROFILE", root.join("home"));
    }
}

impl Drop for EnvGuard {
    fn drop(&mut self) {
        for (key, prev) in self.saved.drain(..).rev() {
            match prev {
                // SAFETY: callers hold `ENV_LOCK` for the lifetime of `EnvGuard`.
                Some(v) => unsafe { std::env::set_var(key, v) },
                // SAFETY: callers hold `ENV_LOCK` for the lifetime of `EnvGuard`.
                None => unsafe { std::env::remove_var(key) },
            }
        }
    }
}

pub(crate) fn read_http_request_headers(stream: &mut TcpStream) -> Option<String> {
    let mut buf = Vec::with_capacity(1024);
    let mut chunk = [0u8; 512];
    loop {
        match stream.read(&mut chunk) {
            Ok(0) => break,
            Ok(n) => {
                buf.extend_from_slice(&chunk[..n]);
                if buf.windows(4).any(|w| w == b"\r\n\r\n")
                    || buf.windows(2).any(|w| w == b"\n\n")
                    || buf.len() >= 16 * 1024
                {
                    break;
                }
            }
            Err(_) => break,
        }
    }
    if buf.is_empty() {
        None
    } else {
        Some(String::from_utf8_lossy(&buf).into_owned())
    }
}

mod download_and_cache;
mod hub_and_draft;
