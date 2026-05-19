import { useStore } from "../state/store";
import s from "./CommandPanel.module.css";

type Props = {
  onStart: () => void;
  onStop: () => void;
};

const COMING = "Coming in next iteration";

export function CommandPanel({ onStart, onStop }: Props): JSX.Element {
  const state = useStore((x) => x.traceState);
  const connection = useStore((x) => x.connection);
  const autoScroll = useStore((x) => x.autoScroll);
  const setAutoScroll = useStore((x) => x.setAutoScroll);
  const clear = useStore((x) => x.clear);

  const canStart = state === "idle" && connection !== null;
  const canStop  = state === "running";

  return (
    <div className={s.panel}>
      <button type="button" className={`${s.btn} ${s.btnStart}`} disabled={!canStart} onClick={onStart}>Start</button>
      <button type="button" className={`${s.btn} ${s.btnStop}`} disabled={!canStop} onClick={onStop}>Stop</button>
      <button type="button" className={s.btn} onClick={clear}>Clear Data</button>
      <button type="button" className={s.btn} disabled title={COMING}>Filters</button>
      <button type="button" className={s.btn} disabled title={COMING}>Clear All Filters</button>
      <button type="button" className={s.btn} disabled title={COMING}>Group &amp; Aggregate</button>
      <div className={s.right}>
        <span className={s.bufferPill} title={COMING}>Buffer —</span>
        <label className={s.autoScroll}>
          <input type="checkbox" checked={autoScroll} onChange={(e) => setAutoScroll(e.target.checked)} />
          Auto-scroll
        </label>
      </div>
    </div>
  );
}
