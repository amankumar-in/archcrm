import type { ReactNode } from 'react';
import { Link } from 'react-router';
import Lozenge from './Lozenge';

export interface RowData { key: string; to: string; title: string; detail?: Array<string | null | undefined | false>; status?: string; tone?: 'success' | 'inprogress' | 'removed' | 'moved' | 'new' | 'default'; amount?: string }
function Rows({ rows }: { rows: RowData[] }) {
  return (
    <ul className="go-list">
      {rows.map((x) => (
        <li key={x.key}>
          <Link className="go-row" to={x.to}>
            <span className="item-main">
              {/* The state belongs to the name. At the end of the row it would sit where buttons are. */}
              <span className="go-name">
                <span className="item-title">{x.title}</span>
                {x.status && <Lozenge appearance={x.tone ?? 'default'}>{x.status}</Lozenge>}
              </span>
              <span className="item-detail">{(x.detail ?? []).filter(Boolean).join(' · ')}</span>
            </span>
            {x.amount && <span className="go-amount">{x.amount}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** A section's card on a record: the records of one kind, with the button that adds one. */
export function RowsCard({ title, rows, empty, action }: { title: string; rows: RowData[]; empty: string; action?: ReactNode }) {
  return (
    <section className="card next-card">
      <div className="hstack">
        <h2 className="card-title fill">{title}</h2>
        {action}
      </div>
      {rows.length ? <Rows rows={rows} /> : <p className="muted">{empty}</p>}
    </section>
  );
}
