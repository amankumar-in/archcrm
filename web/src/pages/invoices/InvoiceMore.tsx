import { MoneyFiles } from '../../components/MoneyFiles';
import { PortalThread, type PortalMessage } from '../../components/PortalThread';
// The rest of the sales money screens (Zoho Books Sales): section tabs; Payments Received with customer advances,
// refunds and a printable receipt; recurring invoices (list, profile, editor); the approval and advances banners and
// the GST e-invoice panel on an invoice; invoice settings; and the client portal page.
import { HsRecord } from '../../components/HsRecord';
import { Initials } from '../../components/Initials';
import Button, { LinkButton } from '@atlaskit/button/new';
import { Checkbox } from '@atlaskit/checkbox';
import EmptyState from '@atlaskit/empty-state';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import SectionMessage, { SectionMessageAction } from '@atlaskit/section-message';
import Textfield from '@atlaskit/textfield';
import { AsyncSelect } from '@atlaskit/select';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import Lozenge from '../../components/Lozenge';
import { DataTable } from '../../components/DataTable';
import { toast } from '../../components/Toast';
import { ViewPicker } from '../../components/ViewPicker';
import { ItemTable } from '../../components/ItemTable';
import { ErrorNotice, Loading, PageHeader, Panel } from '../../components/common';
import { MoneyField, SelectField, TextAreaField, TextField } from '../../components/fields';
import {MoreActions } from '../../components/Record';
import { API_URL } from '../../config';
import { activeWorkspace, api } from '../../lib/api';
import type { InvoiceDetail } from '../../lib/invoices';
import { formatDate, formatFullDate } from '../../lib/leads';
import { allGstRates } from '../../lib/quote-math';
import { inr2 } from '../../lib/quotations';
import { labels } from '../../labels';
import { PAPER, usePaperTheme } from '../../components/paper';
import { useSession } from '../../session/SessionProvider';
import { useFirmTypes } from '../auth/fields';
import { rupeesInWords } from '../quotations/QuotationPrint';

const t = labels.invoices;
const todayIst = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
const num = (s: string) => Number(String(s).replace(/,/g, '')) || 0;
const modeOptions = Object.entries(t.modes).map(([key, label]) => ({ key, label }));

type Section = 'invoices' | 'payments' | 'recurring' | 'ageing';
const sectionPath: Record<Section, string> = { invoices: '/app/invoices', payments: '/app/invoices/payments', recurring: '/app/invoices/recurring', ageing: '/app/invoices/ageing' };

/** Tabs across the sales money screens (Zoho's Sales group: Invoices, Payments Received, Recurring Invoices). */
export function InvoiceSections({ active }: { active: Section }) {
  return (
    <nav className="stage-tabs" aria-label={t.title}>
      {(Object.keys(sectionPath) as Section[]).map((k) => (
        <Link key={k} to={sectionPath[k]} className={`stage-tab${active === k ? ' is-active' : ''}`} aria-current={active === k ? 'page' : undefined}>
          {t.sections[k]}
        </Link>
      ))}
    </nav>
  );
}

// ---------- Payments received ----------

interface PaymentRow {
  id: string;
  src: 'p' | 'i' | 'a';
  number: string | null;
  type: string;
  date: string;
  reference: string | null;
  clientName: string;
  invoiceNumber: string | null;
  invoiceId: string | null;
  mode: string;
  amount: number;
  unused: number;
}

export function PaymentsReceived() {
  const [params, setParams] = useSearchParams();
  const { can } = useSession();
  const queryClient = useQueryClient();
  const view = params.get('view') ?? 'all';
  const [adding, setAdding] = useState(false);
  const [receiving, setReceiving] = useState(false);
  const q = useQuery({ queryKey: ['payments-received', view], queryFn: () => api<{ payments: PaymentRow[]; total: number }>(`/api/payments-received?view=${view}`) });
  return (
    <>
      <PageHeader crumbs={[{ label: labels.invoices.module, to: '/app/invoices' }]} title={t.sections.payments} description={t.paymentsIntro} actions={
          can('invoices.edit') && (
            <span className="quick-actions">
              <Button onClick={() => setAdding(true)}>{t.recordAdvance}</Button>
              <Button appearance="primary" onClick={() => setReceiving(true)}>{t.receivePayment}</Button>
            </span>
          )
        } />
      <InvoiceSections active="payments" />
      <ErrorNotice error={q.error} />
      <div className="list-panel">
        {q.isPending ? (
          <Loading />
        ) : (
          <DataTable
            id="payments-received"
            noun={(n) => `${n} ${n === 1 ? 'payment' : 'payments'}`}
            rows={q.data?.payments ?? []}
            rowKey={(p) => `${p.type}-${p.id}`}
            rowHref={(p) => (p.src === 'a' ? `/app/invoices/advances/${p.id}` : `/app/invoices/payments/${p.src}/${p.id}`)}
            exportName="payments-received"
            toolbar={<ViewPicker label={t.sections.payments} views={Object.keys(t.paymentViews).map((key) => ({ key, label: t.paymentViews[key] ?? key }))} active={view} onChange={(k) => setParams(k === 'all' ? {} : { view: k })} />}
            empty={<EmptyState header={t.noPaymentsYet} description={t.paymentsIntro} />}
            columns={[
              { key: 'date', label: t.col.date, value: (p) => p.date, filter: 'date', render: (p) => formatDate(p.date) },
              { key: 'number', label: t.paymentNo, value: (p) => p.number, render: (p) => <span className="strong">{p.number ?? '—'}</span> },
              { tabletHidden: true, key: 'type', label: t.colType, value: (p) => t.paymentTypes[p.type], render: (p) => t.paymentTypes[p.type] ?? p.type },
              { key: 'client', label: t.col.client, value: (p) => p.clientName, render: (p) => <span className="strong">{p.clientName}</span> },
              { tabletHidden: true, key: 'invoice', label: t.col.number, value: (p) => p.invoiceNumber, render: (p) => (p.invoiceId ? <Link to={`/app/invoices/${p.invoiceId}`}>{p.invoiceNumber ?? t.draftNumber}</Link> : '—') },
              { secondary: true, key: 'reference', label: t.colReference, value: (p) => p.reference, render: (p) => p.reference ?? '—' },
              { secondary: true, key: 'mode', label: t.mode, value: (p) => t.modes[p.mode] ?? p.mode, render: (p) => t.modes[p.mode] ?? p.mode },
              { key: 'amount', label: t.col.amount, align: 'end', value: (p) => p.amount, filter: 'number', render: (p) => <span className="strong">{inr2(p.amount)}</span> },
              { key: 'unused', label: t.colUnused, align: 'end', value: (p) => p.unused, filter: 'number', render: (p) => (p.unused > 0.005 ? <span className="strong">{inr2(p.unused)}</span> : '—') },
            ]}
          />
        )}
      </div>
      {adding && <AdvanceModal onClose={() => setAdding(false)} onDone={() => queryClient.invalidateQueries({ queryKey: ['payments-received'] })} />}
      {receiving && <ReceivePaymentModal onClose={() => setReceiving(false)} onDone={() => queryClient.invalidateQueries({ queryKey: ['payments-received'] })} />}
    </>
  );
}

interface OpenInvoice {
  id: string;
  number: string;
  invoiceDate: string;
  dueDate: string | null;
  due: number;
  projectId: string | null;
}

/** Oldest-first split of an amount over open invoices (whole rupees on project invoices), as the server does it. */
function autoSplit(amount: number, open: OpenInvoice[]) {
  let left = amount;
  const out: Record<string, string> = {};
  for (const o of open) {
    let a = Math.round(Math.min(Math.max(left, 0), o.due) * 100) / 100;
    if (o.projectId) a = Math.floor(a);
    out[o.id] = a > 0 ? String(a) : '';
    left = Math.round((left - a) * 100) / 100;
  }
  return out;
}

/** One payment across a client's invoices (Zoho Books' Record Payment): oldest first unless split by hand; the rest is an advance. */
function ReceivePaymentModal({ onClose, onDone }: { onClose: () => void; onDone: () => Promise<unknown> }) {
  const [client, setClient] = useState<{ value: string; label: string } | null>(null);
  const [v, setV] = useState({ amount: '', receivedOn: todayIst(), mode: 'upi', reference: '', depositTo: '' });
  const [split, setSplit] = useState<Record<string, string>>({});
  const [byHand, setByHand] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const open = useQuery({ queryKey: ['open-invoices', client?.value], enabled: !!client, queryFn: () => api<{ invoices: OpenInvoice[] }>(`/api/contacts/${client?.value}/open-invoices`) });
  const invoices = open.data?.invoices ?? [];
  const shown = byHand ? split : autoSplit(num(v.amount), invoices);
  const applied = Math.round(invoices.reduce((s, o) => s + num(shown[o.id] ?? ''), 0) * 100) / 100;
  const extra = Math.round((num(v.amount) - applied) * 100) / 100;
  return (
    <ModalDialog onClose={onClose} width="large">
      <ModalHeader>
        <ModalTitle>{t.receiveTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <p className="muted">{t.receiveIntro}</p>
          <div className="field">
            <label htmlFor="rcv-client" className="field-legend">{t.receiveClient}</label>
            <AsyncSelect
              inputId="rcv-client"
              cacheOptions
              defaultOptions
              loadOptions={async (s: string) => (await api<{ contacts: Array<{ id: string; name: string; company: string | null }> }>(`/api/contacts?pageSize=20&q=${encodeURIComponent(s)}`)).contacts.map((c) => ({ value: c.id, label: c.company ? `${c.company} (${c.name})` : c.name }))}
              value={client as never}
              onChange={(o) => {
                setClient(o as typeof client);
                setByHand(false);
              }}
              menuPosition="fixed"
              menuPortalTarget={document.body}
              classNamePrefix="modal-select"
            />
          </div>
          <div className="form-grid">
            <TextField id="rcv-amt" label={t.amount} required inputMode="decimal" value={v.amount} onChange={(amount) => setV({ ...v, amount })} />
            <TextField id="rcv-date" label={t.receivedOn} type="date" value={v.receivedOn} onChange={(receivedOn) => setV({ ...v, receivedOn })} />
            <SelectField id="rcv-mode" label={t.mode} options={modeOptions} value={v.mode} onChange={(mode) => setV({ ...v, mode: mode ?? 'upi' })} />
            <TextField id="rcv-ref" label={t.reference} value={v.reference} onChange={(reference) => setV({ ...v, reference })} />
            <TextField id="rcv-dep" label={t.depositTo} value={v.depositTo} onChange={(depositTo) => setV({ ...v, depositTo })} />
          </div>
          {client && open.data && invoices.length === 0 && <p className="muted">{t.receiveNone}</p>}
          {invoices.length > 0 && (
            <div className="rate-matrix-wrap">
              <table className="budget-table is-aligned">
                <thead>
                  <tr>
                    <th scope="col">{t.receiveCol.invoice}</th>
                    <th scope="col">{t.receiveCol.date}</th>
                    <th scope="col" className="num">{t.receiveCol.due}</th>
                    <th scope="col" className="num">{t.receiveCol.pay}</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((o) => (
                    <tr key={o.id}>
                      <th scope="row">{o.number}</th>
                      <td>{formatDate(o.dueDate ?? o.invoiceDate)}</td>
                      <td className="num">{inr2(o.due)}</td>
                      <td className="num">
                        <Textfield
                          aria-label={`${t.receiveCol.pay} ${o.number}`}
                          inputMode="decimal"
                          value={shown[o.id] ?? ''}
                          onChange={(e) => {
                            setSplit({ ...shown, [o.id]: e.currentTarget.value });
                            setByHand(true);
                          }}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {num(v.amount) > 0 && (
            <p className={extra < -0.005 ? 'text-danger' : 'muted'}>
              {extra < -0.005 ? t.receiveOver(inr2(-extra)) : [t.receiveApplied(inr2(applied)), extra > 0.005 ? t.receiveExtra(inr2(extra)) : ''].filter(Boolean).join(' · ')}
            </p>
          )}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="primary"
          isLoading={busy}
          isDisabled={!client || !num(v.amount) || extra < -0.005}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await api('/api/payments/receive', {
                method: 'POST',
                json: { contactId: client?.value, amount: num(v.amount), receivedOn: v.receivedOn, mode: v.mode, reference: v.reference || null, depositTo: v.depositTo || null, allocations: invoices.map((o) => ({ invoiceId: o.id, amount: num(shown[o.id] ?? '') })) },
              });
              await onDone();
              toast(t.receiveDone);
              onClose();
            } catch (e) {
              setError(e as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          {labels.common.save}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

function AdvanceModal({ onClose, onDone }: { onClose: () => void; onDone: () => Promise<unknown> }) {
  const [client, setClient] = useState<{ value: string; label: string } | null>(null);
  const [v, setV] = useState({ amount: '', receivedOn: todayIst(), mode: 'upi', reference: '', depositTo: '', description: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{t.advanceTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <div className="field">
            <label htmlFor="adv-client" className="field-legend">{t.client}</label>
            <AsyncSelect
              inputId="adv-client"
              cacheOptions
              defaultOptions
              loadOptions={async (s: string) => (await api<{ contacts: Array<{ id: string; name: string; company: string | null }> }>(`/api/contacts?pageSize=20&q=${encodeURIComponent(s)}`)).contacts.map((c) => ({ value: c.id, label: c.company ? `${c.company} (${c.name})` : c.name }))}
              value={client as never}
              onChange={(o) => setClient(o as typeof client)}
              menuPosition="fixed"
              menuPortalTarget={document.body}
              classNamePrefix="modal-select"
            />
          </div>
          <TextField id="adv-amt" label={t.amount} required inputMode="decimal" value={v.amount} onChange={(amount) => setV({ ...v, amount })} />
          <TextField id="adv-date" label={t.receivedOn} type="date" value={v.receivedOn} onChange={(receivedOn) => setV({ ...v, receivedOn })} />
          <SelectField id="adv-mode" label={t.mode} options={modeOptions} value={v.mode} onChange={(mode) => setV({ ...v, mode: mode ?? 'upi' })} />
          <TextField id="adv-ref" label={t.reference} value={v.reference} onChange={(reference) => setV({ ...v, reference })} />
          <TextField id="adv-dep" label={t.depositTo} value={v.depositTo} onChange={(depositTo) => setV({ ...v, depositTo })} />
          <TextAreaField id="adv-for" label={t.advanceFor} value={v.description} onChange={(description) => setV({ ...v, description })} rows={2} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="primary"
          isLoading={busy}
          isDisabled={!client || !num(v.amount)}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await api('/api/customer-advances', { method: 'POST', json: { contactId: client?.value, amount: num(v.amount), receivedOn: v.receivedOn, mode: v.mode, reference: v.reference || null, depositTo: v.depositTo || null, description: v.description || null } });
              await onDone();
              onClose();
            } catch (e) {
              setError(e as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          {labels.common.save}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

interface AdvanceDetail {
  advance: { id: string; number: string; clientName: string; receivedOn: string; amount: number; mode: string; reference: string | null; depositTo: string | null; description: string | null; refunded: number; retainerId: string | null };
  used: Array<{ amount: number; receivedOn: string; invoiceId: string; number: string | null }>;
  balance: number;
  firm: InvoiceDetail['firm'];
}

/** One advance or retainer payment: what is left, where it was used, refund, and the receipt (Zoho's Payment Receipt). */
export function AdvancePage() {
  const { id = '' } = useParams();
  const { can } = useSession();
  const queryClient = useQueryClient();
  const [refunding, setRefunding] = useState(false);
  const q = useQuery({ queryKey: ['advance', id], queryFn: () => api<AdvanceDetail>(`/api/customer-advances/${id}`) });
  if (q.isPending) return <Loading />;
  if (!q.data) return <ErrorNotice error={q.error} />;
  const d = q.data;
  return (
    <>
      <HsRecord
        back={{ to: '/app/invoices/payments', label: t.sections.payments }}
        highlight={
          <>
            <span className="hs-avatar">
              <Initials name={d.advance.clientName} title={false} />
            </span>
            <h1 className="hs-name">{`${d.advance.number} · ${d.advance.clientName}`}</h1>
            <span className="hs-line">{[formatFullDate(d.advance.receivedOn), inr2(d.advance.amount), t.modes[d.advance.mode] ?? d.advance.mode].join(' · ')}</span>
          </>
        }
        buttons={[]}
        primary={<span className="quick-actions">
            <LinkButton href={`/app/invoices/advances/${d.advance.id}/print`}>{t.receipt}</LinkButton>
            {d.balance > 0 && can('invoices.edit') && <Button onClick={() => setRefunding(true)}>{t.refund}</Button>}
          </span>}
        about={null}
        tabs={[]}
        active=""
        onTab={() => undefined}
        main={
          <div className="stack">
          <Panel title={t.usedOn}>
            {d.used.length === 0 ? (
              <p className="muted">—</p>
            ) : (
              <ul className="tool-list money-list">
                {d.used.map((u) => (
                  <li key={`${u.invoiceId}-${u.receivedOn}-${u.amount}`} className="tool-row">
                    <span className="tool-main">
                      <Link to={`/app/invoices/${u.invoiceId}`} className="strong">{u.number ?? t.draftNumber}</Link>
                      <span className="muted">{formatDate(u.receivedOn)}</span>
                    </span>
                    <span>{inr2(Number(u.amount))}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <MoneyFiles type="advance" id={d.advance.id} />
          </div>
        }
        right={
          <Panel title={t.paymentTypes[d.advance.retainerId ? 'retainer' : 'advance']}>
            <dl className="details">
              <dt>{t.amountReceived}</dt>
              <dd>{inr2(d.advance.amount)}</dd>
              <dt>{t.colUnused}</dt>
              <dd className="strong">{inr2(d.balance)}</dd>
              {d.advance.refunded > 0 && (
                <>
                  <dt>{t.refund}</dt>
                  <dd>{inr2(d.advance.refunded)}</dd>
                </>
              )}
              {d.advance.description && (
                <>
                  <dt>{t.advanceFor}</dt>
                  <dd>{d.advance.description}</dd>
                </>
              )}
            </dl>
          </Panel>
        }
      />
      {refunding && <RefundModal id={d.advance.id} left={d.balance} onClose={() => setRefunding(false)} onDone={() => queryClient.invalidateQueries({ queryKey: ['advance'] })} />}
    </>
  );
}

export function RefundModal({ id, url, left, onClose, onDone }: { id: string; url?: string; left: number; onClose: () => void; onDone: () => Promise<unknown> }) {
  const [v, setV] = useState({ amount: String(left), refundedOn: todayIst(), mode: 'neft', reference: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{t.refundTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <MoneyField id="rf-amt" label={t.refundAmount} required value={v.amount} onChange={(amount) => setV({ ...v, amount })} hint={`${t.refundable}: ${inr2(left)}`} />
          <TextField id="rf-on" label={t.refundedOn} type="date" value={v.refundedOn} onChange={(refundedOn) => setV({ ...v, refundedOn })} />
          <SelectField id="rf-mode" label={t.mode} options={modeOptions} value={v.mode} onChange={(mode) => setV({ ...v, mode: mode ?? 'neft' })} />
          <TextField id="rf-ref" label={t.reference} value={v.reference} onChange={(reference) => setV({ ...v, reference })} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="primary"
          isLoading={busy}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await api(url ?? `/api/customer-advances/${id}/refund`, { method: 'POST', json: { amount: num(v.amount), refundedOn: v.refundedOn, mode: v.mode, reference: v.reference || null } });
              toast(t.refunded(inr2(num(v.amount))));
              await onDone();
              onClose();
            } catch (e) {
              setError(e as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          {t.refund}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

/** Printable payment receipt for an advance or a retainer payment, with the amount in words. */
export function AdvanceReceipt() {
  const { id = '' } = useParams();
  usePaperTheme();
  const q = useQuery({ queryKey: ['advance', id], queryFn: () => api<AdvanceDetail>(`/api/customer-advances/${id}`) });
  if (q.isPending) return <Loading />;
  if (!q.data) return <ErrorNotice error={q.error} />;
  const { advance: a, firm } = q.data;
  return (
    <div className="print-page">
      <div className="print-toolbar">
        <LinkButton href={`/app/invoices/advances/${a.id}`}>{labels.common.back}</LinkButton>
        <Button appearance="primary" onClick={() => window.print()}>{labels.quotes.print}</Button>
      </div>
      <article className="print-sheet" {...PAPER}>
        <header className="print-head">
          <div className="print-firm">
            {firm.hasLogo && <img className="print-logo" src={`${API_URL}/api/workspace/logo?ws=${activeWorkspace.get() ?? ''}`} alt="" />}
            <div>
              <h1 className="print-firm-name">{firm.legalName || firm.name}</h1>
              <p>{[firm.addressLine, firm.city, firm.pincode].filter(Boolean).join(', ')}</p>
              {firm.gstin && <p>{`GSTIN ${firm.gstin}`}</p>}
            </div>
          </div>
          <div className="print-meta">
            <h2>{t.receiptTitle}</h2>
            <p>{a.number}</p>
            <p>{formatFullDate(a.receivedOn)}</p>
          </div>
        </header>
        <section className="print-to">
          <h3>{t.receivedFrom}</h3>
          <p className="print-strong">{a.clientName}</p>
          {a.description && <p>{a.description}</p>}
        </section>
        <dl className="receipt-grid">
          <dt>{t.receivedOn}</dt>
          <dd>{formatFullDate(a.receivedOn)}</dd>
          <dt>{t.mode}</dt>
          <dd>{t.modes[a.mode] ?? a.mode}</dd>
          <dt>{t.reference}</dt>
          <dd>{a.reference ?? '—'}</dd>
          <dt>{t.amountInWords}</dt>
          <dd>{rupeesInWords(a.amount)}</dd>
        </dl>
        <p className="receipt-amount">{`${t.amountReceived} ${inr2(a.amount)}`}</p>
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

// ---------- On the invoice page ----------

/** Waiting for approval: owners approve (it is numbered and issued) or send it back with a reason. */
export function ApprovalBanner({ data, onChange }: { data: InvoiceDetail; onChange: () => Promise<unknown> }) {
  const { role, workspace } = useSession();
  const [reason, setReason] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  if (data.invoice.status !== 'pending_approval') return null;
  const isOwner = role?.key === 'owner';
  const decide = async (decision: 'approve' | 'reject') => {
    setError(null);
    try {
      await api(`/api/invoices/${data.invoice.id}/approval`, { method: 'POST', json: { decision, reason: reason || null } });
      setReason(null);
      await onChange();
    } catch (e) {
      setError(e as Error);
    }
  };
  return (
    <>
      <ErrorNotice error={error} />
      <SectionMessage
        appearance="warning"
        title={t.pendingTitle}
        actions={isOwner ? [<SectionMessageAction key="a" onClick={() => void decide('approve')}>{t.approve}</SectionMessageAction>, <SectionMessageAction key="r" onClick={() => setReason('')}>{t.reject}</SectionMessageAction>] : []}
      >
        <p>{t.pendingBody(inr2(workspace?.invoiceApprovalLimit ?? 0))}</p>
      </SectionMessage>
      {reason !== null && (
        <ModalDialog onClose={() => setReason(null)} width="small">
          <ModalHeader>
            <ModalTitle>{t.reject}</ModalTitle>
          </ModalHeader>
          <ModalBody>
            <TextAreaField id="inv-reject" label={t.rejectReason} required value={reason} onChange={setReason} />
          </ModalBody>
          <ModalFooter>
            <Button appearance="subtle" onClick={() => setReason(null)}>{labels.common.cancel}</Button>
            <Button appearance="primary" onClick={() => void decide('reject')}>{t.reject}</Button>
          </ModalFooter>
        </ModalDialog>
      )}
    </>
  );
}

/** "Advances available" on an unpaid invoice, with a dialog to use them (Zoho's Credits/Retainers Available). */
export function AdvancesBanner({ data, onChange }: { data: InvoiceDetail; onChange: () => Promise<unknown> }) {
  const inv = data.invoice;
  const open = (inv.kind === 'tax' || inv.kind === 'debit_note') && (inv.status === 'issued' || inv.status === 'partly_paid');
  const q = useQuery({ queryKey: ['invoice-advances', inv.id], queryFn: () => api<{ advances: Array<{ id: string; number: string; receivedOn: string; balance: number; retainer: boolean; description: string | null }> }>(`/api/invoices/${inv.id}/advances`), enabled: open });
  const [use, setUse] = useState<Record<string, string> | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const list = q.data?.advances ?? [];
  if (!open || !list.length || data.balance <= 0) return null;
  const total = list.reduce((s, a) => s + a.balance, 0);
  const applied = Object.values(use ?? {}).reduce((s, x) => s + num(x), 0);
  return (
    <>
      <SectionMessage appearance="information" title={t.advancesTitle(inr2(total))} actions={[<SectionMessageAction key="u" onClick={() => setUse({})}>{t.useAdvances}</SectionMessageAction>]}>
        <p>{t.advancesBody}</p>
      </SectionMessage>
      {use && (
        <ModalDialog onClose={() => setUse(null)} width="medium">
          <ModalHeader>
            <ModalTitle>{t.useAdvancesTitle}</ModalTitle>
          </ModalHeader>
          <ModalBody>
            <div className="stack">
              <ErrorNotice error={error} />
              <p>{`${t.balance} ${inr2(data.balance)}`}</p>
              <ul className="tool-list">
                {list.map((a) => (
                  <li key={a.id} className="tool-row">
                    <span className="tool-main">
                      <span className="strong">{`${a.number}${a.retainer ? ` · ${t.paymentTypes.retainer}` : ''}`}</span>
                      <span className="muted">{[formatDate(a.receivedOn), `${t.colUnused} ${inr2(a.balance)}`, a.description].filter(Boolean).join(' · ')}</span>
                    </span>
                    <span className="credit-use">
                      <Textfield aria-label={`${t.amountToUse} ${a.number}`} inputMode="decimal" value={use[a.id] ?? ''} onChange={(e) => setUse({ ...use, [a.id]: e.currentTarget.value })} isCompact />
                    </span>
                    <Button
                      spacing="compact"
                      onClick={() => {
                        const others = Object.entries(use).filter(([k]) => k !== a.id).reduce((s, [, x]) => s + num(x), 0);
                        setUse({ ...use, [a.id]: String(Math.max(0, Math.min(a.balance, Math.round((data.balance - others) * 100) / 100))) });
                      }}
                    >
                      {t.useAll}
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          </ModalBody>
          <ModalFooter>
            <Button appearance="subtle" onClick={() => setUse(null)}>{labels.common.cancel}</Button>
            <Button
              appearance="primary"
              isDisabled={applied <= 0}
              onClick={async () => {
                setError(null);
                try {
                  await api(`/api/invoices/${inv.id}/apply-advances`, { method: 'POST', json: { lines: Object.entries(use).filter(([, x]) => num(x) > 0).map(([advanceId, x]) => ({ advanceId, amount: num(x) })) } });
                  setUse(null);
                  await q.refetch();
                  await onChange();
                } catch (e) {
                  setError(e as Error);
                }
              }}
            >
              {t.useAdvances}
            </Button>
          </ModalFooter>
        </ModalDialog>
      )}
    </>
  );
}

/** GST e-invoice on an issued tax invoice or credit note: JSON for the IRP, then the IRN, ack and signed QR. */
export function EinvoicePanel({ data, onChange }: { data: InvoiceDetail; onChange: () => Promise<unknown> }) {
  const { can } = useSession();
  const inv = data.invoice;
  const [entering, setEntering] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  if ((inv.kind !== 'tax' && inv.kind !== 'credit_note' && inv.kind !== 'debit_note') || inv.status === 'draft' || inv.status === 'void' || inv.status === 'pending_approval' || !data.firm.gstin) return null;
  const live = inv.irn && !inv.irnCancelledAt;
  return (
    <Panel title={t.einvoice}>
      <div className="stack-sm">
        <ErrorNotice error={error} />
        {live ? (
          <dl className="details">
            <dt>IRN</dt>
            <dd className="cell-clip">{inv.irn}</dd>
            <dt>{t.ackNo}</dt>
            <dd>{inv.irnAckNo}</dd>
            <dt>{t.ackDate}</dt>
            <dd>{inv.irnAckDate ? formatFullDate(inv.irnAckDate.slice(0, 10)) : '—'}</dd>
          </dl>
        ) : (
          <p className="muted">{inv.irnCancelledAt ? t.irnCancelled : t.einvoiceNone}</p>
        )}
        {!live && <p className="muted">{t.einvoiceHow}</p>}
        <span className="quick-actions">
          <Button
            onClick={async () => {
              setError(null);
              try {
                const res = await fetch(`${API_URL}/api/invoices/einvoice.json?ids=${inv.id}`, { credentials: 'include', headers: { 'x-workspace-id': activeWorkspace.get() ?? '' } });
                if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { message?: string }).message ?? 'Download failed');
                const blob = await res.blob();
                const a = document.createElement('a');
                a.href = URL.createObjectURL(blob);
                a.download = `einvoice-${(inv.number ?? 'invoice').replace(/\//g, '-')}.json`;
                a.click();
                URL.revokeObjectURL(a.href);
              } catch (e) {
                setError(e as Error);
              }
            }}
          >
            {t.downloadJson}
          </Button>
          {can('invoices.edit') && !live && <Button onClick={() => setEntering(true)}>{t.enterIrn}</Button>}
          {can('invoices.edit') && live && (
            <Button
              appearance="subtle"
              onClick={async () => {
                setError(null);
                try {
                  await api(`/api/invoices/${inv.id}/irn`, { method: 'PUT', json: { cancel: true } });
                  await onChange();
                } catch (e) {
                  setError(e as Error);
                }
              }}
            >
              {t.cancelIrn}
            </Button>
          )}
        </span>
      </div>
      {entering && <IrnModal id={inv.id} onClose={() => setEntering(false)} onDone={onChange} />}
    </Panel>
  );
}

function IrnModal({ id, onClose, onDone }: { id: string; onClose: () => void; onDone: () => Promise<unknown> }) {
  const [v, setV] = useState({ irn: '', ackNo: '', ackDate: '', signedQr: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  return (
    <ModalDialog onClose={onClose} width="medium">
      <ModalHeader>
        <ModalTitle>{t.enterIrn}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <TextField id="irn" label={t.irnLabel} required value={v.irn} onChange={(irn) => setV({ ...v, irn: irn.trim() })} />
          <TextField id="irn-ack" label={t.ackNoLabel} required inputMode="numeric" value={v.ackNo} onChange={(ackNo) => setV({ ...v, ackNo })} />
          <TextField id="irn-date" label={t.ackDateLabel} value={v.ackDate} onChange={(ackDate) => setV({ ...v, ackDate })} hint="2026-12-21 14:35" />
          <TextAreaField id="irn-qr" label={t.signedQrLabel} required value={v.signedQr} onChange={(signedQr) => setV({ ...v, signedQr })} rows={3} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="primary"
          isLoading={busy}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await api(`/api/invoices/${id}/irn`, { method: 'PUT', json: { irn: v.irn, ackNo: v.ackNo, ackDate: v.ackDate ? v.ackDate.replace(' ', 'T') + (v.ackDate.length <= 16 ? ':00+05:30' : '') : undefined, signedQr: v.signedQr } });
              await onDone();
              onClose();
            } catch (e) {
              setError(e as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          {labels.common.save}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

/** Share the client's portal on WhatsApp (their invoices, what is due and payments, on one link). */
export async function sharePortal(contactId: string, firmName: string) {
  const win = window.open('', '_blank');
  try {
    const res = await api<{ token: string; phone: string | null }>(`/api/contacts/${contactId}/portal`, { method: 'POST', json: { enabled: true } });
    const link = `${window.location.origin}/portal/${res.token}`;
    const target = `https://wa.me/${res.phone ? res.phone.replace(/\D/g, '') : ''}?text=${encodeURIComponent(t.portalText(firmName, link))}`;
    if (win) win.location.href = target;
    else window.open(target, '_blank', 'noopener');
  } catch (e) {
    win?.close();
    throw e;
  }
}

// ---------- Recurring invoices ----------

interface Profile {
  id: string;
  profileName: string;
  contactId: string | null;
  projectId: string | null;
  clientName: string;
  clientAddress: string | null;
  clientGstin: string | null;
  clientPhone: string | null;
  clientEmail: string | null;
  placeOfSupply: string | null;
  every: number;
  unit: 'week' | 'month' | 'year';
  startOn: string;
  endsOn: string | null;
  nextOn: string | null;
  lastOn: string | null;
  paymentTermsDays: number;
  autoIssue: boolean;
  status: 'active' | 'stopped' | 'expired';
  items: Array<{ description: string; hsnSac: string | null; unit: string; quantity: number; rate: number; discountPercent: number; gstRate: number }>;
  notes: string | null;
  made?: number;
  amount?: number;
}

const statusLook: Record<string, 'success' | 'default' | 'removed'> = { active: 'success', stopped: 'default', expired: 'removed' };

export function RecurringList() {
  const { can } = useSession();
  const q = useQuery({ queryKey: ['recurring-invoices'], queryFn: () => api<{ profiles: Profile[] }>('/api/recurring-invoices') });
  return (
    <>
      <PageHeader crumbs={[{ label: labels.invoices.module, to: '/app/invoices' }]} title={t.sections.recurring} description={t.recurringIntro} actions={can('invoices.create') && <LinkButton appearance="primary" href="/app/invoices/recurring/new">{t.newRecurring}</LinkButton>} />
      <InvoiceSections active="recurring" />
      <ErrorNotice error={q.error} />
      <div className="list-panel">
        {q.isPending ? (
          <Loading />
        ) : (
          <DataTable
            id="recurring-invoices"
            noun={(n) => `${n} ${n === 1 ? 'profile' : 'profiles'}`}
            rows={q.data?.profiles ?? []}
            rowKey={(p) => p.id}
            rowHref={(p) => `/app/invoices/recurring/${p.id}`}
            empty={<EmptyState header={t.noProfiles} description={t.noProfilesBody} />}
            columns={[
              { key: 'client', label: t.col.client, value: (p) => p.clientName, render: (p) => <span className="strong">{p.clientName}</span> },
              { key: 'name', label: t.profileName, fixed: true, value: (p) => p.profileName, render: (p) => <Link to={`/app/invoices/recurring/${p.id}`}>{p.profileName}</Link> },
              { key: 'frequency', label: t.repeatEvery, value: (p) => t.frequency(p.every, p.unit), render: (p) => t.frequency(p.every, p.unit) },
              { key: 'last', label: t.lastOn, value: (p) => p.lastOn, render: (p) => (p.lastOn ? formatDate(p.lastOn) : '—') },
              { key: 'next', label: t.nextOn, value: (p) => p.nextOn, render: (p) => (p.nextOn && p.status === 'active' ? formatDate(p.nextOn) : '—') },
              { key: 'status', label: t.col.status, value: (p) => t.profileStatus[p.status], render: (p) => <Lozenge appearance={statusLook[p.status] ?? 'default'}>{t.profileStatus[p.status]}</Lozenge> },
              { key: 'amount', label: t.col.amount, align: 'end', value: (p) => p.amount ?? 0, render: (p) => inr2(p.amount ?? 0) },
            ]}
          />
        )}
      </div>
    </>
  );
}

export function RecurringPage() {
  const { id = '' } = useParams();
  const { can } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [error, setError] = useState<Error | null>(null);
  const q = useQuery({ queryKey: ['recurring-invoice', id], queryFn: () => api<{ profile: Profile; invoices: Array<{ id: string; number: string | null; status: string; invoiceDate: string; dueDate: string | null; total: number; balance: number }> }>(`/api/recurring-invoices/${id}`) });
  if (q.isPending) return <Loading />;
  if (!q.data) return <ErrorNotice error={q.error} />;
  const { profile: p, invoices } = q.data;
  const act = async (action: 'stop' | 'resume' | 'create') => {
    setError(null);
    try {
      const res = await api<{ invoice?: { id: string } }>(`/api/recurring-invoices/${p.id}/action`, { method: 'POST', json: { action } });
      await queryClient.invalidateQueries({ queryKey: ['recurring-invoice'] });
      await queryClient.invalidateQueries({ queryKey: ['recurring-invoices'] });
      if (res.invoice) navigate(`/app/invoices/${res.invoice.id}`);
    } catch (e) {
      setError(e as Error);
    }
  };
  return (
    <>
      <HsRecord
        back={{ to: '/app/invoices/recurring', label: t.sections.recurring }}
        highlight={
          <>
            <span className="hs-avatar">
              <Initials name={p.profileName} title={false} />
            </span>
            <h1 className="hs-name"><span className="title-with-tag">
            {p.profileName}
            <Lozenge appearance={statusLook[p.status] ?? 'default'}>{t.profileStatus[p.status]}</Lozenge>
          </span></h1>
            <span className="hs-line">{[p.clientName, t.frequency(p.every, p.unit), p.nextOn && p.status === 'active' ? `${t.nextOn} ${formatDate(p.nextOn)}` : null].filter(Boolean).join(' · ')}</span>
          </>
        }
        buttons={[]}
        primary={can('invoices.edit') && (
            <span className="quick-actions">
              <LinkButton href={`/app/invoices/recurring/${p.id}/edit`}>{labels.common.edit}</LinkButton>
              <Button appearance="primary" onClick={() => void act('create')}>{t.createNow}</Button>
              <MoreActions label={t.more} items={[p.status === 'active' ? { label: t.stop, onClick: () => void act('stop') } : { label: t.resume, onClick: () => void act('resume') }]} />
            </span>
          )}
        about={null}
        tabs={[]}
        active=""
        onTab={() => undefined}
        main={
          <div className="stack">
      <ErrorNotice error={error} />
          <Panel title={t.madeInvoices}>
            {invoices.length === 0 ? (
              <p className="muted">—</p>
            ) : (
              <div className="rate-matrix-wrap">
                <table className="budget-table">
                  <thead>
                    <tr>
                      <th scope="col">{t.col.date}</th>
                      <th scope="col">{t.col.number}</th>
                      <th scope="col">{t.col.status}</th>
                      <th scope="col" className="num">{t.col.amount}</th>
                      <th scope="col" className="num">{t.col.balance}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoices.map((i) => (
                      <tr key={i.id}>
                        <td>{formatDate(i.invoiceDate)}</td>
                        <td>
                          <Link to={`/app/invoices/${i.id}`}>{i.number ?? t.draftNumber}</Link>
                        </td>
                        <td>{t.status[i.status] ?? i.status}</td>
                        <td className="num">{inr2(i.total)}</td>
                        <td className="num">{i.balance ? inr2(i.balance) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        
          </div>
        }
        right={
          <Panel title={t.lines}>
            <ul className="tool-list">
              {p.items.map((i, n) => (
                <li key={n} className="tool-row">
                  <span className="tool-main">
                    <span className="strong">{i.description}</span>
                    <span className="muted">{`${i.quantity} × ${inr2(i.rate)} · GST ${i.gstRate}%`}</span>
                  </span>
                </li>
              ))}
            </ul>
            <dl className="details">
              <dt>{t.startOn}</dt>
              <dd>{formatDate(p.startOn)}</dd>
              <dt>{t.endsOn}</dt>
              <dd>{p.endsOn ? formatDate(p.endsOn) : '—'}</dd>
              <dt>{t.termsDays}</dt>
              <dd>{p.paymentTermsDays}</dd>
              <dt>{t.autoIssue}</dt>
              <dd>{p.autoIssue ? labels.pay.yes : '—'}</dd>
            </dl>
          </Panel>
        }
      />
    </>
  );
}

let lineSeq = 0;
type Line = { key: string; description: string; hsnSac: string; unit: string; quantity: string; rate: string; gstRate: string };
const blank = (): Line => ({ key: `r${++lineSeq}`, description: '', hsnSac: '', unit: 'lumpsum', quantity: '1', rate: '', gstRate: '18' });

export function RecurringEditorPage() {
  const { id } = useParams();
  const q = useQuery({ queryKey: ['recurring-invoice', id], queryFn: () => api<{ profile: Profile }>(`/api/recurring-invoices/${id}`), enabled: Boolean(id) });
  if (id && q.isPending) return <Loading />;
  if (id && !q.data) return <ErrorNotice error={q.error} />;
  return <RecurringEditor key={id ?? 'new'} profile={q.data?.profile ?? null} />;
}

function RecurringEditor({ profile }: { profile: Profile | null }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { workspace } = useSession();
  const states = (useFirmTypes().data?.states ?? []).map((s) => ({ key: s.key, label: s.label }));
  const p = profile;
  const [client, setClient] = useState<{ value: string; label: string; c?: { name: string; company: string | null; phone: string | null; email: string | null; gstin: string | null; state: string | null; address: string | null } } | null>(p?.contactId ? { value: p.contactId, label: p.clientName } : null);
  const [h, setH] = useState({
    profileName: p?.profileName ?? '',
    clientName: p?.clientName ?? '',
    placeOfSupply: p?.placeOfSupply ?? workspace?.state ?? '',
    every: String(p?.every ?? 1),
    unit: p?.unit ?? 'month',
    startOn: p?.startOn ?? todayIst(),
    endsOn: p?.endsOn ?? '',
    paymentTermsDays: String(p?.paymentTermsDays ?? 15),
    autoIssue: p?.autoIssue ?? false,
    notes: p?.notes ?? '',
  });
  const [lines, setLines] = useState<Line[]>(p?.items.map((i) => ({ key: `r${++lineSeq}`, description: i.description, hsnSac: i.hsnSac ?? '', unit: i.unit, quantity: String(i.quantity), rate: String(i.rate), gstRate: String(i.gstRate) })) ?? [blank()]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const gstOptions = (workspace?.gstRates ?? [...allGstRates]).map((g) => ({ key: String(g), label: `${g}%` }));
  return (
    <>
      <PageHeader crumbs={[{ label: labels.invoices.module, to: '/app/invoices' }, { label: t.sections.recurring, to: '/app/invoices/recurring' }]} title={p ? p.profileName : t.newRecurring} />
      <ErrorNotice error={error} />
      <div className="stack">
        <Panel>
          <div className="form-grid">
            <TextField id="rp-name" label={t.profileName} required value={h.profileName} onChange={(profileName) => setH({ ...h, profileName })} />
            <div className="field">
              <label htmlFor="rp-client" className="field-legend">{t.client}</label>
              <AsyncSelect
                inputId="rp-client"
                cacheOptions
                defaultOptions
                loadOptions={async (s: string) => (await api<{ contacts: Array<{ id: string; name: string; company: string | null; phone: string | null; email: string | null; gstin: string | null; state: string | null; address: string | null }> }>(`/api/contacts?pageSize=20&q=${encodeURIComponent(s)}`)).contacts.map((c) => ({ value: c.id, label: c.company ? `${c.company} (${c.name})` : c.name, c }))}
                value={client as never}
                onChange={(o) => {
                  const sel = o as typeof client;
                  setClient(sel);
                  if (sel?.c) setH((cur) => ({ ...cur, clientName: sel.c!.company ?? sel.c!.name, placeOfSupply: sel.c!.state ?? cur.placeOfSupply }));
                }}
                menuPosition="fixed"
                menuPortalTarget={document.body}
                classNamePrefix="modal-select"
              />
            </div>
            <TextField id="rp-cname" label={labels.invoices.col.client} required value={h.clientName} onChange={(clientName) => setH({ ...h, clientName })} />
            <SelectField id="rp-pos" label={t.placeOfSupply} options={states} value={h.placeOfSupply || null} onChange={(v) => setH({ ...h, placeOfSupply: v ?? '' })} />
            <TextField id="rp-every" label={t.repeatEvery} inputMode="numeric" value={h.every} onChange={(every) => setH({ ...h, every })} />
            <SelectField id="rp-unit" label=" " options={Object.entries(t.repeatUnits).map(([key, label]) => ({ key, label }))} value={h.unit} onChange={(v) => setH({ ...h, unit: (v as Profile['unit']) ?? 'month' })} />
            <TextField id="rp-start" label={t.startOn} type="date" value={h.startOn} onChange={(startOn) => setH({ ...h, startOn })} />
            <TextField id="rp-end" label={t.endsOn} type="date" value={h.endsOn} onChange={(endsOn) => setH({ ...h, endsOn })} />
            <TextField id="rp-terms" label={t.termsDays} inputMode="numeric" value={h.paymentTermsDays} onChange={(paymentTermsDays) => setH({ ...h, paymentTermsDays })} />
          </div>
          <Checkbox label={t.autoIssue} isChecked={h.autoIssue} onChange={(e) => setH({ ...h, autoIssue: e.currentTarget.checked })} />
        </Panel>
        <Panel title={t.lines}>
          <ItemTable id="rp-items" rows={lines} onChange={setLines} catalogue="sale" gstOptions={gstOptions} newRow={(patch) => ({ ...blank(), ...patch })} />
          <TextAreaField id="rp-notes" label={labels.quotes.notes} value={h.notes} onChange={(notes) => setH({ ...h, notes })} rows={2} />
        </Panel>
        <div className="form-actions form-actions-sticky">
          <Button appearance="subtle" onClick={() => navigate(p ? `/app/invoices/recurring/${p.id}` : '/app/invoices/recurring')}>{labels.common.cancel}</Button>
          <Button
            appearance="primary"
            isLoading={busy}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                const json = {
                  profileName: h.profileName,
                  contactId: client?.value ?? null,
                  clientName: h.clientName,
                  clientPhone: client?.c?.phone ?? p?.clientPhone ?? null,
                  clientEmail: client?.c?.email ?? p?.clientEmail ?? null,
                  clientGstin: client?.c?.gstin ?? p?.clientGstin ?? null,
                  clientAddress: client?.c?.address ?? p?.clientAddress ?? null,
                  placeOfSupply: h.placeOfSupply || null,
                  every: Math.max(1, Math.round(num(h.every))),
                  unit: h.unit,
                  startOn: h.startOn,
                  endsOn: h.endsOn || null,
                  paymentTermsDays: Math.round(num(h.paymentTermsDays)),
                  autoIssue: h.autoIssue,
                  notes: h.notes || null,
                  items: lines.filter((l) => l.description.trim()).map((l) => ({ description: l.description.trim(), hsnSac: l.hsnSac || null, unit: l.unit, quantity: num(l.quantity), rate: num(l.rate), discountPercent: 0, gstRate: num(l.gstRate) })),
                };
                const res = p ? await api<{ profile: { id: string } }>(`/api/recurring-invoices/${p.id}`, { method: 'PUT', json }) : await api<{ profile: { id: string } }>('/api/recurring-invoices', { method: 'POST', json });
                await queryClient.invalidateQueries({ queryKey: ['recurring-invoices'] });
                await queryClient.invalidateQueries({ queryKey: ['recurring-invoice'] });
                navigate(`/app/invoices/recurring/${res.profile.id}`);
              } catch (e) {
                setError(e as Error);
              } finally {
                setBusy(false);
              }
            }}
          >
            {t.saveProfile}
          </Button>
        </div>
      </div>
    </>
  );
}

// ---------- Settings ----------

/** Firm settings: invoice approvals and the printed invoice's template (owners). */
export function InvoiceSettingsPanel() {
  const { workspace, role, refresh } = useSession();
  const [v, setV] = useState({ limit: workspace?.invoiceApprovalLimit ? String(workspace.invoiceApprovalLimit) : '', template: workspace?.invoiceTemplate ?? 'standard' });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  if (role?.key !== 'owner') return null;
  return (
    <Panel title={t.settingsTitle}>
      <div className="form">
        <ErrorNotice error={error} />
        <TextField id="inv-limit" label={t.approvalLimit} inputMode="numeric" value={v.limit} onChange={(limit) => { setV({ ...v, limit }); setDone(false); }} hint={t.approvalHint} />
        <SelectField id="inv-tpl" label={t.template} options={Object.entries(t.templates).map(([key, label]) => ({ key, label }))} value={v.template} onChange={(template) => { setV({ ...v, template: (template as typeof v.template) ?? 'standard' }); setDone(false); }} />
        <span className="quick-actions">
          <Button
            isLoading={busy}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                await api('/api/invoice-settings', { method: 'PUT', json: { invoiceApprovalLimit: v.limit.trim() ? Math.round(num(v.limit)) : null, invoiceTemplate: v.template } });
                await refresh();
                setDone(true);
              } catch (e) {
                setError(e as Error);
              } finally {
                setBusy(false);
              }
            }}
          >
            {labels.common.save}
          </Button>
          {done && <span className="muted">{labels.pay.saved}</span>}
        </span>
      </div>
    </Panel>
  );
}

/** Automatic payment reminders (Zoho Books): the days around the due date a client is e-mailed (owners). */
export function ReminderSettingsPanel() {
  const { workspace, role, refresh } = useSession();
  const [error, setError] = useState<Error | null>(null);
  const [done, setDone] = useState(false);
  if (role?.key !== 'owner') return null;
  const days = workspace?.reminderDays ?? [];
  const toggle = async (d: number, on: boolean) => {
    setError(null);
    setDone(false);
    try {
      await api('/api/workspace', { method: 'PATCH', json: { reminderDays: on ? [...days, d] : days.filter((x) => x !== d) } });
      await refresh();
      setDone(true);
    } catch (e) {
      setError(e as Error);
    }
  };
  return (
    <Panel title={t.remindersTitle}>
      <div className="form">
        <ErrorNotice error={error} />
        <p className="muted">{t.remindersIntro}</p>
        {Object.entries(t.reminderDays).map(([d, label]) => (
          <Checkbox key={d} label={label} isChecked={days.includes(Number(d))} onChange={(e) => void toggle(Number(d), e.currentTarget.checked)} />
        ))}
        {done && <span className="muted">{t.remindersSaved}</span>}
      </div>
    </Panel>
  );
}

/** The firm's own PayU account for clients paying invoices online (owners). The salt is write-only. */
export function PayuSettingsPanel() {
  const { role, refresh } = useSession();
  const q = useQuery({ queryKey: ['payu-settings'], queryFn: () => api<{ key: string | null; mode: 'live' | 'test'; saltSet: boolean }>('/api/payment-gateway/payu'), enabled: role?.key === 'owner' });
  const [v, setV] = useState<{ key: string; salt: string; mode: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  if (role?.key !== 'owner' || !q.data) return null;
  const cur = v ?? { key: q.data.key ?? '', salt: '', mode: q.data.mode };
  const save = async (key: string | null) => {
    setBusy(true);
    setError(null);
    try {
      await api('/api/payment-gateway/payu', { method: 'PUT', json: { key, salt: cur.salt.trim() || undefined, mode: cur.mode } });
      await q.refetch();
      await refresh();
      setV(null);
      setDone(Boolean(key));
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Panel title={t.payuTitle}>
      <div className="form">
        <ErrorNotice error={error} />
        <p className="muted">{t.payuIntro}</p>
        <TextField id="payu-key" label={t.payuKey} value={cur.key} onChange={(key) => { setV({ ...cur, key }); setDone(false); }} />
        <TextField id="payu-salt" label={t.payuSalt} type="password" value={cur.salt} onChange={(salt) => { setV({ ...cur, salt }); setDone(false); }} hint={q.data.saltSet ? t.payuSaltSaved : undefined} />
        <SelectField id="payu-mode" label={t.payuMode} options={Object.entries(t.payuModes).map(([key, label]) => ({ key, label }))} value={cur.mode} onChange={(mode) => { setV({ ...cur, mode: mode ?? 'live' }); setDone(false); }} />
        {q.data.key && (
          <>
            <p className="muted">{t.payuWebhook}</p>
            <Textfield isReadOnly isCompact aria-label={t.payuWebhook} value={`${API_URL || window.location.origin}/api/public/payu/webhook`} />
          </>
        )}
        <span className="quick-actions">
          <Button appearance="primary" isLoading={busy} isDisabled={!cur.key.trim()} onClick={() => void save(cur.key.trim())}>
            {labels.common.save}
          </Button>
          {q.data.key && (
            <Button appearance="subtle" isDisabled={busy} onClick={() => void save(null)}>
              {t.payuOff}
            </Button>
          )}
          {done && <span className="muted">{t.payuSaved}</span>}
        </span>
      </div>
    </Panel>
  );
}

// ---------- Client portal (public) ----------

interface Portal {
  firm: InvoiceDetail['firm'];
  client: { name: string };
  payable: number;
  credit: number;
  payments: Array<{ number: string | null; date: string; mode: string; amount: number }>;
  invoices: Array<{ number: string | null; kind: string; invoiceDate: string; dueDate: string | null; status: string; total: number; balance: number; token: string }>;
  projects: Array<{ name: string; status: string; token: string | null }>;
  online: boolean;
}

/** The client's own page: what is due, every invoice with Pay, and their projects (Zoho's customer portal). */
export function ClientPortal() {
  const { token = '' } = useParams();
  usePaperTheme();
  const q = useQuery({ queryKey: ['portal', token], queryFn: () => api<Portal>(`/api/public/portal/${token}`) });
  useEffect(() => {
    if (q.data) document.title = `${q.data.firm.legalName || q.data.firm.name} · ${q.data.client.name}`;
  }, [q.data]);
  if (q.isPending) return <Loading />;
  if (!q.data) return <ErrorNotice error={q.error} />;
  const d = q.data;
  const today = todayIst();
  return (
    <main className="portal-page" {...PAPER}>
      <header className="portal-head">
        {d.firm.hasLogo && <img className="print-logo" src={`${API_URL}/api/public/invoices/${d.invoices[0]?.token ?? ''}/logo`} alt="" />}
        <div>
          <h1 className="print-firm-name">{d.firm.legalName || d.firm.name}</h1>
          <p className="muted">{t.portalFor(d.client.name)}</p>
        </div>
      </header>
      <section className="kpi-grid">
        <div className="kpi">
          <span className="kpi-label">{t.portalPayable}</span>
          <span className="kpi-value">{inr2(d.payable)}</span>
        </div>
        {d.credit > 0 && (
          <div className="kpi">
            <span className="kpi-label">{t.portalCredit}</span>
            <span className="kpi-value">{inr2(d.credit)}</span>
          </div>
        )}
        <div className="kpi">
          <span className="kpi-label">{t.portalInvoices}</span>
          <span className="kpi-value">{d.invoices.filter((i) => i.kind !== 'credit_note').length}</span>
        </div>
      </section>
      {d.payable > 0 && (d.firm.bank.upi || d.firm.bank.number) && (
        <Panel title={t.portalHowToPay}>
          <dl className="details">
            {d.firm.bank.upi && (
              <>
                <dt>UPI</dt>
                <dd className="strong">{d.firm.bank.upi}</dd>
              </>
            )}
            {d.firm.bank.number && (
              <>
                <dt>{t.portalBank}</dt>
                <dd>{[d.firm.bank.name, d.firm.bank.number, d.firm.bank.ifsc ? `IFSC ${d.firm.bank.ifsc}` : null].filter(Boolean).join(' · ')}</dd>
              </>
            )}
          </dl>
        </Panel>
      )}
      <PortalMessages token={token} />
      <Panel title={t.portalInvoices}>
        {d.invoices.length === 0 ? (
          <p className="muted">{t.empty}</p>
        ) : (
          <ul className="card-list">
            {d.invoices.map((i) => {
              const late = i.balance > 0 && i.dueDate && i.dueDate < today;
              const credit = i.kind === 'credit_note';
              return (
                <li key={i.token} className="lead-card-item">
                  <a href={`/inv/${i.token}`} className="lead-card">
                    <span className="lead-card-top">
                      <span className="lead-card-name">{i.number ?? ''}</span>
                      {credit ? <Lozenge appearance="default">{t.portalCreditNote}</Lozenge> : <Lozenge appearance={late ? 'removed' : i.balance > 0 ? 'inprogress' : 'success'}>{late ? t.overdue : i.balance > 0 ? t.portalDue : t.status[i.status] ?? i.status}</Lozenge>}
                    </span>
                    <span className="lead-card-sub">{[formatDate(i.invoiceDate), i.dueDate && i.balance > 0 ? `${t.col.due} ${formatDate(i.dueDate)}` : null].filter(Boolean).join(' · ')}</span>
                    <span className="lead-card-meta">
                      <span className="print-strong">{credit ? `− ${inr2(i.total)}` : inr2(i.total)}</span>
                      {!credit && i.balance > 0 && <span className={late ? 'text-danger' : undefined}>{`${t.balance} ${inr2(i.balance)} · ${t.portalPay}`}</span>}
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
      {d.payments.length > 0 && (
        <Panel title={t.portalPayments}>
          <ul className="tool-list">
            {d.payments.map((p, n) => (
              <li key={`${p.number ?? n}-${p.date}-${p.amount}`} className="tool-row">
                <span className="tool-main">
                  <span className="strong">{p.number ?? t.paymentTypes.advance}</span>
                  <span className="muted">{[formatDate(p.date), t.modes[p.mode] ?? p.mode].join(' · ')}</span>
                </span>
                <span>{inr2(p.amount)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      {d.projects.some((p) => p.token) && (
        <Panel title={t.portalProjects}>
          <ul className="tool-list">
            {d.projects
              .filter((p) => p.token)
              .map((p) => (
                <li key={p.token} className="tool-row">
                  <a href={`/p/${p.token}`} className="strong">{p.name}</a>
                </li>
              ))}
          </ul>
        </Panel>
      )}
    </main>
  );
}

/** The client's messages to the firm, on their portal page. */
function PortalMessages({ token }: { token: string }) {
  const q = useQuery({ queryKey: ['portal-messages', token], queryFn: () => api<{ messages: PortalMessage[] }>(`/api/public/portal/${token}/messages`) });
  return (
    <Panel title={labels.portalMessages.title}>
      <p className="muted">{labels.portalMessages.intro}</p>
      <ErrorNotice error={q.error} />
      <PortalThread
        messages={q.data?.messages ?? []}
        side="client"
        onSend={async (body) => {
          await api(`/api/public/portal/${token}/messages`, { method: 'POST', json: { body } });
          await q.refetch();
        }}
      />
    </Panel>
  );
}
