import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { StatementCard } from '../../components/Statement';
import { api } from '../../lib/api';
import { labels } from '../../labels';

const t = labels.clientStatement;

interface Statement {
  client: { name: string; gstin: string | null };
  firm: { name: string; legalName: string | null };
  from: string;
  to: string;
  opening: number;
  closing: number;
  /** Bills not paid, and money held for work not billed yet; only when the period runs to today. */
  unpaid?: number;
  advance?: number;
  rows: Array<{ date: string; kind: 'invoice' | 'credit' | 'payment' | 'advance' | 'refund'; ref: string; debit: number; credit: number; balance: number; token: string | null }>;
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
  const refText = (x: Statement['rows'][number]) => (x.kind === 'invoice' ? t.invoiceRef(x.ref) : x.kind === 'credit' ? t.creditNote(x.ref) : x.kind === 'payment' ? t.paymentRef(x.ref) : x.kind === 'refund' ? t.refundRef(x.ref) : x.ref);
  // An advance for one step does not pay another step's bill, so a balance made of both shows both.
  const both = q.data && (q.data.unpaid ?? 0) > 0 && (q.data.advance ?? 0) > 0;
  return (
    <StatementCard
      period={period}
      onPeriod={setPeriod}
      error={q.error}
      party={q.data?.client.name ?? ''}
      issuer={q.data ? [q.data.firm.legalName || q.data.firm.name, q.data.client.gstin && `GSTIN ${q.data.client.gstin}`].filter(Boolean).join(' · ') : ''}
      charged={t.colInvoiced}
      paid={t.colReceived}
      closing={both && q.data!.closing >= 0 ? t.colBalance : q.data && q.data.closing < 0 ? t.inAdvance : t.closing}
      data={q.data && { ...q.data, closing: Math.abs(q.data.closing), parts: both ? [{ label: t.unpaid, amount: q.data.unpaid! }, { label: t.advance, amount: -q.data.advance! }] : undefined, rows: q.data.rows.map((x) => ({ date: x.date, ref: x.token ? <Link to={`/inv/${x.token}`} target="_blank">{refText(x)}</Link> : refText(x), charged: x.debit, paid: x.credit, balance: x.balance })) }}
    />
  );
}
