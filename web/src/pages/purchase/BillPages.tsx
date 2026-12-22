import { RecordBranch } from '../../components/Branch';
// Vendor bills and payments made, after Zoho Books Bills (current UI): list with views, ageing and MSME limits, bulk
// payment; New Bill with source of supply, payment terms, cost heads, ITC per line, reverse charge and TDS; and the bill
// page with What's next, Record Payment, Use Credits, Expected Payment Date, Clone, Void and Comments & History.
import Button, { LinkButton } from '@atlaskit/button/new';
import { Checkbox } from '@atlaskit/checkbox';
import EmptyState from '@atlaskit/empty-state';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import SectionMessage, { SectionMessageAction } from '@atlaskit/section-message';
import Textfield from '@atlaskit/textfield';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import Lozenge from '../../components/Lozenge';
import { DataTable } from '../../components/DataTable';
import { ErrorNotice, Loading, PageHeader, Panel, useConfirm } from '../../components/common';
import { MoneyField, SelectField, TextAreaField, TextField } from '../../components/fields';
import { toast } from '../../components/Toast';
import { EmailModal } from '../../components/EmailModal';
import { ViewPicker } from '../../components/ViewPicker';
import { ItcCell, ItemTable } from '../../components/ItemTable';
import { HsRecord } from '../../components/HsRecord';
import { Initials } from '../../components/Initials';
import { MoreActions, RecordTabs } from '../../components/Record';
import { activeWorkspace, api } from '../../lib/api';
import { API_URL } from '../../config';
import { formatDate } from '../../lib/leads';
import { poNumber } from '../../lib/purchase';
import { allGstRates, quoteTotals, units } from '../../lib/quote-math';
import { inr2 } from '../../lib/quotations';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { useFirmTypes } from '../auth/fields';
import { addDays, DateNoteModal, HistoryPanel, type HistoryItem, nowIst, num, PaidThroughField, ProjectSelect, tdsKey, VendorSelect } from './pickers';

const t = labels.pay;
export const billNumber = (n: number) => `BILL-${String(n).padStart(4, '0')}`;
export const creditNumber = (n: number) => `VC-${String(n).padStart(4, '0')}`;
export const paymentMadeNumber = (n: number | null) => (n ? `PM-${String(n).padStart(4, '0')}` : '—');
const unitLabel = (key: string) => units.find((u) => u.key === key)?.label ?? key;
const shownStatus = (b: { status: string; overdueDays: number }) => (b.overdueDays > 0 ? 'overdue' : b.status);
const appearance: Record<string, 'default' | 'inprogress' | 'success' | 'removed' | 'moved'> = { open: 'inprogress', partially_paid: 'moved', paid: 'success', void: 'default', overdue: 'removed' };
const statusText = (b: { status: string; overdueDays: number }) => (b.overdueDays > 0 ? t.overdueBy(b.overdueDays) : (labels.purchase.billStatus[b.status] ?? b.status));
export const costHeads = ['Civil', 'Masonry and plaster', 'Electrical', 'Plumbing', 'Flooring and tiling', 'Carpentry', 'False ceiling', 'Painting', 'Fabrication', 'Glass and aluminium', 'Hardware and fittings', 'Labour', 'Design fees', 'Other'];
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

type TabKey = 'vendors' | 'orders' | 'rates' | 'stock' | 'bills' | 'payments' | 'expenses' | 'credits' | 'commissions' | 'ageing';
const tabPath: Record<TabKey, string> = { vendors: '/app/purchase/vendors', orders: '/app/purchase', rates: '/app/purchase/rates', stock: '/app/purchase/stock', bills: '/app/purchase/bills', payments: '/app/purchase/payments', expenses: '/app/purchase/expenses', credits: '/app/purchase/credits', commissions: '/app/purchase/commissions', ageing: '/app/purchase/ageing' };

/** Tabs above the purchase lists (Zoho's Purchases group). Site staff see orders and their own expenses. */
export function PurchaseTabs({ active }: { active: TabKey }) {
  const { can } = useSession();
  const keys: TabKey[] = can('costs.view') ? ['vendors', 'orders', 'rates', 'stock', 'bills', 'payments', 'expenses', 'credits', 'commissions', 'ageing'] : ['orders', 'stock', 'expenses'];
  return (
    <nav className="stage-tabs" aria-label={labels.purchase.title}>
      {keys.map((k) => (
        <Link key={k} to={tabPath[k]} className={`stage-tab${active === k ? ' is-active' : ''}`} aria-current={active === k ? 'page' : undefined}>
          {t.tabs[k]}
        </Link>
      ))}
    </nav>
  );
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

/** Payables ageing by vendor (Zoho Books' AP Aging Summary), with MSME vendors marked for the 45-day rule. */
export function PayablesAgeing() {
  const q = useQuery({ queryKey: ['payables-ageing'], queryFn: () => api<{ rows: PayablesRow[] }>('/api/purchase-bills/ageing') });
  const rows = q.data?.rows ?? [];
  const cols = ['current', 'd15', 'd30', 'd45', 'over45', 'total'] as const;
  return (
    <>
      <PageHeader crumbs={[{ label: labels.purchase.title, to: '/app/purchase' }]} title={t.payablesTitle} description={t.payablesIntro} />
      <PurchaseTabs active="ageing" />
      <ErrorNotice error={q.error} />
      <Panel>
        {q.isPending ? (
          <Loading />
        ) : rows.length === 0 ? (
          <p className="muted">{t.payablesNone}</p>
        ) : (
          <div className="rate-matrix-wrap">
            <table className="budget-table">
              <thead>
                <tr>
                  <th scope="col">{t.payablesVendor}</th>
                  {cols.map((c) => (
                    <th key={c} scope="col" className="num">
                      {t.payablesCols[c]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.vendorId}>
                    <th scope="row">
                      <span className="stack-sm">
                        <Link to={`/app/purchase/vendors/${r.vendorId}`}>{r.vendorName}</Link>
                        {r.msme && (
                          <span className="quick-actions">
                            <Lozenge appearance={r.oldestDays > 45 ? 'removed' : 'default'}>{t.payablesMsme}</Lozenge>
                            {r.oldestDays > 45 && <span className="muted">{t.payablesMsmeLate(r.oldestDays)}</span>}
                          </span>
                        )}
                      </span>
                    </th>
                    {cols.map((c) => (
                      <td key={c} className={`num${c === 'total' ? ' strong' : ''}${(c === 'd45' || c === 'over45') && r[c] > 0 ? ' text-danger' : ''}`}>
                        {r[c] ? inr2(r[c]) : '—'}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <th scope="row" className="strong">{t.payablesCols.total}</th>
                  {cols.map((c) => (
                    <td key={c} className="num strong">
                      {inr2(rows.reduce((x, r) => x + r[c], 0))}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}

export function BillsList() {
  const [params, setParams] = useSearchParams();
  const { can } = useSession();
  const view = params.get('view') ?? 'all';
  const [paying, setPaying] = useState<BillRow[] | null>(null);
  const q = useQuery({ queryKey: ['purchase-bills'], queryFn: () => api<{ bills: BillRow[]; owed: number; overdue: number; dueWeek: number }>('/api/purchase-bills') });
  const all = q.data?.bills ?? [];
  const match = (b: BillRow, k: string) =>
    k === 'all' || (k === 'open' ? b.status === 'open' || b.status === 'partially_paid' : k === 'overdue' ? b.overdueDays > 0 : k === 'unpaid' ? b.status === 'open' : b.status === k);
  const rows = all.filter((b) => match(b, view));
  return (
    <>
      <PageHeader
        crumbs={[{ label: labels.purchase.module, to: '/app/purchase' }]}
        title={t.tabs.bills}
        actions={can('purchase.create') && <LinkButton appearance="primary" href="/app/purchase/bills/new">{t.newBill}</LinkButton>}
      />
      <PurchaseTabs active="bills" />
      {q.data && (
        <div className="kpi-grid purchase-kpis">
          <button type="button" className="kpi" onClick={() => setParams({ view: 'open' })}>
            <span className="kpi-label">{t.owedTile}</span>
            <span className="kpi-value">{inr2(q.data.owed)}</span>
          </button>
          <button type="button" className="kpi" onClick={() => setParams({ view: 'overdue' })}>
            <span className="kpi-label">{t.overdueTile}</span>
            <span className={`kpi-value${q.data.overdue > 0 ? ' text-danger' : ''}`}>{inr2(q.data.overdue)}</span>
          </button>
          <div className="kpi">
            <span className="kpi-label">{t.dueWeekTile}</span>
            <span className="kpi-value">{inr2(q.data.dueWeek)}</span>
          </div>
        </div>
      )}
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
            toolbar={<ViewPicker label={t.tabs.bills} views={Object.keys(t.billViews).map((key) => ({ key, label: t.billViews[key] ?? key, count: all.filter((b) => match(b, key)).length }))} active={view} onChange={(k) => setParams(k === 'all' ? {} : { view: k })} />}
            bulk={can('purchase.edit') ? [{ label: t.bulkPay, run: (sel) => setPaying(sel.filter((b) => b.balance > 0)) }] : undefined}
            empty={<EmptyState header={labels.purchase.noBills} description={labels.purchase.noBillsBody} />}
            columns={[
              { tabletHidden: true, key: 'date', label: t.billDate, value: (b) => b.billDate, filter: 'date', render: (b) => formatDate(b.billDate) },
              { key: 'number', label: labels.purchase.billNo, fixed: true, value: (b) => billNumber(b.number), render: (b) => <Link to={`/app/purchase/bills/${b.id}`}>{billNumber(b.number)}</Link> },
              { secondary: true, key: 'vendorBill', label: t.vendorBillNo, value: (b) => b.vendorBillNumber, render: (b) => b.vendorBillNumber ?? '—' },
              {
                key: 'vendor',
                label: t.vendor,
                value: (b) => b.vendorName,
                render: (b) => (
                  <span className="cell-stack">
                    <span className="strong">{b.vendorName}</span>
                    {b.msmeDaysLeft !== null && b.msmeDaysLeft <= 10 && <span className={b.msmeDaysLeft < 0 ? 'text-danger' : 'text-warning'}>{t.msmeLeft(b.msmeDaysLeft)}</span>}
                  </span>
                ),
              },
              { key: 'order', label: labels.purchase.order, hidden: true, value: (b) => (b.orderNumber ? poNumber(b.orderNumber) : null), render: (b) => (b.orderId && b.orderNumber ? <Link to={`/app/purchase/${b.orderId}`}>{poNumber(b.orderNumber)}</Link> : '—') },
              { secondary: true, key: 'project', label: t.project, value: (b) => b.projectName, render: (b) => b.projectName ?? '—' },
              { key: 'status', label: t.colStatus, value: (b) => statusText(b), render: (b) => <span className={`status-text is-${shownStatus(b)}`}>{statusText(b)}</span> },
              { secondary: true, key: 'due', label: t.dueDate, value: (b) => b.dueDate, filter: 'date', render: (b) => (b.dueDate ? formatDate(b.dueDate) : '—') },
              { key: 'amount', label: t.total, align: 'end', value: (b) => b.total, filter: 'number', render: (b) => inr2(b.total) },
              { key: 'balance', label: t.balanceDue, align: 'end', value: (b) => b.balance, filter: 'number', render: (b) => <span className="strong">{inr2(b.balance)}</span> },
            ]}
          />
        )}
      </div>
      {paying && paying.length > 0 && <BulkPayModal bills={paying} onClose={() => setPaying(null)} />}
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

type Profile = { paymentTermsDays: number | null; tdsSection: string | null; tdsRate: number | null } | null;

let lineSeq = 0;
const blankLine = (costCode = ''): Line => ({ key: `n${++lineSeq}`, orderItemId: null, description: '', hsnSac: '', costCode, quantity: '1', unit: 'nos', rate: '', gstRate: '18', itcEligible: true });

export function BillFormPage() {
  const { id } = useParams();
  const q = useQuery({ queryKey: ['purchase-bill', id], queryFn: () => api<BillDetail>(`/api/purchase-bills/${id}`), enabled: Boolean(id) });
  if (id && q.isPending) return <Loading />;
  if (id && !q.data) return <ErrorNotice error={q.error} />;
  return <BillForm key={id ?? 'new'} data={q.data ?? null} />;
}

function vendorTerms(p: Profile) {
  if (!p) return {};
  const terms = p.paymentTermsDays !== null && t.termOptions.some((o) => o.key === String(p.paymentTermsDays)) ? String(p.paymentTermsDays) : undefined;
  const tds = tdsKey(p.tdsSection, p.tdsRate);
  return { ...(terms ? { terms } : {}), ...(tds && t.tdsOptions.some((o) => o.key === tds) ? { tds } : {}) };
}

/** On a new bill, the vendor's orders still to bill (Zoho offers open POs on a new bill): one click bills an order. */
function OrdersToBill({ vendorId, onError }: { vendorId: string; onError: (e: Error) => void }) {
  const navigate = useNavigate();
  const q = useQuery({ queryKey: ['orders-to-bill', vendorId], queryFn: () => api<{ orders: Array<{ id: string; number: number; total: number }> }>(`/api/purchase-orders?status=to_bill&vendorId=${vendorId}`) });
  const orders = q.data?.orders ?? [];
  if (!orders.length) return null;
  return (
    <SectionMessage
      title={t.openOrdersTitle(orders.length)}
      actions={orders.slice(0, 5).map((o) => (
        <SectionMessageAction
          key={o.id}
          onClick={async () => {
            try {
              const res = await api<{ bill: { id: string } }>(`/api/purchase-orders/${o.id}/bill`, { method: 'POST' });
              navigate(`/app/purchase/bills/${res.bill.id}/edit`);
            } catch (e) {
              onError(e as Error);
            }
          }}
        >
          {t.openOrderAction(poNumber(o.number), inr2(o.total))}
        </SectionMessageAction>
      ))}
    >
      <p>{t.openOrdersIntro}</p>
    </SectionMessage>
  );
}

function BillForm({ data }: { data: BillDetail | null }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const { workspace } = useSession();
  const states = (useFirmTypes().data?.states ?? []).map((s) => ({ key: s.key, label: s.label }));
  const b = data?.bill;
  const terms = b ? (b.paymentTermsDays === null ? 'custom' : String(b.paymentTermsDays)) : '15';
  const [h, setH] = useState({
    vendor: b?.vendorId ? { id: b.vendorId, label: b.vendorName } : null,
    vendorName: b?.vendorName ?? '',
    vendorGstin: b?.vendorGstin ?? '',
    vendorState: b?.vendorState ?? workspace?.state ?? '',
    vendorBillNumber: b?.vendorBillNumber ?? '',
    billDate: b?.billDate ?? nowIst(),
    terms: t.termOptions.some((o) => o.key === terms) ? terms : 'custom',
    dueDate: b?.dueDate ?? '',
    project: b?.projectId && data?.project ? { id: data.project.id, label: data.project.name } : null,
    reverseCharge: b?.reverseCharge ?? false,
    tds: b ? tdsKey(b.tdsSection, b.tdsRate) : '',
    tdsOverride: '',
    notes: b?.notes ?? '',
  });
  const [lines, setLines] = useState<Line[]>(
    data?.items.length
      ? data.items.map((i) => ({ key: i.id, orderItemId: i.orderItemId, description: i.description, hsnSac: i.hsnSac ?? '', costCode: i.costCode ?? '', quantity: String(Number(i.quantity)), unit: i.unit, rate: String(Number(i.rate)), gstRate: String(Number(i.gstRate)), itcEligible: i.itcEligible }))
      : [blankLine()],
  );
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
      else billId = (await api<{ bill: { id: string } }>('/api/purchase-bills', { method: 'POST', json })).bill.id;
      await queryClient.invalidateQueries({ queryKey: ['purchase-bills'] });
      await queryClient.invalidateQueries({ queryKey: ['purchase-bill'] });
      navigate(`/app/purchase/bills/${billId}`);
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader crumbs={[{ label: labels.purchase.module, to: '/app/purchase' }, { label: t.tabs.bills, to: '/app/purchase/bills' }]} title={b ? `${t.editBill} ${billNumber(b.number)}` : t.newBill} />
      <ErrorNotice error={error} />
      {!b && h.vendor && <OrdersToBill vendorId={h.vendor.id} onError={setError} />}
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
              label={t.vendorPick}
              hint={t.vendorPickHint}
              value={h.vendor}
              isDisabled={Boolean(b?.orderId)}
              onChange={(v) => {
                if (!v) return setH({ ...h, vendor: null });
                setH({ ...h, vendor: { id: v.id, label: v.label }, vendorName: v.company ?? v.name, vendorGstin: v.gstin ?? '', vendorState: v.state ?? h.vendorState });
                void api<{ profile: Profile }>(`/api/vendors/${v.id}`).then((r) => setH((cur) => ({ ...cur, ...vendorTerms(r.profile) })));
              }}
            />
            {!h.vendor && <TextField id="bf-vname" label={t.vendorNameOneOff} value={h.vendorName} onChange={(vendorName) => setH({ ...h, vendorName })} />}
            <TextField id="bf-gstin" label={labels.purchase.vendorGstin} value={h.vendorGstin} onChange={(vendorGstin) => setH({ ...h, vendorGstin: vendorGstin.toUpperCase() })} />
            <SelectField id="bf-state" label={t.sourceOfSupply} options={states} value={h.vendorState || null} onChange={(v) => setH({ ...h, vendorState: v ?? '' })} hint={t.sourceHint} />
            <TextField id="bf-no" label={t.vendorBillNo} required value={h.vendorBillNumber} onChange={(vendorBillNumber) => setH({ ...h, vendorBillNumber })} />
            <TextField id="bf-date" label={t.billDate} type="date" required value={h.billDate} onChange={(billDate) => setH({ ...h, billDate })} />
            <SelectField id="bf-terms" label={t.terms} options={[...t.termOptions]} value={h.terms} onChange={(v) => setH({ ...h, terms: v ?? '15', dueDate: v === 'custom' ? due : h.dueDate })} />
            {h.terms === 'custom' ? (
              <TextField id="bf-due" label={t.dueDate} type="date" value={h.dueDate} onChange={(dueDate) => setH({ ...h, dueDate })} />
            ) : (
              <div className="field">
                <span className="field-legend">{t.dueDate}</span>
                <span className="field-static">{formatDate(due)}</span>
              </div>
            )}
            <ProjectSelect id="bf-project" label={t.project} value={h.project} onChange={(project) => setH({ ...h, project })} />
          </div>
          <div className="stack-sm">
            <Checkbox label={t.reverseCharge} isChecked={h.reverseCharge} onChange={(e) => setH({ ...h, reverseCharge: e.currentTarget.checked })} />
            <span className="muted">{t.reverseChargeHint}</span>
          </div>
        </Panel>
        <Panel title={t.lines}>
          <ItemTable
            id="bill-items"
            rows={lines}
            onChange={setLines}
            catalogue="purchase"
            gstOptions={gstOptions}
            newRow={(patch) => ({ ...blankLine(lines[lines.length - 1]?.costCode ?? ''), ...patch })}
            extra={[
              { key: 'head', label: t.colHead, cell: (l, i, set) => <SelectField id={`bf-head-${l.key}`} label={`${t.colHead} ${i + 1}`} placeholder={t.colHead} options={costHeads.map((c) => ({ key: c, label: c }))} value={l.costCode || null} clearable onChange={(v) => set({ costCode: v ?? '' })} /> },
              { key: 'itc', label: t.colItc, cell: (l, i, set) => <ItcCell index={i} checked={l.itcEligible} onChange={(itcEligible) => set({ itcEligible })} /> },
            ]}
          />
          <div className="stack-sm">
            <span className="muted">{t.itcHint}</span>
          </div>
          <div className="bill-totals-row">
            <TextAreaField id="bf-notes" label={t.notes} value={h.notes} onChange={(notes) => setH({ ...h, notes })} />
            <dl className="qdoc-totals">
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
              {totals.roundOff !== 0 && (
                <>
                  <dt>{t.roundOff}</dt>
                  <dd>{inr2(totals.roundOff)}</dd>
                </>
              )}
              <dt className="qdoc-grand">{t.total}</dt>
              <dd className="qdoc-grand">{inr2(totals.total)}</dd>
              <dt>
                <SelectField id="bf-tds" label={t.tdsSection} options={[{ key: '', label: t.tdsNone }, ...t.tdsOptions.map((o) => ({ key: o.key, label: o.label }))]} value={h.tds} onChange={(v) => setH({ ...h, tds: v ?? '', tdsOverride: '' })} />
              </dt>
              <dd>{tdsOpt ? <Textfield aria-label={t.tdsAmount} inputMode="decimal" value={h.tdsOverride || String(tdsAuto)} onChange={(e) => setH({ ...h, tdsOverride: e.currentTarget.value })} isCompact /> : '—'}</dd>
              <dt className="strong">{t.payable}</dt>
              <dd className="strong">{inr2(totals.total - tdsAmount)}</dd>
            </dl>
          </div>
          <span className="muted">{t.tdsHint}</span>
        </Panel>
        <div className="form-actions form-actions-sticky">
          <Button appearance="subtle" onClick={() => navigate(b ? `/app/purchase/bills/${b.id}` : '/app/purchase/bills')}>{labels.common.cancel}</Button>
          <Button appearance="primary" type="submit" isLoading={busy}>{t.saveBill}</Button>
          {!b && <span className="muted">{t.attachAfterSave}</span>}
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
  const [modal, setModal] = useState<'pay' | 'credits' | 'expected' | 'void' | 'email' | null>(null);
  const { workspace } = useSession();
  const [tab, setTab] = useState<'payments' | 'history'>('payments');
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const q = useQuery({ queryKey: ['purchase-bill', id], queryFn: () => api<BillDetail>(`/api/purchase-bills/${id}`) });
  if (q.isPending) return <Loading />;
  if (!q.data) return <ErrorNotice error={q.error} />;
  const d = q.data;
  const { bill: b, items, payments } = d;
  const shown = shownStatus({ status: b.status, overdueDays: d.overdueDays });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['purchase-bill'] }).then(() => queryClient.invalidateQueries({ queryKey: ['purchase-bills'] }));
  const open = b.status === 'open' || b.status === 'partially_paid';
  const gst = b.cgst + b.sgst + b.igst;
  return (
    <>
      <HsRecord
        back={{ to: '/app/purchase/bills', label: t.tabs.bills }}
        highlight={
          <>
            <span className="hs-avatar">
              <Initials name={b.vendorName} title={false} />
            </span>
            <h1 className="hs-name"><span className="title-with-tag">
            {`${billNumber(b.number)} · ${b.vendorName}`}
            <Lozenge appearance={appearance[shown] ?? 'default'}>{shown === 'overdue' ? t.overdueBy(d.overdueDays) : labels.purchase.billStatus[b.status]}</Lozenge>
          </span></h1>
            <span className="hs-line">{[b.vendorBillNumber ? `${t.vendorBillNo} ${b.vendorBillNumber}` : null, formatDate(b.billDate), inr2(b.total)].filter(Boolean).join(' · ')}</span>
          </>
        }
        buttons={[]}
        primary={<span className="quick-actions">
            {b.status !== 'void' && can('purchase.edit') && <LinkButton href={`/app/purchase/bills/${b.id}/edit`}>{labels.common.edit}</LinkButton>}
            {open && d.balance > 0 && can('purchase.edit') && <Button appearance="primary" onClick={() => setModal('pay')}>{t.recordPayment}</Button>}
            <MoreActions
              label={t.more}
              items={[
                open && d.credits.length > 0 && can('purchase.edit') && { label: t.useCredits, onClick: () => setModal('credits') },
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
          </span>}
        about={null}
        tabs={[]}
        active=""
        onTab={() => undefined}
        main={
          <div className="stack">
      <ErrorNotice error={error} />
      {open && (d.balance > 0 || !b.attachmentName) && (
        <div className={`next-strip${d.overdueDays > 0 ? ' next-strip-warn' : ''}`} role="status">
          <span className="next-strip-text">
            <span className="strong">{t.whatsNext}</span> {d.balance > 0 ? (d.overdueDays > 0 ? t.nextPayOverdue(inr2(d.balance), d.overdueDays) : t.nextPay(inr2(d.balance))) : t.nextAttach}
            {d.msmeDaysLeft !== null && ` ${t.msmeLeft(d.msmeDaysLeft)}`}
          </span>
          {d.balance > 0 && can('purchase.edit') ? (
            <Button spacing="compact" appearance="primary" onClick={() => setModal('pay')}>{t.recordPayment}</Button>
          ) : (
            can('purchase.edit') && <Button spacing="compact" onClick={() => fileRef.current?.click()}>{labels.purchase.attachBill}</Button>
          )}
        </div>
      )}
      {b.status === 'void' && b.voidReason && <SectionMessage appearance="discovery">{b.voidReason}</SectionMessage>}
          <>
            <Panel title={t.lines}>
              <div className="rate-matrix-wrap">
                <table className="budget-table">
                  <thead>
                    <tr>
                      <th scope="col">{t.colItem}</th>
                      <th scope="col" className="hide-phone">{t.colHead}</th>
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
                            <span className="muted">{[i.hsnSac ? `${t.colHsn} ${i.hsnSac}` : null, i.itcEligible ? null : t.itcBlocked].filter(Boolean).join(' · ')}</span>
                          </span>
                        </th>
                        <td className="hide-phone">{i.costCode ?? '—'}</td>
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
                <dt className="qdoc-grand">{t.total}</dt>
                <dd className="qdoc-grand">{inr2(b.total)}</dd>
                {b.tdsAmount > 0 && (
                  <>
                    <dt>{`${t.tds} ${b.tdsSection ?? ''} ${b.tdsRate !== null ? `(${Number(b.tdsRate)}%)` : ''}`.trim()}</dt>
                    <dd>{`− ${inr2(b.tdsAmount)}`}</dd>
                  </>
                )}
                <dt>{t.paid}</dt>
                <dd>{inr2(b.paid)}</dd>
                <dt className="strong">{t.balanceDue}</dt>
                <dd className="strong">{inr2(d.balance)}</dd>
              </dl>
            </Panel>
            {b.reverseCharge && gst > 0 && (
              <Panel title={t.rcmSummary}>
                <p className="muted">{t.rcmBody}</p>
                <dl className="details">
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
                </dl>
              </Panel>
            )}
            <RecordTabs label={billNumber(b.number)} active={tab} onChange={setTab} tabs={[{ key: 'payments', label: t.paymentsTab(payments.length) }, { key: 'history', label: t.history }]} />
            {tab === 'payments' ? (
              <Panel>
                {payments.length === 0 ? (
                  <p className="muted">{t.noPayments}</p>
                ) : (
                  <div className="rate-matrix-wrap">
                    <table className="budget-table">
                      <thead>
                        <tr>
                          <th scope="col">{t.paymentNo}</th>
                          <th scope="col">{t.paidOn}</th>
                          <th scope="col" className="hide-phone">{t.mode}</th>
                          <th scope="col" className="hide-phone">{t.reference}</th>
                          <th scope="col" className="num">{t.colAmount}</th>
                          <th scope="col">
                            <span className="visually-hidden">{labels.common.delete}</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {payments.map((p) => (
                          <tr key={p.id}>
                            <td>
                              <Link to={`/app/purchase/payments/${p.id}`} className="strong">{paymentMadeNumber(p.number)}</Link>
                            </td>
                            <td>{formatDate(p.paidOn)}</td>
                            <td className="hide-phone">{p.creditId ? t.viaCredit(p.reference ?? '') : [labels.quotes.modes[p.mode] ?? p.mode, p.paidThrough].filter(Boolean).join(' · ')}</td>
                            <td className="hide-phone">{p.creditId ? '—' : (p.reference ?? '—')}</td>
                            <td className="num">{inr2(p.amount + p.tds)}</td>
                            <td>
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
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Panel>
            ) : (
              <HistoryPanel entity="bill" entityId={b.id} items={d.history} onChange={refresh} />
            )}
          </>
        
          </div>
        }
        right={
          <>
            <Panel title={labels.quotes.summary}>
              <dl className="details">
                <dt>{t.vendor}</dt>
                <dd>{b.vendorId ? <Link to={`/app/purchase/vendors/${b.vendorId}`}>{b.vendorName}</Link> : b.vendorName}</dd>
                {b.vendorGstin && (
                  <>
                    <dt>GSTIN</dt>
                    <dd>{b.vendorGstin}</dd>
                  </>
                )}
                {d.order && (
                  <>
                    <dt>{labels.purchase.order}</dt>
                    <dd>
                      <Link to={`/app/purchase/${d.order.id}`}>{poNumber(d.order.number)}</Link>
                    </dd>
                  </>
                )}
                {d.project && (
                  <>
                    <dt>{t.project}</dt>
                    <dd>
                      <Link to={`/app/projects/${d.project.id}/purchase`}>{d.project.name}</Link>
                    </dd>
                  </>
                )}
                <RecordBranch kind="bill" id={b.id} value={b.branchId} canEdit={can('purchase.edit') && b.status !== 'void'} />
                <dt>{t.terms}</dt>
                <dd>{t.termsDays(b.paymentTermsDays)}</dd>
                <dt>{t.dueDate}</dt>
                <dd>{b.dueDate ? formatDate(b.dueDate) : '—'}</dd>
                {b.expectedPaymentDate && (
                  <>
                    <dt>{t.expectedPayment}</dt>
                    <dd>{formatDate(b.expectedPaymentDate)}</dd>
                  </>
                )}
                {b.reverseCharge && (
                  <>
                    <dt>{t.rcmSummary}</dt>
                    <dd>{t.yes}</dd>
                  </>
                )}
              </dl>
            </Panel>
            {gst > 0 && (
              <Panel title={t.itcSummary}>
                <dl className="details">
                  <dt>{t.itcClaimable}</dt>
                  <dd>{inr2(d.itc.claimable)}</dd>
                  {d.itc.blocked > 0 && (
                    <>
                      <dt>{t.itcBlocked}</dt>
                      <dd>{inr2(d.itc.blocked)}</dd>
                    </>
                  )}
                </dl>
              </Panel>
            )}
            <Panel title={labels.purchase.attachBill}>
              <div className="stack-sm">
                {b.attachmentName ? (
                  <a href={`${API_URL}/api/purchase-bills/${b.id}/attachment?ws=${activeWorkspace.get() ?? ''}`} target="_blank" rel="noopener noreferrer">
                    {`${labels.purchase.viewAttachment}: ${b.attachmentName}`}
                  </a>
                ) : (
                  <p className="muted">{labels.purchase.noAttachment}</p>
                )}
                {can('purchase.edit') && (
                  <span>
                    <input
                      ref={fileRef}
                      type="file"
                      accept="application/pdf,image/*"
                      className="visually-hidden"
                      aria-label={labels.purchase.attachBill}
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
                    <Button onClick={() => fileRef.current?.click()}>{b.attachmentName ? labels.purchase.replaceAttachment : labels.purchase.attachBill}</Button>
                  </span>
                )}
              </div>
            </Panel>
          </>
        }
      />
      {modal === 'pay' && <PayModal data={d} onClose={() => setModal(null)} onDone={refresh} />}
      {modal === 'credits' && <UseCreditsModal data={d} onClose={() => setModal(null)} onDone={refresh} />}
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
export function PayModal({ data, edit, onClose, onDone }: { data: { bill: { id: string; number: number }; balance: number; paidThrough: string[] }; edit?: { id: string; values: PayValues }; onClose: () => void; onDone: () => Promise<unknown> }) {
  const [v, setV] = useState<PayValues>(edit?.values ?? { amount: String(data.balance), tds: '', paidOn: nowIst(), mode: 'neft', paidThrough: data.paidThrough[0] ?? '', reference: '', note: '' });
  const applied = Math.round((num(v.amount) + num(v.tds)) * 100) / 100;
  const [excess, setExcess] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const send = async (keepExcess: boolean) => {
    setBusy(true);
    setError(null);
    try {
      const json = { amount: num(v.amount), tds: num(v.tds), paidOn: v.paidOn, mode: v.mode, paidThrough: v.paidThrough || null, reference: v.reference || null, note: v.note || null };
      if (edit) await api(`/api/payments-made/${edit.id}`, { method: 'PUT', json });
      else await api(`/api/purchase-bills/${data.bill.id}/payments`, { method: 'POST', quiet: true, json: { ...json, keepExcess } });
      toast(t.paymentSaved);
      await onDone();
      onClose();
    } catch (e) {
      // Paying more than is due: offer to keep the extra as an advance with the vendor.
      if ((e as { status?: number }).status === 409) setExcess(Math.round((applied - data.balance) * 100) / 100);
      else setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{edit ? labels.invoices.editPayment : t.paymentFor(billNumber(data.bill.number))}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          {excess !== null ? (
            <SectionMessage appearance="warning" title={t.excessTitle}>
              <p>{t.excessBody(inr2(excess))}</p>
            </SectionMessage>
          ) : (
            <>
              <div className="form-grid">
                <MoneyField id="bp-amt" label={t.amountPaid} required value={v.amount} onChange={(amount) => setV({ ...v, amount })} hint={`${t.balanceDue}: ${inr2(data.balance)}`} />
                <MoneyField id="bp-tds" label={t.tdsWithheld} value={v.tds} onChange={(tds) => setV({ ...v, tds })} hint={t.tdsWithheldHint} />
              </div>
              <p className="pay-summary" aria-live="polite">{t.paySummary(inr2(applied), inr2(Math.max(0, Math.round((data.balance - applied) * 100) / 100)))}</p>
              <TextField id="bp-on" label={t.paidOn} type="date" required value={v.paidOn} onChange={(paidOn) => setV({ ...v, paidOn })} />
              <SelectField id="bp-mode" label={t.mode} options={modeOptions} value={v.mode} onChange={(mode) => setV({ ...v, mode: mode ?? 'neft' })} />
              <PaidThroughField id="bp-through" value={v.paidThrough} onChange={(paidThrough) => setV({ ...v, paidThrough })} options={data.paidThrough} />
              <TextField id="bp-ref" label={t.reference} value={v.reference} onChange={(reference) => setV({ ...v, reference })} />
              <TextAreaField id="bp-note" label={t.paymentNote} value={v.note} onChange={(note) => setV({ ...v, note })} rows={2} />
            </>
          )}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={excess !== null ? () => setExcess(null) : onClose}>{excess !== null ? labels.common.back : labels.common.cancel}</Button>
        <Button appearance="primary" isLoading={busy} onClick={() => void send(excess !== null)}>
          {excess !== null ? t.excessKeep : t.recordPayment}
        </Button>
      </ModalFooter>
    </ModalDialog>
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
  const queryClient = useQueryClient();
  const opts = useQuery({ queryKey: ['paid-through'], queryFn: () => api<{ paidThrough: string[] }>('/api/expenses?view=invoiced') });
  const [v, setV] = useState({ paidOn: nowIst(), mode: 'neft', paidThrough: '' });
  const [amounts, setAmounts] = useState<Record<string, string>>(Object.fromEntries(bills.map((b) => [b.id, String(b.balance)])));
  const [refs, setRefs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const vendors = [...new Set(bills.map((b) => b.vendorName))];
  const total = Object.values(amounts).reduce((s, x) => s + num(x), 0);
  return (
    <ModalDialog onClose={onClose} width="large" shouldScrollInViewport>
      <ModalHeader>
        <ModalTitle>{t.bulkPayTitle(bills.length)}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="stack">
          <ErrorNotice error={error} />
          <div className="form-grid">
            <TextField id="bulk-on" label={t.paidOn} type="date" value={v.paidOn} onChange={(paidOn) => setV({ ...v, paidOn })} />
            <SelectField id="bulk-mode" label={t.mode} options={modeOptions} value={v.mode} onChange={(mode) => setV({ ...v, mode: mode ?? 'neft' })} />
            <PaidThroughField id="bulk-through" value={v.paidThrough} onChange={(paidThrough) => setV({ ...v, paidThrough })} options={opts.data?.paidThrough ?? ['Bank account', 'Cash', 'Petty cash']} />
          </div>
          {vendors.map((name) => (
            <section key={name} className="stack-sm">
              <h3 className="panel-subtitle">{name}</h3>
              <div className="rate-matrix-wrap">
                <table className="budget-table">
                  <thead>
                    <tr>
                      <th scope="col">{labels.purchase.billNo}</th>
                      <th scope="col">{t.dueDate}</th>
                      <th scope="col" className="num">{t.balanceDue}</th>
                      <th scope="col" className="num">{t.amountPaid}</th>
                      <th scope="col">{t.reference}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bills
                      .filter((b) => b.vendorName === name)
                      .map((b) => (
                        <tr key={b.id}>
                          <th scope="row">{`${billNumber(b.number)}${b.vendorBillNumber ? ` (${b.vendorBillNumber})` : ''}`}</th>
                          <td>{b.dueDate ? formatDate(b.dueDate) : '—'}</td>
                          <td className="num">{inr2(b.balance)}</td>
                          <td className="num">
                            <Textfield aria-label={`${t.amountPaid} ${billNumber(b.number)}`} inputMode="decimal" value={amounts[b.id] ?? ''} onChange={(e) => setAmounts({ ...amounts, [b.id]: e.currentTarget.value })} isCompact />
                          </td>
                          <td>
                            <Textfield aria-label={`${t.reference} ${billNumber(b.number)}`} value={refs[b.id] ?? ''} onChange={(e) => setRefs({ ...refs, [b.id]: e.currentTarget.value })} isCompact />
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
          <p className="strong">{t.bulkTotal(inr2(total))}</p>
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="primary"
          isLoading={busy}
          isDisabled={total <= 0}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await api('/api/purchase-bills/bulk-payment', { method: 'POST', json: { ...v, paidThrough: v.paidThrough || null, lines: bills.map((b) => ({ billId: b.id, amount: num(amounts[b.id] ?? '0'), reference: refs[b.id] || null })) } });
              await queryClient.invalidateQueries({ queryKey: ['purchase-bills'] });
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
