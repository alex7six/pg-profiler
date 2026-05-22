import json
from collections.abc import Awaitable, Callable
from typing import Any, Protocol

import httpx
from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

EXPLAIN_ENDPOINT = "https://explain.tensor.ru/explain"
EXPLAIN_ORIGIN = "https://explain.tensor.ru"

router = APIRouter()


class ExplainError(Exception):
    pass


class _HasHeaders(Protocol):
    headers: Any
    status_code: int


Poster = Callable[[dict[str, Any]], Awaitable[_HasHeaders]]


async def _default_poster(payload: dict[str, Any]) -> _HasHeaders:
    # follow_redirects=False so we can read the 302 Location ourselves.
    async with httpx.AsyncClient(follow_redirects=False, timeout=15.0) as client:
        return await client.post(EXPLAIN_ENDPOINT, json=payload)


async def fetch_explain_url(
    plan: Any, query: str = "", *, poster: Poster = _default_poster
) -> str:
    """POST the plan to explain.tensor.ru and return the absolute archive URL."""
    plan_str = plan if isinstance(plan, str) else json.dumps(plan)
    resp = await poster({"plan": plan_str, "query": query, "private": True})
    loc = resp.headers.get("location") or resp.headers.get("Location")
    if not loc:
        raise ExplainError(
            f"explain.tensor.ru returned no redirect (status {resp.status_code})"
        )
    return loc if loc.startswith("http") else EXPLAIN_ORIGIN + loc


@router.post("/api/explain")
async def explain(req: Request) -> Any:
    body = await req.json()
    try:
        url = await fetch_explain_url(body.get("plan"), body.get("query", ""))
    except (ExplainError, httpx.HTTPError) as e:
        return JSONResponse({"error": str(e)}, status_code=502)
    return {"url": url}
