// Vendor bills and payments made (Zoho Books Bills): list with status views and amount owed, and a
// bill page with its lines, payments with TDS, and void.
import Button, { LinkButton } from '@atlaskit/button/new';
import EmptyState from '@atlaskit/empty-state';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import Lozenge from '../../components/Lozenge';
import { DataTable } from '../../components/DataTable';
import { ErrorNotice, Loading, PageHeader, Panel, useConfirm } from '../../components/common';
import { SelectField, TextField } from '../../components/fields';
import { RecordLayout } from '../../components/Record';
import { activeWorkspace, api } from '../../lib/api';
import { API_URL } from '../../config';
import { formatDate } from '../../lib/leads';
import { poNumber } from '../../lib/purchase';
import { units } from '../../lib/quote-math';
import { inr2 } from '../../lib/quotations';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';

const t = labels.purchase;
const billNumber = (n: number) => `BILL-${String(n).padStart(4, '0')}`;
const unitLabel = (key: string) => units.find((u) => u.key === key)?.label ?? key;
const today = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
const shownStatus = (b: { status: string; dueDate: string | null }) => (b.status !== 'paid' && b.status !== 'void' && b.dueDate && b.dueDate < today() ? 'overdue' : b.status);
const appearance: Record<string, 'default' | 'inprogress' | 'success' | 'removed' | 'moved'> = { open: 'inprogress', partially_paid: 'moved', paid: 'success', void: 'default', overdue: 'removed' };

interface BillRow {
  id: string;
  number: number;
  vendorBillNumber: string | null;
  vendorName: string;
  billDate: string;
  dueDate: string | null;
  status: string;
  total: number;
  paid: number;
  orderId: string | null;
  orderNumber: number | null;
  projectId: string | null;
  projectName: string | null;
}

/** Tabs above both purchase lists: orders and bills. */
export function PurchaseTabs({ active }: { active: 'orders' | 'bills' }) {
  const { can } = useSession();
  if (!can('costs.view')) return null;
  return (
    <nav className="stage-tabs" aria-label={t.title}>
      <Link to="/app/purchase" className={`stage-tab${active === 'orders' ? ' is-active' : ''}`} aria-current={active === 'orders' ? 'page' : undefined}>
        {t.tabs.orders}
      </Link>
      <Link to="/app/purchase/bills" className={`stage-tab${active === 'bills' ? ' is-active' : ''}`} aria-current={active === 'bills' ? 'page' : undefined}>
        {t.tabs.bills}
      </Link>
    </nav>
  );
}

export function BillsList() {
  const [params, setParams] = useSearchParams();
  const view = params.get('view') ?? 'all';
  const q = useQuery({ queryKey: ['purchase-bills'], queryFn: () => api<{ bills: BillRow[]; owed: number }>('/api/purchase-bills') });
  const all = (q.data?.bills ?? []).map((b) => ({ ...b, shown: shownStatus(b) }));
  const match = (b: (typeof all)[number], k: string) => k === 'all' || (k === 'open' ? b.status === 'open' || b.status === 'partially_paid' : b.shown === k);
  const rows = all.filter((b) => match(b, view));
  return (
    <>
      <PageHeader crumbs={[{ label: labels.sections.money }, { label: t.title, to: '/app/purchase' }]} title={t.bills} description={q.data ? t.owed(inr2(q.data.owed)) : undefined} />
      <PurchaseTabs active="bills" />
      <div className="stage-tabs quote-tabs" role="tablist" aria-label={t.bills}>
        {Object.keys(t.billViews).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={view === k} className={`stage-tab${view === k ? ' is-active' : ''}`} onClick={() => setParams(k === 'all' ? {} : { view: k })}>
            {t.billViews[k]}
            <span className="stage-tab-count">{all.filter((b) => match(b, k)).length}</span>
          </button>
        ))}
      </div>
      <ErrorNotice error={q.error} />
      <div className="list-panel">
        {q.isPending ? (
          <Loading />
        ) : (
          <DataTable
            id="purchase-bills"
            noun={(n) => `${n} ${n === 1 ? 'bill' : 'bills'}`}
            rows={rows}
            rowKey={(b) => b.id}
            rowHref={(b) => `/app/purchase/bills/${b.id}`}
            exportName="bills"
            empty={<EmptyState header={t.noBills} description={t.noBillsBody} />}
            columns={[
              { key: 'date', label: t.billDate, value: (b) => b.billDate, filter: 'date', render: (b) => formatDate(b.billDate) },
              { key: 'number', label: t.billNo, fixed: true, value: (b) => billNumber(b.number), render: (b) => <Link to={`/app/purchase/bills/${b.id}`}>{billNumber(b.number)}</Link> },
              { key: 'vendorBill', label: t.vendorBillNo, value: (b) => b.vendorBillNumber, render: (b) => b.vendorBillNumber ?? '—' },
              { key: 'vendor', label: t.vendor, value: (b) => b.vendorName, render: (b) => <span className="strong">{b.vendorName}</span> },
              { key: 'order', label: t.order, value: (b) => (b.orderNumber ? poNumber(b.orderNumber) : null), render: (b) => (b.orderId && b.orderNumber ? <Link to={`/app/purchase/${b.orderId}`}>{poNumber(b.orderNumber)}</Link> : '—') },
              { key: 'project', label: labels.projects.title, value: (b) => b.projectName, render: (b) => b.projectName ?? '—' },
              { key: 'due', label: t.dueDate, value: (b) => b.dueDate, filter: 'date', render: (b) => (b.dueDate ? formatDate(b.dueDate) : '—') },
              { key: 'status', label: labels.leads.status, value: (b) => t.billStatus[b.shown], render: (b) => <Lozenge appearance={appearance[b.shown] ?? 'default'}>{t.billStatus[b.shown]}</Lozenge> },
              { key: 'amount', label: labels.quotes.colAmount, align: 'end', value: (b) => b.total, filter: 'number', render: (b) => inr2(b.total) },
              { key: 'balance', label: t.balanceDue, align: 'end', value: (b) => b.total - b.paid, filter: 'number', render: (b) => <span className="strong">{inr2(b.status === 'void' ? 0 : b.total - b.paid)}</span> },
            ]}
          />
        )}
      </div>
    </>
  );
}

interface BillDetail {
  bill: BillRow & { vendorGstin: string | null; costCode: string | null; notes: string | null; attachmentName: string | null; subtotal: number; discountTotal: number; taxable: number; cgst: number; sgst: number; igst: number; roundOff: number };
  items: Array<{ id: string; description: string; hsnSac: string | null; unit: string; quantity: number; rate: number; discountPercent: number; gstRate: number; amount: number }>;
  payments: Array<{ id: string; amount: number; tds: number; paidOn: string; mode: string; reference: string | null; byName: string | null }>;
  order: { id: string; number: number } | null;
  project: { id: string; name: string } | null;
  interState: boolean;
  paymentModes: string[];
}

export function BillPage() {
  const { id = '' } = useParams();
  const { can } = useSession();
  const queryClient = useQueryClient();
  const [askConfirm, confirmDialog] = useConfirm();
  const [paying, setPaying] = useState(false);
  const [editing, setEditing] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const q = useQuery({ queryKey: ['purchase-bill', id], queryFn: () => api<BillDetail>(`/api/purchase-bills/${id}`) });
  if (q.isPending) return <Loading />;
  if (!q.data) return <ErrorNotice error={q.error} />;
  const { bill: b, items, payments } = q.data;
  const shown = shownStatus(b);
  const balance = b.status === 'void' ? 0 : b.total - b.paid;
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['purchase-bill'] }).then(() => queryClient.invalidateQueries({ queryKey: ['purchase-bills'] }));
  return (
    <>
      <PageHeader
        crumbs={[{ label: labels.sections.money }, { label: t.bills, to: '/app/purchase/bills' }]}
        title={
          <span className="title-with-tag">
            {`${billNumber(b.number)} · ${b.vendorName}`}
            <Lozenge appearance={appearance[shown] ?? 'default'}>{t.billStatus[shown]}</Lozenge>
          </span>
        }
        description={[b.vendorBillNumber ? `${t.vendorBillNo} ${b.vendorBillNumber}` : null, formatDate(b.billDate), inr2(b.total)].filter(Boolean).join(' · ')}
        actions={
          <span className="quick-actions">
            {b.status === 'open' && can('purchase.edit') && <Button onClick={() => setEditing(true)}>{t.editBill}</Button>}
            {balance > 0 && can('purchase.edit') && <Button appearance="primary" onClick={() => setPaying(true)}>{t.recordPayment}</Button>}
            {b.status !== 'void' && b.paid === 0 && can('purchase.edit') && (
              <Button
                appearance="subtle"
                onClick={async () => {
                  if (!(await askConfirm({ title: t.voidTitle, body: t.voidBody, action: t.voidBill, danger: true }))) return;
                  try {
                    await api(`/api/purchase-bills/${b.id}/void`, { method: 'POST' });
                    await refresh();
                  } catch (e) {
                    setError(e as Error);
                  }
                }}
              >
                {t.voidBill}
              </Button>
            )}
          </span>
        }
      />
      <ErrorNotice error={error} />
      <RecordLayout
        main={
          <Panel title={labels.quotes.itemTable}>
            <div className="rate-matrix-wrap">
              <table className="budget-table">
                <thead>
                  <tr>
                    <th scope="col">{labels.quotes.itemDetails}</th>
                    <th scope="col">{labels.quotes.hsn}</th>
                    <th scope="col" className="num">{labels.quotes.qty}</th>
                    <th scope="col" className="num">{labels.quotes.rate}</th>
                    <th scope="col" className="num">{labels.quotes.gst}</th>
                    <th scope="col" className="num">{labels.quotes.amount}</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((i) => (
                    <tr key={i.id}>
                      <th scope="row">{i.description}</th>
                      <td>{i.hsnSac ?? ''}</td>
                      <td className="num">{`${Number(i.quantity).toLocaleString('en-IN')} ${unitLabel(i.unit)}`}</td>
                      <td className="num">{inr2(i.rate)}</td>
                      <td className="num">{`${Number(i.gstRate)}%`}</td>
                      <td className="num">{inr2(i.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <dl className="qdoc-totals">
              <dt>{labels.quotes.taxable}</dt>
              <dd>{inr2(b.taxable)}</dd>
              {q.data.interState ? (
                <>
                  <dt>{labels.quotes.igst}</dt>
                  <dd>{inr2(b.igst)}</dd>
                </>
              ) : (
                <>
                  <dt>{labels.quotes.cgst}</dt>
                  <dd>{inr2(b.cgst)}</dd>
                  <dt>{labels.quotes.sgst}</dt>
                  <dd>{inr2(b.sgst)}</dd>
                </>
              )}
              <dt className="qdoc-grand">{labels.quotes.total}</dt>
              <dd className="qdoc-grand">{inr2(b.total)}</dd>
              <dt>{t.paid}</dt>
              <dd>{inr2(b.paid)}</dd>
              <dt className="strong">{t.balanceDue}</dt>
              <dd className="strong">{inr2(balance)}</dd>
            </dl>
          </Panel>
        }
        side={
          <>
            <Panel title={labels.quotes.summary}>
              <dl className="details">
                <dt>{t.vendor}</dt>
                <dd>{b.vendorName}</dd>
                {b.vendorGstin && (
                  <>
                    <dt>GSTIN</dt>
                    <dd>{b.vendorGstin}</dd>
                  </>
                )}
                {q.data.order && (
                  <>
                    <dt>{t.order}</dt>
                    <dd>
                      <Link to={`/app/purchase/${q.data.order.id}`}>{poNumber(q.data.order.number)}</Link>
                    </dd>
                  </>
                )}
                {q.data.project && (
                  <>
                    <dt>{labels.projects.title}</dt>
                    <dd>
                      <Link to={`/app/projects/${q.data.project.id}/purchase`}>{q.data.project.name}</Link>
                    </dd>
                  </>
                )}
                <dt>{t.dueDate}</dt>
                <dd>{b.dueDate ? formatDate(b.dueDate) : '—'}</dd>
              </dl>
            </Panel>
            <Panel title={t.attachBill}>
              <div className="stack-sm">
                {b.attachmentName ? (
                  <a href={`${API_URL}/api/purchase-bills/${b.id}/attachment?ws=${activeWorkspace.get() ?? ''}`} target="_blank" rel="noopener noreferrer">
                    {`${t.viewAttachment}: ${b.attachmentName}`}
                  </a>
                ) : (
                  <p className="muted">{t.noAttachment}</p>
                )}
                {can('purchase.edit') && (
                  <span>
                    <input
                      ref={fileRef}
                      type="file"
                      accept="application/pdf,image/*"
                      className="visually-hidden"
                      aria-label={t.attachBill}
                      onChange={async (e) => {
                        const f = e.currentTarget.files?.[0];
                        if (!f) return;
                        const form = new FormData();
                        form.append('file', f);
                        try {
                          await api(`/api/purchase-bills/${b.id}/attachment`, { method: 'POST', body: form });
                          await refresh();
                        } catch (err) {
                          setError(err as Error);
                        }
                      }}
                    />
                    <Button onClick={() => fileRef.current?.click()}>{b.attachmentName ? t.replaceAttachment : t.attachBill}</Button>
                  </span>
                )}
              </div>
            </Panel>
            <Panel title={t.payments}>
              {payments.length === 0 ? (
                <p className="muted">—</p>
              ) : (
                <ul className="tool-list">
                  {payments.map((p) => (
                    <li key={p.id} className="tool-row">
                      <span className="tool-main">
                        <span className="strong">{inr2(p.amount)}</span>
                        <span className="muted">{[formatDate(p.paidOn), labels.quotes.modes[p.mode] ?? p.mode, p.reference, p.tds ? `${t.tds} ${inr2(p.tds)}` : null, p.byName].filter(Boolean).join(' · ')}</span>
                      </span>
                      {can('purchase.delete') && (
                        <Button
                          spacing="compact"
                          appearance="subtle"
                          onClick={async () => {
                            if (!(await askConfirm({ title: `${labels.common.delete}?`, body: labels.common.cannotUndo, action: labels.common.delete, danger: true }))) return;
                            await api(`/api/purchase-bills/${b.id}/payments/${p.id}`, { method: 'DELETE' });
                            await refresh();
                          }}
                        >
                          {labels.common.delete}
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </>
        }
      />
      {editing && <EditBillModal data={q.data} onClose={() => setEditing(false)} onDone={refresh} />}
      {paying && <PayModal bill={q.data} balance={balance} onClose={() => setPaying(false)} onDone={refresh} />}
      {confirmDialog}
    </>
  );
}

function EditBillModal({ data, onClose, onDone }: { data: BillDetail; onClose: () => void; onDone: () => Promise<unknown> }) {
  const b = data.bill;
  const [v, setV] = useState({ vendorBillNumber: b.vendorBillNumber ?? '', billDate: b.billDate, dueDate: b.dueDate ?? '', notes: b.notes ?? '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{t.editBill}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <TextField id="eb-no" label={t.vendorBillNo} value={v.vendorBillNumber} onChange={(vendorBillNumber) => setV({ ...v, vendorBillNumber })} />
          <TextField id="eb-date" label={t.billDate} type="date" value={v.billDate} onChange={(billDate) => setV({ ...v, billDate })} />
          <TextField id="eb-due" label={t.dueDate} type="date" value={v.dueDate} onChange={(dueDate) => setV({ ...v, dueDate })} />
          <TextField id="eb-notes" label={labels.quotes.notes} value={v.notes} onChange={(notes) => setV({ ...v, notes })} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="primary"
          isLoading={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await api(`/api/purchase-bills/${b.id}`, {
                method: 'PUT',
                json: {
                  vendorBillNumber: v.vendorBillNumber || null,
                  vendorName: b.vendorName,
                  vendorGstin: b.vendorGstin,
                  billDate: v.billDate,
                  dueDate: v.dueDate || null,
                  costCode: b.costCode,
                  notes: v.notes || null,
                  items: data.items.map((i) => ({ description: i.description, hsnSac: i.hsnSac, unit: i.unit, quantity: Number(i.quantity), rate: Number(i.rate), discountPercent: Number(i.discountPercent), gstRate: Number(i.gstRate), orderItemId: (i as { orderItemId?: string | null }).orderItemId ?? null })),
                },
              });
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

function PayModal({ bill, balance, onClose, onDone }: { bill: BillDetail; balance: number; onClose: () => void; onDone: () => Promise<unknown> }) {
  const [v, setV] = useState({ amount: String(Math.round(balance * 100) / 100), tds: '', paidOn: today(), mode: 'neft', reference: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const num = (s: string) => Number(s.replace(/,/g, '')) || 0;
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{t.recordPayment}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <TextField id="bp-amt" label={t.amountPaid} inputMode="decimal" value={v.amount} onChange={(amount) => setV({ ...v, amount })} />
          <TextField id="bp-tds" label={t.tds} inputMode="decimal" value={v.tds} onChange={(tds) => setV({ ...v, tds })} hint={t.tdsHint} />
          <TextField id="bp-on" label={t.paidOn} type="date" value={v.paidOn} onChange={(paidOn) => setV({ ...v, paidOn })} />
          <SelectField id="bp-mode" label={t.mode} options={bill.paymentModes.map((m) => ({ key: m, label: labels.quotes.modes[m] ?? m }))} value={v.mode} onChange={(mode) => setV({ ...v, mode: mode ?? 'neft' })} />
          <TextField id="bp-ref" label={t.reference} value={v.reference} onChange={(reference) => setV({ ...v, reference })} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="primary"
          isLoading={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await api(`/api/purchase-bills/${bill.bill.id}/payments`, { method: 'POST', json: { amount: num(v.amount), tds: num(v.tds), paidOn: v.paidOn, mode: v.mode, reference: v.reference || null } });
              await onDone();
              onClose();
            } catch (e) {
              setError(e as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          {t.recordPayment}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

export { LinkButton };
