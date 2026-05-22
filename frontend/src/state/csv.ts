import type { StoredEvent } from "./store";

// All trace fields, in a stable column order, plus the resolved database_name.
const FIELDS: (keyof StoredEvent)[] = [
  "queryid", "dbid", "userid", "database_name", "tuplescount",
  "start_time", "end_time", "total_time", "startup_time", "sys_time", "user_time",
  "rows",
  "shared_blks_hit", "shared_blks_read", "shared_blks_written", "shared_blks_dirtied",
  "local_blks_hit", "local_blks_read", "local_blks_written", "local_blks_dirtied",
  "blk_read_time", "blk_write_time", "temp_blk_read_time", "temp_blk_write_time",
  "wal_records", "wal_fpi", "wal_bytes",
  "jit_functions", "jit_generation_time", "jit_optimization_time",
  "jit_inlining_time", "jit_emission_time",
  "query", "plan",
];

const DELIM = ";";

function cell(v: unknown): string {
  if (v === undefined || v === null) return "";
  const s = typeof v === "object" ? JSON.stringify(v) : String(v);
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function eventsToCsv(events: StoredEvent[]): string {
  const header = FIELDS.join(DELIM);
  const rows = events.map((e) => FIELDS.map((f) => cell(e[f])).join(DELIM));
  return [header, ...rows].join("\r\n");
}
