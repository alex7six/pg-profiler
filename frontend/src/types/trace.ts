export type TraceEvent = {
  queryid: number;
  dbid: number;
  userid: number;
  tuplescount: number;
  start_time: number;
  end_time: number;
  total_time: number;
  startup_time: number;
  sys_time: number;
  user_time: number;
  rows: number;
  shared_blks_hit: number;
  shared_blks_read: number;
  shared_blks_written: number;
  shared_blks_dirtied: number;
  local_blks_hit: number;
  local_blks_read: number;
  local_blks_written: number;
  local_blks_dirtied: number;
  blk_read_time: number;
  blk_write_time: number;
  temp_blk_read_time: number;
  temp_blk_write_time: number;
  wal_records: number;
  wal_fpi: number;
  wal_bytes: number;
  jit_functions?: number;
  jit_generation_time?: number;
  jit_optimization_time?: number;
  jit_inlining_time?: number;
  jit_emission_time?: number;
  query: string;
  plan?: unknown;
};

export type ServerMessage =
  | { type: "event"; event: TraceEvent; database_name: string }
  | { type: "status"; state: "running" | "idle"; reason?: string }
  | { type: "error"; code: string; message: string };

export type ConnectionInput = {
  host: string;
  port: number;
  user: string;
  password: string;
  sslmode: "disable" | "require";
};

export type CaptureParams = {
  base: string;
  backend_pid: number | null;
  duration_ms: number;
  query_like: string | null;
  plan: boolean;
  timeout_s: number;
};

export type ClientMessage =
  | { type: "start"; connection: ConnectionInput; params: CaptureParams }
  | { type: "stop" }
  | { type: "clear" };

export function eventKey(e: TraceEvent): string {
  return `${e.queryid}_${e.start_time}`;
}
