import { describe, it, expect } from "vitest";
import { computeGroups, type Aggregation } from "./groupAgg";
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

const events = [
  ev({ database_name: "erp_v", total_time: 100, rows: 2, query: "A" }),
  ev({ database_name: "erp_v", total_time: 300, rows: 4, query: "A" }),
  ev({ database_name: "postgres", total_time: 50, rows: 1, query: "B" }),
];

describe("computeGroups", () => {
  it("groups by one field and counts", () => {
    const agg: Aggregation[] = [{ field: "statement", fn: "COUNT" }];
    const rows = computeGroups(events, ["database_name"], agg);
    expect(rows).toHaveLength(2);
    const erp = rows.find((r) => r.group[0].value === "erp_v")!;
    expect(erp.count).toBe(2);
    expect(erp.aggs[0].value).toBe("2");
  });

  it("computes AVG / MAX / SUM on duration", () => {
    const agg: Aggregation[] = [
      { field: "duration", fn: "AVG" },
      { field: "duration", fn: "MAX" },
      { field: "rows", fn: "SUM" },
    ];
    const rows = computeGroups(events, ["database_name"], agg);
    const erp = rows.find((r) => r.group[0].value === "erp_v")!;
    expect(erp.aggs[0].value).toBe("200"); // AVG(100,300)
    expect(erp.aggs[1].value).toBe("300"); // MAX
    expect(erp.aggs[2].value).toBe("6");   // SUM rows 2+4
  });

  it("COUNT DISTINCT over a string field", () => {
    const rows = computeGroups(events, [], [{ field: "statement", fn: "COUNT DISTINCT" }]);
    expect(rows).toHaveLength(1);            // no grouping = single bucket
    expect(rows[0].aggs[0].value).toBe("2"); // distinct A, B
  });

  it("labels aggregations as FN(field)", () => {
    const rows = computeGroups(events, ["database_name"], [{ field: "duration", fn: "AVG" }]);
    expect(rows[0].aggs[0].label).toBe("AVG(duration (ms))");
  });
});
