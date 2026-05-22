from datetime import timedelta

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
    # Implementation uses asyncpg parameter binding ($1..$6); values bind via args.
    assert 707533240 in args
    assert 12345 in args
    assert timedelta(milliseconds=50) in args
    assert "%SELECT%" in args
    assert True in args
    assert timedelta(seconds=600) in args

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
    # backend_pid and query_like should bind as None (NULL on the wire).
    assert None in args
    assert timedelta(milliseconds=0) in args
    assert False in args
    assert timedelta(seconds=300) in args

async def test_start_trace_with_null_base():
    conn = FakeConn()
    client = PgClient(conn)
    await client.start_trace(
        base_oid=None, backend_pid=None, duration_ms=1,
        query_like=None, plan=False, timeout_s=600,
    )
    sql, args = conn.executed[0]
    assert None in args  # database_id binds as NULL


async def test_stop_trace():
    conn = FakeConn()
    client = PgClient(conn)
    await client.stop_trace()
    assert len(conn.executed) == 1
    sql, _ = conn.executed[0]
    assert "pg_trace_stop" in sql
