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
    assert "json" in args
    assert "$1" in sql

async def test_set_session_guc_rejects_invalid_name():
    client = PgClient(FakeConn())
    with pytest.raises(ValueError):
        await client.set_session_guc("foo; DROP TABLE x;--", "json")
