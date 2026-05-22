import { useEffect, useState } from "react";
import type { StoredEvent } from "../../state/store";
import { useStore } from "../../state/store";
import s from "./Inspector.module.css";

export function QueryPlanTab({ e }: { e: StoredEvent }): JSX.Element {
  const pushToast = useStore((x) => x.pushToast);
  const [busy, setBusy] = useState(false);
  const [vizUrl, setVizUrl] = useState<string | null>(null);

  const hasPlan = e.plan !== undefined && e.plan !== null;

  // Reset the embedded view when a different event is selected.
  useEffect(() => setVizUrl(null), [e.queryid, e.start_time]);

  if (!hasPlan) {
    return <div className={s.empty}>No plan captured (set Plan=on at Start).</div>;
  }

  // The backend proxies the plan to explain.tensor.ru (reading the 302 the
  // browser can't, due to CORS) and returns the archive URL. We embed that URL
  // in an iframe; if tensor.ru blocks framing, the "Open in new tab" link works.
  const visualize = async () => {
    setBusy(true);
    try {
      const resp = await fetch("/api/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: e.plan, query: e.query }),
      });
      const data = await resp.json();
      if (resp.ok && data.url) setVizUrl(data.url as string);
      else pushToast("error", data.error ?? "Failed to build visualization");
    } catch (err) {
      pushToast("error", `explain request failed: ${String(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const copyPlan = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(e.plan));
      pushToast("info", "Plan JSON copied — paste it at explain.tensor.ru");
    } catch {
      pushToast("error", "Clipboard not available");
    }
  };

  return (
    <div className={s.planWrap}>
      <div className={s.planActions}>
        <button type="button" className={s.btnPrimary} disabled={busy} onClick={visualize}>
          {busy ? "Building…" : "Visualize plan"}
        </button>
        {vizUrl ? (
          <>
            <a className={s.btnGhost} href={vizUrl} target="_blank" rel="noopener noreferrer">Open in new tab ↗</a>
            <button type="button" className={s.btnGhost} onClick={() => setVizUrl(null)}>Back to JSON</button>
          </>
        ) : (
          <button type="button" className={s.btnGhost} onClick={copyPlan}>Copy plan JSON</button>
        )}
      </div>

      {vizUrl
        ? <iframe src={vizUrl} title="Query plan visualization" className={s.planFrame} />
        : <pre className={s.queryWrap}>{JSON.stringify(e.plan, null, 2)}</pre>}
    </div>
  );
}
