import { useStore } from "../state/store";
import s from "./Header.module.css";

export function Header(): JSX.Element {
  const conn = useStore((x) => x.connection);
  const state = useStore((x) => x.traceState);
  const events = useStore((x) => x.events);
  const open = useStore((x) => x.openConnectionDialog);

  const total = events.length;
  const totalTime = events.reduce((a, e) => a + (e.total_time || 0), 0);

  return (
    <header className={s.header}>
      <div className={s.brand}>
        <span aria-hidden style={{ width: 22, height: 25, background: "var(--c-accent)" }} />
        <h1 className={s.title}>pg-profiler</h1>
      </div>
      <span className={s.server}>{conn ? `${conn.user}@${conn.host}:${conn.port}` : "(not connected)"}</span>
      <button type="button" className={s.connectBtn} onClick={open}>Connect…</button>
      <div className={s.counters}>
        <span>events: {total}</span>
        <span>total: {totalTime.toFixed(1)} ms</span>
      </div>
      <span className={`${s.statusPill} ${state === "running" ? s.statusRunning : ""}`}>{state}</span>
    </header>
  );
}
