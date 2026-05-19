from app.errors import ErrorCode
from app.protocol import StartMessage, StopMessage, ClearMessage, parse_client_message

def test_error_codes_complete():
    expected = {
        "pg_trace_not_installed",
        "pg_trace_not_preloaded",
        "pg_trace_package_missing",
        "connection_failed",
        "base_not_found",
        "pg_error",
        "socket_error",
        "max_events_reached",
        "session_busy",
    }
    assert {c.value for c in ErrorCode} == expected

def test_parse_start_message():
    raw = {
        "type": "start",
        "connection": {"host": "localhost", "port": 5432, "user": "postgres",
                       "password": "x", "sslmode": "disable"},
        "params": {"base": "postgres", "backend_pid": None, "duration_ms": 50,
                   "query_like": None, "plan": True, "timeout_s": 600},
    }
    msg = parse_client_message(raw)
    assert isinstance(msg, StartMessage)
    assert msg.connection.host == "localhost"
    assert msg.params.plan is True

def test_parse_stop_message():
    assert isinstance(parse_client_message({"type": "stop"}), StopMessage)

def test_parse_clear_message():
    assert isinstance(parse_client_message({"type": "clear"}), ClearMessage)

def test_parse_unknown_message_raises():
    import pytest
    with pytest.raises(ValueError):
        parse_client_message({"type": "nonsense"})
