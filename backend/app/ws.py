import asyncio
import logging
from typing import Any

from fastapi import WebSocket, WebSocketDisconnect

from app.errors import ErrorCode
from app.protocol import error_envelope, parse_client_message
from app.session import SessionManager

logger = logging.getLogger(__name__)

# Single-session guard: only one active /ws at a time.
_active_lock = asyncio.Lock()


async def ws_endpoint(websocket: WebSocket) -> None:
    if _active_lock.locked():
        await websocket.accept()
        await websocket.send_json(error_envelope(
            ErrorCode.SESSION_BUSY.value,
            "Another profiler session is active.",
        ))
        await websocket.close(code=1000)
        return

    async with _active_lock:
        await websocket.accept()

        async def emit(msg: dict[str, Any]) -> None:
            await websocket.send_json(msg)

        session = SessionManager(emit=emit)
        try:
            while True:
                raw = await websocket.receive_json()
                try:
                    msg = parse_client_message(raw)
                except (ValueError, KeyError) as e:
                    await emit(error_envelope(ErrorCode.PG_ERROR.value, f"bad message: {e}"))
                    continue
                await session.handle(msg)
        except WebSocketDisconnect:
            logger.info("client disconnected")
        finally:
            await session.shutdown()
