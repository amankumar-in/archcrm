import { EditIcon } from '../../ui/icons';
import { MoneyFiles } from '../../components/MoneyFiles';
// A payment received (Zoho's Payment Received page): its number, what it paid, the receipt, Edit, Delete, Refund of
// money not yet on an invoice, and Email. Payments live on projects or on invoices, so the address carries which.
import { HsRecord } from '../../components/HsRecord';
import { Initials } from '../../components/Initials';
import Button, { IconButton, LinkButton } from '../../ui/Button';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Fragment, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { EmailModal } from '../../components/EmailModal';
import { ErrorNotice, Loading, Panel, useConfirm } from '../../components/common';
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

interface Part { id: string; amount: number; tds: number; bankCharges: number; refunded: number; total: number; invoiceId: string | null; invoiceNumber: string | null }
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
  /** One part for each invoice the money went on, and one for what is on none. */
  parts: Part[];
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
  const [modal, setModal] = useState<'delete' | 'refund' | 'email' | null>(null);
  // Money split over several invoices is changed one part at a time: each has its own limit.
  const [editing, setEditing] = useState<Part | null>(null);
  const [askConfirm, confirmDialog] = useConfirm();
  const [error, setError] = useState<Error | null>(null);
  const q = useQuery({ queryKey: ['receipt', src, id], queryFn: () => api<ReceiptDetail>(`/api/receipts/${src}/${id}`) });
  const due = useQuery({
    queryKey: ['invoice', editing?.invoiceId],
    enabled: Boolean(editing?.invoiceId),
    queryFn: () => api<InvoiceDetail>(`/api/invoices/${editing!.invoiceId}`),
  });
  if (q.isPending) return <Loading />;
  if (!q.data) return <ErrorNotice error={q.error} />;
  const { receipt: r, parts } = q.data;
  const split = parts.length > 1;
  /** What is on no invoice can go back to the client. */
  const free = r.src === 'p' ? parts.find((p) => !p.invoiceId && p.amount > p.refunded) : undefined;
  const label = r.number ?? t.paymentNo;
  const refresh = () => queryClient.invalidateQueries();
  const edit = can('invoices.edit');
  const removeRefund = async (f: Refund) => {
    if (!(await askConfirm({ title: t.removeRefundTitle(f.number), body: t.removeRefundBody, action: t.removeRefund, danger: true }))) return;
    try {
      await api(`/api/refunds/${f.id}`, { method: 'DELETE' });
      await refresh();
    } catch (e) {
      setError(e as Error);
    }
  };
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
            {edit && !split && <Button iconBefore={EditIcon} onClick={() => setEditing(parts[0]!)}>{labels.common.edit}</Button>}
            <MoreActions
              label={labels.common.more}
              items={[
                ...(q.data.emailOn ? [{ label: t.emailReceipt, onClick: () => setModal('email') }] : []),
                ...(edit && free ? [{ label: t.refund, onClick: () => setModal('refund') }] : []),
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
          <ErrorNotice error={error} />
          <Panel title={t.paidInvoice}>
            <ul className="tool-list money-list">
              {parts.map((p) => (
                <li key={p.id} className="tool-row">
                  <span className="tool-main">{p.invoiceId ? <Link to={`/app/invoices/${p.invoiceId}`} className="strong">{p.invoiceNumber ?? t.draftNumber}</Link> : <span className="muted">{t.notOnInvoice}</span>}</span>
                  <span>{inr2(p.total)}</span>
                  {split && edit && <IconButton spacing="compact" appearance="subtle" icon={EditIcon} label={t.editPart(p.invoiceNumber ?? t.notOnInvoice)} onClick={() => setEditing(p)} />}
                </li>
              ))}
            </ul>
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
                  <dd>
                    {`${inr2(f.amount)} · ${[formatFullDate(f.refundedOn), t.modes[f.mode] ?? f.mode, f.reference].filter(Boolean).join(' · ')}`}
                    {edit && <> <button type="button" className="lk" onClick={() => void removeRefund(f)}>{t.removeRefund}</button></>}
                  </dd>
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
      {editing && (!editing.invoiceId || due.data) && (
        <PaymentModal
          own={r.number}
          url={`/api/receipts/${r.src}/${editing.id}`}
          due={editing.invoiceId ? (due.data?.balance ?? 0) + editing.total : editing.total}
          initial={{ amount: String(editing.amount), tds: editing.tds ? String(editing.tds) : '', bankCharges: editing.bankCharges ? String(editing.bankCharges) : '', receivedOn: r.receivedOn, mode: r.mode, reference: r.reference ?? '', depositTo: r.depositTo ?? '', note: r.note ?? '' }}
          onClose={() => setEditing(null)}
          onDone={() => {
            setEditing(null);
            void refresh();
          }}
        />
      )}
      {confirmDialog}
      {modal === 'refund' && free && <RefundModal id={free.id} url={`/api/receipts/p/${free.id}/refund`} left={free.amount - free.refunded} onClose={() => setModal(null)} onDone={refresh} />}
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
  const { receipt: r, parts, firm } = q.data;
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
          <dt>{t.mode}</dt>
          <dd>{t.modes[r.mode] ?? r.mode}</dd>
          {r.reference && (
            <>
              <dt>{labels.payment.reference}</dt>
              <dd>{r.reference}</dd>
            </>
          )}
          {r.invoiceNumber && (
            <>
              <dt>{t.paidInvoice}</dt>
              <dd>
                {parts.length > 1
                  ? parts.map((p) => <span key={p.id} className="receipt-part">{`${p.invoiceNumber ?? t.notOnInvoice}: ${inr2(p.total)}`}</span>)
                  : r.invoiceNumber}
              </dd>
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
