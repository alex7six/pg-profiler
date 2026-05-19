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
