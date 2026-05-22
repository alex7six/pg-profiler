import asyncio
import logging
import os
from collections.abc import Awaitable, Callable
from enum import Enum
from pathlib import Path
from typing import Any

from app.errors import ErrorCode
from app.pg import BaseNotFound, ExtensionState, PgClient
from app.protocol import (
    ClearMessage,
    ClientMessage,
    StartMessage,
    StopMessage,
    error_envelope,
    event_envelope,
    status_envelope,
)
from app.trace_reader import TraceReader

logger = logging.getLogger(__name__)


class SessionState(Enum):
    IDLE = "idle"
    RUNNING = "running"


EmitFn = Callable[[dict[str, Any]], Awaitable[None]]
PgConnectFn = Callable[..., Awaitable[PgClient]]
ReaderFactory = Callable[[], TraceReader]


def _default_pg_connect(**kw: Any) -> Awaitable[PgClient]:
    return PgClient.connect(**kw)


def _default_reader_factory() -> TraceReader:
    return TraceReader(
        client_path=Path(os.getenv(
            "PG_TRACE_CLIENT_PATH",
            str(Path(__file__).parent / "reference" / "pg_trace_client.py"),
        )),
        socket_path=Path(os.getenv("PG_TRACE_SOCKET_PATH", "/tmp/pg_trace.sock")),
    )


class SessionManager:
    """One trace session per WS client. State: IDLE | RUNNING."""

    def __init__(
        self,
        *,
        emit: EmitFn,
        pg_connect: PgConnectFn = _default_pg_connect,
        trace_reader_factory: ReaderFactory = _default_reader_factory,
        max_events: int = int(os.getenv("MAX_EVENTS_PER_SESSION", "10000")),
    ) -> None:
        self._emit = emit
        self._pg_connect = pg_connect
        self._reader_factory = trace_reader_factory
        self._max_events = max_events
        self._state = SessionState.IDLE
        self._pg: PgClient | None = None
        self._reader: TraceReader | None = None
        self._stream_task: asyncio.Task[None] | None = None
        self._dbid_map: dict[int, str] = {}
        self._event_count: int = 0

    @property
    def state(self) -> SessionState:
        return self._state

    async def handle(self, msg: ClientMessage) -> None:
        if isinstance(msg, StartMessage):
            await self._handle_start(msg)
        elif isinstance(msg, StopMessage):
            await self._handle_stop(reason="user_stop")
        elif isinstance(msg, ClearMessage):
            logger.info("session: client pressed Clear")

    async def _handle_start(self, msg: StartMessage) -> None:
        if self._state == SessionState.RUNNING:
            logger.warning("session: start ignored, already running")
            return

        # 1. Connect to PG
        try:
            self._pg = await self._pg_connect(
                host=msg.connection.host,
                port=msg.connection.port,
                user=msg.connection.user,
                password=msg.connection.password,
                sslmode=msg.connection.sslmode,
                dbname="postgres",
            )
        except Exception as e:
            await self._emit(error_envelope(ErrorCode.CONNECTION_FAILED.value, str(e)))
            await self._emit(status_envelope("idle", "error"))
            return

        # 2. Check extension state
        try:
            ext = await self._pg.check_extension()
        except Exception as e:
            await self._emit(error_envelope(ErrorCode.PG_ERROR.value, str(e)))
            await self._cleanup_pg()
            await self._emit(status_envelope("idle", "error"))
            return

        if ext == ExtensionState.NOT_PRELOADED:
            await self._emit(error_envelope(
                ErrorCode.PG_TRACE_NOT_PRELOADED.value,
                "pg_trace must be added to shared_preload_libraries in postgresql.conf, then restart the cluster.",
            ))
            await self._cleanup_pg()
            await self._emit(status_envelope("idle", "error"))
            return
        if ext == ExtensionState.PACKAGE_MISSING:
            await self._emit(error_envelope(
                ErrorCode.PG_TRACE_PACKAGE_MISSING.value,
                "The pg_trace package is not installed on this server. See README §Development environment.",
            ))
            await self._cleanup_pg()
            await self._emit(status_envelope("idle", "error"))
            return

        # 3. Resolve base, fetch db map.
        # (pg_trace.plan_format is a server-wide setting from postgresql.conf;
        # it is not set per-session here — that would only affect this control
        # connection, not the backends being traced.)
        try:
            # Empty base = trace all databases (pg_trace database_id := NULL).
            base_oid = await self._pg.resolve_base(msg.params.base) if msg.params.base else None
            self._dbid_map = await self._pg.fetch_db_map()
        except BaseNotFound as e:
            await self._emit(error_envelope(
                ErrorCode.BASE_NOT_FOUND.value, f'Database "{e}" not found.'
            ))
            await self._cleanup_pg()
            await self._emit(status_envelope("idle", "error"))
            return
        except Exception as e:
            await self._emit(error_envelope(ErrorCode.PG_ERROR.value, str(e)))
            await self._cleanup_pg()
            await self._emit(status_envelope("idle", "error"))
            return

        # 4. start_trace
        try:
            await self._pg.start_trace(
                base_oid=base_oid,
                backend_pid=msg.params.backend_pid,
                duration_ms=msg.params.duration_ms,
                query_like=msg.params.query_like,
                plan=msg.params.plan,
                timeout_s=msg.params.timeout_s,
            )
        except Exception as e:
            await self._emit(error_envelope(ErrorCode.PG_ERROR.value, str(e)))
            await self._cleanup_pg()
            await self._emit(status_envelope("idle", "error"))
            return

        # 5. start subprocess (idempotent — already running across cycles is fine)
        if self._reader is None:
            self._reader = self._reader_factory()
        try:
            await self._reader.start()
        except Exception as e:
            await self._emit(error_envelope(ErrorCode.SOCKET_ERROR.value, str(e)))
            try:
                await self._pg.stop_trace()
            except Exception:
                pass
            await self._cleanup_pg()
            await self._emit(status_envelope("idle", "error"))
            return

        self._state = SessionState.RUNNING
        self._event_count = 0
        await self._emit(status_envelope("running"))
        self._stream_task = asyncio.create_task(self._stream_events())

    async def _stream_events(self) -> None:
        assert self._reader is not None
        try:
            async for event in self._reader.events():
                if self._state != SessionState.RUNNING:
                    return
                dbid = event.get("dbid")
                db_name = self._dbid_map.get(int(dbid), str(dbid)) if dbid is not None else ""
                await self._emit(event_envelope(event, db_name))
                self._event_count += 1
                if self._event_count >= self._max_events:
                    await self._on_max_events()
                    return
        except Exception as e:
            await self._emit(error_envelope(ErrorCode.SOCKET_ERROR.value, str(e)))
            await self._handle_stop(reason="error")

    async def _on_max_events(self) -> None:
        if self._pg is not None:
            try:
                await self._pg.stop_trace()
            except Exception as e:
                logger.warning("max_events stop_trace failed: %s", e)
        self._state = SessionState.IDLE
        await self._emit(status_envelope("idle", "max_events_reached"))
        await self._emit(error_envelope(
            ErrorCode.MAX_EVENTS_REACHED.value,
            f"Reached {self._max_events} events; trace auto-stopped. Press Clear Data and Start to continue.",
        ))
        await self._cleanup_pg()

    async def _handle_stop(self, *, reason: str) -> None:
        if self._state != SessionState.RUNNING:
            return
        if self._pg is not None:
            try:
                await self._pg.stop_trace()
            except Exception as e:
                logger.warning("stop_trace failed: %s", e)
        self._state = SessionState.IDLE
        await self._cancel_stream_task()
        await self._emit(status_envelope("idle", reason))
        await self._cleanup_pg()

    async def _cancel_stream_task(self) -> None:
        # The reader subprocess lives across Start/Stop cycles, but its stdout
        # reader task is per-cycle. If we leave the old task blocked on
        # readline(), the next Start spawns a second reader on the same stream
        # and asyncio raises "readuntil() called while another coroutine is
        # already waiting for incoming data".
        task = self._stream_task
        self._stream_task = None
        # On the error path _handle_stop runs *inside* the stream task; never
        # cancel/await the currently running task — it unwinds on its own.
        if task is None or task is asyncio.current_task():
            return
        task.cancel()
        try:
            await task
        except asyncio.CancelledError:
            pass

    async def _cleanup_pg(self) -> None:
        if self._pg is not None:
            try:
                await self._pg.close()
            except Exception:
                pass
            self._pg = None

    async def shutdown(self) -> None:
        """Called on WS disconnect / backend shutdown — terminate subprocess too."""
        if self._state == SessionState.RUNNING:
            await self._handle_stop(reason="error")
        if self._reader is not None:
            await self._reader.terminate()
            self._reader = None
