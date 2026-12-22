import { MoneyFiles } from '../../components/MoneyFiles';
// A payment received (Zoho's Payment Received page): its number, what it paid, the receipt, Edit, Delete, Refund of
// money not yet on an invoice, and Email. Payments live on projects or on invoices, so the address carries which.
import { HsRecord } from '../../components/HsRecord';
import { Initials } from '../../components/Initials';
import Button, { LinkButton } from '../../ui/Button';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Fragment, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { EmailModal } from '../../components/EmailModal';
import { ErrorNotice, Loading, Panel } from '../../components/common';
import {MoreActions } from '../../components/Record';
import { toast } from '../../components/Toast';
import { PAPER, usePaperTheme } from '../../components/paper';
import { API_URL } from '../../config';
import { activeWorkspace, api } from '../../lib/api';
import type { InvoiceDetail } from '../../lib/invoices';
import { formatFullDate } from '../../lib/leads';
import { inr2 } from '../../lib/quotations';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { rupeesInWords } from '../quotations/QuotationPrint';
import { RefundModal } from './InvoiceMore';
import type { Refund } from '../../lib/projects';
import { PaymentModal } from './InvoicePages';

const t = labels.invoices;

interface ReceiptDetail {
  receipt: {
    src: 'p' | 'i';
    id: string;
    number: string | null;
    amount: number;
    tds: number;
    bankCharges: number;
    receivedOn: string;
    mode: string;
    reference: string | null;
    depositTo: string | null;
    note: string | null;
    refunded: number;
    clientName: string;
    invoiceId: string | null;
    invoiceNumber: string | null;
    projectId: string | null;
    projectName: string | null;
    byName: string | null;
  };
  refunds?: Refund[];
  parts: Array<{ id: string; total: number; invoiceId: string | null; invoiceNumber: string | null }>;
  history: Array<{ id: string; text: string; at: string; byName: string | null }>;
  firm: InvoiceDetail['firm'];
  emailOn: boolean;
}

const receiptHref = (src: string, id: string) => `/app/invoices/payments/${src}/${id}`;

export function ReceiptPage() {
  const { src = '', id = '' } = useParams();
  const { can, workspace } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [modal, setModal] = useState<'edit' | 'delete' | 'refund' | 'email' | null>(null);
  const q = useQuery({ queryKey: ['receipt', src, id], queryFn: () => api<ReceiptDetail>(`/api/receipts/${src}/${id}`) });
  const due = useQuery({
    queryKey: ['invoice', q.data?.receipt.invoiceId],
    enabled: Boolean(q.data?.receipt.invoiceId),
    queryFn: () => api<InvoiceDetail>(`/api/invoices/${q.data!.receipt.invoiceId}`),
  });
  if (q.isPending) return <Loading />;
  if (!q.data) return <ErrorNotice error={q.error} />;
  const { receipt: r, parts } = q.data;
  const total = r.amount + r.tds + r.bankCharges;
  const label = r.number ?? t.paymentNo;
  const refresh = () => queryClient.invalidateQueries();
  const edit = can('invoices.edit');
  return (
    <>
      <HsRecord
        back={{ to: '/app/invoices/payments', label: t.sections.payments }}
        highlight={
          <>
            <span className="hs-avatar">
              <Initials name={r.clientName} title={false} />
            </span>
            <h1 className="hs-name">{`${label} · ${r.clientName}`}</h1>
            <span className="hs-line">{[formatFullDate(r.receivedOn), t.modes[r.mode] ?? r.mode, r.reference].filter(Boolean).join(' · ')}</span>
          </>
        }
        buttons={[]}
        primary={<span className="quick-actions">
            <LinkButton href={`${receiptHref(r.src, r.id)}/print`}>{t.receipt}</LinkButton>
            {edit && <Button onClick={() => setModal('edit')}>{labels.common.edit}</Button>}
            <MoreActions
              label={labels.common.more}
              items={[
                ...(q.data.emailOn ? [{ label: t.emailReceipt, onClick: () => setModal('email') }] : []),
                ...(edit && r.src === 'p' && !r.invoiceId && r.amount > r.refunded ? [{ label: t.refund, onClick: () => setModal('refund') }] : []),
                ...(edit ? [{ label: t.deletePayment, onClick: () => setModal('delete') }] : []),
              ]}
            />
          </span>}
        about={null}
        tabs={[]}
        active=""
        onTab={() => undefined}
        main={
          <div className="stack">
          <Panel title={t.paidInvoice}>
            {r.invoiceId ? (
              <ul className="tool-list money-list">
                {(parts.length > 1 ? parts : [{ id: r.id, total, invoiceId: r.invoiceId, invoiceNumber: r.invoiceNumber }]).map((p) => (
                  <li key={p.id} className="tool-row">
                    <span className="tool-main">{p.invoiceId ? <Link to={`/app/invoices/${p.invoiceId}`} className="strong">{p.invoiceNumber ?? t.draftNumber}</Link> : <span className="muted">{t.notOnInvoice}</span>}</span>
                    <span>{inr2(p.total)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">{t.notOnInvoice}</p>
            )}
            {q.data.history.length > 0 && (
              <ul className="tool-list">
                {q.data.history.map((h) => (
                  <li key={h.id} className="tool-row">
                    <span className="tool-main">
                      <span>{h.text}</span>
                      <span className="muted">{[h.byName, formatFullDate(h.at)].filter(Boolean).join(' · ')}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        
          {(src === 'p' || src === 'i') && <MoneyFiles type={src === 'p' ? 'project_payment' : 'invoice_payment'} id={r.id} />}
          </div>
        }
        right={
          <Panel title={t.paymentTypes[r.invoiceId ? 'invoice' : 'advance'] ?? t.paymentNo}>
            <dl className="details">
              <dt>{t.amountReceived}</dt>
              <dd>{inr2(r.amount)}</dd>
              {r.tds > 0 && (
                <>
                  <dt>{t.tdsDeducted}</dt>
                  <dd>{inr2(r.tds)}</dd>
                </>
              )}
              {r.bankCharges > 0 && (
                <>
                  <dt>{t.bankChargesShort}</dt>
                  <dd>{inr2(r.bankCharges)}</dd>
                </>
              )}
              {(q.data.refunds ?? []).map((f) => (
                <Fragment key={f.id}>
                  <dt>{`${t.refundedLabel} ${f.number}`}</dt>
                  <dd>{`${inr2(f.amount)} · ${[formatFullDate(f.refundedOn), t.modes[f.mode] ?? f.mode, f.reference].filter(Boolean).join(' · ')}`}</dd>
                </Fragment>
              ))}
              {r.depositTo && (
                <>
                  <dt>{t.depositTo}</dt>
                  <dd>{r.depositTo}</dd>
                </>
              )}
              {r.projectName && r.projectId && (
                <>
                  <dt>{t.project}</dt>
                  <dd>
                    <Link to={`/app/projects/${r.projectId}`}>{r.projectName}</Link>
                  </dd>
                </>
              )}
              {r.byName && (
                <>
                  <dt>{t.recordedBy}</dt>
                  <dd>{r.byName}</dd>
                </>
              )}
              {r.note && (
                <>
                  <dt>{labels.common.notes}</dt>
                  <dd className="pre-line">{r.note}</dd>
                </>
              )}
            </dl>
          </Panel>
        }
      />
      {modal === 'edit' && (
        <PaymentModal
          title={t.editPayment}
          own={r.number}
          url={`/api/receipts/${r.src}/${r.id}`}
          method="PUT"
          due={r.invoiceId ? (due.data?.balance ?? 0) + total : total}
          initial={{ amount: String(r.amount), tds: r.tds ? String(r.tds) : '', bankCharges: r.bankCharges ? String(r.bankCharges) : '', receivedOn: r.receivedOn, mode: r.mode, reference: r.reference ?? '', depositTo: r.depositTo ?? '' }}
          onClose={() => setModal(null)}
          onDone={() => {
            setModal(null);
            toast(t.paymentSaved);
            void refresh();
          }}
        />
      )}
      {modal === 'refund' && <RefundModal id={r.id} url={`/api/receipts/p/${r.id}/refund`} left={r.amount - r.refunded} onClose={() => setModal(null)} onDone={refresh} />}
      {modal === 'email' && <EmailModal url={`/api/receipts/${r.src}/${r.id}/email`} title={t.emailReceipt} to={null} subject={t.receiptSubject(label, workspace?.legalName || workspace?.name || '')} message={t.receiptMessage(r.clientName)} note={t.receiptEmailNote} onClose={() => setModal(null)} />}
      {modal === 'delete' && (
        <ModalDialog onClose={() => setModal(null)} width="small">
          <ModalHeader>
            <ModalTitle appearance="danger">{t.deletePayment}</ModalTitle>
          </ModalHeader>
          <ModalBody>
            <p>{t.deletePaymentConfirm(label)}</p>
          </ModalBody>
          <ModalFooter>
            <Button appearance="subtle" onClick={() => setModal(null)}>{labels.common.cancel}</Button>
            <Button
              appearance="danger"
              onClick={async () => {
                await api(`/api/receipts/${r.src}/${r.id}`, { method: 'DELETE' });
                toast(t.paymentDeleted);
                await refresh();
                navigate(r.invoiceId ? `/app/invoices/${r.invoiceId}` : '/app/invoices/payments');
              }}
            >
              {labels.common.delete}
            </Button>
          </ModalFooter>
        </ModalDialog>
      )}
    </>
  );
}

/** Printable payment receipt with the amount in words (Zoho's Payment Receipt). */
export function ReceiptPrint() {
  const { src = '', id = '' } = useParams();
  usePaperTheme();
  const q = useQuery({ queryKey: ['receipt', src, id], queryFn: () => api<ReceiptDetail>(`/api/receipts/${src}/${id}`) });
  if (q.isPending) return <Loading />;
  if (!q.data) return <ErrorNotice error={q.error} />;
  const { receipt: r, firm } = q.data;
  const total = r.amount + r.tds + r.bankCharges;
  return (
    <div className="print-page">
      <div className="print-toolbar">
        <LinkButton href={receiptHref(r.src, r.id)}>{labels.common.back}</LinkButton>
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
            <h2>{t.receiptTitle}</h2>
            <p>{r.number}</p>
            <p>{formatFullDate(r.receivedOn)}</p>
          </div>
        </header>
        <section className="print-to">
          <h3>{t.receivedFrom}</h3>
          <p className="print-strong">{r.clientName}</p>
        </section>
        <dl className="receipt-grid">
          <dt>{t.receivedOn}</dt>
          <dd>{formatFullDate(r.receivedOn)}</dd>
          <dt>{t.mode}</dt>
          <dd>{t.modes[r.mode] ?? r.mode}</dd>
          {r.reference && (
            <>
              <dt>{t.reference}</dt>
              <dd>{r.reference}</dd>
            </>
          )}
          {r.invoiceNumber && (
            <>
              <dt>{t.paidInvoice}</dt>
              <dd>{r.invoiceNumber}</dd>
            </>
          )}
          {r.tds > 0 && (
            <>
              <dt>{t.tdsDeducted}</dt>
              <dd>{inr2(r.tds)}</dd>
            </>
          )}
          {r.bankCharges > 0 && (
            <>
              <dt>{t.bankChargesShort}</dt>
              <dd>{inr2(r.bankCharges)}</dd>
            </>
          )}
          {total !== r.amount && (
            <>
              <dt>{t.totalApplied}</dt>
              <dd>{inr2(total)}</dd>
            </>
          )}
          <dt>{t.amountInWords}</dt>
          <dd>{rupeesInWords(r.amount)}</dd>
        </dl>
        <p className="receipt-amount">{`${t.amountReceived} ${inr2(r.amount)}`}</p>
        <footer className="print-signs">
          <div className="print-sign" />
          <div className="print-sign">
            <p>{`For ${firm.legalName || firm.name}`}</p>
            <p className="print-sign-line">{labels.quotes.signature}</p>
          </div>
        </footer>
      </article>
    </div>
  );
}
