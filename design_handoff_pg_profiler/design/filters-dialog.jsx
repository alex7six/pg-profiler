/* Filters dialog — per-field filter editor for the trace event table */
const { useState: useStateFD } = React;

const FILTER_FIELDS = [
  { name: "timestamp",     label: "timestamp",     type: "date"   },
  { name: "database_name", label: "database_name", type: "string" },
  { name: "rows",          label: "rows",          type: "number" },
  { name: "duration",      label: "duration (ms)", type: "number" },
  { name: "statement",     label: "statement",     type: "string" },
];

const OPS_BY_TYPE = {
  string: [
    { value: "eq",   label: "equals",   sym: "=" },
    { value: "like", label: "like",     sym: "≈" },
  ],
  number: [
    { value: "eq",  label: "equals",        sym: "=" },
    { value: "gt",  label: "greater than",  sym: ">" },
    { value: "lt",  label: "less than",     sym: "<" },
    { value: "gte", label: "greater or eq", sym: "≥" },
    { value: "lte", label: "less or eq",    sym: "≤" },
    { value: "btw", label: "between",       sym: "↔" },
  ],
  date: [
    { value: "eq",  label: "equals",  sym: "=" },
    { value: "btw", label: "between", sym: "↔" },
  ],
};

const FD_ICON = {
  close:   <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 6l12 12M18 6l-12 12"/></svg>,
  chevron: <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"/></svg>,
  filter:  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 5h18l-7 9v6l-4-2v-4z"/></svg>,
  trash:   <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12"/></svg>,
  plus:    <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14M5 12h14"/></svg>,
};

const DEFAULT_FILTERS = [
  { id: 1, field: "duration",      op: "gte", value: "50" },
  { id: 2, field: "database_name", op: "eq",  value: "erp_v" },
  { id: 3, field: "statement",     op: "like", value: "%SELECT u.id%" },
];

function FDPill({ children, p, mono, w, onClick, kind, title }) {
  let bg = p.inputBg, fg = p.text, br = p.inputBorder;
  if (kind === "field")    { bg = "rgba(210,58,44,0.06)"; fg = p.text; br = "rgba(210,58,44,0.20)"; }
  if (kind === "op")       { bg = p.stripeBg; fg = p.textMuted; br = p.inputBorder; }
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 6,
        height: 28,
        padding: "0 9px",
        background: bg,
        border: `1px solid ${br}`,
        borderRadius: 5,
        color: fg,
        fontFamily: mono ? p.monospace : p.font,
        fontSize: 12.5,
        fontWeight: 500,
        cursor: "pointer",
        width: w
      }}>
      {children}
    </button>
  );
}

function FDInput({ value, onChange, placeholder, p, mono = true, type = "text" }) {
  return (
    <input
      value={value}
      type={type}
      onChange={(e) => onChange && onChange(e.target.value)}
      placeholder={placeholder}
      style={{
        flex: 1,
        minWidth: 0,
        background: p.inputBg,
        border: `1px solid ${p.inputBorder}`,
        borderRadius: 5,
        outline: "none",
        padding: "0 9px",
        height: 28,
        fontFamily: mono ? p.monospace : p.font,
        fontSize: 12.5,
        color: p.text
      }} />
  );
}

function FilterRow({ filter, onChange, onRemove, p }) {
  const field = FILTER_FIELDS.find((f) => f.name === filter.field) || FILTER_FIELDS[0];
  const ops = OPS_BY_TYPE[field.type];
  const op = ops.find((o) => o.value === filter.op) || ops[0];
  const isBetween = op.value === "btw";

  return (
    <div style={{
      display: "grid",
      gridTemplateColumns: "150px 132px 1fr 28px",
      gap: 8,
      alignItems: "center",
      padding: "6px 0"
    }}>
      <FDPill p={p} mono kind="field">
        <span>{field.label}</span>
        <span style={{ color: p.textDim, display: "inline-flex" }}>{FD_ICON.chevron}</span>
      </FDPill>
      <FDPill p={p} kind="op">
        <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ color: p.accent, fontFamily: p.monospace, fontWeight: 700 }}>{op.sym}</span>
          <span>{op.label}</span>
        </span>
        <span style={{ color: p.textDim, display: "inline-flex" }}>{FD_ICON.chevron}</span>
      </FDPill>

      {isBetween ? (
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <FDInput value={filter.value} onChange={(v) => onChange({ ...filter, value: v })} p={p}
                   placeholder={field.type === "date" ? "2026-05-18 00:00:00" : "min"}
                   type={field.type === "number" ? "number" : "text"} />
          <span style={{ color: p.textDim, fontFamily: p.monospace, fontSize: 11 }}>and</span>
          <FDInput value={filter.value2 || ""} onChange={(v) => onChange({ ...filter, value2: v })} p={p}
                   placeholder={field.type === "date" ? "2026-05-18 23:59:59" : "max"}
                   type={field.type === "number" ? "number" : "text"} />
        </div>
      ) : (
        <FDInput value={filter.value} onChange={(v) => onChange({ ...filter, value: v })} p={p}
                 placeholder={
                   op.value === "like" ? "%pattern%" :
                   field.type === "date"   ? "YYYY-MM-DD HH:MM:SS" :
                   field.type === "number" ? "value" : "value"
                 }
                 type={field.type === "number" ? "number" : "text"} />
      )}

      <button
        type="button"
        onClick={onRemove}
        title="Remove filter"
        style={{
          width: 28, height: 28,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          background: "transparent",
          border: `1px solid transparent`,
          borderRadius: 4,
          color: p.textDim,
          cursor: "pointer"
        }}>{FD_ICON.trash}</button>
    </div>
  );
}

function FiltersDialog({ open, onClose, p }) {
  const [filters, setFilters] = useStateFD(DEFAULT_FILTERS);

  if (!open) return null;

  const update = (idx, f) => setFilters((arr) => arr.map((x, i) => i === idx ? f : x));
  const remove = (idx) => setFilters((arr) => arr.filter((_, i) => i !== idx));
  const add = () => setFilters((arr) => [...arr, {
    id: Date.now(),
    field: "duration",
    op: "gte",
    value: ""
  }]);

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(20, 18, 14, 0.45)",
        backdropFilter: "blur(2px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 200,
        fontFamily: p.font
      }}>
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 720,
          maxWidth: "92vw",
          maxHeight: "88vh",
          background: p.panelBg,
          border: `1px solid ${p.panelBorder}`,
          borderRadius: 8,
          boxShadow: "0 24px 64px rgba(0, 0, 0, 0.18), 0 2px 6px rgba(0,0,0,0.06)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden"
        }}>
        {/* Title */}
        <div style={{
          display: "flex",
          alignItems: "center",
          padding: "14px 16px 12px",
          borderBottom: `1px solid ${p.panelBorder}`,
          background: p.stripeBg
        }}>
          <span style={{ display: "inline-flex", marginRight: 9, color: p.accent }}>{FD_ICON.filter}</span>
          <div style={{ display: "flex", flexDirection: "column", lineHeight: 1.2 }}>
            <span style={{ fontSize: 13.5, fontWeight: 700, color: p.text }}>Filters</span>
            <span style={{ fontSize: 11, color: p.textMuted }}>Restrict which captured statements appear in the table. All filters combine with AND.</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            style={{
              marginLeft: "auto",
              width: 28, height: 28,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              background: "transparent",
              border: "none",
              color: p.textMuted,
              cursor: "pointer",
              borderRadius: 4
            }}>{FD_ICON.close}</button>
        </div>

        {/* Body */}
        <div style={{ flex: 1, overflow: "auto", padding: "10px 18px 14px" }}>
          {/* Column header */}
          <div style={{
            display: "grid",
            gridTemplateColumns: "150px 132px 1fr 28px",
            gap: 8,
            padding: "4px 0",
            fontSize: 10,
            letterSpacing: 0.5,
            textTransform: "uppercase",
            color: p.textMuted,
            fontWeight: 600
          }}>
            <span>Field</span>
            <span>Operator</span>
            <span>Value</span>
            <span></span>
          </div>

          {filters.map((f, i) => (
            <FilterRow
              key={f.id}
              filter={f}
              onChange={(nf) => update(i, nf)}
              onRemove={() => remove(i)}
              p={p}
            />
          ))}

          {filters.length === 0 && (
            <div style={{
              padding: "20px 0",
              textAlign: "center",
              fontSize: 12,
              color: p.textDim,
              fontStyle: "italic"
            }}>
              No filters yet. Press "+ Add filter" to start narrowing the table.
            </div>
          )}

          <button
            type="button"
            onClick={add}
            style={{
              marginTop: 10,
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              height: 30,
              padding: "0 12px",
              background: "transparent",
              border: `1px dashed ${p.panelBorder}`,
              borderRadius: 4,
              color: p.accent,
              fontSize: 12,
              fontWeight: 500,
              cursor: "pointer",
              fontFamily: p.font
            }}>
            {FD_ICON.plus}
            <span>Add filter</span>
          </button>
        </div>

        {/* Footer */}
        <div style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "12px 16px",
          borderTop: `1px solid ${p.panelBorder}`,
          background: p.stripeBg
        }}>
          <span style={{ fontSize: 11.5, color: p.textMuted, fontFamily: p.monospace }}>
            <b style={{ color: p.text }}>{filters.length}</b> active {filters.length === 1 ? "filter" : "filters"}
          </span>
          <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
            <button
              type="button"
              onClick={() => setFilters([])}
              disabled={filters.length === 0}
              style={{
                height: 30,
                padding: "0 14px",
                background: "transparent",
                border: `1px solid ${p.btnBorder}`,
                borderRadius: 5,
                color: filters.length === 0 ? p.textDim : p.text,
                fontSize: 12.5,
                fontWeight: 500,
                cursor: filters.length === 0 ? "default" : "pointer",
                fontFamily: p.font,
                opacity: filters.length === 0 ? 0.55 : 1
              }}>Clear all</button>
            <button
              type="button"
              onClick={onClose}
              style={{
                height: 30,
                padding: "0 14px",
                background: "transparent",
                border: `1px solid ${p.btnBorder}`,
                borderRadius: 5,
                color: p.text,
                fontSize: 12.5,
                fontWeight: 500,
                cursor: "pointer",
                fontFamily: p.font
              }}>Cancel</button>
            <button
              type="button"
              onClick={onClose}
              style={{
                height: 30,
                padding: "0 16px",
                background: p.accent,
                border: `1px solid ${p.accent}`,
                borderRadius: 5,
                color: "#fff",
                fontSize: 12.5,
                fontWeight: 600,
                cursor: "pointer",
                fontFamily: p.font
              }}>Apply</button>
          </div>
        </div>
      </div>
    </div>
  );
}

window.FiltersDialog = FiltersDialog;
