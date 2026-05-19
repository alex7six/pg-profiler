import type { ServerMessage, ClientMessage } from "../types/trace";

export class WebSocketClient {
  private ws: WebSocket | null = null;
  private queue: ClientMessage[] = [];
  private retries = 0;
  private maxRetries = 3;
  private retryDelays = [1000, 2000, 4000];
  private giveUp = false;

  constructor(
    private url: string,
    private onMessage: (m: ServerMessage) => void,
    private onGiveUp?: () => void,
  ) {}

  connect(): void {
    if (this.ws && this.ws.readyState <= 1) return;
    // Reset retry state — an explicit connect() call after close() should reopen.
    // scheduleReconnect() still checks giveUp to block auto-retry after explicit close.
    this.giveUp = false;
    this.retries = 0;

    this.ws = new WebSocket(this.url);
    this.ws.onopen = () => {
      this.retries = 0;
      while (this.queue.length > 0) {
        const m = this.queue.shift()!;
        this.ws!.send(JSON.stringify(m));
      }
    };
    this.ws.onmessage = (ev) => {
      try { this.onMessage(JSON.parse(ev.data) as ServerMessage); }
      catch { /* ignore non-JSON */ }
    };
    this.ws.onclose = () => { this.scheduleReconnect(); };
    this.ws.onerror = () => { /* onclose will follow */ };
  }

  send(m: ClientMessage): void {
    if (this.ws && this.ws.readyState === 1) {
      this.ws.send(JSON.stringify(m));
    } else {
      this.queue.push(m);
    }
  }

  close(): void {
    this.giveUp = true;
    this.ws?.close();
  }

  /** Test-only hook to bypass retry delays. */
  _fastRetry(): void {
    if (this.retries < this.maxRetries) {
      this.retries += 1;
      this.connect();
    }
  }

  private scheduleReconnect(): void {
    if (this.giveUp) return;
    if (this.retries >= this.maxRetries) {
      this.giveUp = true;
      this.onGiveUp?.();
      return;
    }
    const delay = this.retryDelays[this.retries] ?? 4000;
    this.retries += 1;
    setTimeout(() => this.connect(), delay);
  }
}
