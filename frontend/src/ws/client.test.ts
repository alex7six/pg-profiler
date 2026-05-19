import { describe, it, expect, beforeEach } from "vitest";
import { WebSocketClient } from "./client";

class MockWS {
  static instances: MockWS[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  sent: string[] = [];
  url: string;
  readyState = 0;

  constructor(url: string) {
    this.url = url;
    MockWS.instances.push(this);
    setTimeout(() => { this.readyState = 1; this.onopen?.(); }, 0);
  }
  send(s: string) { this.sent.push(s); }
  close() { this.readyState = 3; this.onclose?.(); }
}

beforeEach(() => {
  MockWS.instances = [];
  (globalThis as unknown as { WebSocket: typeof MockWS }).WebSocket = MockWS;
});

describe("WebSocketClient", () => {
  it("opens a connection and delivers messages", async () => {
    const received: unknown[] = [];
    const client = new WebSocketClient("ws://x/ws", (m) => received.push(m));
    client.connect();
    await new Promise((r) => setTimeout(r, 5));
    const ws = MockWS.instances[0];
    ws.onmessage?.({ data: JSON.stringify({ type: "status", state: "running" }) });
    expect(received).toEqual([{ type: "status", state: "running" }]);
  });

  it("queues sends until open", async () => {
    const client = new WebSocketClient("ws://x/ws", () => {});
    client.connect();
    client.send({ type: "stop" });
    await new Promise((r) => setTimeout(r, 5));
    const ws = MockWS.instances[0];
    expect(ws.sent).toEqual([JSON.stringify({ type: "stop" })]);
  });

  it("reconnects up to 3 times after close", async () => {
    const client = new WebSocketClient("ws://x/ws", () => {});
    client.connect();
    await new Promise((r) => setTimeout(r, 5));
    MockWS.instances[0].close();
    // First retry happens after 1s normally; the test uses _fastRetry to bypass.
    client._fastRetry();
    await new Promise((r) => setTimeout(r, 5));
    expect(MockWS.instances.length).toBeGreaterThan(1);
  });

  it("does not auto-reconnect after explicit close", async () => {
    const client = new WebSocketClient("ws://x/ws", () => {});
    client.connect();
    await new Promise((r) => setTimeout(r, 5));
    client.close();
    expect(MockWS.instances.length).toBe(1);
  });

  it("can reconnect explicitly after close", async () => {
    const client = new WebSocketClient("ws://x/ws", () => {});
    client.connect();
    await new Promise((r) => setTimeout(r, 5));
    client.close();
    expect(MockWS.instances.length).toBe(1);

    client.connect();
    await new Promise((r) => setTimeout(r, 5));
    expect(MockWS.instances.length).toBe(2);
  });
});
