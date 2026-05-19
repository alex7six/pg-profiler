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
