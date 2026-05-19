import { create } from "zustand";
import type { TraceEvent, ConnectionInput, CaptureParams } from "../types/trace";

export type StoredEvent = TraceEvent & { database_name: string };

type Toast = { id: number; level: "info" | "error"; message: string };

type Store = {
  connection: ConnectionInput | null;
  params: CaptureParams;
  traceState: "idle" | "running";
  lastReason: string | null;
  events: StoredEvent[];
  selectedEventKey: string | null;
  autoScroll: boolean;
  connectionDialogOpen: boolean;
  backendDisconnected: boolean;
  toasts: Toast[];

  // actions
  reset: () => void;
  openConnectionDialog: () => void;
  closeConnectionDialog: () => void;
  saveConnection: (c: ConnectionInput) => void;
  setParam: <K extends keyof CaptureParams>(k: K, v: CaptureParams[K]) => void;
  setStatus: (state: "idle" | "running", reason?: string) => void;
  appendEvent: (e: StoredEvent) => void;
  selectEvent: (k: string | null) => void;
  clear: () => void;
  setAutoScroll: (v: boolean) => void;
  setBackendDisconnected: (v: boolean) => void;
  pushToast: (level: "info" | "error", message: string) => void;
  dismissToast: (id: number) => void;
};

const defaultParams: CaptureParams = {
  base: "postgres",
  backend_pid: null,
  duration_ms: 50,
  query_like: null,
  plan: true,
  timeout_s: 600,
};

let toastSeq = 0;

export const useStore = create<Store>((set) => ({
  connection: null,
  params: defaultParams,
  traceState: "idle",
  lastReason: null,
  events: [],
  selectedEventKey: null,
  autoScroll: true,
  connectionDialogOpen: false,
  backendDisconnected: false,
  toasts: [],

  reset: () => set({
    connection: null,
    params: defaultParams,
    traceState: "idle",
    lastReason: null,
    events: [],
    selectedEventKey: null,
    autoScroll: true,
    connectionDialogOpen: false,
    backendDisconnected: false,
    toasts: [],
  }),

  openConnectionDialog: () => set({ connectionDialogOpen: true }),
  closeConnectionDialog: () => set({ connectionDialogOpen: false }),
  saveConnection: (c) => set({ connection: c, connectionDialogOpen: false }),
  setParam: (k, v) => set((s) => ({ params: { ...s.params, [k]: v } })),
  setStatus: (state, reason) => set({ traceState: state, lastReason: reason ?? null }),
  appendEvent: (e) => set((s) => ({ events: [...s.events, e] })),
  selectEvent: (k) => set({ selectedEventKey: k }),
  clear: () => set({ events: [], selectedEventKey: null }),
  setAutoScroll: (v) => set({ autoScroll: v }),
  setBackendDisconnected: (v) => set({ backendDisconnected: v }),
  pushToast: (level, message) =>
    set((s) => ({ toasts: [...s.toasts, { id: ++toastSeq, level, message }] })),
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
