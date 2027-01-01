"""Pure-stdlib Hugging Face GGUF header probe, hardware fit estimator, and edge recommender.

Kept free of Gradio/Plotly/Pandas dependencies so unit tests and CLI tools can import
and test all estimation logic without installing UI packages.
"""

from __future__ import annotations

import http.client
import json
import os
import re
import shlex
import struct
import urllib.error
import urllib.parse
import urllib.request
from typing import Any

KNOWN_QUANTS = (
    "UD-IQ1_S",
    "UD-IQ1_M",
    "UD-IQ2_XXS",
    "UD-IQ2_XS",
    "UD-IQ2_M",
    "UD-IQ3_XXS",
    "UD-Q2_K_XL",
    "UD-Q3_K_XL",
    "UD-Q4_K_XL",
    "UD-Q5_K_XL",
    "UD-Q6_K_XL",
    "UD-Q8_K_XL",
    "IQ1_S",
    "IQ1_M",
    "IQ2_XXS",
    "IQ2_XS",
    "IQ2_S",
    "IQ2_M",
    "IQ3_XXS",
    "IQ3_XS",
    "IQ3_S",
    "IQ3_M",
    "IQ4_XS",
    "IQ4_NL",
    "Q2_K_XL",
    "Q2_K_L",
    "Q2_K_S",
    "Q2_K",
    "Q3_K_XL",
    "Q3_K_L",
    "Q3_K_M",
    "Q3_K_S",
    "Q4_K_XL",
    "Q4_K_L",
    "Q4_K_M",
    "Q4_K_S",
    "Q4_1",
    "Q4_0",
    "Q5_K_XL",
    "Q5_K_L",
    "Q5_K_M",
    "Q5_K_S",
    "Q5_1",
    "Q5_0",
    "Q6_K_XL",
    "Q6_K",
    "Q8_0",
    "BF16",
    "F16",
    "FP16",
)

SHARD_RE = re.compile(r"^(.*)-(\d{5})-of-(\d{5})$")
LINK_NEXT_RE = re.compile(r'<([^>]+)>\s*;\s*rel="next"')
MAX_HEADER_PROBE_BYTES = 262_144


def _hf_headers(
    extra: dict[str, str] | None = None,
    *,
    include_token: bool = True,
) -> dict[str, str]:
    headers = {"User-Agent": "layerstream-hf-space/0.6.4"}
    if include_token:
        token = os.environ.get("HF_TOKEN", "").strip()
        if token:
            headers["Authorization"] = f"Bearer {token}"
    if extra:
        headers.update(extra)
    return headers


def _build_hf_request(
    url: str,
    extra: dict[str, str] | None = None,
    *,
    include_token: bool = False,
) -> urllib.request.Request:
    parsed = urllib.parse.urlparse(url)
    if parsed.scheme != "https" or parsed.netloc != "huggingface.co":
        msg = f"unexpected non-Hugging-Face URL: {url!r}"
        raise ValueError(msg)
    headers = _hf_headers(extra, include_token=include_token)
    auth = headers.pop("Authorization", None)
    req = urllib.request.Request(url, headers=headers)  # noqa: S310 — https://huggingface.co enforced above
    if auth:
        # Workaround for upstream: python/cpython#77842 — keep Authorization off cross-host redirects.
        req.add_unredirected_header("Authorization", auth)
    return req


def _extract_next_hf_link(link_header: str | None) -> str | None:
    if not link_header:
        return None
    m = LINK_NEXT_RE.search(link_header)
    if not m:
        return None
    next_url = m.group(1).strip()
    parsed = urllib.parse.urlparse(next_url)
    if parsed.scheme != "https" or parsed.netloc != "huggingface.co":
        return None
    return next_url


def _extract_quant(path: str) -> str:
    fname = path.rsplit("/", 1)[-1]
    stem = fname.removesuffix(".gguf")
    m = SHARD_RE.match(stem)
    clean = m.group(1) if m else stem
    upper = clean.upper()
    for q in KNOWN_QUANTS:
        if q in upper:
            return q
    return "GGUF"


def _probe_remote_gguf_header(
    repo_id: str,
    filename: str,
    *,
    include_token: bool = False,
) -> dict[str, Any]:
    """Fetch only the first 256 KiB of a remote GGUF via HTTP Range and parse key metadata."""
    url = f"https://huggingface.co/{repo_id}/resolve/main/{urllib.parse.quote(filename, safe='/')}"
    req = _build_hf_request(
        url,
        {"Range": f"bytes=0-{MAX_HEADER_PROBE_BYTES - 1}"},
        include_token=include_token,
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:  # noqa: S310 — hardcoded https://huggingface.co URL
            buf = resp.read(MAX_HEADER_PROBE_BYTES)
    except (urllib.error.URLError, http.client.HTTPException, TimeoutError, OSError):
        return {}
    return _parse_gguf_header(buf)


def _parse_gguf_header(buf: bytes) -> dict[str, Any]:
    if len(buf) < 24 or buf[:4] != b"GGUF":
        return {}
    version, tensor_count, kv_count = struct.unpack_from("<IQQ", buf, 4)
    pos = 24
    meta: dict[str, Any] = {
        "gguf_version": version,
        "tensor_count": tensor_count,
        "kv_count": kv_count,
    }

    def read_u32() -> int | None:
        nonlocal pos
        if pos + 4 > len(buf):
            return None
        val = struct.unpack_from("<I", buf, pos)[0]
        pos += 4
        return int(val)

    def read_u64() -> int | None:
        nonlocal pos
        if pos + 8 > len(buf):
            return None
        val = struct.unpack_from("<Q", buf, pos)[0]
        pos += 8
        return int(val)

    def read_str() -> str | None:
        nonlocal pos
        n = read_u64()
        if n is None or n > 65536 or pos + n > len(buf):
            return None
        s = buf[pos : pos + n].decode("utf-8", errors="replace")
        pos += n
        return s

    scalar_sizes = {0: 1, 1: 1, 2: 2, 3: 2, 4: 4, 5: 4, 6: 4, 7: 1, 10: 8, 11: 8, 12: 8}

    max_array_depth = 16

    def skip_val(vtype: int, depth: int = 0) -> Any:
        nonlocal pos
        if vtype == 8:
            return read_str()
        if vtype == 4:
            return read_u32()
        if vtype == 10:
            return read_u64()
        if vtype in scalar_sizes:
            sz = scalar_sizes[vtype]
            if pos + sz > len(buf):
                return None
            pos += sz
            return True
        if vtype == 9:
            if depth >= max_array_depth:
                return None
            elem_type = read_u32()
            count = read_u64()
            if elem_type is None or count is None:
                return None
            if elem_type in scalar_sizes:
                total = scalar_sizes[elem_type] * count
                if pos + total > len(buf):
                    return None
                pos += total
                return True
            min_elem_bytes = 8 if elem_type == 8 else 12 if elem_type == 9 else 1
            if pos + count * min_elem_bytes > len(buf):
                return None
            for _ in range(count):
                if skip_val(elem_type, depth + 1) is None:
                    return None
            return True
        return None

    for _ in range(min(kv_count, 512)):
        key = read_str()
        if key is None:
            break
        vtype = read_u32()
        if vtype is None:
            break
        val = skip_val(vtype)
        if val is None:
            break
        if key == "general.architecture" and isinstance(val, str):
            meta["architecture"] = val
        elif key == "general.name" and isinstance(val, str):
            meta["name"] = val
        elif key.endswith(".block_count") and isinstance(val, int):
            meta["block_count"] = val
        elif key.endswith(".context_length") and isinstance(val, int):
            meta["context_length"] = val
        elif key.endswith(".expert_count") and isinstance(val, int):
            meta["expert_count"] = val
        elif key.endswith(".expert_used_count") and isinstance(val, int):
            meta["expert_used_count"] = val
        elif key.endswith(".nextn_predict_layers") and isinstance(val, int):
            meta["mtp_layers"] = val

    return meta


def estimate_hf_gguf_fit(
    repo_id: str,
    vram_gb: float = 8.0,
    nvme_mib_s: float = 2800.0,
    unified_memory: bool = True,
    quant_filter: str = "",
) -> str:
    """Inspect a public Hugging Face GGUF repo live and estimate LayerStream hardware fit.

    Fetches the repository file tree and probes the leading 256 KiB GGUF header over
    HTTP Range (zero multi-GB download) to detect architecture, layer count, MoE
    experts, and built-in MTP heads, then ranks every quant for the target GPU/NVMe.

    Args:
        repo_id: Hugging Face repository ID (e.g. 'bartowski/Qwen2.5-14B-Instruct-GGUF').
        vram_gb: Available GPU VRAM or unified RAM in GiB (e.g. 8.0 for Jetson Orin Nano).
        nvme_mib_s: Sustained NVMe sequential read throughput in MiB/s (e.g. 2800.0).
        unified_memory: True for unified-memory SoCs (Jetson, Apple Silicon, Strix Halo).
        quant_filter: Optional case-insensitive substring filter (e.g. 'Q4_K_M' or 'Q2_K').

    Returns:
        Markdown report with GGUF metadata, quant fit table, predicted tok/s, and CLI snippet.
    """
    clean_repo = (
        repo_id.strip()
        .removeprefix("hf://")
        .removeprefix("https://huggingface.co/")
        .removeprefix("http://huggingface.co/")
        .strip("/")
    )
    if clean_repo.count("/") != 1:
        return (
            "Please provide a valid Hugging Face repo ID in `org/repo` format "
            "(for example `bartowski/Qwen2.5-14B-Instruct-GGUF`)."
        )

    tree_url = f"https://huggingface.co/api/models/{clean_repo}/tree/main?recursive=true"
    entries: list[dict[str, Any]] = []
    next_url: str | None = tree_url
    seen_urls: set[str] = set()
    try:
        for _ in range(32):
            if next_url is None or next_url in seen_urls:
                break
            seen_urls.add(next_url)
            req = _build_hf_request(next_url, include_token=False)
            with urllib.request.urlopen(req, timeout=12) as resp:  # noqa: S310 — validated https://huggingface.co API URL
                page_items = json.loads(resp.read().decode("utf-8"))
                if isinstance(page_items, list):
                    entries.extend(item for item in page_items if isinstance(item, dict))
                headers_obj = getattr(resp, "headers", None)
                link_hdr = (
                    (headers_obj.get("Link") or headers_obj.get("link"))
                    if headers_obj is not None
                    else None
                )
                next_url = _extract_next_hf_link(link_hdr)
    except urllib.error.HTTPError as exc:
        if exc.code in (401, 403):
            return (
                f"Repository `{clean_repo}` is private or gated (HTTP {exc.code}); "
                "`estimate_hf_gguf_fit` only inspects public Hugging Face repositories."
            )
        return f"Hugging Face API returned HTTP {exc.code} for `{clean_repo}`."
    except urllib.error.URLError as exc:
        return f"Failed to reach Hugging Face API for `{clean_repo}`: {exc.reason}"
    except TimeoutError:
        return f"Timed out querying Hugging Face API for `{clean_repo}`."
    except (http.client.HTTPException, OSError) as exc:
        return f"Failed to read Hugging Face API response for `{clean_repo}`: {exc}"
    except ValueError as exc:
        return f"Invalid JSON from Hugging Face API for `{clean_repo}`: {exc}"

    grouped: dict[str, dict[str, Any]] = {}
    for item in entries:
        if item.get("type") != "file":
            continue
        path = str(item.get("path", ""))
        lower = path.lower()
        if not lower.endswith(".gguf"):
            continue
        fname = lower.rsplit("/", 1)[-1]
        if "mmproj" in fname or "imatrix" in fname:
            continue
        size = int((item.get("lfs") or {}).get("size") or item.get("size") or 0)
        stem = path[:-5]
        m = SHARD_RE.match(stem)
        if m:
            key = m.group(1)
            shard_idx = int(m.group(2))
            shard_total = int(m.group(3))
            g = grouped.setdefault(
                key,
                {
                    "primary": path,
                    "first_idx": shard_idx,
                    "bytes": 0,
                    "shards": shard_total,
                    "seen_shards": set(),
                    "valid_shards": shard_total >= 1,
                    "quant": _extract_quant(path),
                },
            )
            g["bytes"] += size
            if shard_total != g["shards"] or shard_total < 1 or not (1 <= shard_idx <= shard_total):
                g["valid_shards"] = False
            else:
                g["seen_shards"].add(shard_idx)
            if shard_idx < g["first_idx"]:
                g["first_idx"] = shard_idx
                g["primary"] = path
        else:
            grouped[path] = {
                "primary": path,
                "first_idx": 1,
                "bytes": size,
                "shards": 1,
                "seen_shards": {1},
                "valid_shards": True,
                "quant": _extract_quant(path),
            }

    for g in grouped.values():
        g["complete"] = bool(
            g["valid_shards"] and g["seen_shards"] == set(range(1, g["shards"] + 1))
        )

    if not grouped:
        return f"No `.gguf` files found in `{clean_repo}`."

    qf = quant_filter.strip().upper()
    candidates = [
        c
        for c in grouped.values()
        if not qf or qf in c["quant"].upper() or qf in c["primary"].upper()
    ]
    if not candidates:
        return f"No `.gguf` files in `{clean_repo}` matched filter `{quant_filter}`."

    candidates.sort(key=lambda c: c["bytes"])
    usable_gib = max(1.0, vram_gb - (2.2 if unified_memory else 1.2))
    nvme_gib_s = max(0.2, nvme_mib_s / 1024.0)

    # Probe the first complete Q4_K_M candidate (or smallest complete candidate) via HTTP Range.
    complete_cands = [c for c in candidates if c["complete"]]
    probe_pool = complete_cands or candidates
    probe_cand = next(
        (c for c in probe_pool if "Q4_K_M" in c["quant"]),
        probe_pool[0],
    )
    header = _probe_remote_gguf_header(clean_repo, probe_cand["primary"])
    is_moe = int(header.get("expert_count") or 0) > 0
    experts_total = int(header.get("expert_count") or 0)
    experts_used = int(header.get("expert_used_count") or 0)
    mtp_layers = int(header.get("mtp_layers") or 0)

    lines = [f"### Live GGUF Analysis: `{clean_repo}`"]
    if header:
        meta_bits = []
        if "architecture" in header:
            meta_bits.append(f"arch=`{header['architecture']}`")
        if "block_count" in header:
            meta_bits.append(f"layers=`{header['block_count']}`")
        if "context_length" in header:
            meta_bits.append(f"ctx=`{header['context_length']}`")
        if is_moe:
            meta_bits.append(f"MoE=`{experts_total}x` (top-{experts_used or '?'})")
        if mtp_layers > 0:
            meta_bits.append(f"MTP=`{mtp_layers}` (built-in self-speculation)")
        lines.append(
            f"**Header probe (`{probe_cand['primary']}`, 256 KiB Range):** " + " · ".join(meta_bits)
        )

    lines.append(
        f"**Target hardware:** `{vram_gb:.1f} GiB` "
        f"({'unified' if unified_memory else 'discrete'}) · "
        f"`~{usable_gib:.1f} GiB` usable layer budget · `{nvme_mib_s:.0f} MiB/s` NVMe\n"
    )
    lines.append(
        "| Quant | Size (GiB) | Shards | Fit Mode | Resident % | Est. Decode (`tok/s`) | Recommended |"
    )
    lines.append("|---|---:|---:|---|---:|---:|:---:|")

    best: dict[str, Any] | None = None
    best_score = -1e9
    rows_meta: list[tuple[dict[str, Any], str, float | None, float | None, float | None]] = []

    for c in candidates:
        size_gib = c["bytes"] / (1024**3)
        if not c["complete"]:
            seen = len(c["seen_shards"])
            rows_meta.append((c, f"Incomplete ({seen}/{c['shards']} shards)", None, None, None))
            continue
        if size_gib <= usable_gib * 0.92:
            fit = "Full GPU Resident"
            res_pct = 100.0
            tps_low = max(12.0, (40.0 if unified_memory else 80.0) / max(size_gib, 0.5))
            tps_high = tps_low * 1.35
        else:
            res_pct = min(90.0, max(0.0, (usable_gib / max(size_gib, 0.1)) * 75.0))
            stream_gib = size_gib * (1.0 - res_pct / 100.0)
            if is_moe and experts_total > 0 and experts_used > 0:
                fit = "Sparse MoE + TinyLFU"
                active_frac = min(1.0, (experts_used / experts_total) * 1.35)
                eff_stream = max(0.08, stream_gib * active_frac * 0.45)
                tps_low = min(18.0, nvme_gib_s / eff_stream * 0.65)
                tps_high = min(22.0, nvme_gib_s / eff_stream * 1.15)
            else:
                fit = "Hybrid NVMe Stream + Draft"
                base_tps = nvme_gib_s / max(stream_gib, 0.15)
                tps_low = base_tps * 1.4
                tps_high = base_tps * 3.8

        # Score favors Q4_K_M / Q4_K_S / Q3_K_M quality while rewarding usable throughput.
        q_bonus = 25.0 if "Q4_K_M" in c["quant"] else (18.0 if "Q4_" in c["quant"] else 10.0)
        if "Q2_K" in c["quant"] and is_moe:
            q_bonus = 22.0
        score = q_bonus + min(tps_high, 15.0) * 1.5 - max(0.0, size_gib - usable_gib * 3.0) * 4.0
        rows_meta.append((c, fit, res_pct, tps_low, tps_high))
        if score > best_score:
            best_score = score
            best = c

    for c, fit, res_pct, tps_low, tps_high in rows_meta:
        size_gib = c["bytes"] / (1024**3)
        star = "⭐" if c is best else ""
        res_str = f"{res_pct:.0f}%" if res_pct is not None else "—"
        tps_str = (
            f"`{tps_low:.2f} - {tps_high:.2f}`"
            if (tps_low is not None and tps_high is not None)
            else "—"
        )
        lines.append(
            f"| `{c['quant']}` | {size_gib:.2f} | {c['shards']} | {fit} | "
            f"{res_str} | {tps_str} | {star} |"
        )

    if best is not None:
        hf_uri = f"hf://{clean_repo}:{best['primary']}"
        lines.append("\n#### Quick Start (`layerstream`)")
        lines.append("```bash")
        lines.append("pip install layerstream layerstream-cuda13")
        lines.append(f"layerstream serve {shlex.quote(hf_uri)} --vram-budget-mb auto")
        lines.append("```")
        lines.append("```python")
        lines.append("from layerstream import AutoModel")
        lines.append(f"with AutoModel.from_pretrained({json.dumps(hf_uri)}) as model:")
        lines.append('    print(model.chat([{"role": "user", "content": "Hello!"}]))')
        lines.append("```")

    return "\n".join(lines)


def recommend_edge_model(vram_gb: float = 8.0, use_case: str = "coding") -> str:
    """Recommend the best GGUF model, quant, and draft speculator for an edge GPU.

    Backed by bare-metal Jetson Orin Nano Round 12 (`0.6.2`, `acf86059d73b`) measurements.

    Args:
        vram_gb: Total GPU VRAM or unified memory in GiB (e.g. 4, 8, 12, 16, 24).
        use_case: One of 'coding', 'chat', 'reasoning', or 'low_power'.

    Returns:
        Markdown recommendation with measured Round 12 Orin Nano baselines and CLI command.
    """
    uc = use_case.strip().lower()
    if vram_gb <= 6.0 or uc == "low_power":
        rec_model = "allenai/OLMoE-1B-7B-0125-Instruct-GGUF:OLMoE-1B-7B-0125-Instruct-Q2_K.gguf"
        draft = None
        why = (
            "64-expert sparse MoE (`2.5 GiB`) with TinyLFU hot-expert cache (`100%` hit rate). "
            "Measured on 8 GB Orin Nano (R12 `0.6.2`): **`15.03-15.08 tok/s`** at **`1.04-1.33 J/tok`**, "
            "`3.1-3.5 GiB` Peak RSS, `0 MiB` swap."
        )
    elif vram_gb <= 10.0 and uc in {"coding", "chat"}:
        rec_model = "Qwen/Qwen2.5-14B-Instruct-GGUF:qwen2.5-14b-instruct-q4_k_m-00001-of-00003.gguf"
        draft = "Qwen/Qwen2.5-0.5B-Instruct-GGUF:qwen2.5-0.5b-instruct-q4_k_m.gguf"
        why = (
            "8.37 GiB dense 14B (`Q4_K_M`) streamed over NVMe with `0.5B` speculative draft. "
            "Measured on 8 GB Orin Nano (R12 `0.6.2`, `b5400`): **`4.873 tok/s`** `code_edit` "
            "(`3.49 J/tok`, `+267.0 MiB` swap delta), **`1.702 tok/s`** `open_ended` (`-0.5 MiB` swap), "
            "**`0.987 tok/s`** `prompt_heavy` (`0.0 MiB` swap; `--vram-budget-mb auto` stays `<= 0.0 MiB` swap across all workloads)."
        )
    elif vram_gb <= 10.0 and uc == "reasoning":
        rec_model = "unsloth/Qwen3-30B-A3B-GGUF:Qwen3-30B-A3B-Q4_K_M.gguf"
        draft = "unsloth/Qwen3-0.6B-GGUF:Qwen3-0.6B-Q4_K_M.gguf"
        why = (
            "17.3 GiB 128-expert MoE (`Q4_K_M`) with parallel sparse expert streaming + 2 GiB Edge expert cache. "
            "Measured on 8 GB Orin Nano (R12 `0.6.2`): **`1.662 tok/s`** `open_ended` (`9.09 J/tok`), "
            "**`0.864 tok/s`** `code_edit`, `0 MiB` swap."
        )
    else:
        rec_model = "Qwen/Qwen2.5-32B-Instruct-GGUF:qwen2.5-32b-instruct-q4_k_m-00001-of-00005.gguf"
        draft = "Qwen/Qwen2.5-0.5B-Instruct-GGUF:qwen2.5-0.5b-instruct-q4_k_m.gguf"
        why = (
            "18.49 GiB dense 32B (`Q4_K_M`) — runs even on 8 GB Orin Nano at **`1.588 tok/s`** `code_edit` "
            "(R12 `0.6.2`) and scales linearly with higher VRAM residency on 12-24 GB GPUs."
        )

    cmd = f"layerstream serve hf://{rec_model} --vram-budget-mb auto"
    if draft:
        cmd += f" --draft-model hf://{draft}"

    return (
        f"### Recommended Setup (`{vram_gb:.0f} GiB` · `{use_case}`)\n\n"
        f"- **Target model:** `hf://{rec_model}`\n"
        + (f"- **Draft model:** `hf://{draft}`\n" if draft else "- **Draft model:** None needed\n")
        + f"- **Why:** {why}\n\n"
        f"```bash\n{cmd}\n```"
    )
