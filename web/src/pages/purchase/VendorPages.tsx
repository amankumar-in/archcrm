import { AddIcon, EditIcon } from '../../ui/icons';
import { formatPhone } from '../../lib/leads';
// Vendors (Zoho Books Vendors): list with what is owed to each, and a vendor page with the GST, PAN, MSME, terms, TDS
// and bank details, tiles for payables and credits, and tabs for bills, orders, advances, payments and the statement.
// Also the Advances and credits list, and the dialogs to record an advance, a credit note or a refund.
import { StatementCard } from '../../components/Statement';
import { ImportWizard } from '../../components/ImportWizard';
import { HsRecord } from '../../components/HsRecord';
import { useIsMobile } from '../../shell/use-is-mobile';
import { ContactCreatePanel } from '../contacts/ContactsPages';
import Button, { LinkButton, IconButton } from '../../ui/Button';
import { Checkbox } from '@atlaskit/checkbox';
import EmptyState from '@atlaskit/empty-state';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Fragment, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import Lozenge from '../../components/Lozenge';
import { DataTable } from '../../components/DataTable';
import { ViewPicker } from '../../components/ViewPicker';
import { ItemTable, type ItemLine } from '../../components/ItemTable';
import { emptyPayment, PaymentWindow } from '../../components/PaymentWindow';
import { allGstRates } from '../../lib/quote-math';
import { ErrorNotice, Loading, Panel } from '../../components/common';
import { MoneyField, SelectField, TextAreaField, TextField } from '../../components/fields';
import { MoreActions } from '../../components/Record';
import { Tabs } from '../../ui/Tabs';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/leads';
import { poNumber, statusAppearance } from '../../lib/purchase';
import { inr2, inr0 } from '../../lib/quotations';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { billNumber, creditNumber, PayVendor } from './BillPages';
import { Figures, PaymentsViews, PhoneRows, PurchaseHead } from './parts';
import { RateCard } from './RateCard';
import { VendorItems } from './VendorItems';
import { PortalLinkCard } from '../portal/PortalLinkCard';
import { nowIst, num, tdsKey, VendorSelect } from './pickers';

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
  lastBill: string | null;
}

export function VendorsList() {
  const [params, setParams] = useSearchParams();
  const view = params.get('view') ?? 'all';
  const { can } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState(false);
  const q = useQuery({ queryKey: ['vendors', view], queryFn: () => api<{ vendors: VendorRow[]; owed: number }>(`/api/vendors?view=${view}`) });
  const rows = q.data?.vendors ?? [];
  const [importing, setImporting] = useState(false);
  const add = can('contacts.create') && (
    <>
      {can('data.import') && <Button onClick={() => setImporting(true)}>{labels.bulkTasks.importBtn}</Button>}
      <Button appearance="primary" onClick={() => setAdding(true)}>{t.addVendor}</Button>
    </>
  );
  const picker = <ViewPicker label={t.vendors} views={Object.keys(t.vendorViews).map((key) => ({ key, label: t.vendorViews[key] ?? key }))} active={view} onChange={(k) => setParams(k === 'all' ? {} : { view: k })} />;
  const empty = <EmptyState header={t.noVendors} description={view === 'all' ? t.noVendorsBody : undefined} />;
  return (
    <>
      <PurchaseHead area="vendors" actions={add} />
      {importing && <ImportWizard object="contacts" noun="vendors" type="vendor" options={{ sources: [] }} onClose={() => setImporting(false)} />}
      <ErrorNotice error={q.error} />
      <div className="list-panel">
        {q.isPending ? (
          <Loading />
        ) : (
          <DataTable
            id="vendors"
            phone={{
              picker: picker,
              list: (shown) => (
                <PhoneRows
                rows={shown.map((v) => ({
                  key: v.id,
                  to: `/app/purchase/vendors/${v.id}`,
                  title: v.company ?? v.name,
                  meta: [v.openOrders ? t.openOrderCount(v.openOrders) : null, v.lastBill ? t.lastBill(formatDate(v.lastBill)) : v.openOrders ? null : t.nothingBought, v.msme ? t.msmeShort : null],
                  amount: v.payables > 0 ? <span className={v.overdue > 0 ? 'text-danger' : undefined}>{inr0(v.payables)}</span> : null,
                }))}
              />
              ),
            }}
            ownViews
            noun={(n) => `${n} ${n === 1 ? 'vendor' : 'vendors'}`}
            rows={rows}
            rowKey={(v) => v.id}
            rowHref={(v) => `/app/purchase/vendors/${v.id}`}
            exportName="vendors"
            toolbar={picker}
            empty={empty}
            columns={[
              {
                key: 'name',
                label: t.vendor,
                fixed: true,
                value: (v) => v.company ?? v.name,
                render: (v) => (
                  <span className="cell-stack">
                    <Link to={`/app/purchase/vendors/${v.id}`} className="strong" onClick={(e) => e.stopPropagation()}>{v.company ?? v.name}</Link>
                    <span className="muted">{[v.company ? v.name : null, v.msme ? t.msmeShort : null].filter(Boolean).join(' · ')}</span>
                  </span>
                ),
              },
              { key: 'phone', label: labels.purchase.vendorPhone, value: (v) => v.phone, render: (v) => formatPhone(v.phone) || <span className="muted">—</span> },
              { secondary: true, hidden: true, key: 'gstin', label: 'GSTIN', value: (v) => v.gstin, render: (v) => v.gstin ?? '' },
              { hidden: true, key: 'terms', label: t.colTerms, value: (v) => v.paymentTermsDays, render: (v) => (v.paymentTermsDays === null ? '' : t.termsDays(v.paymentTermsDays)) },
              { key: 'orders', label: t.colOpenOrders, align: 'end', value: (v) => v.openOrders, render: (v) => v.openOrders || '' },
              { secondary: true, key: 'credits', label: t.colCredits, align: 'end', value: (v) => v.credits, filter: 'number', render: (v) => (v.credits ? inr0(v.credits) : '') },
              { key: 'overdue', label: t.colOverdue, hidden: !rows.some((v) => v.overdue), align: 'end', value: (v) => v.overdue, filter: 'number', render: (v) => (v.overdue ? <span className="text-danger">{inr0(v.overdue)}</span> : <span className="muted">—</span>) },
              { key: 'payables', label: t.colPayables, align: 'end', value: (v) => v.payables, filter: 'number', render: (v) => (v.payables ? <span className="strong">{inr0(v.payables)}</span> : <span className="muted">—</span>) },
            ]}
          />
        )}
      </div>
      {adding && (
        <ContactCreatePanel
          type="vendor"
          title={t.addVendor}
          onClose={() => setAdding(false)}
          onCreated={(id) => {
            void queryClient.invalidateQueries({ queryKey: ['vendors'] });
            navigate(`/app/purchase/vendors/${id}`);
          }}
        />
      )}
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

type VTab = 'rates' | 'bills' | 'orders' | 'credits' | 'payments' | 'statement';

export function VendorPage() {
  const { id = '' } = useParams();
  const { can } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const [tab, setTab] = useState<VTab>(params.get('tab') === 'rates' ? 'rates' : 'bills');
  const [modal, setModal] = useState<'profile' | 'advance' | 'credit' | 'pay' | null>(null);
  const isMobile = useIsMobile();
  const q = useQuery({ queryKey: ['vendor', id], queryFn: () => api<VendorDetail>(`/api/vendors/${id}`) });
  if (q.isPending) return <Loading />;
  if (!q.data) return <ErrorNotice error={q.error} />;
  const d = q.data;
  const v = d.vendor;
  const p = d.profile;
  const name = v.company ?? v.name;
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['vendor'] });
  const tds = p ? t.tdsOptions.find((o) => o.key === tdsKey(p.tdsSection, p.tdsRate)) : undefined;
  const newOrder = () => navigate(`/app/purchase/new?vendorId=${v.id}`);
  const owes = d.summary.payables > 0;
  const details: Array<[string, string | null | undefined]> = [
    ['GSTIN', v.gstin],
    [t.gstTreatment, p && p.gstTreatment !== 'registered' ? t.gstTreatments[p.gstTreatment] : null],
    [t.pan, p?.pan],
    [t.msme, p?.msme ? [t.yes, p.msmeNumber].filter(Boolean).join(' · ') : null],
    [t.defaultTerms, p && p.paymentTermsDays !== null ? t.termsDays(p.paymentTermsDays) : null],
    [t.defaultTds, tds?.label ?? (p?.tdsSection ? `${p.tdsSection} (${Number(p.tdsRate)}%)` : null)],
    [t.bank, p?.bankAccountNumber ? [p.bankAccountName, p.bankAccountNumber, p.bankIfsc, p.bankName].filter(Boolean).join(' · ') : null],
    [t.upiId, p?.upiId],
  ];
  const filled = details.filter(([, x]) => x);
  return (
    <>
      <HsRecord
        back={{ to: '/app/purchase/vendors', label: t.vendors }}
        highlight={
          <>
            <h1 className="hs-name">{name}</h1>
            <span className="hs-tags">{p?.msme && <Lozenge>{t.msmeShort}</Lozenge>}</span>
            <span className="hs-sub">
              {[v.company ? v.name : null, formatPhone(v.phone), v.city].filter(Boolean).map((x) => `${x} · `)}
              <Link className="lk" to={`/app/contacts/${v.id}`}>{t.openContact}</Link>
            </span>
          </>
        }
        buttons={[]}
        primary={<>
            {can('purchase.create') && !isMobile && <Button iconBefore={AddIcon} onClick={newOrder}>{t.newPo}</Button>}
            {can('purchase.create') && (owes ? <LinkButton iconBefore={AddIcon} href={`/app/purchase/bills?new=1&vendor=${v.id}`}>{t.newBill}</LinkButton> : <LinkButton appearance="primary" href={`/app/purchase/bills?new=1&vendor=${v.id}`}>{t.newBill}</LinkButton>)}
            {owes && can('purchase.edit') && <Button appearance="primary" onClick={() => setModal('pay')}>{t.recordPayment}</Button>}
            <MoreActions
              label={t.more}
              items={[
                can('purchase.create') && isMobile && { label: t.newPo, onClick: newOrder },
                can('purchase.edit') && { label: t.editProfile, onClick: () => setModal('profile') },
                can('purchase.edit') && { label: t.recordAdvance, onClick: () => setModal('advance') },
                can('purchase.edit') && { label: t.recordCredit, onClick: () => setModal('credit') },
              ]}
            />
          </>}
        about={
          <div className="stack">
            <Panel title={t.profile} actions={can('purchase.edit') && filled.length > 0 && <IconButton icon={EditIcon} spacing="compact" onClick={() => setModal('profile')} label={labels.common.edit} />}>
              {filled.length > 0 ? (
                <dl className="details">
                  {filled.map(([k, x]) => (
                    <Fragment key={k}>
                      <dt>{k}</dt>
                      <dd>{x}</dd>
                    </Fragment>
                  ))}
                </dl>
              ) : (
                can('purchase.edit') && <Button iconBefore={AddIcon} spacing="compact" onClick={() => setModal('profile')}>{t.addBank}</Button>
              )}
            </Panel>
            <PortalLinkCard contactId={v.id} vendor />
          </div>
        }
        tabs={[]}
        active=""
        onTab={() => undefined}
        main={
          <div className="stack">
            <Figures
              items={[
                { label: t.vendorFigures.payable, value: inr0(d.summary.payables) },
                { label: t.vendorFigures.overdue, value: inr0(d.summary.overdue), late: true, hide: !d.summary.overdue },
                { label: t.vendorFigures.advances, value: inr0(d.summary.credits), hide: !d.summary.credits, onClick: () => setTab('credits') },
                { label: t.vendorFigures.paid, value: inr0(d.summary.paidThisYear), hide: !d.summary.paidThisYear, onClick: () => setTab('payments') },
              ]}
            />
            <div className="vendor-tabs">
            <Tabs
              label={name}
              value={tab}
              onChange={setTab}
              tabs={[
                { key: 'bills', label: t.vendorTabs.bills, count: d.bills.length },
                { key: 'orders', label: t.vendorTabs.orders, count: d.orders.length },
                { key: 'payments', label: t.vendorTabs.payments, count: d.payments.length },
                { key: 'credits', label: t.vendorTabs.credits, count: d.credits.length },
                { key: 'statement', label: t.vendorTabs.statement },
                { key: 'rates', label: labels.rateCard.tab },
              ]}
            />
            </div>
            {tab === 'bills' && (
              <Panel>
                {d.bills.length === 0 ? (
                  <p className="muted">{t.noBillsYet}</p>
                ) : (
                  <PhoneRows
                    rows={d.bills.map((b) => ({
                      key: b.id,
                      to: `/app/purchase/bills/${b.id}`,
                      title: b.vendorBillNumber ?? billNumber(b.number),
                      meta: [formatDate(b.billDate), b.balance > 0 && b.dueDate ? t.dueOn(formatDate(b.dueDate)) : null],
                      amount: inr0(b.balance > 0 ? b.balance : b.total),
                      tag: <Lozenge appearance={b.status === 'paid' ? 'success' : 'default'}>{labels.purchase.billStatus[b.status]}</Lozenge>,
                    }))}
                  />
                )}
              </Panel>
            )}
            {tab === 'orders' && (
              <Panel>
                {d.orders.length === 0 ? (
                  <p className="muted">{t.noOrders}</p>
                ) : (
                  <PhoneRows
                    rows={d.orders.map((o) => ({
                      key: o.id,
                      to: `/app/purchase/${o.id}`,
                      title: poNumber(o.number),
                      meta: [formatDate(o.orderDate), o.projectName],
                      amount: inr0(o.total),
                      tag: <Lozenge appearance={statusAppearance[o.status] ?? 'default'}>{labels.purchase.status[o.status]}</Lozenge>,
                    }))}
                  />
                )}
              </Panel>
            )}
            {tab === 'rates' && <RateCard vendorId={v.id} />}
            {tab === 'rates' && can('quotations.view') && <VendorItems vendorId={v.id} />}
            {tab === 'credits' && (
              <Panel>
                <CreditsTable credits={d.credits.map((c) => ({ ...c, vendorName: d.vendor.company ?? d.vendor.name }))} onChange={refresh} />
              </Panel>
            )}
            {tab === 'payments' && (
              <Panel>
                {d.payments.length === 0 ? (
                  <p className="muted">{t.noPaymentsYet}</p>
                ) : (
                  <PhoneRows
                    rows={d.payments.map((x) => ({
                      key: x.id,
                      to: x.creditId ? `/app/purchase/bills/${x.billId}` : `/app/purchase/payments/${x.id}`,
                      title: `${formatDate(x.paidOn)} · ${x.creditId ? t.viaCredit(x.reference ?? '') : (labels.quotes.modes[x.mode] ?? x.mode)}`,
                      meta: [billNumber(x.billNumber), x.creditId ? null : x.reference],
                      amount: inr0(x.amount + x.tds),
                    }))}
                  />
                )}
              </Panel>
            )}
            {tab === 'statement' && <Statement vendorId={v.id} />}
          </div>
        }
        right={null}
      />
      {modal === 'profile' && <ProfileModal vendorId={v.id} profile={p} onClose={() => setModal(null)} onDone={refresh} />}
      {modal === 'pay' && <PayVendor vendorId={v.id} onClose={() => { setModal(null); void refresh(); }} />}
      {(modal === 'advance' || modal === 'credit') && <CreditModal kind={modal === 'advance' ? 'advance' : 'credit_note'} vendor={{ id: v.id, label: name }} onClose={() => setModal(null)} onDone={refresh} />}
    </>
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
    <StatementCard
      period={period}
      onPeriod={setPeriod}
      error={q.error}
      party={q.data?.vendor.name ?? ''}
      issuer={q.data ? [q.data.firm, q.data.vendor.gstin && `GSTIN ${q.data.vendor.gstin}`].filter(Boolean).join(' · ') : ''}
      charged={t.colBilled}
      paid={t.colPaidCol}
      closing={t.closing}
      data={q.data && { ...q.data, rows: q.data.rows.map((x) => ({ date: x.date, ref: x.ref, charged: x.billed, paid: x.paid, balance: x.balance })) }}
    />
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
export function CreditModal({ kind, vendor, orderId, against, onClose, onDone }: { kind: 'advance' | 'credit_note'; vendor?: { id: string; label: string } | null; orderId?: string; /** Opened from a bill: the note is against it, for what it asks too much. */ against?: { billId: string; amount: number }; onClose: () => void; onDone: () => Promise<unknown> }) {
  const { workspace } = useSession();
  const opts = useQuery({ queryKey: ['paid-through'], queryFn: () => api<{ paidThrough: string[] }>('/api/expenses?view=invoiced') });
  const [v, setV] = useState({ vendor: vendor ?? null, date: nowIst(), amount: against?.amount ? String(against.amount) : '', mode: 'neft', paidThrough: '', reference: '', note: '', billId: against?.billId ?? '', reason: against?.amount ? 'rate' : 'returned', withLines: false });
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
  const save = async () => {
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
          paidThrough: kind === 'advance' ? v.paidThrough || 'Bank account' : null,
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
  };
  if (kind === 'advance')
    return (
      <PaymentWindow
        id="cr"
        title={t.advanceTitle}
        button={t.recordAdvance}
        about={vendor?.label}
        v={emptyPayment({ amount: v.amount, date: v.date, mode: v.mode, reference: v.reference, account: v.paidThrough || 'Bank account', note: v.note })}
        onChange={(p) => setV((cur) => ({ ...cur, ...(p.amount !== undefined ? { amount: p.amount } : {}), ...(p.date !== undefined ? { date: p.date } : {}), ...(p.mode !== undefined ? { mode: p.mode } : {}), ...(p.reference !== undefined ? { reference: p.reference } : {}), ...(p.account !== undefined ? { paidThrough: p.account } : {}), ...(p.note !== undefined ? { note: p.note } : {}) }))}
        before={!orderId && !vendor ? <VendorSelect id="cr-vendor" label={t.vendorPick} value={v.vendor} onChange={(x) => setV({ ...v, vendor: x ? { id: x.id, label: x.label } : null })} /> : null}
        account={{ label: labels.payment.from, options: opts.data?.paidThrough ?? ['Bank account', 'Cash', 'Petty cash'] }}
        error={error}
        busy={busy}
        onSave={() => void save()}
        onClose={onClose}
      />
    );
  return (
    <ModalDialog onClose={onClose} width={isNote && v.withLines ? 'large' : 'small'}>
      <ModalHeader>
        <ModalTitle>{t.creditTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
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
            <MoneyField id="cr-amt" label={t.creditAmount} required value={v.amount} onChange={(amount) => setV({ ...v, amount })} />
          )}
          <TextField id="cr-date" label={t.creditDate} type="date" value={v.date} onChange={(date) => setV({ ...v, date })} />
          <TextField id="cr-ref" label={t.creditNoteNo} value={v.reference} onChange={(reference) => setV({ ...v, reference })} />
          <TextAreaField id="cr-note" label={t.paymentNote} value={v.note} onChange={(note) => setV({ ...v, note })} rows={2} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button appearance="primary" isLoading={busy} onClick={() => void save()}>{labels.common.save}</Button>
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
              <th scope="col">{showVendor ? t.vendor : t.colCredit}</th>
              <th scope="col" className="num hide-phone">{t.colAmount}</th>
              <th scope="col" className="num hide-phone">{t.colUsed}</th>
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
                      <span>{showVendor ? c.vendorName : creditNumber(c.number)}</span>
                      <span className="muted">{[t.creditKinds[c.kind], showVendor ? creditNumber(c.number) : null, formatDate(c.date), voided ? labels.purchase.billStatus.void : null].filter(Boolean).join(' · ')}</span>
                      {c.orderId && c.orderNumber ? (
                        <Link to={`/app/purchase/${c.orderId}`} className="muted">
                          {poNumber(c.orderNumber)}
                        </Link>
                      ) : null}
                    </span>
                  </th>
                  <td className="num hide-phone">{inr0(c.amount)}</td>
                  <td className="num hide-phone">{c.used + c.refunded ? inr0(c.used + c.refunded) : ''}</td>
                  <td className="num strong">{c.balance && !voided ? inr0(c.balance) : ''}</td>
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

export function RefundModal({ credit, onClose, onDone }: { credit: Pick<CreditRow, 'id' | 'balance' | 'vendorName'>; onClose: () => void; onDone: () => Promise<unknown> }) {
  const [v, setV] = useState({ amount: String(credit.balance), date: nowIst(), mode: 'neft', reference: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const save = async () => {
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
  };
  return (
    <PaymentWindow
      id="rf"
      title={t.refundTitle}
      button={t.refund}
      about={`${credit.vendorName} · ${t.creditLeft(inr2(credit.balance))}`}
      v={emptyPayment(v)}
      onChange={(p) => setV((cur) => ({ ...cur, ...(p.amount !== undefined ? { amount: p.amount } : {}), ...(p.date !== undefined ? { date: p.date } : {}), ...(p.mode !== undefined ? { mode: p.mode } : {}), ...(p.reference !== undefined ? { reference: p.reference } : {}) }))}
      note={false}
      error={error}
      busy={busy}
      onSave={() => void save()}
      onClose={onClose}
    />
  );
}

export function CreditsList() {
  const queryClient = useQueryClient();
  const { can } = useSession();
  const [modal, setModal] = useState<'advance' | 'credit_note' | null>(null);
  const isMobile = useIsMobile();
  const q = useQuery({ queryKey: ['vendor-credits'], queryFn: () => api<{ credits: CreditRow[] }>('/api/vendor-credits') });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['vendor-credits'] });
  return (
    <>
      <PurchaseHead
        area="payments"
        view="credits"
        extra={isMobile && can('purchase.edit') ? [{ label: t.recordCredit, onClick: () => setModal('credit_note') }] : []}
        actions={
          can('purchase.edit') && (
            <>
              {!isMobile && <Button onClick={() => setModal('credit_note')}>{t.recordCredit}</Button>}
              <Button appearance="primary" onClick={() => setModal('advance')}>{t.recordAdvance}</Button>
            </>
          )
        }
      />
      <ErrorNotice error={q.error} />
      <div className="toolbar"><PaymentsViews active="credits" /></div>
      <Panel>{q.isPending ? <Loading /> : <CreditsTable credits={q.data?.credits ?? []} onChange={refresh} showVendor />}</Panel>
      {modal && <CreditModal kind={modal} onClose={() => setModal(null)} onDone={refresh} />}
    </>
  );
}
