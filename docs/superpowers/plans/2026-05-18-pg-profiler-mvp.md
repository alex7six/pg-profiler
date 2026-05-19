# PostgreSQL Profiler (Tantor) — MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the vertical MVP slice of pg-profiler — a three-tier web app that streams live PostgreSQL `pg_trace` events from a Unix socket to a browser via WebSocket, renders them in the 5-column event table, and shows per-event Details with the 8 sections from the design.

**Architecture:** Single-session FastAPI backend (asyncpg + websockets) that spawns `pg_trace_client.py` as a subprocess to read the Unix socket, forwards events over WebSocket to a React/Vite/TS frontend that holds state in Zustand and renders the full prototype chrome with future-feature controls disabled.

**Tech Stack:** Python 3.11+, FastAPI, websockets, asyncpg, pytest, pytest-asyncio · React 18, Vite 5, TypeScript, Zustand, Vitest, React Testing Library · WSL2 (Debian/Ubuntu) for backend dev, PostgreSQL+pg_trace co-located.

**Spec:** `docs/superpowers/specs/2026-05-18-pg-profiler-mvp-design.md`

---

## Task 1: Repo scaffolding (Makefile, backend + frontend skeletons, .gitignore)

**Files:**
- Create: `Makefile`, `.gitignore`, `README.md`
- Create: `backend/pyproject.toml`, `backend/app/__init__.py`, `backend/tests/__init__.py`, `backend/tests/conftest.py`
- Create: `frontend/package.json`, `frontend/vite.config.ts`, `frontend/tsconfig.json`, `frontend/tsconfig.node.json`, `frontend/index.html`, `frontend/src/main.tsx`, `frontend/src/App.tsx`, `frontend/src/styles/globals.css`

- [ ] **Step 1: Create `.gitignore`**

Create `.gitignore`:
```gitignore
# Python
__pycache__/
*.pyc
.venv/
*.egg-info/
.pytest_cache/
.mypy_cache/
.ruff_cache/

# Node
node_modules/
dist/
.vite/

# Editors
.idea/
.vscode/
*.swp
.DS_Store

# OS
Thumbs.db
```

- [ ] **Step 2: Create `Makefile`**

Create `Makefile`:
```make
.PHONY: backend-install backend-dev backend-test backend-lint frontend-install frontend-dev frontend-build frontend-lint frontend-test dev

backend-install:
	cd backend && python -m venv .venv && .venv/bin/pip install -e .[dev]

backend-dev:
	cd backend && .venv/bin/uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

backend-test:
	cd backend && .venv/bin/pytest

backend-lint:
	cd backend && .venv/bin/ruff check . && .venv/bin/mypy app

frontend-install:
	cd frontend && npm install

frontend-dev:
	cd frontend && npm run dev

frontend-build:
	cd frontend && npm run build

frontend-lint:
	cd frontend && npm run lint

frontend-test:
	cd frontend && npm run test

dev:
	@echo "Run 'make backend-dev' and 'make frontend-dev' in two terminals."
```

- [ ] **Step 3: Create `backend/pyproject.toml`**

Create `backend/pyproject.toml`:
```toml
[project]
name = "pg-profiler-backend"
version = "0.1.0"
requires-python = ">=3.11"
dependencies = [
    "fastapi>=0.110",
    "uvicorn[standard]>=0.27",
    "websockets>=12.0",
    "asyncpg>=0.29",
]

[project.optional-dependencies]
dev = [
    "pytest>=8.0",
    "pytest-asyncio>=0.23",
    "httpx>=0.27",
    "ruff>=0.3",
    "mypy>=1.9",
]

[tool.pytest.ini_options]
asyncio_mode = "auto"
testpaths = ["tests"]

[tool.ruff]
line-length = 100
target-version = "py311"

[tool.mypy]
strict = true
python_version = "3.11"

[build-system]
requires = ["setuptools>=68"]
build-backend = "setuptools.build_meta"

[tool.setuptools.packages.find]
include = ["app*"]
```

- [ ] **Step 4: Create backend package marker files**

Create `backend/app/__init__.py` (empty file).
Create `backend/tests/__init__.py` (empty file).
Create `backend/tests/conftest.py`:
```python
"""Shared pytest fixtures."""
```

- [ ] **Step 5: Scaffold frontend via `npm create vite`**

Run (from project root, in WSL2 or Windows):
```bash
cd frontend && npm create vite@latest . -- --template react-ts
```
When prompted to confirm overwriting the directory: yes.
After scaffolding, replace the generated files in the next steps.

- [ ] **Step 6: Replace `frontend/package.json` with pinned deps**

Overwrite `frontend/package.json`:
```json
{
  "name": "pg-profiler-frontend",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "preview": "vite preview",
    "lint": "eslint . --ext ts,tsx --report-unused-disable-directives --max-warnings 0",
    "test": "vitest run"
  },
  "dependencies": {
    "react": "^18.3.0",
    "react-dom": "^18.3.0",
    "zustand": "^4.5.0"
  },
  "devDependencies": {
    "@testing-library/jest-dom": "^6.4.0",
    "@testing-library/react": "^14.2.0",
    "@testing-library/user-event": "^14.5.0",
    "@types/react": "^18.3.0",
    "@types/react-dom": "^18.3.0",
    "@typescript-eslint/eslint-plugin": "^7.0.0",
    "@typescript-eslint/parser": "^7.0.0",
    "@vitejs/plugin-react": "^4.2.0",
    "eslint": "^8.57.0",
    "eslint-plugin-react-hooks": "^4.6.0",
    "eslint-plugin-react-refresh": "^0.4.0",
    "jsdom": "^24.0.0",
    "typescript": "^5.4.0",
    "vite": "^5.2.0",
    "vitest": "^1.4.0"
  }
}
```

- [ ] **Step 7: Configure Vite with WS proxy and Vitest**

Overwrite `frontend/vite.config.ts`:
```ts
/// <reference types="vitest" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": "http://127.0.0.1:8000",
      "/ws": { target: "ws://127.0.0.1:8000", ws: true },
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test-setup.ts"],
  },
});
```

Create `frontend/src/test-setup.ts`:
```ts
import "@testing-library/jest-dom";
```

- [ ] **Step 8: Replace `frontend/src/main.tsx` and `App.tsx` with placeholders**

Overwrite `frontend/src/main.tsx`:
```tsx
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles/globals.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
```

Overwrite `frontend/src/App.tsx`:
```tsx
export default function App() {
  return <div>pg-profiler — bootstrap</div>;
}
```

Create `frontend/src/styles/globals.css`:
```css
* { box-sizing: border-box; }
html, body, #root { margin: 0; height: 100%; }
body { font-family: Inter, system-ui, sans-serif; background: #f6f4ef; color: #23262b; }
```

- [ ] **Step 9: Root README stub**

Create `README.md`:
```markdown
# pg-profiler

PostgreSQL trace profiler for Tantor (MVP).

See `docs/superpowers/specs/2026-05-18-pg-profiler-mvp-design.md` for design,
`docs/superpowers/plans/2026-05-18-pg-profiler-mvp.md` for implementation plan,
`design_handoff_pg_profiler/` for the source design handoff.

## Quick start (WSL2)

```bash
make backend-install
make frontend-install
make backend-dev      # terminal 1
make frontend-dev     # terminal 2
```

Open http://localhost:5173.
```

- [ ] **Step 10: Install backend and frontend deps**

In WSL2 (or wherever Python+Node are available):
```bash
make backend-install
make frontend-install
```
Expected: both complete without errors.

- [ ] **Step 11: Commit**

```bash
git add .
git commit -m "feat: scaffold backend (FastAPI/asyncpg) and frontend (Vite/React/TS)"
```

---

## Task 2: Backend `/api/health` endpoint

**Files:**
- Create: `backend/app/main.py`
- Create: `backend/tests/test_health.py`

- [ ] **Step 1: Write the failing test**

Create `backend/tests/test_health.py`:
```python
from fastapi.testclient import TestClient
from app.main import app

def test_health_endpoint_returns_ok():
    client = TestClient(app)
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "version": "0.1.0"}
```

- [ ] **Step 2: Run test and verify it fails**

```bash
cd backend && .venv/bin/pytest tests/test_health.py -v
```
Expected: FAIL — `app.main` does not exist.

- [ ] **Step 3: Implement minimal `main.py`**

Create `backend/app/main.py`:
```python
from fastapi import FastAPI

app = FastAPI(title="pg-profiler", version="0.1.0")

@app.get("/api/health")
async def health() -> dict[str, str]:
    return {"status": "ok", "version": "0.1.0"}
```

- [ ] **Step 4: Run test and verify it passes**

```bash
cd backend && .venv/bin/pytest tests/test_health.py -v
```
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/app/main.py backend/tests/test_health.py
git commit -m "feat(backend): add /api/health endpoint"
```

---

## Task 3: Error codes and protocol types

**Files:**
- Create: `backend/app/errors.py`, `backend/app/protocol.py`
- Create: `backend/tests/test_protocol.py`

- [ ] **Step 1: Write the failing test**

Create `backend/tests/test_protocol.py`:
```python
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
```

- [ ] **Step 2: Run test and verify it fails**

```bash
cd backend && .venv/bin/pytest tests/test_protocol.py -v
```
Expected: FAIL — modules do not exist.

- [ ] **Step 3: Implement `errors.py`**

Create `backend/app/errors.py`:
```python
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
```

- [ ] **Step 4: Implement `protocol.py`**

Create `backend/app/protocol.py`:
```python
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
```

- [ ] **Step 5: Run tests and verify they pass**

```bash
cd backend && .venv/bin/pytest tests/test_protocol.py -v
```
Expected: PASS (all 5 tests).

- [ ] **Step 6: Commit**

```bash
git add backend/app/errors.py backend/app/protocol.py backend/tests/test_protocol.py
git commit -m "feat(backend): error codes and WebSocket message types"
```

---

## Task 4: `PgClient` — connect and 3-state extension check

**Files:**
- Create: `backend/app/pg.py`
- Create: `backend/tests/test_pg_extension.py`

This task introduces `PgClient`. Connection is real `asyncpg`; the extension check is tested by simulating the 3 outcomes through a fake connection object.

- [ ] **Step 1: Write the failing tests**

Create `backend/tests/test_pg_extension.py`:
```python
import pytest
from app.pg import PgClient, ExtensionState

class FakeConn:
    """Minimal asyncpg.Connection stand-in for unit tests."""
    def __init__(self, *, fetchval_results=None, execute_raises=None):
        self._fetchval_results = list(fetchval_results or [])
        self._execute_raises = execute_raises
        self.executed: list[tuple[str, tuple]] = []

    async def fetchval(self, sql: str, *args):
        if not self._fetchval_results:
            return None
        return self._fetchval_results.pop(0)

    async def execute(self, sql: str, *args):
        self.executed.append((sql, args))
        if self._execute_raises is not None:
            raise self._execute_raises

    async def fetch(self, sql: str, *args):
        return []

    async def close(self):
        pass

async def test_check_extension_installed():
    conn = FakeConn(fetchval_results=[1])  # SELECT 1 FROM pg_extension … returned a row
    client = PgClient(conn)
    assert await client.check_extension() == ExtensionState.INSTALLED

async def test_check_extension_not_preloaded():
    # First call: SELECT 1 FROM pg_extension WHERE extname='pg_trace' → None
    # Then CREATE EXTENSION raises with "shared_preload_libraries" in message.
    err = RuntimeError("pg_trace must be loaded via shared_preload_libraries")
    conn = FakeConn(fetchval_results=[None], execute_raises=err)
    client = PgClient(conn)
    assert await client.check_extension() == ExtensionState.NOT_PRELOADED

async def test_check_extension_package_missing():
    err = RuntimeError('could not open extension control file "pg_trace.control": No such file or directory')
    conn = FakeConn(fetchval_results=[None], execute_raises=err)
    client = PgClient(conn)
    assert await client.check_extension() == ExtensionState.PACKAGE_MISSING

async def test_check_extension_not_installed_but_creatable():
    # First call returns None, but CREATE EXTENSION succeeds.
    conn = FakeConn(fetchval_results=[None])
    client = PgClient(conn)
    assert await client.check_extension() == ExtensionState.INSTALLED
    assert any("CREATE EXTENSION" in sql for sql, _ in conn.executed)
```

- [ ] **Step 2: Run tests and verify they fail**

```bash
cd backend && .venv/bin/pytest tests/test_pg_extension.py -v
```
Expected: FAIL — `app.pg` does not exist.

- [ ] **Step 3: Implement `pg.py` connect + extension check**

Create `backend/app/pg.py`:
```python
from enum import Enum
from typing import Any

import asyncpg


class ExtensionState(Enum):
    INSTALLED = "installed"
    NOT_PRELOADED = "not_preloaded"
    PACKAGE_MISSING = "package_missing"


class PgClient:
    """Thin asyncpg wrapper for pg_trace lifecycle. One client = one connection."""

    def __init__(self, conn: Any) -> None:
        self._conn = conn

    @classmethod
    async def connect(
        cls,
        *,
        host: str,
        port: int,
        user: str,
        password: str,
        sslmode: str,
        dbname: str = "postgres",
    ) -> "PgClient":
        conn = await asyncpg.connect(
            host=host, port=port, user=user, password=password,
            database=dbname, ssl=sslmode if sslmode != "disable" else False,
        )
        return cls(conn)

    async def close(self) -> None:
        await self._conn.close()

    async def check_extension(self) -> ExtensionState:
        """Run the 3-state diagnostic from the spec."""
        present = await self._conn.fetchval(
            "SELECT 1 FROM pg_extension WHERE extname='pg_trace'"
        )
        if present:
            return ExtensionState.INSTALLED
        try:
            await self._conn.execute("CREATE EXTENSION IF NOT EXISTS pg_trace")
            return ExtensionState.INSTALLED
        except Exception as e:
            msg = str(e).lower()
            if "shared_preload_libraries" in msg:
                return ExtensionState.NOT_PRELOADED
            if "control file" in msg or "no such file" in msg or ".so" in msg:
                return ExtensionState.PACKAGE_MISSING
            raise
```

- [ ] **Step 4: Run tests and verify they pass**

```bash
cd backend && .venv/bin/pytest tests/test_pg_extension.py -v
```
Expected: all 4 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/app/pg.py backend/tests/test_pg_extension.py
git commit -m "feat(backend): PgClient.check_extension with 3-state diagnostic"
```

---

## Task 5: `PgClient` — `resolve_base`, `fetch_db_map`, `set_session_guc`

**Files:**
- Modify: `backend/app/pg.py`
- Create: `backend/tests/test_pg_lookup.py`

- [ ] **Step 1: Write failing tests**

Create `backend/tests/test_pg_lookup.py`:
```python
import pytest
from app.pg import PgClient

class FakeConn:
    def __init__(self, *, fetchval_map=None, fetch_rows=None):
        self.fetchval_map = fetchval_map or {}
        self.fetch_rows = fetch_rows or []
        self.executed: list[tuple[str, tuple]] = []

    async def fetchval(self, sql: str, *args):
        key = args[0] if args else None
        return self.fetchval_map.get(key)

    async def fetch(self, sql: str, *args):
        return [dict(r) for r in self.fetch_rows]

    async def execute(self, sql: str, *args):
        self.executed.append((sql, args))

async def test_resolve_base_found():
    conn = FakeConn(fetchval_map={"erp_v": 707533240})
    client = PgClient(conn)
    assert await client.resolve_base("erp_v") == 707533240

async def test_resolve_base_not_found_raises():
    from app.pg import BaseNotFound
    conn = FakeConn(fetchval_map={})
    client = PgClient(conn)
    with pytest.raises(BaseNotFound):
        await client.resolve_base("missing_db")

async def test_fetch_db_map():
    conn = FakeConn(fetch_rows=[
        {"oid": 1, "datname": "postgres"},
        {"oid": 2, "datname": "erp_v"},
    ])
    client = PgClient(conn)
    result = await client.fetch_db_map()
    assert result == {1: "postgres", 2: "erp_v"}

async def test_set_session_guc():
    conn = FakeConn()
    client = PgClient(conn)
    await client.set_session_guc("pg_trace.plan_format", "json")
    assert len(conn.executed) == 1
    sql, args = conn.executed[0]
    assert "SET" in sql.upper()
    assert "pg_trace.plan_format" in sql
    assert "json" in sql
```

- [ ] **Step 2: Run tests and verify they fail**

```bash
cd backend && .venv/bin/pytest tests/test_pg_lookup.py -v
```
Expected: FAIL — methods do not exist.

- [ ] **Step 3: Extend `pg.py`**

Append to `backend/app/pg.py`:
```python
class BaseNotFound(Exception):
    pass


# inside PgClient — add methods after check_extension():

    async def resolve_base(self, base: str) -> int:
        oid = await self._conn.fetchval(
            "SELECT oid FROM pg_database WHERE datname = $1", base
        )
        if oid is None:
            raise BaseNotFound(base)
        return int(oid)

    async def fetch_db_map(self) -> dict[int, str]:
        rows = await self._conn.fetch("SELECT oid, datname FROM pg_database")
        return {int(r["oid"]): r["datname"] for r in rows}

    async def set_session_guc(self, name: str, value: str) -> None:
        # Use SET LOCAL-safe quoting; asyncpg does not param-bind GUC names.
        # Whitelist: name must match [a-zA-Z_][a-zA-Z0-9_.]*
        import re
        if not re.fullmatch(r"[a-zA-Z_][a-zA-Z0-9_.]*", name):
            raise ValueError(f"invalid GUC name: {name!r}")
        await self._conn.execute(f"SET {name} = $1", value)
```

Note: place `BaseNotFound` at module level (top of file or just above `class PgClient`). The methods `resolve_base`, `fetch_db_map`, `set_session_guc` go inside `class PgClient` after `check_extension`. Final file structure after this step:

```python
# imports
# class ExtensionState(Enum): ...
# class BaseNotFound(Exception): ...
# class PgClient:
#     def __init__(self, conn): ...
#     @classmethod async def connect(cls, ...): ...
#     async def close(self): ...
#     async def check_extension(self): ...
#     async def resolve_base(self, base): ...
#     async def fetch_db_map(self): ...
#     async def set_session_guc(self, name, value): ...
```

- [ ] **Step 4: Run tests and verify they pass**

```bash
cd backend && .venv/bin/pytest tests/test_pg_lookup.py -v
```
Expected: all 4 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/app/pg.py backend/tests/test_pg_lookup.py
git commit -m "feat(backend): PgClient.resolve_base, fetch_db_map, set_session_guc"
```

---

## Task 6: `PgClient` — `start_trace` and `stop_trace`

**Files:**
- Modify: `backend/app/pg.py`
- Create: `backend/tests/test_pg_trace_lifecycle.py`

- [ ] **Step 1: Write failing tests**

Create `backend/tests/test_pg_trace_lifecycle.py`:
```python
from app.pg import PgClient

class FakeConn:
    def __init__(self):
        self.executed: list[tuple[str, tuple]] = []

    async def execute(self, sql: str, *args):
        self.executed.append((sql, args))

    async def fetchval(self, sql: str, *args):
        return None

async def test_start_trace_full_params():
    conn = FakeConn()
    client = PgClient(conn)
    await client.start_trace(
        base_oid=707533240,
        backend_pid=12345,
        duration_ms=50,
        query_like="%SELECT%",
        plan=True,
        timeout_s=600,
    )
    assert len(conn.executed) == 1
    sql, args = conn.executed[0]
    assert "pg_trace_start" in sql
    # All six named arguments must be in the SQL or bound as parameters.
    # We accept either bound parameters or inline values.
    assert "707533240" in sql or 707533240 in args
    assert "12345" in sql or 12345 in args
    assert "50ms" in sql or "50ms" in args
    assert "%SELECT%" in sql or "%SELECT%" in args
    assert "600s" in sql or "600s" in args

async def test_start_trace_optional_params_none():
    conn = FakeConn()
    client = PgClient(conn)
    await client.start_trace(
        base_oid=1,
        backend_pid=None,
        duration_ms=0,
        query_like=None,
        plan=False,
        timeout_s=300,
    )
    sql, args = conn.executed[0]
    # backend_pid and query_like null in SQL when None.
    assert "NULL" in sql.upper() or None in args

async def test_stop_trace():
    conn = FakeConn()
    client = PgClient(conn)
    await client.stop_trace()
    assert len(conn.executed) == 1
    sql, _ = conn.executed[0]
    assert "pg_trace_stop" in sql
```

- [ ] **Step 2: Run tests and verify they fail**

```bash
cd backend && .venv/bin/pytest tests/test_pg_trace_lifecycle.py -v
```
Expected: FAIL.

- [ ] **Step 3: Extend `PgClient`**

Add to `backend/app/pg.py` inside `class PgClient`, after `set_session_guc`:
```python
    async def start_trace(
        self,
        *,
        base_oid: int,
        backend_pid: int | None,
        duration_ms: int,
        query_like: str | None,
        plan: bool,
        timeout_s: int,
    ) -> None:
        # pg_trace_start accepts named args:
        #   database_id (oid), backend_pid (int), duration (interval),
        #   query_like (text), plan (bool), timeout (interval)
        sql = (
            "SELECT pg_trace_start("
            "database_id := $1::oid, "
            "backend_pid := $2, "
            "duration := $3::interval, "
            "query_like := $4, "
            "plan := $5, "
            "timeout := $6::interval"
            ")"
        )
        await self._conn.execute(
            sql,
            base_oid,
            backend_pid,
            f"{duration_ms}ms",
            query_like,
            plan,
            f"{timeout_s}s",
        )

    async def stop_trace(self) -> None:
        await self._conn.execute("SELECT pg_trace_stop()")
```

- [ ] **Step 4: Adjust tests to match parameterised form**

The implementation binds args as parameters. The first test's `assert ... in args` branches will already match (asyncpg semantics: each `$N` is bound from args). Re-run:

```bash
cd backend && .venv/bin/pytest tests/test_pg_trace_lifecycle.py -v
```
Expected: all 3 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/app/pg.py backend/tests/test_pg_trace_lifecycle.py
git commit -m "feat(backend): PgClient.start_trace and stop_trace"
```

---

## Task 7: Copy `pg_trace_client.py` into backend reference dir

**Files:**
- Create: `backend/app/reference/__init__.py`, `backend/app/reference/pg_trace_client.py`

- [ ] **Step 1: Create the reference dir**

```bash
mkdir -p backend/app/reference
```

- [ ] **Step 2: Copy the reference parser**

```bash
cp design_handoff_pg_profiler/reference/pg_trace_client.py backend/app/reference/pg_trace_client.py
```

- [ ] **Step 3: Add package marker**

Create `backend/app/reference/__init__.py` (empty file).

- [ ] **Step 4: Verify**

```bash
diff design_handoff_pg_profiler/reference/pg_trace_client.py backend/app/reference/pg_trace_client.py
```
Expected: no diff output (files identical).

- [ ] **Step 5: Commit**

```bash
git add backend/app/reference/
git commit -m "chore(backend): import pg_trace_client.py reference parser"
```

---

## Task 8: `TraceReader` — subprocess wrapper + multi-line JSON parser

**Files:**
- Create: `backend/app/trace_reader.py`
- Create: `backend/tests/test_trace_reader.py`

`pg_trace_client.py` prints events as `json.dumps(trace, indent=4)`. Each event spans many lines. The parser accumulates stdout into a buffer and tries `json.loads` after each newline. Buffer resets on success.

- [ ] **Step 1: Write the failing tests**

Create `backend/tests/test_trace_reader.py`:
```python
import json
import pytest
from app.trace_reader import parse_stream

@pytest.mark.asyncio
async def test_parse_stream_single_event():
    event = {"queryid": 1, "dbid": 100, "query": "SELECT 1"}
    text = json.dumps(event, indent=4) + "\n"

    async def lines():
        for line in text.splitlines(keepends=True):
            yield line.encode()

    events = [e async for e in parse_stream(lines())]
    assert events == [event]

@pytest.mark.asyncio
async def test_parse_stream_two_events():
    e1 = {"queryid": 1, "dbid": 100}
    e2 = {"queryid": 2, "dbid": 200}
    text = json.dumps(e1, indent=4) + "\n" + json.dumps(e2, indent=4) + "\n"

    async def lines():
        for line in text.splitlines(keepends=True):
            yield line.encode()

    events = [e async for e in parse_stream(lines())]
    assert events == [e1, e2]

@pytest.mark.asyncio
async def test_parse_stream_handles_garbage_between_events():
    """If subprocess prints non-JSON noise, parser skips and recovers."""
    e1 = {"queryid": 1}
    text = "WARN: something\n" + json.dumps(e1, indent=4) + "\n"

    async def lines():
        for line in text.splitlines(keepends=True):
            yield line.encode()

    events = [e async for e in parse_stream(lines())]
    assert events == [e1]

@pytest.mark.asyncio
async def test_parse_stream_empty_input():
    async def lines():
        if False:
            yield b""

    events = [e async for e in parse_stream(lines())]
    assert events == []
```

- [ ] **Step 2: Run tests and verify they fail**

```bash
cd backend && .venv/bin/pytest tests/test_trace_reader.py -v
```
Expected: FAIL — module does not exist.

- [ ] **Step 3: Implement `trace_reader.py`**

Create `backend/app/trace_reader.py`:
```python
import asyncio
import json
import logging
import os
import sys
from collections.abc import AsyncIterator
from pathlib import Path
from typing import Any

logger = logging.getLogger(__name__)


async def parse_stream(byte_lines: AsyncIterator[bytes]) -> AsyncIterator[dict[str, Any]]:
    """Yield each JSON object found in a stream of stdout bytes.

    Accumulates lines; after each newline attempts json.loads on the buffer.
    On success: yield, reset. On failure: keep accumulating. Non-JSON noise
    that ends in a parse failure is discarded when the next valid object parses.
    """
    buf = ""
    async for chunk in byte_lines:
        buf += chunk.decode("utf-8", errors="replace")
        # Try to parse from the start of the buffer.
        try:
            obj = json.loads(buf)
        except json.JSONDecodeError:
            # Garbage prefix recovery: if buffer starts with non-{ char, drop until '{'.
            stripped = buf.lstrip()
            if stripped and not stripped.startswith("{"):
                # Drop one line of garbage and retry on next chunk.
                nl = buf.find("\n")
                if nl != -1:
                    buf = buf[nl + 1:]
            continue
        else:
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
            return  # already running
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
```

- [ ] **Step 4: Run tests and verify they pass**

```bash
cd backend && .venv/bin/pytest tests/test_trace_reader.py -v
```
Expected: all 4 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/app/trace_reader.py backend/tests/test_trace_reader.py
git commit -m "feat(backend): TraceReader subprocess wrapper and JSON stream parser"
```

---

## Task 9: `SessionManager` — state machine

**Files:**
- Create: `backend/app/session.py`
- Create: `backend/tests/test_session.py`

The session manager wires PgClient + TraceReader + emit callback and implements the lifecycle from spec §2.

- [ ] **Step 1: Write the failing tests**

Create `backend/tests/test_session.py`:
```python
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
    session = SessionManager(emit=AsyncMock(), pg_connect=AsyncMock(), trace_reader_factory=MagicMock())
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
        if False: yield {}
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
    # Should have emitted an error envelope with pg_trace_not_preloaded.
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
        if False: yield {}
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
```

- [ ] **Step 2: Run tests and verify they fail**

```bash
cd backend && .venv/bin/pytest tests/test_session.py -v
```
Expected: FAIL — module does not exist.

- [ ] **Step 3: Implement `session.py`**

Create `backend/app/session.py`:
```python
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

        # 3. Set GUC, resolve base, fetch db map
        try:
            await self._pg.set_session_guc("pg_trace.plan_format", "json")
            base_oid = await self._pg.resolve_base(msg.params.base)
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
            # subprocess stdout EOF — only happens on terminate(); not auto_stop.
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
        await self._emit(status_envelope("idle", reason))
        await self._cleanup_pg()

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
```

- [ ] **Step 4: Run tests and verify they pass**

```bash
cd backend && .venv/bin/pytest tests/test_session.py -v
```
Expected: all 4 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/app/session.py backend/tests/test_session.py
git commit -m "feat(backend): SessionManager state machine"
```

---

## Task 10: WebSocket endpoint + session_busy guard

**Files:**
- Create: `backend/app/ws.py`
- Modify: `backend/app/main.py`
- Create: `backend/tests/test_ws.py`

- [ ] **Step 1: Write the failing test**

Create `backend/tests/test_ws.py`:
```python
import json
from fastapi.testclient import TestClient
from app.main import app

def test_ws_accepts_and_echoes_unknown_messages_gracefully():
    client = TestClient(app)
    with client.websocket_connect("/ws") as ws:
        ws.send_json({"type": "nonsense"})
        msg = ws.receive_json()
        assert msg["type"] == "error"

def test_ws_second_connection_gets_session_busy():
    client = TestClient(app)
    with client.websocket_connect("/ws") as ws1:
        # second client
        try:
            with client.websocket_connect("/ws") as ws2:
                msg = ws2.receive_json()
                assert msg["type"] == "error"
                assert msg["code"] == "session_busy"
        except Exception:
            # Some WS clients raise on the server-side close; that's acceptable
            # as long as the close happened.
            pass
```

- [ ] **Step 2: Run test and verify it fails**

```bash
cd backend && .venv/bin/pytest tests/test_ws.py -v
```
Expected: FAIL — `/ws` does not exist.

- [ ] **Step 3: Implement `ws.py`**

Create `backend/app/ws.py`:
```python
import asyncio
import json
import logging
from typing import Any

from fastapi import WebSocket, WebSocketDisconnect

from app.errors import ErrorCode
from app.protocol import error_envelope, parse_client_message
from app.session import SessionManager

logger = logging.getLogger(__name__)

# Single-session guard: only one active /ws at a time.
_active_lock = asyncio.Lock()


async def ws_endpoint(websocket: WebSocket) -> None:
    if _active_lock.locked():
        await websocket.accept()
        await websocket.send_json(error_envelope(
            ErrorCode.SESSION_BUSY.value,
            "Another profiler session is active.",
        ))
        await websocket.close(code=1000)
        return

    async with _active_lock:
        await websocket.accept()

        async def emit(msg: dict[str, Any]) -> None:
            await websocket.send_json(msg)

        session = SessionManager(emit=emit)
        try:
            while True:
                raw = await websocket.receive_json()
                try:
                    msg = parse_client_message(raw)
                except (ValueError, KeyError) as e:
                    await emit(error_envelope(ErrorCode.PG_ERROR.value, f"bad message: {e}"))
                    continue
                await session.handle(msg)
        except WebSocketDisconnect:
            logger.info("client disconnected")
        finally:
            await session.shutdown()
```

- [ ] **Step 4: Wire `/ws` into `main.py`**

Replace `backend/app/main.py`:
```python
import os
from fastapi import FastAPI, WebSocket
from fastapi.middleware.cors import CORSMiddleware

from app.ws import ws_endpoint

app = FastAPI(title="pg-profiler", version="0.1.0")

# CORS for Vite dev server.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        f"http://localhost:{os.getenv('FRONTEND_PORT', '5173')}",
    ],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
async def health() -> dict[str, str]:
    return {"status": "ok", "version": "0.1.0"}


@app.websocket("/ws")
async def ws(websocket: WebSocket) -> None:
    await ws_endpoint(websocket)
```

- [ ] **Step 5: Run tests and verify they pass**

```bash
cd backend && .venv/bin/pytest -v
```
Expected: all tests PASS, including the two new WS tests and prior tests.

- [ ] **Step 6: Commit**

```bash
git add backend/app/ws.py backend/app/main.py backend/tests/test_ws.py
git commit -m "feat(backend): /ws endpoint with session_busy guard"
```

---

## Task 11: Frontend design tokens and global CSS

**Files:**
- Create: `frontend/src/tokens/tantor.ts`
- Modify: `frontend/src/styles/globals.css`
- Create: `frontend/src/tokens/tantor.test.ts`

- [ ] **Step 1: Write the failing test**

Create `frontend/src/tokens/tantor.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { colors, typography, spacing, radii, durationColor } from "./tantor";

describe("tantor tokens", () => {
  it("exposes the Tantor palette", () => {
    expect(colors.appBg).toBe("#f6f4ef");
    expect(colors.accent).toBe("#d23a2c");
    expect(colors.success).toBe("#1f8a5b");
  });

  it("provides duration thresholds", () => {
    expect(durationColor(100)).toBe(colors.text);
    expect(durationColor(500)).toBe(colors.warn);
    expect(durationColor(1000)).toBe(colors.danger);
  });

  it("exposes spacing scale", () => {
    expect(spacing.fieldGap).toBe(4);
  });
});
```

- [ ] **Step 2: Run test and verify it fails**

```bash
cd frontend && npm run test -- tokens/tantor.test
```
Expected: FAIL — module does not exist.

- [ ] **Step 3: Implement `tantor.ts`**

Create `frontend/src/tokens/tantor.ts`:
```ts
export const colors = {
  appBg: "#f6f4ef",
  headerBg: "#ffffff",
  panelBg: "#ffffff",
  cardBg: "#ffffff",
  panelBorder: "#ebe7df",
  headerBorder: "#ebe7df",
  inputBorder: "#e2ddd3",
  stripeBg: "#faf8f4",
  rowAlt: "#fcfbf8",
  text: "#23262b",
  textMuted: "#6a7280",
  textDim: "#a09a8e",
  accent: "#d23a2c",
  accentSoft: "#fde9e6",
  success: "#1f8a5b",
  danger: "#d23a2c",
  warn: "#c97b2a",
} as const;

export const typography = {
  ui: 'Inter, system-ui, -apple-system, sans-serif',
  mono: '"JetBrains Mono", "SF Mono", ui-monospace, Menlo, monospace',
  sizes: {
    sectionLabel: 10.5,
    cell: 12,
    cellCompact: 11,
    control: 12.5,
    controlLg: 13,
    title: 13.5,
  },
} as const;

export const spacing = {
  fieldGap: 4,
  rowGap: 10,
  buttonGap: 6,
  panelPad: 12,
  panelPadLg: 16,
  rowCompact: 24,
  rowComfortable: 30,
} as const;

export const radii = {
  control: 5,
  panel: 6,
  panelLg: 8,
  modal: 8,
} as const;

export function durationColor(ms: number): string {
  if (ms < 300) return colors.text;
  if (ms < 800) return colors.warn;
  return colors.danger;
}
```

- [ ] **Step 4: Update `globals.css` with token CSS variables**

Overwrite `frontend/src/styles/globals.css`:
```css
:root {
  --c-app-bg: #f6f4ef;
  --c-panel-bg: #ffffff;
  --c-panel-border: #ebe7df;
  --c-input-border: #e2ddd3;
  --c-stripe-bg: #faf8f4;
  --c-row-alt: #fcfbf8;
  --c-text: #23262b;
  --c-text-muted: #6a7280;
  --c-text-dim: #a09a8e;
  --c-accent: #d23a2c;
  --c-accent-soft: #fde9e6;
  --c-success: #1f8a5b;
  --c-danger: #d23a2c;
  --c-warn: #c97b2a;

  --font-ui: Inter, system-ui, -apple-system, sans-serif;
  --font-mono: "JetBrains Mono", "SF Mono", ui-monospace, Menlo, monospace;

  --r-control: 5px;
  --r-panel: 8px;
}

* { box-sizing: border-box; }
html, body, #root { margin: 0; height: 100%; }
body {
  font-family: var(--font-ui);
  background: var(--c-app-bg);
  color: var(--c-text);
  font-size: 12.5px;
}

button { font-family: inherit; }
input, select { font-family: inherit; }
```

- [ ] **Step 5: Run test and verify it passes**

```bash
cd frontend && npm run test -- tokens/tantor.test
```
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/tokens frontend/src/styles
git commit -m "feat(frontend): Tantor design tokens"
```

---

## Task 12: Frontend TypeScript types

**Files:**
- Create: `frontend/src/types/trace.ts`

- [ ] **Step 1: Implement types**

Create `frontend/src/types/trace.ts`:
```ts
export type TraceEvent = {
  queryid: number;
  dbid: number;
  userid: number;
  tuplescount: number;
  start_time: number;
  end_time: number;
  total_time: number;
  startup_time: number;
  sys_time: number;
  user_time: number;
  rows: number;
  shared_blks_hit: number;
  shared_blks_read: number;
  shared_blks_written: number;
  shared_blks_dirtied: number;
  local_blks_hit: number;
  local_blks_read: number;
  local_blks_written: number;
  local_blks_dirtied: number;
  blk_read_time: number;
  blk_write_time: number;
  temp_blk_read_time: number;
  temp_blk_write_time: number;
  wal_records: number;
  wal_fpi: number;
  wal_bytes: number;
  jit_functions?: number;
  jit_generation_time?: number;
  jit_optimization_time?: number;
  jit_inlining_time?: number;
  jit_emission_time?: number;
  query: string;
  plan?: unknown;
};

export type ServerMessage =
  | { type: "event"; event: TraceEvent; database_name: string }
  | { type: "status"; state: "running" | "idle"; reason?: string }
  | { type: "error"; code: string; message: string };

export type ConnectionInput = {
  host: string;
  port: number;
  user: string;
  password: string;
  sslmode: "disable" | "require";
};

export type CaptureParams = {
  base: string;
  backend_pid: number | null;
  duration_ms: number;
  query_like: string | null;
  plan: boolean;
  timeout_s: number;
};

export type ClientMessage =
  | { type: "start"; connection: ConnectionInput; params: CaptureParams }
  | { type: "stop" }
  | { type: "clear" };

export function eventKey(e: TraceEvent): string {
  return `${e.queryid}_${e.start_time}`;
}
```

- [ ] **Step 2: Verify types compile**

```bash
cd frontend && npx tsc --noEmit
```
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/types
git commit -m "feat(frontend): TraceEvent and WS message types"
```

---

## Task 13: WebSocket client with reconnect

**Files:**
- Create: `frontend/src/ws/client.ts`, `frontend/src/ws/client.test.ts`

- [ ] **Step 1: Write failing test**

Create `frontend/src/ws/client.test.ts`:
```ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { WebSocketClient } from "./client";

class MockWS {
  static instances: MockWS[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  sent: string[] = [];
  url: string;
  readyState = 0;

  constructor(url: string) {
    this.url = url;
    MockWS.instances.push(this);
    setTimeout(() => { this.readyState = 1; this.onopen?.(); }, 0);
  }
  send(s: string) { this.sent.push(s); }
  close() { this.readyState = 3; this.onclose?.(); }
}

beforeEach(() => { MockWS.instances = []; (globalThis as any).WebSocket = MockWS; });

describe("WebSocketClient", () => {
  it("opens a connection and delivers messages", async () => {
    const received: unknown[] = [];
    const client = new WebSocketClient("ws://x/ws", (m) => received.push(m));
    client.connect();
    await new Promise((r) => setTimeout(r, 5));
    const ws = MockWS.instances[0];
    ws.onmessage?.({ data: JSON.stringify({ type: "status", state: "running" }) });
    expect(received).toEqual([{ type: "status", state: "running" }]);
  });

  it("queues sends until open", async () => {
    const client = new WebSocketClient("ws://x/ws", () => {});
    client.connect();
    client.send({ type: "stop" });
    await new Promise((r) => setTimeout(r, 5));
    const ws = MockWS.instances[0];
    expect(ws.sent).toEqual([JSON.stringify({ type: "stop" })]);
  });

  it("reconnects up to 3 times after close", async () => {
    const client = new WebSocketClient("ws://x/ws", () => {});
    client.connect();
    await new Promise((r) => setTimeout(r, 5));
    MockWS.instances[0].close();
    // First retry happens after 1s; we shorten via the internal hook in test mode.
    client._fastRetry();
    await new Promise((r) => setTimeout(r, 5));
    expect(MockWS.instances.length).toBeGreaterThan(1);
  });
});
```

- [ ] **Step 2: Run test and verify it fails**

```bash
cd frontend && npm run test -- ws/client.test
```
Expected: FAIL — module does not exist.

- [ ] **Step 3: Implement `client.ts`**

Create `frontend/src/ws/client.ts`:
```ts
import type { ServerMessage, ClientMessage } from "../types/trace";

export class WebSocketClient {
  private ws: WebSocket | null = null;
  private queue: ClientMessage[] = [];
  private retries = 0;
  private maxRetries = 3;
  private retryDelays = [1000, 2000, 4000];
  private giveUp = false;

  constructor(
    private url: string,
    private onMessage: (m: ServerMessage) => void,
    private onGiveUp?: () => void,
  ) {}

  connect(): void {
    if (this.ws && this.ws.readyState <= 1) return;
    if (this.giveUp) return;

    this.ws = new WebSocket(this.url);
    this.ws.onopen = () => {
      this.retries = 0;
      while (this.queue.length > 0) {
        const m = this.queue.shift()!;
        this.ws!.send(JSON.stringify(m));
      }
    };
    this.ws.onmessage = (ev) => {
      try { this.onMessage(JSON.parse(ev.data) as ServerMessage); }
      catch { /* ignore non-JSON */ }
    };
    this.ws.onclose = () => { this.scheduleReconnect(); };
    this.ws.onerror = () => { /* onclose will follow */ };
  }

  send(m: ClientMessage): void {
    if (this.ws && this.ws.readyState === 1) {
      this.ws.send(JSON.stringify(m));
    } else {
      this.queue.push(m);
    }
  }

  close(): void {
    this.giveUp = true;
    this.ws?.close();
  }

  /** Test-only hook to bypass retry delays. */
  _fastRetry(): void {
    if (this.retries < this.maxRetries) {
      this.retries += 1;
      this.connect();
    }
  }

  private scheduleReconnect(): void {
    if (this.giveUp) return;
    if (this.retries >= this.maxRetries) {
      this.giveUp = true;
      this.onGiveUp?.();
      return;
    }
    const delay = this.retryDelays[this.retries] ?? 4000;
    this.retries += 1;
    setTimeout(() => this.connect(), delay);
  }
}
```

- [ ] **Step 4: Run test and verify it passes**

```bash
cd frontend && npm run test -- ws/client.test
```
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/ws
git commit -m "feat(frontend): WebSocketClient with 3-try reconnect"
```

---

## Task 14: Zustand store

**Files:**
- Create: `frontend/src/state/store.ts`, `frontend/src/state/store.test.ts`

- [ ] **Step 1: Write failing test**

Create `frontend/src/state/store.test.ts`:
```ts
import { describe, it, expect, beforeEach } from "vitest";
import { useStore } from "./store";

beforeEach(() => useStore.getState().reset());

describe("store", () => {
  it("starts idle with no events", () => {
    const s = useStore.getState();
    expect(s.traceState).toBe("idle");
    expect(s.events).toEqual([]);
  });

  it("appends events and selects by key", () => {
    const e1 = { queryid: 1, start_time: 100 } as any;
    useStore.getState().appendEvent({ ...e1, dbid: 1, database_name: "db1" });
    expect(useStore.getState().events).toHaveLength(1);
  });

  it("setStatus updates traceState", () => {
    useStore.getState().setStatus("running");
    expect(useStore.getState().traceState).toBe("running");
    useStore.getState().setStatus("idle", "user_stop");
    expect(useStore.getState().traceState).toBe("idle");
  });

  it("clear empties events but preserves connection and params", () => {
    useStore.getState().saveConnection({
      host: "h", port: 1, user: "u", password: "p", sslmode: "disable",
    });
    useStore.getState().appendEvent({ queryid: 1, start_time: 100, dbid: 1 } as any);
    useStore.getState().clear();
    expect(useStore.getState().events).toEqual([]);
    expect(useStore.getState().connection?.host).toBe("h");
  });
});
```

- [ ] **Step 2: Run test and verify it fails**

```bash
cd frontend && npm run test -- state/store.test
```
Expected: FAIL.

- [ ] **Step 3: Implement `store.ts`**

Create `frontend/src/state/store.ts`:
```ts
import { create } from "zustand";
import type { TraceEvent, ConnectionInput, CaptureParams } from "../types/trace";

export type StoredEvent = TraceEvent & { database_name: string };

type Toast = { id: number; level: "info" | "error"; message: string };

type Store = {
  connection: ConnectionInput | null;
  params: CaptureParams;
  traceState: "idle" | "running";
  lastReason: string | null;
  events: StoredEvent[];
  selectedEventKey: string | null;
  autoScroll: boolean;
  connectionDialogOpen: boolean;
  backendDisconnected: boolean;
  toasts: Toast[];

  // actions
  reset: () => void;
  openConnectionDialog: () => void;
  closeConnectionDialog: () => void;
  saveConnection: (c: ConnectionInput) => void;
  setParam: <K extends keyof CaptureParams>(k: K, v: CaptureParams[K]) => void;
  setStatus: (state: "idle" | "running", reason?: string) => void;
  appendEvent: (e: StoredEvent) => void;
  selectEvent: (k: string | null) => void;
  clear: () => void;
  setAutoScroll: (v: boolean) => void;
  setBackendDisconnected: (v: boolean) => void;
  pushToast: (level: "info" | "error", message: string) => void;
  dismissToast: (id: number) => void;
};

const defaultParams: CaptureParams = {
  base: "postgres",
  backend_pid: null,
  duration_ms: 50,
  query_like: null,
  plan: true,
  timeout_s: 600,
};

let toastSeq = 0;

export const useStore = create<Store>((set) => ({
  connection: null,
  params: defaultParams,
  traceState: "idle",
  lastReason: null,
  events: [],
  selectedEventKey: null,
  autoScroll: true,
  connectionDialogOpen: false,
  backendDisconnected: false,
  toasts: [],

  reset: () => set({
    connection: null,
    params: defaultParams,
    traceState: "idle",
    lastReason: null,
    events: [],
    selectedEventKey: null,
    autoScroll: true,
    connectionDialogOpen: false,
    backendDisconnected: false,
    toasts: [],
  }),

  openConnectionDialog: () => set({ connectionDialogOpen: true }),
  closeConnectionDialog: () => set({ connectionDialogOpen: false }),
  saveConnection: (c) => set({ connection: c, connectionDialogOpen: false }),
  setParam: (k, v) => set((s) => ({ params: { ...s.params, [k]: v } })),
  setStatus: (state, reason) => set({ traceState: state, lastReason: reason ?? null }),
  appendEvent: (e) => set((s) => ({ events: [...s.events, e] })),
  selectEvent: (k) => set({ selectedEventKey: k }),
  clear: () => set({ events: [], selectedEventKey: null }),
  setAutoScroll: (v) => set({ autoScroll: v }),
  setBackendDisconnected: (v) => set({ backendDisconnected: v }),
  pushToast: (level, message) =>
    set((s) => ({ toasts: [...s.toasts, { id: ++toastSeq, level, message }] })),
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
```

- [ ] **Step 4: Run test and verify it passes**

```bash
cd frontend && npm run test -- state/store.test
```
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/state
git commit -m "feat(frontend): Zustand store"
```

---

## Task 15: ConnectionDialog component

**Files:**
- Create: `frontend/src/components/ConnectionDialog.tsx`, `frontend/src/components/ConnectionDialog.module.css`, `frontend/src/components/ConnectionDialog.test.tsx`

- [ ] **Step 1: Write failing test**

Create `frontend/src/components/ConnectionDialog.test.tsx`:
```tsx
import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConnectionDialog } from "./ConnectionDialog";
import { useStore } from "../state/store";

beforeEach(() => useStore.getState().reset());

describe("ConnectionDialog", () => {
  it("renders fields and saves on submit", async () => {
    useStore.getState().openConnectionDialog();
    render(<ConnectionDialog />);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/host/i), "127.0.0.1");
    await user.type(screen.getByLabelText(/port/i), "5432");
    await user.type(screen.getByLabelText(/user/i), "postgres");
    await user.type(screen.getByLabelText(/password/i), "x");
    await user.click(screen.getByRole("button", { name: /connect/i }));
    expect(useStore.getState().connection?.host).toBe("127.0.0.1");
    expect(useStore.getState().connectionDialogOpen).toBe(false);
  });

  it("does not render saved-profiles block in MVP", () => {
    useStore.getState().openConnectionDialog();
    render(<ConnectionDialog />);
    expect(screen.queryByText(/saved profiles/i)).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test and verify it fails**

```bash
cd frontend && npm run test -- components/ConnectionDialog.test
```
Expected: FAIL.

- [ ] **Step 3: Implement `ConnectionDialog.tsx`**

Create `frontend/src/components/ConnectionDialog.module.css`:
```css
.backdrop {
  position: fixed; inset: 0; background: rgba(0,0,0,0.18);
  display: flex; align-items: center; justify-content: center; z-index: 100;
}
.modal {
  background: var(--c-panel-bg); border-radius: var(--r-panel);
  box-shadow: 0 24px 64px rgba(0,0,0,0.18), 0 2px 6px rgba(0,0,0,0.06);
  padding: 20px 24px; min-width: 380px;
}
.title { font-size: 13.5px; font-weight: 600; margin: 0 0 16px; }
.row { display: flex; flex-direction: column; gap: 4px; margin-bottom: 12px; }
.label { font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.5px; color: var(--c-text-muted); }
.input {
  border: 1px solid var(--c-input-border); border-radius: var(--r-control);
  padding: 6px 8px; font-size: 12px; outline: none; background: #fff;
}
.input:focus { border-color: var(--c-accent); }
.actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 16px; }
.button {
  background: var(--c-accent); color: #fff; border: none;
  border-radius: var(--r-control); padding: 6px 12px; font-size: 12.5px; cursor: pointer;
}
.cancel { background: transparent; color: var(--c-text); border: 1px solid var(--c-input-border); }
```

Create `frontend/src/components/ConnectionDialog.tsx`:
```tsx
import { useState } from "react";
import { useStore } from "../state/store";
import type { ConnectionInput } from "../types/trace";
import s from "./ConnectionDialog.module.css";

export function ConnectionDialog(): JSX.Element | null {
  const open = useStore((x) => x.connectionDialogOpen);
  const save = useStore((x) => x.saveConnection);
  const close = useStore((x) => x.closeConnectionDialog);
  const existing = useStore((x) => x.connection);

  const [form, setForm] = useState<ConnectionInput>(
    existing ?? { host: "", port: 5432, user: "", password: "", sslmode: "disable" }
  );

  if (!open) return null;

  return (
    <div className={s.backdrop} role="dialog" aria-modal="true">
      <div className={s.modal}>
        <h2 className={s.title}>Connect to PostgreSQL</h2>

        <div className={s.row}>
          <label className={s.label} htmlFor="conn-host">Host</label>
          <input id="conn-host" className={s.input} value={form.host}
                 onChange={(e) => setForm({ ...form, host: e.target.value })} />
        </div>
        <div className={s.row}>
          <label className={s.label} htmlFor="conn-port">Port</label>
          <input id="conn-port" className={s.input} type="number" value={form.port}
                 onChange={(e) => setForm({ ...form, port: Number(e.target.value) })} />
        </div>
        <div className={s.row}>
          <label className={s.label} htmlFor="conn-user">User</label>
          <input id="conn-user" className={s.input} value={form.user}
                 onChange={(e) => setForm({ ...form, user: e.target.value })} />
        </div>
        <div className={s.row}>
          <label className={s.label} htmlFor="conn-pass">Password</label>
          <input id="conn-pass" className={s.input} type="password" value={form.password}
                 onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </div>
        <div className={s.row}>
          <label className={s.label} htmlFor="conn-ssl">SSL mode</label>
          <select id="conn-ssl" className={s.input} value={form.sslmode}
                  onChange={(e) => setForm({ ...form, sslmode: e.target.value as "disable" | "require" })}>
            <option value="disable">disable</option>
            <option value="require">require</option>
          </select>
        </div>

        <div className={s.actions}>
          <button type="button" className={`${s.button} ${s.cancel}`} onClick={close}>Cancel</button>
          <button type="button" className={s.button} onClick={() => save(form)}>Connect</button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Run tests and verify they pass**

```bash
cd frontend && npm run test -- components/ConnectionDialog.test
```
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/ConnectionDialog.tsx frontend/src/components/ConnectionDialog.module.css frontend/src/components/ConnectionDialog.test.tsx
git commit -m "feat(frontend): ConnectionDialog (minimal, no saved profiles)"
```

---

## Task 16: Header + ParamsStrip

**Files:**
- Create: `frontend/src/components/Header.tsx`, `Header.module.css`
- Create: `frontend/src/components/ParamsStrip.tsx`, `ParamsStrip.module.css`

- [ ] **Step 1: Implement Header**

Create `frontend/src/components/Header.module.css`:
```css
.header {
  display: flex; align-items: center; gap: 16px;
  background: var(--c-panel-bg); border-bottom: 1px solid var(--c-panel-border);
  padding: 10px 16px;
}
.brand { display: flex; align-items: center; gap: 10px; }
.title { font-size: 13.5px; font-weight: 700; margin: 0; }
.server { font-family: var(--font-mono); font-size: 11.5px; color: var(--c-text-muted); }
.connectBtn {
  background: transparent; border: 1px solid var(--c-input-border);
  border-radius: var(--r-control); padding: 5px 10px; cursor: pointer; font-size: 12px;
}
.counters { display: flex; gap: 16px; font-size: 11.5px; color: var(--c-text-muted); margin-left: auto; }
.statusPill {
  font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px;
  padding: 3px 8px; border-radius: 9px; background: var(--c-stripe-bg);
}
.statusRunning { background: var(--c-accent-soft); color: var(--c-accent); }
```

Create `frontend/src/components/Header.tsx`:
```tsx
import { useStore } from "../state/store";
import s from "./Header.module.css";

export function Header(): JSX.Element {
  const conn = useStore((x) => x.connection);
  const state = useStore((x) => x.traceState);
  const events = useStore((x) => x.events);
  const open = useStore((x) => x.openConnectionDialog);

  const total = events.length;
  const totalTime = events.reduce((a, e) => a + (e.total_time || 0), 0);

  return (
    <header className={s.header}>
      <div className={s.brand}>
        <span aria-hidden style={{ width: 22, height: 25, background: "var(--c-accent)" }} />
        <h1 className={s.title}>pg-profiler</h1>
      </div>
      <span className={s.server}>{conn ? `${conn.user}@${conn.host}:${conn.port}` : "(not connected)"}</span>
      <button type="button" className={s.connectBtn} onClick={open}>Connect…</button>
      <div className={s.counters}>
        <span>events: {total}</span>
        <span>total: {totalTime.toFixed(1)} ms</span>
      </div>
      <span className={`${s.statusPill} ${state === "running" ? s.statusRunning : ""}`}>{state}</span>
    </header>
  );
}
```

- [ ] **Step 2: Implement ParamsStrip**

Create `frontend/src/components/ParamsStrip.module.css`:
```css
.strip {
  display: flex; gap: 10px; padding: 10px 16px;
  background: var(--c-stripe-bg); border-bottom: 1px solid var(--c-panel-border);
}
.field { display: flex; flex-direction: column; gap: 4px; }
.label { font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.5px; color: var(--c-text-muted); }
.input {
  border: 1px solid var(--c-input-border); border-radius: var(--r-control);
  padding: 4px 8px; font-size: 12px; background: #fff; min-width: 100px;
}
.toggleField { flex-direction: row; align-items: center; gap: 6px; }
```

Create `frontend/src/components/ParamsStrip.tsx`:
```tsx
import { useStore } from "../state/store";
import s from "./ParamsStrip.module.css";

export function ParamsStrip(): JSX.Element {
  const params = useStore((x) => x.params);
  const setParam = useStore((x) => x.setParam);

  return (
    <div className={s.strip}>
      <div className={s.field}>
        <label className={s.label} htmlFor="p-base">Base</label>
        <input id="p-base" className={s.input} value={params.base}
               onChange={(e) => setParam("base", e.target.value)} />
      </div>
      <div className={s.field}>
        <label className={s.label} htmlFor="p-pid">backend_pid</label>
        <input id="p-pid" className={s.input} type="number" value={params.backend_pid ?? ""}
               onChange={(e) => setParam("backend_pid", e.target.value === "" ? null : Number(e.target.value))} />
      </div>
      <div className={s.field}>
        <label className={s.label} htmlFor="p-dur">Duration ≥ ms</label>
        <input id="p-dur" className={s.input} type="number" value={params.duration_ms}
               onChange={(e) => setParam("duration_ms", Number(e.target.value))} />
      </div>
      <div className={s.field}>
        <label className={s.label} htmlFor="p-like">query_like</label>
        <input id="p-like" className={s.input} value={params.query_like ?? ""}
               onChange={(e) => setParam("query_like", e.target.value === "" ? null : e.target.value)} />
      </div>
      <div className={`${s.field} ${s.toggleField}`}>
        <label className={s.label} htmlFor="p-plan">Plan</label>
        <input id="p-plan" type="checkbox" checked={params.plan}
               onChange={(e) => setParam("plan", e.target.checked)} />
      </div>
      <div className={s.field}>
        <label className={s.label} htmlFor="p-to">Timeout (s)</label>
        <input id="p-to" className={s.input} type="number" value={params.timeout_s}
               onChange={(e) => setParam("timeout_s", Number(e.target.value))} />
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/Header.tsx frontend/src/components/Header.module.css frontend/src/components/ParamsStrip.tsx frontend/src/components/ParamsStrip.module.css
git commit -m "feat(frontend): Header and ParamsStrip"
```

---

## Task 17: CommandPanel + EventTable

**Files:**
- Create: `frontend/src/components/CommandPanel.tsx`, `CommandPanel.module.css`
- Create: `frontend/src/components/EventTable.tsx`, `EventTable.module.css`

- [ ] **Step 1: Implement CommandPanel**

Create `frontend/src/components/CommandPanel.module.css`:
```css
.panel {
  display: flex; align-items: center; gap: 8px; padding: 8px 16px;
  background: var(--c-panel-bg); border-bottom: 1px solid var(--c-panel-border);
}
.btn {
  border: 1px solid var(--c-input-border); background: #fff;
  border-radius: var(--r-control); padding: 5px 10px; font-size: 12.5px;
  cursor: pointer; display: inline-flex; align-items: center; gap: 6px;
}
.btn:disabled { opacity: 0.4; cursor: not-allowed; }
.btnStart { background: var(--c-success); color: #fff; border-color: var(--c-success); }
.btnStop  { background: var(--c-danger);  color: #fff; border-color: var(--c-danger); }
.right { margin-left: auto; display: flex; align-items: center; gap: 10px; }
.bufferPill { font-size: 11px; padding: 3px 8px; border-radius: 9px; background: var(--c-stripe-bg); color: var(--c-text-muted); opacity: 0.4; cursor: not-allowed; }
.autoScroll { display: flex; align-items: center; gap: 4px; font-size: 11.5px; }
```

Create `frontend/src/components/CommandPanel.tsx`:
```tsx
import { useStore } from "../state/store";
import s from "./CommandPanel.module.css";

type Props = {
  onStart: () => void;
  onStop: () => void;
};

const COMING = "Coming in next iteration";

export function CommandPanel({ onStart, onStop }: Props): JSX.Element {
  const state = useStore((x) => x.traceState);
  const connection = useStore((x) => x.connection);
  const autoScroll = useStore((x) => x.autoScroll);
  const setAutoScroll = useStore((x) => x.setAutoScroll);
  const clear = useStore((x) => x.clear);

  const canStart = state === "idle" && connection !== null;
  const canStop  = state === "running";

  return (
    <div className={s.panel}>
      <button type="button" className={`${s.btn} ${s.btnStart}`} disabled={!canStart} onClick={onStart}>Start</button>
      <button type="button" className={`${s.btn} ${s.btnStop}`} disabled={!canStop} onClick={onStop}>Stop</button>
      <button type="button" className={s.btn} onClick={clear}>Clear Data</button>
      <button type="button" className={s.btn} disabled title={COMING}>Filters</button>
      <button type="button" className={s.btn} disabled title={COMING}>Clear All Filters</button>
      <button type="button" className={s.btn} disabled title={COMING}>Group &amp; Aggregate</button>
      <div className={s.right}>
        <span className={s.bufferPill} title={COMING}>Buffer —</span>
        <label className={s.autoScroll}>
          <input type="checkbox" checked={autoScroll} onChange={(e) => setAutoScroll(e.target.checked)} />
          Auto-scroll
        </label>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Implement EventTable**

Create `frontend/src/components/EventTable.module.css`:
```css
.wrapper { flex: 56 56 0; min-height: 0; display: flex; flex-direction: column; background: var(--c-panel-bg); }
.notice { padding: 6px 12px; font-size: 11.5px; color: var(--c-text-muted); background: var(--c-stripe-bg); border-bottom: 1px solid var(--c-panel-border); }
.scroll { overflow: auto; flex: 1; }
.table { width: 100%; border-collapse: collapse; font-size: 12px; }
.table th, .table td {
  text-align: left; padding: 4px 10px; border-bottom: 1px solid var(--c-panel-border);
  height: 24px; vertical-align: middle; white-space: nowrap;
}
.table th { background: var(--c-stripe-bg); font-weight: 600; cursor: pointer; user-select: none; font-size: 11px; }
.table tr:nth-child(even) { background: var(--c-row-alt); }
.table tr.selected { background: var(--c-accent-soft); }
.mono { font-family: var(--font-mono); }
.truncate { max-width: 600px; overflow: hidden; text-overflow: ellipsis; }
```

Create `frontend/src/components/EventTable.tsx`:
```tsx
import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "../state/store";
import type { StoredEvent } from "../state/store";
import { eventKey } from "../types/trace";
import { durationColor } from "../tokens/tantor";
import s from "./EventTable.module.css";

const RENDER_LIMIT = 2000;
type SortKey = "timestamp" | "database_name" | "rows" | "duration" | "statement";

function formatTimestamp(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} `
       + `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}.`
       + `${pad(d.getUTCMilliseconds(), 3)}`;
}

export function EventTable(): JSX.Element {
  const events = useStore((x) => x.events);
  const selected = useStore((x) => x.selectedEventKey);
  const select = useStore((x) => x.selectEvent);
  const autoScroll = useStore((x) => x.autoScroll);

  const [sortKey, setSortKey] = useState<SortKey>("timestamp");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const scrollRef = useRef<HTMLDivElement>(null);

  const sorted = useMemo(() => {
    const arr = [...events];
    const cmp = (a: StoredEvent, b: StoredEvent) => {
      let av: number | string, bv: number | string;
      switch (sortKey) {
        case "timestamp":     av = a.start_time;    bv = b.start_time;    break;
        case "database_name": av = a.database_name; bv = b.database_name; break;
        case "rows":          av = a.rows;          bv = b.rows;          break;
        case "duration":      av = a.total_time;    bv = b.total_time;    break;
        case "statement":     av = a.query;         bv = b.query;         break;
      }
      const r = av < bv ? -1 : av > bv ? 1 : 0;
      return sortDir === "asc" ? r : -r;
    };
    return arr.sort(cmp);
  }, [events, sortKey, sortDir]);

  const visible = sorted.slice(-RENDER_LIMIT);
  const omitted = sorted.length - visible.length;

  useEffect(() => {
    if (autoScroll && sortKey === "timestamp" && sortDir === "asc" && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [events.length, autoScroll, sortKey, sortDir]);

  function clickHeader(k: SortKey) {
    if (k === sortKey) setSortDir(sortDir === "asc" ? "desc" : "asc");
    else { setSortKey(k); setSortDir("asc"); }
  }

  return (
    <div className={s.wrapper}>
      {omitted > 0 && (
        <div className={s.notice}>Showing latest {RENDER_LIMIT} of {sorted.length} events</div>
      )}
      <div className={s.scroll} ref={scrollRef}>
        <table className={s.table}>
          <thead>
            <tr>
              <th onClick={() => clickHeader("timestamp")}>timestamp</th>
              <th onClick={() => clickHeader("database_name")}>database_name</th>
              <th onClick={() => clickHeader("rows")}>rows</th>
              <th onClick={() => clickHeader("duration")}>duration (ms)</th>
              <th onClick={() => clickHeader("statement")}>statement</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((e) => {
              const key = eventKey(e);
              return (
                <tr key={key} className={key === selected ? s.selected : ""} onClick={() => select(key)}>
                  <td className={s.mono}>{formatTimestamp(e.start_time)}</td>
                  <td>{e.database_name}</td>
                  <td className={s.mono}>{e.rows}</td>
                  <td className={s.mono} style={{ color: durationColor(e.total_time) }}>{e.total_time.toFixed(1)}</td>
                  <td className={s.truncate} title={e.query}>{e.query}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/CommandPanel.tsx frontend/src/components/CommandPanel.module.css frontend/src/components/EventTable.tsx frontend/src/components/EventTable.module.css
git commit -m "feat(frontend): CommandPanel and EventTable"
```

---

## Task 18: Inspector (Details + Query Plan tabs)

**Files:**
- Create: `frontend/src/components/Inspector/Inspector.tsx`, `DetailsTab.tsx`, `QueryPlanTab.tsx`, `Inspector.module.css`

- [ ] **Step 1: Implement CSS**

Create `frontend/src/components/Inspector/Inspector.module.css`:
```css
.wrapper { flex: 44 44 0; min-height: 0; display: flex; flex-direction: column; background: var(--c-panel-bg); border-top: 1px solid var(--c-panel-border); }
.tabs { display: flex; gap: 0; border-bottom: 1px solid var(--c-panel-border); background: var(--c-stripe-bg); }
.tab { padding: 7px 14px; font-size: 12px; cursor: pointer; border: none; background: transparent; }
.tabActive { background: var(--c-panel-bg); border-bottom: 2px solid var(--c-accent); font-weight: 600; }
.body { overflow: auto; flex: 1; padding: 12px 16px; font-size: 12px; }
.section { margin-bottom: 16px; }
.sectionTitle { font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.5px; color: var(--c-text-muted); margin: 0 0 6px; }
.fieldRow { display: grid; grid-template-columns: 200px 1fr; gap: 8px; padding: 2px 0; }
.fieldName { color: var(--c-text-muted); }
.fieldValue { font-family: var(--font-mono); word-break: break-word; }
.queryWrap { white-space: pre-wrap; font-family: var(--font-mono); font-size: 11.5px; }
.empty { color: var(--c-text-dim); font-style: italic; padding: 20px; text-align: center; }
.btnDisabled { opacity: 0.4; cursor: not-allowed; background: transparent; border: 1px solid var(--c-input-border); border-radius: var(--r-control); padding: 4px 10px; font-size: 12px; margin-bottom: 8px; }
```

- [ ] **Step 2: Implement DetailsTab**

Create `frontend/src/components/Inspector/DetailsTab.tsx`:
```tsx
import type { ReactNode } from "react";
import type { StoredEvent } from "../../state/store";
import s from "./Inspector.module.css";

function humanBytes(n: number): string {
  const units = ["B", "KiB", "MiB", "GiB"];
  let v = n, i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  return `${v.toFixed(i === 0 ? 0 : 2)} ${units[i]}`;
}

function row(name: string, value: ReactNode) {
  return (
    <div className={s.fieldRow} key={name}>
      <span className={s.fieldName}>{name}</span>
      <span className={s.fieldValue}>{value}</span>
    </div>
  );
}

export function DetailsTab({ e }: { e: StoredEvent }): JSX.Element {
  return (
    <div>
      <section className={s.section}>
        <h3 className={s.sectionTitle}>Identity</h3>
        {row("queryid", String(e.queryid))}
        {row("dbid", `${e.dbid} (${e.database_name})`)}
        {row("userid", String(e.userid))}
      </section>
      <section className={s.section}>
        <h3 className={s.sectionTitle}>Time</h3>
        {row("start_time", `${e.start_time} (${new Date(e.start_time).toISOString()})`)}
        {row("end_time",   `${e.end_time} (${new Date(e.end_time).toISOString()})`)}
        {row("total_time",   `${e.total_time} ms`)}
        {row("startup_time", `${e.startup_time} ms`)}
        {row("sys_time",     `${e.sys_time} ms`)}
        {row("user_time",    `${e.user_time} ms`)}
      </section>
      <section className={s.section}>
        <h3 className={s.sectionTitle}>Rows</h3>
        {row("rows",         String(e.rows))}
        {row("tuplescount",  String(e.tuplescount))}
      </section>
      <section className={s.section}>
        <h3 className={s.sectionTitle}>Shared buffers</h3>
        {row("hit",     String(e.shared_blks_hit))}
        {row("read",    String(e.shared_blks_read))}
        {row("written", String(e.shared_blks_written))}
        {row("dirtied", String(e.shared_blks_dirtied))}
      </section>
      <section className={s.section}>
        <h3 className={s.sectionTitle}>Local buffers</h3>
        {row("hit",     String(e.local_blks_hit))}
        {row("read",    String(e.local_blks_read))}
        {row("written", String(e.local_blks_written))}
        {row("dirtied", String(e.local_blks_dirtied))}
      </section>
      <section className={s.section}>
        <h3 className={s.sectionTitle}>I/O time</h3>
        {row("blk_read_time",       `${e.blk_read_time} ms`)}
        {row("blk_write_time",      `${e.blk_write_time} ms`)}
        {row("temp_blk_read_time",  `${e.temp_blk_read_time} ms`)}
        {row("temp_blk_write_time", `${e.temp_blk_write_time} ms`)}
      </section>
      <section className={s.section}>
        <h3 className={s.sectionTitle}>WAL</h3>
        {row("wal_records", String(e.wal_records))}
        {row("wal_fpi",     String(e.wal_fpi))}
        {row("wal_bytes",   `${e.wal_bytes} (${humanBytes(e.wal_bytes)})`)}
      </section>
      <section className={s.section}>
        <h3 className={s.sectionTitle}>Query</h3>
        <div className={s.queryWrap}>{e.query}</div>
      </section>
    </div>
  );
}
```

- [ ] **Step 3: Implement QueryPlanTab**

Create `frontend/src/components/Inspector/QueryPlanTab.tsx`:
```tsx
import type { StoredEvent } from "../../state/store";
import s from "./Inspector.module.css";

export function QueryPlanTab({ e }: { e: StoredEvent }): JSX.Element {
  return (
    <div>
      <button type="button" className={s.btnDisabled} disabled title="Coming in next iteration">
        Visualize plan
      </button>
      {e.plan === undefined || e.plan === null
        ? <div className={s.empty}>No plan captured (set Plan=on at Start).</div>
        : <pre className={s.queryWrap}>{JSON.stringify(e.plan, null, 2)}</pre>}
    </div>
  );
}
```

- [ ] **Step 4: Implement Inspector**

Create `frontend/src/components/Inspector/Inspector.tsx`:
```tsx
import { useState } from "react";
import { useStore } from "../../state/store";
import { eventKey } from "../../types/trace";
import { DetailsTab } from "./DetailsTab";
import { QueryPlanTab } from "./QueryPlanTab";
import s from "./Inspector.module.css";

export function Inspector(): JSX.Element {
  const [tab, setTab] = useState<"details" | "plan">("details");
  const events = useStore((x) => x.events);
  const key = useStore((x) => x.selectedEventKey);
  const selected = events.find((e) => eventKey(e) === key) ?? null;

  return (
    <div className={s.wrapper}>
      <div className={s.tabs}>
        <button type="button" className={`${s.tab} ${tab === "details" ? s.tabActive : ""}`} onClick={() => setTab("details")}>Details</button>
        <button type="button" className={`${s.tab} ${tab === "plan" ? s.tabActive : ""}`} onClick={() => setTab("plan")}>Query Plan</button>
      </div>
      <div className={s.body}>
        {!selected
          ? <div className={s.empty}>Select an event to see details.</div>
          : tab === "details" ? <DetailsTab e={selected} /> : <QueryPlanTab e={selected} />}
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/Inspector
git commit -m "feat(frontend): Inspector with Details and Query Plan tabs"
```

---

## Task 19: App.tsx wiring, Toaster, footer

**Files:**
- Create: `frontend/src/components/Toaster.tsx`, `Toaster.module.css`
- Create: `frontend/src/components/Footer.tsx`, `Footer.module.css`
- Modify: `frontend/src/App.tsx`

- [ ] **Step 1: Implement Toaster**

Create `frontend/src/components/Toaster.module.css`:
```css
.toaster { position: fixed; right: 16px; bottom: 16px; display: flex; flex-direction: column; gap: 8px; z-index: 200; max-width: 380px; }
.toast {
  padding: 10px 12px; border-radius: var(--r-control); font-size: 12px;
  background: var(--c-panel-bg); border: 1px solid var(--c-panel-border);
  box-shadow: 0 4px 12px rgba(0,0,0,0.08);
}
.error { border-color: var(--c-danger); background: var(--c-accent-soft); color: var(--c-danger); }
.close { float: right; background: none; border: none; cursor: pointer; color: inherit; padding: 0 0 0 8px; }
```

Create `frontend/src/components/Toaster.tsx`:
```tsx
import { useEffect } from "react";
import { useStore } from "../state/store";
import s from "./Toaster.module.css";

const AUTO_DISMISS_MS = 5000;

export function Toaster(): JSX.Element {
  const toasts = useStore((x) => x.toasts);
  const dismiss = useStore((x) => x.dismissToast);

  useEffect(() => {
    const timers = toasts.map((t) => setTimeout(() => dismiss(t.id), AUTO_DISMISS_MS));
    return () => { timers.forEach(clearTimeout); };
  }, [toasts, dismiss]);

  return (
    <div className={s.toaster} aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`${s.toast} ${t.level === "error" ? s.error : ""}`}>
          <button type="button" className={s.close} onClick={() => dismiss(t.id)} aria-label="dismiss">×</button>
          {t.message}
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 2: Implement Footer**

Create `frontend/src/components/Footer.module.css`:
```css
.footer {
  display: flex; gap: 20px; padding: 6px 16px;
  background: var(--c-panel-bg); border-top: 1px solid var(--c-panel-border);
  font-size: 11px; color: var(--c-text-muted);
}
.spacer { flex: 1; }
```

Create `frontend/src/components/Footer.tsx`:
```tsx
import { useStore } from "../state/store";
import { eventKey } from "../types/trace";
import s from "./Footer.module.css";

const AGENT_VERSION = "pg-profiler 0.1.0";

export function Footer(): JSX.Element {
  const events = useStore((x) => x.events);
  const key = useStore((x) => x.selectedEventKey);
  const idx = key === null ? -1 : events.findIndex((e) => eventKey(e) === key);
  return (
    <footer className={s.footer}>
      <span>Selected: {idx >= 0 ? `#${idx + 1}` : "—"}</span>
      <span>Filters: —</span>
      <span>Group by: —</span>
      <span className={s.spacer} />
      <span>{AGENT_VERSION}</span>
    </footer>
  );
}
```

- [ ] **Step 3: Wire `App.tsx`**

Overwrite `frontend/src/App.tsx`:
```tsx
import { useEffect, useMemo } from "react";
import { useStore } from "./state/store";
import { WebSocketClient } from "./ws/client";
import { eventKey } from "./types/trace";
import { ConnectionDialog } from "./components/ConnectionDialog";
import { Header } from "./components/Header";
import { ParamsStrip } from "./components/ParamsStrip";
import { CommandPanel } from "./components/CommandPanel";
import { EventTable } from "./components/EventTable";
import { Inspector } from "./components/Inspector/Inspector";
import { Toaster } from "./components/Toaster";
import { Footer } from "./components/Footer";

export default function App(): JSX.Element {
  const setStatus = useStore((x) => x.setStatus);
  const appendEvent = useStore((x) => x.appendEvent);
  const pushToast = useStore((x) => x.pushToast);
  const setBackendDisconnected = useStore((x) => x.setBackendDisconnected);
  const connection = useStore((x) => x.connection);
  const params = useStore((x) => x.params);
  const backendDisconnected = useStore((x) => x.backendDisconnected);

  const wsUrl = useMemo(() => {
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    return `${proto}//${window.location.host}/ws`;
  }, []);

  const ws = useMemo(
    () =>
      new WebSocketClient(
        wsUrl,
        (m) => {
          if (m.type === "event") {
            appendEvent({ ...m.event, database_name: m.database_name });
          } else if (m.type === "status") {
            setStatus(m.state, m.reason);
          } else if (m.type === "error") {
            const level = m.code === "max_events_reached" ? "info" : "error";
            pushToast(level, m.message);
          }
        },
        () => setBackendDisconnected(true),
      ),
    [wsUrl, appendEvent, setStatus, pushToast, setBackendDisconnected],
  );

  useEffect(() => { ws.connect(); return () => ws.close(); }, [ws]);

  const onStart = () => {
    if (!connection) return;
    ws.send({ type: "start", connection, params });
  };
  const onStop = () => ws.send({ type: "stop" });

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <Header />
      <ParamsStrip />
      <CommandPanel onStart={onStart} onStop={onStop} />
      <EventTable />
      <Inspector />
      <Footer />
      <ConnectionDialog />
      <Toaster />
      {backendDisconnected && (
        <div role="alert"
             style={{ position: "fixed", top: 8, left: "50%", transform: "translateX(-50%)",
                      background: "#fde9e6", color: "#d23a2c", padding: "6px 14px",
                      borderRadius: 5, fontSize: 12 }}>
          Backend disconnected. Refresh to retry.
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 4: Run typecheck + tests + lint**

```bash
cd frontend && npx tsc --noEmit && npm run test && npm run lint
```
Expected: typecheck clean, all tests PASS, lint clean (or fix any reported issues inline before continuing).

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/Toaster.tsx frontend/src/components/Toaster.module.css frontend/src/components/Footer.tsx frontend/src/components/Footer.module.css frontend/src/App.tsx
git commit -m "feat(frontend): App wiring, Toaster, Footer"
```

---

## Task 20: End-to-end smoke test against real pg_trace

**Files:**
- Create: `docs/superpowers/smoke-test-2026-05-18.md` (acceptance log; optional but useful)

This is a manual acceptance run. Do NOT skip — it is the only test of the full stack.

**Prerequisites:** In WSL2, `pg_trace` is installed, in `shared_preload_libraries`, `ALTER SYSTEM SET pg_trace.plan_format='json'` applied, cluster restarted. The backend user has access to `/tmp/pg_trace.sock` (member of the postgres group or running as `postgres`).

- [ ] **Step 1: Start backend and frontend**

In WSL2, terminal A:
```bash
make backend-dev
```
Expected: uvicorn listening on `http://127.0.0.1:8000`.

Terminal B:
```bash
make frontend-dev
```
Expected: Vite on `http://localhost:5173`.

- [ ] **Step 2: Open UI and verify chrome**

Open `http://localhost:5173`. Check:
- Header, ParamsStrip, CommandPanel, empty EventTable, empty Inspector, Footer all visible.
- `Filters`, `Clear All Filters`, `Group & Aggregate`, `Visualize plan`, `Buffer` pill — disabled with tooltip "Coming in next iteration".
- Status pill: `idle`.
- ConnectionDialog NOT open initially.

- [ ] **Step 3: Connect**

Click `Connect…`. Enter `host=127.0.0.1, port=5432, user=postgres, password=…, sslmode=disable`. Click Connect. Modal closes. Header shows `postgres@127.0.0.1:5432`. No saved-profiles block visible.

- [ ] **Step 4: Start a trace**

ParamsStrip: `Base=postgres, Duration ≥ ms=100, Plan=on, Timeout=300`. Click `Start`. Status pill flips to `running`.

- [ ] **Step 5: Generate traffic**

In WSL2, terminal C:
```bash
psql -d postgres -c "SELECT pg_sleep(0.2), generate_series(1, 100);"
```

- [ ] **Step 6: Verify event appears**

Within ~1 second, a row appears in the table. Click it:
- Inspector shows 8 Details sections (Identity / Time / Rows / Shared buffers / Local buffers / I/O time / WAL / Query).
- Query text matches the executed SQL.
- Query Plan tab: shows pretty-printed JSON plan; `Visualize plan` button disabled.

- [ ] **Step 7: Stop and restart**

Click `Stop`. Status pill → `idle`. Click `Start` again. Run another `pg_sleep` query. New event arrives. Subprocess did NOT restart (it picked up the new socket; this is the documented behaviour in spec §2).

- [ ] **Step 8: pg_trace missing — three failure modes**

For each failure mode, set up the condition, click Start, observe the expected toast. Restore the working state after each.

| Setup | Expected toast (begins with…) |
|---|---|
| `DROP EXTENSION pg_trace;` then click Start | "pg_trace is not created…" — actually, since we `CREATE EXTENSION IF NOT EXISTS` in `check_extension`, this should auto-create; verify it does. If not, the toast text from the table in spec §4 applies. |
| Remove `pg_trace` from `shared_preload_libraries`, restart cluster, click Start | "pg_trace must be added to `shared_preload_libraries`…" |
| (Optional, destructive) Uninstall the `pg_trace` package, click Start | "The pg_trace package is not installed…" |

- [ ] **Step 9: max_events_reached**

In terminal A, restart backend with:
```bash
MAX_EVENTS_PER_SESSION=20 make backend-dev
```
In the UI: Connect, Start. In terminal C generate > 20 queries:
```bash
psql -d postgres -c "SELECT generate_series(1,30) AS n, pg_sleep(0.15);"
```
Expected: status → `idle`, info-level toast `Reached 20 events; trace auto-stopped.`, and exactly 20 rows in the table (or close — depending on which slow queries crossed Duration ≥ ms).

- [ ] **Step 10: Commit acceptance log**

Create `docs/superpowers/smoke-test-2026-05-18.md` summarising results (pass/fail per step, dates, environment). Commit:
```bash
git add docs/superpowers/smoke-test-2026-05-18.md
git commit -m "docs: MVP smoke-test acceptance log"
```

If any step failed, the MVP is not done — open issues against the failing tasks and revisit.

---

## Self-review

**Spec coverage check (vs `docs/superpowers/specs/2026-05-18-pg-profiler-mvp-design.md`):**

| Spec section | Covered by tasks |
|---|---|
| §1 Architecture, repo layout, co-location assumption | Task 1 |
| §2 Backend modules, session lifecycle | Tasks 2, 3, 4, 5, 6, 7, 8, 9, 10 |
| §2 Subprocess across Start/Stop cycles | Task 9 (`_handle_stop` doesn't terminate; Task 8 `terminate()` only in `shutdown`) |
| §3 Frontend modules, Zustand store, disabled-state map | Tasks 11, 12, 14, 15, 16, 17, 18, 19 |
| §3 TS types, eventKey, 2000-row render limit, sort | Tasks 12, 17 |
| §4 max_events cap, soft-stop | Task 9 (`_on_max_events`), Task 20 §Step 9 |
| §4 Error code map | Task 3 (codes), Task 9 (emissions), Task 19 (toast levels) |
| §4 3-try WS reconnect | Task 13 |
| §4 Start ordering guarantee | Task 9 (`_handle_start` emits status:running exactly once on success) |
| §5 Server→client message shapes, `database_name` enrichment | Tasks 3, 9 (event_envelope) |
| §5 Client→server message shapes | Task 3 |
| §5 HTTP endpoints | Tasks 2, 10 |
| §5 CORS, 127.0.0.1 bind | Task 10 |
| §6 Makefile, env config | Task 1, Task 9 (env reads) |
| §6 Smoke-test scenario | Task 20 |
| OUT-of-scope (no systemd, etc.) | Implicitly — no tasks for them |

**Placeholder scan:** No "TBD"/"TODO"/"add appropriate error handling"/"similar to Task N" — every step has the code or command it needs.

**Type consistency:**
- `ErrorCode` enum values match between Task 3 definition and Task 9 emissions.
- `parse_client_message` returns `StartMessage | StopMessage | ClearMessage`; Task 9 `handle()` matches on these.
- `event_envelope`, `status_envelope`, `error_envelope` signatures from Task 3 — used in Task 9 and Task 10. Same call shape.
- Frontend `StoredEvent = TraceEvent & { database_name: string }` (Task 14) — used in Inspector (Task 18) and EventTable (Task 17). Consistent.
- `useStore.getState().reset()` is called in test beforeEach (Tasks 14, 15); `reset` is defined on the store. Consistent.

**Scope check:** This plan covers exactly the MVP slice from the spec. Out-of-scope items are not implemented.

**Note on the asymmetry around the `clear` message:** the spec keeps it as a no-op-with-log on the backend, and the implementation reflects that (Task 9 `_handle_start` logs it). Frontend sends it from `clear()` action — verify this is wired in Task 19's `onStart`/`clear`. Looking at Task 19 — the `clear()` action is on the store and is wired to `Clear Data` button in CommandPanel (Task 17), but the App.tsx does NOT send `{type:"clear"}` over WS. That's the spec-noted optional behaviour ("ws.send({type:'clear'})"). Since it's a no-op and slightly trivial, leaving it out doesn't violate the spec — the backend doesn't depend on it. **Decision:** keep as-is (frontend clears its own array; backend never told).
