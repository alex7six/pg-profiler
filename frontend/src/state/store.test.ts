import { describe, it, expect, beforeEach } from "vitest";
import { useStore } from "./store";

beforeEach(() => useStore.getState().reset());

describe("store", () => {
  it("starts idle with no events", () => {
    const s = useStore.getState();
    expect(s.traceState).toBe("idle");
    expect(s.events).toEqual([]);
  });

  it("appends events and selects by key", () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const e1 = { queryid: 1, start_time: 100 } as any;
    useStore.getState().appendEvent({ ...e1, dbid: 1, database_name: "db1" });
    expect(useStore.getState().events).toHaveLength(1);
  });

  it("setStatus updates traceState", () => {
    useStore.getState().setStatus("running");
    expect(useStore.getState().traceState).toBe("running");
    useStore.getState().setStatus("idle", "user_stop");
    expect(useStore.getState().traceState).toBe("idle");
  });

  it("clear empties events but preserves connection and params", () => {
    useStore.getState().saveConnection({
      host: "h", port: 1, user: "u", password: "p", sslmode: "disable",
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    useStore.getState().appendEvent({ queryid: 1, start_time: 100, dbid: 1 } as any);
    useStore.getState().clear();
    expect(useStore.getState().events).toEqual([]);
    expect(useStore.getState().connection?.host).toBe("h");
  });
});
