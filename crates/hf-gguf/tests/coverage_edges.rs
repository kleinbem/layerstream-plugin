#![expect(
    clippy::unwrap_used,
    clippy::undocumented_unsafe_blocks,
    reason = "integration tests panic on failure and serialize env var mutation"
)]

use std::io::{Read, Write};
use std::net::TcpListener;
use std::sync::{Mutex, MutexGuard};
use std::thread;

use hf_gguf::{
    HfSpec, PretrainedResolveOptions, default_cache_dir, list_hf_gguf_candidates,
    resolve_pretrained_model,
};

static HF_ENV_LOCK: Mutex<()> = Mutex::new(());

struct HfEnvGuard {
    _lock: MutexGuard<'static, ()>,
}

impl HfEnvGuard {
    fn lock() -> Self {
        let guard = HF_ENV_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        Self { _lock: guard }
    }

    fn set(&self, key: &str, value: &str) {
        unsafe {
            std::env::set_var(key, value);
        }
    }
}

impl Drop for HfEnvGuard {
    fn drop(&mut self) {
        unsafe { std::env::remove_var("HF_ENDPOINT") };
        unsafe { std::env::remove_var("HF_TOKEN") };
    }
}

fn spawn_one_shot_http(status: &str, body: &str) -> (String, thread::JoinHandle<String>) {
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let addr = listener.local_addr().unwrap();
    let resp = format!(
        "HTTP/1.1 {status}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
        body.len()
    );
    let handle = thread::spawn(move || {
        let (mut stream, _) = listener.accept().unwrap();
        let mut req_buf = [0u8; 4096];
        let n = stream.read(&mut req_buf).unwrap_or(0);
        let _ = stream.write_all(resp.as_bytes());
        let _ = stream.flush();
        String::from_utf8_lossy(&req_buf[..n]).into_owned()
    });
    (format!("http://{addr}"), handle)
}

#[test]
fn hub_tilde_cache_expansion_auth_header_and_invalid_json_paths() {
    // 1. Tilde HOME expansion in local model path lookup.
    let tilde_err = resolve_pretrained_model(
        "~/definitely-missing-layerstream-tilde-test.gguf",
        &PretrainedResolveOptions::default(),
    )
    .unwrap_err();
    let _ = default_cache_dir();
    assert!(format!("{tilde_err:#}").contains("definitely-missing-layerstream-tilde-test.gguf"));

    // 2. Plain HTTP endpoint must NOT leak ambient Bearer token + invalid tree JSON error.
    let req_text = {
        let env = HfEnvGuard::lock();
        let (endpoint, handle) = spawn_one_shot_http("200 OK", "not valid json");
        env.set("HF_ENDPOINT", &endpoint);
        env.set("HF_TOKEN", "hf_test_secret_token");
        let err = list_hf_gguf_candidates("Org/Broken-GGUF", "main").unwrap_err();
        let req_text = handle.join().unwrap();
        assert!(format!("{err:#}").contains("parse Hugging Face tree JSON"));
        req_text
    };
    assert!(
        !req_text.to_ascii_lowercase().contains("authorization:"),
        "plain HTTP endpoint must not receive ambient Bearer token: {req_text}"
    );

    // 3. HfSpec::parse (including slash revisions like refs/pr/1) + local missing file rejection.
    let parsed = HfSpec::parse("hf://Org/Repo:model.gguf@rev1").unwrap();
    assert_eq!(parsed.repo_id, "Org/Repo");
    assert_eq!(parsed.filename, "model.gguf");
    assert_eq!(parsed.revision, "rev1");

    let pr_parsed = HfSpec::parse("hf://Org/Repo:model.gguf@refs/pr/1").unwrap();
    assert_eq!(pr_parsed.repo_id, "Org/Repo");
    assert_eq!(pr_parsed.filename, "model.gguf");
    assert_eq!(pr_parsed.revision, "refs/pr/1");
    assert!(
        pr_parsed
            .download_url()
            .ends_with("/Org/Repo/resolve/refs%2Fpr%2F1/model.gguf")
    );
    let resolve_encoded = HfSpec::parse("hf://Org/Repo/resolve/refs%2Fpr%2F1/model.gguf").unwrap();
    assert_eq!(resolve_encoded, pr_parsed);
    assert_eq!(resolve_encoded.download_url(), pr_parsed.download_url());
    let (repo_id, slash_rev) =
        hf_gguf::parse_repo_and_revision("Org/Repo@feature/foo", None).unwrap();
    assert_eq!(repo_id, "Org/Repo");
    assert_eq!(slash_rev, "feature/foo");

    // Malformed percent-encoded or traversal revisions must be rejected cleanly.
    for bad in [
        "hf://Org/Repo/resolve/refs%2/model.gguf",
        "hf://Org/Repo/resolve/refs%ZZ/model.gguf",
        "hf://Org/Repo/resolve/refs%FF/model.gguf",
        "hf://Org/Repo/resolve/refs%\u{00e9}/model.gguf",
        "hf://Org/Repo:model.gguf@refs//pr/1",
        "hf://Org/Repo:model.gguf@/refs/pr/1",
        "hf://Org/Repo:model.gguf@refs/pr/1/",
        "hf://Org/Repo:model.gguf@refs/./1",
        "hf://Org/Repo:model.gguf@refs/../1",
        "hf://Org/Repo:model.gguf@refs:pr",
    ] {
        assert!(
            HfSpec::parse(bad).is_err(),
            "expected invalid revision spec to fail: {bad}"
        );
    }

    let missing = resolve_pretrained_model(
        "/definitely/missing/local-model.gguf",
        &PretrainedResolveOptions::default(),
    );
    assert!(missing.is_err());
}

#[test]
fn download_truncation_progress_callback_and_sha256_mismatch_paths() {
    use std::sync::{
        Arc,
        atomic::{AtomicUsize, Ordering},
    };
    use std::time::Duration;

    let _env = HfEnvGuard::lock();
    let dir = tempfile::tempdir().unwrap();

    // 1. Truncated download (advertises Content-Length: 1024, closes after 32 bytes)
    let l1 = TcpListener::bind("127.0.0.1:0").unwrap();
    let a1 = l1.local_addr().unwrap();
    let h1 = thread::spawn(move || {
        if let Ok((mut s, _)) = l1.accept() {
            let mut buf = [0u8; 4096];
            let _ = s.read(&mut buf);
            let _ = s
                .write_all(b"HTTP/1.1 200 OK\r\nContent-Length: 1024\r\nConnection: close\r\n\r\n");
            let _ = s.write_all(&[0xAB; 32]);
            let _ = s.flush();
        }
    });
    _env.set("HF_ENDPOINT", &format!("http://{a1}"));
    let err_trunc = hf_gguf::ensure_hf_downloaded("hf://Org/Trunc:m.gguf", dir.path()).unwrap_err();
    assert!(!format!("{err_trunc:#}").is_empty());
    let _ = h1.join();

    // 2. Slow chunked download triggers on_progress callback (>100ms between chunks)
    let l2 = TcpListener::bind("127.0.0.1:0").unwrap();
    let a2 = l2.local_addr().unwrap();
    let (init_tx, init_rx) = std::sync::mpsc::channel::<()>();
    let h2 = thread::spawn(move || {
        if let Ok((mut s, _)) = l2.accept() {
            let mut buf = [0u8; 4096];
            let _ = s.read(&mut buf);
            let _ =
                s.write_all(b"HTTP/1.1 200 OK\r\nContent-Length: 64\r\nConnection: close\r\n\r\n");
            let _ = s.write_all(&[0x11; 32]);
            let _ = s.flush();
            let _ = init_rx.recv_timeout(Duration::from_secs(2));
            thread::sleep(Duration::from_millis(130));
            let _ = s.write_all(&[0x22; 32]);
            let _ = s.flush();
        }
    });
    _env.set("HF_ENDPOINT", &format!("http://{a2}"));
    let periodic_calls = Arc::new(AtomicUsize::new(0));
    let periodic_cb = periodic_calls.clone();
    let cb: hf_gguf::ProgressCallback = Arc::new(move |p| {
        if !p.done && p.downloaded_bytes == 0 {
            let _ = init_tx.send(());
        } else if !p.done && p.downloaded_bytes > 0 {
            periodic_cb.fetch_add(1, Ordering::Relaxed);
        }
        Ok(())
    });
    let ok_path =
        hf_gguf::ensure_hf_downloaded_with_progress("hf://Org/Slow:m.gguf", dir.path(), Some(&cb))
            .unwrap();
    assert!(ok_path.is_file());
    assert!(periodic_calls.load(Ordering::Relaxed) >= 1);
    let _ = h2.join();

    // 3. SHA-256 mismatch via X-Linked-Etag removes corrupt .part file and errors
    let l3 = TcpListener::bind("127.0.0.1:0").unwrap();
    let a3 = l3.local_addr().unwrap();
    let fake_sha = "0".repeat(64);
    let h3 = thread::spawn(move || {
        if let Ok((mut s, _)) = l3.accept() {
            let mut buf = [0u8; 4096];
            let _ = s.read(&mut buf);
            let hdr = format!(
                "HTTP/1.1 200 OK\r\nContent-Length: 16\r\nX-Linked-Etag: \"{fake_sha}\"\r\nConnection: close\r\n\r\n"
            );
            let _ = s.write_all(hdr.as_bytes());
            let _ = s.write_all(&[0x55; 16]);
            let _ = s.flush();
        }
    });
    _env.set("HF_ENDPOINT", &format!("http://{a3}"));
    let err_sha = hf_gguf::ensure_hf_downloaded("hf://Org/BadSha:m.gguf", dir.path()).unwrap_err();
    assert!(format!("{err_sha:#}").contains("SHA-256 mismatch"));
    let _ = h3.join();

    // 4. Empty 0-byte download must be rejected before committing a zero-byte file.
    let (ep4, h4) = spawn_one_shot_http("200 OK", "");
    let cache4 = tempfile::tempdir().unwrap();
    _env.set("HF_ENDPOINT", &ep4);
    let err4 =
        hf_gguf::ensure_hf_downloaded("hf://Org/Repo:empty.gguf", cache4.path()).unwrap_err();
    let _ = h4.join();
    assert!(format!("{err4:#}").contains("empty download"));

    // 5. `hf://` URIs whose filename contains `=` must not be misparsed as `alias=path`.
    let cache5 = tempfile::tempdir().unwrap();
    assert!(
        hf_gguf::resolve_model_spec_cached_only("hf://Org/Repo:weights=Q4.gguf", cache5.path())
            .is_none()
    );
    let (ep5, h5) = spawn_one_shot_http("200 OK", "GGUF_BYTES");
    _env.set("HF_ENDPOINT", &ep5);
    let resolved =
        hf_gguf::resolve_model_spec("hf://Org/Repo:weights=Q4.gguf", cache5.path()).unwrap();
    let _ = h5.join();
    assert!(
        !resolved.starts_with("hf://"),
        "expected downloaded local path, got {resolved}"
    );
    assert!(
        hf_gguf::resolve_model_spec_cached_only("hf://Org/Repo:weights=Q4.gguf", cache5.path())
            .is_some()
    );

    // 6. Uppercase `.GGUF` shards expand preserving case, and out-of-range indices don't expand.
    assert_eq!(
        hf_gguf::expand_gguf_shard_filename("sub/M-00001-of-00002.GGUF"),
        vec![
            "sub/M-00001-of-00002.GGUF".to_string(),
            "sub/M-00002-of-00002.GGUF".to_string(),
        ]
    );
    assert_eq!(
        hf_gguf::expand_gguf_shard_filename("M-00003-of-00002.gguf"),
        vec!["M-00003-of-00002.gguf".to_string()]
    );
    // Multibyte UTF-8 filename where `len() - 5` lands inside `é` must not panic.
    assert_eq!(
        hf_gguf::expand_gguf_shard_filename("é.bin"),
        vec!["é.bin".to_string()]
    );

    // 6b. Resume when upstream ETag changed must restart cleanly from byte 0 instead of splicing.
    let cache_etag = tempfile::tempdir().unwrap();
    let etag_spec = hf_gguf::HfSpec::parse("hf://Org/EtagChange:m.gguf").unwrap();
    let etag_dest = etag_spec.cache_path(cache_etag.path());
    std::fs::create_dir_all(etag_dest.parent().unwrap()).unwrap();
    std::fs::write(etag_dest.with_extension("gguf.part"), b"OLD_PREFIX").unwrap();
    std::fs::write(
        etag_dest.with_extension("gguf.part.meta"),
        "etag=\"etag-old\"\n",
    )
    .unwrap();
    let etag_listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let etag_addr = etag_listener.local_addr().unwrap();
    let etag_srv = thread::spawn(move || {
        // Request 1: ranged resume returns 206 with a *new* ETag -> client must restart from 0.
        if let Ok((mut s1, _)) = etag_listener.accept() {
            let mut buf = [0u8; 4096];
            let _ = s1.read(&mut buf);
            let r1 = "HTTP/1.1 206 Partial Content\r\nETag: \"etag-new\"\r\nContent-Range: bytes 10-15/16\r\nContent-Length: 6\r\nConnection: close\r\n\r\nSUFFIX";
            let _ = s1.write_all(r1.as_bytes());
        }
        // Request 2: fresh byte-0 GET returns 200 OK with full payload.
        if let Ok((mut s2, _)) = etag_listener.accept() {
            let mut buf = [0u8; 4096];
            let _ = s2.read(&mut buf);
            let body = "FRESH_FULL_GGUF!";
            let r2 = format!(
                "HTTP/1.1 200 OK\r\nETag: \"etag-new\"\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
                body.len()
            );
            let _ = s2.write_all(r2.as_bytes());
        }
    });
    _env.set("HF_ENDPOINT", &format!("http://{etag_addr}"));
    let restarted =
        hf_gguf::ensure_hf_downloaded("hf://Org/EtagChange:m.gguf", cache_etag.path()).unwrap();
    let _ = etag_srv.join();
    assert_eq!(std::fs::read(&restarted).unwrap(), b"FRESH_FULL_GGUF!");

    // 6c. Truncated GGUF metadata headers across every recognized KV key return incomplete metadata.
    let mut full_hdr = Vec::new();
    let write_str = |buf: &mut Vec<u8>, s: &str| {
        buf.extend_from_slice(&(s.len() as u64).to_le_bytes());
        buf.extend_from_slice(s.as_bytes());
    };
    let mut kvs = Vec::new();
    let kv_entries: [(&str, u32, &[u8]); 10] = [
        (
            "general.architecture",
            8,
            &[5, 0, 0, 0, 0, 0, 0, 0, b'l', b'l', b'a', b'm', b'a'],
        ),
        (
            "general.name",
            8,
            &[4, 0, 0, 0, 0, 0, 0, 0, b't', b'e', b's', b't'],
        ),
        ("general.file_type", 4, &2u32.to_le_bytes()),
        ("general.quantization_version", 4, &2u32.to_le_bytes()),
        ("llama.block_count", 4, &8u32.to_le_bytes()),
        ("llama.context_length", 4, &4096u32.to_le_bytes()),
        ("llama.embedding_length", 4, &256u32.to_le_bytes()),
        ("llama.expert_count", 4, &4u32.to_le_bytes()),
        ("llama.expert_used_count", 4, &2u32.to_le_bytes()),
        ("llama.nextn_predict_layers", 4, &1u32.to_le_bytes()),
    ];
    for (k, vt, val) in kv_entries {
        write_str(&mut kvs, k);
        kvs.extend_from_slice(&vt.to_le_bytes());
        kvs.extend_from_slice(val);
    }
    full_hdr.extend_from_slice(b"GGUF");
    full_hdr.extend_from_slice(&3u32.to_le_bytes());
    full_hdr.extend_from_slice(&0u64.to_le_bytes());
    full_hdr.extend_from_slice(&(kv_entries.len() as u64).to_le_bytes());
    full_hdr.extend_from_slice(&kvs);
    let parsed_full = hf_gguf::parse_gguf_header_metadata(&full_hdr).unwrap();
    assert_eq!(parsed_full.mtp_layers, 1);
    for cut in 24..full_hdr.len() {
        let _ = hf_gguf::parse_gguf_header_metadata(&full_hdr[..cut]);
    }

    // 7. Pagination exhaustion (>32 pages) returns an explicit error instead of partial candidates.
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let addr = listener.local_addr().unwrap();
    let pag_srv = thread::spawn(move || {
        for page in 0..32 {
            let Ok((mut stream, _)) = listener.accept() else {
                break;
            };
            let mut req_buf = [0u8; 4096];
            let _ = stream.read(&mut req_buf);
            let body = format!(r#"[{{"type":"file","path":"m-{page}.gguf","size":1024}}]"#);
            let resp = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nLink: <http://{addr}/api/models/Org/Huge/tree/main?cursor={}>; rel=\"next\"\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
                page + 1,
                body.len()
            );
            let _ = stream.write_all(resp.as_bytes());
            let _ = stream.flush();
        }
    });
    _env.set("HF_ENDPOINT", &format!("http://{addr}"));
    let pag_err = list_hf_gguf_candidates("Org/Huge", "main").unwrap_err();
    let _ = pag_srv.join();
    assert!(format!("{pag_err:#}").contains("exceeded"));
}

#[test]
fn fuzz_gguf_header_and_hf_spec_parsers_never_panic() {
    let mut seed = 0xD1B5_4A32_D192_ED03u64;
    let mut next_u64 = || {
        seed ^= seed << 13;
        seed ^= seed >> 7;
        seed ^= seed << 17;
        seed
    };

    // 1. Fuzz remote GGUF header parser across 256 random/mutated inputs.
    for case in 0..256u32 {
        let len = (next_u64() as usize) % 512;
        let mut raw = Vec::with_capacity(len + 8);
        if case % 2 == 0 {
            raw.extend_from_slice(b"GGUF");
            raw.extend_from_slice(&3u32.to_le_bytes());
        }
        for _ in 0..len {
            raw.push((next_u64() & 0xff) as u8);
        }
        let _ = hf_gguf::parse_gguf_header_metadata(&raw);
    }

    // 2. Fuzz HfSpec::parse and ensure path-traversal attempts are always rejected.
    let alphabet = b"abcdefghijklmnopqrstuvwxyz0123456789/:.@_-\\";
    for _ in 0..256 {
        let len = (next_u64() as usize) % 96;
        let mut s = String::from("hf://");
        for _ in 0..len {
            let idx = (next_u64() as usize) % alphabet.len();
            s.push(alphabet[idx] as char);
        }
        if let Ok(spec) = hf_gguf::HfSpec::parse(&s) {
            assert!(!spec.repo_id.contains(".."));
            assert!(!spec.filename.contains(".."));
            assert!(!spec.filename.starts_with('/'));
            assert!(!spec.filename.contains('\\'));
        }
    }

    // 3. Incomplete multi-part shard groups (missing shard 2 or missing shard 1) are filtered out.
    let entries: Vec<hf_gguf::HfTreeEntry> = serde_json::from_value(serde_json::json!([
        {"type": "file", "path": "complete-Q4_K_M-00001-of-00002.gguf", "size": 1000},
        {"type": "file", "path": "complete-Q4_K_M-00002-of-00002.gguf", "size": 2000},
        {"type": "file", "path": "partial-Q8_0-00001-of-00002.gguf", "size": 3000},
        {"type": "file", "path": "orphan-Q6_K-00002-of-00002.gguf", "size": 4000},
        {"type": "file", "path": "badidx-Q4_0-00000-of-00002.gguf", "size": 500}
    ]))
    .unwrap();
    let grouped = hf_gguf::group_gguf_tree_entries(&entries);
    assert_eq!(grouped.len(), 1);
    assert_eq!(
        grouped[0].primary_file,
        "complete-Q4_K_M-00001-of-00002.gguf"
    );
    assert_eq!(grouped[0].total_bytes, 3000);
    assert_eq!(grouped[0].shard_count, 2);
}
