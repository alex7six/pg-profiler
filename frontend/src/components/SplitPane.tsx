import { useRef, useState, type ReactNode, type PointerEvent } from "react";
import s from "./SplitPane.module.css";

/** Vertical split: `top` fills remaining space, `bottom` has a draggable height. */
export function SplitPane({ top, bottom }: { top: ReactNode; bottom: ReactNode }): JSX.Element {
  const containerRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const [bottomH, setBottomH] = useState(300);

  const onPointerDown = (e: PointerEvent) => {
    dragging.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent) => {
    if (!dragging.current || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const next = rect.bottom - e.clientY;
    setBottomH(Math.max(120, Math.min(rect.height - 140, next)));
  };
  const onPointerUp = (e: PointerEvent) => {
    dragging.current = false;
    e.currentTarget.releasePointerCapture(e.pointerId);
  };

  return (
    <div ref={containerRef} className={s.container}>
      <div className={s.top}>{top}</div>
      <div
        className={s.divider}
        role="separator"
        aria-orientation="horizontal"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
      />
      <div className={s.bottom} style={{ height: bottomH }}>{bottom}</div>
    </div>
  );
}
