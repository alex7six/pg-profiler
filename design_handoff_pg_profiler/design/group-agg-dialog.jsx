/* Group & Aggregate dialog — pick fields to group by and to aggregate */
const { useState: useStateGA } = React;

const GA_FIELDS = [
  { name: "timestamp",     label: "timestamp",     type: "date"   },
  { name: "database_name", label: "database_name", type: "string" },
  { name: "rows",          label: "rows",          type: "number" },
  { name: "duration",      label: "duration (ms)", type: "number" },
  { name: "statement",     label: "statement",     type: "string" },
];

const AGG_FNS_BY_TYPE = {
  number: ["COUNT", "SUM", "AVG", "MIN", "MAX"],
  string: ["COUNT", "COUNT DISTINCT"],
  date:   ["COUNT", "MIN", "MAX"],
};

const GA_ICON = {
  close:    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 6l12 12M18 6l-12 12"/></svg>,
  chevron:  <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"/></svg>,
  arrowR:   <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>,
  arrowL:   <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>,
  groupIco: <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 5h8M3 9h8M3 13h8"/><path d="M3 18h10"/></svg>,
  sigma:    <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M18 5H6l7 7-7 7h12"/></svg>,
  drag:     <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><circle cx="9" cy="6" r="1.5"/><circle cx="15" cy="6" r="1.5"/><circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/><circle cx="9" cy="18" r="1.5"/><circle cx="15" cy="18" r="1.5"/></svg>,
};

function fieldTypeBadge(type, p) {
  const m = {
    number: { l: "123", bg: "#e0eaff", fg: "#1c4dbf" },
    string: { l: "abc", bg: "#e6f5ec", fg: "#1f7a48" },
    date:   { l: "@",   bg: "#fcefdf", fg: "#9a5a18" },
  };
  const t = m[type] || m.string;
  return (
    <span style={{
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width: 28,
      height: 16,
      fontSize: 9.5,
      fontWeight: 700,
      letterSpacing: 0.2,
      background: t.bg,
      color: t.fg,
      borderRadius: 3,
      fontFamily: p.monospace
    }}>{t.l}</span>
  );
}

function FieldItem({ field, selected, onClick, p, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        width: "100%",
        padding: "6px 10px",
        background: selected ? p.accentSoft : "transparent",
        border: `1px solid ${selected ? "rgba(210,58,44,0.25)" : "transparent"}`,
        borderRadius: 4,
        cursor: "pointer",
        textAlign: "left",
        color: selected ? p.accent : p.text,
        fontFamily: p.font,
        fontSize: 12.5,
        marginBottom: 2,
        fontWeight: selected ? 600 : 500
      }}>
      {fieldTypeBadge(field.type, p)}
      <span style={{ flex: 1, fontFamily: p.monospace }}>{field.label}</span>
      {children}
    </button>
  );
}

function ArrowBtn({ children, onClick, disabled, p, title }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 4,
        width: 36,
        height: 30,
        background: disabled ? "transparent" : p.btnBg,
        border: `1px solid ${disabled ? p.panelBorder : p.btnBorder}`,
        borderRadius: 5,
        color: disabled ? p.textDim : p.text,
        cursor: disabled ? "default" : "pointer",
        opacity: disabled ? 0.5 : 1
      }}>
      {children}
    </button>
  );
}

function GroupAggDialog({ open, onClose, p }) {
  // group: [field names in order]
  // agg:   [{ field, fn }]
  const [group, setGroup] = useStateGA(["database_name"]);
  const [agg, setAgg] = useStateGA([
    { field: "duration", fn: "AVG" },
    { field: "duration", fn: "MAX" },
    { field: "statement", fn: "COUNT" }
  ]);
  // active panel selection: which list has the cursor + selected field name
  const [selPanel, setSelPanel] = useStateGA("avail"); // "avail" | "group" | "agg"
  const [selField, setSelField] = useStateGA("timestamp");
  const [selAggIdx, setSelAggIdx] = useStateGA(null);

  if (!open) return null;

  const usedNames = new Set([...group, ...agg.map((a) => a.field)]);
  // A field can appear in EITHER group OR agg (not both, per requirements),
  // so once it's used it disappears from Available.
  const available = GA_FIELDS.filter((f) => !usedNames.has(f.name));

  const pick = (panel, field, aggIdx = null) => {
    setSelPanel(panel);
    setSelField(field);
    setSelAggIdx(aggIdx);
  };

  const moveToGroup = () => {
    if (selPanel !== "avail" || !selField) return;
    setGroup((g) => [...g, selField]);
    const remaining = available.filter((f) => f.name !== selField);
    setSelField(remaining[0] ? remaining[0].name : null);
  };

  const moveToAgg = () => {
    if (selPanel !== "avail" || !selField) return;
    const f = GA_FIELDS.find((x) => x.name === selField);
    const fn = (AGG_FNS_BY_TYPE[f.type] || ["COUNT"])[0];
    setAgg((a) => [...a, { field: selField, fn }]);
    const remaining = available.filter((x) => x.name !== selField);
    setSelField(remaining[0] ? remaining[0].name : null);
  };

  const removeBack = () => {
    if (selPanel === "group" && selField) {
      setGroup((g) => g.filter((x) => x !== selField));
      setSelPanel("avail");
    } else if (selPanel === "agg" && selAggIdx != null) {
      setAgg((a) => a.filter((_, i) => i !== selAggIdx));
      setSelAggIdx(null);
      setSelPanel("avail");
    }
  };

  const setAggFn = (idx, fn) => {
    setAgg((a) => a.map((x, i) => i === idx ? { ...x, fn } : x));
  };

  const canToGroup = selPanel === "avail" && selField;
  const canToAgg   = selPanel === "avail" && selField;
  const canRemove  = (selPanel === "group" && selField) || (selPanel === "agg" && selAggIdx != null);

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
          width: 860,
          maxWidth: "94vw",
          height: 560,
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
          <span style={{ display: "inline-flex", marginRight: 9, color: p.accent }}>{GA_ICON.groupIco}</span>
          <div style={{ display: "flex", flexDirection: "column", lineHeight: 1.2 }}>
            <span style={{ fontSize: 13.5, fontWeight: 700, color: p.text }}>Group & Aggregate</span>
            <span style={{ fontSize: 11, color: p.textMuted }}>Move fields into <b>Group by</b> to collapse rows, or into <b>Aggregate</b> to compute a function. A field can be in only one of the two.</span>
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
            }}>{GA_ICON.close}</button>
        </div>

        {/* Body: 3 columns */}
        <div style={{
          flex: 1,
          minHeight: 0,
          display: "grid",
          gridTemplateColumns: "1fr 52px 1.3fr",
          gap: 0
        }}>
          {/* === Available === */}
          <div style={{
            display: "flex",
            flexDirection: "column",
            background: p.stripeBg,
            borderRight: `1px solid ${p.panelBorder}`,
            minHeight: 0
          }}>
            <div style={{
              padding: "10px 14px 6px",
              fontSize: 10.5,
              letterSpacing: 0.6,
              textTransform: "uppercase",
              color: p.textMuted,
              fontWeight: 600,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between"
            }}>
              <span>Available fields</span>
              <span style={{ fontFamily: p.monospace, color: p.textDim, textTransform: "none", letterSpacing: 0 }}>{available.length}</span>
            </div>
            <div style={{ flex: 1, overflow: "auto", padding: "0 8px 10px" }}>
              {available.map((f) => (
                <FieldItem
                  key={f.name}
                  field={f}
                  selected={selPanel === "avail" && selField === f.name}
                  onClick={() => pick("avail", f.name)}
                  p={p}
                />
              ))}
              {available.length === 0 && (
                <div style={{ padding: "20px 4px", fontSize: 11.5, color: p.textDim, textAlign: "center", fontStyle: "italic" }}>
                  All fields are in use. Move some back to free them up.
                </div>
              )}
            </div>
          </div>

          {/* === Arrow controls === */}
          <div style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            padding: "0 8px",
            background: p.panelBg,
            borderRight: `1px solid ${p.panelBorder}`
          }}>
            <ArrowBtn p={p} disabled={!canToGroup} onClick={moveToGroup} title="Move to Group by">
              {GA_ICON.arrowR}
              <span style={{ fontSize: 9.5, fontWeight: 700, color: canToGroup ? p.accent : "inherit" }}>G</span>
            </ArrowBtn>
            <ArrowBtn p={p} disabled={!canToAgg} onClick={moveToAgg} title="Move to Aggregate">
              {GA_ICON.arrowR}
              <span style={{ fontSize: 9.5, fontWeight: 700, color: canToAgg ? p.accent : "inherit" }}>Σ</span>
            </ArrowBtn>
            <div style={{ width: 28, height: 1, background: p.panelBorder, margin: "4px 0" }}></div>
            <ArrowBtn p={p} disabled={!canRemove} onClick={removeBack} title="Move back to Available">
              {GA_ICON.arrowL}
            </ArrowBtn>
          </div>

          {/* === Group + Aggregate stacked === */}
          <div style={{ display: "flex", flexDirection: "column", minHeight: 0 }}>
            {/* Group */}
            <div style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              minHeight: 0,
              borderBottom: `1px solid ${p.panelBorder}`
            }}>
              <div style={{
                padding: "10px 14px 6px",
                fontSize: 10.5,
                letterSpacing: 0.6,
                textTransform: "uppercase",
                color: p.textMuted,
                fontWeight: 600,
                display: "flex",
                alignItems: "center",
                gap: 6
              }}>
                <span style={{ display: "inline-flex", color: p.accent }}>{GA_ICON.groupIco}</span>
                <span>Group by</span>
                <span style={{ marginLeft: "auto", fontFamily: p.monospace, color: p.textDim, textTransform: "none", letterSpacing: 0 }}>{group.length}</span>
              </div>
              <div style={{ flex: 1, overflow: "auto", padding: "0 8px 10px" }}>
                {group.length === 0 ? (
                  <div style={{ padding: "16px 4px", fontSize: 11.5, color: p.textDim, textAlign: "center", fontStyle: "italic" }}>
                    No grouping. Each event stays its own row.
                  </div>
                ) : (
                  group.map((name, i) => {
                    const f = GA_FIELDS.find((x) => x.name === name);
                    const sel = selPanel === "group" && selField === name;
                    return (
                      <div
                        key={name}
                        onClick={() => pick("group", name)}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          padding: "6px 10px",
                          background: sel ? p.accentSoft : "transparent",
                          border: `1px solid ${sel ? "rgba(210,58,44,0.25)" : "transparent"}`,
                          borderRadius: 4,
                          cursor: "pointer",
                          marginBottom: 2,
                          fontSize: 12.5,
                          color: sel ? p.accent : p.text,
                          fontWeight: sel ? 600 : 500
                        }}>
                        <span style={{ color: p.textDim, fontFamily: p.monospace, fontSize: 10.5, width: 14 }}>{i + 1}.</span>
                        {fieldTypeBadge(f.type, p)}
                        <span style={{ flex: 1, fontFamily: p.monospace }}>{f.label}</span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Aggregate */}
            <div style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              minHeight: 0
            }}>
              <div style={{
                padding: "10px 14px 6px",
                fontSize: 10.5,
                letterSpacing: 0.6,
                textTransform: "uppercase",
                color: p.textMuted,
                fontWeight: 600,
                display: "flex",
                alignItems: "center",
                gap: 6
              }}>
                <span style={{ display: "inline-flex", color: p.accent }}>{GA_ICON.sigma}</span>
                <span>Aggregate</span>
                <span style={{ marginLeft: "auto", fontFamily: p.monospace, color: p.textDim, textTransform: "none", letterSpacing: 0 }}>{agg.length}</span>
              </div>
              <div style={{ flex: 1, overflow: "auto", padding: "0 8px 10px" }}>
                {agg.length === 0 ? (
                  <div style={{ padding: "16px 4px", fontSize: 11.5, color: p.textDim, textAlign: "center", fontStyle: "italic" }}>
                    No aggregations. Add a field to compute count, sum, avg, etc.
                  </div>
                ) : (
                  agg.map((a, i) => {
                    const f = GA_FIELDS.find((x) => x.name === a.field);
                    const sel = selPanel === "agg" && selAggIdx === i;
                    const fns = AGG_FNS_BY_TYPE[f.type] || ["COUNT"];
                    return (
                      <div
                        key={i}
                        onClick={() => pick("agg", a.field, i)}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          padding: "6px 10px",
                          background: sel ? p.accentSoft : "transparent",
                          border: `1px solid ${sel ? "rgba(210,58,44,0.25)" : "transparent"}`,
                          borderRadius: 4,
                          cursor: "pointer",
                          marginBottom: 2,
                          fontSize: 12.5,
                          color: sel ? p.accent : p.text,
                          fontWeight: sel ? 600 : 500
                        }}>
                        {fieldTypeBadge(f.type, p)}
                        <span style={{ flex: 1, fontFamily: p.monospace }}>{f.label}</span>
                        <select
                          value={a.fn}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => setAggFn(i, e.target.value)}
                          style={{
                            height: 24,
                            padding: "0 6px",
                            background: p.inputBg,
                            border: `1px solid ${p.inputBorder}`,
                            borderRadius: 4,
                            fontFamily: p.monospace,
                            fontSize: 11.5,
                            fontWeight: 600,
                            color: p.accent,
                            cursor: "pointer"
                          }}>
                          {fns.map((fn) => <option key={fn} value={fn}>{fn}</option>)}
                        </select>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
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
            <b style={{ color: p.text }}>{group.length}</b> group {group.length === 1 ? "field" : "fields"}
            <span style={{ margin: "0 6px", color: p.textDim }}>·</span>
            <b style={{ color: p.text }}>{agg.length}</b> aggregation{agg.length === 1 ? "" : "s"}
          </span>
          <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
            <button
              type="button"
              onClick={() => { setGroup([]); setAgg([]); }}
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
              }}>Reset</button>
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

window.GroupAggDialog = GroupAggDialog;
