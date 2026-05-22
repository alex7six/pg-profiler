import { useEffect, useMemo } from "react";
import { useStore } from "./state/store";
import { WebSocketClient } from "./ws/client";
import { ConnectionDialog } from "./components/ConnectionDialog";
import { FiltersDialog } from "./components/FiltersDialog";
import { Header } from "./components/Header";
import { ParamsStrip } from "./components/ParamsStrip";
import { CommandPanel } from "./components/CommandPanel";
import { EventTable } from "./components/EventTable";
import { GroupedTable } from "./components/GroupedTable";
import { Inspector } from "./components/Inspector/Inspector";
import { SplitPane } from "./components/SplitPane";
import { GroupAggDialog } from "./components/GroupAggDialog";
import { Toaster } from "./components/Toaster";
import { Footer } from "./components/Footer";

export default function App(): JSX.Element {
  const setStatus = useStore((x) => x.setStatus);
  const appendEvent = useStore((x) => x.appendEvent);
  const pushToast = useStore((x) => x.pushToast);
  const setBackendDisconnected = useStore((x) => x.setBackendDisconnected);
  const connection = useStore((x) => x.connection);
  const params = useStore((x) => x.params);
  const backendDisconnected = useStore((x) => x.backendDisconnected);
  const grouped = useStore((x) => x.groupBy.length > 0 || x.aggregations.length > 0);
  const setDatabases = useStore((x) => x.setDatabases);

  // When a connection is set, fetch the cluster's database list for the Base picker.
  useEffect(() => {
    if (!connection) { setDatabases([]); return; }
    let cancelled = false;
    fetch("/api/databases", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ connection }),
    })
      .then((r) => r.json())
      .then((d) => { if (!cancelled && Array.isArray(d.databases)) setDatabases(d.databases); })
      .catch(() => { /* leave list empty; Base falls back to "all databases" */ });
    return () => { cancelled = true; };
  }, [connection, setDatabases]);

  const wsUrl = useMemo(() => {
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    return `${proto}//${window.location.host}/ws`;
  }, []);

  const ws = useMemo(
    () =>
      new WebSocketClient(
        wsUrl,
        (m) => {
          if (m.type === "event") {
            appendEvent({ ...m.event, database_name: m.database_name });
          } else if (m.type === "status") {
            setStatus(m.state, m.reason);
          } else if (m.type === "error") {
            const level = m.code === "max_events_reached" ? "info" : "error";
            pushToast(level, m.message);
          }
        },
        () => setBackendDisconnected(true),
      ),
    [wsUrl, appendEvent, setStatus, pushToast, setBackendDisconnected],
  );

  useEffect(() => { ws.connect(); return () => ws.close(); }, [ws]);

  const onStart = () => {
    if (!connection) return;
    ws.send({ type: "start", connection, params });
  };
  const onStop = () => ws.send({ type: "stop" });

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <Header />
      <ParamsStrip />
      <CommandPanel onStart={onStart} onStop={onStop} />
      <SplitPane top={grouped ? <GroupedTable /> : <EventTable />} bottom={<Inspector />} />
      <Footer />
      <ConnectionDialog />
      <FiltersDialog />
      <GroupAggDialog />
      <Toaster />
      {backendDisconnected && (
        <div role="alert"
             style={{ position: "fixed", top: 8, left: "50%", transform: "translateX(-50%)",
                      background: "#fde9e6", color: "#d23a2c", padding: "6px 14px",
                      borderRadius: 5, fontSize: 12 }}>
          Backend disconnected. Refresh to retry.
        </div>
      )}
    </div>
  );
}
