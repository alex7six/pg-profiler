import type { StoredEvent } from "./store";

export type FilterFieldName = "database_name" | "duration" | "rows" | "statement";
export type FilterOp = "eq" | "like" | "gt" | "lt" | "gte" | "lte";
export type FieldType = "string" | "number";

export type Filter = {
  id: number;
  field: FilterFieldName;
  op: FilterOp;
  value: string;
};

export const FILTER_FIELDS: { name: FilterFieldName; label: string; type: FieldType }[] = [
  { name: "database_name", label: "database_name", type: "string" },
  { name: "duration", label: "duration (ms)", type: "number" },
  { name: "rows", label: "rows", type: "number" },
  { name: "statement", label: "statement", type: "string" },
];

export const OPS_BY_TYPE: Record<FieldType, { value: FilterOp; label: string; sym: string }[]> = {
  string: [
    { value: "eq", label: "equals", sym: "=" },
    { value: "like", label: "like", sym: "≈" },
  ],
  number: [
    { value: "eq", label: "equals", sym: "=" },
    { value: "gt", label: "greater than", sym: ">" },
    { value: "lt", label: "less than", sym: "<" },
    { value: "gte", label: "greater or eq", sym: "≥" },
    { value: "lte", label: "less or eq", sym: "≤" },
  ],
};

export function fieldType(field: FilterFieldName): FieldType {
  return FILTER_FIELDS.find((f) => f.name === field)?.type ?? "string";
}

function fieldValue(e: StoredEvent, field: FilterFieldName): string | number {
  switch (field) {
    case "database_name": return e.database_name;
    case "duration": return e.total_time;
    case "rows": return e.rows;
    case "statement": return e.query;
  }
}

function matches(e: StoredEvent, f: Filter): boolean {
  if (f.value.trim() === "") return true; // empty value = no constraint
  const v = fieldValue(e, f.field);

  if (fieldType(f.field) === "number") {
    const target = Number(f.value);
    if (Number.isNaN(target)) return true;
    const n = Number(v);
    switch (f.op) {
      case "eq": return n === target;
      case "gt": return n > target;
      case "lt": return n < target;
      case "gte": return n >= target;
      case "lte": return n <= target;
      default: return true;
    }
  }

  const s = String(v).toLowerCase();
  const target = f.value.toLowerCase();
  if (f.op === "like") {
    return s.includes(target.replace(/^%+|%+$/g, "")); // % are optional wildcards
  }
  return s === target; // eq
}

export function applyFilters(events: StoredEvent[], filters: Filter[]): StoredEvent[] {
  if (filters.length === 0) return events;
  return events.filter((e) => filters.every((f) => matches(e, f)));
}
