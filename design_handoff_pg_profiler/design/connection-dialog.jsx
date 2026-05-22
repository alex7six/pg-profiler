/* Connection dialog — modal for choosing/editing the trace target server */
const { useState: useStateCD } = React;

const CDIcon = {
  plug:    <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 2v5M15 2v5"/><path d="M7 7h10v4a5 5 0 0 1-10 0V7Z"/><path d="M12 16v6"/></svg>,
  close:   <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 6l12 12M18 6l-12 12"/></svg>,
  chevron: <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"/></svg>,
  eye:     <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>,
  eyeOff:  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 3l18 18"/><path d="M10.6 6.1A10.9 10.9 0 0 1 12 6c6.5 0 10 7 10 7a18.3 18.3 0 0 1-3.2 4.1M6.3 6.3A18 18 0 0 0 2 12s3.5 7 10 7a10.9 10.9 0 0 0 5.7-1.7"/><path d="M14.1 14.1A3 3 0 1 1 10 10"/></svg>,
};

const SAVED_CONNECTIONS = [
  { id: "c1", name: "prod · 1C ERP",   host: "database-test-1c-db-px-006.tantorlabs.ru", port: 5432, user: "tantor_app", ssl: "require",     lastUsed: "today, 14:22", current: true },
  { id: "c2", name: "stage · billing", host: "db-stage-billing.tantorlabs.ru",            port: 5432, user: "billing_ro", ssl: "require",     lastUsed: "2 days ago",  current: false },
  { id: "c3", name: "local docker",    host: "127.0.0.1",                                  port: 55432, user: "postgres",  ssl: "disable",     lastUsed: "Apr 24",      current: false },
  { id: "c4", name: "analytics RO",    host: "db-analytics.tantorlabs.ru",                 port: 5432, user: "reader",    ssl: "verify-full", lastUsed: "Apr 18",      current: false },
];

function CDField({ label, hint, children, p }) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 5 }}>
      <span style={{
        fontSize: 10.5,
        letterSpacing: 0.6,
        textTransform: "uppercase",
        color: p.textMuted,
        fontWeight: 600
      }}>{label}</span>
      {children}
      {hint && <span style={{ fontSize: 10.5, color: p.textDim }}>{hint}</span>}
    </label>
  );
}

function CDInput({ value, onChange, placeholder, mono, p, type = "text", rightSlot }) {
  return (
    <div style={{
      position: "relative",
      display: "flex",
      alignItems: "center",
      background: p.inputBg,
      border: `1px solid ${p.inputBorder}`,
      borderRadius: 5,
      padding: "0 9px",
      height: 32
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
          fontSize: 13,
          color: p.text,
          height: "100%",
          padding: 0
        }} />
      {rightSlot}
    </div>
  );
}

function CDSelect({ value, options, p }) {
  return (
    <div style={{
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      background: p.inputBg,
      border: `1px solid ${p.inputBorder}`,
      borderRadius: 5,
      padding: "0 9px",
      height: 32,
      fontSize: 13,
      color: p.text,
      fontFamily: p.monospace,
      cursor: "pointer"
    }}>
      <span>{value}</span>
      <span style={{ color: p.textDim, display: "inline-flex" }}>{CDIcon.chevron}</span>
    </div>
  );
}

function ConnectionDialog({ open, onClose, p }) {
  const [selectedId, setSelectedId] = useStateCD("c1");
  const [showPassword, setShowPassword] = useStateCD(false);
  const [host, setHost] = useStateCD("database-test-1c-db-px-006.tantorlabs.ru");
  const [port, setPort] = useStateCD("5432");
  const [user, setUser] = useStateCD("tantor_app");
  const [password, setPassword] = useStateCD("●●●●●●●●●●●●");
  const [savedAs, setSavedAs] = useStateCD("prod · 1C ERP");
  const [savePersistent, setSavePersistent] = useStateCD(true);
  const [testStatus, setTestStatus] = useStateCD("ok"); // null | "ok" | "fail" | "testing"

  if (!open) return null;

  const onPickSaved = (c) => {
    setSelectedId(c.id);
    setHost(c.host);
    setPort(String(c.port));
    setUser(c.user);
    setSavedAs(c.name);
    setTestStatus(null);
  };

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
          width: 760,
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
        {/* ===== Title bar ===== */}
        <div style={{
          display: "flex",
          alignItems: "center",
          padding: "14px 16px 12px",
          borderBottom: `1px solid ${p.panelBorder}`,
          background: p.stripeBg
        }}>
          <span style={{ display: "inline-flex", marginRight: 9, color: p.accent }}>{CDIcon.plug}</span>
          <div style={{ display: "flex", flexDirection: "column", lineHeight: 1.2 }}>
            <span style={{ fontSize: 13.5, fontWeight: 700, color: p.text }}>Connect to PostgreSQL</span>
            <span style={{ fontSize: 11, color: p.textMuted }}>Pick a saved profile or enter new credentials. Profiler will reconnect when you press <b>Connect</b>.</span>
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
            }}>{CDIcon.close}</button>
        </div>

        {/* ===== Body ===== */}
        <div style={{ display: "flex", flex: 1, minHeight: 0 }}>
          {/* Saved list */}
          <div style={{
            width: 232,
            borderRight: `1px solid ${p.panelBorder}`,
            background: p.stripeBg,
            display: "flex",
            flexDirection: "column",
            minHeight: 0
          }}>
            <div style={{
              padding: "10px 14px 8px",
              fontSize: 10.5,
              letterSpacing: 0.6,
              textTransform: "uppercase",
              color: p.textMuted,
              fontWeight: 600,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between"
            }}>
              <span>Saved connections</span>
              <span style={{ fontFamily: p.monospace, color: p.textDim, textTransform: "none", letterSpacing: 0 }}>{SAVED_CONNECTIONS.length}</span>
            </div>
            <div style={{ flex: 1, overflow: "auto", padding: "0 6px 8px" }}>
              {SAVED_CONNECTIONS.map((c) => {
                const sel = c.id === selectedId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onPickSaved(c)}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "flex-start",
                      gap: 2,
                      width: "100%",
                      padding: "8px 10px",
                      marginBottom: 2,
                      background: sel ? p.accentSoft : "transparent",
                      border: `1px solid ${sel ? "rgba(210,58,44,0.25)" : "transparent"}`,
                      borderRadius: 5,
                      cursor: "pointer",
                      textAlign: "left",
                      color: sel ? p.accent : p.text,
                      fontFamily: p.font
                    }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 600 }}>
                      {c.current && <span style={{ display: "inline-flex", width: 6, height: 6, borderRadius: "50%", background: p.success }}></span>}
                      {c.name}
                    </span>
                    <span style={{ fontSize: 10.5, color: sel ? p.accent : p.textMuted, fontFamily: p.monospace, opacity: 0.9 }}>
                      {c.user}@{c.host.length > 26 ? c.host.slice(0, 24) + "…" : c.host}
                    </span>
                    <span style={{ fontSize: 10, color: sel ? p.accent : p.textDim, opacity: 0.8 }}>
                      {c.lastUsed} · ssl: {c.ssl}
                    </span>
                  </button>
                );
              })}
            </div>
            <div style={{
              padding: "8px 10px",
              borderTop: `1px solid ${p.panelBorder}`,
              background: p.panelBg
            }}>
              <button
                type="button"
                style={{
                  width: "100%",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                  height: 28,
                  background: "transparent",
                  border: `1px dashed ${p.panelBorder}`,
                  borderRadius: 4,
                  color: p.textMuted,
                  fontSize: 11.5,
                  fontWeight: 500,
                  cursor: "pointer",
                  fontFamily: p.font
                }}>
                + New profile
              </button>
            </div>
          </div>

          {/* Form */}
          <div style={{ flex: 1, padding: "16px 20px 4px", overflow: "auto", minHeight: 0 }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 100px", gap: 12 }}>
              <CDField label="Host" p={p}>
                <CDInput value={host} onChange={setHost} mono p={p} />
              </CDField>
              <CDField label="Port" p={p}>
                <CDInput value={port} onChange={setPort} mono p={p} type="number" />
              </CDField>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 12 }}>
              <CDField label="User" p={p}>
                <CDInput value={user} onChange={setUser} mono p={p} />
              </CDField>
              <CDField label="SSL mode" p={p}>
                <CDSelect value="require" p={p} />
              </CDField>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 12, marginTop: 12 }}>
              <CDField label="Password" hint="Connects to the default 'postgres' database to discover available bases." p={p}>
                <CDInput
                  value={password}
                  onChange={setPassword}
                  mono
                  p={p}
                  type={showPassword ? "text" : "password"}
                  rightSlot={
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      title={showPassword ? "Hide password" : "Show password"}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        width: 24, height: 24,
                        background: "transparent",
                        border: "none",
                        color: p.textMuted,
                        cursor: "pointer",
                        borderRadius: 3
                      }}>
                      {showPassword ? CDIcon.eyeOff : CDIcon.eye}
                    </button>
                  }
                />
              </CDField>
            </div>

            <div style={{
              marginTop: 16,
              padding: 12,
              background: p.stripeBg,
              border: `1px solid ${p.panelBorder}`,
              borderRadius: 6
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <input
                  id="cd-save"
                  type="checkbox"
                  checked={savePersistent}
                  onChange={(e) => setSavePersistent(e.target.checked)}
                  style={{ accentColor: p.accent, width: 14, height: 14, cursor: "pointer" }} />
                <label htmlFor="cd-save" style={{ fontSize: 12, color: p.text, fontWeight: 500, cursor: "pointer" }}>
                  Save as profile
                </label>
              </div>
              <CDInput value={savedAs} onChange={setSavedAs} p={p} placeholder="e.g. prod · billing" />
            </div>

            <div style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              marginTop: 14,
              padding: "8px 10px",
              background: testStatus === "ok" ? "rgba(31,138,91,0.08)" : (testStatus === "fail" ? "rgba(210,58,44,0.08)" : "transparent"),
              border: `1px solid ${testStatus === "ok" ? "rgba(31,138,91,0.25)" : (testStatus === "fail" ? "rgba(210,58,44,0.25)" : p.panelBorder)}`,
              borderStyle: testStatus ? "solid" : "dashed",
              borderRadius: 5,
              fontSize: 11.5,
              color: testStatus === "ok" ? p.success : (testStatus === "fail" ? p.danger : p.textMuted),
              fontFamily: p.monospace,
              minHeight: 28
            }}>
              {testStatus === "ok" && <>
                <span style={{ display: "inline-flex", width: 14, height: 14, borderRadius: "50%", background: p.success, color: "#fff", alignItems: "center", justifyContent: "center" }}>
                  <svg viewBox="0 0 16 16" width="9" height="9" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 8 7 12 13 4"/></svg>
                </span>
                <span>Connection OK · PostgreSQL 16.2 · round-trip 42 ms</span>
              </>}
              {!testStatus && <span>Test connection to validate credentials before connecting.</span>}
            </div>
          </div>
        </div>

        {/* ===== Footer ===== */}
        <div style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "12px 16px",
          borderTop: `1px solid ${p.panelBorder}`,
          background: p.stripeBg
        }}>
          <span style={{ fontSize: 10.5, color: p.textDim, fontFamily: p.monospace }}>
            postgresql://{user}@{host}:{port}/postgres
          </span>
          <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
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
              onClick={() => setTestStatus("ok")}
              style={{
                height: 30,
                padding: "0 14px",
                background: p.btnBg,
                border: `1px solid ${p.btnBorder}`,
                borderRadius: 5,
                color: p.text,
                fontSize: 12.5,
                fontWeight: 500,
                cursor: "pointer",
                fontFamily: p.font
              }}>Test connection</button>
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
              }}>Connect</button>
          </div>
        </div>
      </div>
    </div>
  );
}

window.ConnectionDialog = ConnectionDialog;
