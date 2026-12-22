// Everything waiting for my approval, in one list (Zoho CRM's Approval tab): deals entering a stage, quotations,
// purchase orders, invoices and expenses. Each opens its record, where it is approved or sent back.
import Lozenge from '../../components/Lozenge';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { ErrorNotice, Loading } from '../../components/common';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/leads';
import { inr2 } from '../../lib/quotations';
import { labels } from '../../labels';

const t = labels.approvals;

interface ApprovalItem {
  kind: 'deal' | 'quotation' | 'order' | 'invoice' | 'expense' | 'automation';
  id: string;
  number: number | null;
  title: string;
  detail: string | null;
  amount: number | null;
  byName: string | null;
  at: string;
  link: string;
}

const prefix = { deal: 'D', quotation: 'Q', order: 'PO', invoice: '', expense: 'EXP', automation: '' } as const;

export const useApprovals = () => useQuery({ queryKey: ['approvals'], queryFn: () => api<{ approvals: ApprovalItem[] }>('/api/approvals') });

export function ApprovalsList() {
  const q = useApprovals();
  const list = q.data?.approvals ?? [];
  if (q.isPending) return <Loading />;
  return (
    <section className="panel" aria-label={t.title}>
      <ErrorNotice error={q.error} />
      {!q.error && list.length === 0 && <p className="muted">{t.none}</p>}
      <ul className="hw-list">
        {list.map((x) => (
          <li key={`${x.kind}-${x.id}`} className="hw-row">
            <Lozenge>{t.kinds[x.kind]}</Lozenge>
            <span className="hw-main">
              <span className="cell-main">{[x.number != null && prefix[x.kind] ? `${prefix[x.kind]}-${String(x.number).padStart(4, '0')}` : null, x.title].filter(Boolean).join(' ')}</span>
              <span className="cell-sub">{[x.detail ? (x.kind === 'automation' ? x.detail : t.toStage(x.detail)) : null, x.amount ? inr2(x.amount) : null, x.byName ? t.by(x.byName) : null, formatDateTime(x.at)].filter(Boolean).join(' · ')}</span>
            </span>
            <Link to={x.link} className="hw-action">{t.review}</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
