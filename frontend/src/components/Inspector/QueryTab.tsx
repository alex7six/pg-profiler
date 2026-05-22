import type { StoredEvent } from "../../state/store";
import s from "./Inspector.module.css";

export function QueryTab({ e }: { e: StoredEvent }): JSX.Element {
  return <div className={s.queryWrap}>{e.query}</div>;
}
