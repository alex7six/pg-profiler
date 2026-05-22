import type { StoredEvent } from "./store";

export type GAFieldName = "timestamp" | "database_name" | "rows" | "duration" | "statement";
export type GAFieldType = "string" | "number" | "date";
export type AggFn = "COUNT" | "COUNT DISTINCT" | "SUM" | "AVG" | "MIN" | "MAX";

export type Aggregation = { field: GAFieldName; fn: AggFn };

export const GA_FIELDS: { name: GAFieldName; label: string; type: GAFieldType }[] = [
  { name: "timestamp", label: "timestamp", type: "date" },
  { name: "database_name", label: "database_name", type: "string" },
  { name: "rows", label: "rows", type: "number" },
  { name: "duration", label: "duration (ms)", type: "number" },
  { name: "statement", label: "statement", type: "string" },
];

export const AGG_FNS_BY_TYPE: Record<GAFieldType, AggFn[]> = {
  number: ["COUNT", "SUM", "AVG", "MIN", "MAX"],
  string: ["COUNT", "COUNT DISTINCT"],
  date: ["COUNT", "MIN", "MAX"],
};

export function gaFieldType(name: GAFieldName): GAFieldType {
  return GA_FIELDS.find((f) => f.name === name)?.type ?? "string";
}

export function gaFieldLabel(name: GAFieldName): string {
  return GA_FIELDS.find((f) => f.name === name)?.label ?? name;
}

export function aggLabel(a: Aggregation): string {
  return `${a.fn}(${gaFieldLabel(a.field)})`;
}

function rawValue(e: StoredEvent, field: GAFieldName): string | number {
  switch (field) {
    case "timestamp": return e.start_time;
    case "database_name": return e.database_name;
    case "rows": return e.rows;
    case "duration": return e.total_time;
    case "statement": return e.query;
  }
}

function fmtTimestamp(ms: number): string {
  const d = new Date(ms);
  const p = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} `
    + `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}`;
}

function fmtNumber(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

function displayGroupValue(field: GAFieldName, v: string | number): string {
  if (field === "timestamp") return fmtTimestamp(Number(v));
  if (field === "duration") return fmtNumber(Number(v));
  return String(v);
}

function computeAgg(events: StoredEvent[], a: Aggregation): string {
  const vals = events.map((e) => rawValue(e, a.field));
  const nums = vals.map(Number);
  switch (a.fn) {
    case "COUNT": return String(events.length);
    case "COUNT DISTINCT": return String(new Set(vals.map(String)).size);
    case "SUM": return fmtNumber(nums.reduce((s, v) => s + v, 0));
    case "AVG": return events.length ? fmtNumber(nums.reduce((s, v) => s + v, 0) / events.length) : "0";
    case "MIN": {
      const m = Math.min(...nums);
      return a.field === "timestamp" ? fmtTimestamp(m) : fmtNumber(m);
    }
    case "MAX": {
      const m = Math.max(...nums);
      return a.field === "timestamp" ? fmtTimestamp(m) : fmtNumber(m);
    }
  }
}

export type GroupRow = {
  key: string;
  group: { field: GAFieldName; value: string }[];
  aggs: { label: string; value: string }[];
  count: number;
  events: StoredEvent[];
};

export function computeGroups(
  events: StoredEvent[], groupBy: GAFieldName[], aggregations: Aggregation[]
): GroupRow[] {
  const buckets = new Map<string, StoredEvent[]>();
  for (const e of events) {
    const key = groupBy.map((f) => String(rawValue(e, f))).join("");
    const arr = buckets.get(key);
    if (arr) arr.push(e);
    else buckets.set(key, [e]);
  }

  const rows: GroupRow[] = [];
  for (const [key, group] of buckets) {
    const first = group[0];
    rows.push({
      key,
      group: groupBy.map((f) => ({ field: f, value: displayGroupValue(f, rawValue(first, f)) })),
      aggs: aggregations.map((a) => ({ label: aggLabel(a), value: computeAgg(group, a) })),
      count: group.length,
      events: group,
    });
  }
  return rows;
}
