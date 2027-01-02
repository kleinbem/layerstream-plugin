"""LayerStream Edge LLM Benchmarks & Live Hugging Face GGUF Fit Estimator.

Interactive Gradio 5 dashboard + native Model Context Protocol (MCP) server
backed by the bare-metal Jetson Orin Nano benchmark dataset
(`kleinbem/layerstream-orin-nano-benchmarks`).
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Any

import gradio as gr
import pandas as pd
import plotly.express as px
import plotly.graph_objects as go

_THIS_DIR = str(Path(__file__).resolve().parent)
if _THIS_DIR not in sys.path:
    sys.path.insert(0, _THIS_DIR)

from hf_estimator import (  # noqa: E402, F401 — re-exported for Gradio Space + MCP server
    KNOWN_QUANTS,
    SHARD_RE,
    _extract_quant,
    _hf_headers,
    _parse_gguf_header,
    _probe_remote_gguf_header,
    estimate_hf_gguf_fit,
    recommend_edge_model,
)

DATASET_REPO = "kleinbem/layerstream-orin-nano-benchmarks"
LOCAL_BENCHMARKS = Path(__file__).resolve().parent / "benchmarks.json"
REPO_BENCHMARKS = Path(__file__).resolve().parent / "hf-dataset/data/benchmarks.json"
ROUND_NUM_RE = re.compile(r"round(\d+)")
# Orin rows stay the default view; other hardware (e.g. the Colab G4 rows) is opt-in.
DEFAULT_HARDWARE_ID = "orin-nano-8gb-cuda"


def _load_records() -> list[dict[str, Any]]:
    for candidate in (LOCAL_BENCHMARKS, REPO_BENCHMARKS):
        if candidate.is_file():
            return json.loads(candidate.read_text(encoding="utf-8"))
    results_dir = Path(__file__).resolve().parent / "results"
    export_py = Path(__file__).resolve().parent / "export_hf_dataset.py"
    if results_dir.is_dir() and export_py.is_file():
        import importlib.util

        spec = importlib.util.spec_from_file_location("_ls_export_hf_dataset", export_py)
        if spec is not None and spec.loader is not None:
            mod = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(mod)
            return mod.collect_records(results_dir)
    try:
        from huggingface_hub import hf_hub_download

        path = hf_hub_download(
            repo_id=DATASET_REPO,
            filename="data/benchmarks.json",
            repo_type="dataset",
        )
        return json.loads(Path(path).read_text(encoding="utf-8"))
    except ImportError:
        return []
    except OSError:
        return []
    except ValueError:
        return []


RECORDS: list[dict[str, Any]] = _load_records()
DF = pd.DataFrame(RECORDS) if RECORDS else pd.DataFrame()
if not DF.empty and "round" in DF.columns:
    DF["round_num"] = (
        DF["round"]
        .fillna("")
        .astype(str)
        .map(lambda s: int(m.group(1)) if (m := ROUND_NUM_RE.search(s)) else 0)
    )


def _is_ok_series(df: pd.DataFrame) -> pd.Series:
    if "status" not in df.columns:
        return pd.Series(True, index=df.index)
    s = df["status"]
    return s.isna() | s.astype(str).str.strip().isin(["", "ok"])


def _row_status(row: pd.Series) -> str:
    raw = row.get("status")
    if pd.notna(raw) and str(raw).strip():
        return str(raw).strip()
    return "ok"


def _format_ttft(row: pd.Series) -> str:
    if pd.notna(row.get("ttft_s")):
        return f"{row['ttft_s']:.2f}"
    t1 = row.get("turn1_ttft_s")
    t2 = row.get("turn2_ttft_s")
    if pd.notna(t1) and pd.notna(t2):
        spd = row.get("ttft_speedup_x")
        spd_txt = f" ({spd:.2f}x)" if pd.notna(spd) else ""
        return f"{t1:.2f} → {t2:.2f}{spd_txt}"
    return "—"


def query_benchmarks(
    model_contains: str = "",
    engine: str = "all",
    workload: str = "all",
    round_name: str = "all",
    limit: int = 25,
    hardware_id: str = DEFAULT_HARDWARE_ID,
) -> str:
    """Query the LayerStream benchmark dataset (Jetson Orin Nano by default).

    Args:
        model_contains: Case-insensitive substring match on model filename (e.g. '14B', 'OLMoE', '32B').
        engine: Engine filter ('all', 'layerstream-plugin', 'llama.cpp', 'colibri', 'airllm', 'hf-accelerate').
        workload: Workload filter ('all', 'code_edit', 'open_ended', 'prompt_heavy', 'multi_turn_prefix_reuse').
        round_name: Round filter ('all' or e.g. 'round12_v063', 'round11_v061').
        limit: Maximum rows to return (1..100).
        hardware_id: Hardware filter ('all', 'orin-nano-8gb-cuda', 'colab-g4-rtx-pro-6000-96gb-cuda').

    Returns:
        Markdown table of matching benchmark rows sorted by decode_tok_per_s descending.
    """
    if DF.empty:
        return "Benchmark dataset is empty."

    sub = _filter_df(model_contains, engine, workload, round_name, hardware_id)
    if sub.empty:
        return "No benchmark rows matched the requested filters."

    total_matches = len(sub)
    sub = sub.copy()
    sub["_ok_rank"] = _is_ok_series(sub).astype(int)
    sort_cols = ["_ok_rank", "decode_tok_per_s"]
    asc = [False, False]
    if "ttft_speedup_x" in sub.columns:
        sort_cols.append("ttft_speedup_x")
        asc.append(False)
    sub = sub.sort_values(by=sort_cols, ascending=asc, na_position="last").head(
        max(1, min(int(limit), 100))
    )
    lines = [
        f"Found **{total_matches}** matching rows (showing top {len(sub)}):\n",
        "| Round | Engine | Model | Mode | Status | Workload | Decode (`tok/s`) | TTFT (s) | Peak RSS (MiB) | Swap Δ | `J/tok` |",
        "|---|---|---|---|---|---|---:|---:|---:|---:|---:|",
    ]
    for _, r in sub.iterrows():
        status_val = _row_status(r)
        dec = (
            f"{r['decode_tok_per_s']:.3f}"
            if status_val == "ok" and pd.notna(r.get("decode_tok_per_s"))
            else "—"
        )
        ttft = _format_ttft(r)
        rss = f"{r['peak_rss_mib']:.0f}" if pd.notna(r.get("peak_rss_mib")) else "—"
        swp = f"{r['swap_delta_mib']:+.1f}" if pd.notna(r.get("swap_delta_mib")) else "—"
        jpt = f"{r['joules_per_tok']:.2f}" if pd.notna(r.get("joules_per_tok")) else "—"
        mode_val = r.get("mode") if pd.notna(r.get("mode")) and str(r.get("mode")) else "—"
        lines.append(
            f"| `{r.get('round', '')}` | `{r.get('engine', '')}` | `{r.get('model', '')}` | "
            f"`{mode_val}` | `{status_val}` | `{r.get('workload', '')}` | "
            f"**{dec}** | {ttft} | {rss} | {swp} | {jpt} |"
        )
    return "\n".join(lines)


def compare_round_progression(
    model_contains: str = "Qwen2.5-14B",
    workload: str = "code_edit",
    hardware_id: str = DEFAULT_HARDWARE_ID,
) -> str:
    """Compare best layerstream-plugin decode throughput and energy across rounds R2..R12.

    Args:
        model_contains: Substring matching the model (e.g. 'Qwen2.5-14B', 'OLMoE', 'Qwen2.5-32B', 'Qwen3-30B').
        workload: Workload name ('code_edit', 'open_ended', or 'prompt_heavy').
        hardware_id: Hardware filter ('all', 'orin-nano-8gb-cuda', 'colab-g4-rtx-pro-6000-96gb-cuda').

    Returns:
        Markdown table showing peak throughput per round from earliest to Round 12 (0.6.2).
    """
    if DF.empty:
        return "Benchmark dataset is empty."
    sub = _filter_df(model_contains, "layerstream-plugin", workload, "all", hardware_id)
    sub = sub[_is_ok_series(sub) & sub["decode_tok_per_s"].notna()]
    if sub.empty:
        return (
            f"No `layerstream-plugin` rows for model `{model_contains}` and workload `{workload}`."
        )

    best_per_round = (
        sub.sort_values("decode_tok_per_s", ascending=False)
        .groupby("round", as_index=False)
        .first()
        .sort_values("round_num")
    )
    lines = [
        f"### Round-over-Round Progression: `{model_contains}` (`{workload}`)\n",
        "| Round | Version | Mode | Decode (`tok/s`) | Peak RSS (MiB) | `J/tok` |",
        "|---|---|---|---:|---:|---:|",
    ]
    for _, r in best_per_round.iterrows():
        rss = f"{r['peak_rss_mib']:.0f}" if pd.notna(r.get("peak_rss_mib")) else "—"
        jpt = f"{r['joules_per_tok']:.2f}" if pd.notna(r.get("joules_per_tok")) else "—"
        ver = r.get("engine_version") or "—"
        lines.append(
            f"| `{r['round']}` | `{ver}` | `{r.get('mode', '')}` | "
            f"**{r['decode_tok_per_s']:.3f}** | {rss} | {jpt} |"
        )
    return "\n".join(lines)


def _filter_df(
    model_contains: str = "",
    engine: str = "all",
    workload: str = "all",
    round_name: str = "all",
    hardware_id: str = DEFAULT_HARDWARE_ID,
) -> pd.DataFrame:
    if DF.empty:
        return DF
    sub = DF
    if hardware_id and hardware_id != "all" and "hardware_id" in sub.columns:
        sub = sub[sub["hardware_id"].fillna("").astype(str) == hardware_id]
    if model_contains.strip():
        needle = model_contains.strip().lower()
        sub = sub[sub["model"].fillna("").astype(str).str.lower().str.contains(needle, regex=False)]
    if engine and engine != "all":
        norm_engine = "hf-accelerate" if engine == "accelerate" else engine
        sub = sub[sub["engine"].fillna("").astype(str) == norm_engine]
    if workload and workload != "all":
        sub = sub[sub["workload"].fillna("").astype(str) == workload]
    if round_name and round_name != "all":
        sub = sub[sub["round"].fillna("").astype(str) == round_name]
    return sub


def _build_pareto_charts(
    model_contains: str,
    engine: str,
    workload: str,
    round_name: str,
    hardware_id: str = DEFAULT_HARDWARE_ID,
) -> tuple[go.Figure, go.Figure, go.Figure]:
    sub = _filter_df(model_contains, engine, workload, round_name, hardware_id)
    ok_sub = sub[_is_ok_series(sub)] if not sub.empty else sub
    valid = ok_sub[ok_sub["decode_tok_per_s"].notna()] if not ok_sub.empty else ok_sub

    if (
        valid.empty
        and not ok_sub.empty
        and "turn2_ttft_s" in ok_sub.columns
        and ok_sub["turn2_ttft_s"].notna().any()
    ):
        mt = ok_sub[ok_sub["turn2_ttft_s"].notna()].sort_values("round_num")
        melted = mt.melt(
            id_vars=[c for c in ("round", "model", "mode", "ttft_speedup_x") if c in mt.columns],
            value_vars=[c for c in ("turn1_ttft_s", "turn2_ttft_s") if c in mt.columns],
            var_name="turn",
            value_name="ttft_seconds",
        )
        fig_ttft = px.bar(
            melted,
            x="round",
            y="ttft_seconds",
            color="turn",
            barmode="group",
            hover_data=[c for c in ("model", "mode", "ttft_speedup_x") if c in melted.columns],
            title="Multi-Turn KV Prefix Reuse: Turn 1 vs. Turn 2 TTFT (s)",
            labels={"round": "Benchmark Round", "ttft_seconds": "TTFT (s)"},
        )
        fig_speedup = px.bar(
            mt,
            x="round",
            y="ttft_speedup_x",
            color="model",
            hover_data=[c for c in ("mode", "turn1_ttft_s", "turn2_ttft_s") if c in mt.columns],
            title="Multi-Turn Prefix Reuse TTFT Speedup (x)",
            labels={"round": "Benchmark Round", "ttft_speedup_x": "TTFT Speedup (x)"},
        )
        fig_mt_prog = px.line(
            mt,
            x="round",
            y="turn2_ttft_s",
            color="model",
            markers=True,
            hover_data=[c for c in ("mode", "turn1_ttft_s", "ttft_speedup_x") if c in mt.columns],
            title="Round-over-Round Turn-2 TTFT (s, lower is better)",
            labels={"round": "Benchmark Round", "turn2_ttft_s": "Turn-2 TTFT (s)"},
        )
        return fig_ttft, fig_speedup, fig_mt_prog

    if valid.empty:
        empty = go.Figure()
        empty.update_layout(title="No matching numeric benchmark rows")
        return empty, empty, empty

    fig_rss = px.scatter(
        valid,
        x="peak_rss_mib",
        y="decode_tok_per_s",
        color="engine",
        symbol="workload",
        hover_data=[
            "round",
            "model",
            "mode",
            "ttft_s",
            "swap_delta_mib",
            "joules_per_tok",
        ],
        title="Throughput (tok/s) vs. Peak RSS (MiB)",
        labels={"peak_rss_mib": "Peak RSS (MiB)", "decode_tok_per_s": "Decode (tok/s)"},
    )
    fig_rss.update_traces(marker={"size": 10})

    energy_df = valid[valid["joules_per_tok"].notna()]
    if energy_df.empty:
        fig_energy = go.Figure()
        fig_energy.update_layout(title="No INA3221 energy rows in current filter")
    else:
        fig_energy = px.scatter(
            energy_df,
            x="joules_per_tok",
            y="decode_tok_per_s",
            color="model",
            symbol="engine",
            hover_data=["round", "mode", "workload", "avg_watts", "peak_rss_mib"],
            title="Energy Efficiency: Throughput (tok/s) vs. Gross Joules/Token (lower J/tok is better)",
            labels={
                "joules_per_tok": "Gross Energy (J/tok)",
                "decode_tok_per_s": "Decode (tok/s)",
            },
        )
        fig_energy.update_traces(marker={"size": 10})

    ls_df = valid[valid["engine"] == "layerstream-plugin"]
    if ls_df.empty:
        fig_prog = go.Figure()
        fig_prog.update_layout(title="Select layerstream-plugin to view round progression")
    else:
        prog = (
            ls_df.sort_values("decode_tok_per_s", ascending=False)
            .groupby(["round_num", "round", "model"], as_index=False)
            .first()
            .sort_values("round_num")
        )
        fig_prog = px.line(
            prog,
            x="round",
            y="decode_tok_per_s",
            color="model",
            markers=True,
            hover_data=["mode", "engine_version", "peak_rss_mib", "joules_per_tok"],
            title="Round-over-Round Peak Decode Throughput (R2 → R12, 0.6.2)",
            labels={
                "round": "Benchmark Round",
                "decode_tok_per_s": "Peak Decode (tok/s)",
            },
        )

    return fig_rss, fig_energy, fig_prog


def _explorer_table(
    model_contains: str,
    engine: str,
    workload: str,
    round_name: str,
    hardware_id: str = DEFAULT_HARDWARE_ID,
) -> pd.DataFrame:
    sub = _filter_df(model_contains, engine, workload, round_name, hardware_id)
    cols = [
        "round",
        "engine",
        "engine_version",
        "model",
        "workload",
        "mode",
        "status",
        "decode_tok_per_s",
        "ttft_s",
        "turn1_ttft_s",
        "turn2_ttft_s",
        "ttft_speedup_x",
        "peak_rss_mib",
        "swap_delta_mib",
        "joules_per_tok",
    ]
    present = [c for c in cols if c in sub.columns]
    if sub.empty:
        return pd.DataFrame(columns=present)
    return sub[present].sort_values(by="decode_tok_per_s", ascending=False, na_position="last")


def build_app() -> gr.Blocks:
    engines = ["all"] + (
        sorted(DF["engine"].dropna().astype(str).unique().tolist()) if not DF.empty else []
    )
    workloads = ["all"] + (
        sorted(DF["workload"].dropna().astype(str).unique().tolist()) if not DF.empty else []
    )
    hardware_ids = ["all"] + (
        sorted(DF["hardware_id"].dropna().astype(str).unique().tolist())
        if not DF.empty and "hardware_id" in DF.columns
        else []
    )
    rounds = ["all"] + (
        sorted(DF["round"].dropna().astype(str).unique().tolist(), reverse=True)
        if not DF.empty
        else []
    )

    with gr.Blocks(
        title="LayerStream Edge LLM Benchmarks & GGUF Fit MCP", theme=gr.themes.Soft()
    ) as demo:
        gr.Markdown(
            f"# ⚡ LayerStream Edge LLM Benchmarks & Live HF GGUF Fit Estimator\n"
            f"Backed by **{len(_filter_df())} bare-metal runs** on an **8 GB NVIDIA Jetson Orin Nano** "
            f"([`{DATASET_REPO}`](https://huggingface.co/datasets/{DATASET_REPO})) · "
            f"**Latest release:** [`v0.7.0`](https://github.com/kleinbem/layerstream-plugin/releases/tag/v0.7.0) · "
            f"**Round 12 (`0.6.2`, `round12_v063`) Records:** `OLMoE-1B-7B` **15.08 tok/s** (`1.04 J/tok`), "
            f"`Qwen2.5-14B` **4.87 tok/s** (`3.49 J/tok`), `Qwen3-30B-A3B` **1.66 tok/s**, "
            f"`Qwen2.5-32B` **1.59 tok/s** (`0 MiB` swap) · **Native MCP Server enabled**."
        )

        with gr.Tabs():
            with gr.Tab("1. Pareto & Round Progression"):
                with gr.Row():
                    f_model = gr.Textbox(
                        label="Model Filter", placeholder="e.g. 14B, OLMoE, 32B, Qwen3"
                    )
                    f_engine = gr.Dropdown(choices=engines, value="all", label="Engine")
                    f_workload = gr.Dropdown(choices=workloads, value="all", label="Workload")
                    f_round = gr.Dropdown(choices=rounds, value="all", label="Round")
                    f_hw = gr.Dropdown(
                        choices=hardware_ids,
                        value=DEFAULT_HARDWARE_ID,
                        label="Hardware",
                    )
                p_rss = gr.Plot(label="Throughput vs. Peak RSS")
                with gr.Row():
                    p_energy = gr.Plot(label="Energy Efficiency (J/tok)")
                    p_prog = gr.Plot(label="Round Progression (R2 → R12)")
                for ctrl in (f_model, f_engine, f_workload, f_round, f_hw):
                    ctrl.change(
                        _build_pareto_charts,
                        inputs=[f_model, f_engine, f_workload, f_round, f_hw],
                        outputs=[p_rss, p_energy, p_prog],
                        api_name=False,
                    )
                demo.load(
                    _build_pareto_charts,
                    inputs=[f_model, f_engine, f_workload, f_round, f_hw],
                    outputs=[p_rss, p_energy, p_prog],
                    api_name=False,
                )

            with gr.Tab("2. Live HF GGUF Fit Estimator (MCP Tool)"):
                gr.Markdown(
                    "Paste **any public Hugging Face GGUF repository** — inspects the Hub tree and "
                    "probes the first 256 KiB GGUF header via HTTP Range (zero multi-GB download)."
                )
                with gr.Row():
                    g_repo = gr.Textbox(
                        label="Hugging Face GGUF Repo",
                        value="Qwen/Qwen2.5-14B-Instruct-GGUF",
                    )
                    g_vram = gr.Slider(4, 64, value=8, step=1, label="GPU VRAM / Unified RAM (GiB)")
                    g_nvme = gr.Slider(
                        500, 7000, value=2800, step=100, label="NVMe Read BW (MiB/s)"
                    )
                with gr.Row():
                    g_unified = gr.Checkbox(
                        value=True, label="Unified Memory (Jetson / Apple Silicon)"
                    )
                    g_qfilter = gr.Textbox(
                        label="Quant Filter (optional)", placeholder="e.g. Q4_K_M"
                    )
                    g_btn = gr.Button("Inspect & Estimate", variant="primary")
                gr.Examples(
                    examples=[
                        ["Qwen/Qwen2.5-14B-Instruct-GGUF", 8, 2800, True, ""],
                        ["allenai/OLMoE-1B-7B-0125-Instruct-GGUF", 8, 2800, True, ""],
                        ["unsloth/Qwen3-30B-A3B-GGUF", 8, 2800, True, "Q4_K"],
                        ["Qwen/Qwen2.5-32B-Instruct-GGUF", 12, 3500, False, "Q4_K"],
                    ],
                    inputs=[g_repo, g_vram, g_nvme, g_unified, g_qfilter],
                )
                g_out = gr.Markdown()
                g_btn.click(
                    estimate_hf_gguf_fit,
                    inputs=[g_repo, g_vram, g_nvme, g_unified, g_qfilter],
                    outputs=g_out,
                    api_name="estimate_hf_gguf_fit",
                )

            with gr.Tab("3. Edge Model Recommender (MCP Tool)"):
                with gr.Row():
                    r_vram = gr.Slider(
                        4, 32, value=8, step=2, label="Target VRAM / Unified RAM (GiB)"
                    )
                    r_use = gr.Radio(
                        choices=["coding", "chat", "reasoning", "low_power"],
                        value="coding",
                        label="Primary Use Case",
                    )
                    r_btn = gr.Button("Recommend", variant="primary")
                r_out = gr.Markdown(value=recommend_edge_model(8.0, "coding"))
                r_btn.click(
                    recommend_edge_model,
                    inputs=[r_vram, r_use],
                    outputs=r_out,
                    api_name="recommend_edge_model",
                )

            with gr.Tab("4. Data Explorer, Data Studio SQL & MCP Setup"):
                with gr.Row():
                    q_model = gr.Textbox(label="Model Filter", placeholder="e.g. 14B")
                    q_engine = gr.Dropdown(choices=engines, value="all", label="Engine")
                    q_work = gr.Dropdown(choices=workloads, value="all", label="Workload")
                    q_round = gr.Dropdown(choices=rounds, value="all", label="Round")
                    q_hw = gr.Dropdown(
                        choices=hardware_ids,
                        value=DEFAULT_HARDWARE_ID,
                        label="Hardware",
                    )
                    q_limit = gr.Slider(5, 100, value=25, step=5, label="Limit")
                q_btn = gr.Button("Run Query (MCP Tool)", variant="primary")
                q_md = gr.Markdown()
                q_btn.click(
                    query_benchmarks,
                    inputs=[q_model, q_engine, q_work, q_round, q_limit, q_hw],
                    outputs=q_md,
                    api_name="query_benchmarks",
                )

                with gr.Row():
                    p_m = gr.Textbox(label="Progression Model", value="Qwen2.5-14B")
                    p_w = gr.Dropdown(
                        choices=["code_edit", "open_ended", "prompt_heavy"],
                        value="code_edit",
                        label="Workload",
                    )
                    p_btn = gr.Button("Compare Rounds (MCP Tool)")
                p_md = gr.Markdown()
                p_btn.click(
                    compare_round_progression,
                    inputs=[p_m, p_w, q_hw],
                    outputs=p_md,
                    api_name="compare_round_progression",
                )

                gr.DataFrame(
                    value=_explorer_table("", "all", "all", "round12_v063"),
                    label="Round 12 (0.6.2, round12_v063) Snapshot",
                )
                gr.Markdown(
                    """### Connect Your AI Agent via MCP
Add this to Claude Code, Cursor, VS Code, or Zed:
```json
{
  "mcpServers": {
    "layerstream-benchmarks": {
      "url": "https://kleinbem-layerstream-benchmarks.hf.space/gradio_api/mcp/sse"
    }
  }
}
```

### Run Live SQL in Hugging Face Data Studio / DuckDB
```sql
SELECT round, engine, model, workload,
       ROUND(decode_tok_per_s, 3) AS tok_s,
       ROUND(peak_rss_mib, 0) AS rss_mib,
       ROUND(joules_per_tok, 2) AS j_per_tok
FROM 'hf://datasets/kleinbem/layerstream-orin-nano-benchmarks/data/train-00000-of-00001.parquet'
WHERE round = 'round12_v063'
ORDER BY decode_tok_per_s DESC;
```"""
                )

    return demo


if __name__ == "__main__":
    app = build_app()
    app.launch(mcp_server=True)
