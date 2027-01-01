import gc
import os
import subprocess
import sys
from pathlib import Path

import pytest

from conftest import open_exit_waiter as _open_exit_waiter, wait_pid_exit as _wait_pid_exit
from layerstream import AutoModel


def test_sigint_cancels_streaming_and_non_streaming_generation(
    synthetic_gguf: Path,
) -> None:
    """SIGINT must interrupt both stream=False and stream=True and leave the model usable."""
    script = """
import signal, sys, threading, time
from layerstream import AutoModel

with AutoModel.from_pretrained(
    sys.argv[1],
    use_gpu=False,
    ctx_size=256,
    batch_size=64,
    vram_budget_mb=0,
    prefer_direct_io=False,
) as model:
    # 1. Non-streaming generation must honor SIGINT via py.check_signals().
    in_call = False
    interrupted_in_call = False
    timer = threading.Timer(0.02, signal.raise_signal, args=(signal.SIGINT,))
    timer.start()
    try:
        for _ in range(64):
            in_call = True
            try:
                model.generate(
                    "a b c d e f",
                    max_tokens=192,
                    temperature=0.0,
                    ngram_speculation=False,
                )
            except KeyboardInterrupt:
                interrupted_in_call = in_call
                break
            finally:
                in_call = False
    finally:
        timer.cancel()
    assert interrupted_in_call, "KeyboardInterrupt was not raised inside generate()"

    # Model lock must be cleanly released right after KeyboardInterrupt.
    recovered = model.generate("a b c d", max_tokens=4, temperature=0.0)
    assert isinstance(recovered, str) and len(recovered) > 0

    # 2. Streaming generation must honor SIGINT and join its worker cleanly.
    in_call = False
    interrupted_in_call = False
    timer = threading.Timer(0.02, signal.raise_signal, args=(signal.SIGINT,))
    timer.start()
    try:
        for _ in range(64):
            in_call = True
            try:
                for _ in model.generate(
                    "a b c d e f",
                    max_tokens=192,
                    temperature=0.0,
                    stream=True,
                    ngram_speculation=False,
                ):
                    pass
            except KeyboardInterrupt:
                interrupted_in_call = in_call
                break
            finally:
                in_call = False
    finally:
        timer.cancel()
    assert interrupted_in_call, "KeyboardInterrupt was not raised inside streaming generate()"

    recovered2 = model.generate("a b c d", max_tokens=4, temperature=0.0)
    assert recovered2 == recovered

    # 3. SIGINT must promptly interrupt both stream=False and stream=True while another
    # retained stream holds the engine mutex (neither call can complete until SIGINT cancels).
    held_stream = model.generate(
        "a b c d e f",
        max_tokens=192,
        temperature=0.0,
        stream=True,
        ngram_speculation=False,
    )
    try:
        assert isinstance(next(held_stream), str)
        # Let the retained stream fill its 64-slot channel and hold the engine mutex.
        time.sleep(0.2)

        timer = threading.Timer(0.05, signal.raise_signal, args=(signal.SIGINT,))
        started = time.monotonic()
        timer.start()
        try:
            got_kbi = False
            try:
                model.generate(
                    "a b c d e f",
                    max_tokens=64,
                    temperature=0.0,
                    ngram_speculation=False,
                )
            except KeyboardInterrupt:
                got_kbi = True
            assert got_kbi, "KeyboardInterrupt was not raised while mutex held (generate)"
        finally:
            timer.cancel()
        assert time.monotonic() - started < 2.0

        blocked_stream = model.generate(
            "a b c d e f",
            max_tokens=64,
            temperature=0.0,
            stream=True,
            ngram_speculation=False,
        )
        timer = threading.Timer(0.05, signal.raise_signal, args=(signal.SIGINT,))
        started = time.monotonic()
        timer.start()
        try:
            got_kbi = False
            try:
                next(blocked_stream)
            except KeyboardInterrupt:
                got_kbi = True
            assert got_kbi, "KeyboardInterrupt was not raised while mutex held (stream)"
        finally:
            timer.cancel()
            blocked_stream.close()
        assert time.monotonic() - started < 2.0
    finally:
        held_stream.close()

    recovered3 = model.generate("a b c d", max_tokens=4, temperature=0.0)
    assert recovered3 == recovered
"""
    proc = subprocess.run(
        [sys.executable, "-c", script, str(synthetic_gguf)],
        capture_output=True,
        text=True,
        timeout=90,
        check=False,
    )
    assert proc.returncode == 0, (
        f"SIGINT test failed (rc={proc.returncode}):\nstdout={proc.stdout}\nstderr={proc.stderr}"
    )


def test_sigint_cancels_isolated_worker_generation(
    synthetic_gguf: Path,
) -> None:
    """SIGINT must interrupt blocked isolated-worker stream=False and stream=True calls promptly."""
    script = """
import signal, sys, threading, time
from layerstream import AutoModel

with AutoModel.from_pretrained(
    sys.argv[1],
    isolated_worker=True,
    use_gpu=False,
    ctx_size=256,
    batch_size=64,
    vram_budget_mb=0,
    prefer_direct_io=False,
) as model:
    # Sanity baseline before interruption tests.
    recovered = model.generate("a b c d", max_tokens=4, temperature=0.0)
    assert isinstance(recovered, str) and len(recovered) > 0

    # 1. Start a long-running isolated stream and verify SIGINT interrupts a queued non-streaming
    # generate() call within a bounded window (not after normal completion).
    long_stream = model.generate(
        "a b c d e f",
        max_tokens=240,
        temperature=0.0,
        stream=True,
        ngram_speculation=False,
    )
    try:
        # Ensure stream A is actively occupying the worker engine before queueing B.
        first = next(long_stream)
        assert isinstance(first, str)

        timer = threading.Timer(0.005, signal.raise_signal, args=(signal.SIGINT,))
        started = time.monotonic()
        timer.start()
        try:
            got_kbi = False
            completed_before_kbi = False
            try:
                model.generate(
                    "a b c d e f",
                    max_tokens=240,
                    temperature=0.0,
                    ngram_speculation=False,
                )
                completed_before_kbi = True
            except KeyboardInterrupt:
                got_kbi = True
            assert got_kbi and not completed_before_kbi, (
                f"expected KeyboardInterrupt inside isolated generate(), got_kbi={got_kbi} completed={completed_before_kbi}"
            )
        finally:
            timer.cancel()
        elapsed = time.monotonic() - started
        assert elapsed < 5.0, f"isolated generate() SIGINT cancel took {elapsed:.3f}s"
    finally:
        long_stream.close()

    # 2. Verify SIGINT interrupts a blocked isolated streaming next() call within a bounded window.
    long_stream2 = model.generate(
        "a b c d e f",
        max_tokens=240,
        temperature=0.0,
        stream=True,
        ngram_speculation=False,
    )
    try:
        assert isinstance(next(long_stream2), str)
        blocked_stream = model.generate(
            "a b c d e f",
            max_tokens=240,
            temperature=0.0,
            stream=True,
            ngram_speculation=False,
        )
        timer = threading.Timer(0.005, signal.raise_signal, args=(signal.SIGINT,))
        started = time.monotonic()
        timer.start()
        try:
            got_kbi = False
            completed_before_kbi = False
            try:
                for _ in blocked_stream:
                    pass
                completed_before_kbi = True
            except KeyboardInterrupt:
                got_kbi = True
            assert got_kbi and not completed_before_kbi, (
                f"expected KeyboardInterrupt inside isolated stream, got_kbi={got_kbi} completed={completed_before_kbi}"
            )
        finally:
            timer.cancel()
            blocked_stream.close()
        elapsed2 = time.monotonic() - started
        assert elapsed2 < 5.0, f"isolated stream SIGINT cancel took {elapsed2:.3f}s"
    finally:
        long_stream2.close()

    recovered2 = model.generate("a b c d", max_tokens=4, temperature=0.0)
    assert recovered2 == recovered
"""
    proc = subprocess.run(
        [sys.executable, "-c", script, str(synthetic_gguf)],
        capture_output=True,
        text=True,
        timeout=90,
        check=False,
    )
    assert proc.returncode == 0, (
        f"isolated SIGINT test failed (rc={proc.returncode}):\nstdout={proc.stdout}\nstderr={proc.stderr}"
    )


def test_interpreter_exit_with_live_model_and_stream(synthetic_gguf: Path) -> None:
    """Exiting Python without calling .close() or .unload() must not crash or hang."""
    script = (
        "import time\n"
        "from layerstream import AutoModel\n"
        f"m = AutoModel.from_pretrained({str(synthetic_gguf)!r}, use_gpu=False, "
        "ctx_size=256, batch_size=64, vram_budget_mb=0, prefer_direct_io=False)\n"
        "s = m.generate('a b c d', max_tokens=192, temperature=0.0, stream=True, "
        "ngram_speculation=False)\n"
        "first = next(s)\n"
        "assert isinstance(first, str)\n"
        "# Give the worker time to fill the 64-slot channel and block on send.\n"
        "time.sleep(0.25)\n"
        "# Intentionally exit without closing s or unloading m.\n"
    )
    proc = subprocess.run(
        [sys.executable, "-c", script],
        capture_output=True,
        text=True,
        timeout=90,
        check=False,
    )
    assert proc.returncode == 0, (
        f"subprocess exited with {proc.returncode}\nstdout:\n{proc.stdout}\nstderr:\n{proc.stderr}"
    )


def test_repeated_load_unload_releases_file_descriptors(synthetic_gguf: Path) -> None:
    """Repeated load/generate/unload cycles must not leak OS file descriptors."""
    fd_dir = Path("/proc/self/fd")
    if not fd_dir.is_dir():
        pytest.skip("/proc/self/fd not available on this platform")

    def open_fd_count() -> int:
        return sum(1 for _ in fd_dir.iterdir())

    # Warm up once (e.g., backend init / dynamic library handles), then measure delta.
    with AutoModel.from_pretrained(
        str(synthetic_gguf),
        use_gpu=False,
        ctx_size=128,
        batch_size=64,
        threads=1,
        vram_budget_mb=0,
        prefer_direct_io=False,
    ) as warm:
        warm.generate("a b c", max_tokens=4, temperature=0.0)
    gc.collect()
    baseline_fds = open_fd_count()

    for _ in range(8):
        with AutoModel.from_pretrained(
            str(synthetic_gguf),
            use_gpu=False,
            ctx_size=128,
            batch_size=64,
            threads=1,
            vram_budget_mb=0,
            prefer_direct_io=False,
        ) as model:
            out = model.generate("a b c", max_tokens=4, temperature=0.0)
            assert len(out) > 0
    gc.collect()
    after_fds = open_fd_count()
    assert after_fds <= baseline_fds + 1, (
        f"file descriptor leak detected: baseline={baseline_fds}, after 8 cycles={after_fds}"
    )


def test_isolated_worker_parity_and_process_reap(synthetic_gguf: Path) -> None:
    """Verify isolated_worker=True runs in a separate OS process, matches in-process output
    bit-for-bit, supports tokenize/detokenize/kv_trim, and reaps the worker on unload."""

    with AutoModel.from_pretrained(
        str(synthetic_gguf),
        use_gpu=False,
        ctx_size=128,
        batch_size=64,
        vram_budget_mb=0,
        prefer_direct_io=False,
    ) as inproc:
        expected_gen = inproc.generate("a b c d e f", max_tokens=10, temperature=0.0)
        expected_chat = inproc.chat(
            [{"role": "user", "content": "a b c"}], max_tokens=8, temperature=0.0
        )
        expected_toks = inproc.tokenize("a b c")
        expected_detok = inproc.detokenize(expected_toks)

    with AutoModel.from_pretrained(
        str(synthetic_gguf),
        use_gpu=False,
        ctx_size=128,
        batch_size=64,
        vram_budget_mb=0,
        prefer_direct_io=False,
        isolated_worker=True,
    ) as iso:
        assert iso.is_loaded
        assert iso.isolated_worker is True
        pid = iso.worker_pid
        assert isinstance(pid, int) and pid > 0 and pid != os.getpid()

        st = iso.stats()
        assert st["loaded"] is True
        assert st["isolated_worker"] is True
        assert st["worker_pid"] == pid

        assert iso.tokenize("a b c") == expected_toks
        assert iso.detokenize(expected_toks) == expected_detok
        assert iso.generate("a b c d e f", max_tokens=10, temperature=0.0) == expected_gen

        streamed = "".join(iso.generate("a b c d e f", max_tokens=10, temperature=0.0, stream=True))
        assert streamed == expected_gen
        assert iso.last_summary is not None
        assert iso.last_summary["completion_tokens"] == 10

        # Early break cancels worker stream cleanly without wedging the engine
        for chunk in iso.generate("a b c d e f", max_tokens=24, temperature=0.0, stream=True):
            assert isinstance(chunk, str)
            break

        assert (
            iso.chat([{"role": "user", "content": "a b c"}], max_tokens=8, temperature=0.0)
            == expected_chat
        )
        assert iso.kv_trim(2) is True
        iso.kv_clear()
        exit_waiter = _open_exit_waiter(pid)

    # Worker process must be completely terminated and reaped after context exit!
    assert not iso.is_loaded
    assert iso.worker_pid is None
    _wait_pid_exit(pid, exit_waiter, 10.0 if os.name == "nt" else 0.5)
