import { describe, it, expect } from "vitest";
import { eventsToCsv } from "./csv";
import type { StoredEvent } from "./store";

function ev(p: Partial<StoredEvent>): StoredEvent {
  return {
    database_name: "postgres", total_time: 10, rows: 1, query: "SELECT 1",
    queryid: 0, dbid: 0, userid: 0, tuplescount: 0, start_time: 0, end_time: 0,
    startup_time: 0, sys_time: 0, user_time: 0,
    shared_blks_hit: 0, shared_blks_read: 0, shared_blks_written: 0, shared_blks_dirtied: 0,
    local_blks_hit: 0, local_blks_read: 0, local_blks_written: 0, local_blks_dirtied: 0,
    blk_read_time: 0, blk_write_time: 0, temp_blk_read_time: 0, temp_blk_write_time: 0,
    wal_records: 0, wal_fpi: 0, wal_bytes: 0, ...p,
  } as StoredEvent;
}

describe("eventsToCsv", () => {
  it("emits a header row with all fields", () => {
    const csv = eventsToCsv([]);
    const header = csv.split("\r\n")[0];
    expect(header).toContain("queryid");
    expect(header).toContain("database_name");
    expect(header).toContain("query");
    expect(header).toContain("plan");
  });

  it("quotes fields containing the delimiter, quotes or newlines", () => {
    const csv = eventsToCsv([ev({ query: 'SELECT a; "x"\nFROM t' })]);
    const row = csv.split("\r\n")[1];
    expect(row).toContain('"SELECT a; ""x""\nFROM t"');
  });

  it("serializes the plan object as JSON", () => {
    const csv = eventsToCsv([ev({ plan: { Plan: { "Node Type": "Seq Scan" } } })]);
    expect(csv).toContain("Seq Scan");
  });

  it("renders one data row per event", () => {
    const csv = eventsToCsv([ev({}), ev({})]);
    expect(csv.split("\r\n")).toHaveLength(3); // header + 2 rows
  });
});
