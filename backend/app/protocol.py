from dataclasses import dataclass
from typing import Any, Literal

@dataclass(frozen=True)
class ConnectionParams:
    host: str
    port: int
    user: str
    password: str
    sslmode: Literal["disable", "require"]

@dataclass(frozen=True)
class TraceParams:
    base: str
    backend_pid: int | None
    duration_ms: int
    query_like: str | None
    plan: bool
    timeout_s: int

@dataclass(frozen=True)
class StartMessage:
    connection: ConnectionParams
    params: TraceParams

@dataclass(frozen=True)
class StopMessage:
    pass

@dataclass(frozen=True)
class ClearMessage:
    pass

ClientMessage = StartMessage | StopMessage | ClearMessage

def parse_client_message(raw: dict[str, Any]) -> ClientMessage:
    t = raw.get("type")
    if t == "start":
        c = raw["connection"]
        p = raw["params"]
        return StartMessage(
            connection=ConnectionParams(
                host=c["host"], port=int(c["port"]), user=c["user"],
                password=c["password"], sslmode=c["sslmode"],
            ),
            params=TraceParams(
                base=p["base"],
                backend_pid=p.get("backend_pid"),
                duration_ms=int(p["duration_ms"]),
                query_like=p.get("query_like"),
                plan=bool(p["plan"]),
                timeout_s=int(p["timeout_s"]),
            ),
        )
    if t == "stop":
        return StopMessage()
    if t == "clear":
        return ClearMessage()
    raise ValueError(f"unknown client message type: {t!r}")

def event_envelope(event: dict[str, Any], database_name: str) -> dict[str, Any]:
    return {"type": "event", "event": event, "database_name": database_name}

def status_envelope(state: Literal["running", "idle"], reason: str | None = None) -> dict[str, Any]:
    msg: dict[str, Any] = {"type": "status", "state": state}
    if reason is not None:
        msg["reason"] = reason
    return msg

def error_envelope(code: str, message: str) -> dict[str, Any]:
    return {"type": "error", "code": code, "message": message}
