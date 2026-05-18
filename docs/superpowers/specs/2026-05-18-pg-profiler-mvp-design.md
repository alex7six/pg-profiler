# PostgreSQL Profiler (Tantor) — MVP slice design

**Date:** 2026-05-18
**Scope:** vertical MVP slice — steps 1, 3, 4, 5 of `design_handoff_pg_profiler/CLAUDE.md` (backend skeleton, pg_trace lifecycle, socket reader, event streaming with table + Details). Out of scope: persisted connection profiles, FIFO buffer, explain.tensor.ru proxy, Filters modal, Group & Aggregate modal, production polish, packaging.

## Locked decisions

- **Backend**: Python 3.11+, FastAPI + websockets, asyncpg.
- **Frontend**: React + Vite + TypeScript, Zustand for state.
- **Dev environment**: WSL2 + local PostgreSQL with pg_trace installed.
- **Connection input**: minimal Connect modal (rendered from prototype) without the saved-profiles block. Connection params are sent over WebSocket on each Start, not persisted.
- **UI completeness in MVP**: full chrome per the prototype. Buttons and indicators belonging to later steps render as `disabled` with `title="Coming in next iteration"`. No hidden / `display:none` elements — the layout stays final.

## 1. Architecture

**Co-location assumption:** the backend service runs on the same host as PostgreSQL+pg_trace. The trace stream arrives via a local Unix socket (`/tmp/pg_trace.sock`); a remote PostgreSQL cannot be traced through this design. libpq itself may connect to a remote PG in principle, but the socket reader would have nothing to read. In dev, "same host" means inside WSL2.

```
┌──────────────────────┐    WebSocket    ┌──────────────────────┐    Unix socket    ┌─────────────────────┐
│  React (Vite/TS)     │  ◄────────────► │  FastAPI backend     │  ◄──────────────► │ /tmp/pg_trace.sock  │
│  ─ Header            │   ws://…/ws     │  ─ /ws (WebSocket)   │   length-prefixed │ (pg_trace extension) │
│  ─ Params strip      │                 │  ─ /api/health       │      JSON         └─────────────────────┘
│  ─ Command panel     │                 │  ─ Connection mgr    │                              ▲
│  ─ Event table       │                 │  ─ Trace lifecycle   │       libpq (asyncpg)        │
│  ─ Details inspector │                 │  ─ Socket reader     │  ────────────────────────────┘
│                      │                 │    (subprocess of    │
│                      │                 │    pg_trace_client.py)│
└──────────────────────┘                 └──────────────────────┘
```

### Repo layout

```
pg-profiler/
├── backend/
│   ├── pyproject.toml
│   ├── app/
│   │   ├── main.py
│   │   ├── ws.py
│   │   ├── session.py
│   │   ├── pg.py
│   │   ├── trace_reader.py
│   │   ├── protocol.py
│   │   ├── errors.py
│   │   └── reference/
│   │       └── pg_trace_client.py    # copy of design_handoff_pg_profiler/reference/, NOT modified
│   └── tests/
├── frontend/
│   ├── package.json
│   ├── vite.config.ts
│   └── src/
│       ├── main.tsx
│       ├── App.tsx
│       ├── types/trace.ts
│       ├── ws/client.ts
│       ├── state/store.ts
│       ├── components/
│       │   ├── Header.tsx
│       │   ├── ParamsStrip.tsx
│       │   ├── CommandPanel.tsx
│       │   ├── EventTable.tsx
│       │   ├── Inspector/
│       │   │   ├── Inspector.tsx
│       │   │   ├── DetailsTab.tsx
│       │   │   └── QueryPlanTab.tsx
│       │   └── ConnectionDialog.tsx
│       ├── tokens/tantor.ts
│       └── styles/
│           ├── globals.css
│           └── *.module.css
├── design_handoff_pg_profiler/        # existing, read-only reference
├── docs/superpowers/specs/
├── Makefile
└── README.md
```

## 2. Backend internals

One backend serves one active WebSocket client at a time. A second concurrent WS connection is closed with `error: session_busy`.

### Modules

- `main.py` — FastAPI app, routes `/ws` and `/api/health`, lifespan.
- `ws.py` — WebSocket handler: deserialize client→server messages, serialize server→client messages.
- `session.py` — `SessionManager`: state machine of one trace session.
- `pg.py` — `PgClient` (asyncpg): connect, `resolve_base_oid`, extension lifecycle, `start_trace`, `stop_trace`, `fetch_db_map`.
- `trace_reader.py` — `TraceReader`: async wrapper around `pg_trace_client.py` subprocess, yields parsed event dicts.
- `protocol.py` — TypedDict/pydantic models for WS protocol.
- `errors.py` — error codes (see §4).

### Session lifecycle

```
state: IDLE
└── client → {"type":"start", connection:{…}, params:{…}}
    1. PgClient.connect(host, port, user, password, sslmode, dbname='postgres')
    2. PgClient.check_extension()         # → 3 states; on error → emit error, stay IDLE
    3. PgClient.set_session_guc('pg_trace.plan_format', 'json')
    4. PgClient.ensure_extension()        # CREATE EXTENSION IF NOT EXISTS pg_trace
    5. base_oid  = PgClient.resolve_base(params.base)
       dbid_map  = PgClient.fetch_db_map()         # dbid → datname, used to enrich events
    6. PgClient.start_trace(base_oid, backend_pid, duration_ms, query_like, plan, timeout_s)
    7. TraceReader.start()                # spawns subprocess once; reused across multiple Start/Stop cycles
    8. state: RUNNING; emit {"type":"status","state":"running"}
    9. loop: async for event in TraceReader:
          database_name = dbid_map.get(event["dbid"], str(event["dbid"]))
          emit {"type":"event", "event":event, "database_name":database_name}     # event is not mutated

state: RUNNING
├── client → {"type":"stop"}    → PgClient.stop_trace()    (SQL: SELECT pg_trace_stop();)
│                                  Subprocess sees EOF on the Unix socket and goes idle in
│                                  pg_trace_client.py's reconnect loop. We do NOT terminate it.
│                                  → state=IDLE; emit status=idle, reason="user_stop"
├── client → {"type":"clear"}   → backend logs "user pressed Clear"; no other action.
├── TraceReader EOF caused by pg_trace timeout/auto-stop
│                                → PgClient.stop_trace() (idempotent safety call)
│                                → state=IDLE; emit status=idle, reason="auto_stop"
├── max_events_reached (counter crosses MAX_EVENTS_PER_SESSION)
│                                → PgClient.stop_trace()
│                                → emit status=idle, reason="max_events_reached"
│                                → emit error code="max_events_reached"
└── PgClient / subprocess error  → emit error; PgClient.stop_trace() best-effort; state=IDLE; emit status=idle, reason="error"

WebSocket disconnect (any state)
└── if state==RUNNING: PgClient.stop_trace() (best-effort), then TraceReader.terminate() (cleanup of helper process, not "killing the session").
```

### `pg_trace_client.py` as subprocess — details

- Launch: `asyncio.create_subprocess_exec(sys.executable, "<PG_TRACE_CLIENT_PATH>", "--format=json", f"--unix-socket={PG_TRACE_SOCKET_PATH}", stdout=PIPE, stderr=PIPE)`.
- The reference script prints `json.dumps(trace, indent=4)`. Events span many lines and are separated by newlines. The parser in `TraceReader` accumulates stdout lines into a buffer and attempts `json.loads(buffer)` on each newline; on success it yields the dict and resets the buffer.
- stderr is drained in parallel; the last non-empty line is preserved for inclusion in `socket_error` toasts.
- The subprocess **lives across multiple Start/Stop cycles in one WS session**. On `pg_trace_stop()` the socket closes from PG's side; `pg_trace_client.py` returns from `read_traces`, loops back into `connect_to_socket`, and polls with `time.sleep(1)` until the next `pg_trace_start` recreates the socket. No restart needed from our side.
- `TraceReader.terminate()` is only used on WS disconnect or backend shutdown.
- `pg_trace_client.py` is **copied** into `backend/app/reference/`. It is not modified — it is the reference parser.

### Testing

- Unit tests for `PgClient.resolve_base` and the 3-state extension check, with asyncpg mocked.
- Unit test for `TraceReader._parse_stream`: feed multi-line indented JSON strings, assert event emission count and content.
- Integration smoke test is manual (see §6). No CI in this iteration.

## 3. Frontend internals

### Modules

```
src/
├── main.tsx
├── App.tsx
├── types/trace.ts                # TraceEvent, WSServerMessage, WSClientMessage
├── ws/client.ts                  # WebSocketClient: connect, 3-try reconnect, send, onMessage
├── state/store.ts                # zustand store
├── components/
│   ├── Header.tsx
│   ├── ParamsStrip.tsx
│   ├── CommandPanel.tsx
│   ├── EventTable.tsx
│   ├── Inspector/
│   │   ├── Inspector.tsx
│   │   ├── DetailsTab.tsx
│   │   └── QueryPlanTab.tsx
│   └── ConnectionDialog.tsx
├── tokens/tantor.ts
└── styles/
    ├── globals.css
    └── *.module.css              # per-component
```

### State (Zustand)

```ts
type Store = {
  connection: { host: string; port: number; user: string; password: string; sslmode: 'disable' | 'require' } | null;
  params: { base: string; backendPid: number | null; durationMs: number; queryLike: string | null; plan: boolean; timeoutS: number };
  traceState: 'idle' | 'running';
  lastError: { code: string; message: string } | null;
  events: TraceEvent[];                                   // append-only in MVP
  selectedEventKey: string | null;                        // `${queryid}_${start_time}`
  autoScroll: boolean;
  connectionDialogOpen: boolean;

  // actions
  openConnectionDialog(): void;
  saveConnection(c): void;
  setParam<K extends keyof Params>(k: K, v: Params[K]): void;
  start(): void;        // → ws.send({type:'start', connection, params})
  stop(): void;         // → ws.send({type:'stop'})
  clear(): void;        // local: events = []; also ws.send({type:'clear'})
  selectEvent(key): void;
  appendEvent(e): void;
  setStatus(state, reason?): void;
  setError(e): void;
};
```

### Data flow

```
ConnectionDialog.save     → store.saveConnection(...)
ParamsStrip.change        → store.setParam(...)
CommandPanel.Start        → store.start() → ws.send(start)
   server → status:running → store.setStatus('running')
   server → event           → store.appendEvent(e)
                              → EventTable rerenders
EventTable.rowClick       → store.selectEvent(key) → Inspector rerenders
CommandPanel.Stop         → store.stop() → ws.send(stop)
   server → status:idle    → store.setStatus('idle')
```

### Disabled-state map (MVP)

| Element | State in MVP |
|---|---|
| ConnectionDialog: «Saved profiles» block | not rendered (modal is shorter; other elements unchanged) |
| CommandPanel: `Filters` | `disabled`, tooltip "Coming in next iteration" |
| CommandPanel: `Clear All Filters` | same |
| CommandPanel: `Group & Aggregate` | same |
| CommandPanel: `Buffer X / Y MB` pill | rendered with text `"—"`, not clickable, tooltip same |
| Inspector → Query Plan tab: `Visualize plan` button | `disabled`, tooltip same |
| Footer: «active filter summary» | empty string |
| Footer: «group-by summary» | empty string |
| Auto-scroll smart-default (auto-disable on user scroll-up) | not implemented — toggle is explicit only |

CSS for disabled: `opacity: 0.4; cursor: not-allowed;` using the same color tokens as enabled state (no greying-out to system colors).

### TypeScript event types

`types/trace.ts` derives `TraceEvent` from the shape in `design_handoff_pg_profiler/reference/trace_file.txt`. Numeric fields are typed `number`. **`queryid` is rendered as a string in Details** to avoid Number-precision loss on large int64 values; no arithmetic is performed on it. `plan` is typed `unknown` and rendered as `JSON.stringify(plan, null, 2)` in the Query Plan tab.

### Table sorting and rendering limit

- Sortable by any of the 5 columns. Default: `start_time` ascending.
- Renders **at most the latest 2000 rows** of `store.events`. If `events.length > 2000`, a small banner above the table reads `"Showing latest 2000 of N events"`. The hidden tail still lives in the store but is not in the DOM.
- No virtualization (kept for a later spec).
- Auto-scroll: when ON and sort is `start_time asc`, the table scrolls to the bottom on each new event. Manual scroll does not change the toggle.

## 4. Event flow, overflow, errors

### Backend — no buffer, soft cap

- The backend does not accumulate events: each event is sent over the WebSocket as soon as `TraceReader` yields it. Backpressure is provided by `websockets`/asyncio — a slow client causes `send_json` to await, which naturally pauses subprocess reading.
- **`MAX_EVENTS_PER_SESSION` (default 10000, env-configurable)**: per-session counter; when it crosses the threshold, the backend calls `SELECT pg_trace_stop();`, emits `{"type":"status","state":"idle","reason":"max_events_reached"}` and an error with code `max_events_reached`.

### Frontend — append, render cap

- `store.events` is a plain array, `appendEvent` does `events.push(e)`.
- Only the latest 2000 rows are rendered (see §3).
- No FIFO eviction in the store.

### Error code map (server → client)

| code | when | UI |
|---|---|---|
| `pg_trace_not_installed` | `SELECT 1 FROM pg_extension WHERE extname='pg_trace'` returns 0 rows AND `CREATE EXTENSION` does not help | Red toast: "pg_trace is not created in this database. Run `CREATE EXTENSION pg_trace;` as superuser." |
| `pg_trace_not_preloaded` | `CREATE EXTENSION pg_trace` fails with text containing "shared_preload_libraries" | Red toast: "pg_trace must be added to `shared_preload_libraries` in postgresql.conf, then restart the cluster." |
| `pg_trace_package_missing` | error contains ".so" / "control file" / "no such file" | Red toast: "The pg_trace package is not installed on this server. See README §Development environment." |
| `connection_failed` | asyncpg.connect raised | Red toast: raw exception text (host:port + cause). |
| `base_not_found` | `SELECT oid FROM pg_database WHERE datname=$1` empty | Red toast: `Database "{base}" not found.` |
| `pg_error` | any other PG error (e.g. `pg_trace_start` failed) | Red toast: raw PostgreSQL error message (per README §Permissions assumption). |
| `socket_error` | subprocess crashed / stderr fatal | Red toast: `pg_trace socket reader failed: {last stderr line}`. State → idle. |
| `max_events_reached` | counter crossed cap | Info toast (not error) + state=idle. |
| `session_busy` | a second WS client connects | Server closes the second WS with this code. The second tab UI shows: "Another profiler session is active." |

All errors surface as snackbar toasts (bottom-right, 5s, color by severity). Toasts are the only error UI in MVP.

### WebSocket reconnect — frontend

- On page load: opens `ws://<host>:<port>/ws` (host = `window.location`, path from `VITE_WS_PATH=/ws`).
- On disconnect: 3 reconnect attempts with 1s / 2s / 4s backoff. After that, UI shows a banner "Backend disconnected. Refresh to retry."
- If the user was RUNNING when the WS dropped: the backend has already stopped the trace and the reconnected client will receive a fresh `status: idle`.

### Start ordering guarantee

```
client → start
       ← status: running         (exactly once, after pg_trace_start succeeds)
       ← event …
       ← event …
       ← status: idle (reason)   (on stop/auto-stop/error/max_events)
```
Or, on early failure:
```
client → start
       ← error: <code>
       ← status: idle (reason="error")
```

Frontend never sends a second `start` while `traceState !== 'idle'` — Start button is disabled during RUNNING (already in the visual design).

## 5. WebSocket protocol — exact shapes

### Server → client

```jsonc
// 1) raw pg_trace event, enriched with database_name resolved from dbid
{
  "type": "event",
  "event": {
    "queryid": -7025147245623779448,
    "dbid": 707533240,
    "userid": 10,
    "tuplescount": 2548860.0,
    "start_time": 1734696495811,
    "end_time": 1734696515301,
    "total_time": 19489.6,
    "startup_time": 0,
    "sys_time": 3525,
    "user_time": 15962,
    "rows": 2548864,
    "shared_blks_hit": 10, "shared_blks_read": 162264, "shared_blks_written": 0, "shared_blks_dirtied": 0,
    "local_blks_hit": 0,   "local_blks_read": 0,      "local_blks_written": 0,  "local_blks_dirtied": 0,
    "blk_read_time": 0, "blk_write_time": 0, "temp_blk_read_time": 0, "temp_blk_write_time": 0,
    "wal_records": 0, "wal_fpi": 0, "wal_bytes": 0,
    "jit_functions": 0, "jit_generation_time": 0, "jit_optimization_time": 0, "jit_inlining_time": 0, "jit_emission_time": 0,
    "query": "SELECT …",
    "plan": { /* PG EXPLAIN JSON, or null when plan=false on Start */ }
  },
  "database_name": "erp_v"
}

// 2) status
{ "type": "status", "state": "running" }
{ "type": "status", "state": "idle", "reason": "user_stop" | "auto_stop" | "error" | "max_events_reached" }

// 3) error — one of the 9 codes from §4
{ "type": "error", "code": "pg_trace_not_installed", "message": "…" }
```

The bundle enrichment field `database_name` is appended at the top level (alongside `event`), not mutated into the event itself, so the inner object stays a faithful copy of what `pg_trace_client.py` emitted.

No `buffer` message exists in MVP.

### Client → server

```jsonc
{
  "type": "start",
  "connection": {
    "host": "localhost",
    "port": 5432,
    "user": "postgres",
    "password": "***",
    "sslmode": "disable"
  },
  "params": {
    "base": "erp_v",
    "backend_pid": null,
    "duration_ms": 50,
    "query_like": null,
    "plan": true,
    "timeout_s": 600
  }
}

{ "type": "stop" }

{ "type": "clear" }    // backend logs and ignores; frontend clears its own events array
```

### HTTP endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | `{"status":"ok","version":"0.1.0"}` |
| WS  | `/ws`         | the main channel |

No REST CRUD. Connection arrives in the `start` message; profiles are not persisted; events are not queryable by REST.

### Versioning

No `protocol` field in MVP — client and backend ship from the same repo. If clients diverge later (e.g. Electron), a `{"type":"hello","protocol":1}` greeting will be added.

### Network

Backend listens on `127.0.0.1` only. CORS allows `http://localhost:5173` (Vite dev) and `http://localhost:<prod-port>`.

## 6. Smoke-test, packaging, dev tooling

### Dev commands

Root `Makefile`:

```make
# Backend (inside WSL2)
backend-install:   cd backend && python -m venv .venv && .venv/bin/pip install -e .[dev]
backend-dev:       cd backend && .venv/bin/uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
backend-test:      cd backend && .venv/bin/pytest
backend-lint:      cd backend && .venv/bin/ruff check . && .venv/bin/mypy app

# Frontend (WSL2 or Windows host)
frontend-install:  cd frontend && npm install
frontend-dev:      cd frontend && npm run dev          # Vite on :5173
frontend-build:    cd frontend && npm run build
frontend-lint:     cd frontend && npm run lint

# Both
dev:               backend-dev and frontend-dev in two terminals (or via concurrently)
```

Vite proxies `/ws` and `/api/*` to `http://127.0.0.1:8000` in dev. In a production build everything is served from one origin, no proxy.

### Smoke-test (MVP acceptance scenario)

Prerequisites in WSL2: `pg_trace` installed, in `shared_preload_libraries`, `ALTER SYSTEM SET pg_trace.plan_format='json'` applied, cluster restarted.

1. `make dev` → open `http://localhost:5173`.
2. UI shows full chrome (header, params strip, command panel, empty table, empty inspector, footer). `Filters`, `Clear All Filters`, `Group & Aggregate`, `Visualize plan`, `Buffer` pill — disabled with tooltip. Status pill: `idle`.
3. Click `Connect…` → modal (no saved-profiles block) → enter `host=127.0.0.1, port=5432, user=postgres, password=…, sslmode=disable` → Connect. Modal closes. Header shows `postgres@127.0.0.1:5432`.
4. Params strip: `Base=postgres, Duration ≥ ms=100, Plan=on, Timeout=300`. Click `Start`.
5. Status pill: `running`. In another `psql`:
   ```sql
   SELECT pg_sleep(0.2), generate_series(1, 100);
   ```
6. A row appears in the table. Click it — Inspector shows the 8 Details sections (Identity / Time / Rows / Shared buffers / Local buffers / I/O time / WAL / Query). The `Query Plan` tab shows the plan as pretty-printed JSON text. `Visualize plan` button is disabled.
7. Click `Stop` → status `idle, user_stop`. Click `Start` again — subprocess picks up the new socket without restart, events resume.
8. **Edge: pg_trace not installed.** Set up each of the 3 failure conditions (drop extension; remove from preload; uninstall package) and observe the corresponding toast text from §4.
9. **Edge: max_events_reached.** Set `MAX_EVENTS_PER_SESSION=20`, generate >20 events, observe the info toast and auto-stop at 20.

Each step is an acceptance criterion. If any fails, MVP is not done.

### Not in MVP (explicit)

- ❌ systemd unit
- ❌ `/etc/tantor-profiler/` config
- ❌ journald wiring
- ❌ Docker
- ❌ CI / GitHub Actions

Backend runs via `uvicorn` by hand; frontend via `vite`/`vite preview`. Production packaging is a separate spec.

### Backend config (env only)

| Variable | Default | Purpose |
|---|---|---|
| `PG_TRACE_SOCKET_PATH` | `/tmp/pg_trace.sock` | Unix socket path |
| `PG_TRACE_CLIENT_PATH` | `<backend>/app/reference/pg_trace_client.py` | reference parser path |
| `MAX_EVENTS_PER_SESSION` | `10000` | hard cap |
| `WS_BIND_HOST` | `127.0.0.1` | FastAPI host |
| `WS_BIND_PORT` | `8000` | FastAPI port |
| `LOG_LEVEL` | `INFO` | logging level |

Read via plain `os.getenv` in `main.py`. No `pydantic-settings` for 6 variables.

### Key dependencies

**Backend** (`pyproject.toml`):
```
fastapi
uvicorn[standard]
websockets
asyncpg
# dev:
pytest
pytest-asyncio
ruff
mypy
```
No psycopg / SQLAlchemy / ORM. Direct SQL via asyncpg in `pg.py`.

**Frontend** (`package.json`):
```
react, react-dom
zustand
typescript, vite, @vitejs/plugin-react
eslint, @typescript-eslint/*
```
No UI kits (MUI/AntD/Radix). All components hand-built against `tokens/tantor.ts`. Icons are inline SVG copied from the prototype.

## Out of scope (explicit, to prevent scope creep)

- Persisted connection profiles (CLAUDE.md step 2)
- FIFO buffer + `Buffer X / Y MB` indicator behaviour + `buffer_limit` messages (step 6)
- Visualize plan via explain.tensor.ru proxy (step 7)
- Filters modal — display filters (step 8)
- Group & Aggregate modal (step 9)
- Auto-scroll smart-defaults / status-transition animations / general polish (step 10)
- systemd / journald / `/etc/tantor-profiler/` / Docker / CI (production packaging spec)
- Permission-error UI (per CLAUDE.md: superuser assumption)
- Table virtualization (deferred until after step 6)
