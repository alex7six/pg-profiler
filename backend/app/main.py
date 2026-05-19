import os
from fastapi import FastAPI, WebSocket
from fastapi.middleware.cors import CORSMiddleware

from app.ws import ws_endpoint

app = FastAPI(title="pg-profiler", version="0.1.0")

# CORS for Vite dev server.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        f"http://localhost:{os.getenv('FRONTEND_PORT', '5173')}",
    ],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
async def health() -> dict[str, str]:
    return {"status": "ok", "version": "0.1.0"}


@app.websocket("/ws")
async def ws(websocket: WebSocket) -> None:
    await ws_endpoint(websocket)
