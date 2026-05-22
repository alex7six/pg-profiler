/* Mock pg_trace events for the Profiler demo.
   Fields match the real pg_trace output shape (see trace_file.txt). */

const DB_BY_OID = {
  707533240: "erp_v",
  16384:     "postgres",
  73849:     "do_tantor",
  73921:     "test2",
  82014:     "uh_tantor",
  100327:    "bsp",
};
const DBID_LIST = Object.keys(DB_BY_OID).map(Number);

const USER_BY_OID = {
  10:    "postgres",
  16400: "tantor_app",
  16523: "reporter",
};

const SAMPLE_QUERIES = [
  { q: "SELECT u.id, u.email, u.created_at FROM auth.users u WHERE u.tenant_id = $1 AND u.status = 'active' ORDER BY u.created_at DESC LIMIT 50",
    qid: -7025147245623779448, rows: 50,        tuples: 50.0,       tt: 73.4   },
  { q: "UPDATE billing.invoices SET paid_at = NOW(), status = 'paid' WHERE id = ANY($1::uuid[]) RETURNING id, amount_cents",
    qid:  3192847291045382711, rows: 1244,      tuples: 1244.0,     tt: 152.8  },
  { q: "WITH agg AS (SELECT date_trunc('hour', occurred_at) AS bucket, count(*) AS c FROM events.click_stream WHERE occurred_at >= NOW() - INTERVAL '24 hours' GROUP BY 1) SELECT * FROM agg ORDER BY bucket",
    qid: -4582013498267481922, rows: 24,        tuples: 1872341.0,  tt: 825.1  },
  { q: "INSERT INTO audit.activity_log (actor_id, action, payload, occurred_at) VALUES ($1, $2, $3::jsonb, NOW())",
    qid:  8901234567890123456, rows: 1,         tuples: 1.0,        tt: 12.7   },
  { q: "SELECT count(*) FROM pg_stat_activity WHERE state = 'active' AND query NOT LIKE '%pg_stat%'",
    qid:  1029384756102938475, rows: 1,         tuples: 47.0,       tt: 4.2    },
  { q: "SELECT o.id, o.total_cents, c.email FROM commerce.orders o JOIN commerce.customers c ON c.id = o.customer_id WHERE o.created_at > $1",
    qid: -2387461029384756102, rows: 2814,      tuples: 2814.0,     tt: 363.5  },
  { q: "DELETE FROM sessions.token WHERE expires_at < NOW()",
    qid:  5829374561029384756, rows: 18204,     tuples: 18204.0,    tt: 696.0  },
  { q: "SELECT pg_size_pretty(pg_database_size(current_database()))",
    qid:  6749281039485762019, rows: 1,         tuples: 1.0,        tt: 2.1    },
  { q: "VACUUM (ANALYZE, VERBOSE) public._extensions_restruct",
    qid:  9182736455647382910, rows: 0,         tuples: 0.0,        tt: 1342.7 },
  { q: "SELECT t1.product_id, t1.qty, t2.name FROM warehouse.stock t1 JOIN catalog.products t2 ON t2.id = t1.product_id WHERE t1.qty < t1.reorder_at",
    qid: -8273645102938475610, rows: 47,        tuples: 47.0,       tt: 89.6   },
  { q: "SELECT * FROM _AccumRg51156 T1 WHERE T1._Fld2488 = 0 AND T1._Period BETWEEN $1 AND $2 AND T1._Active = TRUE",
    qid: -7025147245623779448, rows: 2548864,   tuples: 2548864.0,  tt: 19489.6 },
  { q: "BEGIN; SET LOCAL statement_timeout = '30s';",
    qid:  4039281736455647382, rows: 0,         tuples: 0.0,        tt: 0.8    },
  { q: "COMMIT",
    qid:  5849372615403928175, rows: 0,         tuples: 0.0,        tt: 0.4    },
  { q: "SELECT relname, n_live_tup, n_dead_tup FROM pg_stat_user_tables ORDER BY n_dead_tup DESC LIMIT 20",
    qid:  3847261039485762014, rows: 20,        tuples: 412.0,      tt: 18.9   },
  { q: "REFRESH MATERIALIZED VIEW CONCURRENTLY reports.mv_user_growth",
    qid: -9182736455647382911, rows: 0,         tuples: 184729.0,   tt: 1024.3 },
  { q: "SELECT id, payload->>'event' AS event FROM events.queue WHERE processed_at IS NULL LIMIT 100 FOR UPDATE SKIP LOCKED",
    qid:  7263948571029384756, rows: 100,       tuples: 100.0,      tt: 234.5  },
  { q: "UPDATE warehouse.stock SET qty = qty - $1 WHERE product_id = $2 AND qty >= $1",
    qid: -5736291048273645102, rows: 1,         tuples: 1.0,        tt: 14.2   },
  { q: "SELECT pg_advisory_lock(hashtext($1))",
    qid:  2918374650192837465, rows: 1,         tuples: 1.0,        tt: 1.6    },
];

function pad(n, w = 2) { return String(n).padStart(w, "0"); }

/* Format epoch ms → "YYYY-MM-DD HH:MM:SS.mmm" (UTC) */
function fmtTs(ms) {
  const d = new Date(ms);
  return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate()) +
    " " + pad(d.getUTCHours()) + ":" + pad(d.getUTCMinutes()) + ":" + pad(d.getUTCSeconds()) +
    "." + pad(d.getUTCMilliseconds(), 3);
}

function fmtMs(x)    { return (Math.round(x * 1000) / 1000).toLocaleString("en-US", { minimumFractionDigits: x < 10 ? 3 : 1 }); }
function fmtInt(x)   { return Number(x).toLocaleString("en-US"); }
function fmtBytes(b) {
  if (b === 0) return "0 B";
  const u = ["B", "KB", "MB", "GB"];
  let i = 0; let v = b;
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
  return v.toFixed(v < 10 ? 2 : 1) + " " + u[i];
}

/* Build realistic pg_trace events */
function makeRows(n) {
  const rows = [];
  let t = new Date("2024-12-20 13:54:55.811Z").getTime();
  for (let i = 0; i < n; i++) {
    t += 90 + Math.floor(Math.random() * 240);
    const sample = SAMPLE_QUERIES[i % SAMPLE_QUERIES.length];
    const dbid = DBID_LIST[i % DBID_LIST.length];
    const total = sample.tt;
    const startup = total > 100 ? +(total * 0.18).toFixed(3) : 0;
    const sys = +(total * 0.12).toFixed(0);
    const usr = +(total * 0.78).toFixed(0);
    const sharedHit  = Math.floor(total * 2.3);
    const sharedRead = Math.max(0, Math.floor(total * 8.3) - 6);
    rows.push({
      id: i + 1,
      queryid: sample.qid,
      dbid: dbid,
      userid: i % 7 === 0 ? 16523 : (i % 3 === 0 ? 10 : 16400),
      tuplescount: sample.tuples,
      start_time: t,
      end_time: t + Math.round(total),
      total_time: total,
      startup_time: startup,
      sys_time: sys,
      user_time: usr,
      rows: sample.rows,
      shared_blks_hit: sharedHit,
      shared_blks_read: sharedRead,
      shared_blks_written: 0,
      shared_blks_dirtied: Math.max(0, Math.floor(total / 40)),
      local_blks_hit: 0,
      local_blks_read: 0,
      local_blks_written: 0,
      local_blks_dirtied: 0,
      blk_read_time: total > 300 ? +(total * 0.04).toFixed(2) : 0,
      blk_write_time: 0,
      temp_blk_read_time: 0,
      temp_blk_write_time: 0,
      wal_records: sample.q.match(/^(INSERT|UPDATE|DELETE)/i) ? Math.floor(sample.rows * 1.2) : 0,
      wal_fpi:     sample.q.match(/^(INSERT|UPDATE|DELETE)/i) ? Math.floor(sample.rows / 8)  : 0,
      wal_bytes:   sample.q.match(/^(INSERT|UPDATE|DELETE)/i) ? sample.rows * 64             : 0,
      query: sample.q,
      // Tensor archive UUIDs from the Habr article — slow query and fast query
      _tensor_archive: i === 10
        ? "d239368075e1314f25daf562a6b49af6:0:2024-12-20"
        : "fbe7433f2459fc6ec8042d729b24e971:0:2024-12-20",
    });
  }
  return rows;
}

const ROWS = makeRows(18);

/* Display helpers used by the table */
function rowDisplay(r) {
  return {
    timestamp:     fmtTs(r.start_time),
    database_name: DB_BY_OID[r.dbid] || ("oid:" + r.dbid),
    rows:          fmtInt(r.rows),
    duration:      r.total_time, // raw ms; cell formatter colors it
    statement:     r.query,
  };
}

/* Details grouped into sections — mirrors pg_trace event fields exactly,
   plus 2 resolved virtuals (database_name from dbid, user_name from userid). */
function detailsFor(r) {
  return [
    {
      title: "Identity",
      rows: [
        ["queryid",        String(r.queryid)],
        ["dbid",           String(r.dbid) + "  →  " + (DB_BY_OID[r.dbid] || "unknown")],
        ["userid",         String(r.userid) + "  →  " + (USER_BY_OID[r.userid] || "unknown")],
      ],
    },
    {
      title: "Time",
      rows: [
        ["start_time",     String(r.start_time) + "  ·  " + fmtTs(r.start_time)],
        ["end_time",       String(r.end_time)   + "  ·  " + fmtTs(r.end_time)],
        ["total_time",     fmtMs(r.total_time)   + " ms"],
        ["startup_time",   fmtMs(r.startup_time) + " ms"],
        ["sys_time",       fmtMs(r.sys_time)     + " ms"],
        ["user_time",      fmtMs(r.user_time)    + " ms"],
      ],
    },
    {
      title: "Rows",
      rows: [
        ["rows",           fmtInt(r.rows)],
        ["tuplescount",    fmtInt(r.tuplescount)],
      ],
    },
    {
      title: "Shared buffers",
      rows: [
        ["shared_blks_hit",     fmtInt(r.shared_blks_hit)],
        ["shared_blks_read",    fmtInt(r.shared_blks_read)],
        ["shared_blks_written", fmtInt(r.shared_blks_written)],
        ["shared_blks_dirtied", fmtInt(r.shared_blks_dirtied)],
      ],
    },
    {
      title: "Local buffers",
      rows: [
        ["local_blks_hit",     fmtInt(r.local_blks_hit)],
        ["local_blks_read",    fmtInt(r.local_blks_read)],
        ["local_blks_written", fmtInt(r.local_blks_written)],
        ["local_blks_dirtied", fmtInt(r.local_blks_dirtied)],
      ],
    },
    {
      title: "I/O time",
      rows: [
        ["blk_read_time",      fmtMs(r.blk_read_time)      + " ms"],
        ["blk_write_time",     fmtMs(r.blk_write_time)     + " ms"],
        ["temp_blk_read_time", fmtMs(r.temp_blk_read_time) + " ms"],
        ["temp_blk_write_time",fmtMs(r.temp_blk_write_time)+ " ms"],
      ],
    },
    {
      title: "WAL",
      rows: [
        ["wal_records", fmtInt(r.wal_records)],
        ["wal_fpi",     fmtInt(r.wal_fpi)],
        ["wal_bytes",   fmtBytes(r.wal_bytes) + "  (" + fmtInt(r.wal_bytes) + ")"],
      ],
    },
    {
      title: "Query",
      rows: [
        ["query", r.query],
      ],
    },
  ];
}

/* Plan text for the Query Plan tab. In production this is whatever pg_trace
   returned in the `plan` field — when pg_trace.plan_format='json' that's a
   pretty-printed JSON object; we render the first ~80 lines of an
   illustrative JSON-formatted plan. */
const PLAN_TEXT_SAMPLE = `{
  "Plan": {
    "Node Type": "Sort",
    "Parallel Aware": false,
    "Startup Cost": 571588.29,
    "Total Cost": 572650.89,
    "Plan Rows": 1062603,
    "Plan Width": 209,
    "Actual Startup Time": 16580.085,
    "Actual Total Time": 17227.054,
    "Actual Rows": 2548864,
    "Actual Loops": 1,
    "Sort Key": [
      "t1._fld51157rref",
      "t1._fld51160rref",
      "t1._fld51158rref",
      "t1._period"
    ],
    "Sort Method": "quicksort",
    "Sort Space Used": 379726,
    "Sort Space Type": "Memory",
    "Plans": [
      {
        "Node Type": "Append",
        "Parent Relationship": "Outer",
        "Startup Cost": 433615.86,
        "Total Cost": 463954.9,
        "Plan Rows": 1062603,
        "Actual Total Time": 10174.079,
        "Actual Rows": 2548864,
        "Plans": [
          {
            "Node Type": "Aggregate",
            "Strategy": "Hashed",
            "Startup Cost": 433615.86,
            "Total Cost": 452489.20,
            "Plan Rows": 1048519,
            "Actual Total Time": 9982.279,
            "Actual Rows": 2532461,
            "Group Key": [
              "t1._period",
              "t1._recordertref",
              "t1._recorderrref"
            ],
            "HashAgg Batches": 1,
            "Peak Memory Usage": 2826257,
            "Plans": [
              {
                "Node Type": "Index Scan",
                "Index Name": "_accumrg51156_4",
                "Relation Name": "_accumrg51156",
                "Schema": "public",
                "Alias": "t1",
                "Startup Cost": 0.22,
                "Total Cost": 407885.48,
                "Plan Rows": 2573038,
                "Actual Total Time": 2271.981,
                "Actual Rows": 2788796,
                "Index Cond": "((t1._fld2488 = '0'::numeric) AND (t1._period >= '2022-01-01'::timestamp))",
                "Rows Removed by Filter": 6
              }
            ]
          }
        ]
      }
    ]
  },
  "Settings": {
    "work_mem": "378MB",
    "effective_cache_size": "279GB",
    "random_page_cost": "1.1"
  },
  "Query Identifier": -7025147245623779448
}`;

window.PROFILER_DATA = {
  ROWS,
  rowDisplay,
  detailsFor,
  PLAN_TEXT_SAMPLE,
  DB_BY_OID,
  USER_BY_OID,
  fmtTs, fmtMs, fmtInt, fmtBytes,
};
