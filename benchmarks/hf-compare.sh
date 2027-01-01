#!/usr/bin/env bash
# Cross-app single-GPU handoff benchmark on HF Jobs (NVIDIA L4 24 GB):
# compares mesh-llm (exclusive_gpu off/on) and llama-swap on the same 14B/32B/0.6B
# GGUFs, plus an Ollama native-14B <-> 0.6B swap baseline across identical prompts
# and workload profiles (alternating, bursty, coexistence).
#
# Usage (HF Jobs, ~$0.60-$1.00 on l4x1):
#   hf jobs run --flavor l4x1 --timeout 2h -e REF=main \
#     nvidia/cuda:13.5.0-runtime-ubuntu26.04 \
#     bash -c "$(cat benchmarks/hf-compare.sh)"
#
# Local zero-GPU rehearsal:
#   DRY=1 W=/tmp/hf-compare-dry bash benchmarks/hf-compare.sh
set -euo pipefail

REF="${REF:-main}"
MESH_REPO="${MESH_REPO:-https://github.com/Mesh-LLM/mesh-llm}"
LS_VER="${LS_VER:-0.6.3}"
RUNNERS="${RUNNERS:-mesh-off mesh-on llama-swap ollama}"
WORKLOADS="${WORKLOADS:-alternating bursty coexistence}"
read -r -d '' -a RUNNER_LIST < <(printf '%s\0' "$RUNNERS")
read -r -d '' -a WORKLOAD_LIST < <(printf '%s\0' "$WORKLOADS")
REPS="${REPS:-3}"
DRY="${DRY:-0}"
W="${W:-/work}"

SUDO=()
if [ "$(id -u)" -ne 0 ] && command -v sudo >/dev/null 2>&1; then
  SUDO=(sudo)
fi

ACTIVE_SERVER_PID=""
ACTIVE_SAMPLER_PID=""

stop_sampler() {
  if [ -n "$ACTIVE_SAMPLER_PID" ]; then
    kill "$ACTIVE_SAMPLER_PID" 2>/dev/null || true
    wait "$ACTIVE_SAMPLER_PID" 2>/dev/null || true
    ACTIVE_SAMPLER_PID=""
  fi
}

cleanup_bg() {
  stop_sampler
  if [ -n "$ACTIVE_SERVER_PID" ]; then
    kill "$ACTIVE_SERVER_PID" 2>/dev/null || true
    wait "$ACTIVE_SERVER_PID" 2>/dev/null || true
    ACTIVE_SERVER_PID=""
  fi
}
trap cleanup_bg EXIT

mkdir -p "$W"
W="$(cd "$W" && pwd -P)"
mkdir -p "$W/models" "$W/out" "$W/bin"
RUN_MANIFEST="$W/out/current_runs.$$.txt"
: > "$RUN_MANIFEST"
cd "$W"

log() { printf '\n=== %s %s\n' "$(date -u +%H:%M:%S)" "$*"; }

# In DRY=1 mode, stub nvidia-smi so config generation, SSE measurement, and
# Markdown/JSON summary rendering can be verified with zero GPU cost.
if [ "$DRY" = "1" ]; then
  nvidia-smi() { echo "0, 0"; }
  export -f nvidia-smi
fi

# ---------------------------------------------------------------------------
# SSE streaming request helper (emits one JSON line with TTFT, total_s, tok/s)
# ---------------------------------------------------------------------------
cat > "$W/bin/chat_sse.py" <<'PY'
#!/usr/bin/env python3
"""Send one OpenAI streaming chat completion and print a single JSON metrics line."""
import json
import sys
import time
import urllib.error
import urllib.request

url, label, model, max_tokens, prompt = sys.argv[1:6]
timeout = int(sys.argv[6]) if len(sys.argv) > 6 else 900

payload = json.dumps({
    "model": model,
    "max_tokens": int(max_tokens),
    "temperature": 0,
    "stream": True,
    "stream_options": {"include_usage": True},
    "messages": [{"role": "user", "content": prompt}],
}).encode("utf-8")

req = urllib.request.Request(
    url,
    data=payload,
    headers={"Content-Type": "application/json"},
    method="POST",
)

t0 = time.monotonic()
ttft = None
last_tok_t = None
tokens = 0
usage_tokens = None
http_code = 0
err = None
saw_done = False
saw_finish = False

try:
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        http_code = resp.status
        for raw in resp:
            line = raw.decode("utf-8", errors="replace").strip()
            if not line.startswith("data:"):
                continue
            data = line[5:].strip()
            if not data:
                continue
            if data == "[DONE]":
                saw_done = True
                continue
            try:
                obj = json.loads(data)
            except json.JSONDecodeError:
                continue
            if obj.get("error"):
                eobj = obj["error"]
                if isinstance(eobj, dict):
                    err = str(eobj.get("code") or eobj.get("message") or eobj)[:120]
                else:
                    err = str(eobj)[:120]
                continue
            if isinstance(obj.get("usage"), dict):
                ct = obj["usage"].get("completion_tokens")
                if isinstance(ct, int):
                    usage_tokens = ct
            choices = obj.get("choices") or []
            if choices:
                c0 = choices[0] or {}
                if c0.get("finish_reason"):
                    saw_finish = True
                delta = c0.get("delta") or {}
                if delta.get("content") or delta.get("reasoning_content") or delta.get("reasoning"):
                    now = time.monotonic() - t0
                    if ttft is None:
                        ttft = now
                    last_tok_t = now
                    tokens += 1
except urllib.error.HTTPError as e:
    http_code = e.code
    body = e.read().decode("utf-8", errors="replace")
    try:
        j = json.loads(body)
        err = (j.get("error") or {}).get("code") or (j.get("error") or {}).get("message") or body[:120]
    except json.JSONDecodeError:
        err = body[:120] or f"http_{e.code}"
except Exception as e:
    err = str(e)[:120]

total = time.monotonic() - t0
final_tokens = usage_tokens if usage_tokens is not None else tokens
completed = (
    http_code == 200
    and err is None
    and (saw_done or saw_finish)
    and final_tokens > 0
)
if http_code == 200 and err is None and not completed:
    err = "incomplete_stream"
decode_tokens = final_tokens - 1
decode_s = (
    (last_tok_t - ttft)
    if (ttft is not None and last_tok_t is not None and last_tok_t > ttft)
    else 0.0
)
tok_s = round(decode_tokens / decode_s, 2) if (completed and decode_tokens > 0 and decode_s > 0.0) else None

print(json.dumps({
    "label": label,
    "model": model,
    "http": http_code,
    "ok": completed,
    "ttft_s": round(ttft, 3) if (completed and ttft is not None) else None,
    "total_s": round(total, 3),
    "completion_tokens": final_tokens if completed else None,
    "tok_s": tok_s,
    "error": None if completed else err,
}))
PY
chmod +x "$W/bin/chat_sse.py"

# ---------------------------------------------------------------------------
# Summary renderer (aggregates current invocation's JSONL files into Markdown + JSON)
# ---------------------------------------------------------------------------
cat > "$W/bin/summarize.py" <<'PY'
#!/usr/bin/env python3
"""Aggregate runner/workload results from the current manifest into summary.json and Markdown."""
import glob
import json
import os
import sys

out_dir = sys.argv[1]
manifest_path = sys.argv[2] if len(sys.argv) > 2 else None
rows = []

if manifest_path and os.path.exists(manifest_path):
    seen = set()
    paths = []
    with open(manifest_path, encoding="utf-8") as mf:
        for raw_path in mf:
            p = raw_path.strip()
            if p and p not in seen and os.path.exists(p):
                seen.add(p)
                paths.append(p)
else:
    paths = sorted(glob.glob(os.path.join(out_dir, "*", "*", "results.jsonl")))

for path in paths:
    parts = path.split(os.sep)
    runner, workload = parts[-3], parts[-2]
    with open(path, encoding="utf-8") as rf:
        recs = [json.loads(line) for line in rf if line.strip()]
    gpu_path = os.path.join(os.path.dirname(path), "gpu.txt")
    peak_vram = 0
    idle_vram = 0
    if os.path.exists(gpu_path):
        vals = []
        with open(gpu_path, encoding="utf-8") as gf:
            for line in gf:
                f = line.strip().split()
                if len(f) >= 2:
                    try:
                        vals.append(int(f[1].split(",")[0]))
                    except ValueError:
                        pass
        if vals:
            peak_vram = max(vals)
            idle_vram = vals[-1]

    def is_ok(rec):
        if "ok" in rec:
            return bool(rec["ok"]) and rec.get("error") is None
        return rec.get("http") == 200 and rec.get("error") is None

    def tally(prefix):
        sub = [r for r in recs if r["label"].startswith(prefix)]
        if not sub:
            return "-"
        ok = sum(1 for r in sub if is_ok(r))
        return f"{ok}/{len(sub)}"

    slot2_models = sorted({
        str(r["model"])
        for r in recs
        if r["label"].startswith("plugin-") and r.get("model")
    })
    slot2_model = ", ".join(slot2_models) if slot2_models else "-"
    runner_label = "ollama (0.6B baseline)" if runner == "ollama" else runner
    if runner == "ollama" and slot2_model != "-" and "baseline" not in slot2_model.lower():
        slot2_model = f"{slot2_model} (0.6B baseline)"

    ttfts = [r["ttft_s"] for r in recs if is_ok(r) and r.get("ttft_s") is not None]
    toks = [r["tok_s"] for r in recs if is_ok(r) and r.get("tok_s") is not None]
    simulated = any(bool(r.get("simulated")) for r in recs)
    rows.append({
        "runner": runner_label,
        "workload": workload,
        "execution_mode": "dry_run" if simulated else "live",
        "simulated": simulated,
        "slot2_model": slot2_model,
        "native_ok": tally("native-"),
        "plugin_ok": tally("plugin-"),
        "small_ok": tally("small-"),
        "avg_ttft_s": round(sum(ttfts) / len(ttfts), 2) if ttfts else None,
        "avg_tok_s": round(sum(toks) / len(toks), 2) if toks else None,
        "peak_vram_mib": peak_vram,
        "idle_vram_mib": idle_vram,
    })

with open(os.path.join(out_dir, "summary.json"), "w", encoding="utf-8") as f:
    json.dump(rows, f, indent=2)

if any(r["simulated"] for r in rows):
    print("\n> **[DRY-RUN / SIMULATED]** Synthetic placeholder metrics (`DRY=1`); not hardware measurements.")

print("\n| Runner | Workload | Mode | Slot-2 Model | Native OK | Slot-2 / Plugin OK | Small OK | Avg TTFT (s) | Avg Decode (tok/s) | Peak VRAM (MiB) | Idle VRAM (MiB) |")
print("|---|---|---|---|---|---|---|---:|---:|---:|---:|")
for r in rows:
    ttft = f"{r['avg_ttft_s']:.2f}" if r["avg_ttft_s"] is not None else "-"
    tok = f"{r['avg_tok_s']:.2f}" if r["avg_tok_s"] is not None else "-"
    print(f"| {r['runner']} | {r['workload']} | {r['execution_mode']} | {r['slot2_model']} | {r['native_ok']} | {r['plugin_ok']} | {r['small_ok']} | {ttft} | {tok} | {r['peak_vram_mib']} | {r['idle_vram_mib']} |")
PY
chmod +x "$W/bin/summarize.py"

# ---------------------------------------------------------------------------
# Workload driver (identical prompts/sequence for every OpenAI endpoint)
# ---------------------------------------------------------------------------
run_workload() {
  local runner=$1 workload=$2 api_url=$3 native_model=$4 plugin_model=$5 small_model=$6
  local run_dir="$W/out/$runner/$workload"
  mkdir -p "$run_dir"
  : > "$run_dir/results.jsonl"
  printf '%s\n' "$run_dir/results.jsonl" >> "$RUN_MANIFEST"

  sample_gpu_once() {
    printf '%s %s\n' "$(date +%s.%N)" \
      "$(nvidia-smi --query-gpu=memory.used,utilization.gpu --format=csv,noheader,nounits | head -1 | tr -d ' ')"
  }

  gpu_sampler() {
    while :; do
      sample_gpu_once
      sleep 0.25
    done
  }

  gpu_sampler > "$run_dir/gpu.txt" &
  ACTIVE_SAMPLER_PID=$!
  trap stop_sampler RETURN

  call_model() {
    local label=$1 model=$2 max=$3 prompt=$4
    if [ "$DRY" = "1" ]; then
      printf '{"label":"%s","model":"%s","execution_mode":"dry_run","simulated":true,"http":200,"ok":true,"ttft_s":0.100,"total_s":0.500,"completion_tokens":%s,"tok_s":100.0,"error":null}\n' \
        "$label" "$model" "$max" >> "$run_dir/results.jsonl"
      return
    fi
    python3 "$W/bin/chat_sse.py" "$api_url/v1/chat/completions" "$label" "$model" "$max" "$prompt" \
      >> "$run_dir/results.jsonl"
  }

  local p_nat="Explain in three sentences why the sky is blue."
  local p_plug="Write a haiku about video memory."
  local p_small="Reply with one word: ready."

  case "$workload" in
    alternating)
      for rep in $(seq "$REPS"); do
        call_model "native-$rep" "$native_model" 64 "$p_nat"
        [ "$DRY" = "1" ] || sleep 3
        call_model "plugin-$rep" "$plugin_model" 48 "$p_plug"
        [ "$DRY" = "1" ] || sleep 3
      done
      call_model "native-final" "$native_model" 64 "$p_nat"
      ;;
    bursty)
      for rep in $(seq "$REPS"); do
        call_model "native-b1-$rep" "$native_model" 64 "$p_nat"
      done
      [ "$DRY" = "1" ] || sleep 3
      for rep in $(seq "$REPS"); do
        call_model "plugin-b1-$rep" "$plugin_model" 48 "$p_plug"
      done
      [ "$DRY" = "1" ] || sleep 3
      call_model "native-final" "$native_model" 64 "$p_nat"
      ;;
    coexistence)
      call_model "small-1" "$small_model" 16 "$p_small"
      call_model "native-1" "$native_model" 64 "$p_nat"
      [ "$DRY" = "1" ] || sleep 2
      call_model "plugin-1" "$plugin_model" 48 "$p_plug"
      [ "$DRY" = "1" ] || sleep 2
      call_model "small-2" "$small_model" 16 "$p_small"
      ;;
    *)
      echo "Unknown workload: $workload" >&2
      return 1
      ;;
  esac

  trap - RETURN
  stop_sampler
  sample_gpu_once >> "$run_dir/gpu.txt"
}

# ---------------------------------------------------------------------------
# Config generators (also verified during DRY=1)
# ---------------------------------------------------------------------------
write_mesh_config() {
  local out_file=$1 excl=$2 ls_bin=$3
  cat > "$out_file" <<EOF
version = 1

[[models]]
model = "native-qwen3-14b"
ctx_size = 16384
hardware = { model_path = "$W/models/native.gguf" }
lifecycle = { load = "on_demand", idle_timeout_secs = 0 }

[[models]]
model = "native-qwen3-0.6b"
ctx_size = 2048
hardware = { model_path = "$W/models/small.gguf" }
lifecycle = { load = "on_demand", idle_timeout_secs = 0 }

[[plugin]]
name = "layerstream"
command = "$ls_bin"
args = ["--model", "qwen2.5-32b=$W/models/big.gguf", "--draft-model", "$W/models/draft.gguf", "--vram-budget-mb", "auto", "--idle-timeout-secs", "0"]
exclusive_gpu = $excl
EOF
}

write_llama_swap_config() {
  local out_file=$1 llama_server=$2 ls_bin=$3
  cat > "$out_file" <<EOF
healthCheckTimeout: 300
models:
  native-qwen3-14b:
    cmd: "$llama_server --model $W/models/native.gguf --ctx-size 16384 --port \${PORT}"
  qwen2.5-32b:
    cmd: "$ls_bin serve --model qwen2.5-32b=$W/models/big.gguf --draft-model $W/models/draft.gguf --vram-budget-mb auto --idle-timeout-secs 0 --port \${PORT}"
  native-qwen3-0.6b:
    cmd: "$llama_server --model $W/models/small.gguf --ctx-size 2048 --port \${PORT}"
groups:
  gpu_exclusive:
    swap: true
    exclusive: true
    members:
      - "native-qwen3-14b"
      - "qwen2.5-32b"
  utility:
    swap: false
    exclusive: false
    persistent: true
    members:
      - "native-qwen3-0.6b"
EOF
}

if [ "$DRY" = "1" ]; then
  log "DRY=1 rehearsal: generating configs and simulating workloads"
  write_mesh_config "$W/out/mesh-off.toml" false "$W/layerstream/layerstream"
  write_mesh_config "$W/out/mesh-on.toml" true "$W/layerstream/layerstream"
  write_llama_swap_config "$W/out/llama-swap.yaml" "/usr/local/bin/llama-server" "$W/layerstream/layerstream"
  for r in "${RUNNER_LIST[@]}"; do
    for wl in "${WORKLOAD_LIST[@]}"; do
      if [ "$r" = "ollama" ]; then
        run_workload "$r" "$wl" "http://127.0.0.1:11434" "bench-14b" "bench-0.6b" "bench-0.6b"
      else
        run_workload "$r" "$wl" "http://127.0.0.1:19337" "native-qwen3-14b" "qwen2.5-32b" "native-qwen3-0.6b"
      fi
    done
  done
  python3 "$W/bin/summarize.py" "$W/out" "$RUN_MANIFEST"
  log "DRY=1 complete"
  exit 0
fi

# ---------------------------------------------------------------------------
# Live GPU setup (Ubuntu 26.04 CUDA 13.5 container on HF Jobs l4x1)
# ---------------------------------------------------------------------------
log "deps"
export DEBIAN_FRONTEND=noninteractive
"${SUDO[@]}" apt-get update -qq
"${SUDO[@]}" apt-get install -y -qq git curl jq unzip python3 build-essential cmake ninja-build \
  protobuf-compiler libdbus-1-dev pkg-config mold lld libssl-dev ca-certificates zstd >/dev/null
nvidia-smi --query-gpu=name,driver_version,memory.total --format=csv

log "models (background download)"
(
  cd "$W/models"
  dl_pids=()
  curl -fsSL -o native.gguf https://huggingface.co/unsloth/Qwen3-14B-GGUF/resolve/main/Qwen3-14B-Q4_K_M.gguf &
  dl_pids+=("$!")
  curl -fsSL -o big.gguf https://huggingface.co/bartowski/Qwen2.5-32B-Instruct-GGUF/resolve/main/Qwen2.5-32B-Instruct-Q4_K_M.gguf &
  dl_pids+=("$!")
  curl -fsSL -o draft.gguf https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/qwen2.5-0.5b-instruct-q4_k_m.gguf &
  dl_pids+=("$!")
  curl -fsSL -o small.gguf https://huggingface.co/unsloth/Qwen3-0.6B-GGUF/resolve/main/Qwen3-0.6B-Q4_K_M.gguf &
  dl_pids+=("$!")
  dl_failed=0
  for pid in "${dl_pids[@]}"; do
    if ! wait "$pid"; then
      dl_failed=1
      kill "${dl_pids[@]}" 2>/dev/null || true
    fi
  done
  [ "$dl_failed" -eq 0 ]
) > "$W/out/models.log" 2>&1 &
MODELS_PID=$!

log "layerstream v$LS_VER + CUDA 13 backend"
curl -fsSL "https://github.com/Mesh-LLM/layerstream-plugin/releases/download/v${LS_VER}/layerstream-${LS_VER}-x86_64-unknown-linux-gnu.tar.gz" | tar xz
curl -fsSL -o ls-cuda.whl "https://github.com/Mesh-LLM/layerstream-plugin/releases/download/v${LS_VER}/layerstream_cuda13-${LS_VER}-py3-none-manylinux_2_34_x86_64.whl"
unzip -q -j -o ls-cuda.whl 'layerstream_cuda13/_backends/libggml-cuda.so' -d layerstream
rm -f layerstream/libggml-vulkan.so
LS_BIN="$W/layerstream/layerstream"

MESH_LLM=""
if printf ' %s ' "$RUNNERS" | grep -qE ' mesh-off | mesh-on '; then
  log "build mesh-llm ($REF)"
  curl -fsSL https://sh.rustup.rs | sh -s -- -y --profile minimal --default-toolchain 1.100.1 >/dev/null
  # shellcheck disable=SC1091
  . "$HOME/.cargo/env"
  export MESH_LLM_SKIP_UI=1 LLAMA_STAGE_BACKEND=cpu RUSTC_WRAPPER="" CARGO_BUILD_RUSTC_WRAPPER=""
  git clone -q "$MESH_REPO" src
  git -C src checkout -q "$REF"
  ( cd src && cargo build -q -p mesh-llm --bin mesh-llm )
  MESH_LLM="$W/src/target/debug/mesh-llm"
  export MESH_LLM_NATIVE_RUNTIME_CACHE_DIR="$W/runtime-cache"
  "$MESH_LLM" runtime install cuda --cache-dir "$MESH_LLM_NATIVE_RUNTIME_CACHE_DIR" --json | tail -10
fi

LLAMA_SWAP=""
LLAMA_SERVER="${LLAMA_SERVER:-}"
if printf ' %s ' "$RUNNERS" | grep -q ' llama-swap '; then
  log "install llama-swap + llama-server"
  ls_url=$(curl -fsSL https://api.github.com/repos/mostlygeek/llama-swap/releases/latest \
    | jq -r '.assets[] | select(.name | test("linux_amd64\\.tar\\.gz$")) | .browser_download_url' | head -1)
  curl -fsSL "$ls_url" | tar xz -C "$W/bin"
  LLAMA_SWAP="$W/bin/llama-swap"
  # Preserve caller-supplied LLAMA_SERVER; otherwise reuse Skippy's binary or fetch llama.cpp CUDA 13.5.
  if [ -z "$LLAMA_SERVER" ]; then
    LLAMA_SERVER=$(find "$W/runtime-cache" -name 'llama-server' -type f 2>/dev/null | head -1 || true)
  fi
  if [ -z "$LLAMA_SERVER" ]; then
    mkdir -p "$W/llama-cpp"
    rel_json=$(curl -fsSL "https://api.github.com/repos/ggml-org/llama.cpp/releases?per_page=5")
    llama_url=$(printf '%s' "$rel_json" | jq -r '[.[].assets[] | select(.name | test("^llama-.*-bin-ubuntu-cuda-13\\.5-x64\\.tar\\.gz$"))][0].browser_download_url // empty')
    cudart_url=$(printf '%s' "$rel_json" | jq -r '[.[].assets[] | select(.name | test("^cudart-llama-.*-bin-ubuntu-cuda-13\\.5-x64\\.tar\\.gz$"))][0].browser_download_url // empty')
    if [ -n "$llama_url" ]; then
      curl -fsSL "$llama_url" | tar xz -C "$W/llama-cpp"
      [ -n "$cudart_url" ] && curl -fsSL "$cudart_url" | tar xz -C "$W/llama-cpp"
      LLAMA_SERVER=$(find "$W/llama-cpp" -name 'llama-server' -type f | head -1 || true)
    fi
  fi
  if [ -z "$LLAMA_SERVER" ]; then
    echo "WARN: llama-server not found; set LLAMA_SERVER env to benchmark llama-swap" >&2
  fi
fi

if printf ' %s ' "$RUNNERS" | grep -q ' ollama '; then
  log "install ollama"
  curl -fsSL https://ollama.com/install.sh | sh >/dev/null
fi

wait "$MODELS_PID"
ls -lh "$W/models"

wait_http() {
  local url=$1
  for _ in $(seq 300); do
    curl -fsS --connect-timeout 2 --max-time 5 "$url" >/dev/null 2>&1 && return 0
    sleep 1
  done
  return 1
}

run_mesh_runner() {
  local runner=$1 excl=$2
  local cfg="$W/out/$runner.toml"
  local api=19337 con=13131
  write_mesh_config "$cfg" "$excl" "$LS_BIN"
  mkdir -p "$W/out/$runner/home"
  (
    export HOME="$W/out/$runner/home" XDG_CACHE_HOME="$W/out/$runner/home/.cache"
    export MESH_LLM_NO_RUNTIME_DOWNLOAD=1 RUST_LOG=info
    "$MESH_LLM" config validate --config-path "$cfg" >/dev/null
    "$MESH_LLM" --config "$cfg" --port "$api" --console "$con" --bind-port 17842 \
      > "$W/out/$runner/mesh.out" 2> "$W/out/$runner/mesh.err" &
    ACTIVE_SERVER_PID=$!
    trap cleanup_bg EXIT
    wait_http "http://127.0.0.1:$api/v1/models"
    sleep 5
    local big
    big=$(curl -fsS "http://127.0.0.1:$api/v1/models" | jq -r '.data[].id' | grep -i -m1 '32b' || echo "qwen2.5-32b")
    for wl in "${WORKLOAD_LIST[@]}"; do
      log "$runner / $wl"
      run_workload "$runner" "$wl" "http://127.0.0.1:$api" "native-qwen3-14b" "$big" "native-qwen3-0.6b"
    done
  )
}

run_llama_swap_runner() {
  [ -n "$LLAMA_SERVER" ] || { echo "Skipping llama-swap: LLAMA_SERVER not set" >&2; return 0; }
  local cfg="$W/out/llama-swap.yaml"
  local api=19338
  write_llama_swap_config "$cfg" "$LLAMA_SERVER" "$LS_BIN"
  (
    "$LLAMA_SWAP" --config "$cfg" --listen "127.0.0.1:$api" \
      > "$W/out/llama-swap.out" 2> "$W/out/llama-swap.err" &
    ACTIVE_SERVER_PID=$!
    trap cleanup_bg EXIT
    wait_http "http://127.0.0.1:$api/v1/models"
    for wl in "${WORKLOAD_LIST[@]}"; do
      log "llama-swap / $wl"
      run_workload "llama-swap" "$wl" "http://127.0.0.1:$api" "native-qwen3-14b" "qwen2.5-32b" "native-qwen3-0.6b"
    done
  )
}

run_ollama_runner() {
  local api=11434
  (
    export OLLAMA_MAX_LOADED_MODELS=1 OLLAMA_KEEP_ALIVE=0
    ollama serve > "$W/out/ollama.out" 2> "$W/out/ollama.err" &
    ACTIVE_SERVER_PID=$!
    trap cleanup_bg EXIT
    wait_http "http://127.0.0.1:$api/api/tags"
    printf 'FROM %s\nPARAMETER num_ctx 16384\n' "$W/models/native.gguf" > "$W/out/Modelfile.14b"
    printf 'FROM %s\nPARAMETER num_ctx 2048\n' "$W/models/small.gguf" > "$W/out/Modelfile.small"
    ollama create bench-14b -f "$W/out/Modelfile.14b" >/dev/null
    ollama create bench-0.6b -f "$W/out/Modelfile.small" >/dev/null
    # Ollama cannot host layerstream directly; compare native-14b <-> 0.6B swap baseline.
    for wl in "${WORKLOAD_LIST[@]}"; do
      log "ollama (0.6B baseline) / $wl"
      run_workload "ollama" "$wl" "http://127.0.0.1:$api" "bench-14b" "bench-0.6b" "bench-0.6b"
    done
  )
}

for r in "${RUNNER_LIST[@]}"; do
  case "$r" in
    mesh-off)   run_mesh_runner mesh-off false ;;
    mesh-on)    run_mesh_runner mesh-on true ;;
    llama-swap) run_llama_swap_runner ;;
    ollama)     run_ollama_runner ;;
    *)          echo "Unknown runner: $r" >&2; exit 1 ;;
  esac
done

log "summary"
python3 "$W/bin/summarize.py" "$W/out" "$RUN_MANIFEST"
