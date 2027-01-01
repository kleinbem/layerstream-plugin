# ruff: noqa: S101
"""Unit and optional live integration tests for LayerStream Hugging Face tooling.

Offline tests run in CI on every PR with zero network calls.
Live Hugging Face Hub tests (using HF PRO's higher API rate limits and free
`cpu-basic` Space hosting — $0 extra charges) run when `HF_LIVE_TESTS=1`:

    HF_LIVE_TESTS=1 pytest benchmarks/tests/test_hf_tools.py -v
"""

from __future__ import annotations

import http.server
import importlib.util
import json
import os
import shutil
import struct
import subprocess
import sys
import threading
import urllib.error
import urllib.request
from email.message import Message
from pathlib import Path
from types import ModuleType
from typing import Any
from unittest.mock import patch

import pytest

REPO_ROOT = Path(__file__).resolve().parents[2]
BENCHMARKS_DIR = REPO_ROOT / "benchmarks"
LIVE_ENABLED = os.environ.get("HF_LIVE_TESTS", "").strip() in ("1", "true", "yes")


def _load_module(name: str, path: Path) -> ModuleType:
    spec = importlib.util.spec_from_file_location(name, path)
    assert spec is not None and spec.loader is not None
    mod = importlib.util.module_from_spec(spec)
    sys.modules[name] = mod
    spec.loader.exec_module(mod)
    return mod


def _build_synthetic_gguf(kvs: list[tuple[str, int, bytes]]) -> bytes:
    """Build a minimal valid GGUF v3 header for unit testing."""
    buf = bytearray()
    buf.extend(b"GGUF")
    buf.extend(struct.pack("<IQQ", 3, 12, len(kvs)))
    for key, vtype, raw_val in kvs:
        kbytes = key.encode("utf-8")
        buf.extend(struct.pack("<Q", len(kbytes)))
        buf.extend(kbytes)
        buf.extend(struct.pack("<I", vtype))
        buf.extend(raw_val)
    return bytes(buf)


def _gguf_str(val: str) -> bytes:
    b = val.encode("utf-8")
    return struct.pack("<Q", len(b)) + b


def _gguf_u32(val: int) -> bytes:
    return struct.pack("<I", val)


def test_export_hf_dataset_normalizes_without_fabricated_versions(
    tmp_path: Path,
) -> None:
    out_dir = tmp_path / "hf-dataset"
    proc = subprocess.run(  # noqa: S603 — repo-local test invocation
        [
            sys.executable,
            str(BENCHMARKS_DIR / "export_hf_dataset.py"),
            "--results-dir",
            str(BENCHMARKS_DIR / "results"),
            "--out-dir",
            str(out_dir),
        ],
        capture_output=True,
        text=True,
        check=True,
    )
    assert "Wrote" in proc.stdout

    json_path = out_dir / "data/benchmarks.json"
    jsonl_path = out_dir / "data/benchmarks.jsonl"
    assert json_path.is_file()
    assert jsonl_path.is_file()

    records: list[dict[str, Any]] = json.loads(json_path.read_text(encoding="utf-8"))
    assert len(records) >= 180
    assert len(records[0]) == 88
    assert {"ngl", "extra_args", "max_memory"} <= set(records[0].keys())
    # Regression guard: round12 multi_turn records must never fabricate "0.1.0".
    r12 = [r for r in records if r.get("round") == "round12_v063"]
    assert r12, "expected round12_v063 records"
    for row in r12:
        if row.get("engine") == "layerstream-plugin":
            assert row.get("engine_version") != "0.1.0"

    g4 = [r for r in records if r.get("round") == "g4_rtx_pro_6000_v064"]
    assert g4, "expected Colab G4 records"
    for row in g4:
        assert row["hardware_id"] == "colab-g4-rtx-pro-6000-96gb-cuda"
        assert row["workload"] == "long_prompt_3k"
        assert row["n_batch"] in (256, 512, 1024, 2048, 4096)
    no_stream = [r for r in g4 if r.get("mode") == "g4_sweep2_235b-auto-b512-no-active-streaming"]
    assert len(no_stream) == 1
    assert no_stream[0]["warmup"] is False
    assert "warmup=false" in (no_stream[0].get("notes") or "")


def test_export_hf_dataset_strict_clean_host_rejects_dirty_swap(tmp_path: Path) -> None:
    round_dir = tmp_path / "results/round99_test"
    round_dir.mkdir(parents=True)
    dirty_rec = [
        {
            "engine": "layerstream-plugin",
            "model": "OLMoE-1B-7B-0125-Instruct-Q2_K.gguf",
            "workload": "code_edit",
            "decode_tok_per_s": 13.6,
            "swap_used_before_mib": 788.0,
            "dirty_swap_override": True,
        }
    ]
    (round_dir / "dirty.json").write_text(json.dumps(dirty_rec), encoding="utf-8")

    proc = subprocess.run(  # noqa: S603 — repo-local test invocation
        [
            sys.executable,
            str(BENCHMARKS_DIR / "export_hf_dataset.py"),
            "--results-dir",
            str(tmp_path / "results"),
            "--out-dir",
            str(tmp_path / "out"),
            "--strict-clean-host",
        ],
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode != 0
    assert "Refusing to export dirty-swap" in proc.stderr

    # Clean record passes --strict-clean-host
    dirty_rec[0]["swap_used_before_mib"] = 12.0
    dirty_rec[0]["dirty_swap_override"] = False
    (round_dir / "dirty.json").write_text(json.dumps(dirty_rec), encoding="utf-8")
    subprocess.run(  # noqa: S603 — repo-local test invocation
        [
            sys.executable,
            str(BENCHMARKS_DIR / "export_hf_dataset.py"),
            "--results-dir",
            str(tmp_path / "results"),
            "--out-dir",
            str(tmp_path / "out"),
            "--strict-clean-host",
        ],
        capture_output=True,
        text=True,
        check=True,
    )


def test_sync_hf_dry_run_generates_dataset_and_plans_upload(tmp_path: Path) -> None:
    proc = subprocess.run(  # noqa: S603 — repo-local CLI smoke test
        [
            sys.executable,
            str(BENCHMARKS_DIR / "sync_hf.py"),
            "--dry-run",
            "--dataset-dir",
            str(tmp_path / "hf-dataset"),
        ],
        capture_output=True,
        text=True,
        check=True,
    )
    assert "[dry-run] Would upload" in proc.stdout
    assert (tmp_path / "hf-dataset/data/benchmarks.json").is_file()


def test_hf_estimator_gguf_header_parser_and_hf_headers(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    est = _load_module("layerstream_hf_estimator_test", BENCHMARKS_DIR / "hf_estimator.py")

    raw = _build_synthetic_gguf(
        [
            ("general.architecture", 8, _gguf_str("olmoe")),
            ("general.name", 8, _gguf_str("OLMoE-1B-7B")),
            ("olmoe.block_count", 4, _gguf_u32(16)),
            ("olmoe.context_length", 4, _gguf_u32(4096)),
            ("olmoe.expert_count", 4, _gguf_u32(64)),
            ("olmoe.expert_used_count", 4, _gguf_u32(8)),
        ]
    )
    meta = est._parse_gguf_header(raw)
    assert meta["architecture"] == "olmoe"
    assert meta["block_count"] == 16
    assert meta["context_length"] == 4096
    assert meta["expert_count"] == 64
    assert meta["expert_used_count"] == 8

    assert est._extract_quant("Qwen3-4B-Q4_K_M-00001-of-00002.gguf") == "Q4_K_M"
    assert est._extract_quant("model-IQ4_XS.gguf") == "IQ4_XS"

    monkeypatch.delenv("HF_TOKEN", raising=False)
    assert "Authorization" not in est._hf_headers()
    monkeypatch.setenv("HF_TOKEN", "hf_test_token_123")
    assert est._hf_headers()["Authorization"] == "Bearer hf_test_token_123"
    assert "Authorization" not in est._hf_headers(include_token=False)

    # Unredirected Authorization header prevents leaking HF_TOKEN across redirects (#775).
    authed_req = est._build_hf_request(
        "https://huggingface.co/api/models/org/repo", include_token=True
    )
    assert "Authorization" not in authed_req.headers
    assert authed_req.unredirected_hdrs.get("Authorization") == "Bearer hf_test_token_123"

    # Large string arrays (>4096 short tokens) that fit inside 256 KiB are traversed (#777).
    many_tokens = struct.pack("<IQ", 8, 4100) + b"".join(_gguf_str("a") for _ in range(4100))
    raw_large_arr = _build_synthetic_gguf(
        [
            ("general.architecture", 8, _gguf_str("qwen3moe")),
            ("tokenizer.ggml.tokens", 9, many_tokens),
            ("qwen3moe.expert_count", 4, _gguf_u32(128)),
            ("qwen3moe.expert_used_count", 4, _gguf_u32(8)),
        ]
    )
    meta_arr = est._parse_gguf_header(raw_large_arr)
    assert meta_arr["architecture"] == "qwen3moe"
    assert meta_arr["expert_count"] == 128
    assert meta_arr["expert_used_count"] == 8


def test_hf_estimator_recommender_and_mocked_fit(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    est = _load_module("layerstream_hf_estimator_test", BENCHMARKS_DIR / "hf_estimator.py")

    rec = est.recommend_edge_model(8.0, "coding")
    assert "layerstream serve hf://" in rec
    assert "serve --model" not in rec
    assert "+267.0 MiB" in rec
    assert "0.6.2" in rec

    rec_reason = est.recommend_edge_model(8.0, "reasoning")
    assert "unsloth/Qwen3-0.6B-GGUF:Qwen3-0.6B-Q4_K_M.gguf" in rec_reason
    assert "serve --model" not in rec_reason

    # Mocked HF tree + header probe for estimate_hf_gguf_fit
    fake_tree = json.dumps(
        [
            {
                "type": "file",
                "path": "Qwen3-4B-Q4_K_M.gguf",
                "lfs": {"size": 2_500_000_000},
            },
            {
                "type": "file",
                "path": "imatrix.gguf",
                "lfs": {"size": 10_000_000},
            },
            {
                "type": "file",
                "path": "mmproj-model-f16.gguf",
                "lfs": {"size": 500_000_000},
            },
        ]
    ).encode("utf-8")

    class _FakeResp:
        def __init__(self, payload: bytes, headers: dict[str, str] | None = None) -> None:
            self._payload = payload
            self.headers = headers or {}
            self.last_read_size: int | None = None

        def read(self, size: int = -1) -> bytes:
            self.last_read_size = size
            return self._payload if size < 0 else self._payload[:size]

        def __enter__(self) -> _FakeResp:
            return self

        def __exit__(self, *_args: object) -> None:
            return None

    seen_requests: list[urllib.request.Request] = []

    def _fake_urlopen(req: urllib.request.Request, timeout: int = 10) -> _FakeResp:
        assert timeout > 0
        seen_requests.append(req)
        return _FakeResp(fake_tree)

    monkeypatch.setenv("HF_TOKEN", "hf_secret_private_token")
    with (
        patch.object(urllib.request, "urlopen", side_effect=_fake_urlopen),
        patch.object(
            est,
            "_probe_remote_gguf_header",
            return_value={
                "architecture": "qwen3",
                "block_count": 36,
                "context_length": 40960,
            },
        ),
    ):
        md = est.estimate_hf_gguf_fit("kleinbem/Qwen3-4B-Edge-GGUF", 8.0, 1500.0)
    assert "Q4_K_M" in md
    assert "qwen3" in md
    assert "layerstream serve hf://" in md
    assert "serve --model" not in md
    assert "`GGUF`" not in md
    assert "imatrix" not in md.lower()
    assert "mmproj" not in md.lower()
    # Caller-selected repositories never receive HF_TOKEN (#736).
    assert seen_requests
    assert "Authorization" not in seen_requests[0].headers
    assert "Authorization" not in seen_requests[0].unredirected_hdrs

    # Private repository returning 401/403 is refused cleanly (#736).
    def _deny_private(req: urllib.request.Request, timeout: int = 10) -> _FakeResp:
        assert timeout > 0
        raise urllib.error.HTTPError(req.full_url, 401, "Unauthorized", Message(), None)

    with patch.object(urllib.request, "urlopen", side_effect=_deny_private):
        refused = est.estimate_hf_gguf_fit("private-org/secret-gguf", 8.0, 1500.0)
    assert "private or gated" in refused

    # Multi-page tree pagination aggregates split GGUF shards across pages (#778).
    page1 = _FakeResp(
        json.dumps(
            [
                {
                    "type": "file",
                    "path": "Model-Q4_K_M-00001-of-00002.gguf",
                    "lfs": {"size": 4 * 1024**3},
                }
            ]
        ).encode("utf-8"),
        headers={
            "Link": '<https://huggingface.co/api/models/org/paged/tree/main?recursive=true&cursor=p2>; rel="next"'
        },
    )
    page2 = _FakeResp(
        json.dumps(
            [
                {
                    "type": "file",
                    "path": "Model-Q4_K_M-00002-of-00002.gguf",
                    "lfs": {"size": 4 * 1024**3},
                }
            ]
        ).encode("utf-8"),
    )
    pages = iter([page1, page2])
    with (
        patch.object(urllib.request, "urlopen", side_effect=lambda *_a, **_kw: next(pages)),
        patch.object(est, "_probe_remote_gguf_header", return_value={"architecture": "llama"}),
    ):
        paged_md = est.estimate_hf_gguf_fit("org/paged", 8.0, 2800.0)
    assert "8.00" in paged_md
    assert "Full GPU Resident" not in paged_md

    # Header Range probe enforces the 256 KiB read cap even if origin ignores Range (#776).
    oversized = _build_synthetic_gguf([("general.architecture", 8, _gguf_str("llama"))]) + (
        b"\x00" * 600_000
    )
    probe_resp = _FakeResp(oversized)
    with patch.object(urllib.request, "urlopen", return_value=probe_resp):
        probed = est._probe_remote_gguf_header("org/model", "model.gguf")
    assert probe_resp.last_read_size == 262_144
    assert probed["architecture"] == "llama"


def test_bench_colibri_tree_rss_and_group_termination(tmp_path: Path) -> None:
    col = _load_module("layerstream_bench_colibri_test", BENCHMARKS_DIR / "bench_colibri.py")

    fake_proc = tmp_path / "proc"
    (fake_proc / "100/task/100").mkdir(parents=True)
    (fake_proc / "200/task/200").mkdir(parents=True)
    (fake_proc / "100/task/100/children").write_text("200\n", encoding="utf-8")
    (fake_proc / "200/task/200/children").write_text("", encoding="utf-8")
    (fake_proc / "100/status").write_text(
        "VmHWM:\t    8192 kB\nVmRSS:\t    8192 kB\n", encoding="utf-8"
    )
    (fake_proc / "200/status").write_text(
        "VmHWM:\t 2707456 kB\nVmRSS:\t 2621440 kB\n", encoding="utf-8"
    )
    assert col.tree_peak_rss_mib(100, proc_root=fake_proc) == pytest.approx(2644.0, abs=0.5)

    # Verify process-group kill terminates a child holding inherited stdout open (#849).
    launcher_code = (
        "import subprocess, sys, time; "
        "subprocess.Popen([sys.executable, '-c', 'import time; time.sleep(60)']); "
        "time.sleep(60)"
    )
    proc = subprocess.Popen(  # noqa: S603
        [sys.executable, "-c", launcher_code],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        start_new_session=True,
    )
    with pytest.raises(subprocess.TimeoutExpired):
        proc.communicate(timeout=0.3)
    col.terminate_process_group(proc)
    out_s, _err_s = proc.communicate(timeout=3)
    assert out_s == ""


def test_hf_compare_dry_manifest_isolation_baseline_label_and_sse_errors(
    tmp_path: Path,
) -> None:
    bash_bin = shutil.which("bash")
    assert bash_bin is not None
    work = tmp_path / "hf-work"
    env1 = {
        **os.environ,
        "DRY": "1",
        "W": str(work),
        "RUNNERS": "mesh-off ollama",
        "WORKLOADS": "alternating",
        "REPS": "1",
    }
    res1 = subprocess.run(  # noqa: S603 — resolved bash binary running repo benchmark in DRY=1 mode
        [bash_bin, str(BENCHMARKS_DIR / "hf-compare.sh")],
        env=env1,
        capture_output=True,
        text=True,
        check=True,
    )
    assert "ollama (0.6B baseline)" in res1.stdout
    summary1 = json.loads((work / "out/summary.json").read_text(encoding="utf-8"))
    assert [r["runner"] for r in summary1] == ["mesh-off", "ollama (0.6B baseline)"]
    assert summary1[1]["slot2_model"] == "bench-0.6b (0.6B baseline)"
    ollama_raw = [
        json.loads(line)
        for line in (work / "out/ollama/alternating/results.jsonl")
        .read_text(encoding="utf-8")
        .splitlines()
        if line.strip()
    ]
    assert [r["model"] for r in ollama_raw if r["label"].startswith("plugin-")] == ["bench-0.6b"]

    # Second run in the same work dir with RUNNERS=mesh-on excludes earlier mesh-off/ollama (#782).
    env2 = {**env1, "RUNNERS": "mesh-on"}
    subprocess.run(  # noqa: S603 — resolved bash binary running repo benchmark in DRY=1 mode
        [bash_bin, str(BENCHMARKS_DIR / "hf-compare.sh")],
        env=env2,
        capture_output=True,
        text=True,
        check=True,
    )
    summary2 = json.loads((work / "out/summary.json").read_text(encoding="utf-8"))
    assert [r["runner"] for r in summary2] == ["mesh-on"]

    # Generated chat_sse.py rejects HTTP-200 streams carrying an in-band SSE error (#784).
    class _SseErrHandler(http.server.BaseHTTPRequestHandler):
        def do_POST(self) -> None:
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.end_headers()
            self.wfile.write(
                b'data: {"choices":[{"delta":{"content":"Hi"}}]}\n\n'
                b'data: {"error":{"message":"gpu_oom"}}\n\n'
                b"data: [DONE]\n\n"
            )

        def log_message(self, *_args: object) -> None:
            return None

    srv = http.server.HTTPServer(("127.0.0.1", 0), _SseErrHandler)
    thr = threading.Thread(target=srv.handle_request, daemon=True)
    thr.start()
    try:
        port = srv.server_address[1]
        sse_proc = subprocess.run(  # noqa: S603
            [
                sys.executable,
                str(work / "bin/chat_sse.py"),
                f"http://127.0.0.1:{port}/v1/chat/completions",
                "plugin-1",
                "qwen2.5-32b",
                "16",
                "hello",
            ],
            capture_output=True,
            text=True,
            check=True,
        )
    finally:
        srv.server_close()
    thr.join(timeout=2)
    sse_rec = json.loads(sse_proc.stdout)
    assert sse_rec["http"] == 200
    assert sse_rec["ok"] is False
    assert sse_rec["tok_s"] is None
    assert sse_rec["error"] == "gpu_oom"


def _ensure_gradio_or_stub(monkeypatch: pytest.MonkeyPatch) -> None:
    try:
        import gradio  # noqa: F401

        return
    except ImportError:
        pass

    class _Comp:
        def __init__(self, *_args: object, **_kwargs: object) -> None:
            return None

        def __enter__(self) -> _Comp:
            return self

        def __exit__(self, *_args: object) -> None:
            return None

        def change(self, *_args: object, **_kwargs: object) -> None:
            return None

        def click(self, *_args: object, **_kwargs: object) -> None:
            return None

        def load(self, *_args: object, **_kwargs: object) -> None:
            return None

    stub = ModuleType("gradio")
    for attr in (
        "Blocks",
        "Button",
        "Checkbox",
        "DataFrame",
        "Dropdown",
        "Examples",
        "Markdown",
        "Plot",
        "Radio",
        "Row",
        "Slider",
        "Tab",
        "Tabs",
        "Textbox",
    ):
        setattr(stub, attr, _Comp)
    themes = ModuleType("gradio.themes")
    themes.__dict__["Soft"] = _Comp
    stub.__dict__["themes"] = themes
    monkeypatch.setitem(sys.modules, "gradio", stub)


def test_mcp_server_benchmark_queries(monkeypatch: pytest.MonkeyPatch) -> None:
    pytest.importorskip("pandas")
    pytest.importorskip("plotly")
    _ensure_gradio_or_stub(monkeypatch)
    mcp = _load_module("layerstream_mcp_server_test", BENCHMARKS_DIR / "mcp_server.py")

    queried = mcp.query_benchmarks("14B", "layerstream-plugin", "code_edit", "round12_v063", 10)
    assert "14B" in queried
    assert "| Mode | Status |" in queried
    assert "r12_14b_b5400_draft05b" in queried
    assert "r12_14b_auto_draft05b" in queried

    # Multi-turn TTFT measurements and speedup are rendered (#734).
    mt_q = mcp.query_benchmarks(
        "14B", "layerstream-plugin", "multi_turn_prefix_reuse", "round12_v063", 10
    )
    assert "14.31 → 2.65 (5.41x)" in mt_q
    mt_figs = mcp._build_pareto_charts(
        "14B", "layerstream-plugin", "multi_turn_prefix_reuse", "all"
    )
    assert "Multi-Turn" in (mt_figs[0].layout.title.text or "")

    # Failed competitor runs display error status in tables and are excluded from charts (#735).
    failed_q = mcp.query_benchmarks("14B", "llama.cpp", "all", "all", 20)
    assert "error_rc_1" in failed_q
    llama_figs = mcp._build_pareto_charts("14B", "llama.cpp", "all", "all")
    assert len(llama_figs[0].data) == 0

    prog = mcp.compare_round_progression("Qwen2.5-14B", "code_edit")
    assert "round12_v063" in prog

    # Other hardware is opt-in: the default Orin view must not show the G4 rows.
    assert "235B" not in mcp.query_benchmarks("235B", "all", "all", "all", 10)
    g4 = mcp.query_benchmarks("235B", "all", "all", "all", 10, "colab-g4-rtx-pro-6000-96gb-cuda")
    assert "Qwen3-235B" in g4
    g4_prog = mcp.compare_round_progression(
        "Qwen3-235B", "long_prompt_3k", "colab-g4-rtx-pro-6000-96gb-cuda"
    )
    assert "g4_rtx_pro_6000_v064" in g4_prog
    assert "No `layerstream-plugin` rows" in mcp.compare_round_progression(
        "Qwen3-235B", "long_prompt_3k"
    )
    assert mcp.build_app() is not None


def test_export_hf_dataset_rejects_missing_results_dir_without_overwriting(
    tmp_path: Path,
) -> None:
    out_dir = tmp_path / "hf-dataset"
    data_dir = out_dir / "data"
    data_dir.mkdir(parents=True)
    sentinel = '[{"keep": true}]\n'
    json_path = data_dir / "benchmarks.json"
    json_path.write_text(sentinel, encoding="utf-8")

    proc = subprocess.run(  # noqa: S603 — repo-local test invocation
        [
            sys.executable,
            str(BENCHMARKS_DIR / "export_hf_dataset.py"),
            "--results-dir",
            str(tmp_path / "missing-results"),
            "--out-dir",
            str(out_dir),
        ],
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode != 0
    assert json_path.read_text(encoding="utf-8") == sentinel


def test_export_hf_dataset_require_parquet_fails_before_writing_json(
    tmp_path: Path,
) -> None:
    out_dir = tmp_path / "hf-dataset"
    data_dir = out_dir / "data"
    data_dir.mkdir(parents=True)
    sentinel = '[{"keep": true}]\n'
    json_path = data_dir / "benchmarks.json"
    json_path.write_text(sentinel, encoding="utf-8")

    # Block pyarrow import in the child process to verify fail-before-write semantics.
    blocker_dir = tmp_path / "block_pyarrow"
    blocker_dir.mkdir()
    (blocker_dir / "pyarrow.py").write_text(
        'raise ImportError("blocked for test")\n', encoding="utf-8"
    )
    env = os.environ.copy()
    env["PYTHONPATH"] = str(blocker_dir)

    proc = subprocess.run(  # noqa: S603 — repo-local test invocation
        [
            sys.executable,
            str(BENCHMARKS_DIR / "export_hf_dataset.py"),
            "--results-dir",
            str(BENCHMARKS_DIR / "results"),
            "--out-dir",
            str(out_dir),
            "--require-parquet",
        ],
        env=env,
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode != 0
    assert json_path.read_text(encoding="utf-8") == sentinel


def test_hf_estimator_bounds_deeply_nested_gguf_arrays() -> None:
    est = _load_module("layerstream_hf_estimator_depth_test", BENCHMARKS_DIR / "hf_estimator.py")
    # Build a valid GGUF header with a scalar KV followed by 1,200 nested 1-element arrays.
    nested = bytearray()
    for _ in range(1200):
        nested.extend(struct.pack("<IQ", 9, 1))
    nested.extend(struct.pack("<IQ", 4, 1))
    nested.extend(struct.pack("<I", 42))
    payload = _build_synthetic_gguf(
        [
            ("general.architecture", 8, _gguf_str("llama")),
            ("evil.nested", 9, bytes(nested)),
        ]
    )

    class _FakeResp:
        def __enter__(self) -> _FakeResp:
            return self

        def __exit__(self, *_args: object) -> None:
            return None

        def read(self, n: int = -1) -> bytes:
            return payload[:n] if n >= 0 else payload

    with patch.object(est.urllib.request, "urlopen", return_value=_FakeResp()):
        meta = est._probe_remote_gguf_header("org/repo", "nested.gguf")
    assert meta["architecture"] == "llama"


def test_bench_colibri_ina3221_voltage_current_fallback(tmp_path: Path) -> None:
    colibri = _load_module("layerstream_bench_colibri_test", BENCHMARKS_DIR / "bench_colibri.py")
    hw = tmp_path / "hwmon0"
    hw.mkdir()
    (hw / "name").write_text("ina3221\n", encoding="utf-8")
    (hw / "in1_input").write_text("5000\n", encoding="utf-8")
    (hw / "curr1_input").write_text("2000\n", encoding="utf-8")

    with patch.object(colibri.Path, "glob", return_value=[hw]):
        watts = colibri.read_ina3221_watts()
    assert watts == pytest.approx(10.0)


def test_hf_compare_dry_run_supports_relative_workdir_and_labels_simulated(
    tmp_path: Path,
) -> None:
    env = os.environ.copy()
    env.update(
        {
            "DRY": "1",
            "W": "rel-work",
            "RUNNERS": "mesh-off",
            "WORKLOADS": "coexistence",
            "REPS": "1",
        }
    )
    bash_bin = shutil.which("bash")
    assert bash_bin is not None
    proc = subprocess.run(  # noqa: S603 — repo-local test invocation
        [bash_bin, str(BENCHMARKS_DIR / "hf-compare.sh")],
        cwd=tmp_path,
        env=env,
        capture_output=True,
        text=True,
        check=True,
    )
    assert "[DRY-RUN / SIMULATED]" in proc.stdout
    summary = json.loads((tmp_path / "rel-work/out/summary.json").read_text(encoding="utf-8"))
    assert len(summary) == 1
    assert summary[0]["simulated"] is True
    assert summary[0]["execution_mode"] == "dry_run"
    jsonl_lines = (
        (tmp_path / "rel-work/out/mesh-off/coexistence/results.jsonl")
        .read_text(encoding="utf-8")
        .splitlines()
    )
    assert jsonl_lines
    assert all(json.loads(line)["simulated"] is True for line in jsonl_lines)


def test_bench_llama_cpp_keeps_null_decode_and_consistent_total_interval(
    tmp_path: Path,
) -> None:
    fake_bin = tmp_path / "fake-llama"
    fake_bin.write_text(
        "#!/usr/bin/env bash\n"
        'if [ "${FAKE_FAIL:-0}" = "1" ]; then exit 1; fi\n'
        "cat >&2 <<'EOF'\n"
        "llama_perf_context_print:        load time =   2000.00 ms\n"
        "llama_perf_sampler_print:  sampling time =    12.00 ms /    16 runs   (    0.75 ms per token,  1333.33 tokens per second)\n"
        "llama_perf_context_print: prompt eval time =   1000.00 ms /    10 tokens (  100.00 ms per token,    10.00 tokens per second)\n"
        "llama_perf_context_print:        eval time =   3000.00 ms /    15 runs   (  200.00 ms per token,     5.00 tokens per second)\n"
        "EOF\n",
        encoding="utf-8",
    )
    fake_bin.chmod(0o755)
    model = tmp_path / "dummy.gguf"
    model.write_bytes(b"GGUF")

    ok_proc = subprocess.run(  # noqa: S603 — repo-local test invocation
        [
            sys.executable,
            str(BENCHMARKS_DIR / "bench_llama_cpp.py"),
            "--bin",
            str(fake_bin),
            "--model",
            str(model),
            "--workload",
            "open_ended",
        ],
        capture_output=True,
        text=True,
        check=True,
    )
    ok_rec = json.loads(ok_proc.stdout)[0]
    assert ok_rec["completion_tokens"] == 16
    assert ok_rec["decode_time_s"] == pytest.approx(3.0)
    assert ok_rec["total_time_s"] == pytest.approx(4.0)
    assert ok_rec["total_tok_per_s"] == pytest.approx(16.0 / 4.0, rel=1e-3)
    assert isinstance(ok_rec["wall_time_s"], float)

    fail_env = os.environ.copy()
    fail_env["FAKE_FAIL"] = "1"
    fail_proc = subprocess.run(  # noqa: S603 — repo-local test invocation
        [
            sys.executable,
            str(BENCHMARKS_DIR / "bench_llama_cpp.py"),
            "--bin",
            str(fake_bin),
            "--model",
            str(model),
            "--workload",
            "open_ended",
        ],
        env=fail_env,
        capture_output=True,
        text=True,
        check=True,
    )
    fail_rec = json.loads(fail_proc.stdout)[0]
    assert fail_rec["status"] == "error_rc_1"
    assert fail_rec["decode_time_s"] is None
    assert fail_rec["total_time_s"] is None
    assert fail_rec["total_tok_per_s"] is None
    assert isinstance(fail_rec["wall_time_s"], float)


@pytest.mark.skipif(
    not LIVE_ENABLED,
    reason="Set HF_LIVE_TESTS=1 to run live Hugging Face Hub tests ($0 extra cost)",
)
def test_live_hf_dataset_space_and_fit_estimator() -> None:
    # 1. Verify Dataset API is live & public
    ds_req = urllib.request.Request(
        "https://huggingface.co/api/datasets/kleinbem/layerstream-orin-nano-benchmarks",
        headers={"User-Agent": "layerstream-hf-test/0.6.3"},
    )
    with urllib.request.urlopen(ds_req, timeout=15) as resp:  # noqa: S310
        ds = json.loads(resp.read().decode("utf-8"))
    assert ds["id"] == "kleinbem/layerstream-orin-nano-benchmarks"

    # 2. Verify Space API is live, RUNNING on free cpu-basic ($0/hr), and exposing MCP schema
    sp_req = urllib.request.Request(
        "https://huggingface.co/api/spaces/kleinbem/layerstream-benchmarks",
        headers={"User-Agent": "layerstream-hf-test/0.6.3"},
    )
    with urllib.request.urlopen(sp_req, timeout=15) as resp:  # noqa: S310
        sp = json.loads(resp.read().decode("utf-8"))
    assert sp["id"] == "kleinbem/layerstream-benchmarks"
    runtime = sp.get("runtime", {})
    assert runtime.get("stage") in ("RUNNING", "BUILDING", "RUNNING_BUILDING")
    hw = runtime.get("hardware", {})
    assert hw.get("requested") in (None, "cpu-basic"), f"unexpected paid hardware: {hw}"
    if runtime.get("stage") == "RUNNING" and sp.get("sdk") == "gradio":
        mcp_req = urllib.request.Request(
            "https://kleinbem-layerstream-benchmarks.hf.space/gradio_api/mcp/schema",
            headers={"User-Agent": "layerstream-hf-test/0.6.3"},
        )
        with urllib.request.urlopen(mcp_req, timeout=15) as mcp_resp:  # noqa: S310
            schema = json.loads(mcp_resp.read().decode("utf-8"))
        joined = " ".join(schema.keys()) if isinstance(schema, dict) else json.dumps(schema)
        assert "estimate_hf_gguf_fit" in joined
        assert "recommend_edge_model" in joined
        assert "_build_pareto_charts" not in joined

    # 3. Live fit estimator against real HF repo + 256 KiB Range header probe (pure stdlib)
    est = _load_module("layerstream_hf_estimator_test", BENCHMARKS_DIR / "hf_estimator.py")
    md = est.estimate_hf_gguf_fit("kleinbem/Qwen3-4B-Edge-GGUF", 8.0, 1500.0)
    assert "Q4_K_M" in md
    assert "qwen3" in md
    assert "`GGUF`" not in md
    assert "imatrix" not in md.lower()
    assert "mmproj" not in md.lower()
