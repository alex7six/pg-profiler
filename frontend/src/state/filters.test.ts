import { describe, it, expect } from "vitest";
import { applyFilters, type Filter } from "./filters";
import type { StoredEvent } from "./store";

function ev(partial: Partial<StoredEvent>): StoredEvent {
  return {
    database_name: "postgres", total_time: 10, rows: 1, query: "SELECT 1",
    queryid: 0, dbid: 0, userid: 0, tuplescount: 0, start_time: 0, end_time: 0,
    startup_time: 0, sys_time: 0, user_time: 0,
    shared_blks_hit: 0, shared_blks_read: 0, shared_blks_written: 0, shared_blks_dirtied: 0,
    local_blks_hit: 0, local_blks_read: 0, local_blks_written: 0, local_blks_dirtied: 0,
    blk_read_time: 0, blk_write_time: 0, temp_blk_read_time: 0, temp_blk_write_time: 0,
    wal_records: 0, wal_fpi: 0, wal_bytes: 0,
    ...partial,
  } as StoredEvent;
}

const f = (field: Filter["field"], op: Filter["op"], value: string): Filter => ({ id: 1, field, op, value });

describe("applyFilters", () => {
  const events = [
    ev({ database_name: "erp_v", total_time: 2484.9, rows: 1, query: "SELECT T1._Period FROM x" }),
    ev({ database_name: "erp_v", total_time: 14.2, rows: 48, query: "SELECT DISTINCT att.attname" }),
    ev({ database_name: "postgres", total_time: 0.3, rows: 0, query: "BEGIN" }),
  ];

  it("returns all events when no filters", () => {
    expect(applyFilters(events, [])).toHaveLength(3);
  });

  it("filters numbers with gte", () => {
    expect(applyFilters(events, [f("duration", "gte", "100")])).toHaveLength(1);
  });

  it("filters numbers with lt", () => {
    expect(applyFilters(events, [f("duration", "lt", "15")])).toHaveLength(2);
  });

  it("filters strings with eq (case-insensitive, exact)", () => {
    expect(applyFilters(events, [f("database_name", "eq", "ERP_V")])).toHaveLength(2);
  });

  it("filters strings with like (substring, % optional)", () => {
    expect(applyFilters(events, [f("statement", "like", "%DISTINCT%")])).toHaveLength(1);
  });

  it("combines multiple filters with AND", () => {
    const result = applyFilters(events, [
      f("database_name", "eq", "erp_v"),
      f("duration", "gt", "100"),
    ]);
    expect(result).toHaveLength(1);
    expect(result[0].rows).toBe(1);
  });

  it("ignores a filter with an empty value", () => {
    expect(applyFilters(events, [f("statement", "like", "")])).toHaveLength(3);
  });
});
