import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { EventTable } from "./EventTable";
import { useStore } from "../state/store";
import type { StoredEvent } from "../state/store";

function ev(id: number): StoredEvent {
  return {
    database_name: "db", total_time: 1, rows: 1, query: `Q${id}`,
    queryid: id, dbid: 0, userid: 0, tuplescount: 0, start_time: id, end_time: 0,
    startup_time: 0, sys_time: 0, user_time: 0,
    shared_blks_hit: 0, shared_blks_read: 0, shared_blks_written: 0, shared_blks_dirtied: 0,
    local_blks_hit: 0, local_blks_read: 0, local_blks_written: 0, local_blks_dirtied: 0,
    blk_read_time: 0, blk_write_time: 0, temp_blk_read_time: 0, temp_blk_write_time: 0,
    wal_records: 0, wal_fpi: 0, wal_bytes: 0,
  } as StoredEvent;
}

beforeEach(() => useStore.getState().reset());

describe("EventTable", () => {
  it("removes all rows when clear() is called", () => {
    render(<EventTable />);
    act(() => {
      useStore.getState().appendEvent(ev(1));
      useStore.getState().appendEvent(ev(2));
    });
    expect(screen.getByText("Q1")).toBeInTheDocument();
    expect(screen.getByText("Q2")).toBeInTheDocument();

    act(() => useStore.getState().clear());

    expect(screen.queryByText("Q1")).not.toBeInTheDocument();
    expect(screen.queryByText("Q2")).not.toBeInTheDocument();
  });
});
