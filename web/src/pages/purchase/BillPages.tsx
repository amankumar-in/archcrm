import { BackLink } from '../../ui/BackLink';
import { emptyPayment, PaymentWindow, SettleTable, type PaymentValues } from '../../components/PaymentWindow';
import { RecordBranch } from '../../components/Branch';
// Vendor bills and payments made, after Zoho Books Bills (current UI): list with views, ageing and MSME limits, bulk
// payment; New Bill with source of supply, payment terms, cost heads, ITC per line, reverse charge and TDS; and the bill
// page with What's next, Record Payment, Use Credits, Expected Payment Date, Clone, Void and Comments & History.
import Button, { LinkButton } from '../../ui/Button';
import { Checkbox } from '@atlaskit/checkbox';
import EmptyState from '@atlaskit/empty-state';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import SectionMessage, { SectionMessageAction } from '@atlaskit/section-message';
import Textfield from '@atlaskit/textfield';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import Lozenge from '../../components/Lozenge';
import { DataTable } from '../../components/DataTable';
import { ErrorNotice, Loading, PageHeader, Panel, useConfirm } from '../../components/common';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { toast } from '../../components/Toast';
import { EmailModal } from '../../components/EmailModal';
import { ViewPicker } from '../../components/ViewPicker';
import { ItcCell, ItemTable } from '../../components/ItemTable';
import { HsRecord } from '../../components/HsRecord';
import { FilePick } from '../../components/FilePick';
import { MoreActions } from '../../components/Record';
import { Tabs } from '../../ui/Tabs';
import { ChevronDownIcon, EditIcon } from '../../ui/icons';
import { useIsMobile } from '../../shell/use-is-mobile';
import { activeWorkspace, api } from '../../lib/api';
import { API_URL } from '../../config';
import { formatDate } from '../../lib/leads';
import { poNumber, type PoDetail } from '../../lib/purchase';
import { allGstRates, quoteTotals, units } from '../../lib/quote-math';
import { inr2, inr0, inrFull } from '../../lib/quotations';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { useFirmTypes } from '../auth/fields';
import { addDays, DateNoteModal, HistoryPanel, type HistoryItem, nowIst, num, ProjectSelect, tdsKey, VendorSelect } from './pickers';
import { ExpenseModal } from './ExpensePages';
import { CreditModal } from './VendorPages';
import { Figures, PhoneRows, PurchaseHead } from './parts';

const t = labels.pay;
export const billNumber = (n: number) => `BILL-${String(n).padStart(4, '0')}`;
export const creditNumber = (n: number) => `VC-${String(n).padStart(4, '0')}`;
export const paymentMadeNumber = (n: number | null) => (n ? `PM-${String(n).padStart(4, '0')}` : '—');
const unitLabel = (key: string) => units.find((u) => u.key === key)?.label ?? key;
const shownStatus = (b: { status: string; overdueDays: number }) => (b.overdueDays > 0 ? 'overdue' : b.status);
const appearance: Record<string, 'default' | 'success' | 'removed'> = { open: 'default', partially_paid: 'default', paid: 'success', void: 'default', overdue: 'removed' };
const statusText = (b: { status: string; overdueDays: number }) => (b.overdueDays > 0 ? t.overdueBy(b.overdueDays) : (labels.purchase.billStatus[b.status] ?? b.status));
export const costHeads = ['Civil', 'Masonry and plaster', 'Electrical', 'Plumbing', 'Flooring and tiling', 'Carpentry', 'False ceiling', 'Painting', 'Fabrication', 'Glass and aluminium', 'Hardware and fittings', 'Labour', 'Transport', 'Design fees', 'Other'];
export const modeOptions = Object.entries(labels.quotes.modes).map(([key, label]) => ({ key, label }));

interface BillRow {
  branchId?: string | null;
  id: string;
  number: number;
  vendorBillNumber: string | null;
  vendorId: string | null;
  vendorName: string;
  billDate: string;
  dueDate: string | null;
  status: string;
  total: number;
  paid: number;
  tdsAmount: number;
  reverseCharge: boolean;
  orderId: string | null;
  orderNumber: number | null;
  projectId: string | null;
  projectName: string | null;
  msme: boolean;
  hasAttachment: boolean;
  balance: number;
  overdueDays: number;
  msmeDaysLeft: number | null;
}

interface PayablesRow {
  vendorId: string;
  vendorName: string;
  msme: boolean;
  current: number;
  d15: number;
  d30: number;
  d45: number;
  over45: number;
  total: number;
  oldestDays: number;
}

const usePaidThrough = () => useQuery({ queryKey: ['paid-through'], queryFn: () => api<{ paidThrough: string[] }>('/api/expenses?view=invoiced') }).data?.paidThrough ?? ['Bank account', 'Cash', 'Petty cash'];
const useOpenBills = (vendorId?: string, enabled = true) =>
  useQuery({ queryKey: ['purchase-bills', 'open', vendorId ?? ''], enabled, queryFn: () => api<{ bills: BillRow[] }>(`/api/purchase-bills?view=open&sort=due&dir=asc${vendorId ? `&vendorId=${vendorId}` : ''}`) });

/** Pay a vendor: their one open bill in the payment window, or all of them together. */
export function PayVendor({ vendorId, onClose }: { vendorId: string; onClose: () => void }) {
  const queryClient = useQueryClient();
  const through = usePaidThrough();
  const q = useOpenBills(vendorId);
  const bills = q.data?.bills ?? [];
  if (!q.data) return null;
  if (bills.length === 1) return <PayModal data={{ bill: bills[0]!, balance: bills[0]!.balance, paidThrough: through }} onClose={onClose} onDone={() => queryClient.invalidateQueries()} />;
  return <BulkPayModal bills={bills} onClose={() => { void queryClient.invalidateQueries(); onClose(); }} />;
}

/** "Record payment" with no bill in hand yet: choose the bill, then pay it. */
export function PayAnyBill({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const through = usePaidThrough();
  const q = useOpenBills();
  const [id, setId] = useState<string | null>(null);
  const bills = q.data?.bills ?? [];
  const bill = bills.find((b) => b.id === id) ?? null;
  return (
    <PayModal
      key={id ?? 'none'}
      data={{ bill, balance: bill?.balance ?? 0, paidThrough: through }}
      before={
        q.data && !bills.length ? (
          <p>{t.nothingToPay}</p>
        ) : (
          <SelectField
            id="pay-bill"
            label={labels.payment.bill}
            options={bills.map((b) => ({ key: b.id, label: `${b.vendorName} · ${inr0(b.balance)} · ${b.vendorBillNumber ?? billNumber(b.number)}` }))}
            value={id}
            onChange={setId}
          />
        )
      }
      onClose={onClose}
      onDone={() => queryClient.invalidateQueries()}
    />
  );
}

/** What is payable to each vendor, by how late it is (Zoho Books' AP Aging Summary), with MSME vendors marked. */
export function PayablesAgeing() {
  const { can } = useSession();
  const [paying, setPaying] = useState<string | null>(null);
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const q = useQuery({ queryKey: ['payables-ageing'], queryFn: () => api<{ rows: PayablesRow[] }>('/api/purchase-bills/ageing') });
  const rows = q.data?.rows ?? [];
  const total = rows.reduce((x, r) => x + r.total, 0);
  // Only the ages that have something in them: a column of dashes tells nobody anything.
  // Nothing late yet: "Payable" already says it.
  const late = (['d15', 'd30', 'd45', 'over45'] as const).filter((c) => rows.some((r) => r[c] > 0));
  const ages = late.length ? (['current', ...late] as const) : [];
  return (
    <>
      <PurchaseHead area="bills" view="ageing" actions={can('purchase.create') && <LinkButton appearance="primary" href="/app/purchase/bills?new=1">{t.newBill}</LinkButton>} />
      <ErrorNotice error={q.error} />
      <div className="toolbar">
        <ViewPicker label={t.tabs.bills} views={[...Object.keys(t.billViews).map((key) => ({ key, label: t.billViews[key] ?? key })), { key: 'vendor', label: t.sub.ageing }]} active="vendor" onChange={(k) => k !== 'vendor' && navigate(k === 'all' ? '/app/purchase/bills' : `/app/purchase/bills?view=${k}`)} />
      </div>
      <Panel>
        {q.isPending ? (
          <Loading />
        ) : rows.length === 0 ? (
          <p className="muted">{t.payablesNone}</p>
        ) : isMobile ? (
          <>
            <Figures items={[{ label: t.payablesCols.total, value: inr0(total) }]} />
            <PhoneRows
              rows={rows.map((r) => ({
                key: r.vendorId,
                to: `/app/purchase/vendors/${r.vendorId}`,
                title: r.vendorName,
                meta: [...ages.filter((c) => r[c] > 0 && c !== 'current').map((c) => `${t.payablesCols[c]} ${inr0(r[c])}`), r.msme ? (r.oldestDays > 45 ? t.payablesMsmeLate(r.oldestDays) : t.payablesMsme) : null],
                amount: inr0(r.total),
              }))}
            />
          </>
        ) : (
          <div className="rate-matrix-wrap">
            <table className="budget-table">
              <thead>
                <tr>
                  <th scope="col">{t.payablesVendor}</th>
                  {ages.map((c) => (
                    <th key={c} scope="col" className="num">
                      {t.payablesCols[c]}
                    </th>
                  ))}
                  <th scope="col" className="num">{t.payable}</th>
                  <th scope="col">
                    <span className="visually-hidden">{t.recordPayment}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.vendorId}>
                    <th scope="row">
                      <span className="cell-stack">
                        <Link to={`/app/purchase/vendors/${r.vendorId}`}>{r.vendorName}</Link>
                        {r.msme && <span className={r.oldestDays > 45 ? 'text-danger' : 'muted'}>{r.oldestDays > 45 ? t.payablesMsmeLate(r.oldestDays) : t.payablesMsme}</span>}
                      </span>
                    </th>
                    {ages.map((c) => (
                      <td key={c} className={c !== 'current' && r[c] > 0 ? 'num text-danger' : 'num'}>
                        {r[c] ? inr0(r[c]) : ''}
                      </td>
                    ))}
                    <td className="num strong">{inr0(r.total)}</td>
                    <td className="num">{can('purchase.edit') && <Button spacing="compact" onClick={() => setPaying(r.vendorId)} aria-label={`${t.recordPayment}: ${r.vendorName}`}>{t.recordPayment}</Button>}</td>
                  </tr>
                ))}
                <tr>
                  <th scope="row" className="strong">{t.payablesCols.total}</th>
                  {ages.map((c) => (
                    <td key={c} className="num strong">
                      {inr0(rows.reduce((x, r) => x + r[c], 0))}
                    </td>
                  ))}
                  <td className="num strong">{inr0(total)}</td>
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      {paying && <PayVendor vendorId={paying} onClose={() => setPaying(null)} />}
    </>
  );
}

export function BillsList() {
  const [params, setParams] = useSearchParams();
  const { can } = useSession();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const through = usePaidThrough();
  const view = params.get('view') ?? 'all';
  const [paying, setPaying] = useState<BillRow[] | null>(null);
  const [one, setOne] = useState<BillRow | null>(null);
  const q = useQuery({ queryKey: ['purchase-bills'], queryFn: () => api<{ bills: BillRow[]; owed: number; overdue: number; dueWeek: number }>('/api/purchase-bills') });
  const all = q.data?.bills ?? [];
  const match = (b: BillRow, k: string) => k === 'all' || (k === 'open' ? b.status === 'open' || b.status === 'partially_paid' : k === 'overdue' ? b.overdueDays > 0 : b.status === k);
  const rows = all.filter((b) => match(b, view));
  const show = (k: string) => setParams(k === 'all' ? {} : { view: k });
  const tag = (b: BillRow) => <Lozenge appearance={appearance[shownStatus(b)] ?? 'default'}>{statusText(b)}</Lozenge>;
  const newBill = can('purchase.create') && <Button appearance="primary" onClick={() => setParams(view === 'all' ? { new: '1' } : { view, new: '1' })}>{t.newBill}</Button>;
  const picker = <ViewPicker label={t.tabs.bills} views={[...Object.keys(t.billViews).map((key) => ({ key, label: t.billViews[key] ?? key, count: all.filter((b) => match(b, key)).length })), { key: 'vendor', label: t.sub.ageing }]} active={view} onChange={(k) => (k === 'vendor' ? navigate('/app/purchase/ageing') : show(k))} />;
  const empty = <EmptyState header={labels.purchase.noBills} />;
  return (
    <>
      <PurchaseHead area="bills" view="bills" actions={newBill} />
      {q.data && q.data.owed > 0 && (
        <Figures
          items={[
            { label: t.owedTile, value: inr0(q.data.owed), onClick: () => show('open') },
            { label: t.overdueTile, value: inr0(q.data.overdue), late: true, hide: !q.data.overdue, onClick: () => show('overdue') },
            { label: t.dueWeekTile, value: inr0(q.data.dueWeek), hide: !q.data.dueWeek },
          ]}
        />
      )}
      <ErrorNotice error={q.error} />
      <div className="list-panel">
        {q.isPending ? (
          <Loading />
        ) : isMobile ? (
          <>
            <div className="toolbar">{picker}</div>
            {rows.length === 0 ? (
              empty
            ) : (
              <PhoneRows
                rows={rows.map((b) => ({
                  key: b.id,
                  to: `/app/purchase/bills/${b.id}`,
                  title: b.vendorName,
                  meta: [b.vendorBillNumber ?? billNumber(b.number), formatDate(b.billDate), b.balance > 0 && b.dueDate ? t.dueOn(formatDate(b.dueDate)) : null, b.projectName],
                  amount: inr0(b.balance > 0 ? b.balance : b.total),
                  tag: tag(b),
                }))}
              />
            )}
          </>
        ) : (
          <DataTable
            id="purchase-bills"
            ownViews
            noun={(n) => `${n} ${n === 1 ? 'bill' : 'bills'}`}
            rows={rows}
            rowKey={(b) => b.id}
            rowHref={(b) => `/app/purchase/bills/${b.id}`}
            exportName="bills"
            toolbar={picker}
            bulk={can('purchase.edit') ? [{ label: t.bulkPay, run: (sel) => setPaying(sel.filter((b) => b.balance > 0)) }] : undefined}
            rowActions={can('purchase.edit') ? (b) => b.balance > 0 && <Button spacing="compact" onClick={() => setOne(b)}>{t.recordPayment}</Button> : undefined}
            empty={empty}
            columns={[
              {
                key: 'vendor',
                label: t.vendor,
                fixed: true,
                value: (b) => b.vendorName,
                render: (b) => (
                  <span className="cell-stack">
                    <Link to={`/app/purchase/bills/${b.id}`} className="strong" onClick={(e) => e.stopPropagation()}>{b.vendorName}</Link>
                    <span className="muted">{[b.vendorBillNumber ?? billNumber(b.number), b.projectName].filter(Boolean).join(' · ')}</span>
                    {b.msmeDaysLeft !== null && b.msmeDaysLeft <= 10 && <span className={b.msmeDaysLeft < 0 ? 'text-danger' : 'text-warning'}>{t.msmeLeft(b.msmeDaysLeft)}</span>}
                  </span>
                ),
              },
              { tabletHidden: true, key: 'date', label: t.billDate, value: (b) => b.billDate, filter: 'date', render: (b) => formatDate(b.billDate) },
              { hidden: true, key: 'number', label: labels.purchase.billNo, value: (b) => billNumber(b.number), render: (b) => billNumber(b.number) },
              { hidden: true, key: 'order', label: labels.purchase.order, value: (b) => (b.orderNumber ? poNumber(b.orderNumber) : null), render: (b) => (b.orderId && b.orderNumber ? <Link to={`/app/purchase/${b.orderId}`}>{poNumber(b.orderNumber)}</Link> : '') },
              { hidden: true, key: 'project', label: t.project, value: (b) => b.projectName, render: (b) => b.projectName ?? '' },
              { key: 'due', label: t.dueDate, value: (b) => b.dueDate, filter: 'date', render: (b) => (b.dueDate && b.balance > 0 ? <span className={b.overdueDays > 0 ? 'text-danger' : undefined}>{formatDate(b.dueDate)}</span> : '') },
              { key: 'status', label: t.colStatus, value: (b) => statusText(b), render: tag },
              { key: 'amount', label: t.total, align: 'end', value: (b) => b.total, filter: 'number', render: (b) => inr0(b.total) },
              { key: 'balance', label: t.balanceDue, align: 'end', value: (b) => b.balance, filter: 'number', render: (b) => (b.balance > 0 ? <span className="strong">{inr0(b.balance)}</span> : '') },
            ]}
          />
        )}
      </div>
      {params.has('new') && can('purchase.create') && <ExpenseModal expense={null} startAs="later" paidThrough={through} onClose={() => setParams(view === 'all' ? {} : { view }, { replace: true })} onDone={() => queryClient.invalidateQueries({ queryKey: ['expenses'] })} />}
      {paying && paying.length > 0 && <BulkPayModal bills={paying} onClose={() => setPaying(null)} />}
      {one && <PayModal data={{ bill: one, balance: one.balance, paidThrough: through }} onClose={() => setOne(null)} onDone={async () => { await queryClient.invalidateQueries({ queryKey: ['purchase-bills'] }); }} />}
    </>
  );
}

// ---------- New bill and edit ----------

interface Line {
  key: string;
  orderItemId: string | null;
  description: string;
  hsnSac: string;
  costCode: string;
  quantity: string;
  unit: string;
  rate: string;
  gstRate: string;
  itcEligible: boolean;
}

interface OrderLine {
  id: string;
  rate: number;
  quantity: number;
  receivedQty: number;
  billedQty: number;
}

interface BillDetail {
  bill: BillRow & {
    vendorGstin: string | null;
    vendorState: string | null;
    costCode: string | null;
    notes: string | null;
    attachmentName: string | null;
    subtotal: number;
    discountTotal: number;
    taxable: number;
    cgst: number;
    sgst: number;
    igst: number;
    roundOff: number;
    paymentTermsDays: number | null;
    tdsSection: string | null;
    tdsRate: number | null;
    expectedPaymentDate: string | null;
    voidReason: string | null;
  };
  items: Array<{ id: string; orderItemId: string | null; description: string; hsnSac: string | null; unit: string; quantity: number; rate: number; discountPercent: number; gstRate: number; amount: number; itcEligible: boolean; costCode: string | null }>;
  payments: Array<{ id: string; number: number | null; amount: number; tds: number; paidOn: string; mode: string; paidThrough: string | null; reference: string | null; note: string | null; creditId: string | null; byName: string | null }>;
  order: { id: string; number: number; referenceNumber: string | null } | null;
  orderLines: OrderLine[];
  project: { id: string; name: string } | null;
  interState: boolean;
  paymentModes: string[];
  history: HistoryItem[];
  vendor: { msme: boolean; gstTreatment: string | null };
  credits: Array<{ id: string; number: number; kind: string; date: string; balance: number }>;
  itc: { claimable: number; blocked: number };
  balance: number;
  overdueDays: number;
  msmeDaysLeft: number | null;
  paidThrough: string[];
  vendorEmail: string | null;
}

type Profile = { paymentTermsDays: number | null; tdsSection: string | null; tdsRate: number | null; gstTreatment?: string | null } | null;

let lineSeq = 0;
const blankLine = (costCode = ''): Line => ({ key: `n${++lineSeq}`, orderItemId: null, description: '', hsnSac: '', costCode, quantity: '1', unit: 'nos', rate: '', gstRate: '0', itcEligible: true });

export function BillFormPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  // "New bill" on an order: the order's lines are filled in, and nothing is saved until the vendor's paper is typed.
  const orderId = id ? null : params.get('order');
  const q = useQuery({ queryKey: ['purchase-bill', id], queryFn: () => api<BillDetail>(`/api/purchase-bills/${id}`), enabled: Boolean(id) });
  const order = useQuery({ queryKey: ['purchase', 'detail', orderId], enabled: Boolean(orderId), queryFn: () => api<PoDetail>(`/api/purchase-orders/${orderId}`) });
  const vendorId = order.data?.order.vendorId;
  const vendor = useQuery({ queryKey: ['vendor', vendorId], enabled: Boolean(vendorId), queryFn: () => api<{ profile: Profile }>(`/api/vendors/${vendorId}`) });
  if ((id && q.isPending) || (orderId && (order.isPending || (vendorId && vendor.isPending)))) return <Loading />;
  if (id && !q.data) return <ErrorNotice error={q.error} />;
  if (orderId && !order.data) return <ErrorNotice error={order.error} />;
  return <BillForm key={id ?? orderId ?? 'new'} data={q.data ?? null} from={order.data ? { po: order.data, terms: vendorTerms(vendor.data?.profile ?? null) } : null} />;
}

/** What an order line still has to be billed: what has arrived, or if nothing has, what was ordered. */
function unbilledLines(po: PoDetail): Line[] {
  const came = po.items.some((i) => Number(i.receivedQty) > 0);
  return po.items.flatMap((i) => {
    const left = Math.round(((came ? Number(i.receivedQty) : Number(i.quantity) - Number(i.cancelledQty ?? 0)) - Number(i.billedQty ?? 0)) * 1000) / 1000;
    return left > 0 ? [{ ...blankLine(), orderItemId: i.id, description: i.description, hsnSac: i.hsnSac ?? '', unit: i.unit, quantity: String(left), rate: String(Number(i.rate ?? 0)), gstRate: String(Number(i.gstRate)) }] : [];
  });
}

function vendorTerms(p: Profile) {
  if (!p) return {};
  const terms = p.paymentTermsDays !== null && t.termOptions.some((o) => o.key === String(p.paymentTermsDays)) ? String(p.paymentTermsDays) : undefined;
  const tds = tdsKey(p.tdsSection, p.tdsRate);
  return { gstRegistered: p.gstTreatment === 'registered', ...(terms ? { terms } : {}), ...(tds && t.tdsOptions.some((o) => o.key === tds) ? { tds } : {}) };
}

/** On a new bill, the vendor's orders still to bill (Zoho offers open POs on a new bill): one click bills an order. */
/** Said while the bill is being typed: this contractor's labour on this job is already counted from attendance. */
export function LabourCounted({ vendorId, projectId, who }: { vendorId: string; projectId: string; who: string }) {
  const q = useQuery({ queryKey: ['vendor-labour', vendorId, projectId], queryFn: () => api<{ amount: number; days: number; from: string | null; to: string | null }>(`/api/vendors/${vendorId}/labour?projectId=${projectId}`, { quiet: true }), retry: false });
  const d = q.data;
  if (!d?.amount) return null;
  return <SectionMessage appearance="warning">{t.labourCounted(who, inr0(d.amount), d.days, formatDate(d.from!), formatDate(d.to!))}</SectionMessage>;
}

export function OrdersToBill({ vendorId, carry }: { vendorId: string; carry?: Carried }) {
  const navigate = useNavigate();
  const q = useQuery({ queryKey: ['orders-to-bill', vendorId], queryFn: () => api<{ orders: Array<{ id: string; number: number; total: number }> }>(`/api/purchase-orders?status=to_bill&vendorId=${vendorId}`) });
  const orders = q.data?.orders ?? [];
  if (!orders.length) return null;
  return (
    <SectionMessage
      title={t.openOrdersTitle(orders.length)}
      actions={orders.slice(0, 5).map((o) => (
        <SectionMessageAction key={o.id} onClick={() => navigate(`/app/purchase/bills/new?order=${o.id}`, { state: { bill: carry } })}>
          {t.openOrderAction(poNumber(o.number), inr0(o.total))}
        </SectionMessageAction>
      ))}
    >
      {null}
    </SectionMessage>
  );
}

/** What the money window hands over to the full bill. */
export interface Carried {
  vendor?: { id: string; label: string } | null;
  vendorName?: string;
  project?: { id: string; label: string } | null;
  amount?: string;
  description?: string;
  file?: File | null;
  billNumber?: string;
  billDate?: string;
}

function BillForm({ data, from }: { data: BillDetail | null; from: { po: PoDetail; terms: ReturnType<typeof vendorTerms> } | null }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const carried = (useLocation().state as { bill?: Carried } | null)?.bill;
  const { workspace } = useSession();
  const states = (useFirmTypes().data?.states ?? []).map((s) => ({ key: s.key, label: s.label }));
  const b = data?.bill;
  const po = from?.po;
  const terms = b ? (b.paymentTermsDays === null ? 'custom' : String(b.paymentTermsDays)) : '15';
  const [h, setH] = useState({
    vendor: b?.vendorId ? { id: b.vendorId, label: b.vendorName } : po?.order.vendorId ? { id: po.order.vendorId, label: po.order.vendorName } : (carried?.vendor ?? null),
    vendorName: b?.vendorName ?? po?.order.vendorName ?? carried?.vendor?.label ?? carried?.vendorName ?? '',
    vendorGstin: b?.vendorGstin ?? po?.order.vendorGstin ?? '',
    vendorState: b?.vendorState ?? po?.order.vendorState ?? workspace?.state ?? '',
    vendorBillNumber: b?.vendorBillNumber ?? carried?.billNumber ?? '',
    billDate: b?.billDate ?? carried?.billDate ?? nowIst(),
    terms: t.termOptions.some((o) => o.key === terms) ? terms : 'custom',
    dueDate: b?.dueDate ?? '',
    project: b?.projectId && data?.project ? { id: data.project.id, label: data.project.name } : po?.project ? { id: po.project.id, label: po.project.name } : (carried?.project ?? null),
    gstRegistered: data?.vendor?.gstTreatment === 'registered',
    reverseCharge: b?.reverseCharge ?? false,
    tds: b ? tdsKey(b.tdsSection, b.tdsRate) : '',
    tdsOverride: '',
    notes: b?.notes ?? '',
    ...from?.terms,
  });
  const [lines, setLines] = useState<Line[]>(
    data?.items.length
      ? data.items.map((i) => ({ key: i.id, orderItemId: i.orderItemId, description: i.description, hsnSac: i.hsnSac ?? '', costCode: i.costCode ?? '', quantity: String(Number(i.quantity)), unit: i.unit, rate: String(Number(i.rate)), gstRate: String(Number(i.gstRate)), itcEligible: i.itcEligible }))
      : po && unbilledLines(po).length
        ? unbilledLines(po)
        : [{ ...blankLine(), description: carried?.description ?? '', rate: carried?.amount ?? '', ...(carried?.amount ? { gstRate: '0' } : {}) }],
  );
  const [file, setFile] = useState<File | null>(carried?.file ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const vendorParam = data ? null : params.get('vendor');
  // Opening "New bill" from a vendor's page picks that vendor and their usual terms and TDS.
  useEffect(() => {
    if (!vendorParam) return;
    let live = true;
    void api<{ vendor: { id: string; name: string; company: string | null; gstin: string | null; state: string | null }; profile: Profile }>(`/api/vendors/${vendorParam}`).then((v) => {
      if (!live) return;
      setH((cur) => ({ ...cur, vendor: { id: v.vendor.id, label: v.vendor.company ? `${v.vendor.company} (${v.vendor.name})` : v.vendor.name }, vendorName: v.vendor.company ?? v.vendor.name, vendorGstin: v.vendor.gstin ?? '', vendorState: v.vendor.state ?? cur.vendorState, ...vendorTerms(v.profile) }));
    });
    return () => {
      live = false;
    };
  }, [vendorParam]);
  const items = lines.filter((l) => l.description.trim()).map((l) => ({ quantity: num(l.quantity), rate: num(l.rate), discountPercent: 0, gstRate: num(l.gstRate) }));
  const totals = quoteTotals(items, workspace?.state ?? null, h.vendorState || null);
  const tdsOpt = t.tdsOptions.find((o) => o.key === h.tds);
  const tdsAuto = tdsOpt ? Math.round((totals.taxable * tdsOpt.rate) / 100) : 0;
  const tdsAmount = h.tdsOverride ? num(h.tdsOverride) : tdsAuto;
  const gstOptions = (workspace?.gstRates ?? [...allGstRates]).map((g) => ({ key: String(g), label: `${g}%` }));
  const due = h.terms === 'custom' ? h.dueDate : addDays(h.billDate, Number(h.terms));
  const ordered = new Map<string, OrderLine>((po ? po.items.map((i) => ({ id: i.id, rate: Number(i.rate ?? 0), quantity: Number(i.quantity), receivedQty: Number(i.receivedQty), billedQty: Number(i.billedQty ?? 0) })) : (data?.orderLines ?? []).map((i) => ({ ...i, billedQty: i.billedQty - (data?.items ?? []).filter((x) => x.orderItemId === i.id).reduce((n, x) => n + Number(x.quantity), 0) }))).map((i) => [i.id, i]));
  const against = (l: Line) => {
    const o = l.orderItemId ? ordered.get(l.orderItemId) : undefined;
    if (!o) return null;
    const dearer = Math.abs(num(l.rate) - Number(o.rate)) > 0.005;
    const tooMany = num(l.quantity) > Number(o.receivedQty) - Number(o.billedQty) + 1e-9;
    const unit = unitLabel(l.unit);
    return (
      <span className="order-check">
        <span className={dearer ? 'text-warning' : 'muted'}>{t.check.rate(inr2(Number(o.rate)))}</span>
        <span className={tooMany ? 'text-warning' : 'muted'}>{Number(o.receivedQty) > 0 ? t.check.received(Number(o.receivedQty), unit) : t.check.notReceived}</span>
        {Number(o.billedQty) > 0 && <span className="muted">{t.check.billed(Number(o.billedQty), unit)}</span>}
      </span>
    );
  };
  const orderNo = po ? poNumber(po.order.number) : data?.order ? poNumber(data.order.number) : null;
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const json = {
        vendorId: h.vendor?.id ?? null,
        projectId: h.project?.id ?? null,
        vendorName: h.vendorName.trim() || h.vendor?.label || '',
        vendorGstin: h.vendorGstin || null,
        vendorState: h.vendorState || null,
        vendorBillNumber: h.vendorBillNumber || null,
        billDate: h.billDate,
        paymentTermsDays: h.terms === 'custom' ? null : Number(h.terms),
        dueDate: h.terms === 'custom' ? h.dueDate || null : null,
        costCode: b?.costCode ?? null,
        reverseCharge: h.reverseCharge,
        tdsSection: tdsOpt?.section ?? null,
        tdsRate: tdsOpt?.rate ?? null,
        tdsAmount: h.tdsOverride ? num(h.tdsOverride) : null,
        notes: h.notes || null,
        items: lines
          .filter((l) => l.description.trim())
          .map((l) => ({ orderItemId: l.orderItemId, description: l.description.trim(), hsnSac: l.hsnSac || null, unit: l.unit, quantity: num(l.quantity), rate: num(l.rate), discountPercent: 0, gstRate: num(l.gstRate), itcEligible: l.itcEligible, costCode: l.costCode || null })),
      };
      let billId = b?.id ?? '';
      if (b) await api(`/api/purchase-bills/${b.id}`, { method: 'PUT', json });
      else billId = (await api<{ bill: { id: string } }>('/api/purchase-bills', { method: 'POST', json: { ...json, orderId: po?.order.id ?? null } })).bill.id;
      if (!b && file) {
        const form = new FormData();
        form.append('file', file);
        // The bill is saved either way; a photo that did not go up is added from the bill.
        await api(`/api/purchase-bills/${billId}/attachment`, { method: 'POST', body: form }).catch((e: Error) => toast(e.message, { kind: 'warning' }));
      }
      await queryClient.invalidateQueries({ queryKey: ['purchase-bills'] });
      await queryClient.invalidateQueries({ queryKey: ['purchase-bill'] });
      await queryClient.invalidateQueries({ queryKey: ['purchase'] });
      toast(b ? labels.common.saved : t.billSaved(json.vendorName));
      navigate(`/app/purchase/bills/${billId}`, { replace: true });
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };

  /** The same test the saved bill uses: GST is claimed from a registered vendor, or paid by us under reverse charge. */
  const canClaim = Boolean(h.vendorGstin) || h.reverseCharge || h.gstRegistered || !h.vendorName;
  return (
    <>
      <PageHeader crumbs={[{ label: t.tabs.bills, to: '/app/purchase/bills' }]} title={b ? `${t.editBill} ${billNumber(b.number)}` : orderNo ? t.newBillFor(orderNo) : t.newBill} />
      <ErrorNotice error={error} />
      {!b && !po && h.vendor && <OrdersToBill vendorId={h.vendor.id} carry={{ billNumber: h.vendorBillNumber, billDate: h.billDate, file }} />}
      {po && !unbilledLines(po).length && <SectionMessage appearance="warning">{t.allBilled(orderNo!, po.items.some((i) => Number(i.receivedQty) > 0 && Number(i.receivedQty) + Number(i.cancelledQty ?? 0) < Number(i.quantity)))}</SectionMessage>}
      {h.vendor && h.project && <LabourCounted vendorId={h.vendor.id} projectId={h.project.id} who={h.vendor.label} />}
      <form
        className="stack form-capped"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <Panel>
          <div className="form-grid">
            <VendorSelect
              id="bf-vendor"
              required
              label={t.vendorPick}
              value={h.vendor ?? (h.vendorName ? { id: '', label: h.vendorName } : null)}
              isDisabled={Boolean(b?.orderId ?? po)}
              onName={(name) => setH({ ...h, vendor: null, vendorName: name })}
              onChange={(v) => {
                if (!v) return setH({ ...h, vendor: null, vendorName: '' });
                setH({ ...h, vendor: { id: v.id, label: v.label }, vendorName: v.company ?? v.name, vendorGstin: v.gstin ?? '', vendorState: v.state ?? h.vendorState, gstRegistered: false });
                void api<{ profile: Profile }>(`/api/vendors/${v.id}`).then((r) => setH((cur) => ({ ...cur, ...vendorTerms(r.profile) })));
              }}
            />
            <TextField id="bf-no" label={t.vendorBillNo} required autoFocus={Boolean(po)} value={h.vendorBillNumber} onChange={(vendorBillNumber) => setH({ ...h, vendorBillNumber })} />
            <TextField id="bf-date" label={t.billDate} type="date" required value={h.billDate} onChange={(billDate) => setH({ ...h, billDate })} />
            <SelectField id="bf-terms" label={t.terms} options={[...t.termOptions]} value={h.terms} onChange={(v) => setH({ ...h, terms: v ?? '15', dueDate: v === 'custom' ? due : h.dueDate })} hint={h.terms !== 'custom' && h.billDate ? t.dueOn(formatDate(due)) : undefined} />
            {h.terms === 'custom' && <TextField id="bf-due" label={t.dueDate} type="date" value={h.dueDate} onChange={(dueDate) => setH({ ...h, dueDate })} />}
            <ProjectSelect id="bf-project" label={t.project} value={h.project} onChange={(project) => setH({ ...h, project })} />
          </div>
        </Panel>
        <Panel title={t.lines}>
          <ItemTable
            id="bill-items"
            rows={lines}
            onChange={setLines}
            catalogue="purchase"
            gstOptions={gstOptions}
            newRow={(patch) => ({ ...blankLine(lines[lines.length - 1]?.costCode ?? ''), ...patch, gstRate: h.vendorGstin ? (patch?.gstRate ?? '18') : '0' })}
            note={against}
            extra={[
              { key: 'head', label: t.colHead, cell: (l, i, set) => <SelectField id={`bf-head-${l.key}`} label={`${t.colHead} ${i + 1}`} placeholder={t.colHead} options={costHeads.map((c) => ({ key: c, label: c }))} value={l.costCode || null} clearable onChange={(v) => set({ costCode: v ?? '' })} /> },
              { key: 'itc', label: t.colItc, cell: (l, i, set) => (num(l.gstRate) <= 0 ? null : !canClaim ? <span className="muted">{t.itcNoGstin}</span> : <ItcCell index={i} checked={l.itcEligible} onChange={(itcEligible) => set({ itcEligible })} />) },
            ]}
          />
          <dl className="qdoc-totals">
            {totals.cgst + totals.sgst + totals.igst > 0 && (
              <>
                <dt>{t.taxable}</dt>
                <dd>{inr2(totals.taxable)}</dd>
                {totals.interState ? (
                  <>
                    <dt>{t.igst}</dt>
                    <dd>{inr2(totals.igst)}</dd>
                  </>
                ) : (
                  <>
                    <dt>{t.cgst}</dt>
                    <dd>{inr2(totals.cgst)}</dd>
                    <dt>{t.sgst}</dt>
                    <dd>{inr2(totals.sgst)}</dd>
                  </>
                )}
              </>
            )}
            {totals.roundOff !== 0 && (
              <>
                <dt>{t.roundOff}</dt>
                <dd>{inr2(totals.roundOff)}</dd>
              </>
            )}
            <dt className="qdoc-grand">{t.total}</dt>
            <dd className="qdoc-grand">{inr2(totals.total)}</dd>
            {tdsAmount > 0 && (
              <>
                <dt>{t.tds}</dt>
                <dd>{`− ${inr2(tdsAmount)}`}</dd>
                <dt className="strong">{t.payableVendor}</dt>
                <dd className="strong">{inr2(totals.total - tdsAmount)}</dd>
              </>
            )}
          </dl>
        </Panel>
        {!b && (
          <div className="field">
            <span className="field-legend">{t.photoOfBill}</span>
            <FilePick id="bf-photo" accept="image/*,application/pdf" files={file ? [file] : []} onFiles={(f) => setFile(f[0] ?? null)} />
          </div>
        )}
        <div className="folds">
          <details className="fold">
            <summary>
              <span className="fold-title">{t.gstAndTds}</span>
              <ChevronDownIcon label="" size="small" color="currentColor" />
            </summary>
            <div className="form">
              <div className="form-grid">
                <TextField id="bf-gstin" label={labels.purchase.vendorGstin} value={h.vendorGstin} onChange={(vendorGstin) => setH({ ...h, vendorGstin: vendorGstin.toUpperCase() })} />
                <SelectField id="bf-state" label={t.sourceOfSupply} options={states} value={h.vendorState || null} onChange={(v) => setH({ ...h, vendorState: v ?? '' })} />
                <SelectField id="bf-tds" label={t.tdsSection} options={[{ key: '', label: t.tdsNone }, ...t.tdsOptions.map((o) => ({ key: o.key, label: o.label }))]} value={h.tds} onChange={(v) => setH({ ...h, tds: v ?? '', tdsOverride: '' })} />
                {tdsOpt && <TextField id="bf-tdsamt" label={t.tdsAmount} inputMode="decimal" value={h.tdsOverride || String(tdsAuto)} onChange={(x) => setH({ ...h, tdsOverride: x })} />}
              </div>
              <Checkbox label={t.reverseCharge} isChecked={h.reverseCharge} onChange={(e) => setH({ ...h, reverseCharge: e.currentTarget.checked })} />
              <TextAreaField id="bf-notes" label={t.notes} value={h.notes} onChange={(notes) => setH({ ...h, notes })} rows={2} />
            </div>
          </details>
        </div>
        <div className="form-actions form-actions-sticky">
          <Button appearance="subtle" onClick={() => navigate(b ? `/app/purchase/bills/${b.id}` : po ? `/app/purchase/${po.order.id}` : '/app/purchase/bills')}>{labels.common.cancel}</Button>
          <Button appearance="primary" type="submit" isLoading={busy}>{t.saveBill}</Button>
        </div>
      </form>
    </>
  );
}

// ---------- Bill page ----------

export function BillPage() {
  const { id = '' } = useParams();
  const { can } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [askConfirm, confirmDialog] = useConfirm();
  const [modal, setModal] = useState<'pay' | 'credit' | 'credits' | 'expected' | 'void' | 'email' | null>(null);
  const { workspace } = useSession();
  const [tab, setTab] = useState<'payments' | 'history'>('payments');
  const [error, setError] = useState<Error | null>(null);
  const q = useQuery({ queryKey: ['purchase-bill', id], queryFn: () => api<BillDetail>(`/api/purchase-bills/${id}`) });
  if (q.isPending) return <Loading />;
  if (!q.data) return <><BackLink to="/app/purchase/bills">{t.tabs.bills}</BackLink><ErrorNotice error={q.error} /></>;
  const d = q.data;
  const { bill: b, items, payments } = d;
  const shown = shownStatus({ status: b.status, overdueDays: d.overdueDays });
  // Line by line against the order: the order's rate, and no more billed than has arrived.
  const offOrder = (i: BillDetail['items'][number]) => {
    const o = d.orderLines.find((x) => x.id === i.orderItemId);
    if (!o || b.status === 'void') return [];
    return [Math.abs(Number(i.rate) - Number(o.rate)) > 0.005 ? t.check.rate(inr2(Number(o.rate))) : null, o.billedQty > o.receivedQty + 1e-9 ? (o.receivedQty > 0 ? t.check.received(o.receivedQty, unitLabel(i.unit)) : t.check.notReceived) : null].filter((x): x is string => Boolean(x));
  };
  const differs = items.some((i) => offOrder(i).length);
  // What the bill asks above the order's rates, with GST: the credit note to ask the vendor for.
  const above = Math.round(items.reduce((n, i) => { const o = d.orderLines.find((x) => x.id === i.orderItemId); return o ? n + Math.max(0, Number(i.rate) - Number(o.rate)) * Number(i.quantity) * (1 + Number(i.gstRate) / 100) : n; }, 0) * 100) / 100;
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['purchase-bill'] }).then(() => queryClient.invalidateQueries({ queryKey: ['purchase-bills'] }));
  const open = b.status === 'open' || b.status === 'partially_paid';
  const gst = b.cgst + b.sgst + b.igst;
  const attach = async (f: File) => {
    const form = new FormData();
    form.append('file', f);
    try {
      await api(`/api/purchase-bills/${b.id}/attachment`, { method: 'POST', body: form });
      await refresh();
    } catch (err) {
      setError(err as Error);
    }
  };
  return (
    <>
      <HsRecord
        back={{ to: '/app/purchase/bills', label: t.tabs.bills }}
        highlight={
          <>
            <h1 className="hs-name">{`${billNumber(b.number)} · ${b.vendorName}`}</h1>
            <span className="hs-tags">
              <Lozenge appearance={appearance[shown] ?? 'default'}>{shown === 'overdue' ? t.overdueBy(d.overdueDays) : labels.purchase.billStatus[b.status]}</Lozenge>
            </span>
            <span className="hs-sub">
              {[b.vendorBillNumber ? `${t.vendorBillNo} ${b.vendorBillNumber}` : null, formatDate(b.billDate), open && d.balance > 0 ? `${inr2(d.balance)} ${t.balanceDue.toLowerCase()}` : inr2(b.total), open && b.dueDate ? t.dueOn(formatDate(b.dueDate)) : null].filter(Boolean).join(' · ')}
              {open && d.msmeDaysLeft !== null && <span className={d.msmeDaysLeft < 0 ? 'text-danger' : 'text-warning'}>{` · ${t.msmeLeft(d.msmeDaysLeft)}`}</span>}
            </span>
          </>
        }
        buttons={[]}
        primary={<>
            {b.status !== 'void' && can('purchase.edit') && <LinkButton iconBefore={EditIcon} href={`/app/purchase/bills/${b.id}/edit`}>{labels.common.edit}</LinkButton>}
            {open && d.balance > 0 && can('purchase.edit') && <Button appearance="primary" onClick={() => setModal('pay')}>{t.recordPayment}</Button>}
            <MoreActions
              label={t.more}
              items={[
                open && d.credits.length > 0 && can('purchase.edit') && { label: t.useCredits, onClick: () => setModal('credits') },
                b.status !== 'void' && Boolean(b.vendorId) && can('purchase.edit') && { label: t.recordCredit, onClick: () => setModal('credit') },
                open && can('purchase.edit') && { label: t.expectedPayment, onClick: () => setModal('expected') },
                can('purchase.create') && {
                  label: t.clone,
                  onClick: async () => {
                    try {
                      const r = await api<{ bill: { id: string } }>(`/api/purchase-bills/${b.id}/clone`, { method: 'POST' });
                      await queryClient.invalidateQueries({ queryKey: ['purchase-bills'] });
                      navigate(`/app/purchase/bills/${r.bill.id}`);
                    } catch (e) {
                      setError(e as Error);
                    }
                  },
                },
                { label: t.emailBill, onClick: () => setModal('email') },
                b.status !== 'void' && b.paid === 0 && can('purchase.edit') && { label: t.voidBill, onClick: () => setModal('void') },
                b.paid === 0 && can('purchase.delete') && {
                  label: labels.common.delete,
                  onClick: async () => {
                    if (!(await askConfirm({ title: t.deleteBillTitle(billNumber(b.number)), body: t.deleteBillBody, action: labels.common.delete, danger: true }))) return;
                    try {
                      await api(`/api/purchase-bills/${b.id}`, { method: 'DELETE' });
                      toast(t.billDeleted(billNumber(b.number)));
                      await queryClient.invalidateQueries({ queryKey: ['purchase-bills'] });
                      navigate('/app/purchase/bills');
                    } catch (e) {
                      setError(e as Error);
                    }
                  },
                },
              ]}
            />
          </>}
        about={null}
        tabs={[]}
        active=""
        onTab={() => undefined}
        main={
          <div className="stack">
            <ErrorNotice error={error} />
            {b.status === 'void' && b.voidReason && <SectionMessage appearance="discovery">{b.voidReason}</SectionMessage>}
            <Panel title={t.lines}>
              <div className="rate-matrix-wrap">
                <table className="budget-table bill-lines">
                  <thead>
                    <tr>
                      <th scope="col">{t.colItem}</th>
                      <th scope="col" className="num">{t.colQty}</th>
                      <th scope="col" className="num hide-phone">{t.colRate}</th>
                      <th scope="col" className="num hide-phone">{t.colGst}</th>
                      <th scope="col" className="num">{t.colAmount}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((i) => (
                      <tr key={i.id}>
                        <th scope="row">
                          <span className="cell-stack">
                            <span>{i.description}</span>
                            <span className="muted">{[i.costCode, i.hsnSac ? `${t.colHsn} ${i.hsnSac}` : null, i.itcEligible || !Number(i.gstRate) ? null : t.itcBlocked].filter(Boolean).join(' · ')}</span>
                            {offOrder(i).length > 0 && <span className="text-warning">{offOrder(i).join(' · ')}</span>}
                          </span>
                        </th>
                        <td className="num">{`${Number(i.quantity).toLocaleString('en-IN')} ${unitLabel(i.unit)}`}</td>
                        <td className="num hide-phone">{inr2(i.rate)}</td>
                        <td className="num hide-phone">{`${Number(i.gstRate)}%`}</td>
                        <td className="num">{inr2(i.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <dl className="qdoc-totals">
                {gst > 0 && (
                  <>
                    <dt>{t.taxable}</dt>
                    <dd>{inr2(b.taxable)}</dd>
                    {d.interState ? (
                      <>
                        <dt>{t.igst}</dt>
                        <dd>{inr2(b.igst)}</dd>
                      </>
                    ) : (
                      <>
                        <dt>{t.cgst}</dt>
                        <dd>{inr2(b.cgst)}</dd>
                        <dt>{t.sgst}</dt>
                        <dd>{inr2(b.sgst)}</dd>
                      </>
                    )}
                  </>
                )}
                <dt className="qdoc-grand">{t.total}</dt>
                <dd className="qdoc-grand">{inr2(b.total)}</dd>
                {b.tdsAmount > 0 && (
                  <>
                    <dt>{`${t.tds} ${b.tdsSection ?? ''} ${b.tdsRate !== null ? `(${Number(b.tdsRate)}%)` : ''}`.trim()}</dt>
                    <dd>{`− ${inr2(b.tdsAmount)}`}</dd>
                  </>
                )}
                {b.paid > 0 && (
                  <>
                    <dt>{t.paid}</dt>
                    <dd>{inr2(b.paid)}</dd>
                    <dt className="strong">{t.balanceDue}</dt>
                    <dd className="strong">{inr2(d.balance)}</dd>
                  </>
                )}
              </dl>
            </Panel>
            <Tabs label={billNumber(b.number)} value={tab} onChange={setTab} tabs={[{ key: 'payments', label: t.paymentsTabName, count: payments.length }, { key: 'history', label: t.history }]} />
            {tab === 'payments' ? (
              <Panel>
                {payments.length === 0 ? (
                  <p className="muted">{t.noPayments}</p>
                ) : (
                  <PhoneRows
                    rows={payments.map((p) => ({
                      key: p.id,
                      to: `/app/purchase/payments/${p.id}`,
                      title: `${formatDate(p.paidOn)} · ${p.creditId ? t.viaCredit(p.reference ?? '') : (labels.quotes.modes[p.mode] ?? p.mode)}`,
                      meta: [p.number ? paymentMadeNumber(p.number) : null, p.creditId ? null : p.paidThrough, p.creditId ? null : p.reference, p.tds ? `${t.tds} ${inr2(p.tds)}` : null],
                      amount: inr2(p.amount + p.tds),
                    }))}
                  />
                )}
              </Panel>
            ) : (
              <HistoryPanel entity="bill" entityId={b.id} items={d.history} onChange={refresh} />
            )}
          </div>
        }
        right={
          <>
            <Panel title={t.photoOfBill}>
              <div className="stack-sm">
                {b.attachmentName && (
                  <a href={`${API_URL}/api/purchase-bills/${b.id}/attachment?ws=${activeWorkspace.get() ?? ''}`} target="_blank" rel="noopener noreferrer">
                    {b.attachmentName}
                  </a>
                )}
                {can('purchase.edit') && <FilePick id="bill-photo" accept="image/*,application/pdf" files={[]} onFiles={(f) => f[0] && void attach(f[0])} />}
              </div>
            </Panel>
            <Panel title={labels.quotes.summary}>
              <dl className="details">
                <dt>{t.vendor}</dt>
                <dd>{b.vendorId ? <Link to={`/app/purchase/vendors/${b.vendorId}`}>{b.vendorName}</Link> : b.vendorName}</dd>
                {d.project && (
                  <>
                    <dt>{t.project}</dt>
                    <dd>
                      <Link to={`/app/projects/${d.project.id}/purchase`}>{d.project.name}</Link>
                    </dd>
                  </>
                )}
                {d.order && (
                  <>
                    <dt>{labels.purchase.order}</dt>
                    <dd>
                      <Link to={`/app/purchase/${d.order.id}`}>{poNumber(d.order.number)}</Link>
                      {b.status !== 'void' && <span className={differs ? 'text-warning' : 'text-success'}>{` · ${differs ? t.check.differs : t.check.matches}`}</span>}
                    </dd>
                  </>
                )}
                {b.vendorGstin && (
                  <>
                    <dt>GSTIN</dt>
                    <dd>{b.vendorGstin}</dd>
                  </>
                )}
                <RecordBranch kind="bill" id={b.id} value={b.branchId} canEdit={can('purchase.edit') && b.status !== 'void'} />
                {b.paymentTermsDays !== null && (
                  <>
                    <dt>{t.terms}</dt>
                    <dd>{t.termsDays(b.paymentTermsDays)}</dd>
                  </>
                )}
                {b.expectedPaymentDate && (
                  <>
                    <dt>{t.expectedPayment}</dt>
                    <dd>{formatDate(b.expectedPaymentDate)}</dd>
                  </>
                )}
                {d.itc.claimable > 0 && (
                  <>
                    <dt>{t.itcClaimable}</dt>
                    <dd>{inr2(d.itc.claimable)}</dd>
                  </>
                )}
                {d.itc.blocked > 0 && (
                  <>
                    <dt>{t.itcBlocked}</dt>
                    <dd>{inr2(d.itc.blocked)}</dd>
                  </>
                )}
                {b.reverseCharge && (
                  <>
                    <dt>{t.rcmSummary}</dt>
                    <dd>{inr2(gst)}</dd>
                  </>
                )}
              </dl>
            </Panel>
          </>
        }
      />
      {modal === 'pay' && <PayModal data={d} onClose={() => setModal(null)} onDone={refresh} />}
      {modal === 'credits' && <UseCreditsModal data={d} onClose={() => setModal(null)} onDone={refresh} />}
      {modal === 'credit' && <CreditModal kind="credit_note" vendor={{ id: b.vendorId!, label: b.vendorName }} against={{ billId: b.id, amount: above }} onClose={() => setModal(null)} onDone={refresh} />}
      {modal === 'expected' && (
        <DateNoteModal
          title={t.expectedPayment}
          initial={b.expectedPaymentDate ?? b.dueDate ?? nowIst()}
          onClose={() => setModal(null)}
          onSave={async (date, note) => {
            await api(`/api/purchase-bills/${b.id}/expected-payment`, { method: 'POST', json: { date, note } });
            await refresh();
          }}
        />
      )}
      {modal === 'email' && (
        <EmailModal
          url={`/api/purchase-bills/${b.id}/email`}
          title={t.emailBill}
          to={d.vendorEmail ?? null}
          subject={t.billSubject(b.vendorBillNumber ?? billNumber(b.number), workspace?.legalName || workspace?.name || '')}
          message={t.billMessage(b.vendorName)}
          note={t.billEmailNote}
          onClose={() => setModal(null)}
          onDone={refresh}
        />
      )}
      {modal === 'void' && <VoidModal billId={b.id} onClose={() => setModal(null)} onDone={refresh} />}
      {confirmDialog}
    </>
  );
}

function VoidModal({ billId, onClose, onDone }: { billId: string; onClose: () => void; onDone: () => Promise<unknown> }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle appearance="danger">{t.voidTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <p>{labels.purchase.voidBody}</p>
          <TextAreaField id="void-reason" label={t.voidReason} value={reason} onChange={setReason} required />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="danger"
          isLoading={busy}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await api(`/api/purchase-bills/${billId}/void`, { method: 'POST', json: { reason } });
              await onDone();
              onClose();
            } catch (e) {
              setError(e as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          {t.voidBill}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

export interface PayValues {
  amount: string;
  tds: string;
  paidOn: string;
  mode: string;
  paidThrough: string;
  reference: string;
  note: string;
}

/** Record or edit a payment made on a bill. The amount is what left the bank; TDS withheld is added on top, never taken from it. */
export function PayModal({ data, edit, before, onClose, onDone }: { data: { bill: { id: string; number: number; vendorName?: string; vendorBillNumber?: string | null } | null; balance: number; paidThrough: string[] }; edit?: { id: string; values: PayValues }; /** Choosing the bill, when none was open. */ before?: ReactNode; onClose: () => void; onDone: () => Promise<unknown> }) {
  const pw = labels.payment;
  const [v, setV] = useState<PaymentValues>(emptyPayment(edit ? { amount: edit.values.amount, date: edit.values.paidOn, mode: edit.values.mode, reference: edit.values.reference, account: edit.values.paidThrough, tds: edit.values.tds, note: edit.values.note } : { amount: data.bill ? String(data.balance) : '', mode: 'neft', account: data.paidThrough[0] ?? '' }));
  const left = Math.round((data.balance - num(v.amount) - num(v.tds)) * 100) / 100;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const json = { amount: num(v.amount), tds: num(v.tds), paidOn: v.date, mode: v.mode, paidThrough: v.account || null, reference: v.reference || null, note: v.note || null };
      if (edit) await api(`/api/payments-made/${edit.id}`, { method: 'PUT', json });
      // The window has said that the extra is kept as an advance with the vendor.
      else await api(`/api/purchase-bills/${data.bill!.id}/payments`, { method: 'POST', json: { ...json, keepExcess: left < 0 } });
      toast(edit ? pw.changed : pw.saved);
      await onDone();
      onClose();
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <PaymentWindow
      id="bp"
      title={edit ? pw.edit : undefined}
      button={edit ? labels.common.save : undefined}
      about={data.bill ? [data.bill.vendorName, data.bill.vendorBillNumber || billNumber(data.bill.number), !edit && pw.due(inrFull(data.balance))].filter(Boolean).join(' · ') : undefined}
      v={v}
      onChange={(patch) => setV({ ...v, ...patch })}
      before={before}
      account={{ label: pw.from, options: data.paidThrough }}
      tds
      summary={data.bill && num(v.amount) > 0 && left !== 0 ? (left > 0 ? pw.left(inrFull(left)) : edit ? pw.over(inrFull(-left)) : pw.kept(inrFull(-left))) : null}
      over={Boolean(edit) && left < -0.005}
      error={error}
      busy={busy}
      disabled={!data.bill || !num(v.amount) || (Boolean(edit) && left < -0.5)}
      onSave={() => void save()}
      onClose={onClose}
    />
  );
}

function UseCreditsModal({ data, onClose, onDone }: { data: BillDetail; onClose: () => void; onDone: () => Promise<unknown> }) {
  const [use, setUse] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const applied = Object.values(use).reduce((s, x) => s + num(x), 0);
  return (
    <ModalDialog onClose={onClose} width="medium">
      <ModalHeader>
        <ModalTitle>{t.useCreditsTitle(billNumber(data.bill.number))}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="stack">
          <ErrorNotice error={error} />
          <p>{`${t.balanceDue}: ${inr2(data.balance)}`}</p>
          <ul className="tool-list">
            {data.credits.map((c) => (
              <li key={c.id} className="tool-row">
                <span className="tool-main">
                  <span className="strong">{`${t.creditKinds[c.kind]} ${creditNumber(c.number)}`}</span>
                  <span className="muted">{[formatDate(c.date), t.creditLeft(inr2(c.balance))].join(' · ')}</span>
                </span>
                <span className="credit-use">
                  <Textfield aria-label={`${t.amountToUse} ${creditNumber(c.number)}`} inputMode="decimal" value={use[c.id] ?? ''} onChange={(e) => setUse({ ...use, [c.id]: e.currentTarget.value })} isCompact />
                </span>
                <Button
                  spacing="compact"
                  onClick={() => {
                    const others = Object.entries(use)
                      .filter(([k]) => k !== c.id)
                      .reduce((s, [, x]) => s + num(x), 0);
                    setUse({ ...use, [c.id]: String(Math.max(0, Math.min(c.balance, Math.round((data.balance - others) * 100) / 100))) });
                  }}
                >
                  {t.payInFull}
                </Button>
              </li>
            ))}
          </ul>
          <p className="strong">{t.finalBalance(inr2(Math.max(0, data.balance - applied)))}</p>
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="primary"
          isLoading={busy}
          isDisabled={applied <= 0}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await api(`/api/purchase-bills/${data.bill.id}/apply-credits`, { method: 'POST', json: { lines: Object.entries(use).map(([creditId, x]) => ({ creditId, amount: num(x) })) } });
              await onDone();
              onClose();
            } catch (e) {
              setError(e as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          {t.useCredits}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

/** Record Bulk Payment: one date, mode and account; an amount per bill, grouped by vendor. */
function BulkPayModal({ bills, onClose }: { bills: BillRow[]; onClose: () => void }) {
  const pw = labels.payment;
  const queryClient = useQueryClient();
  const through = usePaidThrough();
  const [v, setV] = useState<PaymentValues>(emptyPayment({ mode: 'neft' }));
  const [amounts, setAmounts] = useState<Record<string, string>>(Object.fromEntries(bills.map((b) => [b.id, String(b.balance)])));
  const [refs, setRefs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const vendors = [...new Set(bills.map((b) => b.vendorName))];
  // Bills of one vendor are paid by one transfer; bills of several vendors by one each.
  const one = vendors.length === 1;
  const total = Object.values(amounts).reduce((s, x) => s + num(x), 0);
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await api('/api/purchase-bills/bulk-payment', { method: 'POST', json: { paidOn: v.date, mode: v.mode, paidThrough: v.account || null, note: v.note || null, lines: bills.map((b) => ({ billId: b.id, amount: num(amounts[b.id] ?? '0'), reference: (one ? v.reference : refs[b.id]) || null })) } });
      await queryClient.invalidateQueries({ queryKey: ['purchase-bills'] });
      toast(pw.saved);
      onClose();
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <PaymentWindow
      id="bulk"
      wide={!one}
      about={[one ? vendors[0] : null, pw.bills(bills.length), pw.due(inrFull(bills.reduce((s, b) => s + b.balance, 0)))].filter(Boolean).join(' · ')}
      v={v}
      onChange={(patch) => setV({ ...v, ...patch })}
      amount={false}
      reference={one}
      account={{ label: pw.from, options: through }}
      settles={
        <SettleTable
          head={pw.bill}
          rows={bills.map((b) => ({ id: b.id, name: b.vendorBillNumber || billNumber(b.number), sub: one ? null : b.vendorName, date: b.dueDate, due: b.balance }))}
          amounts={amounts}
          onChange={(id, x) => setAmounts({ ...amounts, [id]: x })}
          refs={one ? undefined : refs}
          onRef={(id, x) => setRefs({ ...refs, [id]: x })}
        />
      }
      summary={pw.total(inrFull(total))}
      error={error}
      busy={busy}
      disabled={total <= 0}
      onSave={() => void save()}
      onClose={onClose}
    />
  );
}

