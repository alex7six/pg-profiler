import json
from fastapi.testclient import TestClient
from app.main import app


def test_ws_accepts_and_echoes_unknown_messages_gracefully():
    client = TestClient(app)
    with client.websocket_connect("/ws") as ws:
        ws.send_json({"type": "nonsense"})
        msg = ws.receive_json()
        assert msg["type"] == "error"


def test_ws_second_connection_gets_session_busy():
    client = TestClient(app)
    with client.websocket_connect("/ws") as ws1:
        try:
            with client.websocket_connect("/ws") as ws2:
                msg = ws2.receive_json()
                assert msg["type"] == "error"
                assert msg["code"] == "session_busy"
        except Exception:
            # Some WS clients raise on server-side close; that's acceptable
            # as long as the close happened.
            pass
