import { useStore } from "../state/store";
import { applyFilters } from "../state/filters";
import { eventsToCsv } from "../state/csv";
import s from "./CommandPanel.module.css";

function downloadCsv(csv: string): void {
  const blob = new Blob([`﻿${csv}`], { type: "text/csv;charset=utf-8" }); // BOM → Excel
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `pg-trace-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

type Props = {
  onStart: () => void;
  onStop: () => void;
};

export function CommandPanel({ onStart, onStop }: Props): JSX.Element {
  const state = useStore((x) => x.traceState);
  const connection = useStore((x) => x.connection);
  const autoScroll = useStore((x) => x.autoScroll);
  const setAutoScroll = useStore((x) => x.setAutoScroll);
  const clear = useStore((x) => x.clear);
  const openFilters = useStore((x) => x.openFiltersDialog);
  const clearFilters = useStore((x) => x.clearFilters);
  const filterCount = useStore((x) => x.filters.length);
  const openGroupAgg = useStore((x) => x.openGroupAggDialog);
  const groupActive = useStore((x) => x.groupBy.length > 0 || x.aggregations.length > 0);
  const bufferLimit = useStore((x) => x.bufferLimit);
  const setBufferLimit = useStore((x) => x.setBufferLimit);
  const events = useStore((x) => x.events);
  const filters = useStore((x) => x.filters);

  const canStart = state === "idle" && connection !== null;
  const canStop  = state === "running";

  const exportCsv = () => downloadCsv(eventsToCsv(applyFilters(events, filters)));

  return (
    <div className={s.panel}>
      <button type="button" className={`${s.btn} ${s.btnStart}`} disabled={!canStart} onClick={onStart}>Start</button>
      <button type="button" className={`${s.btn} ${s.btnStop}`} disabled={!canStop} onClick={onStop}>Stop</button>
      <button type="button" className={s.btn} onClick={clear}>Clear Data</button>
      <button type="button" className={s.btn} onClick={openFilters}>
        Filters{filterCount > 0 ? ` (${filterCount})` : ""}
      </button>
      <button type="button" className={s.btn} disabled={filterCount === 0} onClick={clearFilters}>Clear All Filters</button>
      <button type="button" className={`${s.btn} ${groupActive ? s.btnActive : ""}`} onClick={openGroupAgg}>Group &amp; Aggregate</button>
      <button type="button" className={s.btn} disabled={events.length === 0} onClick={exportCsv}>Export to CSV</button>
      <div className={s.right}>
        <label className={s.bufferSelect}>
          Buffer
          <select value={bufferLimit} onChange={(e) => setBufferLimit(Number(e.target.value))}>
            <option value={1000}>1k</option>
            <option value={5000}>5k</option>
            <option value={10000}>10k</option>
            <option value={50000}>50k</option>
            <option value={0}>Unlimited</option>
          </select>
        </label>
        <label className={s.autoScroll}>
          <input type="checkbox" checked={autoScroll} onChange={(e) => setAutoScroll(e.target.checked)} />
          Auto-scroll
        </label>
      </div>
    </div>
  );
}
