import { useEffect, useMemo } from "react";
import { useStore } from "./state/store";
import { WebSocketClient } from "./ws/client";
import { ConnectionDialog } from "./components/ConnectionDialog";
import { Header } from "./components/Header";
import { ParamsStrip } from "./components/ParamsStrip";
import { CommandPanel } from "./components/CommandPanel";
import { EventTable } from "./components/EventTable";
import { Inspector } from "./components/Inspector/Inspector";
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
      <EventTable />
      <Inspector />
      <Footer />
      <ConnectionDialog />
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
