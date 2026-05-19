import type { StoredEvent } from "../../state/store";
import s from "./Inspector.module.css";

export function QueryPlanTab({ e }: { e: StoredEvent }): JSX.Element {
  return (
    <div>
      <button type="button" className={s.btnDisabled} disabled title="Coming in next iteration">
        Visualize plan
      </button>
      {e.plan === undefined || e.plan === null
        ? <div className={s.empty}>No plan captured (set Plan=on at Start).</div>
        : <pre className={s.queryWrap}>{JSON.stringify(e.plan, null, 2)}</pre>}
    </div>
  );
}
