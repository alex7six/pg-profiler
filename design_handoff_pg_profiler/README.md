# Handoff: PostgreSQL Profiler (Tantor)

A visual query-trace tool for PostgreSQL, modelled on MS SQL Management Studio's
Profiler / Extended Events, powered by the **`pg_trace`** extension shipped with
Tantor Special Edition 1C 16.

This folder contains the **design reference** for the application — a working
HTML prototype, the real `pg_trace` API contract, mock event samples, and a
description of the production architecture to build.

---

## About the design files

The files in `design/` are an HTML/React prototype created in conversation with
the designer. They are **not production code to drop into your codebase as-is.**
They show:

- The exact look (colors, typography, spacing, density)
- The information architecture (what fields go where, what's grouped together)
- The interactions (which buttons open which modals, what each control does)
- The conventions for empty/loading/error states

**Your task is to recreate this UI in the target codebase's existing
environment** — React, Vue, Svelte, whatever — using its established component
library, design tokens, routing, and data layer. The HTML files are a faithful
reference, not a copy source. Where the prototype uses inline styles for speed,
the real implementation should use the codebase's styling conventions
(CSS modules, Tailwind, styled-components, etc.).

If the target codebase has **no UI framework yet**, pick the most appropriate
one for the rest of the stack and implement the design there.

## Fidelity

**High-fidelity.** Colors are exact (Tantor Native palette), typography is
final (Inter + JetBrains Mono), spacing is intentional. The layout, density,
and visual hierarchy in the prototype should be matched precisely.

---

## What you are building

A single-page web application with one main screen and three modal dialogs.
The app **continuously streams PostgreSQL query-trace events** from the
`pg_trace` extension on a target DB server, lets the user filter/group/aggregate
them in real time, inspect any single event in detail, and visualize its
execution plan.

### Main screen layout (top → bottom)

1. **App header** — logo, title, target server identity, **Connect…** button,
   live counters (event count, total time), recording status pill
2. **Parameters strip** — fields passed to `pg_trace_start()`:
   `Base`, `backend_pid`, `Duration ≥ ms`, `query_like`, `Plan` (toggle),
   `Timeout (s)` — label-over-input style, one row
3. **Command panel** — `Start` (green), `Stop` (red), `Clear Data`, `Filters`,
   `Clear All Filters`, `Group & Aggregate` — icon + text on each;
   right side: `Buffer X / Y MB` pill (clickable, opens limit menu) and
   `Auto-scroll` toggle
4. **Event table** (top pane, ~56% of vertical space) — sortable rows:
   `timestamp · database_name · rows · duration (ms) · statement`
5. **Inspector** (bottom pane, ~44% of vertical space) — two tabs:
   - **Details** — sectioned Field/Value view of the selected event
   - **Query Plan** — text plan by default, with a **Visualize plan**
     button that proxies the plan to **explain.tensor.ru** and embeds the
     result in an iframe
6. **Footer status bar** — selected row index, active filter summary,
   group-by summary, agent version

### Modal dialogs

- **Connection** — host/port/user/password/SSL-mode + a saved-profiles list
- **Filters** — display-only filters on visible columns; per-type operators
  (`=`, `like` for strings; `=`, `>`, `<`, `≥`, `≤`, `between` for numbers;
  `=`, `between` for dates)
- **Group & Aggregate** — three-pane transfer-list: Available fields → either
  Group by **or** Aggregate (mutually exclusive), with COUNT/SUM/AVG/MIN/MAX
  per field type

---

## Critical: how this app talks to PostgreSQL

`pg_trace` is a server-side extension. It does **not** expose an HTTP/SQL API
for streaming events — it writes them to a **Unix socket on the DB host**
(`/tmp/pg_trace.sock`). A browser cannot read that socket directly.

So the production app is three tiers:

```
[Frontend Profiler]  ◄── WebSocket ──►  [Profiler Backend]  ◄── Unix socket ──►  /tmp/pg_trace.sock
       (this design)                       (you build this)         (binary pg_trace protocol)
```

### Backend responsibilities

1. **Connect to PostgreSQL** over libpq using the credentials from the Connect
   dialog. Always connect to the system database `postgres` — the target
   trace database is selected via the `Base` parameter and resolved to its
   OID.

2. **Verify / install the extension** before the first trace:
   ```sql
   CREATE EXTENSION IF NOT EXISTS pg_trace;
   ```
   If `pg_trace` is not in `shared_preload_libraries`, surface a clear error
   ("pg_trace not preloaded — add to shared_preload_libraries and restart
   the cluster"). Do **not** attempt to modify GUCs that require restart from
   the app.

3. **Resolve `Base` name → OID**:
   ```sql
   SELECT oid FROM pg_database WHERE datname = $1
   ```

4. **Start the trace** by calling `pg_trace_start()` with the parameters from
   the parameters strip — see the API table below. Mapping is direct, except:
   - `Duration ≥ ms` (number) → serialize as PG interval string,
     e.g. `'1000ms'`
   - `Timeout (s)` (number) → e.g. `'600s'` or `'10min'`
   - `Plan` (boolean) → pass through
   - `Base` (name) → resolved to `database_id` (oid)

5. **Set `pg_trace.plan_format = 'json'`** at session level before starting
   the trace, so the `plan` field comes back as parseable JSON:
   ```sql
   SET pg_trace.plan_format = 'json';
   ```

6. **Open and consume the Unix socket** `/tmp/pg_trace.sock`. The protocol is
   length-prefixed JSON: 4 bytes little-endian length, then that many bytes
   of UTF-8 JSON. **`reference/pg_trace_client.py`** is the official Tantor
   reader — use it as the canonical implementation reference. Two paths:

   - **MVP**: spawn `pg_trace_client.py` as a subprocess
     (`--format=json --unix-socket=/tmp/pg_trace.sock`) and parse JSON
     objects from its stdout.
   - **Production**: port the parser to your backend language (Go/Node/etc.)
     using `reference/pg_trace_client.py` as the spec. It's ~40 lines of
     socket logic.

7. **Buffer events in memory** with a configurable limit (the UI's
   `Buffer X / Y MB` indicator). Default 64 MB. **FIFO drop** when full;
   notify the frontend so it can show a warning indicator. The user can pick
   `32 / 64 / 128 / 256 / 512 MB` from the dropdown.

8. **Stream to the frontend over WebSocket** as events arrive. Push new events
   incrementally (don't re-send the whole buffer on each update). Suggested
   protocol:

   ```jsonc
   // server → client
   { "type": "event",   "event": { ...pg_trace event... } }
   { "type": "status",  "state": "running" | "paused" | "idle", "reason": "..." }
   { "type": "buffer",  "used_bytes": 12345678, "limit_bytes": 67108864, "dropped": 0 }
   { "type": "error",   "code": "pg_trace_not_installed" | "permission_denied" | ..., "message": "..." }

   // client → server
   { "type": "start",   "params": { "base": "erp_v", "backend_pid": null, "duration_ms": 50, "query_like": "%SELECT...%", "plan": true, "timeout_s": 600 } }
   { "type": "stop" }
   { "type": "clear" }
   { "type": "buffer_limit", "limit_mb": 128 }
   ```

9. **Stop the trace** with `SELECT pg_trace_stop();` on user action **or**
   when `pg_trace.trace_timeout` (or the explicit `timeout`) fires. The socket
   closes from the server side in the latter case — backend must detect that
   and push `{type:"status", state:"idle", reason:"auto_stop"}` to the frontend
   so the UI flips out of "Recording".

10. **Plan visualization endpoint** — when the user clicks **Visualize plan**
    in the Query Plan tab, the frontend POSTs the selected event's `plan`
    field to a backend endpoint (e.g. `POST /api/explain`). The backend
    forwards to explain.tensor.ru:
    ```
    POST https://explain.tensor.ru/explain
    Content-Type: application/json
    Body: { "plan": "<plan json or text>", "query": "<sql>", "private": true }
    → 302 Location: /archive/explain/<uuid>:0:<date>
    ```
    Backend returns `{ "url": "https://explain.tensor.ru/archive/explain/<uuid>:0:<date>" }`
    and the frontend opens it in an iframe inside the Query Plan tab. Use
    `private: true` so plans don't end up in tensor's public archive.
    **Do NOT call tensor.ru from the browser** — CORS will block reading the
    302 Location header.

### Permissions assumption

The design assumes **the connecting role is a superuser** (or has been granted
EXECUTE on `pg_trace_start/stop` and has access to the socket file). We are
**not** building permission-error handling in this iteration. If `pg_trace_start`
fails due to lack of permissions, surface the raw PostgreSQL error in a toast —
no special UI.

---

## `pg_trace_start()` parameter contract

| UI field        | Type       | `pg_trace_start()` argument | Notes |
| --------------- | ---------- | --------------------------- | ----- |
| Base            | name       | `database_id` (oid)         | Resolve via `SELECT oid FROM pg_database WHERE datname = $1` |
| backend_pid     | int        | `backend_pid`               | Pass through; empty/null = no filter |
| Duration ≥ (ms) | number     | `duration`                  | Serialize as interval, e.g. `'50ms'` |
| query_like      | text       | `query_like`                | LIKE pattern, use `%` wildcards |
| Plan            | boolean    | `plan`                      | Pass through |
| Timeout (s)     | number     | `timeout`                   | Serialize as interval, e.g. `'600s'` |

**Calling `pg_trace_start()` while a trace is already active reinitializes it**
with the new parameters. We rely on this for the parameters strip — changing a
value and pressing Start re-arms with the new filter set.

---

## Event payload (what comes off the socket)

Every event is a JSON object with these fields. **`reference/trace_file.txt`**
is a real captured event you can use as a fixture. **`reference/pg_trace_client.py`**
is the authoritative parser.

| Field                     | Type    | Notes |
| ------------------------- | ------- | ----- |
| `queryid`                 | int64   | Stable hash of the normalized query |
| `dbid`                    | int     | Resolve to name via `pg_database` |
| `userid`                  | int     | Resolve to name via `pg_user` if you want it in Details |
| `tuplescount`             | numeric | Tuples processed (≥ rows returned) |
| `start_time`              | int64   | Unix epoch **milliseconds** |
| `end_time`                | int64   | Unix epoch **milliseconds** |
| `total_time`              | float8  | ms, with sub-ms precision |
| `startup_time`            | float8  | ms |
| `sys_time` / `user_time`  | float8  | ms |
| `rows`                    | int8    | Rows returned to client |
| `shared_blks_*`           | int8    | hit/read/written/dirtied — shared buffer I/O |
| `local_blks_*`            | int8    | hit/read/written/dirtied — local buffer I/O |
| `blk_read_time`           | float8  | ms |
| `blk_write_time`          | float8  | ms |
| `temp_blk_read_time`      | float8  | ms |
| `temp_blk_write_time`     | float8  | ms |
| `wal_records`             | int8    | |
| `wal_fpi`                 | int8    | Full-page images |
| `wal_bytes`               | numeric | |
| `jit_*` (5 fields)        | float8  | JIT timings — exposed in optional Details section |
| `query`                   | text    | Raw SQL (may be truncated by pg_trace; ~1500 chars) |
| `plan`                    | object  | JSON plan tree (matches PG `EXPLAIN (FORMAT JSON)`) when `pg_trace.plan_format='json'` |

⚠️ **`backend_pid` is a capture filter only** — it is **not** present in event
payloads. The UI reflects this: `backend_pid` exists in the parameters strip
but is not a column or Details field. Do not invent it client-side.

### Display mapping (event → table columns)

```
timestamp     ← format(event.start_time, "YYYY-MM-DD HH:mm:ss.SSS", UTC)
database_name ← lookup(event.dbid) via the dbid→name map you build at session start
rows          ← event.rows
duration      ← event.total_time      // ms, color: green < 300, amber < 800, red ≥ 800
statement     ← event.query           // truncated with ellipsis in cell
```

### Details panel sections (sectioned key/value)

Render exactly these eight sections in this order:

1. **Identity** — queryid, dbid (+ resolved name), userid (+ resolved name)
2. **Time** — start_time (ms + formatted), end_time (ms + formatted),
   total_time, startup_time, sys_time, user_time
3. **Rows** — rows, tuplescount
4. **Shared buffers** — hit / read / written / dirtied
5. **Local buffers** — hit / read / written / dirtied
6. **I/O time** — blk_read_time, blk_write_time, temp_blk_read_time, temp_blk_write_time
7. **WAL** — wal_records, wal_fpi, wal_bytes (also render bytes human-readable)
8. **Query** — the full `query` text (use a row that wraps or shows a "view full" affordance for long queries; in the prototype it's a truncated row with a tooltip)

---

## State

| State | Where lives | Notes |
| --- | --- | --- |
| Connection (host/port/user/password/ssl) | Persistent (encrypted at rest, e.g. system keyring or per-user vault) | Saved profiles UI in Connect dialog |
| Capture filters (parameters strip) | Session — sent to `pg_trace_start()` on Start | Restart-on-change semantics |
| Trace state | `idle` / `running` / `paused` — driven by backend WebSocket | Status pill in header reflects this |
| Captured events buffer | Backend memory | Frontend keeps a mirrored view for current session; refresh-on-reconnect |
| Selected event id | Frontend only | Drives Details + Query Plan |
| Display filters | Frontend only | Applied to rendered rows — **never sent to pg_trace** |
| Group & Aggregate config | Frontend only | Same — purely UI |
| Density / Auto-scroll / Buffer limit | Frontend (user pref) | Buffer limit also sent to backend |

### Capture filters vs display filters

This distinction matters and is currently invisible in the UI:

- **Capture filters** = the *parameters strip* (Base, backend_pid, Duration,
  query_like, Plan, Timeout). They are sent to `pg_trace_start()` and affect
  **what the database collects**. Changing them and pressing Start re-arms
  the trace.
- **Display filters** = the *Filters* modal. They are applied **in the UI**
  to the already-captured events. They do not affect what's collected.

If during implementation you find users are confused, consider a tiny "(display
only)" caption in the Filters modal header.

---

## Auto-scroll behavior

The `Auto-scroll` toggle in the command panel:
- **ON** → table jumps to the newest row as events arrive
- **OFF** → table position stays put; new events accumulate below

Smart-defaults to consider (industry pattern, e.g. Chrome DevTools Network):
- If the user manually scrolls **up**, auto-disable Auto-scroll
- If they scroll back to the bottom, auto-enable it
- The explicit toggle still wins

---

## Design tokens (Tantor Native palette)

These are the exact values from the prototype. Map them to your codebase's
token system; don't bake hex codes into components.

### Colors

| Token | Hex | Purpose |
| --- | --- | --- |
| `appBg` | `#f6f4ef` | Page background (warm cream) |
| `headerBg` / `panelBg` / `cardBg` | `#ffffff` | Surfaces |
| `panelBorder` / `headerBorder` | `#ebe7df` | All dividers |
| `inputBorder` | `#e2ddd3` | Form fields |
| `stripeBg` | `#faf8f4` | Section sub-bands, table headers |
| `rowAlt` | `#fcfbf8` | Zebra row |
| `text` | `#23262b` | Primary text |
| `textMuted` | `#6a7280` | Secondary |
| `textDim` | `#a09a8e` | Tertiary, placeholders |
| `accent` | `#d23a2c` | Brand red — selection highlight, primary CTA |
| `accentSoft` | `#fde9e6` | Selected row background, accent button hover |
| `success` | `#1f8a5b` | Start button, healthy buffer, OK status |
| `danger` | `#d23a2c` | Stop button, critical duration |
| `warn` (duration mid) | `#c97b2a` | 300–800 ms cells |

### Typography

- **UI**: `Inter`, weights 400/500/600/700
- **Monospace** (timestamps, IDs, SQL, numbers): `JetBrains Mono`,
  fallback `"SF Mono", ui-monospace, Menlo`
- **Body sizes**:
  - 10.5 px — section labels (uppercase, letter-spacing 0.5)
  - 11–12 px — table cells, form fields (compact density)
  - 12.5–13 px — buttons, primary controls
  - 13.5 px — title

### Spacing scale

- Field gap: 4 px (label → input), 10 px (between fields in a row)
- Button gap: 6–8 px
- Panel padding: 12–16 px
- Compact row height: 24 px / Comfortable: 30 px

### Radii & shadows

- Button / input / pill: `5 px`
- Card / panel: `6–8 px`
- Modal: `8 px` + `0 24px 64px rgba(0,0,0,0.18), 0 2px 6px rgba(0,0,0,0.06)`

### Iconography

- 24 px viewBox, `currentColor`, stroke 1.8, round joins/caps
- The prototype defines all icons inline as SVG (see `design/profiler.jsx` and
  per-dialog files); copy the SVG paths into your icon system

### Duration color thresholds (table cell)

```
ms < 300  → text token (no accent)
300 ≤ ms < 800 → #c97b2a (amber)
ms ≥ 800  → #d23a2c (danger red)
```

---

## Assets

- `design/assets/logo.png` — Tantor logo (22×25 px in the header, but the
  source PNG is a higher-res asset; treat it as the brand mark)

---

## Files in this bundle

```
design/                  ← HTML prototype (the design reference)
  index.html
  profiler.jsx           ← Main component (header, params, command panel, table, inspector, status bar)
  data.jsx               ← MOCK data — replace with real backend
  connection-dialog.jsx  ← Connection modal
  filters-dialog.jsx     ← Filters modal (display-only filters)
  group-agg-dialog.jsx   ← Group & Aggregate modal
  tweaks-panel.jsx       ← Dev-only state preview (drop in production)
  assets/
    logo.png

reference/               ← The source of truth for the pg_trace protocol
  pg_trace_client.py     ← Official Tantor reader (length-prefixed JSON over UNIX socket)
  trace_file.txt         ← A real captured event — use as a fixture / parser test
  api_explain_tensor.txt ← explain.tensor.ru API contract for the Visualize button

CLAUDE.md                ← Concise prompt for Claude Code (start here if using an AI agent)
README.md                ← This file
```

---

## Development environment

The developer iterates on **Astra Linux Special Edition 1.8** (Debian 12 base)
with a dedicated test PostgreSQL instance running on the same host or a
reachable one. Plan accordingly:

- Backend service should target Linux first (systemd unit, log to journald,
  config via env or `/etc/tantor-profiler/`).
- Use the test DB for end-to-end smoke tests — don't mock the socket reader
  past the MVP.
- The Unix socket `/tmp/pg_trace.sock` is owned by the `postgres` user;
  the backend process needs to either run as `postgres` or be added to a
  group with read access. Document this in the install/run instructions.

### Installing & smoke-testing `pg_trace`

If `pg_trace` is not already installed on the test cluster, the developer can
get it via Tantor's installer (works on Astra Linux SE 1.7/1.8 and Ubuntu
20/22). This is the canonical procedure — Claude Code can execute it during
debugging if the extension is missing:

```bash
# 1. Fetch & enable the extension installer
wget https://public.tantorlabs.ru/db_extension_installer.sh
chmod +x db_extension_installer.sh
export NEXUS_URL="nexus-public.tantorlabs.ru"

# 2. Install pg_trace (also installs Tantor Basic Edition 16 if not present)
./db_extension_installer.sh \
  --database-type=tantor \
  --edition=be \
  --database-major-version=16 \
  --extension=pg-trace
```

Then enable it in the cluster:

```bash
# 3. Add to shared_preload_libraries in postgresql.conf
echo "shared_preload_libraries = 'pg_trace'" | sudo tee -a $PGDATA/postgresql.conf

# 4. Restart the cluster (the unit name matches the Tantor edition)
sudo systemctl restart tantor-se-1c-server-16.service
```

```sql
-- 5. Create the extension in the target database (connected as superuser)
CREATE EXTENSION pg_trace;

-- 6. Set JSON plan format (session or global)
ALTER SYSTEM SET pg_trace.plan_format = 'json';
SELECT pg_reload_conf();
```

### End-to-end smoke test

Once installed, the developer (or Claude Code) can verify the socket is
emitting events without the full UI:

```bash
# Terminal 1: start a trace from psql
psql -d postgres -c "SELECT pg_trace_start(plan := TRUE, duration := '100ms', timeout := '5min');"

# Terminal 2: tail the socket
nc -U /tmp/pg_trace.sock | head -c 4096

# Terminal 3: generate traffic
psql -d postgres -c "SELECT pg_sleep(0.2), generate_series(1, 100);"

# Stop
psql -d postgres -c "SELECT pg_trace_stop();"
```

If `nc` shows a length-prefixed JSON blob, the extension is healthy and the
backend can connect.

### What the Profiler backend should do when pg_trace is missing

Surface a clear, actionable error in the UI (not a silent failure). The
backend should detect three distinct states:

| State | How to detect | UI message |
| --- | --- | --- |
| Extension not installed in DB | `SELECT 1 FROM pg_extension WHERE extname='pg_trace'` returns 0 rows | "pg_trace is not created in this database. Run `CREATE EXTENSION pg_trace;` as superuser." |
| Library not preloaded | `CREATE EXTENSION pg_trace` errors with "pg_trace must be loaded via shared_preload_libraries" | "pg_trace must be added to `shared_preload_libraries` in postgresql.conf, then restart the cluster." |
| Package not installed | Above error mentions missing `.so` / control file | "The pg_trace package is not installed on this server. See README §Development environment for the installer." |

Don't attempt to write to postgresql.conf or restart the service from the app
— this is sysadmin territory and the GUC requires a restart.



- [ ] Pick a frontend stack matching the rest of your codebase
- [ ] Wire up authentication / connection management → libpq client
- [ ] Build the WebSocket/SSE backend service (Python/Go/Node)
- [ ] Implement the pg_trace socket reader (use `pg_trace_client.py` as
      reference or subprocess it for MVP)
- [ ] Hook up `pg_trace_start/stop` with parameter mapping
- [ ] Implement in-memory FIFO buffer with configurable cap
- [ ] Build the explain.tensor.ru proxy endpoint (mind `private: true`)
- [ ] Recreate the UI per the prototype (header → params → command → table → inspector)
- [ ] Wire the three modal dialogs
- [ ] Handle auto-stop / reconnect / buffer-overflow gracefully
- [ ] Drop the Tweaks panel — it's a dev preview helper, not production UI
