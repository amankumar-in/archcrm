import type { ReactNode } from 'react';
import { labels } from '../labels';
import { formatDate } from '../lib/leads';
import { inr2, inrSigned } from '../lib/quotations';
import Button from '../ui/Button';
import { TextSelect } from './TextSelect';
import { ErrorNotice } from './common';

const t = labels.clientStatement;

export interface StatementRow {
  date: string;
  ref: ReactNode;
  /** What was invoiced or billed, and what was paid against it. */
  charged: number;
  paid: number;
  balance: number;
}

/** A statement of account, the same for a client and a vendor: opening balance, each transaction, closing balance. */
export function StatementCard({ period, onPeriod, error, data, party, issuer, charged, paid, closing }: {
  period: string;
  onPeriod: (v: string) => void;
  error: Error | null;
  data?: { from: string; to: string; opening: number; closing: number; rows: StatementRow[]; /** What the closing balance is made of, when it is more than one thing. */ parts?: Array<{ label: string; amount: number }> };
  /** Printed only: whose statement it is, and who issues it. */
  party: string;
  issuer: string;
  charged: string;
  paid: string;
  closing: string;
}) {
  return (
    <section className="card next-card print-area">
      <div className="hstack">
        <h2 className="card-title no-print">{t.heading}</h2>
        <span className="fill no-print">
          <TextSelect label={t.period} options={Object.entries(t.periods).map(([key, label]) => ({ key, label }))} value={period} onChange={onPeriod} />
        </span>
        <span className="no-print"><Button spacing="compact" onClick={() => window.print()}>{t.print}</Button></span>
      </div>
      <ErrorNotice error={error} />
      {data && (
        <>
          <div className="print-only">
            <strong>{t.title(party)}</strong>
            <p>{`${issuer} · ${t.from(formatDate(data.from), formatDate(data.to))}`}</p>
          </div>
          <table className="budget-table st-table">
            <thead>
              <tr>
                <th scope="col">{t.colDate}</th>
                <th scope="col">{t.colTransaction}</th>
                <th scope="col" className="num">{charged}</th>
                <th scope="col" className="num">{paid}</th>
                <th scope="col" className="num">{t.colBalance}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="st-date">{formatDate(data.from)}</td>
                <th scope="row" className="st-what">{t.opening}</th>
                <td colSpan={2} />
                <td className="num st-total">{inrSigned(data.opening)}</td>
              </tr>
              {data.rows.map((x, i) => (
                <tr key={i}>
                  <td className="st-date">{formatDate(x.date)}</td>
                  <td className="st-what">{x.ref}</td>
                  <td className="num st-charged" data-label={charged}>{x.charged ? inr2(x.charged) : ''}</td>
                  <td className="num st-paid" data-label={paid}>{x.paid ? (x.paid < 0 ? inrSigned(x.paid) : inr2(x.paid)) : ''}</td>
                  <td className="num st-balance" data-label={t.colBalance}>{inrSigned(x.balance)}</td>
                </tr>
              ))}
              {data.parts?.map((x) => (
                <tr key={x.label}>
                  <td className="st-date" />
                  <th scope="row" className="st-what">{x.label}</th>
                  <td colSpan={2} />
                  <td className="num st-total">{inrSigned(x.amount)}</td>
                </tr>
              ))}
              <tr>
                <td className="st-date" />
                <th scope="row" className="strong st-what">{closing}</th>
                <td colSpan={2} />
                <td className="num strong st-total">{inrSigned(data.closing)}</td>
              </tr>
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}
