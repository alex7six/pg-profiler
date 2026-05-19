import asyncio
import json
import logging
import sys
from collections.abc import AsyncIterator
from pathlib import Path
from typing import Any

logger = logging.getLogger(__name__)

PARSE_BUFFER_LIMIT = 1024 * 1024  # 1 MiB — far larger than any real pg_trace event


async def parse_stream(byte_lines: AsyncIterator[bytes]) -> AsyncIterator[dict[str, Any]]:
    """Yield each JSON object found in a stream of stdout bytes.

    Accumulates lines; after each chunk attempts json.loads on the buffer.
    On success: yield, reset. On failure: keep accumulating. Non-JSON noise
    that ends in a parse failure is discarded by dropping leading garbage lines.
    """
    buf = ""
    async for chunk in byte_lines:
        buf += chunk.decode("utf-8", errors="replace")
        try:
            obj = json.loads(buf)
        except json.JSONDecodeError:
            if len(buf) > PARSE_BUFFER_LIMIT:
                # Stuck buffer: drop first line (may have been a malformed { we can't complete)
                logger.warning("parse_stream: buffer exceeded %d bytes, dropping first line", PARSE_BUFFER_LIMIT)
                nl = buf.find("\n")
                buf = buf[nl + 1:] if nl != -1 else ""
                continue
            stripped = buf.lstrip()
            if stripped and not stripped.startswith("{"):
                nl = buf.find("\n")
                if nl != -1:
                    buf = buf[nl + 1:]
            continue
        yield obj
        buf = ""


class TraceReader:
    """Long-running subprocess that reads /tmp/pg_trace.sock.

    Lives across multiple Start/Stop cycles in one session. The Unix socket
    closes between cycles; pg_trace_client.py loops back to connect_to_socket
    on its own. We only terminate() on full cleanup (WS disconnect / shutdown).
    """

    def __init__(self, *, client_path: Path, socket_path: Path) -> None:
        self._client_path = client_path
        self._socket_path = socket_path
        self._proc: asyncio.subprocess.Process | None = None
        self._stderr_task: asyncio.Task[None] | None = None
        self._last_stderr_line: str = ""

    async def start(self) -> None:
        if self._proc is not None and self._proc.returncode is None:
            return
        self._proc = await asyncio.create_subprocess_exec(
            sys.executable,
            str(self._client_path),
            "--format=json",
            f"--unix-socket={self._socket_path}",
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        self._stderr_task = asyncio.create_task(self._drain_stderr())

    async def _drain_stderr(self) -> None:
        assert self._proc is not None and self._proc.stderr is not None
        async for line in self._proc.stderr:
            text = line.decode("utf-8", errors="replace").rstrip()
            if text:
                self._last_stderr_line = text
                logger.warning("pg_trace_client stderr: %s", text)

    @property
    def last_stderr_line(self) -> str:
        return self._last_stderr_line

    async def events(self) -> AsyncIterator[dict[str, Any]]:
        assert self._proc is not None and self._proc.stdout is not None
        async for event in parse_stream(self._read_stdout_lines()):
            yield event

    async def _read_stdout_lines(self) -> AsyncIterator[bytes]:
        assert self._proc is not None and self._proc.stdout is not None
        while True:
            line = await self._proc.stdout.readline()
            if not line:
                return
            yield line

    async def terminate(self) -> None:
        if self._proc is None:
            return
        if self._proc.returncode is None:
            self._proc.terminate()
            try:
                await asyncio.wait_for(self._proc.wait(), timeout=2.0)
            except asyncio.TimeoutError:
                self._proc.kill()
                await self._proc.wait()
        if self._stderr_task is not None:
            self._stderr_task.cancel()
        self._proc = None
        self._stderr_task = None
