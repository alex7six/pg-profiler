import { useState } from "react";
import { useStore } from "../state/store";
import type { ConnectionInput } from "../types/trace";
import s from "./ConnectionDialog.module.css";

export function ConnectionDialog(): JSX.Element | null {
  const open = useStore((x) => x.connectionDialogOpen);
  const save = useStore((x) => x.saveConnection);
  const close = useStore((x) => x.closeConnectionDialog);
  const existing = useStore((x) => x.connection);

  const [form, setForm] = useState<ConnectionInput>(
    existing ?? { host: "/var/run/postgresql", port: 5432, user: "postgres", password: "", sslmode: "disable" }
  );

  if (!open) return null;

  return (
    <div className={s.backdrop} role="dialog" aria-modal="true">
      <div className={s.modal}>
        <h2 className={s.title}>Connect to PostgreSQL</h2>

        <div className={s.row}>
          <label className={s.label} htmlFor="conn-host">Host</label>
          <input id="conn-host" className={s.input} value={form.host}
                 onChange={(e) => setForm({ ...form, host: e.target.value })} />
        </div>
        <div className={s.row}>
          <label className={s.label} htmlFor="conn-port">Port</label>
          <input id="conn-port" className={s.input} type="number" value={form.port}
                 onChange={(e) => setForm({ ...form, port: Number(e.target.value) })} />
        </div>
        <div className={s.row}>
          <label className={s.label} htmlFor="conn-user">User</label>
          <input id="conn-user" className={s.input} value={form.user}
                 onChange={(e) => setForm({ ...form, user: e.target.value })} />
        </div>
        <div className={s.row}>
          <label className={s.label} htmlFor="conn-pass">Password</label>
          <input id="conn-pass" className={s.input} type="password" value={form.password}
                 onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </div>
        <div className={s.row}>
          <label className={s.label} htmlFor="conn-ssl">SSL mode</label>
          <select id="conn-ssl" className={s.input} value={form.sslmode}
                  onChange={(e) => setForm({ ...form, sslmode: e.target.value as "disable" | "require" })}>
            <option value="disable">disable</option>
            <option value="require">require</option>
          </select>
        </div>

        <div className={s.actions}>
          <button type="button" className={`${s.button} ${s.cancel}`} onClick={close}>Cancel</button>
          <button type="button" className={s.button} onClick={() => save(form)}>Connect</button>
        </div>
      </div>
    </div>
  );
}
