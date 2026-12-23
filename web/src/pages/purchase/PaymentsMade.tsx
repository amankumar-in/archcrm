import { EditIcon } from '../../ui/icons';
// Payments made to vendors (Zoho Books Payments Made): the list with numbers, a payment's page with Edit and Delete,
// and a printable payment voucher.
import { HsRecord } from '../../components/HsRecord';
import { Initials } from '../../components/Initials';
import { useIsMobile } from '../../shell/use-is-mobile';
import Button, { LinkButton } from '../../ui/Button';
import EmptyState from '@atlaskit/empty-state';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { DataTable } from '../../components/DataTable';
import { ErrorNotice, Loading, Panel, useConfirm } from '../../components/common';
import { PAPER, usePaperTheme } from '../../components/paper';
import {MoreActions } from '../../components/Record';
import { toast } from '../../components/Toast';
import { API_URL } from '../../config';
import { activeWorkspace, api } from '../../lib/api';
import type { InvoiceDetail } from '../../lib/invoices';
import { formatDate, formatFullDate } from '../../lib/leads';
import { inr0, inr2 } from '../../lib/quotations';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { rupeesInWords } from '../quotations/QuotationPrint';
import { PayAnyBill, PayModal } from './BillPages';
import { PaymentsViews, PhoneRows, PurchaseHead } from './parts';

const t = labels.pay;
const modes = labels.quotes.modes as Record<string, string>;

interface MadeRow {
  id: string;
  number: string | null;
  paidOn: string;
  vendorName: string;
  vendorId: string | null;
  billId: string;
  billNumber: string;
  vendorBillNumber: string | null;
  mode: string;
  paidThrough: string | null;
  reference: string | null;
  amount: number;
  tds: number;
  fromCredit: boolean;
}

export function PaymentsMade() {
  const { can } = useSession();
  const isMobile = useIsMobile();
  const [paying, setPaying] = useState(false);
  const q = useQuery({ queryKey: ['payments-made'], queryFn: () => api<{ payments: MadeRow[] }>('/api/payments-made') });
  const rows = q.data?.payments ?? [];
  const how = (p: MadeRow) => (p.fromCredit ? t.paidFromCredit : [modes[p.mode] ?? p.mode, p.paidThrough].filter(Boolean).join(' · '));
  const empty = <EmptyState header={t.noPaymentsMade} />;
  return (
    <>
      <PurchaseHead area="payments" view="payments" actions={can('purchase.edit') && <Button appearance="primary" onClick={() => setPaying(true)}>{t.recordPayment}</Button>} />
      <ErrorNotice error={q.error} />
      <div className="list-panel">
        {q.isPending ? (
          <Loading />
        ) : isMobile ? (
          <>
            <div className="toolbar"><PaymentsViews active="payments" /></div>
            {rows.length === 0 ? (
            empty
          ) : (
            <PhoneRows rows={rows.map((p) => ({ key: p.id, to: `/app/purchase/payments/${p.id}`, title: p.vendorName, meta: [formatDate(p.paidOn), p.fromCredit ? t.paidFromCredit : (modes[p.mode] ?? p.mode), p.vendorBillNumber ?? p.billNumber], amount: inr0(p.amount) }))} />
          )}
          </>
        ) : (
          <DataTable
            id="payments-made"
            toolbar={<PaymentsViews active="payments" />}
            ownViews
            noun={(n) => `${n} ${n === 1 ? 'payment' : 'payments'}`}
            rows={rows}
            rowKey={(p) => p.id}
            rowHref={(p) => `/app/purchase/payments/${p.id}`}
            exportName="payments-made"
            empty={empty}
            columns={[
              { key: 'date', label: t.paidOn, value: (p) => p.paidOn, filter: 'date', render: (p) => formatDate(p.paidOn) },
              { key: 'vendor', label: t.colVendor, fixed: true, value: (p) => p.vendorName, render: (p) => (p.vendorId ? <Link to={`/app/purchase/vendors/${p.vendorId}`} className="strong" onClick={(e) => e.stopPropagation()}>{p.vendorName}</Link> : <span className="strong">{p.vendorName}</span>) },
              { tabletHidden: true, key: 'bill', label: t.colBill, value: (p) => p.billNumber, render: (p) => <Link to={`/app/purchase/bills/${p.billId}`} onClick={(e) => e.stopPropagation()}>{p.vendorBillNumber ?? p.billNumber}</Link> },
              { key: 'mode', label: t.mode, value: (p) => (p.fromCredit ? t.paidFromCredit : (modes[p.mode] ?? p.mode)), render: how },
              { hidden: true, key: 'number', label: t.paymentNo, value: (p) => p.number, render: (p) => p.number ?? '' },
              { hidden: true, key: 'reference', label: t.reference, value: (p) => p.reference, render: (p) => p.reference ?? '' },
              { secondary: true, key: 'tds', label: t.tdsWithheld, align: 'end', value: (p) => p.tds, filter: 'number', render: (p) => (p.tds ? inr0(p.tds) : '') },
              { key: 'amount', label: t.colAmount, align: 'end', value: (p) => p.amount, filter: 'number', render: (p) => <span className="strong">{inr0(p.amount)}</span> },
            ]}
          />
        )}
      </div>
      {paying && <PayAnyBill onClose={() => setPaying(false)} />}
    </>
  );
}

interface MadeDetail {
  payment: { id: string; label: string | null; amount: number; tds: number; paidOn: string; mode: string; paidThrough: string | null; reference: string | null; note: string | null; creditId: string | null; byName: string | null };
  bill: { id: string; number: number; label: string; vendorName: string; vendorId: string | null; vendorBillNumber: string | null; total: number; balance: number };
  paidThrough: string[];
  firm: InvoiceDetail['firm'];
}

export function PaymentMadePage() {
  const { id = '' } = useParams();
  const { can } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [askConfirm, confirmDialog] = useConfirm();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const q = useQuery({ queryKey: ['payment-made', id], queryFn: () => api<MadeDetail>(`/api/payments-made/${id}`) });
  if (q.isPending) return <Loading />;
  if (!q.data) return <ErrorNotice error={q.error} />;
  const { payment: p, bill: b } = q.data;
  const label = p.label ?? t.paymentNo;
  const refresh = () => queryClient.invalidateQueries();
  return (
    <>
      <HsRecord
        back={{ to: '/app/purchase/payments', label: t.paymentsMade }}
        highlight={
          <>
            <span className="hs-avatar">
              <Initials name={b.vendorName} title={false} />
            </span>
            <h1 className="hs-name">{`${label} · ${b.vendorName}`}</h1>
            <span className="hs-line">{[formatFullDate(p.paidOn), inr2(p.amount), modes[p.mode] ?? p.mode].join(' · ')}</span>
          </>
        }
        buttons={[]}
        primary={<span className="quick-actions">
            <LinkButton href={`/app/purchase/payments/${p.id}/print`}>{t.voucher}</LinkButton>
            {!p.creditId && can('purchase.edit') && <Button iconBefore={EditIcon} onClick={() => setEditing(true)}>{labels.common.edit}</Button>}
            <MoreActions
              label={labels.common.more}
              items={[
                can('purchase.delete') && {
                  label: labels.common.delete,
                  onClick: async () => {
                    if (!(await askConfirm({ title: `${labels.common.delete} ${label}?`, body: labels.invoices.deletePaymentConfirm(label), action: labels.common.delete, danger: true }))) return;
                    try {
                      await api(`/api/payments-made/${p.id}`, { method: 'DELETE' });
                      toast(labels.invoices.paymentDeleted);
                      await refresh();
                      navigate(`/app/purchase/bills/${b.id}`);
                    } catch (e) {
                      setError(e as Error);
                    }
                  },
                },
              ]}
            />
          </span>}
        about={null}
        tabs={[]}
        active=""
        onTab={() => undefined}
        main={
          <div className="stack">
      <ErrorNotice error={error} />
          <Panel title={t.againstBill}>
            <ul className="tool-list money-list">
              <li className="tool-row">
                <span className="tool-main">
                  <Link to={`/app/purchase/bills/${b.id}`} className="strong">{b.label}</Link>
                  {b.vendorBillNumber && <span className="muted">{b.vendorBillNumber}</span>}
                </span>
                <span>{inr2(p.amount + p.tds)}</span>
              </li>
            </ul>
          </Panel>
        
          </div>
        }
        right={
          <Panel title={t.onePayment}>
            <dl className="details">
              <dt>{t.paymentNo}</dt>
              <dd className="strong">{label}</dd>
              <dt>{t.colVendor}</dt>
              <dd>{b.vendorId ? <Link to={`/app/purchase/vendors/${b.vendorId}`}>{b.vendorName}</Link> : b.vendorName}</dd>
              <dt>{t.amountPaidLabel}</dt>
              <dd>{inr2(p.amount)}</dd>
              {p.tds > 0 && (
                <>
                  <dt>{t.tdsWithheld}</dt>
                  <dd>{inr2(p.tds)}</dd>
                </>
              )}
              {(p.creditId || p.paidThrough) && (
                <>
                  <dt>{t.colPaidThrough}</dt>
                  <dd>{p.creditId ? t.paidFromCredit : p.paidThrough}</dd>
                </>
              )}
              {p.reference && (
                <>
                  <dt>{t.reference}</dt>
                  <dd>{p.reference}</dd>
                </>
              )}
              {p.byName && (
                <>
                  <dt>{labels.invoices.recordedBy}</dt>
                  <dd>{p.byName}</dd>
                </>
              )}
              {p.note && (
                <>
                  <dt>{labels.common.notes}</dt>
                  <dd className="pre-line">{p.note}</dd>
                </>
              )}
            </dl>
          </Panel>
        }
      />
      {editing && (
        <PayModal
          data={{ bill: { id: b.id, number: b.number }, balance: b.balance + p.amount + p.tds, paidThrough: q.data.paidThrough }}
          edit={{ id: p.id, values: { amount: String(p.amount), tds: p.tds ? String(p.tds) : '', paidOn: p.paidOn, mode: p.mode, paidThrough: p.paidThrough ?? '', reference: p.reference ?? '', note: p.note ?? '' } }}
          onClose={() => setEditing(false)}
          onDone={refresh}
        />
      )}
      {confirmDialog}
    </>
  );
}

/** Printable payment voucher with the amount in words. */
export function PaymentMadePrint() {
  const { id = '' } = useParams();
  usePaperTheme();
  const q = useQuery({ queryKey: ['payment-made', id], queryFn: () => api<MadeDetail>(`/api/payments-made/${id}`) });
  if (q.isPending) return <Loading />;
  if (!q.data) return <ErrorNotice error={q.error} />;
  const { payment: p, bill: b, firm } = q.data;
  return (
    <div className="print-page">
      <div className="print-toolbar">
        <LinkButton href={`/app/purchase/payments/${p.id}`}>{labels.common.back}</LinkButton>
        <Button appearance="primary" onClick={() => window.print()}>{labels.quotes.print}</Button>
      </div>
      <article className="print-sheet" {...PAPER}>
        <header className="print-head">
          <div className="print-firm">
            {firm.hasLogo && <img className="print-logo" src={`${API_URL}/api/workspace/logo?ws=${activeWorkspace.get() ?? ''}`} alt="" />}
            <div>
              <h1 className="print-firm-name">{firm.legalName || firm.name}</h1>
              {firm.branchName && <p>{firm.branchName}</p>}
              <p>{[firm.addressLine, firm.city, firm.pincode].filter(Boolean).join(', ')}</p>
              {firm.gstin && <p>{`GSTIN ${firm.gstin}`}</p>}
            </div>
          </div>
          <div className="print-meta">
            <h2>{t.paymentVoucher}</h2>
            <p>{p.label}</p>
            <p>{formatFullDate(p.paidOn)}</p>
          </div>
        </header>
        <section className="print-to">
          <h3>{t.paidTo}</h3>
          <p className="print-strong">{b.vendorName}</p>
        </section>
        <dl className="receipt-grid">
          <dt>{t.againstBill}</dt>
          <dd>{b.vendorBillNumber ? `${b.label} (${b.vendorBillNumber})` : b.label}</dd>
          <dt>{t.mode}</dt>
          <dd>{[modes[p.mode] ?? p.mode, p.paidThrough].filter(Boolean).join(' · ')}</dd>
          {p.reference && (
            <>
              <dt>{labels.payment.reference}</dt>
              <dd>{p.reference}</dd>
            </>
          )}
          {p.tds > 0 && (
            <>
              <dt>{t.tdsWithheld}</dt>
              <dd>{inr2(p.tds)}</dd>
            </>
          )}
          <dt>{t.amountPaidInWords}</dt>
          <dd>{rupeesInWords(p.amount)}</dd>
        </dl>
        <p className="receipt-amount">{`${t.amountPaidLabel} ${inr2(p.amount)}`}</p>
        <footer className="print-signs">
          <div className="print-sign">
            <p className="print-sign-line">{t.receiverSign}</p>
          </div>
          <div className="print-sign">
            <p>{`For ${firm.legalName || firm.name}`}</p>
            <p className="print-sign-line">{labels.quotes.signature}</p>
          </div>
        </footer>
      </article>
    </div>
  );
}
