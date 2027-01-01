use std::sync::atomic::{AtomicBool, Ordering};

use super::{
    Arc, BufRead, BufReader, Child, ChildStdin, Command, Context, DownloadProgress, Duration,
    EngineStatsSnapshot, GenerateSummary, HashMap, IncomingChatMessage, Instant, JoinHandle, Mutex,
    ParsedAssistantOutput, ProgressCallback, Result, Stdio, TcpListener, TcpStream, Value,
    WorkerError, WorkerGenParams, WorkerOpenParams, WorkerStreamEvent, Write, anyhow, bail,
    generate_auth_token, json, mpsc, send_json_line, thread,
};

/// Upper bound on the pre-authentication handshake line (`{"token":"<64 hex>"}\n` is 77 bytes).
/// Prevents an unauthenticated local peer on a multi-user host from forcing unbounded allocation.
const MAX_HANDSHAKE_LINE_BYTES: usize = 512;

/// Per-connection handshake read timeout so a stalled rogue local peer cannot consume the full
/// startup window before the real worker connects.
const HANDSHAKE_PER_CONN_TIMEOUT: Duration = Duration::from_secs(5);

fn ct_eq(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() {
        return false;
    }
    let mut diff = 0u8;
    for (x, y) in a.iter().zip(b.iter()) {
        diff |= x ^ y;
    }
    diff == 0
}

fn read_bounded_handshake_line(
    reader: &mut BufReader<TcpStream>,
    max_bytes: usize,
    conn_deadline: Instant,
) -> std::io::Result<Option<String>> {
    let mut buf = Vec::with_capacity(max_bytes.min(512));
    loop {
        let remaining = conn_deadline.saturating_duration_since(Instant::now());
        if remaining.is_zero() {
            return Ok(None);
        }
        reader.get_ref().set_read_timeout(Some(remaining))?;
        let available = match reader.fill_buf() {
            Ok(chunk) => chunk,
            Err(e) if e.kind() == std::io::ErrorKind::Interrupted => continue,
            Err(e) => return Err(e),
        };
        if available.is_empty() {
            return Ok(if buf.is_empty() {
                None
            } else {
                String::from_utf8(buf).ok()
            });
        }
        if let Some(nl_pos) = available.iter().position(|&b| b == b'\n') {
            let take = nl_pos + 1;
            if buf.len() + take > max_bytes {
                return Ok(None);
            }
            buf.extend_from_slice(&available[..take]);
            reader.consume(take);
            return Ok(String::from_utf8(buf).ok());
        }
        let chunk_len = available.len();
        if buf.len() + chunk_len > max_bytes {
            return Ok(None);
        }
        buf.extend_from_slice(available);
        reader.consume(chunk_len);
    }
}

/// Accepts loopback TCP connections until one presents the expected one-time auth token within
/// `deadline`, rejecting stray/malformed/oversized/slowloris local connections without aborting
/// startup.
fn accept_authenticated_worker(
    listener: &TcpListener,
    port: u16,
    expected_token: &str,
    deadline: Instant,
    per_conn_timeout: Duration,
    mut check_child_exit: impl FnMut() -> Result<()>,
) -> Result<(TcpStream, BufReader<TcpStream>)> {
    loop {
        match listener.accept() {
            Ok((stream, _addr)) => {
                let now = Instant::now();
                let remaining = deadline.saturating_duration_since(now);
                if remaining.is_zero() {
                    bail!("timed out waiting for isolated worker to connect on 127.0.0.1:{port}");
                }
                let conn_deadline = now + remaining.min(per_conn_timeout);
                if stream.set_nonblocking(false).is_err()
                    || stream.set_nodelay(true).is_err()
                    || stream
                        .set_write_timeout(Some(Duration::from_secs(5)))
                        .is_err()
                {
                    continue;
                }
                let Ok(cloned) = stream.try_clone() else {
                    continue;
                };
                let mut reader = BufReader::new(cloned);
                let Ok(Some(hello_line)) = read_bounded_handshake_line(
                    &mut reader,
                    MAX_HANDSHAKE_LINE_BYTES,
                    conn_deadline,
                ) else {
                    check_child_exit()?;
                    continue;
                };
                let Ok(hello) = serde_json::from_str::<Value>(&hello_line) else {
                    check_child_exit()?;
                    continue;
                };
                let token_ok = hello
                    .get("token")
                    .and_then(Value::as_str)
                    .is_some_and(|got| ct_eq(got.as_bytes(), expected_token.as_bytes()));
                if !token_ok {
                    check_child_exit()?;
                    continue;
                }
                reader.get_ref().set_read_timeout(None)?;
                return Ok((stream, reader));
            }
            Err(e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                check_child_exit()?;
                if Instant::now() >= deadline {
                    bail!("timed out waiting for isolated worker to connect on 127.0.0.1:{port}");
                }
                thread::sleep(Duration::from_millis(10));
            }
            Err(e) => {
                return Err(e).context("accepting isolated worker connection failed");
            }
        }
    }
}

pub(super) struct WorkerState {
    pub(super) child: Option<Child>,
    pub(super) child_stdin: Option<ChildStdin>,
    pub(super) sock_writer: Option<TcpStream>,
    pub(super) reader_thread: Option<JoinHandle<()>>,
    pub(super) loaded: bool,
    pub(super) model_path: Option<String>,
    pub(super) last_summary: Option<GenerateSummary>,
    pub(super) next_id: u64,
    pub(super) pending_rpc: HashMap<u64, mpsc::Sender<Value>>,
    pub(super) active_streams: HashMap<u64, mpsc::Sender<WorkerStreamEvent>>,
}

impl WorkerState {
    fn alloc_id(&mut self) -> u64 {
        let id = self.next_id;
        self.next_id += 1;
        id
    }

    fn is_child_alive(&mut self) -> bool {
        let Some(child) = self.child.as_mut() else {
            return false;
        };
        matches!(child.try_wait(), Ok(None))
    }

    fn child_pid(&mut self) -> Option<u32> {
        if self.is_child_alive() {
            self.child.as_ref().map(Child::id)
        } else {
            None
        }
    }

    /// Tears down a broken/timed-out socket so partial JSON frames can never be reused,
    /// and wakes all waiting RPCs and streams promptly.
    fn fail_connection(&mut self) {
        self.loaded = false;
        if let Some(sock) = self.sock_writer.take() {
            let _ = sock.shutdown(std::net::Shutdown::Both);
        }
        self.pending_rpc.clear();
        self.active_streams.clear();
    }
}

/// Parent-side handle to an isolated worker subprocess.
pub struct WorkerClient {
    pub(super) state: Arc<Mutex<WorkerState>>,
    pub(super) send_lock: Arc<Mutex<()>>,
}

impl WorkerClient {
    /// Spawn a worker subprocess running `program args... --worker-port <port>`,
    /// perform the loopback TCP token handshake, and open the model.
    pub fn spawn(
        program: &str,
        args: &[String],
        open: WorkerOpenParams,
        on_progress: Option<ProgressCallback>,
    ) -> Result<Self> {
        let listener = TcpListener::bind(("127.0.0.1", 0))
            .context("failed to bind loopback TCP listener for isolated worker")?;
        let port = listener.local_addr()?.port();
        listener
            .set_nonblocking(true)
            .context("failed to set worker listener nonblocking")?;

        let token = generate_auth_token()?;

        let mut cmd = Command::new(program);
        cmd.args(args)
            .arg("--worker-port")
            .arg(port.to_string())
            .stdin(Stdio::piped())
            .stdout(Stdio::null())
            .stderr(Stdio::inherit());

        struct StartupChildGuard(Option<Child>);
        impl Drop for StartupChildGuard {
            fn drop(&mut self) {
                if let Some(mut child) = self.0.take() {
                    let _ = child.kill();
                    let _ = child.wait();
                }
            }
        }

        let mut child_guard =
            StartupChildGuard(Some(cmd.spawn().with_context(|| {
                format!("failed to spawn isolated worker '{program}'")
            })?));

        let mut child_stdin = child_guard
            .0
            .as_mut()
            .and_then(|c| c.stdin.take())
            .ok_or_else(|| anyhow!("isolated worker stdin pipe missing"))?;
        writeln!(child_stdin, "{token}").context("failed to write auth token to worker stdin")?;
        child_stdin
            .flush()
            .context("failed to flush auth token to worker stdin")?;

        // Accept TCP connections with a 30s deadline while watching for early child exit,
        // rejecting stray or malformed local connections without aborting worker startup.
        let deadline = Instant::now() + Duration::from_secs(30);
        let (stream, reader) = accept_authenticated_worker(
            &listener,
            port,
            &token,
            deadline,
            HANDSHAKE_PER_CONN_TIMEOUT,
            || {
                if let Some(child) = child_guard.0.as_mut()
                    && let Ok(Some(status)) = child.try_wait()
                {
                    child_guard.0 = None;
                    bail!("isolated worker exited during startup (status: {status})");
                }
                Ok(())
            },
        )?;
        drop(listener);

        let child = child_guard.0.take();
        let state = Arc::new(Mutex::new(WorkerState {
            child,
            child_stdin: Some(child_stdin),
            sock_writer: Some(stream),
            reader_thread: None,
            loaded: true,
            model_path: None,
            last_summary: None,
            next_id: 1,
            pending_rpc: HashMap::new(),
            active_streams: HashMap::new(),
        }));

        // Construct `WorkerClient` before spawning the reader thread so `Drop::unload()` still
        // kills and reaps the child process if `thread::Builder::spawn` fails.
        let client = Self {
            state,
            send_lock: Arc::new(Mutex::new(())),
        };

        let reader_state = Arc::clone(&client.state);
        let reader_thread = thread::Builder::new()
            .name("layerstream-worker-reader".to_string())
            .spawn(move || reader_loop(reader, reader_state))?;

        {
            let mut st = client.state.lock();
            st.reader_thread = Some(reader_thread);
        }

        let mut open_params = open;
        open_params.stream_progress = on_progress.is_some();
        let open_val = serde_json::to_value(&open_params)?;

        match client.rpc_internal("open", open_val, on_progress) {
            Ok((res, _)) => {
                let model_path = res
                    .get("model_path")
                    .and_then(Value::as_str)
                    .map(ToString::to_string);
                {
                    let mut st = client.state.lock();
                    st.model_path = model_path;
                }
                Ok(client)
            }
            Err(err) => {
                client.unload();
                Err(err)
            }
        }
    }

    pub fn is_loaded(&self) -> bool {
        let mut st = self.state.lock();
        st.loaded && st.is_child_alive()
    }

    pub fn worker_pid(&self) -> Option<u32> {
        let mut st = self.state.lock();
        if !st.loaded {
            return None;
        }
        st.child_pid()
    }

    pub fn model_path(&self) -> Option<String> {
        let st = self.state.lock();
        if st.loaded {
            st.model_path.clone()
        } else {
            None
        }
    }

    pub fn last_summary(&self) -> Option<GenerateSummary> {
        let st = self.state.lock();
        st.last_summary.clone()
    }

    fn send_cmd(&self, msg: &Value) -> Result<()> {
        let _send_guard = self.send_lock.lock();
        let mut st = self.state.lock();
        if !st.loaded {
            return Err(anyhow!(WorkerError::new(
                "RuntimeError",
                "model has been unloaded"
            )));
        }
        let send_res = {
            let sock = st
                .sock_writer
                .as_mut()
                .ok_or_else(|| WorkerError::new("RuntimeError", "model has been unloaded"))?;
            send_json_line(sock, msg)
        };
        send_res.map_err(|e| {
            st.fail_connection();
            anyhow!(WorkerError::new(
                "RuntimeError",
                format!("worker IPC send failed: {e}")
            ))
        })
    }

    pub(super) fn rpc_internal(
        &self,
        op: &str,
        params: Value,
        on_progress: Option<ProgressCallback>,
    ) -> Result<(Value, Option<GenerateSummary>)> {
        self.rpc_internal_with_cancel(op, params, on_progress, None)
    }

    pub(super) fn rpc_internal_with_cancel(
        &self,
        op: &str,
        params: Value,
        on_progress: Option<ProgressCallback>,
        cancel: Option<&AtomicBool>,
    ) -> Result<(Value, Option<GenerateSummary>)> {
        let (req_id, rx) = {
            let mut st = self.state.lock();
            if !st.loaded || st.sock_writer.is_none() {
                return Err(anyhow!(WorkerError::new(
                    "RuntimeError",
                    "model has been unloaded"
                )));
            }
            let req_id = st.alloc_id();
            let (tx, rx) = mpsc::channel();
            st.pending_rpc.insert(req_id, tx);
            (req_id, rx)
        };

        let send_res = self.send_cmd(&json!({"id": req_id, "op": op, "params": params}));
        if let Err(err) = send_res {
            let mut st = self.state.lock();
            st.pending_rpc.remove(&req_id);
            return Err(err);
        }

        let mut cancel_sent_at: Option<Instant> = None;
        let resp = loop {
            let recv_res = if let Some(flag) = cancel {
                if flag.load(Ordering::Acquire) && cancel_sent_at.is_none() {
                    let cancel_handle = WorkerCancelHandle {
                        state: Arc::clone(&self.state),
                        send_lock: Arc::clone(&self.send_lock),
                        req_id,
                    };
                    let _ = cancel_handle.cancel();
                    cancel_sent_at = Some(Instant::now());
                }
                if let Some(sent_at) = cancel_sent_at
                    && sent_at.elapsed() >= Duration::from_secs(2)
                {
                    let mut st = self.state.lock();
                    st.pending_rpc.remove(&req_id);
                    return Err(anyhow!(WorkerError::new(
                        "RuntimeError",
                        "generation cancelled"
                    )));
                }
                match rx.recv_timeout(Duration::from_millis(25)) {
                    Ok(msg) => Ok(msg),
                    Err(mpsc::RecvTimeoutError::Timeout) => continue,
                    Err(mpsc::RecvTimeoutError::Disconnected) => Err(mpsc::RecvError),
                }
            } else {
                rx.recv()
            };

            match recv_res {
                Ok(msg) => {
                    if msg.get("event").and_then(Value::as_str) == Some("progress") {
                        if let Some(ref cb) = on_progress
                            && let Some(p_val) = msg.get("progress")
                            && let Ok(p) = serde_json::from_value::<DownloadProgress>(p_val.clone())
                            && let Err(cb_err) = cb(&p)
                        {
                            let mut st = self.state.lock();
                            st.pending_rpc.remove(&req_id);
                            return Err(cb_err.into());
                        }
                        continue;
                    }
                    break msg;
                }
                Err(_) => {
                    let mut st = self.state.lock();
                    st.pending_rpc.remove(&req_id);
                    return Err(anyhow!(WorkerError::new(
                        "RuntimeError",
                        "isolated worker process terminated unexpectedly"
                    )));
                }
            }
        };

        {
            let mut st = self.state.lock();
            st.pending_rpc.remove(&req_id);
        }

        if cancel_sent_at.is_some() || cancel.is_some_and(|f| f.load(Ordering::Acquire)) {
            return Err(anyhow!(WorkerError::new(
                "CancelledError",
                "generation cancelled"
            )));
        }

        if !resp.get("ok").and_then(Value::as_bool).unwrap_or(false) {
            let kind = resp
                .get("err_type")
                .and_then(Value::as_str)
                .unwrap_or("RuntimeError");
            let msg = resp
                .get("message")
                .and_then(Value::as_str)
                .unwrap_or("worker request failed");
            return Err(anyhow!(WorkerError::new(kind, msg)));
        }

        let summary: Option<GenerateSummary> = resp
            .get("summary")
            .filter(|v| !v.is_null())
            .and_then(|v| serde_json::from_value(v.clone()).ok());
        if let Some(ref sum) = summary {
            let mut st = self.state.lock();
            st.last_summary = Some(sum.clone());
        }
        Ok((resp.get("result").cloned().unwrap_or(Value::Null), summary))
    }

    pub fn stats(&self) -> Result<EngineStatsSnapshot> {
        let (res, _) = self.rpc_internal("stats", json!({}), None)?;
        let mut snap: EngineStatsSnapshot = serde_json::from_value(res)?;
        snap.isolated_worker = true;
        Ok(snap)
    }

    pub fn tokenize(&self, text: &str, add_special: bool, parse_special: bool) -> Result<Vec<i32>> {
        let (res, _) = self.rpc_internal(
            "tokenize",
            json!({
                "text": text,
                "add_special": add_special,
                "parse_special": parse_special,
            }),
            None,
        )?;
        Ok(serde_json::from_value(
            res.get("tokens").cloned().unwrap_or_else(|| json!([])),
        )?)
    }

    pub fn detokenize(&self, tokens: &[i32]) -> Result<String> {
        let (res, _) = self.rpc_internal("detokenize", json!({"tokens": tokens}), None)?;
        Ok(res
            .get("text")
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string())
    }

    pub fn apply_chat_template(
        &self,
        messages: &[IncomingChatMessage],
        add_generation_prompt: bool,
        tools: Option<&[Value]>,
    ) -> Result<String> {
        let (res, _) = self.rpc_internal(
            "apply_chat_template",
            json!({
                "messages": messages,
                "add_generation_prompt": add_generation_prompt,
                "tools": tools,
            }),
            None,
        )?;
        Ok(res
            .get("prompt")
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string())
    }

    pub fn kv_clear(&self) -> Result<()> {
        let _ = self.rpc_internal("kv_clear", json!({}), None)?;
        Ok(())
    }

    pub fn kv_trim(&self, pos_min: usize) -> Result<bool> {
        let (res, _) = self.rpc_internal("kv_trim", json!({"pos_min": pos_min}), None)?;
        Ok(res.get("trimmed").and_then(Value::as_bool).unwrap_or(false))
    }

    pub fn save_state(&self, path: &str) -> Result<usize> {
        let (res, _) = self.rpc_internal("save_state", json!({"path": path}), None)?;
        Ok(res.get("tokens").and_then(Value::as_u64).unwrap_or(0) as usize)
    }

    pub fn load_state(&self, path: &str) -> Result<usize> {
        let (res, _) = self.rpc_internal("load_state", json!({"path": path}), None)?;
        Ok(res.get("tokens").and_then(Value::as_u64).unwrap_or(0) as usize)
    }

    pub fn generate(
        &self,
        prompt: &str,
        params: &WorkerGenParams,
    ) -> Result<(String, Option<GenerateSummary>)> {
        self.generate_with_cancel(prompt, params, None)
    }

    pub fn generate_with_cancel(
        &self,
        prompt: &str,
        params: &WorkerGenParams,
        cancel: Option<&AtomicBool>,
    ) -> Result<(String, Option<GenerateSummary>)> {
        let (res, summary) = self.rpc_internal_with_cancel(
            "generate",
            json!({"prompt": prompt, "params": params}),
            None,
            cancel,
        )?;
        let text = res
            .get("text")
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string();
        Ok((text, summary))
    }

    pub fn chat(
        &self,
        messages: &[IncomingChatMessage],
        params: &WorkerGenParams,
    ) -> Result<(
        String,
        Option<ParsedAssistantOutput>,
        Option<GenerateSummary>,
    )> {
        self.chat_with_cancel(messages, params, None)
    }

    pub fn chat_with_cancel(
        &self,
        messages: &[IncomingChatMessage],
        params: &WorkerGenParams,
        cancel: Option<&AtomicBool>,
    ) -> Result<(
        String,
        Option<ParsedAssistantOutput>,
        Option<GenerateSummary>,
    )> {
        let (res, summary) = self.rpc_internal_with_cancel(
            "chat",
            json!({"messages": messages, "params": params}),
            None,
            cancel,
        )?;
        let text = res
            .get("text")
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string();
        let parsed: Option<ParsedAssistantOutput> = res
            .get("parsed")
            .filter(|v| !v.is_null())
            .and_then(|v| serde_json::from_value(v.clone()).ok());
        Ok((text, parsed, summary))
    }

    pub fn generate_stream(&self, prompt: &str, params: &WorkerGenParams) -> Result<WorkerStream> {
        self.start_stream(
            "generate_stream",
            json!({"prompt": prompt, "params": params}),
        )
    }

    pub fn chat_stream(
        &self,
        messages: &[IncomingChatMessage],
        params: &WorkerGenParams,
    ) -> Result<WorkerStream> {
        self.start_stream(
            "chat_stream",
            json!({"messages": messages, "params": params}),
        )
    }

    fn start_stream(&self, op: &str, params: Value) -> Result<WorkerStream> {
        let (req_id, rx) = {
            let mut st = self.state.lock();
            if !st.loaded || st.sock_writer.is_none() {
                return Err(anyhow!(WorkerError::new(
                    "RuntimeError",
                    "model has been unloaded"
                )));
            }
            let req_id = st.alloc_id();
            let (tx, rx) = mpsc::channel();
            st.active_streams.insert(req_id, tx);
            (req_id, rx)
        };

        if let Err(err) = self.send_cmd(&json!({"id": req_id, "op": op, "params": params})) {
            let mut st = self.state.lock();
            st.active_streams.remove(&req_id);
            return Err(err);
        }

        Ok(WorkerStream {
            state: Arc::clone(&self.state),
            send_lock: Arc::clone(&self.send_lock),
            req_id,
            rx,
            done: false,
            summary: None,
        })
    }

    /// Gracefully shut down, kill if necessary, and reap the isolated worker process.
    pub fn unload(&self) {
        let (child_opt, stdin_opt, reader_opt) = {
            let _send_guard = self.send_lock.lock();
            let mut st = self.state.lock();
            st.loaded = false;
            if let Some(mut sock) = st.sock_writer.take() {
                let _ = sock.set_write_timeout(Some(Duration::from_millis(500)));
                let _ =
                    send_json_line(&mut sock, &json!({"id": 0, "op": "shutdown", "params": {}}));
                let _ = sock.shutdown(std::net::Shutdown::Both);
            }
            st.pending_rpc.clear();
            st.active_streams.clear();
            // Keep `child_stdin` open while waiting for graceful exit so the child's
            // parent-death watchdog does not race `std::process::exit(0)` against
            // native GPU/Vulkan teardown on the engine thread.
            (
                st.child.take(),
                st.child_stdin.take(),
                st.reader_thread.take(),
            )
        };

        if let Some(mut child) = child_opt {
            let deadline = Instant::now() + Duration::from_secs(2);
            loop {
                match child.try_wait() {
                    Ok(Some(_)) => break,
                    Ok(None) if Instant::now() < deadline => {
                        thread::sleep(Duration::from_millis(15));
                    }
                    _ => {
                        let _ = child.kill();
                        let _ = child.wait();
                        break;
                    }
                }
            }
        }
        drop(stdin_opt);

        if let Some(handle) = reader_opt {
            let _ = handle.join();
        }
    }
}

impl Drop for WorkerClient {
    fn drop(&mut self) {
        self.unload();
    }
}

/// Active streaming token iterator backed by an isolated worker subprocess.
pub struct WorkerStream {
    state: Arc<Mutex<WorkerState>>,
    send_lock: Arc<Mutex<()>>,
    req_id: u64,
    rx: mpsc::Receiver<WorkerStreamEvent>,
    done: bool,
    summary: Option<GenerateSummary>,
}

/// Thread-safe handle that cancels an active `WorkerStream` even while another thread
/// holds the stream inside `next_chunk()`.
#[derive(Clone)]
pub struct WorkerCancelHandle {
    state: Arc<Mutex<WorkerState>>,
    send_lock: Arc<Mutex<()>>,
    req_id: u64,
}

impl WorkerCancelHandle {
    /// Sends a non-blocking cancel RPC to the isolated worker for this stream's request ID.
    pub fn cancel(&self) -> bool {
        let _send_guard = self.send_lock.lock();
        let mut st = self.state.lock();
        let cancel_id = st.alloc_id();
        let ok = if let Some(sock) = st.sock_writer.as_mut() {
            send_json_line(
                sock,
                &json!({"id": cancel_id, "op": "cancel", "params": {"target_id": self.req_id}}),
            )
            .is_ok()
        } else {
            return false;
        };
        if !ok {
            st.fail_connection();
        }
        ok
    }
}

/// Single bounded poll result from [`WorkerStream::next_chunk_timeout`].
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum WorkerChunkPoll {
    Chunk(String),
    Done,
    TimedOut,
}

impl WorkerStream {
    #[cfg(test)]
    pub(super) fn from_parts(
        state: Arc<Mutex<WorkerState>>,
        send_lock: Arc<Mutex<()>>,
        req_id: u64,
        rx: mpsc::Receiver<WorkerStreamEvent>,
    ) -> Self {
        Self {
            state,
            send_lock,
            req_id,
            rx,
            done: false,
            summary: None,
        }
    }

    /// Returns a lock-free-of-stream handle that can cancel this stream during a pending read.
    pub fn cancel_handle(&self) -> WorkerCancelHandle {
        WorkerCancelHandle {
            state: Arc::clone(&self.state),
            send_lock: Arc::clone(&self.send_lock),
            req_id: self.req_id,
        }
    }

    pub fn summary(&self) -> Option<GenerateSummary> {
        self.summary.clone()
    }

    pub fn next_chunk(&mut self) -> Result<Option<String>> {
        if self.done {
            return Ok(None);
        }
        self.handle_event(self.rx.recv().ok())
    }

    /// Reads the next chunk while polling `cancel` so a queued stream's closure
    /// never blocks indefinitely behind an earlier long-running request.
    pub fn next_chunk_with_cancel(&mut self, cancel: &AtomicBool) -> Result<Option<String>> {
        if self.done {
            return Ok(None);
        }
        loop {
            match self.next_chunk_timeout(Duration::from_millis(25), cancel)? {
                WorkerChunkPoll::Chunk(text) => return Ok(Some(text)),
                WorkerChunkPoll::Done => return Ok(None),
                WorkerChunkPoll::TimedOut => continue,
            }
        }
    }

    /// Waits at most `timeout` for the next stream chunk while checking `cancel`, allowing
    /// language bindings (e.g. Python `py.check_signals()`) to poll OS signals between waits.
    pub fn next_chunk_timeout(
        &mut self,
        timeout: Duration,
        cancel: &AtomicBool,
    ) -> Result<WorkerChunkPoll> {
        if self.done || cancel.load(Ordering::Acquire) {
            return Ok(WorkerChunkPoll::Done);
        }
        match self.rx.recv_timeout(timeout) {
            Ok(ev) => match self.handle_event(Some(ev))? {
                Some(text) => Ok(WorkerChunkPoll::Chunk(text)),
                None => Ok(WorkerChunkPoll::Done),
            },
            Err(mpsc::RecvTimeoutError::Timeout) => Ok(WorkerChunkPoll::TimedOut),
            Err(mpsc::RecvTimeoutError::Disconnected) => {
                let _ = self.handle_event(None)?;
                Ok(WorkerChunkPoll::Done)
            }
        }
    }

    fn handle_event(&mut self, ev: Option<WorkerStreamEvent>) -> Result<Option<String>> {
        match ev {
            Some(WorkerStreamEvent::Chunk(text)) => Ok(Some(text)),
            Some(WorkerStreamEvent::Done(summary)) => {
                self.done = true;
                self.summary = summary.clone();
                let mut st = self.state.lock();
                st.active_streams.remove(&self.req_id);
                if let Some(sum) = summary {
                    st.last_summary = Some(sum);
                }
                Ok(None)
            }
            Some(WorkerStreamEvent::Error(err)) => {
                self.done = true;
                let mut st = self.state.lock();
                st.active_streams.remove(&self.req_id);
                Err(anyhow!(err))
            }
            None => {
                self.done = true;
                let mut st = self.state.lock();
                st.active_streams.remove(&self.req_id);
                Err(anyhow!(WorkerError::new(
                    "RuntimeError",
                    "isolated worker stream disconnected before completion"
                )))
            }
        }
    }

    pub fn close(&mut self) {
        if self.done {
            return;
        }
        self.done = true;

        let cancel_sent = {
            let _send_guard = self.send_lock.lock();
            let mut st = self.state.lock();
            let cancel_id = st.alloc_id();
            let ok = if let Some(sock) = st.sock_writer.as_mut() {
                send_json_line(
                    sock,
                    &json!({"id": cancel_id, "op": "cancel", "params": {"target_id": self.req_id}}),
                )
                .is_ok()
            } else {
                false
            };
            if !ok && st.sock_writer.is_some() {
                st.fail_connection();
            }
            ok
        };

        if cancel_sent {
            let deadline = Instant::now() + Duration::from_secs(2);
            while Instant::now() < deadline {
                match self.rx.recv_timeout(Duration::from_millis(50)) {
                    Ok(WorkerStreamEvent::Done(summary)) => {
                        self.summary = summary.clone();
                        if let Some(sum) = summary {
                            let mut st = self.state.lock();
                            st.last_summary = Some(sum);
                        }
                        break;
                    }
                    Ok(WorkerStreamEvent::Error(_)) | Err(mpsc::RecvTimeoutError::Disconnected) => {
                        break;
                    }
                    Ok(WorkerStreamEvent::Chunk(_)) | Err(mpsc::RecvTimeoutError::Timeout) => {}
                }
            }
        }

        let mut st = self.state.lock();
        st.active_streams.remove(&self.req_id);
    }
}

impl Drop for WorkerStream {
    fn drop(&mut self) {
        self.close();
    }
}

/// Thread-safe, cancel-aware wrapper around [`WorkerStream`] shared by the Python
/// and Node.js bindings.
///
/// Serializes stream reads against concurrent cancel/close teardown, snapshots the
/// final [`GenerateSummary`] so non-blocking summary getters never contend with an
/// active read, and releases any retained [`WorkerClient`] once the stream ends.
pub struct ManagedWorkerStream {
    inner: Mutex<Option<WorkerStream>>,
    client: Mutex<Option<Arc<WorkerClient>>>,
    last_summary: Mutex<Option<GenerateSummary>>,
    cancel_handle: WorkerCancelHandle,
    closed: AtomicBool,
}

impl ManagedWorkerStream {
    pub fn new(stream: WorkerStream, client: Option<Arc<WorkerClient>>) -> Self {
        let cancel_handle = stream.cancel_handle();
        Self {
            inner: Mutex::new(Some(stream)),
            client: Mutex::new(client),
            last_summary: Mutex::new(None),
            cancel_handle,
            closed: AtomicBool::new(false),
        }
    }

    pub fn is_closed(&self) -> bool {
        self.closed.load(Ordering::SeqCst)
    }

    pub fn mark_closed(&self) {
        self.closed.store(true, Ordering::SeqCst);
    }

    pub fn summary(&self) -> Option<GenerateSummary> {
        self.last_summary.lock().clone()
    }

    /// Marks the stream closed and sends an out-of-band cancel RPC without
    /// acquiring the stream read mutex.
    pub fn mark_closed_and_send_cancel(&self) {
        self.closed.store(true, Ordering::SeqCst);
        let _ = self.cancel_handle.cancel();
    }

    /// Marks the stream closed, sends cancel, drains the underlying stream,
    /// captures any final summary, and releases any retained [`WorkerClient`].
    pub fn close_and_drain(&self) {
        self.mark_closed_and_send_cancel();
        let summary = {
            let mut guard = self.inner.lock();
            if let Some(stream) = guard.as_mut() {
                stream.close();
                stream.summary()
            } else {
                None
            }
        };
        if let Some(s) = summary {
            *self.last_summary.lock() = Some(s);
        }
        let released = self.client.lock().take();
        drop(released);
    }

    /// Reads the next chunk until data arrives, EOF, error, or concurrent cancel.
    pub fn next_chunk_blocking(&self) -> Result<Option<String>> {
        let (res, finished) = {
            let mut guard = self.inner.lock();
            let Some(stream) = guard.as_mut() else {
                return Ok(None);
            };
            if self.closed.load(Ordering::SeqCst) {
                stream.close();
                if let Some(s) = stream.summary() {
                    *self.last_summary.lock() = Some(s);
                }
                (Ok(None), true)
            } else {
                let res = stream.next_chunk_with_cancel(&self.closed);
                let is_closed = self.closed.load(Ordering::SeqCst);
                if is_closed {
                    stream.close();
                }
                if let Some(s) = stream.summary() {
                    *self.last_summary.lock() = Some(s);
                }
                if is_closed {
                    (Ok(None), true)
                } else {
                    let done = matches!(&res, Ok(None) | Err(_));
                    (res, done)
                }
            }
        };
        if finished {
            let released = self.client.lock().take();
            drop(released);
        }
        res
    }

    /// Polls for the next chunk up to `timeout` so bindings (e.g. Python
    /// `py.check_signals()`) can interleave host signal checks between waits.
    pub fn poll_next_chunk(&self, timeout: Duration) -> Result<WorkerChunkPoll> {
        let (res, finished) = {
            let mut guard = self.inner.lock();
            let Some(stream) = guard.as_mut() else {
                return Ok(WorkerChunkPoll::Done);
            };
            if self.closed.load(Ordering::SeqCst) {
                stream.close();
                if let Some(s) = stream.summary() {
                    *self.last_summary.lock() = Some(s);
                }
                (Ok(WorkerChunkPoll::Done), true)
            } else {
                let step = stream.next_chunk_timeout(timeout, &self.closed);
                let is_closed = self.closed.load(Ordering::SeqCst);
                if is_closed {
                    stream.close();
                }
                if let Some(s) = stream.summary() {
                    *self.last_summary.lock() = Some(s);
                }
                if is_closed {
                    (Ok(WorkerChunkPoll::Done), true)
                } else {
                    let done = matches!(&step, Ok(WorkerChunkPoll::Done) | Err(_));
                    (step, done)
                }
            }
        };
        if finished {
            let released = self.client.lock().take();
            drop(released);
        }
        res
    }
}

pub(super) fn reader_loop(mut reader: BufReader<TcpStream>, state: Arc<Mutex<WorkerState>>) {
    let mut line = String::new();
    loop {
        line.clear();
        match reader.read_line(&mut line) {
            Ok(0) | Err(_) => break,
            Ok(_) => {}
        }
        let Ok(msg) = serde_json::from_str::<Value>(&line) else {
            continue;
        };
        let Some(req_id) = msg.get("id").and_then(Value::as_u64) else {
            continue;
        };

        let st = state.lock();
        if let Some(tx) = st.pending_rpc.get(&req_id).cloned() {
            drop(st);
            let _ = tx.send(msg);
            continue;
        }
        if let Some(tx) = st.active_streams.get(&req_id).cloned() {
            drop(st);
            let ev = match msg.get("event").and_then(Value::as_str) {
                Some("chunk") => WorkerStreamEvent::Chunk(
                    msg.get("text")
                        .and_then(Value::as_str)
                        .unwrap_or("")
                        .to_string(),
                ),
                Some("done") => {
                    let sum = msg
                        .get("summary")
                        .filter(|v| !v.is_null())
                        .and_then(|v| serde_json::from_value(v.clone()).ok());
                    WorkerStreamEvent::Done(sum)
                }
                Some("error") => WorkerStreamEvent::Error(WorkerError::new(
                    msg.get("err_type")
                        .and_then(Value::as_str)
                        .unwrap_or("RuntimeError"),
                    msg.get("message")
                        .and_then(Value::as_str)
                        .unwrap_or("worker stream failed"),
                )),
                _ => continue,
            };
            let _ = tx.send(ev);
        }
    }

    // Wake any blocked callers if the worker disconnected unexpectedly.
    let mut st = state.lock();
    st.loaded = false;
    for (_, tx) in st.pending_rpc.drain() {
        let _ = tx.send(json!({
            "ok": false,
            "err_type": "RuntimeError",
            "message": "isolated worker process terminated unexpectedly",
        }));
    }
    for (_, tx) in st.active_streams.drain() {
        let _ = tx.send(WorkerStreamEvent::Error(WorkerError::new(
            "RuntimeError",
            "isolated worker process terminated unexpectedly",
        )));
    }
}

#[cfg(test)]
mod tests {
    use std::io::Read as _;

    use super::*;

    #[test]
    fn ct_eq_matches_only_identical_slices() {
        assert!(ct_eq(b"secret-token", b"secret-token"));
        assert!(!ct_eq(b"secret-token", b"secret-tokeN"));
        assert!(!ct_eq(b"secret-token", b"secret"));
        assert!(ct_eq(b"", b""));
    }

    #[test]
    fn handshake_rejects_oversized_and_wrong_token_peers_then_accepts_valid_worker() {
        let listener = TcpListener::bind(("127.0.0.1", 0)).expect("bind loopback");
        let port = listener.local_addr().expect("local_addr").port();
        listener.set_nonblocking(true).expect("set_nonblocking");
        let expected_token = "a".repeat(64);

        let token_for_thread = expected_token.clone();
        let peer_thread = thread::spawn(move || {
            // 1. Rogue peer sends an oversized line (> MAX_HANDSHAKE_LINE_BYTES) without newline.
            if let Ok(mut s) = TcpStream::connect(("127.0.0.1", port)) {
                let _ = s.write_all(&vec![b'x'; MAX_HANDSHAKE_LINE_BYTES * 4]);
                let _ = s.flush();
            }
            // 2. Rogue peer sends invalid JSON.
            if let Ok(mut s) = TcpStream::connect(("127.0.0.1", port)) {
                let _ = s.write_all(b"not-json\n");
                let _ = s.flush();
            }
            // 3. Rogue peer sends wrong token.
            if let Ok(mut s) = TcpStream::connect(("127.0.0.1", port)) {
                let _ = s.write_all(b"{\"token\":\"wrong\"}\n");
                let _ = s.flush();
            }
            // 4. Legitimate worker connects and authenticates.
            let mut valid = TcpStream::connect(("127.0.0.1", port)).expect("connect valid worker");
            let hello = format!("{{\"token\":\"{token_for_thread}\"}}\n");
            valid.write_all(hello.as_bytes()).expect("write hello");
            valid.flush().expect("flush hello");
            valid
        });

        let deadline = Instant::now() + Duration::from_secs(5);
        let (mut accepted, _reader) = accept_authenticated_worker(
            &listener,
            port,
            &expected_token,
            deadline,
            HANDSHAKE_PER_CONN_TIMEOUT,
            || Ok(()),
        )
        .expect("valid worker must succeed after rogue peers are rejected");

        let mut peer = peer_thread.join().expect("peer thread");
        accepted.write_all(b"ok\n").expect("write to valid worker");
        accepted.flush().expect("flush to valid worker");
        let mut reply = [0u8; 3];
        peer.read_exact(&mut reply).expect("peer reads parent ping");
        assert_eq!(&reply, b"ok\n");
    }

    #[test]
    fn handshake_drops_slowloris_peer_on_absolute_deadline_and_accepts_valid_worker() {
        let listener = TcpListener::bind(("127.0.0.1", 0)).expect("bind loopback");
        let port = listener.local_addr().expect("local_addr").port();
        listener.set_nonblocking(true).expect("set_nonblocking");
        let expected_token = "b".repeat(64);
        let per_conn_timeout = Duration::from_millis(150);

        let token_for_thread = expected_token.clone();
        let peer_thread = thread::spawn(move || {
            // Trickle 1 byte every 40ms (faster than per_conn_timeout per read, but exceeds the
            // total per_conn_timeout budget across reads).
            if let Ok(mut slow) = TcpStream::connect(("127.0.0.1", port)) {
                for _ in 0..10 {
                    if slow.write_all(b"{").is_err() || slow.flush().is_err() {
                        break;
                    }
                    thread::sleep(Duration::from_millis(40));
                }
            }
            let mut valid = TcpStream::connect(("127.0.0.1", port)).expect("connect valid worker");
            let hello = format!("{{\"token\":\"{token_for_thread}\"}}\n");
            valid.write_all(hello.as_bytes()).expect("write hello");
            valid.flush().expect("flush hello");
            valid
        });

        let start = Instant::now();
        let deadline = start + Duration::from_secs(5);
        let (_accepted, _reader) = accept_authenticated_worker(
            &listener,
            port,
            &expected_token,
            deadline,
            per_conn_timeout,
            || Ok(()),
        )
        .expect("valid worker must succeed after slowloris peer hits absolute deadline");
        assert!(
            start.elapsed() < Duration::from_secs(2),
            "slowloris peer must be bounded by absolute per-connection deadline"
        );
        let _peer = peer_thread.join().expect("peer thread");
    }

    #[test]
    fn handshake_aborts_immediately_when_child_exits_early() {
        let listener = TcpListener::bind(("127.0.0.1", 0)).expect("bind loopback");
        let port = listener.local_addr().expect("local_addr").port();
        listener.set_nonblocking(true).expect("set_nonblocking");

        let deadline = Instant::now() + Duration::from_secs(5);
        let err = accept_authenticated_worker(
            &listener,
            port,
            "expected",
            deadline,
            HANDSHAKE_PER_CONN_TIMEOUT,
            || bail!("child exited early"),
        )
        .expect_err("must surface early child exit");
        assert!(err.to_string().contains("child exited early"));
    }

    #[test]
    fn managed_worker_stream_polled_and_blocking_paths_capture_summary_and_cancel() {
        use super::super::WorkerErrorKind;

        assert_eq!(
            WorkerError::new("FileNotFoundError", "missing").error_kind(),
            WorkerErrorKind::FileNotFound
        );
        assert_eq!(
            WorkerError::new("ValueError", "bad").error_kind(),
            WorkerErrorKind::ValueError
        );
        assert_eq!(
            WorkerError::new("TypeError", "wrong").error_kind(),
            WorkerErrorKind::TypeError
        );
        assert_eq!(
            WorkerError::new("RuntimeError", "boom").error_kind(),
            WorkerErrorKind::Other
        );

        let make_stream = || {
            let state = Arc::new(Mutex::new(WorkerState {
                child: None,
                child_stdin: None,
                sock_writer: None,
                reader_thread: None,
                loaded: true,
                model_path: None,
                last_summary: None,
                next_id: 1,
                pending_rpc: HashMap::new(),
                active_streams: HashMap::new(),
            }));
            let send_lock = Arc::new(Mutex::new(()));
            let (tx, rx) = mpsc::channel();
            let ws = WorkerStream::from_parts(state, send_lock, 7, rx);
            (tx, ManagedWorkerStream::new(ws, None))
        };

        // 1. Blocking path yields chunks and snapshots final summary.
        let (tx, managed) = make_stream();
        tx.send(WorkerStreamEvent::Chunk("hello ".to_string()))
            .unwrap();
        tx.send(WorkerStreamEvent::Done(Some(GenerateSummary {
            prompt_tokens: 4,
            completion_tokens: 1,
            finish_reason: "stop".to_string(),
            speculation: Default::default(),
        })))
        .unwrap();
        assert_eq!(
            managed.next_chunk_blocking().unwrap(),
            Some("hello ".to_string())
        );
        assert_eq!(managed.next_chunk_blocking().unwrap(), None);
        assert_eq!(managed.summary().map(|s| s.completion_tokens), Some(1));

        // 2. Polled path handles timeout, chunk, and explicit close_and_drain().
        let (tx2, managed2) = make_stream();
        assert_eq!(
            managed2.poll_next_chunk(Duration::from_millis(5)).unwrap(),
            WorkerChunkPoll::TimedOut
        );
        tx2.send(WorkerStreamEvent::Chunk("tok".to_string()))
            .unwrap();
        assert_eq!(
            managed2.poll_next_chunk(Duration::from_millis(50)).unwrap(),
            WorkerChunkPoll::Chunk("tok".to_string())
        );
        managed2.close_and_drain();
        assert!(managed2.is_closed());
        assert_eq!(
            managed2.poll_next_chunk(Duration::from_millis(5)).unwrap(),
            WorkerChunkPoll::Done
        );
    }
}
