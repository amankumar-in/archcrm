import Button from '../../ui/Button';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { ErrorNotice, Panel } from '../../components/common';
import { SelectField } from '../../components/fields';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/leads';
import { inr2, inrSigned } from '../../lib/quotations';
import { labels } from '../../labels';

const t = labels.clientStatement;

interface Statement {
  client: { name: string; gstin: string | null };
  firm: { name: string; legalName: string | null };
  from: string;
  to: string;
  opening: number;
  closing: number;
  rows: Array<{ date: string; kind: 'invoice' | 'credit' | 'payment' | 'advance'; ref: string; debit: number; credit: number; balance: number; token: string | null }>;
}

function range(key: string, today: string) {
  const [y, m] = today.split('-').map(Number) as [number, number];
  const fy = m >= 4 ? y : y - 1;
  if (key === 'lastFy') return { from: `${fy - 1}-04-01`, to: `${fy}-03-31` };
  if (key === 'month') return { from: `${today.slice(0, 7)}-01`, to: today };
  if (key === 'quarter') return { from: new Date(Date.parse(`${today}T00:00:00Z`) - 90 * 86_400_000).toISOString().slice(0, 10), to: today };
  return { from: `${fy}-04-01`, to: today };
}

/** A client's statement (Zoho Books' customer statement), on the contact's Money tab, ready to print. */
export function ClientStatement({ contactId }: { contactId: string }) {
  const [today] = useState(() => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10));
  const [period, setPeriod] = useState('fy');
  const r = range(period, today);
  const q = useQuery({ queryKey: ['client-statement', contactId, r.from, r.to], queryFn: () => api<Statement>(`/api/contacts/${contactId}/statement?from=${r.from}&to=${r.to}`) });
  const refText = (x: Statement['rows'][number]) => (x.kind === 'invoice' ? t.invoiceRef(x.ref) : x.kind === 'credit' ? t.creditNote(x.ref) : x.kind === 'payment' ? t.paymentRef(x.ref) : x.ref);
  return (
    <Panel
      title={t.heading}
      actions={
        <span className="quick-actions no-print">
          <SelectField id="cs-period" label={t.period} options={Object.entries(t.periods).map(([key, label]) => ({ key, label }))} value={period} onChange={(v) => setPeriod(v ?? 'fy')} />
          <Button onClick={() => window.print()}>{t.print}</Button>
        </span>
      }
    >
      <ErrorNotice error={q.error} />
      {q.data && (
        <div className="stack-sm print-area">
          <p className="print-only"><strong>{t.title(q.data.client.name)}</strong></p>
          <p className="print-only">{`${q.data.firm.legalName || q.data.firm.name} · ${t.from(formatDate(q.data.from), formatDate(q.data.to))}${q.data.client.gstin ? ` · GSTIN ${q.data.client.gstin}` : ''}`}</p>
          <div className="rate-matrix-wrap">
            <table className="budget-table">
              <thead>
                <tr>
                  <th scope="col">{t.colDate}</th>
                  <th scope="col">{t.colTransaction}</th>
                  <th scope="col" className="num">{t.colInvoiced}</th>
                  <th scope="col" className="num">{t.colReceived}</th>
                  <th scope="col" className="num">{t.colBalance}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>{formatDate(q.data.from)}</td>
                  <th scope="row">{t.opening}</th>
                  <td />
                  <td />
                  <td className="num">{inrSigned(q.data.opening)}</td>
                </tr>
                {q.data.rows.map((x, i) => (
                  <tr key={i}>
                    <td>{formatDate(x.date)}</td>
                    <td>{x.token ? <Link to={`/inv/${x.token}`} target="_blank">{refText(x)}</Link> : refText(x)}</td>
                    <td className="num">{x.debit ? inr2(x.debit) : ''}</td>
                    <td className="num">{x.credit ? inr2(x.credit) : ''}</td>
                    <td className="num">{inrSigned(x.balance)}</td>
                  </tr>
                ))}
                <tr>
                  <td />
                  <th scope="row" className="strong">{q.data.closing < 0 ? t.inAdvance : t.closing}</th>
                  <td />
                  <td />
                  <td className="num strong">{inrSigned(Math.abs(q.data.closing))}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Panel>
  );
}
