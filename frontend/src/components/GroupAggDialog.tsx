import { useEffect, useState } from "react";
import { useStore } from "../state/store";
import {
  GA_FIELDS,
  AGG_FNS_BY_TYPE,
  gaFieldType,
  type GAFieldName,
  type GAFieldType,
  type AggFn,
  type Aggregation,
} from "../state/groupAgg";
import s from "./GroupAggDialog.module.css";

const BADGE: Record<GAFieldType, string> = { number: "123", string: "abc", date: "@" };

export function GroupAggDialog(): JSX.Element | null {
  const open = useStore((x) => x.groupAggDialogOpen);
  const close = useStore((x) => x.closeGroupAggDialog);
  const committedGroup = useStore((x) => x.groupBy);
  const committedAgg = useStore((x) => x.aggregations);
  const setGroupAgg = useStore((x) => x.setGroupAgg);

  const [group, setGroup] = useState<GAFieldName[]>(committedGroup);
  const [agg, setAgg] = useState<Aggregation[]>(committedAgg);
  const [selPanel, setSelPanel] = useState<"avail" | "group" | "agg">("avail");
  const [selField, setSelField] = useState<GAFieldName | null>(null);
  const [selAggIdx, setSelAggIdx] = useState<number | null>(null);

  // Seed the draft from committed state every time the dialog opens.
  useEffect(() => {
    if (open) {
      setGroup(committedGroup);
      setAgg(committedAgg);
      setSelPanel("avail");
      setSelField(null);
      setSelAggIdx(null);
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) return null;

  const used = new Set<GAFieldName>([...group, ...agg.map((a) => a.field)]);
  const available = GA_FIELDS.filter((f) => !used.has(f.name));

  const moveToGroup = () => {
    if (selPanel !== "avail" || !selField) return;
    setGroup((g) => [...g, selField]);
    setSelField(null);
  };
  const moveToAgg = () => {
    if (selPanel !== "avail" || !selField) return;
    const fn = AGG_FNS_BY_TYPE[gaFieldType(selField)][0];
    setAgg((a) => [...a, { field: selField, fn }]);
    setSelField(null);
  };
  const removeBack = () => {
    if (selPanel === "group" && selField) {
      setGroup((g) => g.filter((x) => x !== selField));
    } else if (selPanel === "agg" && selAggIdx != null) {
      setAgg((a) => a.filter((_, i) => i !== selAggIdx));
    }
    setSelPanel("avail");
    setSelField(null);
    setSelAggIdx(null);
  };
  const setAggFn = (idx: number, fn: AggFn) =>
    setAgg((a) => a.map((x, i) => (i === idx ? { ...x, fn } : x)));

  const apply = () => { setGroupAgg(group, agg); close(); };
  const reset = () => { setGroup([]); setAgg([]); setSelPanel("avail"); setSelField(null); setSelAggIdx(null); };

  const canToList = selPanel === "avail" && !!selField;
  const canRemove = (selPanel === "group" && !!selField) || (selPanel === "agg" && selAggIdx != null);

  const badge = (type: GAFieldType) => <span className={`${s.badge} ${s[`badge_${type}`]}`}>{BADGE[type]}</span>;

  return (
    <div className={s.backdrop} onClick={close}>
      <div className={s.modal} role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className={s.header}>
          <div className={s.titleBlock}>
            <span className={s.title}>Group &amp; Aggregate</span>
            <span className={s.subtitle}>Move a field into Group by to collapse rows, or into Aggregate to compute a function. A field can be in only one of the two.</span>
          </div>
          <button type="button" className={s.close} aria-label="Close" onClick={close}>×</button>
        </div>

        <div className={s.body}>
          {/* Available */}
          <div className={s.col}>
            <div className={s.colHead}><span>Available fields</span><span className={s.muted}>{available.length}</span></div>
            <div className={s.list}>
              {available.map((f) => (
                <button key={f.name} type="button"
                        className={`${s.item} ${selPanel === "avail" && selField === f.name ? s.itemSel : ""}`}
                        onClick={() => { setSelPanel("avail"); setSelField(f.name); setSelAggIdx(null); }}>
                  {badge(f.type)}<span className={s.itemLabel}>{f.label}</span>
                </button>
              ))}
              {available.length === 0 && <div className={s.empty}>All fields are in use.</div>}
            </div>
          </div>

          {/* Arrows */}
          <div className={s.arrows}>
            <button type="button" className={s.arrowBtn} disabled={!canToList} onClick={moveToGroup} title="Move to Group by">→G</button>
            <button type="button" className={s.arrowBtn} disabled={!canToList} onClick={moveToAgg} title="Move to Aggregate">→Σ</button>
            <div className={s.arrowSep} />
            <button type="button" className={s.arrowBtn} disabled={!canRemove} onClick={removeBack} title="Move back">←</button>
          </div>

          {/* Group + Aggregate */}
          <div className={s.rightCol}>
            <div className={s.section}>
              <div className={s.colHead}><span>Group by</span><span className={s.muted}>{group.length}</span></div>
              <div className={s.list}>
                {group.length === 0 && <div className={s.empty}>No grouping. Each event stays its own row.</div>}
                {group.map((name, i) => {
                  const f = GA_FIELDS.find((x) => x.name === name)!;
                  const sel = selPanel === "group" && selField === name;
                  return (
                    <div key={name} className={`${s.item} ${sel ? s.itemSel : ""}`}
                         onClick={() => { setSelPanel("group"); setSelField(name); setSelAggIdx(null); }}>
                      <span className={s.muted}>{i + 1}.</span>{badge(f.type)}<span className={s.itemLabel}>{f.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className={s.section}>
              <div className={s.colHead}><span>Aggregate</span><span className={s.muted}>{agg.length}</span></div>
              <div className={s.list}>
                {agg.length === 0 && <div className={s.empty}>No aggregations.</div>}
                {agg.map((a, i) => {
                  const f = GA_FIELDS.find((x) => x.name === a.field)!;
                  const sel = selPanel === "agg" && selAggIdx === i;
                  return (
                    <div key={i} className={`${s.item} ${sel ? s.itemSel : ""}`}
                         onClick={() => { setSelPanel("agg"); setSelField(a.field); setSelAggIdx(i); }}>
                      {badge(f.type)}<span className={s.itemLabel}>{f.label}</span>
                      <select className={s.fnSelect} value={a.fn} onClick={(e) => e.stopPropagation()}
                              onChange={(e) => setAggFn(i, e.target.value as AggFn)}>
                        {AGG_FNS_BY_TYPE[f.type].map((fn) => <option key={fn} value={fn}>{fn}</option>)}
                      </select>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div className={s.footer}>
          <span className={s.count}><b>{group.length}</b> group · <b>{agg.length}</b> agg</span>
          <div className={s.actions}>
            <button type="button" className={s.btnGhost} onClick={reset}>Reset</button>
            <button type="button" className={s.btnGhost} onClick={close}>Cancel</button>
            <button type="button" className={s.btnPrimary} onClick={apply}>Apply</button>
          </div>
        </div>
      </div>
    </div>
  );
}
