import type { ReactNode } from "react";
import type { StoredEvent } from "../../state/store";
import s from "./Inspector.module.css";

function humanBytes(n: number): string {
  const units = ["B", "KiB", "MiB", "GiB"];
  let v = n, i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  return `${v.toFixed(i === 0 ? 0 : 2)} ${units[i]}`;
}

function row(name: string, value: ReactNode) {
  return (
    <div className={s.fieldRow} key={name}>
      <span className={s.fieldName}>{name}</span>
      <span className={s.fieldValue}>{value}</span>
    </div>
  );
}

export function DetailsTab({ e }: { e: StoredEvent }): JSX.Element {
  return (
    <div>
      <section className={s.section}>
        <h3 className={s.sectionTitle}>Identity</h3>
        {row("queryid", String(e.queryid))}
        {row("dbid", `${e.dbid} (${e.database_name})`)}
        {row("userid", String(e.userid))}
      </section>
      <section className={s.section}>
        <h3 className={s.sectionTitle}>Time</h3>
        {row("start_time", `${e.start_time} (${new Date(e.start_time).toISOString()})`)}
        {row("end_time",   `${e.end_time} (${new Date(e.end_time).toISOString()})`)}
        {row("total_time",   `${e.total_time} ms`)}
        {row("startup_time", `${e.startup_time} ms`)}
        {row("sys_time",     `${e.sys_time} ms`)}
        {row("user_time",    `${e.user_time} ms`)}
      </section>
      <section className={s.section}>
        <h3 className={s.sectionTitle}>Rows</h3>
        {row("rows",         String(e.rows))}
        {row("tuplescount",  String(e.tuplescount))}
      </section>
      <section className={s.section}>
        <h3 className={s.sectionTitle}>Shared buffers</h3>
        {row("hit",     String(e.shared_blks_hit))}
        {row("read",    String(e.shared_blks_read))}
        {row("written", String(e.shared_blks_written))}
        {row("dirtied", String(e.shared_blks_dirtied))}
      </section>
      <section className={s.section}>
        <h3 className={s.sectionTitle}>Local buffers</h3>
        {row("hit",     String(e.local_blks_hit))}
        {row("read",    String(e.local_blks_read))}
        {row("written", String(e.local_blks_written))}
        {row("dirtied", String(e.local_blks_dirtied))}
      </section>
      <section className={s.section}>
        <h3 className={s.sectionTitle}>I/O time</h3>
        {row("blk_read_time",       `${e.blk_read_time} ms`)}
        {row("blk_write_time",      `${e.blk_write_time} ms`)}
        {row("temp_blk_read_time",  `${e.temp_blk_read_time} ms`)}
        {row("temp_blk_write_time", `${e.temp_blk_write_time} ms`)}
      </section>
      <section className={s.section}>
        <h3 className={s.sectionTitle}>WAL</h3>
        {row("wal_records", String(e.wal_records))}
        {row("wal_fpi",     String(e.wal_fpi))}
        {row("wal_bytes",   `${e.wal_bytes} (${humanBytes(e.wal_bytes)})`)}
      </section>
      <section className={s.section}>
        <h3 className={s.sectionTitle}>Query</h3>
        <div className={s.queryWrap}>{e.query}</div>
      </section>
    </div>
  );
}
