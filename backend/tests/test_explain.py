import pytest
from app.explain import ExplainError, fetch_explain_url


class FakeResp:
    def __init__(self, headers, status_code=302):
        self.headers = headers
        self.status_code = status_code


async def test_builds_absolute_url_from_relative_location():
    captured = {}

    async def poster(payload):
        captured.update(payload)
        return FakeResp({"location": "/archive/explain/abc:0:2026"})

    url = await fetch_explain_url({"Plan": {"Node Type": "Seq Scan"}}, "SELECT 1", poster=poster)
    assert url == "https://explain.tensor.ru/archive/explain/abc:0:2026"
    assert captured["private"] is True
    assert "Seq Scan" in captured["plan"]  # dict plan serialized to JSON string
    assert captured["query"] == "SELECT 1"


async def test_keeps_absolute_location_header():
    async def poster(payload):
        return FakeResp({"Location": "https://explain.tensor.ru/archive/x"})

    url = await fetch_explain_url("text plan", poster=poster)
    assert url == "https://explain.tensor.ru/archive/x"


async def test_raises_when_no_redirect():
    async def poster(payload):
        return FakeResp({}, status_code=200)

    with pytest.raises(ExplainError):
        await fetch_explain_url("plan", poster=poster)
