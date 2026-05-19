import { useStore } from "../state/store";
import { eventKey } from "../types/trace";
import s from "./Footer.module.css";

const AGENT_VERSION = "pg-profiler 0.1.0";

export function Footer(): JSX.Element {
  const events = useStore((x) => x.events);
  const key = useStore((x) => x.selectedEventKey);
  const idx = key === null ? -1 : events.findIndex((e) => eventKey(e) === key);
  return (
    <footer className={s.footer}>
      <span>Selected: {idx >= 0 ? `#${idx + 1}` : "—"}</span>
      <span>Filters: —</span>
      <span>Group by: —</span>
      <span className={s.spacer} />
      <span>{AGENT_VERSION}</span>
    </footer>
  );
}
