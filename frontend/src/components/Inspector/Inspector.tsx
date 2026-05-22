import { useState } from "react";
import { useStore } from "../../state/store";
import { eventKey } from "../../types/trace";
import { DetailsTab } from "./DetailsTab";
import { QueryTab } from "./QueryTab";
import { QueryPlanTab } from "./QueryPlanTab";
import s from "./Inspector.module.css";

export function Inspector(): JSX.Element {
  const [tab, setTab] = useState<"details" | "query" | "plan">("details");
  const events = useStore((x) => x.events);
  const key = useStore((x) => x.selectedEventKey);
  const selected = events.find((e) => eventKey(e) === key) ?? null;

  return (
    <div className={s.wrapper}>
      <div className={s.tabs}>
        <button type="button" className={`${s.tab} ${tab === "details" ? s.tabActive : ""}`} onClick={() => setTab("details")}>Details</button>
        <button type="button" className={`${s.tab} ${tab === "query" ? s.tabActive : ""}`} onClick={() => setTab("query")}>Query</button>
        <button type="button" className={`${s.tab} ${tab === "plan" ? s.tabActive : ""}`} onClick={() => setTab("plan")}>Query Plan</button>
      </div>
      <div className={s.body}>
        {!selected
          ? <div className={s.empty}>Select an event to see details.</div>
          : tab === "details" ? <DetailsTab e={selected} />
          : tab === "query" ? <QueryTab e={selected} />
          : <QueryPlanTab e={selected} />}
      </div>
    </div>
  );
}
