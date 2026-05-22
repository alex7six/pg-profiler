import { create } from "zustand";
import type { TraceEvent, ConnectionInput, CaptureParams } from "../types/trace";
import type { Filter } from "./filters";
import type { GAFieldName, Aggregation } from "./groupAgg";

export type StoredEvent = TraceEvent & { database_name: string };

type Toast = { id: number; level: "info" | "error"; message: string };

type Store = {
  connection: ConnectionInput | null;
  databases: string[];
  params: CaptureParams;
  traceState: "idle" | "running";
  lastReason: string | null;
  events: StoredEvent[];
  selectedEventKey: string | null;
  autoScroll: boolean;
  connectionDialogOpen: boolean;
  backendDisconnected: boolean;
  toasts: Toast[];
  filters: Filter[];
  filtersDialogOpen: boolean;
  bufferLimit: number; // max events kept client-side; 0 = unlimited
  groupBy: GAFieldName[];
  aggregations: Aggregation[];
  groupAggDialogOpen: boolean;

  // actions
  reset: () => void;
  openConnectionDialog: () => void;
  closeConnectionDialog: () => void;
  saveConnection: (c: ConnectionInput) => void;
  setDatabases: (d: string[]) => void;
  setParam: <K extends keyof CaptureParams>(k: K, v: CaptureParams[K]) => void;
  setStatus: (state: "idle" | "running", reason?: string) => void;
  appendEvent: (e: StoredEvent) => void;
  selectEvent: (k: string | null) => void;
  clear: () => void;
  setAutoScroll: (v: boolean) => void;
  setBackendDisconnected: (v: boolean) => void;
  pushToast: (level: "info" | "error", message: string) => void;
  dismissToast: (id: number) => void;
  openFiltersDialog: () => void;
  closeFiltersDialog: () => void;
  setFilters: (filters: Filter[]) => void;
  clearFilters: () => void;
  setBufferLimit: (n: number) => void;
  openGroupAggDialog: () => void;
  closeGroupAggDialog: () => void;
  setGroupAgg: (groupBy: GAFieldName[], aggregations: Aggregation[]) => void;
  resetGroupAgg: () => void;
};

const defaultParams: CaptureParams = {
  base: "",
  backend_pid: null,
  duration_ms: 50,
  query_like: null,
  plan: true,
  timeout_s: 600,
};

let toastSeq = 0;

export const useStore = create<Store>((set) => ({
  connection: null,
  databases: [],
  params: defaultParams,
  traceState: "idle",
  lastReason: null,
  events: [],
  selectedEventKey: null,
  autoScroll: true,
  connectionDialogOpen: false,
  backendDisconnected: false,
  toasts: [],
  filters: [],
  filtersDialogOpen: false,
  bufferLimit: 10000,
  groupBy: [],
  aggregations: [],
  groupAggDialogOpen: false,

  reset: () => set({
    connection: null,
    databases: [],
    params: defaultParams,
    traceState: "idle",
    lastReason: null,
    events: [],
    selectedEventKey: null,
    autoScroll: true,
    connectionDialogOpen: false,
    backendDisconnected: false,
    toasts: [],
    filters: [],
    filtersDialogOpen: false,
    bufferLimit: 10000,
    groupBy: [],
    aggregations: [],
    groupAggDialogOpen: false,
  }),

  openConnectionDialog: () => set({ connectionDialogOpen: true }),
  closeConnectionDialog: () => set({ connectionDialogOpen: false }),
  saveConnection: (c) => set({ connection: c, connectionDialogOpen: false }),
  setDatabases: (d) => set({ databases: d }),
  setParam: (k, v) => set((s) => ({ params: { ...s.params, [k]: v } })),
  setStatus: (state, reason) => set({ traceState: state, lastReason: reason ?? null }),
  appendEvent: (e) => set((s) => {
    const next = [...s.events, e];
    return { events: s.bufferLimit > 0 && next.length > s.bufferLimit
      ? next.slice(next.length - s.bufferLimit) : next };
  }),
  selectEvent: (k) => set({ selectedEventKey: k }),
  clear: () => set({ events: [], selectedEventKey: null }),
  setAutoScroll: (v) => set({ autoScroll: v }),
  setBackendDisconnected: (v) => set({ backendDisconnected: v }),
  pushToast: (level, message) =>
    set((s) => ({ toasts: [...s.toasts, { id: ++toastSeq, level, message }] })),
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  openFiltersDialog: () => set({ filtersDialogOpen: true }),
  closeFiltersDialog: () => set({ filtersDialogOpen: false }),
  setFilters: (filters) => set({ filters }),
  clearFilters: () => set({ filters: [] }),
  setBufferLimit: (n) => set((s) => ({
    bufferLimit: n,
    events: n > 0 && s.events.length > n ? s.events.slice(s.events.length - n) : s.events,
  })),
  openGroupAggDialog: () => set({ groupAggDialogOpen: true }),
  closeGroupAggDialog: () => set({ groupAggDialogOpen: false }),
  setGroupAgg: (groupBy, aggregations) => set({ groupBy, aggregations }),
  resetGroupAgg: () => set({ groupBy: [], aggregations: [] }),
}));
