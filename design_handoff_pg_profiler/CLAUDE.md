# Claude Code: PostgreSQL Profiler (Tantor)

You are implementing a real PostgreSQL trace profiler from a finished design.

## Read these first, in this order

1. `README.md` — the full handoff. Covers the design, the `pg_trace` API,
   the production architecture, data flow, and design tokens.
2. `reference/trace_file.txt` — one real captured event. **This is the exact
   shape of the data**. Build types from it.
3. `reference/pg_trace_client.py` — the official Tantor reader for the
   `/tmp/pg_trace.sock` Unix socket. Use it as the parser spec — the protocol
   is 4-byte little-endian length + that many bytes of UTF-8 JSON.
4. `reference/api_explain_tensor.txt` — contract for the
   **Visualize plan** button (explain.tensor.ru).
5. `design/` — the HTML/React prototype. **This is the design reference, not
   production code.** Recreate the UI in the target codebase's framework.

## What to build

A web app with three tiers:

```
Browser (this design)  ←─ WebSocket ─→  Backend service  ←─ Unix socket ─→  /tmp/pg_trace.sock
```

The backend is yours to design. Reasonable choices: Python (FastAPI + websockets,
can call `pg_trace_client.py` directly), Go (chi + gorilla/websocket, port the
parser), Node (Express/Fastify + ws, port the parser).

## Hard requirements

- **Target dev/runtime OS: Astra Linux SE 1.8** (Debian 12 base). The backend
  is iterated against a real test PostgreSQL+pg_trace instance there — design
  the deployment unit accordingly (systemd service, journald logs, env or
  `/etc/tantor-profiler/` config).
- **Match the design pixel-for-pixel.** Layout, density, colors, typography,
  icon set — all final. Token reference in `README.md` § Design tokens.
- **Use `pg_trace_client.py` for the socket protocol.** Either subprocess it
  (MVP) or port it (production).
- **Always connect to the `postgres` system database.** The target trace
  database is the `Base` parameter, resolved to OID via
  `SELECT oid FROM pg_database WHERE datname = $1`.
- **Always `SET pg_trace.plan_format = 'json'`** before starting a trace, so
  the `plan` event field comes back as parseable JSON.
- **`CREATE EXTENSION IF NOT EXISTS pg_trace`** before the first trace of a
  session. If the extension is not in `shared_preload_libraries`, surface a
  clear error to the user — do not attempt to modify GUCs from the app.
  See README § "What the Profiler backend should do when pg_trace is missing"
  for the three failure modes and exact messages.
- **`backend_pid` is a capture filter only**, NOT an event field. Don't try
  to populate it from event data.
- **Capture filters** (parameters strip) → `pg_trace_start()` arguments.
  **Display filters** (Filters modal) → client-side only, never sent to
  pg_trace. Don't conflate.
- **Visualize plan**: proxy through the backend, not from the browser.
  Browser-side `fetch` to tensor.ru will fail on CORS for the 302 Location
  header. Always pass `private: true`.
- **Permissions assumption**: the connecting role is a superuser. No
  permission-error UI in this iteration.

## Smoke-testing pg_trace during development

The full procedure is in `README.md` § Development environment. Short version:

```bash
# Install (one-time, if missing)
wget https://public.tantorlabs.ru/db_extension_installer.sh
chmod +x db_extension_installer.sh
export NEXUS_URL="nexus-public.tantorlabs.ru"
./db_extension_installer.sh --database-type=tantor --edition=be \
  --database-major-version=16 --extension=pg-trace

# Enable (in postgresql.conf)
shared_preload_libraries = 'pg_trace'
# then: sudo systemctl restart tantor-se-1c-server-16.service

# Create in DB
psql -c "CREATE EXTENSION pg_trace;"
psql -c "ALTER SYSTEM SET pg_trace.plan_format = 'json'; SELECT pg_reload_conf();"

# Verify the socket emits events
psql -c "SELECT pg_trace_start(plan := TRUE, duration := '100ms');"
nc -U /tmp/pg_trace.sock | head -c 4096   # should print a length-prefixed JSON blob
psql -c "SELECT pg_sleep(0.2), generate_series(1,100);"
psql -c "SELECT pg_trace_stop();"
```

When debugging, prefer hitting the real socket over mocking it.

## Suggested WebSocket protocol

```jsonc
// server → client
{ "type": "event",  "event": { ...pg_trace event... } }
{ "type": "status", "state": "running" | "paused" | "idle", "reason": "..." }
{ "type": "buffer", "used_bytes": 12345678, "limit_bytes": 67108864, "dropped": 0 }
{ "type": "error",  "code": "...", "message": "..." }

// client → server
{ "type": "start", "params": { "base": "erp_v", "backend_pid": null, "duration_ms": 50, "query_like": "%SELECT...%", "plan": true, "timeout_s": 600 } }
{ "type": "stop" }
{ "type": "clear" }
{ "type": "buffer_limit", "limit_mb": 128 }
```

## What is mock and must be replaced

- `design/data.jsx` — fake event generator. Replace with real events streamed
  off the WebSocket.
- `design/connection-dialog.jsx` — `SAVED_CONNECTIONS` array. Replace with
  user's persisted connection profiles.
- The `_tensor_archive` field on mock rows — that's a demo hack. The real
  Visualize button calls your backend `/api/explain` endpoint, which proxies
  to tensor.ru and returns a URL.
- The Tweaks panel — drop entirely. Dev preview only.

## What is final and must be preserved

- The 8-section Details layout (Identity / Time / Rows / Shared buffers /
  Local buffers / I/O time / WAL / Query) — every field name listed there
  exists in real `pg_trace` events.
- The 5 table columns (`timestamp · database_name · rows · duration · statement`).
- The 6 capture-filter fields in the parameters strip.
- The command panel order: Start · Stop · Clear Data · Filters · Clear All
  Filters · Group & Aggregate.
- The three modal dialogs and their internal structure.
- All design tokens (colors, type, spacing, radii) listed in README.md.

## Order of work

1. Spin up the backend skeleton (WebSocket server, libpq client, no socket yet).
2. Wire the Connect dialog: real connection test, persist profiles.
3. Add `pg_trace` lifecycle: extension check, plan_format, start/stop SQL.
4. Wire the socket reader (subprocess `pg_trace_client.py` for MVP).
5. Stream events to frontend; render table + Details.
6. Add the buffer indicator + FIFO eviction.
7. Implement the explain.tensor.ru proxy + Query Plan iframe.
8. Wire Filters modal (client-side filtering).
9. Wire Group & Aggregate modal (client-side rollups).
10. Polish: auto-scroll smart-default, status transitions, error toasts.

Ask the user before adding scope beyond this list.
