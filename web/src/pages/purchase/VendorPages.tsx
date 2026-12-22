// Vendors (Zoho Books Vendors): list with what is owed to each, and a vendor page with the GST, PAN, MSME, terms, TDS
// and bank details, tiles for payables and credits, and tabs for bills, orders, advances, payments and the statement.
// Also the Advances and credits list, and the dialogs to record an advance, a credit note or a refund.
import { HsRecord } from '../../components/HsRecord';
import { Initials } from '../../components/Initials';
import Button, { LinkButton } from '@atlaskit/button/new';
import { Checkbox } from '@atlaskit/checkbox';
import EmptyState from '@atlaskit/empty-state';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import Lozenge from '../../components/Lozenge';
import { DataTable } from '../../components/DataTable';
import { ViewPicker } from '../../components/ViewPicker';
import { ItemTable, type ItemLine } from '../../components/ItemTable';
import { allGstRates } from '../../lib/quote-math';
import { ErrorNotice, Loading, PageHeader, Panel } from '../../components/common';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import {MoreActions, RecordTabs } from '../../components/Record';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/leads';
import { poNumber } from '../../lib/purchase';
import { inr2 } from '../../lib/quotations';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { billNumber, creditNumber, modeOptions, PurchaseTabs } from './BillPages';
import { RateCard } from './RateCard';
import { VendorItems } from './VendorItems';
import { PortalLinkCard } from '../portal/PortalLinkCard';
import { nowIst, num, PaidThroughField, tdsKey, VendorSelect } from './pickers';

const t = labels.pay;

interface VendorRow {
  id: string;
  number: number;
  name: string;
  company: string | null;
  phone: string | null;
  gstin: string | null;
  msme: boolean;
  paymentTermsDays: number | null;
  tdsSection: string | null;
  payables: number;
  overdue: number;
  credits: number;
  openOrders: number;
}

export function VendorsList() {
  const [params, setParams] = useSearchParams();
  const view = params.get('view') ?? 'all';
  const q = useQuery({ queryKey: ['vendors', view], queryFn: () => api<{ vendors: VendorRow[]; owed: number }>(`/api/vendors?view=${view}`) });
  return (
    <>
      <PageHeader crumbs={[{ label: labels.purchase.module, to: '/app/purchase' }]} title={t.vendors} description={t.vendorsIntro} actions={<LinkButton href="/app/contacts">{t.addVendor}</LinkButton>} />
      <PurchaseTabs active="vendors" />
      <ErrorNotice error={q.error} />
      <div className="list-panel">
        {q.isPending ? (
          <Loading />
        ) : (
          <DataTable
            id="vendors"
            noun={(n) => `${n} ${n === 1 ? 'vendor' : 'vendors'}`}
            rows={q.data?.vendors ?? []}
            rowKey={(v) => v.id}
            rowHref={(v) => `/app/purchase/vendors/${v.id}`}
            exportName="vendors"
            toolbar={<ViewPicker label={t.vendors} views={Object.keys(t.vendorViews).map((key) => ({ key, label: t.vendorViews[key] ?? key }))} active={view} onChange={(k) => setParams(k === 'all' ? {} : { view: k })} />}
            empty={<EmptyState header={t.noVendors} description={t.noVendorsBody} />}
            columns={[
              {
                key: 'name',
                label: t.vendor,
                fixed: true,
                value: (v) => v.company ?? v.name,
                render: (v) => (
                  <span className="cell-stack">
                    <Link to={`/app/purchase/vendors/${v.id}`} className="strong">{v.company ?? v.name}</Link>
                    {v.company && <span className="muted">{v.name}</span>}
                  </span>
                ),
              },
              { secondary: true, key: 'phone', label: labels.purchase.vendorPhone, value: (v) => v.phone, render: (v) => v.phone ?? '—' },
              { secondary: true, key: 'gstin', label: 'GSTIN', value: (v) => v.gstin, render: (v) => v.gstin ?? '—' },
              { key: 'msme', label: t.msmeShort, value: (v) => (v.msme ? t.yes : ''), render: (v) => (v.msme ? <Lozenge appearance="inprogress">{t.msmeShort}</Lozenge> : '') },
              { secondary: true, key: 'terms', label: t.colTerms, value: (v) => v.paymentTermsDays, render: (v) => t.termsDays(v.paymentTermsDays) },
              { key: 'orders', label: t.colOpenOrders, align: 'end', value: (v) => v.openOrders, render: (v) => v.openOrders },
              { secondary: true, key: 'credits', label: t.colCredits, align: 'end', value: (v) => v.credits, filter: 'number', render: (v) => (v.credits ? inr2(v.credits) : '—') },
              { key: 'overdue', label: t.colOverdue, align: 'end', value: (v) => v.overdue, filter: 'number', render: (v) => (v.overdue ? <span className="text-danger">{inr2(v.overdue)}</span> : '—') },
              { key: 'payables', label: t.colPayables, align: 'end', value: (v) => v.payables, filter: 'number', render: (v) => <span className="strong">{inr2(v.payables)}</span> },
            ]}
          />
        )}
      </div>
    </>
  );
}

interface Profile {
  gstTreatment: string;
  pan: string | null;
  msme: boolean;
  msmeNumber: string | null;
  paymentTermsDays: number | null;
  tdsSection: string | null;
  tdsRate: number | null;
  bankAccountName: string | null;
  bankAccountNumber: string | null;
  bankIfsc: string | null;
  bankName: string | null;
  upiId: string | null;
}

interface VendorDetail {
  vendor: { id: string; number: number; name: string; company: string | null; phone: string | null; email: string | null; gstin: string | null; state: string | null; address: string | null; city: string | null };
  profile: Profile | null;
  summary: { payables: number; overdue: number; credits: number; paidThisYear: number };
  orders: Array<{ id: string; number: number; orderDate: string; status: string; total: number; projectName: string | null }>;
  bills: Array<{ id: string; number: number; vendorBillNumber: string | null; billDate: string; dueDate: string | null; status: string; total: number; balance: number }>;
  credits: Array<CreditRow>;
  payments: Array<{ id: string; billId: string; billNumber: number; paidOn: string; amount: number; tds: number; mode: string; reference: string | null; creditId: string | null }>;
}

interface CreditRow {
  id: string;
  number: number;
  kind: string;
  date: string;
  amount: number;
  used: number;
  refunded: number;
  balance: number;
  voided?: boolean;
  voidedAt?: string | null;
  orderId: string | null;
  orderNumber?: number | null;
  vendorName?: string;
  reference: string | null;
  note: string | null;
}

type VTab = 'rates' | 'items' | 'bills' | 'orders' | 'credits' | 'payments' | 'statement';

export function VendorPage() {
  const { id = '' } = useParams();
  const { can } = useSession();
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const [tab, setTab] = useState<VTab>(params.get('tab') === 'rates' ? 'rates' : 'bills');
  const [modal, setModal] = useState<'profile' | 'advance' | 'credit' | null>(null);
  const q = useQuery({ queryKey: ['vendor', id], queryFn: () => api<VendorDetail>(`/api/vendors/${id}`) });
  if (q.isPending) return <Loading />;
  if (!q.data) return <ErrorNotice error={q.error} />;
  const d = q.data;
  const v = d.vendor;
  const p = d.profile;
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['vendor'] });
  const tds = p ? t.tdsOptions.find((o) => o.key === tdsKey(p.tdsSection, p.tdsRate)) : undefined;
  return (
    <>
      <HsRecord
        back={{ to: '/app/purchase/vendors', label: t.vendors }}
        highlight={
          <>
            <span className="hs-avatar">
              <Initials name={v.company ?? v.name} title={false} />
            </span>
            <h1 className="hs-name"><span className="title-with-tag">
            {v.company ?? v.name}
            {p?.msme && <Lozenge appearance="inprogress">{t.msmeShort}</Lozenge>}
          </span></h1>
            <span className="hs-line">{[v.company ? v.name : null, v.phone, v.gstin].filter(Boolean).join(' · ')}</span>
          </>
        }
        buttons={[]}
        primary={<span className="quick-actions">
            {can('purchase.create') && <LinkButton appearance="primary" href={`/app/purchase/bills/new?vendor=${v.id}`}>{t.newBill}</LinkButton>}
            <MoreActions
              label={t.more}
              items={[
                can('purchase.edit') && { label: t.editProfile, onClick: () => setModal('profile') },
                can('purchase.edit') && { label: t.recordAdvance, onClick: () => setModal('advance') },
                can('purchase.edit') && { label: t.recordCredit, onClick: () => setModal('credit') },
              ]}
            />
          </span>}
        about={
          <div className="stack">
          <Panel title={t.profile} actions={can('purchase.edit') && <Button spacing="compact" onClick={() => setModal('profile')}>{labels.common.edit}</Button>}>
            <dl className="details">
              <dt>{t.gstTreatment}</dt>
              <dd>{t.gstTreatments[p?.gstTreatment ?? 'registered']}</dd>
              <dt>GSTIN</dt>
              <dd>{v.gstin ?? '—'}</dd>
              <dt>{t.pan}</dt>
              <dd>{p?.pan ?? '—'}</dd>
              <dt>{t.msme}</dt>
              <dd>{p?.msme ? [t.yes, p.msmeNumber].filter(Boolean).join(' · ') : '—'}</dd>
              <dt>{t.defaultTerms}</dt>
              <dd>{t.termsDays(p?.paymentTermsDays ?? null)}</dd>
              <dt>{t.defaultTds}</dt>
              <dd>{tds?.label ?? (p?.tdsSection ? `${p.tdsSection} (${Number(p.tdsRate)}%)` : t.tdsNone)}</dd>
              <dt>{t.bank}</dt>
              <dd>{p?.bankAccountNumber ? [p.bankAccountName, p.bankAccountNumber, p.bankIfsc, p.bankName].filter(Boolean).join(' · ') : '—'}</dd>
              <dt>{t.upiId}</dt>
              <dd>{p?.upiId ?? '—'}</dd>
            </dl>
            <Link to={`/app/contacts/${v.id}`}>{t.openContact}</Link>
          </Panel>
          <PortalLinkCard contactId={v.id} vendor />
          </div>
        }
        tabs={[]}
        active=""
        onTab={() => undefined}
        main={
          <div className="stack">
      <div className="kpi-grid purchase-kpis">
        <div className="kpi">
          <span className="kpi-label">{t.colPayables}</span>
          <span className="kpi-value">{inr2(d.summary.payables)}</span>
        </div>
        <div className="kpi">
          <span className="kpi-label">{t.colOverdue}</span>
          <span className={`kpi-value${d.summary.overdue > 0 ? ' text-danger' : ''}`}>{inr2(d.summary.overdue)}</span>
        </div>
        <div className="kpi">
          <span className="kpi-label">{t.colCredits}</span>
          <span className="kpi-value">{inr2(d.summary.credits)}</span>
        </div>
        <div className="kpi">
          <span className="kpi-label">{t.paidThisYear}</span>
          <span className="kpi-value">{inr2(d.summary.paidThisYear)}</span>
        </div>
      </div>
          <>
            <RecordTabs
              label={v.name}
              active={tab}
              onChange={setTab}
              tabs={[
                { key: 'bills', label: t.vendorTabs.bills, count: d.bills.length },
                { key: 'orders', label: t.vendorTabs.orders, count: d.orders.length },
                { key: 'rates', label: labels.rateCard.tab },
                ...(can('quotations.view') ? [{ key: 'items' as const, label: labels.catalogue.vendorItemsTab }] : []),
                { key: 'credits', label: t.vendorTabs.credits, count: d.credits.length },
                { key: 'payments', label: t.vendorTabs.payments, count: d.payments.length },
                { key: 'statement', label: t.vendorTabs.statement },
              ]}
            />
            {tab === 'bills' && (
              <Panel>
                <SimpleTable
                  head={[labels.purchase.billNo, t.billDate, t.dueDate, t.colStatus, t.total, t.balanceDue]}
                  rows={d.bills.map((b) => [<Link key="n" to={`/app/purchase/bills/${b.id}`}>{`${billNumber(b.number)}${b.vendorBillNumber ? ` (${b.vendorBillNumber})` : ''}`}</Link>, formatDate(b.billDate), b.dueDate ? formatDate(b.dueDate) : '—', labels.purchase.billStatus[b.status] ?? b.status, inr2(b.total), inr2(b.balance)])}
                />
              </Panel>
            )}
            {tab === 'orders' && (
              <Panel>
                <SimpleTable
                  head={[labels.purchase.colNumber, labels.purchase.colDate, t.project, t.colStatus, t.total]}
                  rows={d.orders.map((o) => [<Link key="n" to={`/app/purchase/${o.id}`}>{poNumber(o.number)}</Link>, formatDate(o.orderDate), o.projectName ?? '—', labels.purchase.status[o.status] ?? o.status, inr2(o.total)])}
                />
              </Panel>
            )}
            {tab === 'rates' && <RateCard vendorId={v.id} />}
            {tab === 'items' && <VendorItems vendorId={v.id} />}
            {tab === 'credits' && (
              <Panel>
                <CreditsTable credits={d.credits} onChange={refresh} />
              </Panel>
            )}
            {tab === 'payments' && (
              <Panel>
                <SimpleTable
                  head={[t.paidOn, labels.purchase.billNo, t.mode, t.reference, t.colAmount]}
                  rows={d.payments.map((x) => [formatDate(x.paidOn), <Link key="b" to={`/app/purchase/bills/${x.billId}`}>{billNumber(x.billNumber)}</Link>, x.creditId ? t.viaCredit(x.reference ?? '') : (labels.quotes.modes[x.mode] ?? x.mode), x.creditId ? '—' : (x.reference ?? '—'), inr2(x.amount + x.tds)])}
                />
              </Panel>
            )}
            {tab === 'statement' && <Statement vendorId={v.id} />}
          </>
        
          </div>
        }
        right={null}
      />
      {modal === 'profile' && <ProfileModal vendorId={v.id} profile={p} onClose={() => setModal(null)} onDone={refresh} />}
      {(modal === 'advance' || modal === 'credit') && <CreditModal kind={modal === 'advance' ? 'advance' : 'credit_note'} vendor={{ id: v.id, label: v.company ?? v.name }} onClose={() => setModal(null)} onDone={refresh} />}
    </>
  );
}

function SimpleTable({ head, rows }: { head: string[]; rows: Array<Array<ReactNode>> }) {
  if (!rows.length) return <p className="muted">—</p>;
  return (
    <div className="rate-matrix-wrap">
      <table className="budget-table">
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={h} scope="col" className={i === head.length - 1 ? 'num' : undefined}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} className={j === r.length - 1 ? 'num' : undefined}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function fyRange(key: string): { from: string; to: string } {
  const today = nowIst();
  const [y, m] = today.split('-').map(Number) as [number, number];
  const fy = m >= 4 ? y : y - 1;
  if (key === 'lastFy') return { from: `${fy - 1}-04-01`, to: `${fy}-03-31` };
  if (key === 'month') return { from: `${today.slice(0, 7)}-01`, to: today };
  if (key === 'quarter') return { from: new Date(Date.parse(`${today}T00:00:00Z`) - 90 * 86_400_000).toISOString().slice(0, 10), to: today };
  return { from: `${fy}-04-01`, to: today };
}

function Statement({ vendorId }: { vendorId: string }) {
  const [period, setPeriod] = useState('fy');
  const r = fyRange(period);
  const q = useQuery({
    queryKey: ['vendor-statement', vendorId, period],
    queryFn: () => api<{ vendor: { name: string; gstin: string | null }; firm: string; from: string; to: string; opening: number; closing: number; rows: Array<{ date: string; ref: string; billed: number; paid: number; balance: number }> }>(`/api/vendors/${vendorId}/statement?from=${r.from}&to=${r.to}`),
  });
  return (
    <Panel
      title={q.data ? t.statementTitle(q.data.vendor.name) : t.vendorTabs.statement}
      actions={
        <span className="quick-actions">
          <SelectField id="st-period" label={t.statementPeriod} options={Object.entries(t.periods).map(([key, label]) => ({ key, label }))} value={period} onChange={(v) => setPeriod(v ?? 'fy')} />
          <Button onClick={() => window.print()}>{t.print}</Button>
        </span>
      }
    >
      <ErrorNotice error={q.error} />
      {q.data && (
        <div className="stack-sm print-area">
          <p className="muted">{`${q.data.firm} · ${t.statementFor(formatDate(q.data.from), formatDate(q.data.to))}`}</p>
          <div className="rate-matrix-wrap">
            <table className="budget-table">
              <thead>
                <tr>
                  <th scope="col">{t.colDate}</th>
                  <th scope="col">{t.colTransaction}</th>
                  <th scope="col" className="num">{t.colBilled}</th>
                  <th scope="col" className="num">{t.colPaidCol}</th>
                  <th scope="col" className="num">{t.colBalance}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>{formatDate(q.data.from)}</td>
                  <th scope="row">{t.opening}</th>
                  <td />
                  <td />
                  <td className="num">{inr2(q.data.opening)}</td>
                </tr>
                {q.data.rows.map((x, i) => (
                  <tr key={i}>
                    <td>{formatDate(x.date)}</td>
                    <td>{x.ref}</td>
                    <td className="num">{x.billed ? inr2(x.billed) : ''}</td>
                    <td className="num">{x.paid ? inr2(x.paid) : ''}</td>
                    <td className="num">{inr2(x.balance)}</td>
                  </tr>
                ))}
                <tr>
                  <td />
                  <th scope="row" className="strong">{t.closing}</th>
                  <td />
                  <td />
                  <td className="num strong">{inr2(q.data.closing)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Panel>
  );
}

function ProfileModal({ vendorId, profile, onClose, onDone }: { vendorId: string; profile: Profile | null; onClose: () => void; onDone: () => Promise<unknown> }) {
  const [v, setV] = useState({
    gstTreatment: profile?.gstTreatment ?? 'registered',
    pan: profile?.pan ?? '',
    msme: profile?.msme ?? false,
    msmeNumber: profile?.msmeNumber ?? '',
    terms: profile?.paymentTermsDays === null || profile?.paymentTermsDays === undefined ? '' : String(profile.paymentTermsDays),
    tds: profile ? tdsKey(profile.tdsSection, profile.tdsRate) : '',
    bankAccountName: profile?.bankAccountName ?? '',
    bankAccountNumber: profile?.bankAccountNumber ?? '',
    bankIfsc: profile?.bankIfsc ?? '',
    bankName: profile?.bankName ?? '',
    upiId: profile?.upiId ?? '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const set = (k: keyof typeof v) => (x: string) => setV({ ...v, [k]: x });
  return (
    <ModalDialog onClose={onClose} width="medium" shouldScrollInViewport>
      <ModalHeader>
        <ModalTitle>{t.editProfile}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <div className="form-grid form-grid-pair">
            <SelectField id="vp-gst" label={t.gstTreatment} options={Object.entries(t.gstTreatments).map(([key, label]) => ({ key, label }))} value={v.gstTreatment} onChange={(x) => setV({ ...v, gstTreatment: x ?? 'registered' })} />
            <TextField id="vp-pan" label={t.pan} value={v.pan} onChange={(x) => setV({ ...v, pan: x.toUpperCase() })} />
            <SelectField id="vp-terms" label={t.defaultTerms} clearable options={t.termOptions.filter((o) => o.key !== 'custom')} value={v.terms || null} onChange={(x) => setV({ ...v, terms: x ?? '' })} />
            <SelectField id="vp-tds" label={t.defaultTds} options={[{ key: '', label: t.tdsNone }, ...t.tdsOptions.map((o) => ({ key: o.key, label: o.label }))]} value={v.tds} onChange={(x) => setV({ ...v, tds: x ?? '' })} />
          </div>
          <Checkbox label={t.msme} isChecked={v.msme} onChange={(e) => setV({ ...v, msme: e.currentTarget.checked })} />
          <span className="muted">{t.msmeHint}</span>
          {v.msme && <TextField id="vp-udyam" label={t.msmeNumber} value={v.msmeNumber} onChange={set('msmeNumber')} />}
          <h3 className="panel-subtitle">{t.bank}</h3>
          <div className="form-grid form-grid-pair">
            <TextField id="vp-acname" label={t.bankAccountName} value={v.bankAccountName} onChange={set('bankAccountName')} />
            <TextField id="vp-acno" label={t.bankAccountNumber} inputMode="numeric" value={v.bankAccountNumber} onChange={set('bankAccountNumber')} />
            <TextField id="vp-ifsc" label={t.bankIfsc} value={v.bankIfsc} onChange={(x) => setV({ ...v, bankIfsc: x.toUpperCase() })} />
            <TextField id="vp-bank" label={t.bankName} value={v.bankName} onChange={set('bankName')} />
            <TextField id="vp-upi" label={t.upiId} value={v.upiId} onChange={set('upiId')} />
          </div>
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
            const tds = t.tdsOptions.find((o) => o.key === v.tds);
            try {
              await api(`/api/vendors/${vendorId}/profile`, {
                method: 'PUT',
                json: {
                  gstTreatment: v.gstTreatment,
                  pan: v.pan || null,
                  msme: v.msme,
                  msmeNumber: v.msme ? v.msmeNumber || null : null,
                  paymentTermsDays: v.terms === '' ? null : Number(v.terms),
                  tdsSection: tds?.section ?? null,
                  tdsRate: tds?.rate ?? null,
                  bankAccountName: v.bankAccountName || null,
                  bankAccountNumber: v.bankAccountNumber.replace(/\s/g, '') || null,
                  bankIfsc: v.bankIfsc || null,
                  bankName: v.bankName || null,
                  upiId: v.upiId || null,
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

/** An advance to a vendor (from an order or a vendor's page), or a credit note from them. */
export function CreditModal({ kind, vendor, orderId, onClose, onDone }: { kind: 'advance' | 'credit_note'; vendor?: { id: string; label: string } | null; orderId?: string; onClose: () => void; onDone: () => Promise<unknown> }) {
  const { workspace } = useSession();
  const opts = useQuery({ queryKey: ['paid-through'], queryFn: () => api<{ paidThrough: string[] }>('/api/expenses?view=invoiced') });
  const [v, setV] = useState({ vendor: vendor ?? null, date: nowIst(), amount: '', mode: 'neft', paidThrough: '', reference: '', note: '', billId: '', reason: 'returned', withLines: false });
  const newLine = (patch?: Partial<ItemLine>): ItemLine => ({ key: crypto.randomUUID(), description: '', hsnSac: '', unit: 'nos', quantity: '1', rate: '', gstRate: '18', ...patch });
  const [lines, setLines] = useState<ItemLine[]>(() => [newLine()]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const isNote = kind === 'credit_note';
  const bills = useQuery({
    queryKey: ['vendor-bills', v.vendor?.id],
    enabled: isNote && Boolean(v.vendor),
    queryFn: () => api<{ bills: Array<{ id: string; number: number; vendorBillNumber: string | null; billDate: string; total: number }> }>(`/api/purchase-bills?vendorId=${v.vendor?.id}`),
  });
  const gstOptions = (workspace?.gstRates ?? [...allGstRates]).map((g) => ({ key: String(g), label: `${g}%` }));
  const used = lines.filter((l) => l.description.trim() && num(l.rate) > 0);
  const taxable = used.reduce((s, l) => s + num(l.quantity) * num(l.rate), 0);
  const gst = used.reduce((s, l) => s + (num(l.quantity) * num(l.rate) * Number(l.gstRate)) / 100, 0);
  return (
    <ModalDialog onClose={onClose} width={isNote && v.withLines ? 'large' : 'small'}>
      <ModalHeader>
        <ModalTitle>{kind === 'advance' ? t.advanceTitle : t.creditTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <p className="muted">{kind === 'advance' ? t.advanceHint : t.creditHint}</p>
          {!orderId && <VendorSelect id="cr-vendor" label={t.vendorPick} value={v.vendor} onChange={(x) => setV({ ...v, vendor: x ? { id: x.id, label: x.label } : null, billId: '' })} />}
          {isNote && (
            <div className="form-grid form-grid-pair">
              <SelectField
                id="cr-bill"
                label={t.creditAgainst}
                options={[{ key: '', label: t.creditAgainstNone }, ...(bills.data?.bills ?? []).map((b) => ({ key: b.id, label: `${billNumber(b.number)}${b.vendorBillNumber ? ` (${b.vendorBillNumber})` : ''} · ${formatDate(b.billDate)} · ${inr2(b.total)}` }))]}
                value={v.billId}
                onChange={(billId) => setV({ ...v, billId: billId ?? '' })}
              />
              <SelectField id="cr-reason" label={t.creditReason} options={[...t.creditReasons]} value={v.reason} onChange={(reason) => setV({ ...v, reason: reason ?? 'other' })} />
            </div>
          )}
          {isNote && <Checkbox label={t.creditWithLines} isChecked={v.withLines} onChange={(e) => setV({ ...v, withLines: e.currentTarget.checked })} />}
          {isNote && v.withLines ? (
            <>
              <ItemTable id="cr-items" rows={lines} onChange={setLines} gstOptions={gstOptions} newRow={newLine} catalogue="purchase" />
              <p className="muted">{t.creditTotal(inr2(taxable), inr2(gst), inr2(Math.round(taxable + gst)))}</p>
            </>
          ) : (
            <TextField id="cr-amt" label={isNote ? t.creditAmount : t.amountPaid} required inputMode="decimal" value={v.amount} onChange={(amount) => setV({ ...v, amount })} />
          )}
          <TextField id="cr-date" label={isNote ? t.creditDate : t.paidOn} type="date" value={v.date} onChange={(date) => setV({ ...v, date })} />
          {kind === 'advance' && (
            <>
              <SelectField id="cr-mode" label={t.mode} options={modeOptions} value={v.mode} onChange={(mode) => setV({ ...v, mode: mode ?? 'neft' })} />
              <PaidThroughField id="cr-through" value={v.paidThrough} onChange={(paidThrough) => setV({ ...v, paidThrough })} options={opts.data?.paidThrough ?? ['Bank account', 'Cash', 'Petty cash']} />
            </>
          )}
          <TextField id="cr-ref" label={t.reference} value={v.reference} onChange={(reference) => setV({ ...v, reference })} />
          <TextAreaField id="cr-note" label={t.paymentNote} value={v.note} onChange={(note) => setV({ ...v, note })} rows={2} />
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
              const lineItems = isNote && v.withLines ? used.map((l) => ({ description: l.description.trim(), hsnSac: l.hsnSac || null, unit: l.unit, quantity: num(l.quantity), rate: num(l.rate), gstRate: Number(l.gstRate) })) : null;
              await api('/api/vendor-credits', {
                method: 'POST',
                json: {
                  kind,
                  vendorId: orderId ? null : (v.vendor?.id ?? null),
                  orderId: orderId ?? null,
                  date: v.date,
                  amount: lineItems ? 0 : num(v.amount),
                  mode: kind === 'advance' ? v.mode : null,
                  paidThrough: kind === 'advance' ? v.paidThrough || null : null,
                  reference: v.reference || null,
                  note: v.note || null,
                  ...(isNote ? { billId: v.billId || null, reason: v.reason, items: lineItems } : {}),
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

function CreditsTable({ credits, onChange, showVendor }: { credits: CreditRow[]; onChange: () => Promise<unknown>; showVendor?: boolean }) {
  const { can } = useSession();
  const [refund, setRefund] = useState<CreditRow | null>(null);
  const [error, setError] = useState<Error | null>(null);
  if (!credits.length) return <EmptyState header={t.noCredits} description={t.noCreditsBody} />;
  return (
    <>
      <ErrorNotice error={error} />
      <div className="rate-matrix-wrap">
        <table className="budget-table">
          <thead>
            <tr>
              <th scope="col">{t.colCredit}</th>
              <th scope="col">{t.colKind}</th>
              {showVendor && <th scope="col">{t.vendor}</th>}
              <th scope="col">{t.colDate}</th>
              <th scope="col" className="num">{t.colAmount}</th>
              <th scope="col" className="num">{t.colUsed}</th>
              <th scope="col" className="num">{t.colLeft}</th>
              <th scope="col">
                <span className="visually-hidden">{t.more}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {credits.map((c) => {
              const voided = c.voided ?? Boolean(c.voidedAt);
              return (
                <tr key={c.id}>
                  <th scope="row">
                    <span className="cell-stack">
                      <span>{creditNumber(c.number)}</span>
                      {c.orderId && c.orderNumber ? (
                        <Link to={`/app/purchase/${c.orderId}`} className="muted">
                          {poNumber(c.orderNumber)}
                        </Link>
                      ) : null}
                    </span>
                  </th>
                  <td>{voided ? `${t.creditKinds[c.kind]} · ${labels.purchase.billStatus.void}` : t.creditKinds[c.kind]}</td>
                  {showVendor && <td>{c.vendorName}</td>}
                  <td>{formatDate(c.date)}</td>
                  <td className="num">{inr2(c.amount)}</td>
                  <td className="num">{inr2(c.used + c.refunded)}</td>
                  <td className="num strong">{inr2(c.balance)}</td>
                  <td>
                    {can('purchase.edit') && !voided && (
                      <MoreActions
                        label={`${t.more} ${creditNumber(c.number)}`}
                        items={[
                          c.balance > 0 && { label: t.refund, onClick: () => setRefund(c) },
                          c.used === 0 &&
                            c.refunded === 0 && {
                              label: t.voidCredit,
                              onClick: async () => {
                                try {
                                  await api(`/api/vendor-credits/${c.id}/void`, { method: 'POST' });
                                  await onChange();
                                } catch (e) {
                                  setError(e as Error);
                                }
                              },
                            },
                        ]}
                      />
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {refund && <RefundModal credit={refund} onClose={() => setRefund(null)} onDone={onChange} />}
    </>
  );
}

function RefundModal({ credit, onClose, onDone }: { credit: CreditRow; onClose: () => void; onDone: () => Promise<unknown> }) {
  const [v, setV] = useState({ amount: String(credit.balance), date: nowIst(), mode: 'neft', reference: '' });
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
          <TextField id="rf-amt" label={t.colAmount} inputMode="decimal" value={v.amount} onChange={(amount) => setV({ ...v, amount })} hint={t.creditLeft(inr2(credit.balance))} />
          <TextField id="rf-date" label={t.paidOn} type="date" value={v.date} onChange={(date) => setV({ ...v, date })} />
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
              await api(`/api/vendor-credits/${credit.id}/refund`, { method: 'POST', json: { amount: num(v.amount), date: v.date, mode: v.mode, reference: v.reference || null } });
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

export function CreditsList() {
  const queryClient = useQueryClient();
  const { can } = useSession();
  const [modal, setModal] = useState<'advance' | 'credit_note' | null>(null);
  const q = useQuery({ queryKey: ['vendor-credits'], queryFn: () => api<{ credits: CreditRow[] }>('/api/vendor-credits') });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['vendor-credits'] });
  return (
    <>
      <PageHeader
        crumbs={[{ label: labels.purchase.module, to: '/app/purchase' }]}
        title={t.credits}
        description={t.creditsIntro}
        actions={
          can('purchase.edit') && (
            <span className="quick-actions">
              <Button onClick={() => setModal('credit_note')}>{t.recordCredit}</Button>
              <Button appearance="primary" onClick={() => setModal('advance')}>{t.recordAdvance}</Button>
            </span>
          )
        }
      />
      <PurchaseTabs active="credits" />
      <ErrorNotice error={q.error} />
      <Panel>{q.isPending ? <Loading /> : <CreditsTable credits={q.data?.credits ?? []} onChange={refresh} showVendor />}</Panel>
      {modal && <CreditModal kind={modal} onClose={() => setModal(null)} onDone={refresh} />}
    </>
  );
}
