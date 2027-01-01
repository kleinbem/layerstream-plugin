"""Sync + async context-managed token and OpenAI completion streams (Python 3.12+)."""

from __future__ import annotations

import asyncio
import concurrent.futures
import threading
import typing
from collections import deque
from collections.abc import AsyncIterator, Callable, Iterator, Mapping, Sequence
from types import TracebackType
from typing import Any, override

from ._layerstream import StreamTagParser, normalize_finish_reason
from ._openai_types import (
    ChatCompletionChunk,
    ChoiceDelta,
    ChoiceDeltaToolCall,
    ChoiceDeltaToolCallFunction,
    ChunkChoice,
    Completion,
    CompletionChoice,
    CompletionUsage,
)


def usage_from_summary(summary: Mapping[str, Any] | None) -> CompletionUsage | None:
    if summary is None:
        return None
    p = int(summary.get("prompt_tokens", 0))
    c = int(summary.get("completion_tokens", 0))
    return CompletionUsage(prompt_tokens=p, completion_tokens=c, total_tokens=p + c)


async def run_detached[T](
    fn: Callable[[], T],
    *,
    on_cancel: Callable[[T], None] | None = None,
    daemon: bool = True,
) -> T:
    """Run blocking work on an independent thread so a saturated or single-worker
    default asyncio executor cannot deadlock opens or cleanup. Pass ``daemon=False``
    for teardown operations that must finish reaping child processes even if the
    awaiting task is cancelled before process exit."""
    loop = asyncio.get_running_loop()
    done: asyncio.Future[T] = loop.create_future()

    def _finish(result: T | None, exc: BaseException | None) -> None:
        if done.done():
            if exc is None and on_cancel is not None and result is not None:
                threading.Thread(target=on_cancel, args=(result,), daemon=daemon).start()
            return
        if exc is not None:
            done.set_exception(exc)
        else:
            done.set_result(typing.cast(T, result))

    def _runner() -> None:
        result: T | None = None
        exc: BaseException | None = None
        try:
            result = fn()
        except BaseException as err:  # noqa: BLE001
            exc = err
        try:
            loop.call_soon_threadsafe(_finish, result, exc)
        except RuntimeError:  # pragma: no cover
            if exc is None and on_cancel is not None and result is not None:
                on_cancel(result)

    threading.Thread(target=_runner, daemon=daemon).start()
    try:
        return await done
    except asyncio.CancelledError:
        if (
            on_cancel is not None
            and done.done()
            and not done.cancelled()
            and done.exception() is None
        ):
            threading.Thread(target=on_cancel, args=(done.result(),), daemon=daemon).start()
        raise


class AsyncStreamMixin[T](Iterator[T], AsyncIterator[T]):
    """Generic PEP 695 sync + async context-managed stream base."""

    _async_executor: concurrent.futures.ThreadPoolExecutor | None = None

    def _ensure_async_executor(self) -> concurrent.futures.ThreadPoolExecutor:
        if self._async_executor is None:
            self._async_executor = concurrent.futures.ThreadPoolExecutor(
                max_workers=1,
                thread_name_prefix="layerstream-async-read",
            )
        return self._async_executor

    def _shutdown_async_executor(self) -> None:
        executor = self._async_executor
        if executor is not None:
            self._async_executor = None
            executor.shutdown(wait=False)

    def close(self) -> None:
        raise NotImplementedError

    @override
    def __iter__(self) -> Iterator[T]:
        return self

    def __enter__(self) -> typing.Self:
        return self

    def __exit__(
        self,
        exc_type: type[BaseException] | None = None,
        exc_val: BaseException | None = None,
        exc_tb: TracebackType | None = None,
    ) -> None:
        self.close()

    @override
    def __aiter__(self) -> AsyncIterator[T]:
        return self

    @override
    async def __anext__(self) -> T:
        def _step() -> tuple[bool, T | None]:
            try:
                return True, next(self)
            except StopIteration:
                return False, None

        loop = asyncio.get_running_loop()
        executor = self._ensure_async_executor()
        try:
            has_item, chunk = await loop.run_in_executor(executor, _step)
        except asyncio.CancelledError:
            await run_detached(self.close)
            self._shutdown_async_executor()
            raise
        except Exception:
            self._shutdown_async_executor()
            raise
        if not has_item or chunk is None:
            self._shutdown_async_executor()
            raise StopAsyncIteration
        return chunk

    async def __aenter__(self) -> typing.Self:
        return self

    async def __aexit__(
        self,
        exc_type: type[BaseException] | None = None,
        exc_val: BaseException | None = None,
        exc_tb: TracebackType | None = None,
    ) -> None:
        await self.aclose()

    async def aclose(self) -> None:
        await run_detached(self.close)
        self._shutdown_async_executor()


class ChatCompletionStream(AsyncStreamMixin[ChatCompletionChunk]):
    """Synchronous & asynchronous iterator yielding OpenAI `ChatCompletionChunk` events."""

    def __init__(
        self,
        token_stream: Any,
        req_id: str,
        created: int,
        model_id: str,
        structured_json: bool,
    ) -> None:
        self._stream = token_stream
        self._id = req_id
        self._created = created
        self._model_id = model_id
        self._tag_parser = None if structured_json else StreamTagParser()
        self._lock = threading.Lock()
        self._pending: deque[ChatCompletionChunk] = deque(
            [
                ChatCompletionChunk(
                    id=req_id,
                    created=created,
                    model=model_id,
                    choices=[ChunkChoice(index=0, delta=ChoiceDelta(role="assistant"))],
                )
            ]
        )
        self._finished = False
        self._closed = False

    @override
    def close(self) -> None:
        with self._lock:
            self._closed = True
            self._finished = True
            self._pending.clear()
        self._stream.close()
        self._shutdown_async_executor()

    def _enqueue_deltas(self, deltas: Sequence[Mapping[str, Any]]) -> None:
        for ev in deltas:
            match ev["type"]:
                case "content":
                    delta = ChoiceDelta(content=str(ev["text"]))
                case "reasoning":
                    delta = ChoiceDelta(reasoning_content=str(ev["text"]))
                case "tool_call":
                    delta = ChoiceDelta(
                        tool_calls=[
                            ChoiceDeltaToolCall(
                                index=int(ev["index"]),
                                id=str(ev["id"]),
                                type="function",
                                function=ChoiceDeltaToolCallFunction(
                                    name=str(ev["name"]),
                                    arguments=str(ev["arguments"]),
                                ),
                            )
                        ]
                    )
                case _:
                    continue
            self._pending.append(
                ChatCompletionChunk(
                    id=self._id,
                    created=self._created,
                    model=self._model_id,
                    choices=[ChunkChoice(index=0, delta=delta)],
                )
            )

    @override
    def __next__(self) -> ChatCompletionChunk:
        while True:
            with self._lock:
                if self._pending:
                    return self._pending.popleft()
                if self._finished or self._closed:
                    raise StopIteration
            try:
                piece = next(self._stream)
            except StopIteration:
                with self._lock:
                    if self._closed:
                        self._pending.clear()
                        raise StopIteration from None
                    self._finished = True
                    if self._tag_parser is not None:
                        self._enqueue_deltas(self._tag_parser.flush())
                    summary = getattr(self._stream, "summary", None)
                    raw_reason = summary["finish_reason"] if summary else "stop"
                    finish_reason = normalize_finish_reason(
                        raw_reason,
                        bool(self._tag_parser is not None and self._tag_parser.has_tool_calls),
                    )
                    self._pending.append(
                        ChatCompletionChunk(
                            id=self._id,
                            created=self._created,
                            model=self._model_id,
                            choices=[
                                ChunkChoice(
                                    index=0, delta=ChoiceDelta(), finish_reason=finish_reason
                                )
                            ],
                            usage=usage_from_summary(summary),
                        )
                    )
                    return self._pending.popleft()

            with self._lock:
                if self._closed:
                    self._pending.clear()
                    raise StopIteration
                if self._tag_parser is None:
                    if piece:
                        self._pending.append(
                            ChatCompletionChunk(
                                id=self._id,
                                created=self._created,
                                model=self._model_id,
                                choices=[ChunkChoice(index=0, delta=ChoiceDelta(content=piece))],
                            )
                        )
                else:
                    self._enqueue_deltas(self._tag_parser.push(piece))


class CompletionStream(AsyncStreamMixin[Completion]):
    """Synchronous & asynchronous iterator yielding OpenAI `Completion` text chunks."""

    def __init__(
        self,
        token_stream: Any,
        req_id: str,
        created: int,
        model_id: str,
    ) -> None:
        self._stream = token_stream
        self.req_id = req_id
        self.created = created
        self.model_id = model_id
        self._lock = threading.Lock()
        self._finished = False
        self._closed = False
        self.raw_summary: Mapping[str, Any] | None = None

    @override
    def close(self) -> None:
        with self._lock:
            self._closed = True
            self._finished = True
        self._stream.close()
        self._shutdown_async_executor()

    @override
    def __next__(self) -> Completion:
        with self._lock:
            if self._finished or self._closed:
                raise StopIteration
        try:
            piece = next(self._stream)
            with self._lock:
                if self._closed:
                    raise StopIteration
                return Completion(
                    id=self.req_id,
                    created=self.created,
                    model=self.model_id,
                    choices=[CompletionChoice(text=piece, index=0, finish_reason=None)],
                )
        except StopIteration:
            with self._lock:
                if self._closed:
                    raise StopIteration from None
                self._finished = True
                summary = getattr(self._stream, "summary", None)
                self.raw_summary = summary
                reason = summary["finish_reason"] if summary else "stop"
                return Completion(
                    id=self.req_id,
                    created=self.created,
                    model=self.model_id,
                    choices=[CompletionChoice(text="", index=0, finish_reason=reason)],
                    usage=usage_from_summary(summary),
                )
