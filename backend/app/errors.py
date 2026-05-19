from enum import Enum

class ErrorCode(str, Enum):
    PG_TRACE_NOT_INSTALLED = "pg_trace_not_installed"
    PG_TRACE_NOT_PRELOADED = "pg_trace_not_preloaded"
    PG_TRACE_PACKAGE_MISSING = "pg_trace_package_missing"
    CONNECTION_FAILED = "connection_failed"
    BASE_NOT_FOUND = "base_not_found"
    PG_ERROR = "pg_error"
    SOCKET_ERROR = "socket_error"
    MAX_EVENTS_REACHED = "max_events_reached"
    SESSION_BUSY = "session_busy"
