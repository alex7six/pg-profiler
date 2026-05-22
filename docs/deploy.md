# Deploying pg-profiler (test setup)

Architecture: the backend **must** run on the same host as PostgreSQL, because
pg_trace writes events to a local Unix socket (`/tmp/pg_trace.sock`) that cannot
be reached over the network. The frontend runs on your laptop (`npm run dev`)
and reaches the remote backend through an **SSH tunnel** — no firewall ports are
opened.

```
laptop                                   server (<SERVER>)
------                                   -----------------------------------
Vite dev :5173                           uvicorn 127.0.0.1:8000  (User=postgres)
  proxy /api,/ws -> 127.0.0.1:8000  ===> (SSH tunnel -L 8000) ===>  :8000
                                            |
                                            +-- asyncpg --> PG via unix socket (peer auth)
                                            +-- subprocess reads /tmp/pg_trace.sock
```

- **Deploy user:** your sudo-capable test user (copies code, creates venv, installs the systemd unit).
- **Service user:** `postgres` (reads the trace socket; peer-auths to PG without a password).

Replace `SERVER=<SERVER>` and `DEPLOY_USER=<your-sudo-user>` below.

---

## Step 0 — Diagnostics on the server

SSH in as the deploy user and confirm the PG socket directory + port. These
values go into the Connect dialog later.

```bash
ssh <DEPLOY_USER>@<SERVER>

sudo -u postgres psql -tAc "SHOW unix_socket_directories;"   # e.g. /var/run/postgresql
sudo -u postgres psql -tAc "SHOW port;"                      # e.g. 5432
ls -l /tmp/pg_trace.sock                                     # exists & owned by postgres?
python3 --version                                            # expect 3.11+
```

If `unix_socket_directories` returns several paths, pick the first one.

---

## Step 1 — Copy the backend code to the server

From your laptop (PowerShell), copy the `backend/` tree. We stage it in the
deploy user's home, then move it into `/opt` with sudo.

```powershell
# from E:\claude\projects\pg-profiler
scp -r .\backend <DEPLOY_USER>@<SERVER>:~/pg-profiler-backend
```

Then on the server:

```bash
sudo rm -rf /opt/pg-profiler-backend
sudo mv ~/pg-profiler-backend /opt/pg-profiler-backend
sudo chown -R postgres:postgres /opt/pg-profiler-backend
```

---

## Step 2 — Create the virtualenv and install

```bash
sudo -u postgres python3 -m venv /opt/pg-profiler-backend/venv
sudo -u postgres /opt/pg-profiler-backend/venv/bin/pip install --upgrade pip
sudo -u postgres /opt/pg-profiler-backend/venv/bin/pip install /opt/pg-profiler-backend
```

(Installs runtime deps only: fastapi, uvicorn[standard], websockets, asyncpg.)

Smoke-test the import:

```bash
sudo -u postgres /opt/pg-profiler-backend/venv/bin/python -c "import app.main; print('ok')"
```

---

## Step 3 — Install and start the systemd service

```bash
sudo cp /opt/pg-profiler-backend/deploy/pg-profiler-backend.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now pg-profiler-backend
sudo systemctl status pg-profiler-backend --no-pager
```

Verify it listens locally on the server:

```bash
curl -s http://127.0.0.1:8000/api/health     # -> {"status":"ok","version":"0.1.0"}
```

Logs (if anything fails): `sudo journalctl -u pg-profiler-backend -f`

---

## Step 4 — Open the SSH tunnel from your laptop

Leave this terminal open while testing. It forwards laptop:8000 -> server:8000.

```powershell
ssh -N -L 8000:127.0.0.1:8000 <DEPLOY_USER>@<SERVER>
```

`-N` = no remote shell, just the tunnel. Confirm from a second laptop terminal:

```powershell
curl http://127.0.0.1:8000/api/health
```

---

## Step 5 — Run the frontend

```powershell
# from E:\claude\projects\pg-profiler\frontend
npm run dev
```

Open http://localhost:5173/. Vite proxies `/api` and `/ws` to `127.0.0.1:8000`,
which the tunnel forwards to the server.

---

## Step 6 — Connect dialog values

| Field    | Value                                   |
|----------|-----------------------------------------|
| Host     | `/var/run/postgresql` (from Step 0)     |
| Port     | `5432` (from Step 0)                    |
| User     | `postgres`                              |
| Password | *(leave empty — peer auth via socket)*  |
| SSL mode | `disable`                               |

In the params strip, set **base** to the database you want to trace (the DB
where `CREATE EXTENSION pg_trace` was run). Press **Start**, generate some
queries in that database, watch events appear, then **Stop**.

---

## Troubleshooting

- **`connection_failed` on Start** — peer auth requires the OS user to match the
  PG role. The service runs as `postgres`, role is `postgres`, so this should
  work. If `pg_hba.conf` uses `scram-sha-256` for local socket connections
  instead of `peer`, set a password for the `postgres` role and enter it in the
  dialog, or switch Host to `127.0.0.1`.
- **`socket_error` / no events** — check `/tmp/pg_trace.sock` exists and is
  readable by `postgres`; check `journalctl -u pg-profiler-backend` for the
  `pg_trace_client stderr` lines.
- **`pg_trace_not_preloaded` / `pg_trace_package_missing`** — pg_trace isn't in
  `shared_preload_libraries` or the package isn't installed (you confirmed it
  is, so this shouldn't appear).
- **Tunnel drops** — re-run the Step 4 command; add `-o ServerAliveInterval=30`
  to keep it alive.
