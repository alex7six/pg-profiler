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
    conn = FakeConn(fetchval_results=[1])  # SELECT 1 FROM pg_extension ... returned a row
    client = PgClient(conn)
    assert await client.check_extension() == ExtensionState.INSTALLED

async def test_check_extension_not_preloaded():
    # First call: SELECT 1 FROM pg_extension WHERE extname='pg_trace' -> None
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
