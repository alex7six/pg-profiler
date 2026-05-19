import pytest
from unittest.mock import AsyncMock, MagicMock
from app.session import SessionManager, SessionState
from app.protocol import ConnectionParams, TraceParams, StartMessage, StopMessage
from app.pg import ExtensionState


def make_start_msg():
    return StartMessage(
        connection=ConnectionParams(
            host="localhost", port=5432, user="postgres",
            password="x", sslmode="disable",
        ),
        params=TraceParams(
            base="postgres", backend_pid=None, duration_ms=50,
            query_like=None, plan=True, timeout_s=600,
        ),
    )


async def test_initial_state_is_idle():
    session = SessionManager(
        emit=AsyncMock(),
        pg_connect=AsyncMock(),
        trace_reader_factory=MagicMock(),
    )
    assert session.state == SessionState.IDLE


async def test_start_emits_running_status():
    emit = AsyncMock()
    pg = MagicMock()
    pg.check_extension = AsyncMock(return_value=ExtensionState.INSTALLED)
    pg.set_session_guc = AsyncMock()
    pg.resolve_base = AsyncMock(return_value=42)
    pg.fetch_db_map = AsyncMock(return_value={42: "postgres"})
    pg.start_trace = AsyncMock()
    pg.close = AsyncMock()

    reader = MagicMock()
    reader.start = AsyncMock()
    reader.terminate = AsyncMock()

    async def empty_events():
        if False:
            yield {}

    reader.events = empty_events

    session = SessionManager(
        emit=emit,
        pg_connect=AsyncMock(return_value=pg),
        trace_reader_factory=lambda: reader,
    )
    await session.handle(make_start_msg())
    assert session.state == SessionState.RUNNING
    emit.assert_any_call({"type": "status", "state": "running"})


async def test_start_with_extension_not_preloaded_emits_error():
    emit = AsyncMock()
    pg = MagicMock()
    pg.check_extension = AsyncMock(return_value=ExtensionState.NOT_PRELOADED)
    pg.close = AsyncMock()

    session = SessionManager(
        emit=emit,
        pg_connect=AsyncMock(return_value=pg),
        trace_reader_factory=MagicMock(),
    )
    await session.handle(make_start_msg())
    assert session.state == SessionState.IDLE
    error_calls = [c for c in emit.call_args_list if c.args[0].get("type") == "error"]
    assert len(error_calls) == 1
    assert error_calls[0].args[0]["code"] == "pg_trace_not_preloaded"


async def test_stop_calls_pg_trace_stop():
    emit = AsyncMock()
    pg = MagicMock()
    pg.check_extension = AsyncMock(return_value=ExtensionState.INSTALLED)
    pg.set_session_guc = AsyncMock()
    pg.resolve_base = AsyncMock(return_value=42)
    pg.fetch_db_map = AsyncMock(return_value={42: "postgres"})
    pg.start_trace = AsyncMock()
    pg.stop_trace = AsyncMock()
    pg.close = AsyncMock()

    reader = MagicMock()
    reader.start = AsyncMock()
    reader.terminate = AsyncMock()

    async def empty_events():
        if False:
            yield {}

    reader.events = empty_events

    session = SessionManager(
        emit=emit,
        pg_connect=AsyncMock(return_value=pg),
        trace_reader_factory=lambda: reader,
    )
    await session.handle(make_start_msg())
    await session.handle(StopMessage())
    pg.stop_trace.assert_called_once()
    assert session.state == SessionState.IDLE
