"""Focused unit tests covering edge cases across `layerstream` Python SDK modules.

Exercises backend discovery, CLI subcommands/REPL, isolated worker validation helpers,
and in-process OpenAI/AsyncOpenAI schema/streaming/fallback paths without external downloads.
"""

from __future__ import annotations

import asyncio
import ctypes
import dataclasses
import enum
import json
import os
import sys
import types
import typing
from collections.abc import Mapping, Sequence
from pathlib import Path
from typing import Any, Literal

import pytest

import layerstream
from layerstream import (
    AutoModel,
    LayerStreamError,
    TokenStream,
    __main__ as cli,
    _schema,
    _streams,
    _worker,
    openai as ls_openai,
)

_LS: Any = layerstream

# ---------------------------------------------------------------------------
# Helpers / lightweight fakes
# ---------------------------------------------------------------------------


class _FakeTokenStream:
    def __init__(
        self,
        pieces: Sequence[str],
        *,
        summary: dict[str, Any] | None = None,
        raise_on_next: BaseException | None = None,
    ) -> None:
        self._it = iter(pieces)
        self.summary = summary
        self.closed = False
        self._raise_on_next = raise_on_next

    def __iter__(self) -> _FakeTokenStream:
        return self

    def __next__(self) -> str:
        if self._raise_on_next is not None:
            exc = self._raise_on_next
            self._raise_on_next = None
            raise exc
        return next(self._it)

    def close(self) -> None:
        self.closed = True


class _FakeBackend:
    def __init__(
        self,
        *,
        model_path: str | None = "/fake/model.gguf",
        chat_reply: str | _FakeTokenStream = "hello",
        gen_reply: str | _FakeTokenStream = "world",
        summary: dict[str, Any] | None = None,
    ) -> None:
        self._loaded = True
        self._model_path = model_path
        self._chat_reply = chat_reply
        self._gen_reply = gen_reply
        self._summary = summary or {
            "prompt_tokens": 4,
            "completion_tokens": 3,
            "finish_reason": "stop",
        }
        self.unloaded = False
        self.kv_cleared = False
        self.saved_paths: list[str] = []
        self.loaded_paths: list[str] = []

    @property
    def is_loaded(self) -> bool:
        return self._loaded

    @property
    def model_path(self) -> str | None:
        return self._model_path if self._loaded else None

    @property
    def last_summary(self) -> dict[str, Any] | None:
        return self._summary

    def stats(self) -> dict[str, Any]:
        return {
            "loaded": self._loaded,
            "model_path": self._model_path,
            "backend_name": "CPU",
            "using_gpu": False,
            "resident_layers": 2,
            "n_layers": 6,
            "cached_kv_tokens": 7,
            "io": {"bytes_read": 1024**3},
        }

    def unload(self) -> None:
        self._loaded = False
        self.unloaded = True

    def generate(self, prompt: str, **kwargs: Any) -> Any:
        if kwargs.get("stream") and isinstance(self._gen_reply, str):
            return _FakeTokenStream([self._gen_reply], summary=self._summary)
        if kwargs.get("return_summary"):
            return self._gen_reply, self._summary
        return self._gen_reply

    def chat(self, messages: Sequence[Mapping[str, Any]], **kwargs: Any) -> Any:
        if kwargs.get("stream") and isinstance(self._chat_reply, str):
            return _FakeTokenStream([self._chat_reply], summary=self._summary)
        if kwargs.get("return_summary"):
            return self._chat_reply, self._summary
        return self._chat_reply

    def tokenize(
        self, text: str, *, add_special: bool = False, parse_special: bool = False
    ) -> list[int]:
        return [1, 2]

    def detokenize(self, tokens: Sequence[int]) -> str:
        return "tok"

    def apply_chat_template(
        self,
        messages: Sequence[Mapping[str, Any]],
        *,
        add_generation_prompt: bool = True,
        tools: Sequence[Mapping[str, Any]] | None = None,
    ) -> str:
        return "prompt"

    def kv_clear(self) -> None:
        self.kv_cleared = True

    def kv_trim(self, pos_min: int) -> bool:
        return pos_min >= 0

    def save_state(self, path: str) -> int:
        self.saved_paths.append(path)
        return 11

    def load_state(self, path: str) -> int:
        self.loaded_paths.append(path)
        return 11


# ---------------------------------------------------------------------------
# layerstream/__init__.py
# ---------------------------------------------------------------------------


def test_configure_native_backends_env_cuda_plugin_local_and_windows(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    fake_pkg = tmp_path / "pkg"
    local_backends = fake_pkg / "_backends"
    local_backends.mkdir(parents=True)
    bad_so = local_backends / "libggml-base.so.0"
    ok_so = local_backends / "libggml-base.so.1"
    ggml_so = local_backends / "libggml.so.0"
    for p in (bad_so, ok_so, ggml_so):
        p.write_bytes(b"\x7fELF")

    env_dir1 = tmp_path / "env1"
    env_dir2 = tmp_path / "env2"
    cuda_dir = tmp_path / "cuda_backends"
    nix_ld_dir = tmp_path / "nix_ld"
    for d in (env_dir1, env_dir2, cuda_dir, nix_ld_dir):
        d.mkdir()
    (nix_ld_dir / "libstdc++.so.6").write_bytes(b"\x7fELF")

    fake_cuda = types.ModuleType("layerstream_cuda13")
    preloaded: list[bool] = []
    fake_cuda.preload_nvidia_libraries = lambda: preloaded.append(True)  # type: ignore[attr-defined]
    fake_cuda.backend_dir = lambda: str(cuda_dir)  # type: ignore[attr-defined]
    monkeypatch.setitem(sys.modules, "layerstream_cuda13", fake_cuda)

    monkeypatch.setattr(layerstream, "__file__", str(fake_pkg / "__init__.py"))
    monkeypatch.setenv("LAYERSTREAM_BACKEND_DIRS", f"{env_dir1}{os.pathsep}{env_dir1}")
    monkeypatch.setenv("LAYERSTREAM_BACKEND_DIR", str(env_dir2))
    monkeypatch.delenv("MESH_LLM_NATIVE_RUNTIME_BUNDLE_DIR", raising=False)
    monkeypatch.setenv("NIX_LD_LIBRARY_PATH", str(nix_ld_dir))

    cdll_calls: list[str] = []

    def fake_cdll(path: str, mode: int = 0) -> object:
        cdll_calls.append(path)
        if path.endswith("libggml-base.so.0"):
            raise OSError("bad so")
        return object()

    monkeypatch.setattr(ctypes, "CDLL", fake_cdll)

    dirs = _LS._configure_native_backends()
    assert preloaded == [True]
    assert str(env_dir1) in dirs
    assert str(env_dir2) in dirs
    assert str(cuda_dir) in dirs
    assert str(local_backends) in dirs
    assert str(ok_so) in cdll_calls
    assert str(ggml_so) in cdll_calls
    assert layerstream.configured_backend_dirs() == dirs
    monkeypatch.delenv("LAYERSTREAM_BACKEND_DIRS", raising=False)
    assert isinstance(layerstream.configured_backend_dirs(), list)


async def test_init_serve_cleanup_automodel_guards_and_async_cm(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    waited: list[bool] = []

    class _FakeServerHandle:
        def __enter__(self) -> _FakeServerHandle:
            return self

        def __exit__(self, *args: object) -> None:
            pass

        def wait(self) -> None:
            waited.append(True)

    monkeypatch.setattr(layerstream, "start_server", lambda *a, **kw: _FakeServerHandle())
    layerstream.serve("fake.gguf", port=9001, use_gpu=False)
    assert waited == [True]

    with pytest.raises(TypeError, match="on_progress"):
        AutoModel.from_pretrained("fake.gguf", on_progress="not-callable")  # type: ignore[arg-type]

    backend = _FakeBackend()
    model: AutoModel = _LS.AutoModel(backend, isolated_worker=False)
    assert model.worker_pid is None
    assert "loaded=True" in repr(model)
    with pytest.raises(ValueError, match="non-negative"):
        model.kv_trim(-1)

    async with model as m:
        assert m is model
    assert backend.unloaded is True
    assert repr(model) == "AutoModel(loaded=False)"

    # Exercise _cleanup_live_resources with both a live stream and live model (including failing close/unload).
    class _BrokenStream(_FakeTokenStream):
        def close(self) -> None:
            super().close()
            raise RuntimeError("close boom")

    class _BrokenBackend(_FakeBackend):
        def unload(self) -> None:
            super().unload()
            raise RuntimeError("unload boom")

    bs = _BrokenStream([])
    ts = TokenStream(bs)  # type: ignore[arg-type]
    bb = _BrokenBackend()
    bm: AutoModel = _LS.AutoModel(bb, isolated_worker=False)
    _LS._cleanup_live_resources()
    assert bs.closed is True
    assert bb.unloaded is True
    del ts, bm


# ---------------------------------------------------------------------------
# layerstream/__main__.py (CLI)
# ---------------------------------------------------------------------------


def test_cli_rust_entrypoint_help_version_and_errors() -> None:
    assert cli.main(["--version"]) == 0
    assert cli.main(["--help"]) == 0
    assert cli.main([]) == 2
    assert cli.main(["nonexistent-command"]) == 2
    assert cli.main(["check", "/definitely/missing/model.gguf", "--cpu"]) == 1
    assert cli.main(["check", "/definitely/missing/model.gguf", "--cpu", "--json"]) == 1


# ---------------------------------------------------------------------------
# layerstream/_worker.py
# ---------------------------------------------------------------------------


def test_worker_main_argument_handling(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(sys, "argv", ["_worker.py"])
    with pytest.raises(SystemExit) as e1:
        _worker._main()
    assert e1.value.code == 2

    monkeypatch.setattr(sys, "argv", ["_worker.py", "--worker-port"])
    with pytest.raises(SystemExit) as e2:
        _worker._main()
    assert e2.value.code == 2

    ports: list[int] = []
    monkeypatch.setattr(_worker, "run_worker_server", lambda port: ports.append(port))
    monkeypatch.setattr(sys, "argv", ["_worker.py", "--worker-port", "55123"])
    _worker._main()
    assert ports == [55123]


# ---------------------------------------------------------------------------
# layerstream/openai.py
# ---------------------------------------------------------------------------


def test_openai_schema_coercion_response_format_and_extra_body(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    assert issubclass(LayerStreamError, RuntimeError)
    # SyncPage iteration and default factory
    empty_page = ls_openai.SyncPage()
    assert list(empty_page) == []

    # AsyncStreamMixin base close() raises NotImplementedError
    class _DummyAsyncStream(ls_openai.AsyncStreamMixin[str]):
        def __next__(self) -> str:
            raise StopIteration

    with pytest.raises(NotImplementedError):
        _DummyAsyncStream().close()

    # _annotation_to_json_schema edge cases
    class _V2Model:
        @classmethod
        def model_json_schema(cls) -> dict[str, Any]:
            return {"type": "object"}

        @classmethod
        def model_validate_json(cls, raw: str) -> dict[str, Any]:
            return {"v2": json.loads(raw)}

    assert _schema._annotation_to_json_schema(Any, "f") == {}
    assert _schema._annotation_to_json_schema(float, "f") == {"type": "number"}
    assert _schema._annotation_to_json_schema(list, "f") == {"type": "array"}
    assert _schema._annotation_to_json_schema(dict, "f") == {"type": "object"}
    assert _schema._annotation_to_json_schema(_V2Model, "f") == {"type": "object"}
    assert _schema._annotation_to_json_schema(tuple, "f") == {"type": "array"}
    assert _schema._annotation_to_json_schema(typing.Tuple, "f") == {"type": "array"}  # noqa: UP006
    assert _schema._annotation_to_json_schema(tuple[()], "f") == {"type": "array", "maxItems": 0}
    assert _schema._annotation_to_json_schema(tuple[int, ...], "f") == {
        "type": "array",
        "items": {"type": "integer"},
    }
    assert _schema._annotation_to_json_schema(dict[str, int], "f") == {
        "type": "object",
        "additionalProperties": {"type": "integer"},
    }
    assert _schema._annotation_to_json_schema(Mapping, "f") == {"type": "object"}
    assert _schema._annotation_to_json_schema(typing.Dict, "f") == {"type": "object"}  # noqa: UP006
    with pytest.raises(TypeError, match="unsupported Literal"):
        _schema._annotation_to_json_schema(Literal[b"bytes"], "f")
    with pytest.raises(TypeError, match="must be 'str'"):
        _schema._annotation_to_json_schema(dict[int, str], "f")
    with pytest.raises(TypeError, match="unsupported dataclass field annotation"):
        _schema._annotation_to_json_schema(set[int], "f")

    # _coerce_value_for_type edge cases
    class _Color(enum.StrEnum):
        RED = "red"

    class _Size(enum.StrEnum):
        SMALL = "small"

    class _NullableEnum(enum.Enum):
        NIL = None
        VAL = "v"

    assert _schema._coerce_value_for_type(None, int) is None
    assert _schema._coerce_value_for_type(None, _NullableEnum) is _NullableEnum.NIL
    assert _schema._coerce_value_for_type(None, _NullableEnum | str) is _NullableEnum.NIL
    assert _schema._coerce_value_for_type(None, _Color | None) is None
    assert _schema._coerce_value_for_type(None, list[int]) is None
    assert _schema._coerce_value_for_type("raw", "ForwardRef") == "raw"
    assert _schema._coerce_value_for_type("not-a-color", _Color | _Size) == "not-a-color"
    assert _schema._coerce_value_for_type([1, 2], tuple) == (1, 2)
    with pytest.raises(TypeError, match="expected list for tuple"):
        _schema._coerce_value_for_type("not-a-list", tuple)
    assert _schema._coerce_value_for_type([1, 2], tuple[int, ...]) == (1, 2)
    assert _schema._coerce_value_for_type([], tuple[()]) == ()
    with pytest.raises(TypeError, match="expected empty tuple"):
        _schema._coerce_value_for_type([1], tuple[()])
    with pytest.raises(TypeError, match="expected tuple of length 2"):
        _schema._coerce_value_for_type([1, 2, 3], tuple[int, int])
    assert _schema._coerce_value_for_type(
        [{"count": 7}], tuple[int, int] | tuple[_SchemaTestDetail]
    ) == (_SchemaTestDetail(count=7),)
    assert _schema._coerce_value_for_type({"k": "red"}, dict[str, _Color]) == {"k": _Color.RED}
    assert _schema._coerce_value_for_type([1, 2], list) == [1, 2]
    with pytest.raises(TypeError, match="expected list"):
        _schema._coerce_value_for_type("not-a-list", list)
    assert _schema._coerce_value_for_type({"a": 1}, dict) == {"a": 1}
    with pytest.raises(TypeError, match="expected dict"):
        _schema._coerce_value_for_type(["not-a-dict"], dict)
    with pytest.raises(TypeError, match="expected None"):
        _schema._coerce_value_for_type("not-none", type(None))
    assert _schema._coerce_value_for_type("passthrough", object) == "passthrough"

    # Fake pydantic path in _dataclass_to_json_schema, _instantiate_dataclass, and parse_structured_text
    @dataclasses.dataclass
    class _SimpleDC:
        x: int

    @dataclasses.dataclass
    class _InitVarDC:
        x: int
        secret: dataclasses.InitVar[str]

        def __post_init__(self, secret: str) -> None:
            _ = secret

    class _FakeAdapter:
        def __init__(self, cls: type[Any]) -> None:
            self._cls = cls

        def json_schema(self) -> dict[str, Any]:
            return {"type": "object", "properties": {"x": {"type": "integer"}}, "required": ["x"]}

        def validate_python(self, data: Mapping[str, Any]) -> Any:
            return self._cls(**data)

        def validate_json(self, raw: str) -> Any:
            return self._cls(**json.loads(raw))

    fake_pyd = types.SimpleNamespace(TypeAdapter=_FakeAdapter)
    monkeypatch.setattr(_schema, "_get_pydantic", lambda: fake_pyd)
    assert _schema._dataclass_to_json_schema(_SimpleDC)["type"] == "object"
    assert _schema._instantiate_dataclass(_SimpleDC, {"x": 7}) == _SimpleDC(x=7)
    assert _schema.parse_structured_text('{"x": 9}', _SimpleDC) == _SimpleDC(x=9)

    @dataclasses.dataclass
    class _SelfFieldDC:
        self: int

    monkeypatch.setattr(_schema, "_get_pydantic", lambda: None)
    with pytest.raises(ValueError, match="required non-field parameter"):
        _schema._dataclass_to_json_schema(_InitVarDC)
    assert "self" in _schema._dataclass_to_json_schema(_SelfFieldDC)["properties"]

    # compile_response_format & parse_structured_text & usage_from_summary
    with pytest.raises(TypeError, match="unsupported response_format class"):
        _schema.compile_response_format(int)
    with pytest.raises(TypeError, match="response_format must be"):
        _schema.compile_response_format(123)
    assert _schema.parse_structured_text("{}", None) is None
    assert _schema.parse_structured_text('{"a": 1}', _V2Model) == {"v2": {"a": 1}}
    assert _schema.parse_structured_text('{"a": 1}', dict) == {"a": 1}
    with pytest.raises(ValueError, match="expected JSON object"):
        _schema.parse_structured_text("[1, 2]", _SimpleDC)
    assert _streams.usage_from_summary(None) is None

    # _merge_extra_body remaining keys
    merged = ls_openai._merge_extra_body(
        {"top_k": 12, "ngram_speculation": False, "max_draft_tokens": 3},
        min_p=0.0,
        top_k=40,
        repeat_penalty=1.0,
        penalty_last_n=64,
        ngram_speculation=True,
        max_draft_tokens=None,
    )
    assert merged == (0.0, 12, 1.0, 64, False, 3)


async def test_openai_streams_model_manager_and_fallback_engines(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # ChatCompletionStream: reasoning + tool_call + unknown delta + finish_reason="tool_calls"
    raw_stream = _FakeTokenStream(
        [
            "<think>plan</think>",
            '<tool_call>{"name": "get_weather", "arguments": {"city": "Berlin"}}</tool_call>',
        ],
        summary={"prompt_tokens": 5, "completion_tokens": 9, "finish_reason": "stop"},
    )
    ccs = ls_openai.ChatCompletionStream(raw_stream, "id1", 100, "m", structured_json=False)
    ccs._enqueue_deltas([{"type": "unknown_event"}])
    chunks = list(ccs)
    assert any(c.choices[0].delta.reasoning_content == "plan" for c in chunks)
    assert any(c.choices[0].delta.tool_calls for c in chunks)
    assert chunks[-1].choices[0].finish_reason == "tool_calls"
    with pytest.raises(StopIteration):
        next(ccs)

    # ChatCompletionStream: structured_json=True + stop finish_reason
    json_stream = _FakeTokenStream(['{"ok": true}'], summary=None)
    ccs2 = ls_openai.ChatCompletionStream(json_stream, "id2", 100, "m", structured_json=True)
    chunks2 = list(ccs2)
    assert any(c.choices[0].delta.content == '{"ok": true}' for c in chunks2)
    assert chunks2[-1].choices[0].finish_reason == "stop"

    # AsyncStreamMixin.__anext__ cancellation closes stream & shuts down its dedicated executor
    cancel_inner = _FakeTokenStream(["x"])
    cancel_stream = ls_openai.CompletionStream(cancel_inner, "id3", 100, "m")
    loop_cancel = asyncio.get_running_loop()
    orig_run_in_exec = loop_cancel.run_in_executor

    def _cancelled_run_in_executor(executor: Any, fn: Any, *args: Any) -> asyncio.Future[Any]:
        fut: asyncio.Future[Any] = loop_cancel.create_future()
        fut.set_exception(asyncio.CancelledError())
        return fut

    monkeypatch.setattr(loop_cancel, "run_in_executor", _cancelled_run_in_executor)
    try:
        with pytest.raises(asyncio.CancelledError):
            await anext(cancel_stream)
    finally:
        monkeypatch.setattr(loop_cancel, "run_in_executor", orig_run_in_exec)
    assert cancel_inner.closed is True

    # Explicit close racing an in-flight read leaves no queued events (#1605)
    class _CloseDuringReadStream:
        def __init__(self, owner_ref: list[Any], *, eof: bool) -> None:
            self._owner_ref = owner_ref
            self._eof = eof
            self.closed = False
            self.summary = {"prompt_tokens": 1, "completion_tokens": 1, "finish_reason": "stop"}

        def __next__(self) -> str:
            self._owner_ref[0].close()
            if self._eof:
                raise StopIteration
            return "late-chunk"

        def close(self) -> None:
            self.closed = True

    for eof_flag in (True, False):
        chat_ref: list[Any] = []
        chat_race = ls_openai.ChatCompletionStream(
            _CloseDuringReadStream(chat_ref, eof=eof_flag),
            "race-chat",
            100,
            "m",
            structured_json=False,
        )
        chat_ref.append(chat_race)
        _ = next(chat_race)  # drain initial assistant role chunk
        assert chat_race._tag_parser is not None
        chat_race._tag_parser.push("<thi")
        with pytest.raises(StopIteration):
            next(chat_race)
        assert not chat_race._pending

        comp_ref: list[Any] = []
        comp_race = ls_openai.CompletionStream(
            _CloseDuringReadStream(comp_ref, eof=eof_flag),
            "race-comp",
            100,
            "m",
        )
        comp_ref.append(comp_race)
        with pytest.raises(StopIteration):
            next(comp_race)

    # _ModelManager: invalid model type, empty resolve, existing AutoModel instance, lazy load
    with pytest.raises(TypeError, match="model must be None"):
        ls_openai.OpenAI(model=12345)

    empty_client = ls_openai.OpenAI()
    with pytest.raises(ValueError, match="no model specified"):
        empty_client.completions.create(prompt="hi")

    # Plain engine without _chat_with_summary / _generate_with_summary
    class _PlainEngine:
        def __init__(self, chat_out: Any, gen_out: Any) -> None:
            self.is_loaded = True
            self.model_path = "/plain/m.gguf"
            self.last_summary = {
                "prompt_tokens": 2,
                "completion_tokens": 2,
                "finish_reason": "stop",
            }
            self._chat_out = chat_out
            self._gen_out = gen_out

        def chat(self, *a: object, **kw: object) -> Any:
            return self._chat_out

        def generate(self, *a: object, **kw: object) -> Any:
            return self._gen_out

        def unload(self) -> None:
            self.is_loaded = False

    plain = _PlainEngine(
        '<tool_call>{"name": "ping", "arguments": {}}</tool_call>',
        "plain-gen",
    )
    client = ls_openai.OpenAI(model=plain)
    assert client.models.list().data[0].id == "/plain/m.gguf"
    plain.last_summary = {"prompt_tokens": 2, "completion_tokens": 3, "finish_reason": "length"}
    chat_resp = client.chat.completions.create(
        model="/plain/m.gguf",
        messages=[{"role": "user", "content": "hi"}],
    )
    assert chat_resp.choices[0].finish_reason == "tool_calls"
    assert chat_resp.usage is not None and chat_resp.usage.total_tokens == 5
    comp_resp = client.completions.create(prompt="hi")
    assert comp_resp.choices[0].text == "plain-gen"
    assert comp_resp.choices[0].finish_reason == "length"
    assert comp_resp.usage is not None and comp_resp.usage.total_tokens == 5

    # Non-string guard branches in _ChatCompletionsResource & _CompletionsResource
    bad_eng = _PlainEngine({"not": "str"}, 999)
    bad_client = ls_openai.OpenAI(model=bad_eng)
    with pytest.raises(TypeError, match="expected string chat completion"):
        bad_client.chat.completions.create(messages=[{"role": "user", "content": "hi"}])
    with pytest.raises(TypeError, match="expected string completion"):
        bad_client.completions.create(prompt="hi")
    monkeypatch.setattr(bad_client.chat.completions, "_create_impl", lambda **kw: "not-a-chat-cmpl")
    with pytest.raises(TypeError, match="expected non-streaming ChatCompletion"):
        bad_client.chat.completions.parse(
            messages=[{"role": "user", "content": "hi"}],
            response_format={"type": "json_object"},
        )

    # Lazy resolve path + single-default-model alias by model_path + AsyncOpenAI.models.list()
    lazy_backend = _FakeBackend(model_path="/lazy/m.gguf")
    monkeypatch.setattr(
        AutoModel,
        "from_pretrained",
        classmethod(lambda cls, *a, **kw: _LS.AutoModel(lazy_backend, isolated_worker=False)),
    )
    # Sync OpenAI.completions.create exercises AutoModel._generate_with_summary
    sync_comp = ls_openai.OpenAI(model=_LS.AutoModel(lazy_backend, isolated_worker=False))
    assert sync_comp.completions.create(prompt="hi").choices[0].text == "world"

    async with ls_openai.AsyncOpenAI() as aclient:
        c_out = await aclient.chat.completions.create(
            model="lazy-spec",
            messages=[{"role": "user", "content": "hi"}],
        )
        assert c_out.choices[0].finish_reason == "stop"
        alias_out = await aclient.completions.create(model="/lazy/m.gguf", prompt="hi")
        assert alias_out.model == "lazy-spec"
        models_page = await aclient.models.list()
        assert [m.id for m in models_page] == ["lazy-spec"]
    assert lazy_backend.unloaded is True


@dataclasses.dataclass
class _SchemaTestDetail:
    count: int


@dataclasses.dataclass
class _SchemaTestItem:
    name: str
    extra: str | _SchemaTestDetail
    num: float | int
    computed: str = dataclasses.field(init=False)

    def __post_init__(self) -> None:
        self.computed = self.name.upper()


async def test_openai_model_manager_concurrency_and_schema_coercion(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    import threading

    from layerstream._schema import (
        _coerce_value_for_type,
        _dataclass_to_json_schema,
        _instantiate_dataclass,
    )

    monkeypatch.setattr(
        "layerstream._schema._get_pydantic",
        lambda: None,
    )

    schema = _dataclass_to_json_schema(_SchemaTestItem)
    assert "computed" not in schema["properties"]
    assert schema["required"] == ["name", "extra", "num"]

    inst = _instantiate_dataclass(
        _SchemaTestItem, {"name": "a", "extra": {"count": 5}, "num": 9007199254740993}
    )
    assert isinstance(inst.extra, _SchemaTestDetail) and inst.extra.count == 5
    assert type(inst.num) is int and inst.num == 9007199254740993
    assert inst.computed == "A"

    assert _coerce_value_for_type(True, bool) is True
    assert _coerce_value_for_type(7, int) == 7
    assert _coerce_value_for_type(3, float) == 3.0
    assert _coerce_value_for_type("ok", str) == "ok"
    assert _coerce_value_for_type([1, 2], list) == [1, 2]
    assert _coerce_value_for_type({"a": 1}, dict) == {"a": 1}
    assert _coerce_value_for_type(None, int | None) is None
    assert _coerce_value_for_type([1], int | str) == [1]

    for bad_val, bad_tp in [
        ("x", bool),
        (True, int),
        ("x", float),
        (123, str),
        ("x", _SchemaTestDetail),
        ("x", list[int]),
        ("x", tuple[int, ...]),
        ("x", dict[str, int]),
    ]:
        with pytest.raises(TypeError):
            _coerce_value_for_type(bad_val, bad_tp)

    with pytest.raises(ValueError, match="out of range"):
        _coerce_value_for_type(10**400, float)

    # Concurrent resolve (wait_evt.wait), error wakeup, stale load after unload_all, and guarded _default_id
    entered = threading.Event()
    release = threading.Event()
    load_count = 0
    fail_next = False
    late_backends: list[_FakeBackend] = []

    def _controlled_load(cls: Any, spec: str, **kw: Any) -> Any:
        nonlocal load_count, fail_next
        load_count += 1
        entered.set()
        release.wait(timeout=5.0)
        if fail_next:
            fail_next = False
            raise RuntimeError("boom")
        b = _FakeBackend(model_path=f"/{spec}.gguf")
        late_backends.append(b)
        return _LS.AutoModel(b, isolated_worker=False)

    monkeypatch.setattr(AutoModel, "from_pretrained", classmethod(_controlled_load))

    # 1. Concurrent resolve for same key waits on wait_evt and loads only once
    client = ls_openai.AsyncOpenAI("A")
    mgr = client._sync_client._mgr
    t1 = asyncio.create_task(asyncio.to_thread(mgr.resolve, "A"))
    await asyncio.to_thread(entered.wait, 5.0)
    t2 = asyncio.create_task(asyncio.to_thread(mgr.resolve, "A"))
    await asyncio.sleep(0.02)
    release.set()
    r1, r2 = await asyncio.gather(t1, t2)
    assert r1[0] == "A" and r2[0] == "A"
    assert load_count == 1
    await client.unload()

    # 2. Failed load clears reservation and wakes waiters
    entered.clear()
    release.clear()
    fail_next = True
    client2 = ls_openai.AsyncOpenAI("A")
    mgr2 = client2._sync_client._mgr
    t_fail = asyncio.create_task(asyncio.to_thread(mgr2.resolve, "A"))
    await asyncio.to_thread(entered.wait, 5.0)
    release.set()
    with pytest.raises(RuntimeError, match="boom"):
        await t_fail
    # Retry succeeds
    assert mgr2.resolve("A")[0] == "A"

    # 3. Guarded _default_id lookup when AsyncOpenAI("A") first resolves "B", then None
    client3 = ls_openai.AsyncOpenAI("A")
    mgr3 = client3._sync_client._mgr
    assert mgr3.resolve("B")[0] == "B"
    assert mgr3.resolve(None)[0] == "A"
    await client3.unload()

    # 4. In-flight load and waiting callers invalidated by unload_all() raise RuntimeError
    entered.clear()
    release.clear()
    before_count = len(late_backends)
    client4 = ls_openai.AsyncOpenAI("A")
    mgr4 = client4._sync_client._mgr
    t_stale = asyncio.create_task(asyncio.to_thread(mgr4.resolve, "A"))
    await asyncio.to_thread(entered.wait, 5.0)
    waiter_entered = threading.Event()
    orig_evt = mgr4._loading["A"]
    orig_wait = orig_evt.wait

    def _tracked_wait(timeout: float | None = None) -> bool:
        waiter_entered.set()
        return orig_wait(timeout)

    orig_evt.wait = _tracked_wait
    t_waiter = asyncio.create_task(asyncio.to_thread(mgr4.resolve, "A"))
    await asyncio.to_thread(waiter_entered.wait, 5.0)
    await client4.unload()
    release.set()
    with pytest.raises(RuntimeError, match="closed during model load"):
        await t_stale
    with pytest.raises(RuntimeError, match="closed during model load"):
        await t_waiter
    assert len(late_backends) == before_count + 1
    assert late_backends[-1].unloaded is True


class _TestColour(enum.StrEnum):
    RED = "red"


class _TestCode(enum.IntEnum):
    ONE = 1


@dataclasses.dataclass
class _TestEnumLitDC:
    colour: Literal[_TestColour.RED]
    code: Literal[_TestCode.ONE]


@pytest.mark.asyncio
async def test_pass2_pr205_enum_literal_detached_cancel_and_async_chat_parity(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    import concurrent.futures
    import threading

    # 1. Fallback Literal coercion accepts StrEnum / IntEnum JSON values while rejecting bool==int.
    monkeypatch.setattr(_schema, "_get_pydantic", lambda: None)
    parsed = _schema.parse_structured_text('{"colour":"red","code":1}', _TestEnumLitDC)
    assert parsed == _TestEnumLitDC(colour=_TestColour.RED, code=_TestCode.ONE)
    with pytest.raises(TypeError):
        _schema.parse_structured_text('{"colour":"red","code":true}', _TestEnumLitDC)

    # 2. Cancelling run_detached while blocked triggers on_cancel and never raises InvalidStateError.
    started = threading.Event()
    release = threading.Event()
    cancelled_item = threading.Event()

    def _slow_open() -> str:
        started.set()
        release.wait(5.0)
        return "orphan-stream"

    t_cancel = asyncio.create_task(
        _streams.run_detached(_slow_open, on_cancel=lambda _v: cancelled_item.set())
    )
    await asyncio.to_thread(started.wait, 5.0)
    t_cancel.cancel()
    with pytest.raises(asyncio.CancelledError):
        await t_cancel
    release.set()
    assert await asyncio.to_thread(cancelled_item.wait, 5.0)

    # Same-turn race: worker completes before awaiting task cancels -> on_cancel still runs.
    loop_race = asyncio.get_running_loop()
    orig_cst = loop_race.call_soon_threadsafe
    queued = threading.Event()
    race_cleaned = threading.Event()

    def _spy_cst(cb: Any, *args: Any, **kwargs: Any) -> Any:
        handle = orig_cst(cb, *args, **kwargs)
        queued.set()
        return handle

    monkeypatch.setattr(loop_race, "call_soon_threadsafe", _spy_cst)
    try:
        t_race = asyncio.create_task(
            _streams.run_detached(lambda: "raced-stream", on_cancel=lambda _v: race_cleaned.set())
        )
        await asyncio.sleep(0)
        assert queued.wait(5.0)
        loop_race.call_soon(t_race.cancel)
        with pytest.raises(asyncio.CancelledError):
            await t_race
    finally:
        monkeypatch.setattr(loop_race, "call_soon_threadsafe", orig_cst)
    assert await asyncio.to_thread(race_cleaned.wait, 5.0)

    # Exception propagation in run_detached works cleanly too.
    def _raise_err() -> str:
        raise ValueError("detached-err")

    with pytest.raises(ValueError, match="detached-err"):
        await _streams.run_detached(_raise_err)

    # 3. Async non-streaming chat preserves canonical multi-<think> joining and whitespace stripping.
    raw_chunks = [
        "<think>first</think>",
        "<think>second</think>",
        "   ",
        '<tool_call>{"name":"ping","arguments":{}}</tool_call>',
    ]
    eng_lock = threading.Lock()

    class _SerialFakeModel:
        is_loaded = True
        model_path = "/fake/serial.gguf"

        def generate(self, prompt: str, **kwargs: Any) -> Any:
            return prompt

        def chat(self, messages: Any, **kwargs: Any) -> Any:
            assert kwargs.get("stream") is True
            eng_lock.acquire()
            idx = 0

            class _Stream:
                summary: typing.ClassVar[dict[str, Any]] = {
                    "prompt_tokens": 2,
                    "completion_tokens": 4,
                    "finish_reason": "stop",
                }

                def __iter__(self) -> _Stream:
                    return self

                def __next__(self) -> str:
                    nonlocal idx
                    if idx >= len(raw_chunks):
                        raise StopIteration
                    out = raw_chunks[idx]
                    idx += 1
                    return out

                def close(self) -> None:
                    if eng_lock.locked():
                        eng_lock.release()

            return _Stream()

        def unload(self) -> None:
            pass

    loop = asyncio.get_running_loop()
    one_worker = concurrent.futures.ThreadPoolExecutor(max_workers=1)
    loop.set_default_executor(one_worker)
    try:
        async with ls_openai.AsyncOpenAI(_SerialFakeModel()) as client:
            r1, r2 = await asyncio.gather(
                client.chat.completions.create(messages=[{"role": "user", "content": "a"}]),
                client.chat.completions.create(messages=[{"role": "user", "content": "b"}]),
            )
            for resp in (r1, r2):
                msg = resp.choices[0].message
                assert msg.reasoning_content == "first\nsecond"
                assert msg.content is None
                assert msg.tool_calls is not None and msg.tool_calls[0].function.name == "ping"

        # Concurrent streaming reads do not deadlock on a 1-worker default executor (#1604).
        release_a = threading.Event()
        stream_b_waiting = threading.Event()

        class _BlockingStream:
            def __init__(self, *, wait_first: bool) -> None:
                self._wait_first = wait_first
                self._done = False
                self.closed = False

            def __next__(self) -> str:
                if self._done:
                    raise StopIteration
                self._done = True
                if self._wait_first:
                    stream_b_waiting.set()
                    assert release_a.wait(timeout=5.0)
                    return "b"
                assert stream_b_waiting.wait(timeout=5.0)
                release_a.set()
                return "a"

            def close(self) -> None:
                self.closed = True

        s_a = ls_openai.CompletionStream(_BlockingStream(wait_first=False), "sa", 100, "m")
        s_b = ls_openai.CompletionStream(_BlockingStream(wait_first=True), "sb", 100, "m")

        async def _drain(stream: ls_openai.CompletionStream) -> list[str]:
            async with stream:
                return [c.choices[0].text for c in [ch async for ch in stream] if c.choices[0].text]

        out_a, out_b = await asyncio.wait_for(asyncio.gather(_drain(s_a), _drain(s_b)), timeout=5.0)
        assert out_a == ["a"] and out_b == ["b"]

        # NullableEnum | None preserves None (Pydantic parity), while NullableEnum | str coerces None.
        class _NullableEnum(enum.Enum):
            NIL = None
            OK = "ok"

        assert _schema._coerce_value_for_type(None, _NullableEnum | None) is None
        assert _schema._coerce_value_for_type(None, _NullableEnum | str) is _NullableEnum.NIL
        assert _schema._coerce_value_for_type(None, _TestColour | str) is None

        # Async stream read failure shuts down its dedicated executor before propagating the error.
        class _FailingStream:
            def __next__(self) -> str:
                raise RuntimeError("stream read exploded")

            def close(self) -> None:
                pass

        err_stream = ls_openai.CompletionStream(_FailingStream(), "se", 100, "m")
        with pytest.raises(RuntimeError, match="stream read exploded"):
            await anext(err_stream)
        assert err_stream._async_executor is None

        # Synchronous close() after await anext() shuts down dedicated executor and keeps aclose() safe.
        class _TwoChunkStream:
            def __init__(self) -> None:
                self._n = 0
                self.closed = False
                self.summary = None

            def __next__(self) -> str:
                self._n += 1
                if self._n > 2:
                    raise StopIteration
                return f"tok{self._n}"

            def close(self) -> None:
                self.closed = True

        for wrapped in (
            _LS.TokenStream(_TwoChunkStream()),
            ls_openai.CompletionStream(_TwoChunkStream(), "sc", 100, "m"),
            ls_openai.ChatCompletionStream(_TwoChunkStream(), "sch", 100, "m", False),
        ):
            _ = await anext(wrapped)
            assert wrapped._async_executor is not None
            wrapped.close()
            assert wrapped._async_executor is None
            await wrapped.aclose()
    finally:
        loop.set_default_executor(concurrent.futures.ThreadPoolExecutor())
        one_worker.shutdown(wait=True)
