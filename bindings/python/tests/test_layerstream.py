import hashlib
import json
import subprocess
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

import pytest

from layerstream import AutoModel, TokenStream, __version__, probe_gpu_memory


def test_version_and_probe() -> None:
    assert isinstance(__version__, str) and len(__version__) > 0
    mem = probe_gpu_memory(use_gpu=False)
    assert mem is None or (isinstance(mem, tuple) and len(mem) == 2)


def test_load_generate_stream_chat_stats_and_unload(synthetic_gguf: Path) -> None:
    with AutoModel.from_pretrained(
        str(synthetic_gguf),
        use_gpu=False,
        ctx_size=128,
        batch_size=64,
        vram_budget_mb=0,
        kv_cache_type="q8_0",
        prefer_direct_io=False,
    ) as model:
        assert model.is_loaded
        assert model.model_path == str(synthetic_gguf)

        st = model.stats()
        assert st["loaded"] is True
        assert st["n_layers"] == 6
        assert st["moe_layers"] == 2
        assert st["moe_active_streaming"] is True
        assert st["resident_layers"] == 0
        assert st["streamed_layers"] == 6
        assert st["using_gpu"] is False
        assert "io" in st and isinstance(st["io"]["bytes_read"], int)

        # Deterministic greedy generation (non-streaming)
        out1 = model.generate("a b c d e f", max_tokens=10, temperature=0.0)
        assert isinstance(out1, str) and len(out1) > 0
        summary = model.last_summary
        assert summary is not None
        assert summary["completion_tokens"] == 10
        assert summary["finish_reason"] in ("length", "stop")

        # Streaming must match greedy output identically
        stream = model.generate("a b c d e f", max_tokens=10, temperature=0.0, stream=True)
        assert isinstance(stream, TokenStream)
        chunks = list(stream)
        assert "".join(chunks) == out1

        # Early stream break cancels cleanly and releases the model lock
        early_stream = model.generate("a b c d e f", max_tokens=20, temperature=0.0, stream=True)
        with early_stream as s:
            first = next(s)
            assert isinstance(first, str)

        # Chat template + multi-turn generation works right after stream cancellation
        reply = model.chat(
            [{"role": "user", "content": "a b c"}],
            max_tokens=8,
            temperature=0.0,
        )
        assert isinstance(reply, str) and len(reply) > 0

        # Stats record actual layer streaming I/O
        st_after = model.stats()
        assert st_after["loaded"] is True
        assert st_after["total_layer_loads"] > 0
        assert st_after["io"]["bytes_read"] > 0

    # Context manager exited -> model deterministically unloaded
    assert not model.is_loaded
    assert model.stats() == {"loaded": False}
    with pytest.raises(RuntimeError, match="unloaded"):
        model.generate("a b c", max_tokens=4)


def test_gil_released_during_generation(synthetic_gguf: Path) -> None:
    """Verify a background Python thread makes sustained progress strictly inside native generation."""
    with AutoModel.from_pretrained(
        str(synthetic_gguf),
        use_gpu=False,
        ctx_size=256,
        batch_size=64,
        vram_budget_mb=0,
        prefer_direct_io=False,
    ) as model:
        done = threading.Event()
        tick_times: list[float] = []

        def ticker() -> None:
            while not done.is_set():
                tick_times.append(time.perf_counter())
                time.sleep(0.001)

        worker = threading.Thread(target=ticker)
        worker.start()
        try:
            # Measure ticks landing strictly in the interior 60% of each native call so
            # Python boundary ticks around call entry/exit can never satisfy the check.
            interior_ticks = 0
            for _ in range(3):
                t0 = time.perf_counter()
                out = model.generate(
                    "a b c d e f a b c d",
                    max_tokens=96,
                    temperature=0.0,
                    ngram_speculation=False,
                )
                t1 = time.perf_counter()
                assert len(out) > 0
                dt = t1 - t0
                lo = t0 + 0.2 * dt
                hi = t1 - 0.2 * dt
                interior_ticks += sum(1 for ts in tick_times if lo < ts < hi)
        finally:
            done.set()
            worker.join(timeout=5.0)

        assert interior_ticks >= 3, (
            f"background Python thread made only {interior_ticks} interior ticks (GIL was held)"
        )


def test_from_pretrained_hf_uri_and_base_repo_resolution(
    synthetic_gguf: Path,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    payload = synthetic_gguf.read_bytes()
    sha = hashlib.sha256(payload).hexdigest()
    tree_gguf = json.dumps(
        [
            {
                "type": "file",
                "path": "Synthetic-Q4_K_M.gguf",
                "size": len(payload),
                "lfs": {"size": len(payload)},
            }
        ]
    ).encode("utf-8")
    tree_base = json.dumps([{"type": "file", "path": "model.safetensors", "size": 128}]).encode(
        "utf-8"
    )

    body_downloads = 0

    class MockHfHandler(BaseHTTPRequestHandler):
        def log_message(self, format: str, *args: object) -> None:
            pass

        def do_GET(self) -> None:
            nonlocal body_downloads
            if self.path == "/api/models/MockOrg/TinyBase/tree/main?recursive=true":
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(tree_base)))
                self.end_headers()
                self.wfile.write(tree_base)
            elif self.path == "/api/models/MockOrg/TinyBase-GGUF/tree/main?recursive=true":
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(tree_gguf)))
                self.end_headers()
                self.wfile.write(tree_gguf)
            elif self.path == "/MockOrg/TinyBase-GGUF/resolve/main/Synthetic-Q4_K_M.gguf":
                body_downloads += 1
                self.send_response(200)
                self.send_header("ETag", f'"{sha}"')
                self.send_header("Content-Length", str(len(payload)))
                self.end_headers()
                self.wfile.write(payload)
            elif self.path == "/api/models/MockOrg/Missing/tree/main?recursive=true":
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(tree_base)))
                self.end_headers()
                self.wfile.write(tree_base)
            else:
                self.send_response(404)
                self.send_header("Content-Length", "0")
                self.end_headers()

    server = HTTPServer(("127.0.0.1", 0), MockHfHandler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()

    try:
        monkeypatch.setenv("HF_ENDPOINT", f"http://127.0.0.1:{port}")
        cache_dir = tmp_path / "hf-cache"

        # 1. Base HF repo resolves to official `-GGUF` sibling, downloads, and generates!
        with AutoModel.from_pretrained(
            "MockOrg/TinyBase",
            cache_dir=cache_dir,
            use_gpu=False,
            ctx_size=128,
            batch_size=64,
            vram_budget_mb=0,
            prefer_direct_io=False,
        ) as model:
            st = model.stats()
            assert st["loaded"] is True
            assert st["resolved_repo"] == "MockOrg/TinyBase-GGUF"
            assert st["selected_quant"] == "Q4_K_M"
            out = model.generate("a b c", max_tokens=6)
            assert len(out) > 0

        assert body_downloads == 1

        # 2. Explicit hf:// URI hits local cache and opens cleanly without re-downloading
        with AutoModel.from_pretrained(
            "hf://MockOrg/TinyBase-GGUF:Synthetic-Q4_K_M.gguf",
            cache_dir=cache_dir,
            use_gpu=False,
            ctx_size=128,
            batch_size=64,
            vram_budget_mb=0,
            prefer_direct_io=False,
        ) as model2:
            assert model2.is_loaded
        assert body_downloads == 1

        # 2b. Explicit quant override works, and unknown quant lists available quants
        with AutoModel.from_pretrained(
            "MockOrg/TinyBase-GGUF",
            quant="Q4_K_M",
            cache_dir=cache_dir,
            use_gpu=False,
            ctx_size=128,
            batch_size=64,
            vram_budget_mb=0,
            prefer_direct_io=False,
        ) as model3:
            st3 = model3.stats()
            assert st3["loaded"] is True
            assert st3["selected_quant"] == "Q4_K_M"

        with pytest.raises(RuntimeError, match="Q4_K_M"):
            AutoModel.from_pretrained(
                "MockOrg/TinyBase-GGUF",
                quant="Q2_K",
                cache_dir=cache_dir,
                use_gpu=False,
            )

        # 3. Missing -GGUF sibling produces actionable guidance
        with pytest.raises(RuntimeError, match="MockOrg/Missing-GGUF"):
            AutoModel.from_pretrained(
                "MockOrg/Missing",
                cache_dir=cache_dir,
                use_gpu=False,
            )

        # 4. Missing local .gguf raises FileNotFoundError immediately
        with pytest.raises(FileNotFoundError):
            AutoModel.from_pretrained(str(tmp_path / "nonexistent.gguf"), use_gpu=False)
    finally:
        server.shutdown()
        server.server_close()


def test_draft_model_speculation_parity_and_incompatible_rejection(
    synthetic_gguf: Path,
    incompatible_vocab_gguf: Path,
) -> None:
    prompt = "a b c d e f a b c"
    with AutoModel.from_pretrained(
        str(synthetic_gguf),
        use_gpu=False,
        ctx_size=128,
        batch_size=64,
        vram_budget_mb=0,
        prefer_direct_io=False,
    ) as baseline:
        expected = baseline.generate(
            prompt, max_tokens=12, temperature=0.0, ngram_speculation=False
        )

    # Identical draft model must preserve exact greedy output and accept drafted tokens.
    with AutoModel.from_pretrained(
        str(synthetic_gguf),
        draft_model=str(synthetic_gguf),
        max_draft_tokens=4,
        use_gpu=False,
        ctx_size=128,
        batch_size=64,
        vram_budget_mb=0,
        prefer_direct_io=False,
    ) as spec_model:
        st = spec_model.stats()
        assert st["loaded"] is True
        assert st["draft_model_path"] == str(synthetic_gguf)
        actual = spec_model.generate(
            prompt, max_tokens=12, temperature=0.0, ngram_speculation=False
        )
        assert actual == expected
        summary = spec_model.last_summary
        assert summary is not None
        assert summary["speculation"]["drafted_tokens"] > 0
        assert summary["speculation"]["accepted_tokens"] > 0

    # Incompatible draft vocabulary (512 vs 64) must fail closed on open.
    with pytest.raises(RuntimeError, match="incompatible draft model tokenizer"):
        AutoModel.from_pretrained(
            str(synthetic_gguf),
            draft_model=str(incompatible_vocab_gguf),
            use_gpu=False,
            ctx_size=128,
            batch_size=64,
            vram_budget_mb=0,
            prefer_direct_io=False,
        )


def test_stop_sequences_and_sampling_seed_determinism(synthetic_gguf: Path) -> None:
    with AutoModel.from_pretrained(
        str(synthetic_gguf),
        use_gpu=False,
        ctx_size=128,
        batch_size=64,
        vram_budget_mb=0,
        prefer_direct_io=False,
    ) as model:
        full = model.generate("a b c d e f", max_tokens=16, temperature=0.0)
        assert len(full) >= 6
        needle = full[3:5]
        expected_prefix = full[: full.index(needle)]

        # Single-string stop sequence (non-streaming)
        stopped_str = model.generate("a b c d e f", max_tokens=16, temperature=0.0, stop=needle)
        assert stopped_str == expected_prefix
        assert needle not in stopped_str
        assert model.last_summary is not None
        assert model.last_summary["finish_reason"] == "stop"

        # Sequence stop (streaming) must also hold back and never leak the stop string
        stopped_stream = "".join(
            model.generate(
                "a b c d e f",
                max_tokens=16,
                temperature=0.0,
                stop=[needle],
                stream=True,
            )
        )
        assert stopped_stream == expected_prefix
        assert needle not in stopped_stream

        # Sampled generation (temperature > 0) must be deterministic for a fixed seed
        s1 = model.generate(
            "a b c d", max_tokens=10, temperature=0.8, top_p=0.9, top_k=20, seed=12345
        )
        s2 = model.generate(
            "a b c d", max_tokens=10, temperature=0.8, top_p=0.9, top_k=20, seed=12345
        )
        assert s1 == s2 and len(s1) > 0


def test_implicit_stream_drop_cancellation_and_concurrent_threads(
    synthetic_gguf: Path,
) -> None:
    script = """
import gc, sys
from concurrent.futures import ThreadPoolExecutor
from layerstream import AutoModel

with AutoModel.from_pretrained(
    sys.argv[1],
    use_gpu=False,
    ctx_size=128,
    batch_size=64,
    vram_budget_mb=0,
    prefer_direct_io=False,
) as model:
    expected = model.generate("a b c d", max_tokens=8, temperature=0.0)

    # Break out of a stream without `with` / `.close()` -> Drop cancels background worker
    for chunk in model.generate("a b c d", max_tokens=24, temperature=0.0, stream=True):
        assert isinstance(chunk, str)
        break
    gc.collect()

    # Subsequent call acquires the engine lock cleanly without deadlock
    after = model.generate("a b c d", max_tokens=8, temperature=0.0)
    assert after == expected

    # Two threads calling `.generate()` on the same AutoModel serialize cleanly
    def run_once() -> str:
        return model.generate("a b c d", max_tokens=8, temperature=0.0)

    with ThreadPoolExecutor(max_workers=2) as pool:
        f1 = pool.submit(run_once)
        f2 = pool.submit(run_once)
        assert f1.result(timeout=60.0) == expected
        assert f2.result(timeout=60.0) == expected
"""
    proc = subprocess.run(
        [sys.executable, "-c", script, str(synthetic_gguf)],
        capture_output=True,
        text=True,
        timeout=90,
        check=False,
    )
    assert proc.returncode == 0, (
        f"deadlock check failed (rc={proc.returncode}):\nstdout={proc.stdout}\nstderr={proc.stderr}"
    )


def test_input_validation_and_unload_idempotency(synthetic_gguf: Path) -> None:
    with pytest.raises(TypeError):
        AutoModel.from_pretrained(
            str(synthetic_gguf),
            vram_budget_mb=True,
            use_gpu=False,  # type: ignore[arg-type]
        )
    with pytest.raises(ValueError):
        AutoModel.from_pretrained(str(synthetic_gguf), vram_budget_mb=-1, use_gpu=False)
    with pytest.raises(ValueError):
        AutoModel.from_pretrained(
            str(synthetic_gguf),
            vram_budget_mb="not-a-number",  # type: ignore[arg-type]
            use_gpu=False,
        )
    with pytest.raises(ValueError):
        AutoModel.from_pretrained(
            str(synthetic_gguf),
            kv_cache_type="bogus",  # type: ignore[arg-type]
            use_gpu=False,
        )

    # Explicit vram_budget_mb=None means pure streaming (resident_layers == 0)
    model = AutoModel.from_pretrained(
        str(synthetic_gguf),
        use_gpu=False,
        ctx_size=128,
        batch_size=64,
        vram_budget_mb=None,
        prefer_direct_io=False,
    )
    try:
        st_zero = model.stats()
        assert st_zero["loaded"] is True
        assert st_zero["resident_layers"] == 0

        with pytest.raises(ValueError, match="empty"):
            model.chat([])
        with pytest.raises(ValueError, match="content"):
            model.chat([{"role": "user"}])
        with pytest.raises(TypeError, match="role"):
            model.chat([{"role": 123, "content": "hi"}])  # type: ignore[list-item]
        with pytest.raises(TypeError, match="stop"):
            model.generate("a b", max_tokens=4, stop=123)  # type: ignore[arg-type]
    finally:
        model.unload()
        model.unload()  # idempotent

    assert not model.is_loaded
    with pytest.raises(RuntimeError, match="unloaded"):
        model.generate("a b", max_tokens=4, stream=True)
    with pytest.raises(RuntimeError, match="unloaded"):
        model.chat([{"role": "user", "content": "a b"}], max_tokens=4)


def test_kv_state_save_load_and_modern_samplers(
    synthetic_gguf: Path,
    tmp_path: Path,
) -> None:
    """Verify save_state/load_state token-exact resume (in-process & isolated_worker) and new samplers."""
    snap_path = tmp_path / "snapshots" / "prefix.kv"
    base_prompt = "a b c d e f a b c"
    continuation_prompt = "a b c d e f a b c d e"

    with AutoModel.from_pretrained(
        str(synthetic_gguf),
        draft_model="auto",  # gracefully skips on tiny <2 GiB synthetic GGUF
        use_gpu=False,
        ctx_size=128,
        batch_size=64,
        vram_budget_mb=0,
        kv_cache_type="q8_0",
        prefer_direct_io=False,
    ) as model:
        st0 = model.stats()
        assert st0["loaded"] is True
        assert st0["backend_name"] == "CPU"
        assert st0["draft_model_path"] is None

        # Prefill base_prompt + 1 token, then snapshot KV state to disk.
        _ = model.generate(base_prompt, max_tokens=1, temperature=0.0, ngram_speculation=False)
        saved_tokens = model.save_state(snap_path)
        assert saved_tokens > 0
        assert snap_path.is_file() and snap_path.stat().st_size > 0

        # Reference continuation from scratch on a clean KV cache.
        model.kv_clear()
        expected_cont = model.generate(
            continuation_prompt,
            max_tokens=10,
            temperature=0.0,
            ngram_speculation=False,
        )

        # Modern samplers: min_p + repeat/frequency/presence penalties (both greedy & sampled).
        penalized_greedy = model.generate(
            "a a a a a b c",
            max_tokens=8,
            temperature=0.0,
            repeat_penalty=1.35,
            frequency_penalty=0.4,
            presence_penalty=0.2,
            penalty_last_n=16,
        )
        assert isinstance(penalized_greedy, str) and len(penalized_greedy) > 0

        sampled_min_p = model.generate(
            "a b c d",
            max_tokens=8,
            temperature=0.75,
            min_p=0.1,
            top_p=0.9,
            repeat_penalty=1.15,
            seed=123,
        )
        assert isinstance(sampled_min_p, str) and len(sampled_min_p) > 0

        # Invalid sampler arguments raise ValueError cleanly.
        with pytest.raises(ValueError, match="min_p"):
            model.generate("a b", min_p=1.5)
        with pytest.raises(ValueError, match="repeat_penalty"):
            model.generate("a b", repeat_penalty=0.0)

        with pytest.raises(FileNotFoundError):
            model.load_state(tmp_path / "missing.kv")

    # Restore KV snapshot in a fresh in-process AutoModel AND in an isolated_worker AutoModel
    # and verify continuation output matches fresh prefill bit-for-bit!
    for use_isolated in (False, True):
        with AutoModel.from_pretrained(
            str(synthetic_gguf),
            use_gpu=False,
            ctx_size=128,
            batch_size=64,
            vram_budget_mb=0,
            kv_cache_type="q8_0",
            prefer_direct_io=False,
            isolated_worker=use_isolated,
        ) as restored_model:
            restored_n = restored_model.load_state(snap_path)
            assert restored_n == saved_tokens
            st_restored = restored_model.stats()
            assert st_restored["loaded"] is True
            assert st_restored["cached_kv_tokens"] == saved_tokens
            got_cont = restored_model.generate(
                continuation_prompt,
                max_tokens=10,
                temperature=0.0,
                ngram_speculation=False,
            )
            assert got_cont == expected_cont

            if use_isolated:
                iso_snap = tmp_path / "snapshots" / "isolated.kv"
                assert restored_model.save_state(iso_snap) > 0
                assert iso_snap.is_file()
                with pytest.raises(FileNotFoundError):
                    restored_model.load_state(tmp_path / "does_not_exist.kv")


def test_progress_callbacks_and_backend_discovery(
    synthetic_gguf: Path,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Verify on_progress callbacks in pull() and AutoModel.from_pretrained() (in-process & isolated)."""
    from layerstream import configured_backend_dirs, probe_gpu_device, pull

    assert isinstance(configured_backend_dirs(), list)
    assert probe_gpu_device(use_gpu=False) is None

    payload = synthetic_gguf.read_bytes()
    sha = hashlib.sha256(payload).hexdigest()

    class ProgHfHandler(BaseHTTPRequestHandler):
        def log_message(self, format: str, *args: object) -> None:
            pass

        def do_GET(self) -> None:
            if self.path.startswith("/ProgOrg/Repo/resolve/main/"):
                self.send_response(200)
                self.send_header("ETag", f'"{sha}"')
                self.send_header("Content-Length", str(len(payload)))
                self.end_headers()
                self.wfile.write(payload)
            else:
                self.send_response(404)
                self.send_header("Content-Length", "0")
                self.end_headers()

    server = HTTPServer(("127.0.0.1", 0), ProgHfHandler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()

    try:
        monkeypatch.setenv("HF_ENDPOINT", f"http://127.0.0.1:{port}")
        cache_dir = tmp_path / "prog-cache"

        events: list[dict[str, object]] = []
        pulled = pull(
            "hf://ProgOrg/Repo:one.gguf",
            cache_dir=cache_dir,
            on_progress=lambda ev: events.append(dict(ev)),
        )
        assert Path(pulled).is_file()
        assert len(events) >= 2
        assert events[-1]["done"] is True
        assert events[-1]["downloaded_bytes"] == len(payload)

        # Isolated worker forwards live on_progress events over IPC during open!
        iso_events: list[dict[str, object]] = []
        with AutoModel.from_pretrained(
            "hf://ProgOrg/Repo:two.gguf",
            cache_dir=cache_dir,
            use_gpu=False,
            ctx_size=128,
            batch_size=32,
            vram_budget_mb=0,
            prefer_direct_io=False,
            isolated_worker=True,
            on_progress=lambda ev: iso_events.append(dict(ev)),
        ) as m:
            assert m.is_loaded
        assert len(iso_events) >= 2
        assert iso_events[-1]["done"] is True

        # Exception raised inside on_progress aborts download and propagates exact Python error.
        class CustomAbortError(RuntimeError):
            pass

        def _abort_cb(_ev: dict[str, object]) -> None:
            raise CustomAbortError("stop right here")

        with pytest.raises(CustomAbortError, match="stop right here"):
            pull("hf://ProgOrg/Repo:three.gguf", cache_dir=cache_dir, on_progress=_abort_cb)
    finally:
        server.shutdown()
        server.server_close()
