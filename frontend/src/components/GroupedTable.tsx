import { useMemo, useState } from "react";
import { useStore } from "../state/store";
import type { StoredEvent } from "../state/store";
import { applyFilters } from "../state/filters";
import { computeGroups, gaFieldLabel } from "../state/groupAgg";
import { eventKey } from "../types/trace";
import { durationColor } from "../tokens/tantor";
import s from "./EventTable.module.css";

const PER_GROUP_LIMIT = 200;

function formatTimestamp(ms: number): string {
  const d = new Date(ms);
  const p = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} `
    + `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}.${p(d.getUTCMilliseconds(), 3)}`;
}

export function GroupedTable(): JSX.Element {
  const events = useStore((x) => x.events);
  const filters = useStore((x) => x.filters);
  const groupBy = useStore((x) => x.groupBy);
  const aggregations = useStore((x) => x.aggregations);
  const selected = useStore((x) => x.selectedEventKey);
  const select = useStore((x) => x.selectEvent);

  const rows = useMemo(
    () => computeGroups(applyFilters(events, filters), groupBy, aggregations),
    [events, filters, groupBy, aggregations],
  );

  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const toggle = (key: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });

  return (
    <div className={s.wrapper}>
      <div className={s.notice}>Grouped view — {rows.length} {rows.length === 1 ? "group" : "groups"}</div>
      <div className={s.scroll}>
        <table className={s.table}>
          <thead>
            <tr>
              <th>timestamp</th><th>database_name</th><th>rows</th><th>duration (ms)</th><th>statement</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const isCollapsed = collapsed.has(r.key);
              const label = r.group.length
                ? r.group.map((g) => `${gaFieldLabel(g.field)}: ${g.value}`).join("  ·  ")
                : "All events";
              const aggText = r.aggs.map((a) => `${a.label}: ${a.value}`).join("    ");
              const shown = isCollapsed ? [] : r.events.slice(0, PER_GROUP_LIMIT);
              const extra = r.events.length - shown.length;
              return (
                <GroupBlock
                  key={r.key}
                  collapsed={isCollapsed}
                  label={label}
                  count={r.count}
                  aggText={aggText}
                  onToggle={() => toggle(r.key)}
                  shown={shown}
                  extra={isCollapsed ? 0 : extra}
                  selected={selected}
                  onSelect={select}
                />
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function GroupBlock({
  collapsed, label, count, aggText, onToggle, shown, extra, selected, onSelect,
}: {
  collapsed: boolean;
  label: string;
  count: number;
  aggText: string;
  onToggle: () => void;
  shown: StoredEvent[];
  extra: number;
  selected: string | null;
  onSelect: (k: string) => void;
}): JSX.Element {
  return (
    <>
      <tr className={s.groupHeader} onClick={onToggle}>
        <td colSpan={5}>
          <span className={s.groupToggle}>{collapsed ? "▸" : "▾"}</span>
          <b>{label}</b> <span className={s.groupCount}>({count})</span>
          {aggText && <span className={s.groupAgg}>{aggText}</span>}
        </td>
      </tr>
      {shown.map((e) => {
        const key = eventKey(e);
        return (
          <tr key={key} className={key === selected ? s.selected : ""} onClick={() => onSelect(key)}>
            <td className={s.mono}>{formatTimestamp(e.start_time)}</td>
            <td>{e.database_name}</td>
            <td className={s.mono}>{e.rows}</td>
            <td className={s.mono} style={{ color: durationColor(e.total_time) }}>{e.total_time.toFixed(1)}</td>
            <td className={s.truncate} title={e.query}>{e.query}</td>
          </tr>
        );
      })}
      {extra > 0 && (
        <tr><td colSpan={5} className={s.notice}>…and {extra} more in this group</td></tr>
      )}
    </>
  );
}
