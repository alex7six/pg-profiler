import { useStore } from "../state/store";
import s from "./ParamsStrip.module.css";

export function ParamsStrip(): JSX.Element {
  const params = useStore((x) => x.params);
  const setParam = useStore((x) => x.setParam);
  const databases = useStore((x) => x.databases);

  return (
    <div className={s.strip}>
      <div className={s.field}>
        <label className={s.label} htmlFor="p-base">Base</label>
        <input id="p-base" className={s.input} value={params.base} list="base-options"
               placeholder="(all databases)" autoComplete="off"
               onChange={(e) => setParam("base", e.target.value)} />
        <datalist id="base-options">
          {databases.map((d) => <option key={d} value={d} />)}
        </datalist>
      </div>
      <div className={s.field}>
        <label className={s.label} htmlFor="p-pid">backend_pid</label>
        <input id="p-pid" className={s.input} type="number" value={params.backend_pid ?? ""}
               onChange={(e) => setParam("backend_pid", e.target.value === "" ? null : Number(e.target.value))} />
      </div>
      <div className={s.field}>
        <label className={s.label} htmlFor="p-dur">Duration ≥ ms</label>
        <input id="p-dur" className={s.input} type="number" min={1} value={params.duration_ms}
               onChange={(e) => setParam("duration_ms", Math.max(1, Number(e.target.value) || 1))} />
      </div>
      <div className={s.field}>
        <label className={s.label} htmlFor="p-like">query_like</label>
        <input id="p-like" className={s.input} value={params.query_like ?? ""}
               onChange={(e) => setParam("query_like", e.target.value === "" ? null : e.target.value)} />
      </div>
      <div className={`${s.field} ${s.toggleField}`}>
        <label className={s.label} htmlFor="p-plan">Plan</label>
        <input id="p-plan" type="checkbox" checked={params.plan}
               onChange={(e) => setParam("plan", e.target.checked)} />
      </div>
      <div className={s.field}>
        <label className={s.label} htmlFor="p-to">Timeout (s)</label>
        <input id="p-to" className={s.input} type="number" value={params.timeout_s}
               onChange={(e) => setParam("timeout_s", Number(e.target.value))} />
      </div>
    </div>
  );
}
