# ruff: noqa: S101
"""Unit and optional live integration tests for LayerStream Hugging Face tooling.

Offline tests run in CI on every PR with zero network calls.
Live Hugging Face Hub tests (using HF PRO's higher API rate limits and free
`cpu-basic` Space hosting — $0 extra charges) run when `HF_LIVE_TESTS=1`:

    HF_LIVE_TESTS=1 pytest benchmarks/tests/test_hf_tools.py -v
"""

from __future__ import annotations

import importlib.util
import json
import os
import struct
import subprocess
import sys
import urllib.request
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


def test_export_hf_dataset_normalizes_without_fabricated_versions(tmp_path: Path) -> None:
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


def test_hf_estimator_gguf_header_parser_and_hf_headers(monkeypatch: pytest.MonkeyPatch) -> None:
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


def test_hf_estimator_recommender_and_mocked_fit() -> None:
    est = _load_module("layerstream_hf_estimator_test", BENCHMARKS_DIR / "hf_estimator.py")

    rec = est.recommend_edge_model(8.0, "coding")
    assert "Recommended" in rec or "layerstream" in rec.lower()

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
        def __init__(self, payload: bytes) -> None:
            self._payload = payload

        def read(self) -> bytes:
            return self._payload

        def __enter__(self) -> _FakeResp:
            return self

        def __exit__(self, *_args: object) -> None:
            return None

    with (
        patch.object(urllib.request, "urlopen", return_value=_FakeResp(fake_tree)),
        patch.object(
            est,
            "_probe_remote_gguf_header",
            return_value={"architecture": "qwen3", "block_count": 36, "context_length": 40960},
        ),
    ):
        md = est.estimate_hf_gguf_fit("kleinbem/Qwen3-4B-Edge-GGUF", 8.0, 1500.0)
    assert "Q4_K_M" in md
    assert "qwen3" in md
    assert "`GGUF`" not in md
    assert "imatrix" not in md.lower()
    assert "mmproj" not in md.lower()


def test_mcp_server_benchmark_queries() -> None:
    pytest.importorskip("gradio")
    pytest.importorskip("pandas")
    pytest.importorskip("plotly")
    mcp = _load_module("layerstream_mcp_server_test", BENCHMARKS_DIR / "mcp_server.py")

    queried = mcp.query_benchmarks("14B", "layerstream-plugin", "code_edit", "round12_v063", 10)
    assert "14B" in queried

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
