import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "../state/store";
import type { StoredEvent } from "../state/store";
import { applyFilters } from "../state/filters";
import { eventKey } from "../types/trace";
import { durationColor } from "../tokens/tantor";
import s from "./EventTable.module.css";

const RENDER_LIMIT = 2000;
type SortKey = "timestamp" | "database_name" | "rows" | "duration" | "statement";

function formatTimestamp(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} `
       + `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}.`
       + `${pad(d.getUTCMilliseconds(), 3)}`;
}

export function EventTable(): JSX.Element {
  const events = useStore((x) => x.events);
  const filters = useStore((x) => x.filters);
  const selected = useStore((x) => x.selectedEventKey);
  const select = useStore((x) => x.selectEvent);
  const autoScroll = useStore((x) => x.autoScroll);
  const setAutoScroll = useStore((x) => x.setAutoScroll);

  const [sortKey, setSortKey] = useState<SortKey>("timestamp");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const scrollRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => applyFilters(events, filters), [events, filters]);

  const sorted = useMemo(() => {
    const arr = [...filtered];
    const cmp = (a: StoredEvent, b: StoredEvent) => {
      let av: number | string;
      let bv: number | string;
      switch (sortKey) {
        case "timestamp":     av = a.start_time;    bv = b.start_time;    break;
        case "database_name": av = a.database_name; bv = b.database_name; break;
        case "rows":          av = a.rows;          bv = b.rows;          break;
        case "duration":      av = a.total_time;    bv = b.total_time;    break;
        case "statement":     av = a.query;         bv = b.query;         break;
        default:              av = 0;               bv = 0;
      }
      const r = av < bv ? -1 : av > bv ? 1 : 0;
      return sortDir === "asc" ? r : -r;
    };
    return arr.sort(cmp);
  }, [filtered, sortKey, sortDir]);

  const visible = sorted.slice(-RENDER_LIMIT);
  const omitted = sorted.length - visible.length;

  useEffect(() => {
    if (autoScroll && sortKey === "timestamp" && sortDir === "asc" && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [events.length, autoScroll, sortKey, sortDir]);

  function clickHeader(k: SortKey) {
    if (k === sortKey) setSortDir(sortDir === "asc" ? "desc" : "asc");
    else { setSortKey(k); setSortDir("asc"); }
  }

  // Smart auto-scroll: pause when the user scrolls up, resume when they
  // return to the bottom. Programmatic scroll-to-bottom keeps it enabled.
  function onScroll() {
    const el = scrollRef.current;
    if (!el) return;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
    if (atBottom !== autoScroll) setAutoScroll(atBottom);
  }

  return (
    <div className={s.wrapper}>
      {omitted > 0 && (
        <div className={s.notice}>Showing latest {RENDER_LIMIT} of {sorted.length} events</div>
      )}
      <div className={s.scroll} ref={scrollRef} onScroll={onScroll}>
        <table className={s.table}>
          <thead>
            <tr>
              <th onClick={() => clickHeader("timestamp")}>timestamp</th>
              <th onClick={() => clickHeader("database_name")}>database_name</th>
              <th onClick={() => clickHeader("rows")}>rows</th>
              <th onClick={() => clickHeader("duration")}>duration (ms)</th>
              <th onClick={() => clickHeader("statement")}>statement</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((e) => {
              const key = eventKey(e);
              return (
                <tr key={key} className={key === selected ? s.selected : ""} onClick={() => select(key)}>
                  <td className={s.mono}>{formatTimestamp(e.start_time)}</td>
                  <td>{e.database_name}</td>
                  <td className={s.mono}>{e.rows}</td>
                  <td className={s.mono} style={{ color: durationColor(e.total_time) }}>{e.total_time.toFixed(1)}</td>
                  <td className={s.truncate} title={e.query}>{e.query}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
