import gc
import hashlib
import json
import sys
import threading
import time
from dataclasses import dataclass
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

import pytest

from conftest import open_exit_waiter, wait_pid_exit
from layerstream import AutoModel


def test_grammar_and_json_schema_constrained_decoding(synthetic_json_gguf: Path) -> None:
    """Verify GBNF & JSON Schema constrained decoding (greedy, sampled, streaming, and
    with draft_model speculative verification) always produces schema-valid JSON."""
    from layerstream import json_object_gbnf, json_schema_to_gbnf

    schema = {
        "$defs": {
            "Meta": {
                "type": "object",
                "properties": {
                    "ok": {"type": "boolean"},
                },
                "required": ["ok"],
                "additionalProperties": False,
            }
        },
        "type": "object",
        "properties": {
            "mode": {"type": "string", "enum": ["fast", "safe"]},
            "n": {"type": "integer"},
            "meta": {"$ref": "#/$defs/Meta"},
        },
        "required": ["mode", "n", "meta"],
        "additionalProperties": False,
    }
    compiled = json_schema_to_gbnf(schema)
    assert compiled.startswith("root ::= ws ")
    assert json_object_gbnf().startswith("root ::= ws json-object")

    with AutoModel.from_pretrained(
        str(synthetic_json_gguf),
        draft_model=str(synthetic_json_gguf),
        max_draft_tokens=4,
        use_gpu=False,
        ctx_size=256,
        batch_size=64,
        vram_budget_mb=0,
        prefer_direct_io=False,
    ) as model:
        # 1. Greedy JSON schema constraint (with draft speculation active)
        raw_greedy = model.generate(
            "a b c",
            max_tokens=96,
            temperature=0.0,
            json_schema=schema,
        )
        parsed = json.loads(raw_greedy)
        assert set(parsed.keys()) == {"mode", "n", "meta"}
        assert parsed["mode"] in ("fast", "safe")
        assert type(parsed["n"]) is int
        assert isinstance(parsed["meta"], dict)
        assert set(parsed["meta"].keys()) == {"ok"}
        assert type(parsed["meta"]["ok"]) is bool

        # 2. Sampled (temperature=0.8) + streaming JSON schema constraint
        raw_sampled = "".join(
            model.generate(
                "a b c",
                max_tokens=96,
                temperature=0.8,
                seed=777,
                json_schema=schema,
                stream=True,
            )
        )
        parsed_sampled = json.loads(raw_sampled)
        assert set(parsed_sampled.keys()) == {"mode", "n", "meta"}
        assert parsed_sampled["mode"] in ("fast", "safe")
        assert type(parsed_sampled["n"]) is int
        assert isinstance(parsed_sampled["meta"], dict)
        assert set(parsed_sampled["meta"].keys()) == {"ok"}
        assert type(parsed_sampled["meta"]["ok"]) is bool

        # 3. Verify llama.cpp GBNF parser accepts additionalProperties key-exclusion & oneOf(number, integer)
        addl_schema = {
            "type": "object",
            "properties": {"count": {"type": "integer"}, "opt": {"type": "boolean"}},
            "additionalProperties": {"type": "boolean"},
        }
        raw_addl = model.generate("a b", max_tokens=64, temperature=0.0, json_schema=addl_schema)
        parsed_addl = json.loads(raw_addl)
        assert isinstance(parsed_addl, dict)
        for k, v in parsed_addl.items():
            if k == "count":
                assert type(v) is int
            else:
                assert type(v) is bool

        oneof_num_schema = {
            "type": "object",
            "properties": {"v": {"oneOf": [{"type": "number"}, {"type": "integer"}]}},
            "required": ["v"],
            "additionalProperties": False,
        }
        raw_oneof = model.generate(
            "a b", max_tokens=64, temperature=0.0, json_schema=oneof_num_schema
        )
        parsed_oneof = json.loads(raw_oneof)
        assert isinstance(parsed_oneof["v"], float)
        assert parsed_oneof["v"] % 1.0 != 0.0

        # 4. Invalid grammar fails closed with RuntimeError
        with pytest.raises(RuntimeError, match="grammar"):
            model.generate("a b", max_tokens=8, grammar="not valid gbnf ===")


def test_in_process_openai_and_async_openai_clients(
    synthetic_json_gguf: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Verify drop-in OpenAI / AsyncOpenAI clients, .parse(), tools, and tag parsing."""
    import asyncio
    from dataclasses import dataclass

    from layerstream import (
        AsyncOpenAI,
        OpenAI,
        StreamTagParser,
        format_tools_system_prompt,
        parse_assistant_output,
    )

    @dataclass
    class VerdictSchema:
        ok: bool
        counts: list[int]

    @dataclass
    class UnsupportedSchema:
        bad: set[int]

    class MockPydanticV2Model:
        def __init__(self, mode: str, flag: bool) -> None:
            self.mode = mode
            self.flag = flag

        @classmethod
        def model_json_schema(cls) -> dict[str, object]:
            return {
                "type": "object",
                "properties": {
                    "mode": {"type": "string", "enum": ["alpha", "beta"]},
                    "flag": {"type": "boolean"},
                },
                "required": ["mode", "flag"],
                "additionalProperties": False,
            }

        @classmethod
        def model_validate_json(cls, raw: str) -> "MockPydanticV2Model":
            d = json.loads(raw)
            return cls(mode=d["mode"], flag=d["flag"])

    # Verify Rust StreamTagParser & parse_assistant_output bindings directly
    parsed_tags = parse_assistant_output(
        '<think>step 1</think>Result <tool_call>{"name":"ping","arguments":{"x":1}}</tool_call>'
    )
    assert parsed_tags["reasoning_content"] == "step 1"
    assert parsed_tags["content"] == "Result"
    assert len(parsed_tags["tool_calls"]) == 1
    assert parsed_tags["tool_calls"][0]["function"]["name"] == "ping"

    parser = StreamTagParser()
    evs: list[dict[str, object]] = []
    for part in [
        "<thi",
        "nk>plan</think>ok <tool_",
        'call>{"name":"f","arguments":{}}</tool_call>',
    ]:
        evs.extend(parser.push(part))
    evs.extend(parser.flush())
    assert parser.has_tool_calls is True
    assert any(e["type"] == "reasoning" and e["text"] == "plan" for e in evs)
    assert any(e["type"] == "tool_call" and e["name"] == "f" for e in evs)

    tools_spec = [
        {
            "type": "function",
            "function": {"name": "lookup", "parameters": {"type": "object"}},
        }
    ]
    assert "lookup" in format_tools_system_prompt(tools_spec)
    with pytest.raises(TypeError, match="tools"):
        format_tools_system_prompt([1])  # type: ignore[list-item]

    with OpenAI(
        str(synthetic_json_gguf),
        use_gpu=False,
        ctx_size=1024,
        batch_size=64,
        vram_budget_mb=0,
        prefer_direct_io=False,
    ) as client:
        models_page = client.models.list()
        assert len(models_page.data) == 1

        # Standard chat completion with tools
        resp = client.chat.completions.create(
            messages=[{"role": "user", "content": "a b c"}],
            tools=tools_spec,
            max_tokens=8,
            temperature=0.0,
        )
        assert resp.object == "chat.completion"
        assert resp.usage is not None and resp.usage.total_tokens > 0
        assert isinstance(resp.model_dump(), dict)

        # Structured `.parse(...)` with Pydantic-v2-style model class
        parsed_resp = client.chat.completions.parse(
            messages=[{"role": "user", "content": "a b"}],
            response_format=MockPydanticV2Model,
            max_tokens=96,
            temperature=0.0,
        )
        inst = parsed_resp.choices[0].message.parsed
        assert isinstance(inst, MockPydanticV2Model)
        assert inst.mode in ("alpha", "beta")
        assert isinstance(inst.flag, bool)

        # Structured `.parse(...)` with dataclass (including list[int] collection)
        dc_resp = client.chat.completions.parse(
            messages=[{"role": "user", "content": "a b"}],
            response_format=VerdictSchema,
            max_tokens=96,
            temperature=0.0,
        )
        assert isinstance(dc_resp.choices[0].message.parsed, VerdictSchema)
        assert type(dc_resp.choices[0].message.parsed.ok) is bool
        assert isinstance(dc_resp.choices[0].message.parsed.counts, list)
        assert all(type(x) is int for x in dc_resp.choices[0].message.parsed.counts)

        # Unsupported dataclass field annotations fail closed with TypeError on the
        # dependency-free fallback path (patch `_get_pydantic` so Pydantic-installed envs test it too).
        from layerstream import _schema as _ls_schema

        monkeypatch.setattr(_ls_schema, "_get_pydantic", lambda: None)
        with pytest.raises(TypeError, match="unsupported dataclass field annotation"):
            client.chat.completions.parse(
                messages=[{"role": "user", "content": "a b"}],
                response_format=UnsupportedSchema,
                max_tokens=16,
            )
        monkeypatch.undo()

        # Streaming chat completion chunks
        stream_chunks = list(
            client.chat.completions.create(
                messages=[{"role": "user", "content": "a b"}],
                max_tokens=6,
                stream=True,
            )
        )
        assert stream_chunks[0].choices[0].delta.role == "assistant"
        assert stream_chunks[-1].choices[0].finish_reason in ("stop", "length", "tool_calls")

    # AsyncOpenAI + async TokenStream
    async def _run_async() -> None:
        async with AsyncOpenAI(
            str(synthetic_json_gguf),
            use_gpu=False,
            ctx_size=512,
            batch_size=64,
            vram_budget_mb=0,
            prefer_direct_io=False,
        ) as aclient:
            aresp = await aclient.chat.completions.create(
                messages=[{"role": "user", "content": "a b"}],
                response_format={
                    "type": "json_schema",
                    "json_schema": {
                        "schema": {
                            "type": "object",
                            "properties": {
                                "tag": {"type": "string", "minLength": 2, "maxLength": 4},
                                "ok": {"type": "boolean"},
                            },
                            "required": ["tag", "ok"],
                            "additionalProperties": False,
                        }
                    },
                },
                max_tokens=64,
            )
            decoded = json.loads(aresp.choices[0].message.content or "")
            assert type(decoded["ok"]) is bool
            assert 2 <= len(decoded["tag"]) <= 4

            astream = await aclient.chat.completions.create(
                messages=[{"role": "user", "content": "a b"}],
                max_tokens=6,
                stream=True,
            )
            async with astream as s:
                collected = [
                    ch.choices[0].delta.content async for ch in s if ch.choices[0].delta.content
                ]
            assert len(collected) > 0

            cstream = await aclient.completions.create(
                prompt="a b",
                max_tokens=4,
                stream=True,
            )
            async with cstream as cs:
                comp_parts = [item.choices[0].text async for item in cs]
            assert len(comp_parts) > 0

    asyncio.run(_run_async())

    # Verify isolated worker is reaped when AutoModel is garbage-collected without `.unload()`

    from layerstream import AutoModel

    leaked = AutoModel.from_pretrained(
        str(synthetic_json_gguf),
        use_gpu=False,
        ctx_size=256,
        batch_size=32,
        vram_budget_mb=0,
        prefer_direct_io=False,
        isolated_worker=True,
    )
    tmpl_rendered = leaked.apply_chat_template(
        [
            {"role": "user", "content": "run"},
            {"role": "tool", "name": "lookup", "tool_call_id": "call_1", "content": "42"},
        ]
    )
    assert "tool" in tmpl_rendered
    assert "42" in tmpl_rendered
    pid = leaked.worker_pid
    assert pid is not None
    exit_waiter = open_exit_waiter(pid)
    del leaked
    gc.collect()
    wait_pid_exit(pid, exit_waiter, 5.0)


def test_advisor_check_recommend_pull_and_inspect(
    synthetic_gguf: Path,
    incompatible_vocab_gguf: Path,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Verify inspect_gguf, check, recommend, and pull bindings."""
    from layerstream import check, inspect_gguf, pull, recommend

    info = inspect_gguf(synthetic_gguf)
    assert info["architecture"] == "ernie4_5-moe"
    assert info["n_layers"] == 6
    assert info["shard_count"] == 1
    assert info["tensor_count"] > 0

    report = check(
        str(synthetic_gguf),
        draft_model=str(synthetic_gguf),
        use_gpu=False,
    )
    assert report["ok"] is True
    assert report["verdict"] in ("GOOD", "OK")
    assert report["n_layers"] == 6

    # Incompatible draft must fail closed in preflight check() without loading full weights
    with pytest.raises(RuntimeError, match="incompatible draft model tokenizer"):
        check(
            str(synthetic_gguf),
            draft_model=str(incompatible_vocab_gguf),
            use_gpu=False,
        )

    # Mock HF server for recommend() + pull()
    payload = synthetic_gguf.read_bytes()
    sha = hashlib.sha256(payload).hexdigest()
    gib = 1024 * 1024 * 1024
    tree_gguf = json.dumps(
        [
            {
                "type": "file",
                "path": "Model-Q4_K_M.gguf",
                "size": 8 * gib,
                "lfs": {"size": 8 * gib},
            },
            {
                "type": "file",
                "path": "Model-Q8_0.gguf",
                "size": 16 * gib,
                "lfs": {"size": 16 * gib},
            },
            {
                "type": "file",
                "path": "Tiny.gguf",
                "size": len(payload),
                "lfs": {"size": len(payload)},
            },
        ]
    ).encode("utf-8")
    tree_base = json.dumps([{"type": "file", "path": "model.safetensors", "size": 64}]).encode(
        "utf-8"
    )

    class AdvisorHfHandler(BaseHTTPRequestHandler):
        def log_message(self, format: str, *args: object) -> None:
            pass

        def do_GET(self) -> None:
            if self.path == "/api/models/AdvisorOrg/Model/tree/main?recursive=true":
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(tree_base)))
                self.end_headers()
                self.wfile.write(tree_base)
            elif self.path == "/api/models/AdvisorOrg/Model-GGUF/tree/main?recursive=true":
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(tree_gguf)))
                self.end_headers()
                self.wfile.write(tree_gguf)
            elif self.path == "/AdvisorOrg/Model-GGUF/resolve/main/Tiny.gguf":
                self.send_response(200)
                self.send_header("ETag", f'"{sha}"')
                self.send_header("Content-Length", str(len(payload)))
                self.end_headers()
                self.wfile.write(payload)
            else:
                self.send_response(404)
                self.send_header("Content-Length", "0")
                self.end_headers()

    server = HTTPServer(("127.0.0.1", 0), AdvisorHfHandler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        monkeypatch.setenv("HF_ENDPOINT", f"http://127.0.0.1:{port}")
        cache_dir = tmp_path / "advisor-cache"
        recs = recommend(
            "AdvisorOrg/Model",
            free_ram_gb=5.2,
            nvme_mib_s=2800.0,
            has_draft=True,
            cache_dir=cache_dir,
            use_gpu=False,
        )
        assert len(recs) == 3
        assert recs[0]["resolved_repo"] == "AdvisorOrg/Model-GGUF"
        assert any(r["recommended"] for r in recs)

        pulled_path = pull("hf://AdvisorOrg/Model-GGUF:Tiny.gguf", cache_dir=cache_dir)
        assert Path(pulled_path).read_bytes() == payload
    finally:
        server.shutdown()
        server.server_close()


def test_cli_inspect_check_chat_and_rust_axum_server(
    synthetic_gguf: Path,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Verify `python -m layerstream` CLI (single-turn + interactive REPL) and Rust `start_server` HTTP + SSE + `/v1/unload`."""
    import io
    import urllib.error
    import urllib.request

    from layerstream import start_server
    from layerstream.__main__ import main as cli_main

    # 1. inspect (human & --json), check (human & --json & failure)
    assert cli_main(["inspect", str(synthetic_gguf)]) == 0
    assert cli_main(["inspect", str(synthetic_gguf), "--json"]) == 0
    assert cli_main(["check", str(synthetic_gguf), "--cpu"]) == 0
    assert cli_main(["check", str(synthetic_gguf), "--cpu", "--json"]) == 0
    assert cli_main(["check", str(tmp_path / "missing.gguf"), "--cpu", "--json"]) == 1

    # 2. Single-turn `chat --prompt` with `--save-state` and `--load-state`
    cli_snap = tmp_path / "cli_chat.kv"
    assert (
        cli_main(
            [
                "chat",
                str(synthetic_gguf),
                "--cpu",
                "--no-direct-io",
                "--ctx-size",
                "128",
                "--batch-size",
                "32",
                "--max-tokens",
                "6",
                "--prompt",
                "a b c",
                "--save-state",
                str(cli_snap),
            ]
        )
        == 0
    )
    assert cli_snap.is_file()

    assert (
        cli_main(
            [
                "chat",
                str(synthetic_gguf),
                "--cpu",
                "--no-direct-io",
                "--ctx-size",
                "128",
                "--batch-size",
                "32",
                "--max-tokens",
                "6",
                "--load-state",
                str(cli_snap),
                "--prompt",
                "a b c d",
                "--quiet-stats",
            ]
        )
        == 0
    )

    # 3. Interactive REPL commands: `/stats`, `a b`, `/save`, `/clear`, `/load`, `/quit`
    repl_snap = tmp_path / "repl.kv"
    repl_inputs = iter(
        [
            "/stats",
            "a b c",
            f"/save {repl_snap}",
            "/clear",
            f"/load {repl_snap}",
            "/quit",
        ]
    )
    monkeypatch.setattr("builtins.input", lambda _prompt="": next(repl_inputs))
    monkeypatch.setattr(sys, "stdout", io.StringIO())
    assert (
        cli_main(
            [
                "chat",
                str(synthetic_gguf),
                "--cpu",
                "--no-direct-io",
                "--ctx-size",
                "128",
                "--batch-size",
                "32",
                "--max-tokens",
                "4",
                "--system",
                "be concise",
            ]
        )
        == 0
    )
    assert repl_snap.is_file()

    # 4. Native Rust `layerstream-server` (`start_server`) HTTP + SSE + Bearer auth + `/v1/unload`
    with start_server(
        str(synthetic_gguf),
        host="127.0.0.1",
        port=0,
        api_key="secret-test-key",
        use_gpu=False,
        ctx_size=128,
        batch_size=32,
        vram_budget_mb=0,
        prefer_direct_io=False,
    ) as srv:
        assert srv.port > 0
        base = f"http://{srv.host}:{srv.port}"
        auth_hdr = {
            "Authorization": "Bearer secret-test-key",
            "Content-Type": "application/json",
        }

        # `/health` is unauthenticated and reports 0-VRAM lazy idle state (`loaded: False`).
        with urllib.request.urlopen(f"{base}/health", timeout=5) as resp:
            health = json.loads(resp.read().decode("utf-8"))
            assert health["status"] == "ok"
            assert health["loaded"] is False

        # `/v1/models` rejects missing/wrong auth with 401 (`authentication_error`).
        with pytest.raises(urllib.error.HTTPError) as exc_info:
            urllib.request.urlopen(f"{base}/v1/models", timeout=5)
        assert exc_info.value.code == 401

        # Authenticated `/v1/models`.
        req_models = urllib.request.Request(f"{base}/v1/models", headers=auth_hdr)
        with urllib.request.urlopen(req_models, timeout=5) as resp:
            models_json = json.loads(resp.read().decode("utf-8"))
            assert len(models_json["data"]) == 1

        # Invalid sampler parameter (`min_p > 1`) returns 400 Bad Request.
        bad_body = json.dumps(
            {"messages": [{"role": "user", "content": "a b"}], "min_p": 1.5}
        ).encode("utf-8")
        req_bad = urllib.request.Request(
            f"{base}/v1/chat/completions", data=bad_body, headers=auth_hdr, method="POST"
        )
        with pytest.raises(urllib.error.HTTPError) as bad_exc:
            urllib.request.urlopen(req_bad, timeout=5)
        assert bad_exc.value.code == 400

        # Non-streaming `/v1/chat/completions` with modern samplers (`min_p`, `repeat_penalty`).
        # Keep greedy `temperature: 0.0` so the tiny random-weights synthetic GGUF does not
        # occasionally sample EOS on token 1.
        chat_body = json.dumps(
            {
                "messages": [{"role": "user", "content": "a b c"}],
                "max_tokens": 6,
                "temperature": 0.0,
                "min_p": 0.05,
                "repeat_penalty": 1.15,
            }
        ).encode("utf-8")
        req_chat = urllib.request.Request(
            f"{base}/v1/chat/completions", data=chat_body, headers=auth_hdr, method="POST"
        )
        with urllib.request.urlopen(req_chat, timeout=15) as resp:
            chat_resp = json.loads(resp.read().decode("utf-8"))
            assert chat_resp["object"] == "chat.completion"
            assert len(chat_resp["choices"][0]["message"]["content"]) > 0

        # Streaming SSE `/v1/chat/completions`.
        sse_body = json.dumps(
            {"messages": [{"role": "user", "content": "a b c"}], "max_tokens": 6, "stream": True}
        ).encode("utf-8")
        req_sse = urllib.request.Request(
            f"{base}/v1/chat/completions", data=sse_body, headers=auth_hdr, method="POST"
        )
        sse_lines: list[str] = []
        with urllib.request.urlopen(req_sse, timeout=15) as resp:
            for raw_line in resp:
                decoded = raw_line.decode("utf-8").strip()
                if decoded.startswith("data:"):
                    sse_lines.append(decoded[5:].strip())
        assert sse_lines[-1] == "[DONE]"
        parsed_chunks = [json.loads(x) for x in sse_lines[:-1]]
        assert any(c["choices"][0]["delta"].get("content") for c in parsed_chunks)

        # Explicit `/v1/unload` evicts active model back to `loaded: False`.
        req_unload = urllib.request.Request(
            f"{base}/v1/unload", data=b"{}", headers=auth_hdr, method="POST"
        )
        with urllib.request.urlopen(req_unload, timeout=10) as resp:
            unloaded = json.loads(resp.read().decode("utf-8"))
            assert unloaded["unloaded"] is True
            assert unloaded["loaded"] is False


@dataclass(frozen=True, slots=True)
class _RecursiveTreeNode:
    label: str
    children: list["_RecursiveTreeNode"]


def test_recursive_dataclass_schema_raises_value_error(monkeypatch: pytest.MonkeyPatch) -> None:
    """Self-referential dataclasses fail cleanly with ValueError instead of RecursionError."""
    import layerstream._schema as ls_schema

    monkeypatch.setattr(ls_schema, "_get_pydantic", lambda: None)
    with pytest.raises(ValueError, match="recursive dataclass '_RecursiveTreeNode'"):
        ls_schema._dataclass_to_json_schema(_RecursiveTreeNode)


@dataclass(frozen=True, slots=True)
class _UnionChild:
    count: int


def test_pass2_python_sdk_hardening_and_async_cancellation(
    synthetic_gguf: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Covers Pass 2 fixes: LayerStreamError, non-blocking getters, schema unions, stream close, async cancel."""
    import asyncio
    import concurrent.futures
    import types as pytypes
    from typing import Any, Literal, Self

    import layerstream._schema as ls_schema
    from layerstream import AsyncOpenAI, LayerStreamError
    from layerstream.__main__ import main as ls_cli_main
    from layerstream._streams import ChatCompletionStream

    @dataclass(frozen=True, slots=True)
    class _UnionParent:
        opt_child: None | _UnionChild  # noqa: RUF036
        lit_child: Literal["absent"] | _UnionChild

    # 1. `_get_pydantic` falls back when pydantic lacks `TypeAdapter` (e.g., Pydantic 1.x).
    ls_schema._get_pydantic.cache_clear()
    monkeypatch.setattr(
        ls_schema.importlib,
        "import_module",
        lambda _name: pytypes.SimpleNamespace(__version__="1.10.0"),
    )
    assert ls_schema._get_pydantic() is None
    monkeypatch.undo()
    ls_schema._get_pydantic.cache_clear()

    # 2. Fallback dataclass union coercion rejects NoneType and non-matching Literal branches.
    monkeypatch.setattr(ls_schema, "_get_pydantic", lambda: None)
    inst = ls_schema._instantiate_dataclass(
        _UnionParent, {"opt_child": {"count": 7}, "lit_child": {"count": 9}}
    )
    assert inst.opt_child == _UnionChild(count=7)
    assert inst.lit_child == _UnionChild(count=9)
    inst_lit = ls_schema._instantiate_dataclass(
        _UnionParent, {"opt_child": None, "lit_child": "absent"}
    )
    assert inst_lit.opt_child is None
    assert inst_lit.lit_child == "absent"
    assert ls_schema._coerce_value_for_type(42, set[int]) == 42
    monkeypatch.undo()

    # 3. ChatCompletionStream.close() discards queued events (including initial role chunk).
    closed_flag = False

    class _FakeTokStream:
        def __iter__(self) -> Self:
            return self

        def __next__(self) -> str:
            raise StopIteration

        def close(self) -> None:
            nonlocal closed_flag
            closed_flag = True

    cstream = ChatCompletionStream(_FakeTokStream(), "id1", 1, "m", False)
    cstream.close()
    assert closed_flag
    assert list(cstream) == []

    # 4. CLI rejects unsupported `--isolated-worker` instead of silently ignoring it.
    with pytest.raises(ValueError, match="--isolated-worker"):
        ls_cli_main(["chat", str(synthetic_gguf), "--isolated-worker", "-p", "hi"])

    # 5. Model getters never block behind a backpressured undrained stream, and runtime errors
    #    are instances of LayerStreamError (which subclasses RuntimeError).
    model = AutoModel.from_pretrained(
        str(synthetic_gguf),
        use_gpu=False,
        ctx_size=256,
        batch_size=64,
        vram_budget_mb=0,
        prefer_direct_io=False,
    )
    backpressured = model.generate("a b c", max_tokens=96, stream=True, temperature=0.0)
    try:
        # Let producer fill the 64-chunk channel so it blocks while holding `inner`.
        time.sleep(0.08)
        t0 = time.perf_counter()
        st = model.stats()
        assert st["loaded"] is True
        assert model.model_path is not None
        assert "loaded=True" in repr(model)
        _ = model.last_summary
        assert time.perf_counter() - t0 < 1.0, "model getters blocked behind undrained stream"
    finally:
        backpressured.close()
        model.unload()

    assert model.stats() == {"loaded": False}
    with pytest.raises(LayerStreamError, match="unloaded"):
        model.generate("a b c", max_tokens=4)

    # 6. AsyncOpenAI collects reasoning + tool_calls through cancellable stream and cancels
    #    cleanly even when the default asyncio executor has only 1 worker!
    async def _run_async_checks() -> None:
        loop = asyncio.get_running_loop()
        old_exec = concurrent.futures.ThreadPoolExecutor(max_workers=1)
        loop.set_default_executor(old_exec)
        try:

            class _FakeStreamModel:
                model_path = "fake.gguf"
                is_loaded = True

                def chat(self, *_args: Any, **kwargs: Any) -> Any:
                    assert kwargs.get("stream") is True

                    class _Toks:
                        def __init__(self) -> None:
                            self.summary = {
                                "prompt_tokens": 3,
                                "completion_tokens": 5,
                                "finish_reason": "stop",
                                "speculation": {
                                    "sweeps": 0,
                                    "drafted_tokens": 0,
                                    "accepted_tokens": 0,
                                },
                            }
                            self._items = iter(
                                [
                                    "<think>plan</think>",
                                    '<tool_call>{"name":"ping","arguments":{"x":1}}</tool_call>',
                                ]
                            )

                        def __iter__(self) -> Self:
                            return self

                        def __next__(self) -> str:
                            return next(self._items)

                        def close(self) -> None:
                            pass

                    return _Toks()

                def generate(self, *_args: Any, **kwargs: Any) -> Any:
                    assert kwargs.get("stream") is True

                    class _SlowToks:
                        summary = None

                        def __init__(self) -> None:
                            self.closed = threading.Event()

                        def __iter__(self) -> Self:
                            return self

                        def __next__(self) -> str:
                            self.closed.wait(timeout=5.0)
                            raise StopIteration

                        def close(self) -> None:
                            self.closed.set()

                    return _SlowToks()

                def unload(self) -> None:
                    self.is_loaded = False

            async with AsyncOpenAI(_FakeStreamModel()) as aclient:
                res = await aclient.chat.completions.create(
                    messages=[{"role": "user", "content": "hi"}],
                    max_tokens=16,
                )
                assert res.choices[0].message.reasoning_content == "plan"
                assert res.choices[0].message.tool_calls is not None
                assert res.choices[0].message.tool_calls[0].function.name == "ping"
                assert res.choices[0].finish_reason == "tool_calls"

                # Cancel a blocked non-streaming completion on a 1-worker default executor:
                # independent cleanup thread must unblock immediately without deadlocking!
                task = asyncio.create_task(aclient.completions.create(prompt="hi", max_tokens=16))
                await asyncio.sleep(0.05)
                task.cancel()
                with pytest.raises(asyncio.CancelledError):
                    await asyncio.wait_for(task, timeout=2.0)
        finally:
            old_exec.shutdown(wait=True)

    asyncio.run(_run_async_checks())
