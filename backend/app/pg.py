from datetime import timedelta
from enum import Enum
from typing import Any

import asyncpg


class ExtensionState(Enum):
    INSTALLED = "installed"
    NOT_PRELOADED = "not_preloaded"
    PACKAGE_MISSING = "package_missing"


class BaseNotFound(Exception):
    pass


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

    async def list_databases(self) -> list[str]:
        rows = await self._conn.fetch(
            "SELECT datname FROM pg_database "
            "WHERE datistemplate = false AND datallowconn = true ORDER BY datname"
        )
        return [r["datname"] for r in rows]

    async def start_trace(
        self,
        *,
        base_oid: int | None,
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
        # asyncpg encodes the `interval` arguments from datetime.timedelta;
        # passing strings like "50ms" fails because the interval codec expects
        # a timedelta object.
        await self._conn.execute(
            sql,
            base_oid,
            backend_pid,
            timedelta(milliseconds=duration_ms),
            query_like,
            plan,
            timedelta(seconds=timeout_s),
        )

    async def stop_trace(self) -> None:
        await self._conn.execute("SELECT pg_trace_stop()")
