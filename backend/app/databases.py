from typing import Any

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from app.pg import PgClient

router = APIRouter()


@router.post("/api/databases")
async def databases(req: Request) -> Any:
    body = await req.json()
    c = body.get("connection", {})
    try:
        pg = await PgClient.connect(
            host=c["host"],
            port=int(c["port"]),
            user=c["user"],
            password=c.get("password", ""),
            sslmode=c.get("sslmode", "disable"),
            dbname="postgres",
        )
    except Exception as e:
        return JSONResponse({"error": str(e)}, status_code=502)
    try:
        names = await pg.list_databases()
    finally:
        await pg.close()
    return {"databases": names}
