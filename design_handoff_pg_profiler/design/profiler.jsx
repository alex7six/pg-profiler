/* PostgreSQL Profiler — Tantor Native */
const { useState, useMemo } = React;

/* ===== Icons (24px viewBox, currentColor) ===== */
const Icon = {
  play:
  <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M7 5v14l12-7z" /></svg>,

  stop:
  <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="1.5" /></svg>,

  clear:
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12" /></svg>,

  filter:
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 5h18l-7 9v6l-4-2v-4z" /></svg>,

  filterX:
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 5h18l-7 9v6l-4-2v-4z" /><path d="M15 4l5 5M20 4l-5 5" /></svg>,

  group:
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></svg>,

  sigma:
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M18 5H6l7 7-7 7h12" /></svg>,

  groupAgg:
  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 5h8M3 9h8M3 13h8" /><path d="M13 9l3 0" /><path d="M3 18h10" /><path d="M17 5h4l-3 4 3 4h-4" /></svg>,

  plug:
  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 2v5M15 2v5" /><path d="M7 7h10v4a5 5 0 0 1-10 0V7Z" /><path d="M12 16v6" /></svg>,

  close:
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 6l12 12M18 6l-12 12" /></svg>,

  eye:
  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></svg>,

  eyeOff:
  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 3l18 18" /><path d="M10.6 6.1A10.9 10.9 0 0 1 12 6c6.5 0 10 7 10 7a18.3 18.3 0 0 1-3.2 4.1M6.3 6.3A18 18 0 0 0 2 12s3.5 7 10 7a10.9 10.9 0 0 0 5.7-1.7" /><path d="M14.1 14.1A3 3 0 1 1 10 10" /></svg>,

  chevron:
  <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>,

  search:
  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>,

  pause:
  <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>

};

/* ===== Theme palette (Tantor Native) ===== */
function palette() {
  return {
    appBg: "#f6f4ef",
    headerBg: "#ffffff",
    headerBorder: "#ebe7df",
    panelBg: "#ffffff",
    panelBorder: "#ebe7df",
    cardBg: "#ffffff",
    text: "#23262b",
    textMuted: "#6a7280",
    textDim: "#a09a8e",
    accent: "#d23a2c",
    accentSoft: "#fde9e6",
    inputBg: "#ffffff",
    inputBorder: "#e2ddd3",
    btnBg: "#ffffff",
    btnBorder: "#e2ddd3",
    btnText: "#2b2f37",
    tableHeader: "#faf8f4",
    tableHeaderText: "#7a8190",
    tableHover: "#f8f5ee",
    tableSelect: "#fde9e6",
    tableSelectText: "#7a1d14",
    tableBorder: "#ebe7df",
    rowAlt: "#fcfbf8",
    stripeBg: "#faf8f4",
    success: "#1f8a5b",
    danger: "#d23a2c",
    monospace: '"JetBrains Mono", "SF Mono", ui-monospace, Menlo, monospace',
    font: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
  };
}

/* ===== Field (label-over-input) ===== */
function Field({ label, children, w, p }) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: w, flex: w === "1 1 auto" ? "1 1 auto" : "0 0 auto" }}>
      <span style={{
        fontSize: 10.5,
        letterSpacing: 0.6,
        textTransform: "uppercase",
        color: p.textMuted,
        fontWeight: 600
      }}>{label}</span>
      {children}
    </label>);

}

function Input({ value, onChange, placeholder, mono, p, rightIcon, type = "text" }) {
  return (
    <div style={{
      position: "relative",
      display: "flex",
      alignItems: "center",
      background: p.inputBg,
      border: `1px solid ${p.inputBorder}`,
      borderRadius: 5,
      padding: "0 9px",
      height: 30
    }}>
      <input
        value={value}
        type={type}
        onChange={(e) => onChange && onChange(e.target.value)}
        placeholder={placeholder}
        style={{
          flex: 1,
          border: "none",
          outline: "none",
          background: "transparent",
          fontFamily: mono ? p.monospace : p.font,
          fontSize: 12.5,
          color: p.text,
          height: "100%",
          padding: 0
        }} />
      
      {rightIcon &&
      <span style={{ color: p.textDim, display: "inline-flex" }}>{rightIcon}</span>
      }
    </div>);

}

function Select({ value, options, p }) {
  return (
    <div style={{
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      background: p.inputBg,
      border: `1px solid ${p.inputBorder}`,
      borderRadius: 5,
      padding: "0 9px",
      height: 30,
      fontSize: 12.5,
      color: p.text,
      fontFamily: p.monospace,
      cursor: "pointer"
    }}>
      <span>{value}</span>
      <span style={{ color: p.textDim, display: "inline-flex" }}>{Icon.chevron}</span>
    </div>);

}

function Toggle({ on, p }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, height: 30 }}>
      <button
        type="button"
        style={{
          width: 34,
          height: 19,
          borderRadius: 999,
          background: on ? p.accent : p === undefined ? "#d8d6d0" : p.inputBorder,
          border: "none",
          padding: 2,
          position: "relative",
          cursor: "pointer",
          transition: "background .15s"
        }}>
        
        <span style={{
          display: "block",
          width: 15, height: 15,
          background: "#fff",
          borderRadius: "50%",
          transform: on ? "translateX(15px)" : "translateX(0)",
          transition: "transform .15s",
          boxShadow: "0 1px 2px rgba(0,0,0,0.25)"
        }}></span>
      </button>
      <span style={{ fontSize: 12, color: p.text, fontWeight: 500 }}>{on ? "On" : "Off"}</span>
    </div>);

}

/* ===== Command Button ===== */
function CmdBtn({ icon, label, kind, p, commandStyle, active, divider, onClick }) {
  const showLabel = commandStyle === "labels" || commandStyle === "mixed" && (kind === "primary" || kind === "danger");
  let bg = p.btnBg,color = p.btnText,border = p.btnBorder;
  if (kind === "primary") {bg = p.success;color = "#fff";border = p.success;}
  if (kind === "danger") {bg = p.danger;color = "#fff";border = p.danger;}
  if (active) {bg = p.accentSoft;border = p.accent;color = p.accent;}
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        height: 28,
        padding: showLabel ? "0 10px" : "0 8px",
        background: bg,
        color: color,
        border: `1px solid ${border}`,
        borderRadius: 5,
        fontSize: 12,
        fontWeight: 500,
        cursor: "pointer",
        fontFamily: p.font,
        marginLeft: divider ? 4 : 0
      }}
      title={label}>
      
      <span style={{ display: "inline-flex" }}>{icon}</span>
      {showLabel && <span>{label}</span>}
    </button>);

}

/* ===== Status pill ===== */
function StatusPill({ state, p }) {
  const map = {
    running: { dot: p.success, label: "Recording", pulse: true },
    idle: { dot: p.textDim, label: "Idle", pulse: false },
    paused: { dot: "#d59868", label: "Paused", pulse: false }
  };
  const s = map[state] || map.running;
  return (
    <div style={{
      display: "inline-flex",
      alignItems: "center",
      gap: 7,
      padding: "4px 10px 4px 8px",
      background: state === "running" ? "rgba(31,138,91,0.10)" : p.stripeBg,
      border: `1px solid ${state === "running" ? "rgba(31,138,91,0.25)" : p.panelBorder}`,
      borderRadius: 999,
      fontSize: 11.5,
      color: p.text,
      fontWeight: 500
    }}>
      <span style={{ position: "relative", width: 8, height: 8 }}>
        <span style={{
          position: "absolute", inset: 0,
          background: s.dot, borderRadius: "50%"
        }}></span>
        {s.pulse && <span style={{
          position: "absolute", inset: -3,
          background: s.dot, opacity: 0.35,
          borderRadius: "50%",
          animation: "ppulse 1.4s ease-out infinite"
        }}></span>}
      </span>
      <span>{s.label}</span>
    </div>);

}

/* ===== Event row formatting ===== */
function durationCell(ms, p) {
  let color = p.text;
  if (ms >= 800) color = p.danger;else
  if (ms >= 300) color = "#c97b2a";
  return (
    <span style={{ color, fontFamily: p.monospace, fontWeight: 600 }}>
      {ms.toLocaleString()}
    </span>);

}

/* ===== Event Table ===== */
function EventTable({ rows, selectedId, onSelect, p, density }) {
  const rowH = density === "compact" ? 24 : 30;
  const padX = density === "compact" ? 10 : 12;
  const fontSize = density === "compact" ? 11.5 : 12.5;
  const { rowDisplay } = window.PROFILER_DATA;

  const cols = (
    <colgroup>
      <col style={{ width: 28 }} />
      <col style={{ width: 195 }} />
      <col style={{ width: 130 }} />
      <col style={{ width: 95 }} />
      <col style={{ width: 95 }} />
      <col />
    </colgroup>);

  return (
    <div style={{ flex: 1, minHeight: 0, overflow: "hidden", display: "flex", flexDirection: "column" }}>
      <table style={{
        width: "100%",
        borderCollapse: "collapse",
        tableLayout: "fixed",
        fontFamily: p.font,
        fontSize,
        color: p.text
      }}>
        {cols}
        <thead>
          <tr style={{ background: p.tableHeader, color: p.tableHeaderText, fontSize: 10.5, letterSpacing: 0.5, textTransform: "uppercase" }}>
            <th style={{ height: 28, padding: `0 ${padX}px`, borderBottom: `1px solid ${p.tableBorder}`, textAlign: "left" }}></th>
            <th style={{ height: 28, padding: `0 ${padX}px`, borderBottom: `1px solid ${p.tableBorder}`, textAlign: "left", fontWeight: 600 }}>timestamp</th>
            <th style={{ height: 28, padding: `0 ${padX}px`, borderBottom: `1px solid ${p.tableBorder}`, textAlign: "left", fontWeight: 600 }}>database_name</th>
            <th style={{ height: 28, padding: `0 ${padX}px`, borderBottom: `1px solid ${p.tableBorder}`, textAlign: "right", fontWeight: 600 }}>rows</th>
            <th style={{ height: 28, padding: `0 ${padX}px`, borderBottom: `1px solid ${p.tableBorder}`, textAlign: "right", fontWeight: 600 }}>duration <span style={{ textTransform: "none", color: p.textDim }}>(ms)</span></th>
            <th style={{ height: 28, padding: `0 ${padX}px`, borderBottom: `1px solid ${p.tableBorder}`, textAlign: "left", fontWeight: 600 }}>statement</th>
          </tr>
        </thead>
      </table>
      <div style={{ flex: 1, minHeight: 0, overflow: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed", fontFamily: p.font, fontSize, color: p.text }}>
          {cols}
          <tbody>
            {rows.map((r, i) => {
              const sel = r.id === selectedId;
              const bg = sel ? p.tableSelect : i % 2 === 0 ? "transparent" : p.rowAlt;
              const color = sel ? p.tableSelectText : p.text;
              const d = rowDisplay(r);
              return (
                <tr
                  key={r.id}
                  onClick={() => onSelect(r.id)}
                  style={{ background: bg, color, cursor: "pointer", height: rowH }}>
                  <td style={{ padding: `0 ${padX}px`, borderBottom: `1px solid ${p.tableBorder}`, color: sel ? p.tableSelectText : p.textDim, fontFamily: p.monospace, fontSize: 10.5 }}>
                    {sel ? "▶" : ""}
                  </td>
                  <td style={{ padding: `0 ${padX}px`, borderBottom: `1px solid ${p.tableBorder}`, fontFamily: p.monospace, fontSize: fontSize - 0.5 }}>
                    {d.timestamp}
                  </td>
                  <td style={{ padding: `0 ${padX}px`, borderBottom: `1px solid ${p.tableBorder}`, fontFamily: p.monospace }}>
                    {d.database_name}
                  </td>
                  <td style={{ padding: `0 ${padX}px`, borderBottom: `1px solid ${p.tableBorder}`, fontFamily: p.monospace, textAlign: "right" }}>
                    {d.rows}
                  </td>
                  <td style={{ padding: `0 ${padX}px`, borderBottom: `1px solid ${p.tableBorder}`, textAlign: "right" }}>
                    {durationCell(d.duration, p)}
                  </td>
                  <td style={{ padding: `0 ${padX}px`, borderBottom: `1px solid ${p.tableBorder}`, fontFamily: p.monospace, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>
                    <span style={{ color: sel ? p.tableSelectText : p.textMuted }}>{d.statement}</span>
                  </td>
                </tr>);
            })}
          </tbody>
        </table>
      </div>
    </div>);
}

/* ===== Details (sections of Field/Value) ===== */
function DetailsTable({ details, p, density }) {
  const rowH = density === "compact" ? 22 : 26;
  const cellFs = density === "compact" ? 11 : 11.5;
  return (
    <div style={{ height: "100%", overflow: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed", fontFamily: p.font, fontSize: density === "compact" ? 11.5 : 12 }}>
        <colgroup>
          <col style={{ width: 220 }} />
          <col />
        </colgroup>
        <thead>
          <tr style={{ background: p.tableHeader, color: p.tableHeaderText, fontSize: 10.5, letterSpacing: 0.5, textTransform: "uppercase" }}>
            <th style={{ height: 26, padding: "0 12px", borderBottom: `1px solid ${p.tableBorder}`, textAlign: "left", fontWeight: 600 }}>Field</th>
            <th style={{ height: 26, padding: "0 12px", borderBottom: `1px solid ${p.tableBorder}`, textAlign: "left", fontWeight: 600 }}>Value</th>
          </tr>
        </thead>
        <tbody>
          {details.map((section, si) => (
            <React.Fragment key={section.title}>
              <tr>
                <td colSpan={2} style={{
                  padding: "6px 12px 4px",
                  background: p.stripeBg,
                  borderTop: si === 0 ? "none" : `1px solid ${p.tableBorder}`,
                  borderBottom: `1px solid ${p.tableBorder}`,
                  fontFamily: p.font,
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: 0.7,
                  textTransform: "uppercase",
                  color: p.textMuted
                }}>{section.title}</td>
              </tr>
              {section.rows.map(([k, v], i) => (
                <tr key={k} style={{ background: i % 2 === 0 ? "transparent" : p.rowAlt, height: rowH }}>
                  <td style={{ padding: "0 12px", borderBottom: `1px solid ${p.tableBorder}`, color: p.text, fontFamily: p.monospace, fontSize: cellFs }}>
                    {k}
                  </td>
                  <td style={{
                    padding: "0 12px",
                    borderBottom: `1px solid ${p.tableBorder}`,
                    color: k === "query" ? p.accent : p.text,
                    fontFamily: p.monospace,
                    fontSize: cellFs,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis"
                  }} title={String(v)}>
                    {v}
                  </td>
                </tr>
              ))}
            </React.Fragment>
          ))}
        </tbody>
      </table>
    </div>);
}

/* ===== Query Plan view: text by default, iframe to explain.tensor.ru on demand ===== */
function QueryPlanView({ selected, p }) {
  const { PLAN_TEXT_SAMPLE } = window.PROFILER_DATA;
  const [mode, setMode] = useState("text"); // "text" | "loading" | "viz"
  const tensorPath = selected && selected._tensor_archive;

  // Reset to text view when the user picks a different row
  React.useEffect(() => { setMode("text"); }, [selected && selected.id]);

  const onVisualize = () => {
    setMode("loading");
    // In production: POST plan JSON to /api/explain (backend proxy to explain.tensor.ru),
    // receive Location URL, then iframe it. Here we simulate the network round-trip.
    setTimeout(() => setMode("viz"), 700);
  };

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", background: p.panelBg }}>
      <div style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "6px 12px",
        background: p.stripeBg,
        borderBottom: `1px solid ${p.panelBorder}`,
        fontSize: 11,
        color: p.textMuted,
        fontFamily: p.monospace
      }}>
        <span>plan format <b style={{ color: p.text }}>json</b></span>
        <span style={{ color: p.textDim }}>·</span>
        <span>queryid <b style={{ color: p.text }}>{selected ? String(selected.queryid) : "—"}</b></span>

        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 8 }}>
          {mode === "viz" && (
            <button
              type="button"
              onClick={() => setMode("text")}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                height: 22,
                padding: "0 9px",
                background: "transparent",
                border: `1px solid ${p.btnBorder}`,
                borderRadius: 4,
                color: p.text,
                fontSize: 11,
                fontFamily: p.font,
                fontWeight: 500,
                cursor: "pointer"
              }}>← Back to text</button>
          )}
          {mode !== "viz" && (
            <button
              type="button"
              onClick={onVisualize}
              disabled={mode === "loading"}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                height: 22,
                padding: "0 10px",
                background: mode === "loading" ? p.btnBg : p.accent,
                border: `1px solid ${mode === "loading" ? p.btnBorder : p.accent}`,
                borderRadius: 4,
                color: mode === "loading" ? p.textMuted : "#fff",
                fontSize: 11,
                fontFamily: p.font,
                fontWeight: 600,
                cursor: mode === "loading" ? "default" : "pointer"
              }}>
              <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12h4l3-8 4 16 3-8h4"/></svg>
              <span>{mode === "loading" ? "Sending to explain.tensor.ru…" : "Visualize plan"}</span>
            </button>
          )}
        </div>
      </div>

      <div style={{ flex: 1, minHeight: 0, position: "relative" }}>
        {mode === "text" && (
          <pre style={{
            margin: 0,
            padding: "10px 14px",
            height: "100%",
            overflow: "auto",
            background: p.panelBg,
            color: p.text,
            fontFamily: p.monospace,
            fontSize: 11.5,
            lineHeight: 1.5,
            whiteSpace: "pre"
          }}>{PLAN_TEXT_SAMPLE}</pre>
        )}
        {mode === "loading" && (
          <div style={{
            position: "absolute", inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexDirection: "column",
            gap: 10,
            color: p.textMuted,
            fontFamily: p.monospace,
            fontSize: 12
          }}>
            <div style={{
              width: 24, height: 24,
              border: `2px solid ${p.panelBorder}`,
              borderTopColor: p.accent,
              borderRadius: "50%",
              animation: "pspin 0.7s linear infinite"
            }}></div>
            <span>POST /explain → explain.tensor.ru</span>
            <span style={{ fontSize: 10.5, color: p.textDim }}>Waiting for 302 with Location…</span>
          </div>
        )}
        {mode === "viz" && (
          <iframe
            src={tensorPath ? `https://explain.tensor.ru/archive/explain/${tensorPath}` : "about:blank"}
            title="Query plan visualization"
            style={{ width: "100%", height: "100%", border: "none", background: "#fff" }}
          />
        )}
      </div>
    </div>);
}

/* ===== Main Profiler ===== */
function Profiler({ state = "running", density = "compact", commandStyle = "labels" }) {
  const p = palette();
  const { ROWS, detailsFor } = window.PROFILER_DATA;
  const ConnectionDialogC = window.ConnectionDialog;
  const FiltersDialogC = window.FiltersDialog;
  const GroupAggDialogC = window.GroupAggDialog;

  const [selectedId, setSelectedId] = useState(2);
  const [bottomTab, setBottomTab] = useState("details");
  const [planOn, setPlanOn] = useState(true);
  const [autoScroll, setAutoScroll] = useState(true);
  const [bufferLimitMB, setBufferLimitMB] = useState(64);
  const [bufferMenuOpen, setBufferMenuOpen] = useState(false);
  const [connectionOpen, setConnectionOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [groupAggOpen, setGroupAggOpen] = useState(false);

  // Demo buffer usage: ~2.4 KB per event on average (statement + details + plan json).
  // Real implementation pulls this from the trace agent.
  const bufferUsedBytes = ROWS.length * 2400 + 312 * 1024; // + base overhead
  const bufferUsedMB = bufferUsedBytes / (1024 * 1024);
  const bufferPct = Math.min(100, bufferUsedMB / bufferLimitMB * 100);
  const bufferWarn = bufferPct >= 80;

  const selected = ROWS.find((r) => r.id === selectedId) || ROWS[0];
  const details = useMemo(() => detailsFor(selected), [selected]);

  return (
    <div style={{
      width: "100%",
      height: "100%",
      display: "flex",
      flexDirection: "column",
      background: p.appBg,
      color: p.text,
      fontFamily: p.font,
      overflow: "hidden"
    }}>
      <style>{`
        @keyframes ppulse {
          0% { transform: scale(0.7); opacity: 0.6; }
          80% { transform: scale(2.2); opacity: 0; }
          100% { transform: scale(2.2); opacity: 0; }
        }
        @keyframes pspin {
          to { transform: rotate(360deg); }
        }
        ::-webkit-scrollbar { width: 10px; height: 10px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: #d8d4ca; border-radius: 5px; }
      `}</style>

      {/* ===== Top app header ===== */}
      <div style={{
        display: "flex",
        alignItems: "center",
        gap: 14,
        height: 48,
        padding: "0 16px",
        background: p.headerBg,
        borderBottom: `1px solid ${p.headerBorder}`,
        flexShrink: 0
      }}>
        <img src="assets/logo.png" alt="Tantor" style={{ width: 22, height: 25 }} />
        <div style={{ display: "flex", flexDirection: "column", lineHeight: 1.15 }}>
          <span style={{ fontSize: 13.5, fontWeight: 700, letterSpacing: 0.1, color: p.text }}>Profiler</span>
          <span style={{ fontSize: 10.5, color: p.textMuted, fontFamily: p.monospace }}>PostgreSQL · Live Trace</span>
        </div>
        <div style={{
          width: 1, height: 22, background: p.headerBorder, margin: "0 4px"
        }}></div>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <span style={{ display: "inline-flex", width: 7, height: 7, borderRadius: "50%", background: p.success, boxShadow: `0 0 0 2px ${p.success}22` }}></span>
          <span style={{ fontSize: 12, color: p.text, fontFamily: p.monospace }}>
            database-test-1c-db-px-006.tantorlabs.ru<span style={{ color: p.textDim }}>:5432</span>
          </span>
          <button
            type="button"
            onClick={() => setConnectionOpen(true)}
            title="Manage connection"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
              height: 22,
              padding: "0 8px",
              marginLeft: 4,
              background: p.stripeBg,
              border: `1px solid ${p.panelBorder}`,
              borderRadius: 4,
              fontSize: 11,
              color: p.textMuted,
              fontFamily: p.font,
              fontWeight: 500,
              cursor: "pointer"
            }}>
            <span style={{ display: "inline-flex" }}>{Icon.plug}</span>
            <span>Connect…</span>
          </button>
        </div>

        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ fontSize: 11.5, color: p.textMuted, fontFamily: p.monospace }}>
            <span style={{ color: p.text, fontWeight: 600 }}>{ROWS.length.toLocaleString()}</span> events
            {" · "}
            <span style={{ color: p.text, fontWeight: 600 }}>{(ROWS.reduce((a, r) => a + r.total_time, 0) / 1000).toFixed(2)}s</span> total
          </span>
          <StatusPill state={state} p={p} />
        </div>
      </div>

      {/* ===== Parameters strip ===== */}
      <div style={{
        display: "flex",
        alignItems: "flex-end",
        gap: 10,
        padding: "12px 16px",
        background: p.panelBg,
        borderBottom: `1px solid ${p.panelBorder}`,
        flexShrink: 0
      }}>
        <Field label="Base" w={170} p={p}>
          <Select value="erp_v" p={p} />
        </Field>
        <Field label="backend_pid" w={120} p={p}>
          <Input value="18204" type="number" mono p={p} />
        </Field>
        <Field label="Duration ≥ (ms)" w={120} p={p}>
          <Input value="50" type="number" mono p={p} />
        </Field>
        <Field label="query_like" w="1 1 auto" p={p}>
          <Input value="SELECT u.id, u.email%" mono p={p} rightIcon={Icon.search} />
        </Field>
        <Field label="Plan" w={84} p={p}>
          <Toggle on={planOn} p={p} />
        </Field>
        <Field label="Timeout (s)" w={100} p={p}>
          <Input value="600" type="number" mono p={p} />
        </Field>
      </div>

      {/* ===== Command panel ===== */}
      <div style={{
        display: "flex",
        alignItems: "center",
        gap: 6,
        padding: "8px 16px",
        background: p.headerBg,
        borderBottom: `1px solid ${p.headerBorder}`,
        flexShrink: 0
      }}>
        <CmdBtn icon={Icon.play} label="Start" kind={state === "running" ? "default" : "primary"} active={state === "running"} p={p} commandStyle={commandStyle} />
        <CmdBtn icon={Icon.stop} label="Stop" kind={state === "running" ? "danger" : "default"} p={p} commandStyle={commandStyle} />
        <span style={{ width: 1, height: 18, background: p.panelBorder, margin: "0 4px" }}></span>
        <CmdBtn icon={Icon.clear} label="Clear Data" p={p} commandStyle={commandStyle} />
        <CmdBtn icon={Icon.filter} label="Filters" p={p} commandStyle={commandStyle} onClick={() => setFiltersOpen(true)} />
        <CmdBtn icon={Icon.filterX} label="Clear All Filters" p={p} commandStyle={commandStyle} />
        <CmdBtn icon={Icon.groupAgg} label="Group & Aggregate" p={p} commandStyle={commandStyle} onClick={() => setGroupAggOpen(true)} />

        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 10 }}>
          {/* Buffer indicator + limit picker */}
          <div style={{ position: "relative" }}>
            <button
              type="button"
              onClick={() => setBufferMenuOpen((o) => !o)}
              title="Click to change buffer limit"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 7,
                height: 24,
                padding: "0 9px",
                background: bufferWarn ? "rgba(217,108,32,0.10)" : p.stripeBg,
                border: `1px solid ${bufferWarn ? "rgba(217,108,32,0.35)" : p.panelBorder}`,
                borderRadius: 4,
                fontFamily: p.monospace,
                fontSize: 11,
                color: p.text,
                cursor: "pointer"
              }}>
              <span style={{ color: p.textMuted, textTransform: "uppercase", letterSpacing: 0.4, fontSize: 9.5, fontWeight: 600 }}>Buffer</span>
              <span style={{
                position: "relative",
                width: 42, height: 4,
                background: p.panelBorder,
                borderRadius: 2,
                overflow: "hidden"
              }}>
                <span style={{
                  position: "absolute", left: 0, top: 0, bottom: 0,
                  width: `${bufferPct}%`,
                  background: bufferWarn ? "#d97e20" : p.success,
                  transition: "width .2s"
                }}></span>
              </span>
              <span style={{ color: bufferWarn ? "#9a5a18" : p.text, fontWeight: 500 }}>
                {bufferUsedMB.toFixed(1)}<span style={{ color: p.textDim }}> / {bufferLimitMB} MB</span>
              </span>
            </button>
            {bufferMenuOpen && (
              <div style={{
                position: "absolute", top: 28, right: 0,
                background: p.panelBg,
                border: `1px solid ${p.panelBorder}`,
                borderRadius: 5,
                boxShadow: "0 6px 20px rgba(0,0,0,0.08)",
                padding: 4,
                zIndex: 20,
                minWidth: 170,
                fontFamily: p.font
              }}>
                <div style={{ padding: "6px 10px 4px", fontSize: 9.5, textTransform: "uppercase", letterSpacing: 0.5, color: p.textMuted, fontWeight: 600 }}>
                  Buffer limit
                </div>
                {[32, 64, 128, 256, 512].map((mb) => (
                  <button
                    key={mb}
                    type="button"
                    onClick={() => { setBufferLimitMB(mb); setBufferMenuOpen(false); }}
                    style={{
                      display: "flex", alignItems: "center", justifyContent: "space-between",
                      width: "100%",
                      padding: "6px 10px",
                      background: mb === bufferLimitMB ? p.accentSoft : "transparent",
                      border: "none",
                      borderRadius: 3,
                      cursor: "pointer",
                      fontSize: 12,
                      fontFamily: p.monospace,
                      color: mb === bufferLimitMB ? p.accent : p.text,
                      fontWeight: mb === bufferLimitMB ? 600 : 400,
                      textAlign: "left"
                    }}>
                    <span>{mb} MB</span>
                    {mb === bufferLimitMB && <span>✓</span>}
                  </button>
                ))}
                <div style={{ borderTop: `1px solid ${p.panelBorder}`, margin: "4px 0" }}></div>
                <div style={{ padding: "4px 10px 8px", fontSize: 10.5, color: p.textMuted, lineHeight: 1.4 }}>
                  On overflow: drop oldest events (FIFO).
                </div>
              </div>
            )}
          </div>

          {/* Auto-scroll toggle */}
          <button
            type="button"
            onClick={() => setAutoScroll((v) => !v)}
            title={autoScroll ? "Auto-scroll on — click to lock view" : "Auto-scroll off — click to follow new events"}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              height: 24,
              padding: "0 9px 0 7px",
              background: autoScroll ? p.accentSoft : p.stripeBg,
              border: `1px solid ${autoScroll ? "rgba(210,58,44,0.30)" : p.panelBorder}`,
              borderRadius: 4,
              fontFamily: p.monospace,
              fontSize: 11,
              color: autoScroll ? p.accent : p.textMuted,
              cursor: "pointer",
              fontWeight: 500
            }}>
            <span style={{
              display: "inline-flex",
              alignItems: "center", justifyContent: "center",
              width: 14, height: 14, borderRadius: 7,
              background: autoScroll ? p.accent : "transparent",
              border: `1px solid ${autoScroll ? p.accent : p.textDim}`,
              color: "#fff"
            }}>
              {autoScroll ? (
                <svg viewBox="0 0 16 16" width="9" height="9" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 8 7 12 13 4"/></svg>
              ) : null}
            </span>
            <span>auto-scroll</span>
          </button>
        </div>
      </div>

      {/* ===== Top: event table ===== */}
      <div style={{
        flex: "1 1 56%",
        minHeight: 0,
        background: p.panelBg,
        borderBottom: `2px solid ${p.headerBorder}`,
        display: "flex",
        flexDirection: "column"
      }}>
        <EventTable rows={ROWS} selectedId={selectedId} onSelect={setSelectedId} p={p} density={density} />
      </div>

      {/* ===== Bottom: tabbed inspector ===== */}
      <div style={{
        flex: "1 1 44%",
        minHeight: 0,
        background: p.panelBg,
        display: "flex",
        flexDirection: "column"
      }}>
        <div style={{
          display: "flex",
          alignItems: "stretch",
          height: 32,
          background: p.stripeBg,
          borderBottom: `1px solid ${p.panelBorder}`,
          fontFamily: p.font,
          flexShrink: 0
        }}>
          <button
            onClick={() => setBottomTab("details")}
            style={{
              padding: "0 16px",
              background: bottomTab === "details" ? p.panelBg : "transparent",
              border: "none",
              borderRight: `1px solid ${p.panelBorder}`,
              borderBottom: bottomTab === "details" ? `2px solid ${p.accent}` : `2px solid transparent`,
              marginBottom: -1,
              color: bottomTab === "details" ? p.text : p.textMuted,
              fontWeight: bottomTab === "details" ? 600 : 500,
              fontSize: 12,
              cursor: "pointer",
              fontFamily: p.font
            }}>
            Details</button>
          <button
            onClick={() => setBottomTab("plan")}
            style={{
              padding: "0 16px",
              background: bottomTab === "plan" ? p.panelBg : "transparent",
              border: "none",
              borderRight: `1px solid ${p.panelBorder}`,
              borderBottom: bottomTab === "plan" ? `2px solid ${p.accent}` : `2px solid transparent`,
              marginBottom: -1,
              color: bottomTab === "plan" ? p.text : p.textMuted,
              fontWeight: bottomTab === "plan" ? 600 : 500,
              fontSize: 12,
              cursor: "pointer",
              fontFamily: p.font
            }}>
            Query Plan</button>
          <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 12, padding: "0 14px", fontSize: 11, color: p.textDim, fontFamily: p.monospace }}>
            {bottomTab === "details" && <span>{details.reduce((n, s) => n + s.rows.length, 0)} fields</span>}
          </div>
        </div>

        <div style={{ flex: 1, minHeight: 0, overflow: "auto", background: p.panelBg }}>
          {bottomTab === "details" ?
          <DetailsTable details={details} p={p} density={density} /> :
          <QueryPlanView selected={selected} p={p} />
          }
        </div>

        {/* footer status bar */}
        <div style={{
          height: 22,
          display: "flex",
          alignItems: "center",
          gap: 14,
          padding: "0 14px",
          background: p.tableHeader,
          borderTop: `1px solid ${p.panelBorder}`,
          fontSize: 10.5,
          color: p.textMuted,
          fontFamily: p.monospace,
          flexShrink: 0
        }}>
          <span>row {selectedId} of {ROWS.length}</span>
          <span>·</span>
          <span>filter: <span style={{ color: p.text }}>duration ≥ 50ms</span></span>
          <span>·</span>
          <span>group by: <span style={{ color: p.text }}>none</span></span>
          <span style={{ marginLeft: "auto" }}>UTC · agent v4.2.1</span>
        </div>
      </div>

      {ConnectionDialogC && <ConnectionDialogC open={connectionOpen} onClose={() => setConnectionOpen(false)} p={p} />}
      {FiltersDialogC && <FiltersDialogC open={filtersOpen} onClose={() => setFiltersOpen(false)} p={p} />}
      {GroupAggDialogC && <GroupAggDialogC open={groupAggOpen} onClose={() => setGroupAggOpen(false)} p={p} />}
    </div>);

}

window.Profiler = Profiler;