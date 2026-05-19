import { useEffect } from "react";
import { useStore } from "../state/store";
import s from "./Toaster.module.css";

const AUTO_DISMISS_MS = 5000;

export function Toaster(): JSX.Element {
  const toasts = useStore((x) => x.toasts);
  const dismiss = useStore((x) => x.dismissToast);

  useEffect(() => {
    const timers = toasts.map((t) => setTimeout(() => dismiss(t.id), AUTO_DISMISS_MS));
    return () => { timers.forEach(clearTimeout); };
  }, [toasts, dismiss]);

  return (
    <div className={s.toaster} aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`${s.toast} ${t.level === "error" ? s.error : ""}`}>
          <button type="button" className={s.close} onClick={() => dismiss(t.id)} aria-label="dismiss">×</button>
          {t.message}
        </div>
      ))}
    </div>
  );
}
