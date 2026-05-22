import { useState } from "react";
import { useStore } from "../state/store";
import {
  FILTER_FIELDS,
  OPS_BY_TYPE,
  fieldType,
  type Filter,
  type FilterFieldName,
  type FilterOp,
} from "../state/filters";
import s from "./FiltersDialog.module.css";

let draftSeq = Date.now();

export function FiltersDialog(): JSX.Element | null {
  const open = useStore((x) => x.filtersDialogOpen);
  const close = useStore((x) => x.closeFiltersDialog);
  const committed = useStore((x) => x.filters);
  const setFilters = useStore((x) => x.setFilters);

  // Draft state, seeded from the committed filters each time the dialog opens.
  const [draft, setDraft] = useState<Filter[]>(committed);
  const [seededFor, setSeededFor] = useState(false);
  if (open && !seededFor) { setDraft(committed); setSeededFor(true); }
  if (!open && seededFor) setSeededFor(false);

  if (!open) return null;

  const update = (i: number, f: Filter) => setDraft((arr) => arr.map((x, j) => (j === i ? f : x)));
  const remove = (i: number) => setDraft((arr) => arr.filter((_, j) => j !== i));
  const add = () =>
    setDraft((arr) => [...arr, { id: ++draftSeq, field: "duration", op: "gte", value: "" }]);

  const apply = () => {
    setFilters(draft.filter((f) => f.value.trim() !== ""));
    close();
  };

  return (
    <div className={s.backdrop} onClick={close}>
      <div className={s.modal} role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className={s.header}>
          <div className={s.titleBlock}>
            <span className={s.title}>Filters</span>
            <span className={s.subtitle}>
              Restrict which captured statements appear in the table. All filters combine with AND.
            </span>
          </div>
          <button type="button" className={s.close} aria-label="Close" onClick={close}>×</button>
        </div>

        <div className={s.body}>
          <div className={s.colHead}>
            <span>Field</span><span>Operator</span><span>Value</span><span />
          </div>

          {draft.map((f, i) => (
            <FilterRow key={f.id} filter={f} onChange={(nf) => update(i, nf)} onRemove={() => remove(i)} />
          ))}

          {draft.length === 0 && (
            <div className={s.empty}>No filters yet. Press “Add filter” to start narrowing the table.</div>
          )}

          <button type="button" className={s.addBtn} onClick={add}>+ Add filter</button>
        </div>

        <div className={s.footer}>
          <span className={s.count}>
            <b>{draft.length}</b> {draft.length === 1 ? "filter" : "filters"}
          </span>
          <div className={s.actions}>
            <button type="button" className={s.btnGhost} disabled={draft.length === 0} onClick={() => setDraft([])}>
              Clear all
            </button>
            <button type="button" className={s.btnGhost} onClick={close}>Cancel</button>
            <button type="button" className={s.btnPrimary} onClick={apply}>Apply</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function FilterRow({
  filter, onChange, onRemove,
}: {
  filter: Filter;
  onChange: (f: Filter) => void;
  onRemove: () => void;
}): JSX.Element {
  const type = fieldType(filter.field);
  const ops = OPS_BY_TYPE[type];
  const opValid = ops.some((o) => o.value === filter.op);

  const onFieldChange = (field: FilterFieldName) => {
    const nextOps = OPS_BY_TYPE[fieldType(field)];
    const op = nextOps.some((o) => o.value === filter.op) ? filter.op : nextOps[0].value;
    onChange({ ...filter, field, op });
  };

  return (
    <div className={s.row}>
      <select className={s.select} value={filter.field}
              onChange={(e) => onFieldChange(e.target.value as FilterFieldName)}>
        {FILTER_FIELDS.map((f) => <option key={f.name} value={f.name}>{f.label}</option>)}
      </select>
      <select className={s.select} value={opValid ? filter.op : ops[0].value}
              onChange={(e) => onChange({ ...filter, op: e.target.value as FilterOp })}>
        {ops.map((o) => <option key={o.value} value={o.value}>{o.sym}  {o.label}</option>)}
      </select>
      <input className={s.input} value={filter.value}
             type={type === "number" && filter.op !== "like" ? "number" : "text"}
             placeholder={filter.op === "like" ? "%pattern%" : "value"}
             onChange={(e) => onChange({ ...filter, value: e.target.value })} />
      <button type="button" className={s.remove} aria-label="Remove filter" onClick={onRemove}>×</button>
    </div>
  );
}
