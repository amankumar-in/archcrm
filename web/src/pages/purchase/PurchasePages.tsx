import { AddIcon, EditIcon } from '../../ui/icons';
import { ListSearch, NoSearchMatch } from '../../components/ListSearch';
import { DayPick } from '../../components/DayPick';
import { Picks } from '../../ui/Picks';
import { FilePick } from '../../components/FilePick';
import { RecordBranch } from '../../components/Branch';
import { SendQuote } from '../quotations/SendQuote';
import { HsRecord } from '../../components/HsRecord';
import { AskPanel } from '../projects/SiteOps';
import type { ReactNode } from 'react';
import Button, { LinkButton } from '../../ui/Button';
import EmptyState from '@atlaskit/empty-state';
import Lozenge from '../../components/Lozenge';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import SectionMessage from '@atlaskit/section-message';
import { AsyncCreatableSelect, AsyncSelect } from '@atlaskit/select';
import Textfield from '@atlaskit/textfield';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Fragment, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { ErrorNotice, Loading, Panel, useConfirm } from '../../components/common';
import { MoneyField, SelectField, TextAreaField, TextField } from '../../components/fields';
import { API_URL } from '../../config';
import { activeWorkspace, api, ApiError, openUnsaved } from '../../lib/api';
import { formatDate, formatFullDate, formatPhone } from '../../lib/leads';
import { quoteTotals, units } from '../../lib/quote-math';
import { inr0, inr2, inrSigned } from '../../lib/quotations';
import { poNumber, type VendorUpdate, statusAppearance, type PoDetail, type PoRow } from '../../lib/purchase';
import { photoUrl, uploadPhoto, projectChoice } from '../../lib/projects';
import { labels } from '../../labels';
import { toast } from '../../components/Toast';
import { EmailModal } from '../../components/EmailModal';
import { ViewPicker } from '../../components/ViewPicker';
import { ItemTable } from '../../components/ItemTable';
import { BoqOrderDialog } from './BoqOrderDialog';
import { billNumber, creditNumber } from './BillPages';
import { PhoneRows, PurchaseHead } from './parts';
import { useWarehouses } from './StockPage';
import { DateNoteModal, HistoryPanel, nowIst } from './pickers';
import { mediaSrc } from '../../components/media/Gallery';
import { CreditModal, RefundModal } from './VendorPages';
import { DeclineModal, UpdateModal, VendorUpdates } from './VendorProgress';
import { PAPER, usePaperTheme } from '../../components/paper';
import { MoreActions } from '../../components/Record';
import { DataTable } from '../../components/DataTable';
import { useIsMobile } from '../../shell/use-is-mobile';
import { useSession } from '../../session/SessionProvider';
import { useFirmTypes } from '../auth/fields';
import { rupeesInWords } from '../quotations/QuotationPrint';

const t = labels.purchase;
const today = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

const awaited = (status: string) => status === 'sent' || status === 'partly_received';
/** When the material is due: the date the vendor gave, else the date ordered for. */
function delivery(o: { status: string; expectedDate: string | null; vendorDeliveryDate?: string | null }) {
  const day = o.vendorDeliveryDate ?? o.expectedDate;
  return { day, late: Boolean(day && awaited(o.status) && day < today()) };
}

export function PurchaseList() {
  const [params, setParams] = useSearchParams();
  const { can } = useSession();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState(params.get('q') ?? '');
  const status = params.get('status') ?? 'open';
  // "Late" is the open orders whose day has passed.
  const asked = status === 'late' ? 'open' : status === 'all' ? '' : status;
  const query = useQuery({
    queryKey: ['purchase', asked, params.get('q') ?? ''],
    queryFn: () => api<{ orders: PoRow[]; committed: number | null }>(`/api/purchase-orders?status=${asked}&q=${encodeURIComponent(params.get('q') ?? '')}`),
    placeholderData: keepPreviousData,
  });
  const [asking, setAsking] = useState(false);
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };
  const fetched = query.data?.orders ?? [];
  // What is late comes first: it is what gets chased.
  const late = fetched.filter((o) => delivery(o).late);
  const orders = status === 'late' ? late : [...late, ...fetched.filter((o) => !delivery(o).late)];
  // Zoho's PO views: by status and by how much has been billed.
  const viewKeys = can('costs.view') ? ['open', 'late', 'draft', 'pending_approval', 'received', 'partly_billed', 'billed', 'cancelled', 'all'] : ['open', 'late', 'received', 'all'];
  const seg = <ViewPicker label={t.title} views={viewKeys.map((key) => ({ key, label: labels.pay.orderViews[key] ?? key, count: key === 'late' && asked === 'open' && late.length ? late.length : undefined }))} active={status} onChange={(k) => set('status', k === 'open' ? '' : k)} />;
  const searchBox = (
    <ListSearch aria-label={t.search} placeholder={t.search} value={search} onChange={(e) => setSearch(e.currentTarget.value)} onBlur={() => set('q', search.trim())} onKeyDown={(e) => e.key === 'Enter' && set('q', search.trim())} />
  );
  const empty = params.get('q') ? <NoSearchMatch q={params.get('q')!} onClear={() => { setSearch(''); set('q', ''); }} /> : <EmptyState header={t.empty} description={can('costs.view') ? t.emptyBody : t.emptyBodyNoProject} />;
  return (
    <>
      <PurchaseHead
        area="orders"
        actions={
          can('costs.view')
            ? can('purchase.create') && <LinkButton appearance="primary" href="/app/purchase/new">{t.add}</LinkButton>
            : can('projects.edit') && <Button appearance="primary" onClick={() => setAsking(true)}>{labels.siteOps.ask}</Button>
        }
      />
      <OpenRequests />
      {asking && <AskPanel onClose={() => setAsking(false)} onSaved={() => queryClient.invalidateQueries({ queryKey: ['material-requests'] })} />}
      <div className="list-panel">
        <ErrorNotice error={query.error} />
        {query.isPending && !query.data ? (
          <Loading />
        ) : (
          <OrderTable
            orders={orders}
            empty={empty}
            toolbar={<>{seg}{searchBox}</>}
            phone={{ picker: seg, search: { value: search, onChange: (v) => { setSearch(v); set('q', v.trim()); }, placeholder: t.search }, list: (shown) => <OrderList orders={shown} /> }}
          />
        )}
      </div>
    </>
  );
}

interface OpenRequest {
  id: string;
  number: number;
  status: 'requested' | 'approved';
  projectId: string;
  projectName: string;
  neededBy: string | null;
  byName: string | null;
  items: Array<{ description: string; unit: string; quantity: number }>;
}

/** Material the site is waiting for and nobody has ordered yet. The buyer orders it from here. */
function OpenRequests() {
  const { can } = useSession();
  const navigate = useNavigate();
  const [error, setError] = useState<Error | null>(null);
  const buys = can('purchase.create') && can('costs.view');
  const q = useQuery({ queryKey: ['material-requests', 'open'], enabled: can('projects.view'), queryFn: () => api<{ requests: OpenRequest[] }>('/api/material-requests?status=open') });
  const rows = q.data?.requests ?? [];
  if (!rows.length) return null;
  const so = labels.siteOps;
  return (
    <Panel title={so.requests}>
      <ErrorNotice error={error} />
      <ul className="tool-list">
        {rows.map((r) => {
          const late = Boolean(r.neededBy && r.neededBy < today());
          return (
            <li key={r.id} className="tool-row">
              <span className="tool-main">
                <span className="strong">{r.items.map((i) => `${i.quantity} ${units.find((u) => u.key === i.unit)?.label ?? i.unit} ${i.description}`).join(', ')}</span>
                <span className="muted">
                  <Link to={`/app/projects/${r.projectId}/purchase`}>{r.projectName}</Link>
                  {r.byName ? ` · ${r.byName}` : ''}
                  {r.neededBy && <span className={late ? 'text-danger' : undefined}>{` · ${so.colNeeded} ${formatDate(r.neededBy)}`}</span>}
                </span>
              </span>
              {buys ? (
                <Button
                  spacing="compact"
                  onClick={async () => {
                    setError(null);
                    try {
                      const res = await api<{ order: { id: string } }>('/api/purchase-orders', { method: 'POST', json: { fromRequest: r.id } });
                      navigate(`/app/purchase/${res.order.id}`);
                    } catch (e) {
                      setError(e as Error);
                    }
                  }}
                >
                  {so.order}
                </Button>
              ) : (
                <Lozenge appearance="default">{so.status[r.status]}</Lozenge>
              )}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

function OrderTable({ orders, empty, toolbar, phone }: { orders: PoRow[]; empty: ReactNode; toolbar: ReactNode; phone?: Parameters<typeof DataTable<PoRow>>[0]['phone'] }) {
  const { can } = useSession();
  return (
    <DataTable
      id="purchase"
      ownViews
      noun={t.count}
      rows={orders}
      rowKey={(o) => o.id}
      rowHref={(o) => `/app/purchase/${o.id}`}
      exportName="purchase-orders"
      phone={phone}
      empty={empty}
      toolbar={toolbar}
      columns={[
        {
          key: 'vendor',
          label: t.colVendor,
          fixed: true,
          value: (o) => o.vendorName,
          render: (o) => (
            <span className="cell-stack">
              <Link to={`/app/purchase/${o.id}`} className="strong" onClick={(e) => e.stopPropagation()}>{o.vendorName}</Link>
              <span className="muted">{[poNumber(o.number), o.itemSummary].filter(Boolean).join(' · ')}</span>
            </span>
          ),
        },
        { key: 'project', label: t.project, value: (o) => o.projectName, filter: [...new Set(orders.map((o) => o.projectName).filter((n): n is string => Boolean(n)))].map((n) => ({ value: n, label: n })), render: (o) => (o.projectId ? <Link to={`/app/projects/${o.projectId}/purchase`} onClick={(e) => e.stopPropagation()}>{o.projectName}</Link> : <span className="muted">—</span>) },
        { tabletHidden: true, key: 'date', label: t.colDate, value: (o) => o.orderDate, filter: 'date', render: (o) => formatDate(o.orderDate) },
        { key: 'number', label: t.colNumber, hidden: true, value: (o) => poNumber(o.number), render: (o) => poNumber(o.number) },
        { key: 'reference', label: labels.pay.colReference, hidden: true, value: (o) => o.referenceNumber, render: (o) => o.referenceNumber ?? '' },
        { key: 'expected', label: t.expectedDate, hidden: !orders.some((o) => delivery(o).day), value: (o) => delivery(o).day, filter: 'date', render: (o) => { const d = delivery(o); return d.day ? <span className={d.late ? 'text-danger' : undefined}>{formatDate(d.day)}</span> : <span className="muted">—</span>; } },
        { key: 'status', label: labels.leads.status, value: (o) => t.status[o.status] ?? o.status, render: (o) => <OrderStatus o={o} /> },
        { secondary: true, key: 'billed', label: labels.pay.colBilledStatus, value: (o) => (o.billedStatus ? labels.pay.billedStatus[o.billedStatus] : null), render: (o) => (o.billedStatus && o.status !== 'draft' && o.status !== 'cancelled' && o.billedStatus !== 'unbilled' ? <Lozenge appearance={o.billedStatus === 'billed' ? 'success' : 'inprogress'}>{labels.pay.billedStatus[o.billedStatus]}</Lozenge> : '') },
        { key: 'amount', label: t.colAmount, hidden: orders.every((o) => o.total === null), align: 'end', value: (o) => o.total, filter: 'number', render: (o) => (o.total !== null ? inr0(o.total) : '') },
      ]}
      rowActions={can('purchase.edit') ? (o) => awaited(o.status) && <LinkButton spacing="compact" href={`/app/purchase/${o.id}?receive=1`}>{t.receive}</LinkButton> : undefined}
    />
  );
}

function OrderList({ orders }: { orders: PoRow[] }) {
  return (
    <PhoneRows
      rows={orders.map((o) => {
        const d = delivery(o);
        return {
          key: o.id,
          to: `/app/purchase/${o.id}`,
          title: o.vendorName,
          meta: [o.itemSummary, o.projectName, d.day && awaited(o.status) ? labels.pay.dueOn(formatDate(d.day)) : null],
          amount: o.total !== null ? inr0(o.total) : null,
          tag: d.late ? <Lozenge appearance="removed">{labels.poView.late}</Lozenge> : <OrderStatus o={o} />,
        };
      })}
    />
  );
}

/** Purchase orders panel on a project page, with the total ordered so far (for roles that see costs). */
export function ProjectPurchase({ projectId }: { projectId: string }) {
  const { can } = useSession();
  const [boq, setBoq] = useState(false);
  const query = useQuery({ queryKey: ['purchase', 'project', projectId], queryFn: () => api<{ orders: PoRow[]; committed: number | null; received: number | null }>(`/api/purchase-orders?projectId=${projectId}`) });
  const orders = query.data?.orders ?? [];
  const pv = labels.poView;
  const committed = query.data?.committed ?? null;
  const received = query.data?.received ?? null;
  return (
    <div className="stack-sm">
      <ErrorNotice error={query.error} />
      {committed !== null && orders.length > 0 && (
        <div className="g3">
          <div className="card tile">
            <span className="t-detail">{pv.ordered}</span>
            <span className="t-num">{inr0(committed)}</span>
          </div>
          <div className="card tile">
            <span className="t-detail">{pv.receivedOnSite}</span>
            <span className="t-num">{inr0(received ?? 0)}</span>
          </div>
          <div className="card tile">
            <span className="t-detail">{pv.stillToArrive}</span>
            <span className="t-num">{inr0(Math.max(0, committed - (received ?? 0)))}</span>
          </div>
        </div>
      )}
      {orders.length ? (
        <table className="ptable">
          <thead>
            <tr>
              <th scope="col">{pv.orderCol}</th>
              <th scope="col">{pv.vendorCol}</th>
              <th scope="col" className="wide-only">{pv.dateCol}</th>
              <th scope="col" className="r">{pv.amountCol}</th>
              <th scope="col">{pv.statusCol}</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((x) => (
              <tr key={x.id}>
                <td><Link className="lk" to={`/app/purchase/${x.id}`}>{poNumber(x.number)}</Link></td>
                <td>{x.vendorName}</td>
                <td className="wide-only">{formatDate(x.orderDate)}</td>
                <td className="r">{x.total !== null ? inr2(x.total) : '—'}</td>
                <td><OrderStatus o={x} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="muted">{t.empty}</p>
      )}
      {can('purchase.create') && can('costs.view') && (
        <div className="quick-actions">
          <LinkButton iconBefore={AddIcon} href={`/app/purchase/new?projectId=${projectId}`}>{t.add}</LinkButton>
          <Button onClick={() => setBoq(true)}>{pv.fromBoq}</Button>
        </div>
      )}
      {boq && <BoqOrderDialog projectId={projectId} onClose={() => setBoq(false)} />}
    </div>
  );
}

interface Row {
  key: string;
  id?: string;
  description: string;
  hsnSac: string;
  unit: string;
  quantity: string;
  rate: string;
  gstRate: string;
  receivedQty: number;
  rateEstimated?: boolean;
  quotationItemId?: string | null;
}
let seq = 0;
const num = (s: string) => Number(s.replace(/,/g, '')) || 0;

export function PurchaseDetail() {
  const { id = 'new' } = useParams();
  const [params] = useSearchParams();
  // A new order is only typed here: it is stored, and numbered, when it is first saved.
  const from = id === 'new' ? `new?${new URLSearchParams([...params].filter(([k]) => k === 'projectId' || k === 'vendorId')).toString()}` : id;
  const query = useQuery({ queryKey: ['purchase', 'detail', from], queryFn: () => api<PoDetail>(`/api/purchase-orders/${from}`), ...(id === 'new' ? { gcTime: 0 } : {}) });
  if (query.isPending) return <Loading />;
  if (!query.data) return <ErrorNotice error={query.error} />;
  return <PurchaseEditor key={`${id}-${query.data.order.status}-${query.data.receipts.length}`} data={query.data} />;
}

function PurchaseEditor({ data }: { data: PoDetail }) {
  const [askConfirm, confirmDialog] = useConfirm();
  const { can, workspace } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const states = (useFirmTypes().data?.states ?? []).map((s) => ({ key: s.key, label: s.label }));
  const o = data.order;
  const isNew = !o.id;
  const isDraft = o.status === 'draft';
  const [editSent, setEditSent] = useState(false);
  // A sent order can be corrected (Zoho's Edit); the server keeps lines that have deliveries or bills.
  const canEditSent = (o.status === 'sent' || o.status === 'partly_received') && can('purchase.edit') && data.seeCosts;
  const editable = (isDraft || editSent) && can('purchase.edit') && data.seeCosts;
  const [emailing, setEmailing] = useState(false);
  const isMobile = useIsMobile();
  const gstOptions = (data.firm.gstRates ?? [0, 5, 18, 40]).map((g) => ({ key: String(g), label: `${g}%` }));
  const [h, setH] = useState({
    projectId: o.projectId,
    projectLabel: data.project?.name ?? '',
    vendorId: o.vendorId,
    vendorLabel: o.vendorName,
    vendorName: o.vendorName,
    vendorGstin: o.vendorGstin ?? '',
    vendorPhone: formatPhone(o.vendorPhone),
    vendorState: o.vendorState ?? '',
    referenceNumber: o.referenceNumber ?? '',
    orderDate: o.orderDate,
    expectedDate: o.expectedDate ?? '',
    deliveryAddress: o.deliveryAddress ?? '',
    locationId: o.locationId ?? null,
    notes: o.notes ?? '',
    terms: o.terms ?? '',
  });
  // A new order starts on an empty line, ready to type into.
  const [rows, setRows] = useState<Row[]>(() =>
    data.items.length || o.status !== 'draft'
      ? data.items.map((i) => ({ key: `p${++seq}`, id: i.id, description: i.description, hsnSac: i.hsnSac ?? '', unit: i.unit, quantity: String(Number(i.quantity)), rate: i.rate === null ? '' : String(i.rate), gstRate: String(Number(i.gstRate)), receivedQty: Number(i.receivedQty), rateEstimated: i.rateEstimated, quotationItemId: i.quotationItemId ?? null }))
      : [{ key: `p${++seq}`, description: '', hsnSac: '', unit: 'nos', quantity: '1', rate: '', gstRate: o.vendorGstin ? '18' : '0', receivedQty: 0 }],
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState<'sent' | 'cancelled' | null>(null);
  // "Record delivery" on a row of the list lands here with the window open.
  const [params, setParams] = useSearchParams();
  const [sending, setSending] = useState(() => params.get('send') === '1');
  // Asked for once: an order that has since been marked as sent must not open the window again.
  useEffect(() => {
    if (params.get('send')) setParams({}, { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [receiving, setReceiving] = useState(() => params.get('receive') === '1' && awaited(data.order.status) && can('purchase.edit'));
  const closeReceive = () => {
    setReceiving(false);
    if (params.has('receive')) setParams({}, { replace: true });
  };
  const [extra, setExtra] = useState<'advance' | 'expected' | 'cancelItems' | 'reject' | null>(null);
  // An estimate is a filled-in figure; a line with no rate yet is just empty.
  const [refunding, setRefunding] = useState<{ id: string; balance: number; vendorName: string } | null>(null);
  const estimates = rows.filter((r) => r.rateEstimated && num(r.rate) > 0).length;
  const isOwner = data.approval.canApprove;
  const needsApproval = (total: number) => data.approval.limit !== null && total > data.approval.limit && !o.approvedAt && !isOwner;
  const clone = async () => {
    try {
      navigate(`/app/purchase/${await openUnsaved('purchase-orders', `/api/purchase-orders/${o.id}/clone`)}`);
    } catch (e) {
      setError(e as Error);
    }
  };
  const decide = async (decision: 'approve' | 'reject', reason?: string) => {
    await api(`/api/purchase-orders/${o.id}/approval`, { method: 'POST', json: { decision, reason: reason ?? null } });
    await refresh();
  };
  const items = rows.map((r) => ({ quantity: num(r.quantity), rate: num(r.rate), discountPercent: 0, gstRate: num(r.gstRate) }));
  const totals = quoteTotals(items, data.firm.state, h.vendorState || null);
  const setRow = (key: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['purchase'] });
  };
  /** Stores what is on the page and says which order it is; a new one gets its number here. */
  const save = async (next = '') => {
    setSaving(true);
    setErrors({});
    setError(null);
    try {
      const draft = {
          projectId: h.projectId,
          vendorId: h.vendorId,
          vendorName: h.vendorName,
          vendorGstin: h.vendorGstin || null,
          vendorPhone: h.vendorPhone || null,
          vendorState: h.vendorState || null,
          referenceNumber: h.referenceNumber || null,
          orderDate: h.orderDate,
          expectedDate: h.expectedDate || null,
          deliveryAddress: h.deliveryAddress || null,
          locationId: h.locationId,
          notes: h.notes || null,
          terms: h.terms || null,
          items: rows
            .filter((r) => r.id || r.description.trim() || r.rate)
            .map((r) => ({ id: r.id, description: r.description, hsnSac: r.hsnSac || null, unit: r.unit, quantity: num(r.quantity), rate: num(r.rate), discountPercent: 0, gstRate: num(r.gstRate), rateEstimated: Boolean(r.rateEstimated), quotationItemId: r.quotationItemId ?? null })),
      };
      if (isNew) {
        const res = await api<{ order: { id: string } }>('/api/purchase-orders', { method: 'POST', json: { draft } });
        await refresh();
        navigate(`/app/purchase/${res.order.id}${next}`, { replace: true });
        return false;
      }
      await api(`/api/purchase-orders/${o.id}`, { method: 'PUT', json: draft });
      await refresh();
      return true;
    } catch (e) {
      if (e instanceof ApiError && e.fields.length) setErrors(Object.fromEntries(e.fields.map((x) => [x.path, x.message])));
      setError(e as Error);
      return false;
    } finally {
      setSaving(false);
    }
  };
  const setStatus = async (status: 'sent' | 'cancelled') => {
    if (status === 'sent' && editable && !(await save())) return;
    try {
      await api(`/api/purchase-orders/${o.id}/status`, { method: 'POST', json: { status } });
      await refresh();
      setConfirm(null);
    } catch (e) {
      setError(e as Error);
      setConfirm(null);
    }
  };
  /** WhatsApp or copy link to the vendor's view of the order; sharing a draft sends it (asked first). */
  const shareVendor = async (how: 'whatsapp' | 'copy', message = '') => {
    // The send window has shown the message and said that sending locks the order.
    const win = how === 'whatsapp' ? window.open('', '_blank') : null;
    try {
      if (editable && !(await save())) {
        win?.close();
        return;
      }
      const res = await api<{ token: string; phone: string | null }>(`/api/purchase-orders/${o.id}/share`, { method: 'POST' });
      const url = `${window.location.origin}/po/${res.token}`;
      if (how === 'whatsapp') {
        const text = `${message.trim()}\n${url}`.trim();
        const target = `https://wa.me/${res.phone ? res.phone.replace(/\D/g, '') : ''}?text=${encodeURIComponent(text)}`;
        if (win) win.location.href = target;
        else window.open(target, '_blank', 'noopener');
      } else {
        await navigator.clipboard.writeText(url);
        toast(t.linkCopied);
      }
      await queryClient.invalidateQueries({ queryKey: ['purchase-order'] });
    } catch (e) {
      win?.close();
      setError(e as Error);
    }
  };
  const convertToBill = () => navigate(`/app/purchase/bills/new?order=${o.id}`);
  // What each line last cost and the lowest rate any vendor charged (rate comparison), while the order is written.
  const places = (useWarehouses(editable).data?.locations ?? []).filter((w) => !w.closedAt || w.id === h.locationId);
  const lookupItems = editable && data.seeCosts ? rows.filter((r) => r.description.trim().length >= 3).map((r) => ({ description: r.description, unit: r.unit })) : [];
  const [lookupKey, setLookupKey] = useState('');
  useEffect(() => {
    const id = setTimeout(() => setLookupKey(JSON.stringify(lookupItems)), 500);
    return () => clearTimeout(id);
  }, [JSON.stringify(lookupItems)]); // eslint-disable-line react-hooks/exhaustive-deps
  const rateLook = useQuery({
    queryKey: ['purchase-rates', 'lookup', o.id, lookupKey],
    queryFn: () => api<{ items: Record<string, { best: { vendorName: string; rate: number; date: string } | null; last: { vendorName: string; rate: number; date: string } | null; vendors: number; agreed: Array<{ vendorId: string; vendorName: string; rate: number; gstRate: number; hsnSac: string | null; minQty: number | null; validTo: string | null }> }> }>('/api/purchase/rates/lookup', { method: 'POST', quiet: true, json: { items: JSON.parse(lookupKey || '[]'), excludeOrderId: o.id || undefined } }),
    enabled: Boolean(lookupKey) && lookupKey !== '[]',
    staleTime: 60_000,
  });
  const rateHint = (r: Row) => {
    const x = rateLook.data?.items[`${r.description.trim().toLowerCase().replace(/\s+/g, ' ')}|${r.unit}`];
    if (!x) return null;
    const rate = num(r.rate);
    // The agreed rate for this quantity comes first: the highest quantity break the line reaches.
    const mine = x.agreed.filter((a) => a.vendorId === h.vendorId && (a.minQty ?? 0) <= num(r.quantity)).sort((a, b) => (b.minQty ?? 0) - (a.minQty ?? 0))[0];
    if (mine) {
      const same = Math.abs(rate - mine.rate) < 0.005;
      return (
        <span className={rate > mine.rate + 0.005 ? 'item-note-warn' : 'cell-sub'}>
          {rate > mine.rate + 0.005 ? labels.rateCard.hintAbove(inr2(mine.rate)) : labels.rateCard.hintAgreed(inr2(mine.rate), mine.validTo ? formatDate(mine.validTo) : null)}
          {!same && (
            <Button spacing="compact" onClick={() => setRow(r.key, { rate: String(mine.rate), gstRate: String(mine.gstRate), hsnSac: r.hsnSac || (mine.hsnSac ?? ''), rateEstimated: false })}>
              {labels.rateCard.useAgreed}
            </Button>
          )}
        </span>
      );
    }
    const other = x.agreed.filter((a) => a.vendorId !== h.vendorId && (a.minQty ?? 0) <= num(r.quantity)).sort((a, b) => a.rate - b.rate)[0];
    if (other && rate > other.rate + 0.005) return <span className="item-note-warn">{labels.rateCard.hintOther(inr2(other.rate), other.vendorName)}</span>;
    if (!x.best || !x.last) return null;
    const cheaper = rate > 0 && x.best.rate < rate - 0.005 && x.best.vendorName.toLowerCase() !== h.vendorName.trim().toLowerCase();
    return cheaper ? (
      <span className="item-note-warn">{labels.pay.rates.hintCheaper(inr2(x.best.rate), x.best.vendorName, formatDate(x.best.date))}</span>
    ) : (
      <span className="cell-sub">{labels.pay.rates.hintLast(inr2(x.last.rate), x.last.vendorName, formatDate(x.last.date))}</span>
    );
  };

  const pv = labels.poView;
  const filledRows = rows.filter((r) => r.description.trim() && num(r.quantity) > 0);
  const canSend = Boolean(h.vendorName.trim() && h.vendorName !== 'Vendor' && filledRows.length);
  // A new order is saved first; the send window then opens on the saved one.
  const openSend = async () => {
    if (await save('?send=1')) setSending(true);
  };
  const saveDraft = () => void save().then((ok) => ok && toast(labels.common.saved));
  // Where this order stands, from ordering to paying the vendor.
  const ordered = data.items.reduce((n, i) => n + Number(i.quantity), 0);
  const got = data.items.reduce((n, i) => n + Number(i.receivedQty), 0);
  const wasSent = o.status === 'sent' || o.status === 'partly_received' || o.status === 'received';
  const allPaid = data.bills.length > 0 && data.bills.every((b) => b.status === 'paid');
  const poSteps: Array<{ key: keyof typeof pv.steps; state: 'done' | 'now' | 'todo'; sub?: string }> = [
    { key: 'ordered', state: isDraft || o.status === 'pending_approval' ? 'now' : 'done', sub: isDraft ? pv.draft : formatDate(o.orderDate) },
    { key: 'sent', state: wasSent ? (got > 0 ? 'done' : 'now') : 'todo' },
    { key: 'delivered', state: o.status === 'received' ? 'done' : got > 0 ? 'now' : 'todo', sub: got > 0 && ordered > 0 && o.status !== 'received' ? pv.deliveredPart(Math.round((got / ordered) * 100)) : undefined },
    { key: 'billed', state: data.bills.length ? (allPaid ? 'done' : 'now') : 'todo', sub: data.seeCosts && data.bills.length ? pv.billedN(data.bills.length) : undefined },
    { key: 'paid', state: allPaid ? 'done' : 'todo' },
  ];
  // One place at a time: the first step still open is where the order stands.
  const here = poSteps.findIndex((x) => x.state === 'now');
  poSteps.forEach((x, i) => { if (x.state === 'now' && i !== here) x.state = 'todo'; });
  // The one thing to do next: take the delivery, then enter the vendor's bill for what came, then pay it.
  const unbilled = data.items.reduce((n, i) => n + Math.max(0, Number(i.receivedQty) - Number(i.billedQty ?? 0)), 0);
  const canBill = data.seeCosts && can('purchase.create') && wasSent && (unbilled > 0 || !data.bills.length);
  const toPay = data.bills.find((b) => b.status === 'open' || b.status === 'partially_paid' || b.status === 'overdue');
  const due = delivery(o);
  const dueText = due.day && awaited(o.status) ? (due.late ? pv.lateSince(formatDate(due.day)) : labels.pay.dueOn(formatDate(due.day))) : null;
  const unitOf = (k: string) => units.find((u) => u.key === k)?.label ?? k;
  const deliveries = data.receipts.length > 0 && (
    <Panel title={t.receipts}>
      <ul className="followups">
        {data.receipts.map((r) => (
          <li key={r.id} className="followup">
            <div className="followup-main">
              <span className="followup-name">{[formatFullDate(r.receivedOn), r.challanNumber ? `${t.challan}: ${r.challanNumber}` : null, r.vehicleNumber ? `${labels.pay.vehicleNumber}: ${r.vehicleNumber}` : null].filter(Boolean).join(' · ')}</span>
              <span className="followup-when">
                {r.lines.map((l) => {
                  const item = data.items.find((i) => i.id === l.itemId);
                  return `${item?.description ?? ''} ${l.quantity} ${item?.unit ?? ''}${l.rejected ? ` (${t.rejectedShort(l.rejected)})` : ''}`;
                }).join(' · ')}
              </span>
              {(r.notes || r.byName) && <span className="followup-when">{[r.notes, r.byName].filter(Boolean).join(' · ')}</span>}
              {data.order.projectId && r.photos.length > 0 && (
                <span className="report-photos">
                  {r.photos.map((ph) => (
                    <a key={ph} href={photoUrl(data.order.projectId!, ph)} target="_blank" rel="noopener noreferrer">
                      <img src={photoUrl(data.order.projectId!, ph)} alt={t.challanPhoto} loading="lazy" />
                    </a>
                  ))}
                </span>
              )}
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );

  return (
    <>
      <HsRecord
        back={{ to: '/app/purchase', label: labels.purchase.module }}
        highlight={
          <>
            <h1 className="hs-name">{isNew ? t.add : [poNumber(o.number), h.vendorName !== 'Vendor' && h.vendorName].filter(Boolean).join(' · ')}</h1>
            <span className="hs-tags">
              <Lozenge appearance={statusAppearance[o.status] ?? 'default'}>{t.status[o.status]}</Lozenge>
            </span>
            <span className="hs-sub">
              {data.project && (
                <>
                  <Link className="lk" to={`/app/projects/${data.project.id}/purchase`}>{data.project.name}</Link>
                  {' · '}
                </>
              )}
              {[formatDate(o.orderDate), data.seeCosts && !isNew ? inr2(editable ? totals.total : (o.total ?? 0)) : null, o.acknowledgedAt ? t.acknowledgedOn(o.acknowledgedBy ?? '', o.vendorDeliveryDate ? formatDate(o.vendorDeliveryDate) : '') : null].filter(Boolean).join(' · ')}
              {dueText && <span className={due.late ? 'text-danger' : undefined}>{` · ${dueText}`}</span>}
            </span>
          </>
        }
        strip={
          <nav className="journey" aria-label={t.title}>
            <ol className="jsteps">
              {poSteps.map((x) => (
                <li key={x.key} className="journey-step">
                  <span className={`jstep${x.state === 'done' ? ' is-done' : x.state === 'now' ? ' is-now' : ''}`} aria-current={x.state === 'now' ? 'step' : undefined}>
                    {pv.steps[x.key]}
                    {x.sub && <span className="jstep-sub">{x.sub}</span>}
                  </span>
                </li>
              ))}
            </ol>
          </nav>
        }
        buttons={[]}
        primary={<>
            {data.seeCosts && !isMobile && !isNew && <LinkButton href={`/app/purchase/${o.id}/print`}>{t.print}</LinkButton>}
            {canEditSent && !editSent && !isMobile && <Button iconBefore={EditIcon} onClick={() => setEditSent(true)}>{labels.common.edit}</Button>}
            {isDraft && editable && <Button isLoading={saving} onClick={saveDraft}>{t.saveDraft}</Button>}
            {awaited(o.status) && data.seeCosts && can('purchase.edit') && !isMobile && <Button onClick={() => setSending(true)}>{pv.sendVendor}</Button>}
            {isDraft && editable && (needsApproval(totals.total) ? <Button appearance="primary" onClick={() => setConfirm('sent')}>{labels.pay.submitForApproval}</Button> : <Button appearance="primary" isDisabled={!canSend} onClick={() => void openSend()}>{pv.sendVendor}</Button>)}
            {o.status === 'pending_approval' && isOwner && (
              <>
                <Button onClick={() => setExtra('reject')}>{labels.pay.reject}</Button>
                <Button appearance="primary" onClick={() => void decide('approve').catch((e: Error) => setError(e))}>{labels.pay.approve}</Button>
              </>
            )}
            {canBill && !isDraft && o.status !== 'sent' && <Button appearance={o.status === 'received' ? 'primary' : 'default'} onClick={convertToBill}>{labels.pay.newBill}</Button>}
            {o.status === 'received' && !canBill && toPay && data.seeCosts && can('purchase.edit') && <LinkButton appearance="primary" href={`/app/purchase/bills/${toPay.id}`}>{labels.pay.recordPayment}</LinkButton>}
            {awaited(o.status) && can('purchase.edit') && <Button appearance="primary" onClick={() => setReceiving(true)}>{t.receive}</Button>}
            <MoreActions
              label={labels.invoices.more}
              items={[
                // On a phone the secondary buttons move in here so the actions fit one row.
                (awaited(o.status) ? isMobile : !isDraft && o.status !== 'cancelled' && o.status !== 'pending_approval') && data.seeCosts && can('purchase.edit') && { label: pv.sendVendor, onClick: () => setSending(true) },
                isMobile && canEditSent && !editSent && { label: labels.common.edit, onClick: () => setEditSent(true) },
                isMobile && data.seeCosts && !isNew && { label: t.print, onClick: () => navigate(`/app/purchase/${o.id}/print`) },
                canBill && o.status === 'sent' && { label: labels.pay.newBill, onClick: convertToBill },
                awaited(o.status) && can('purchase.edit') && data.seeCosts && { label: labels.pay.recordAdvance, onClick: () => setExtra('advance') },
                (o.status === 'sent' || o.status === 'partly_received') && can('purchase.edit') && { label: labels.pay.expectedDelivery, onClick: () => setExtra('expected') },
                (o.status === 'sent' || o.status === 'partly_received') && can('purchase.edit') && data.seeCosts && { label: labels.pay.cancelItems, onClick: () => setExtra('cancelItems') },
                !isNew && data.seeCosts && can('purchase.create') && { label: labels.pay.clone, onClick: () => void clone() },
                (o.status === 'sent' || o.status === 'partly_received' || o.status === 'pending_approval') && can('purchase.edit') && data.seeCosts && { label: t.cancel, onClick: () => setConfirm('cancelled') },
                !isNew && isDraft && can('purchase.delete') && {
                  label: t.deleteDraft,
                  onClick: async () => {
                    if (!(await askConfirm({ title: `${t.deleteDraft}?`, body: labels.common.cannotUndo, action: t.deleteDraft, danger: true }))) return;
                    await api(`/api/purchase-orders/${o.id}`, { method: 'DELETE' });
                    await refresh();
                    toast(labels.common.deleted);
                    navigate('/app/purchase', { replace: true });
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
      {o.status === 'sent' && o.declinedAt && (
        <SectionMessage appearance="warning" title={pt.declinedBanner}>
          <p>{o.declineReason}</p>
          <p>{pt.declinedBody}</p>
        </SectionMessage>
      )}
      {o.status === 'pending_approval' && (
        <SectionMessage appearance="warning" title={labels.pay.pendingApproval}>
          <p>{labels.pay.pendingBody(inr2(data.approval.limit ?? 0))}</p>
        </SectionMessage>
      )}
      {editable && estimates > 0 && (
        <SectionMessage appearance="warning" title={labels.pay.estimateTitle(estimates)}>{null}</SectionMessage>
      )}
      {data.approval.approvedByName && o.status !== 'draft' && <p className="muted">{labels.pay.approvedBy(data.approval.approvedByName)}</p>}
      {!data.seeCosts ? (
        <SiteOrder data={data} />
      ) : editable ? (
        <>
          <form
            className="stack"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <fieldset className="fieldset" disabled={!editable}>
              <div className="stack">
                <section className="po-top">
                  <div className="po-row2">
                    <div className="field">
                      <label htmlFor="po-vendor" className="field-legend">{pv.vendor}<span className="required" aria-hidden="true"> *</span></label>
                      <AsyncCreatableSelect className="is-search"
                        inputId="po-vendor"
                        autoFocus={isNew}
                        cacheOptions
                        defaultOptions
                        isClearable
                        isDisabled={!editable}
                        formatCreateLabel={(x: string) => pv.useName(x)}
                        onCreateOption={(name: string) => setH({ ...h, vendorId: null, vendorLabel: name, vendorName: name })}
                        loadOptions={async (q: string) => {
                          const res = await api<{ contacts: Array<{ id: string; name: string; company: string | null; phone: string | null; gstin: string | null; state: string | null }> }>(
                            `/api/contacts?pageSize=20&type=vendor&q=${encodeURIComponent(q)}`,
                          );
                          return res.contacts.map((c) => ({ value: c.id, label: c.company ? `${c.company} (${c.name})` : c.name, c }));
                        }}
                        value={(h.vendorId ? { value: h.vendorId, label: h.vendorLabel } : h.vendorName && h.vendorName !== 'Vendor' ? { value: '', label: h.vendorName } : null) as never}
                        onChange={(opt) => {
                          const sel = opt as { value: string; label: string; c: { name: string; company: string | null; phone: string | null; gstin: string | null; state: string | null } } | null;
                          if (!sel) return setH({ ...h, vendorId: null, vendorLabel: '', vendorName: '' });
                          setH({ ...h, vendorId: sel.value, vendorLabel: sel.label, vendorName: sel.c.company ?? sel.c.name, vendorPhone: sel.c.phone ?? '', vendorGstin: sel.c.gstin ?? '', vendorState: sel.c.state ?? h.vendorState });
                        }}
                        menuPosition="fixed"
                        menuPortalTarget={document.body}
                        classNamePrefix="modal-select"
                      />
                      {errors.vendorName && <span className="field-error">{errors.vendorName}</span>}
                    </div>
                    <div className="field">
                      <label htmlFor="po-project" className="field-legend">{t.project}</label>
                      <AsyncSelect className="is-search"
                        inputId="po-project"
                        cacheOptions
                        defaultOptions
                        isClearable
                        isDisabled={!editable}
                        placeholder={t.projectPick}
                        loadOptions={async (q: string) => {
                          const res = await api<{ projects: Array<{ id: string; name: string; clientName: string; number: number; siteAddress: string | null }> }>(`/api/projects?q=${encodeURIComponent(q)}`);
                          return res.projects.map((x) => ({ value: x.id, label: projectChoice(x), address: x.siteAddress }));
                        }}
                        value={(h.projectId ? { value: h.projectId, label: h.projectLabel } : null) as never}
                        onChange={(opt) => {
                          const sel = opt as { value: string; label: string; address: string | null } | null;
                          setH({ ...h, projectId: sel?.value ?? null, projectLabel: sel?.label ?? '', deliveryAddress: h.deliveryAddress || (h.locationId ? '' : (sel?.address ?? '')) });
                        }}
                        menuPosition="fixed"
                        menuPortalTarget={document.body}
                        classNamePrefix="modal-select"
                      />
                    </div>
                  </div>
                  <div className="po-row3">
                    <TextField id="po-vphone" label={t.vendorPhone} type="tel" value={h.vendorPhone} onChange={(vendorPhone) => setH({ ...h, vendorPhone })} error={errors.vendorPhone} />
                    <TextField id="po-vgstin" label={t.vendorGstin} value={h.vendorGstin} onChange={(vendorGstin) => setH({ ...h, vendorGstin })} error={errors.vendorGstin} />
                    <SelectField id="po-vstate" label={t.vendorState} options={states} value={h.vendorState || null} onChange={(v) => setH({ ...h, vendorState: v ?? '' })} />
                  </div>
                  <div className="po-row3">
                    <TextField id="po-date" label={t.orderDate} type="date" value={h.orderDate} onChange={(orderDate) => setH({ ...h, orderDate })} />
                    <TextField id="po-exp" label={t.expectedDate} type="date" value={h.expectedDate} onChange={(expectedDate) => setH({ ...h, expectedDate })} />
                    <TextField id="po-ref" label={pv.reference} value={h.referenceNumber} onChange={(referenceNumber) => setH({ ...h, referenceNumber })} />
                    {!isNew && <RecordBranch field kind="order" id={o.id} value={o.branchId} canEdit={editable} />}
                  </div>
                  {places.length > 0 && (
                    <SelectField
                      id="po-place"
                      label={labels.stock.deliverTo}
                      options={[{ key: 'site', label: labels.stock.siteAddress }, ...places.map((w) => ({ key: w.id, label: w.name }))]}
                      value={h.locationId ?? 'site'}
                      onChange={(k) => {
                        const w = places.find((x) => x.id === k);
                        setH({ ...h, locationId: w?.id ?? null, deliveryAddress: w ? [w.name, w.address].filter(Boolean).join(', ') : '' });
                      }}
                    />
                  )}
                  <TextAreaField id="po-deliver" label={places.length > 0 ? t.deliveryAddressText : t.deliveryAddress} value={h.deliveryAddress} onChange={(deliveryAddress) => setH({ ...h, deliveryAddress })} rows={2} />
                </section>
                <Panel title={t.items}>
                  <div className="stack">
                    <ItemTable
                      id="po-items"
                      rows={rows}
                      onChange={(next) => setRows(next.map((r) => { const before = rows.find((x) => x.key === r.key); return before && before.rate !== r.rate ? { ...r, rateEstimated: false } : r; }))}
                      editable={editable}
                      showRate={data.seeCosts}
                      catalogue="purchase"
                      gstOptions={gstOptions}
                      newRow={(patch) => ({ key: `p${++seq}`, description: '', hsnSac: '', unit: 'nos', quantity: '1', rate: '', receivedQty: 0, ...patch, gstRate: h.vendorGstin ? (patch?.gstRate ?? '18') : '0' })}
                      note={(r) => (
                        <>
                          {editable && rateHint(r)}
                          {r.rateEstimated && num(r.rate) > 0 && (
                            <span className="item-note-warn">
                              {labels.pay.estimateLine}
                              {editable && (
                                <Button spacing="compact" onClick={() => setRow(r.key, { rateEstimated: false })}>
                                  {labels.pay.confirmRate}
                                </Button>
                              )}
                            </span>
                          )}
                          {o.status !== 'draft' && <span className="cell-sub">{`${t.received} ${r.receivedQty} / ${num(r.quantity)} ${units.find((u) => u.key === r.unit)?.label ?? r.unit}`}</span>}
                        </>
                      )}
                    />
                    {data.seeCosts && (
                      <dl className="details quote-totals">
                      <dt>{labels.quotes.taxable}</dt>
                      <dd>{inr2(editable ? totals.taxable : (o.taxable ?? 0))}</dd>
                      {(editable ? totals.interState : data.interState) ? (
                        <>
                          <dt>{labels.quotes.igst}</dt>
                          <dd>{inr2(editable ? totals.igst : (o.igst ?? 0))}</dd>
                        </>
                      ) : (
                        <>
                          <dt>{labels.quotes.cgst}</dt>
                          <dd>{inr2(editable ? totals.cgst : (o.cgst ?? 0))}</dd>
                          <dt>{labels.quotes.sgst}</dt>
                          <dd>{inr2(editable ? totals.sgst : (o.sgst ?? 0))}</dd>
                        </>
                      )}
                      <dt>{labels.quotes.roundOff}</dt>
                      <dd>{inrSigned(editable ? totals.roundOff : (o.roundOff ?? 0))}</dd>
                      <dt className="quote-grand">{labels.quotes.total}</dt>
                      <dd className="quote-grand">{inr2(editable ? totals.total : (o.total ?? 0))}</dd>
                    </dl>
                    )}
                  </div>
                </Panel>
                <section className="po-top">
                  <TextAreaField id="po-notes" label={t.notes} value={h.notes} onChange={(notes) => setH({ ...h, notes })} rows={2} />
                  <TextAreaField id="po-terms" label={t.terms} value={h.terms} onChange={(terms) => setH({ ...h, terms })} rows={Math.max(3, h.terms.split('\n').length + 1)} />
                </section>
              </div>
            </fieldset>
            {editSent && (
              <div className="form-actions form-actions-sticky">
                <Button appearance="subtle" onClick={() => setEditSent(false)}>{labels.common.cancel}</Button>
                <Button
                  appearance="primary"
                  isLoading={saving}
                  onClick={() =>
                    void save().then((ok) => {
                      if (!ok) return;
                      setEditSent(false);
                      toast(labels.common.saved);
                    })
                  }
                >
                  {labels.common.save}
                </Button>
              </div>
            )}
          </form>
        </>
      ) : (
        <PoSheet data={data} embedded />
      )}
      {(data.updates ?? []).length > 0 && <VendorUpdates title={pt.vendorUpdates} updates={data.updates!} src={(id) => (o.projectId ? photoUrl(o.projectId, id) : '')} />}
      {data.seeCosts && !isNew && <VendorBillsPanel orderId={o.id} onChange={refresh} />}
      {isDraft && !isNew && <HistoryPanel entity="order" entityId={o.id} items={data.history} onChange={refresh} />}
          </div>
        }
        right={
          !isDraft && <>
            {o.status !== 'cancelled' && (
              <Panel title={t.received}>
                <ul className="po-received">
                  {data.items.map((i) => {
                    const left = Math.max(0, Number(i.quantity) - Number(i.receivedQty));
                    return (
                      <li key={i.id}>
                        <span className="strong">{i.description}</span>
                        <meter className="bar-meter" min={0} max={Number(i.quantity) || 1} value={Number(i.receivedQty)} aria-label={`${i.description} ${t.received}`} />
                        <span className="t-detail">{`${pv.receivedOf(Number(i.receivedQty), Number(i.quantity), unitOf(i.unit))} · `}<span className={left ? 'text-warning' : 'text-success'}>{left ? pv.toCome(left, unitOf(i.unit)) : pv.allIn}</span></span>
                      </li>
                    );
                  })}
                </ul>
              </Panel>
            )}
            {deliveries}
            {data.seeCosts && data.bills.length > 0 && (
              <Panel title={labels.pay.billsOnOrder}>
                <ul className="tool-list">
                  {data.bills.map((b) => (
                    <li key={b.id} className="tool-row">
                      <span className="tool-main">
                        <Link to={`/app/purchase/bills/${b.id}`} className="strong">{`${billNumber(b.number)}${b.vendorBillNumber ? ` (${b.vendorBillNumber})` : ''}`}</Link>
                        <span className="muted">{[formatDate(b.billDate), inr2(b.total)].join(' · ')}</span>
                      </span>
                      <span className={`pill ${b.status === 'paid' ? 'pill-done' : b.status === 'overdue' ? 'pill-late' : ''}`}>{labels.purchase.billStatus[b.status]}</span>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
            {data.seeCosts && data.advances.length > 0 && (
              <Panel title={labels.pay.advancesOnOrder}>
                <ul className="tool-list">
                  {data.advances.map((a) => {
                    const left = Math.max(0, Math.round((a.amount - a.used - a.refunded) * 100) / 100);
                    const recover = o.status === 'cancelled' && left > 0;
                    return (
                      <li key={a.id} className="tool-row">
                        <span className="tool-main">
                          <span className="strong">{`${creditNumber(a.number)} · ${inr2(a.amount)}`}</span>
                          <span className="muted">{[formatDate(a.date), a.reference, a.used > 0 ? `${labels.pay.colUsed} ${inr2(a.used)}` : null].filter(Boolean).join(' · ')}</span>
                          {recover && <span className="text-danger">{labels.pay.toRecover(inr2(left))}</span>}
                        </span>
                        {recover && can('purchase.edit') && <Button spacing="compact" onClick={() => setRefunding({ id: a.id, balance: left, vendorName: o.vendorName })}>{labels.pay.refund}</Button>}
                      </li>
                    );
                  })}
                </ul>
              </Panel>
            )}
            <HistoryPanel entity="order" entityId={o.id} items={data.history} onChange={refresh} />
          </>
        }
      />
      {refunding && <RefundModal credit={refunding} onClose={() => setRefunding(null)} onDone={refresh} />}
      {sending && (
        <SendQuote
          again={!isDraft}
          title={pv.sendTitle(poNumber(o.number), h.vendorName)}
          initialMessage={pv.message(h.vendorName, workspace?.legalName || workspace?.name || '', poNumber(o.number))}
          copyLabel={t.copyLink}
          number={poNumber(o.number)}
          client={h.vendorName}
          phone={h.vendorPhone}
          email=""
          total={data.seeCosts ? inr2(editable ? totals.total : (o.total ?? 0)) : ''}
          validUntil=""
          firm={workspace?.legalName || workspace?.name || ''}
          onClose={() => setSending(false)}
          onWhatsApp={(message) => {
            setSending(false);
            void shareVendor('whatsapp', message);
          }}
          onCopy={() => {
            setSending(false);
            void shareVendor('copy');
          }}
          onEmail={isDraft ? undefined : () => {
            setSending(false);
            setEmailing(true);
          }}
          onMarkSent={isDraft ? () => {
            setSending(false);
            void setStatus('sent').then(() => toast(pv.sentToast(poNumber(o.number))));
          } : undefined}
        />
      )}
      {extra === 'advance' && <CreditModal kind="advance" orderId={o.id} onClose={() => setExtra(null)} onDone={refresh} />}
      {extra === 'expected' && (
        <DateNoteModal
          title={labels.pay.expectedDelivery}
          initial={o.expectedDate ?? nowIst()}
          onClose={() => setExtra(null)}
          onSave={async (date, note) => {
            await api(`/api/purchase-orders/${o.id}/expected-date`, { method: 'POST', json: { date, note } });
            await refresh();
          }}
        />
      )}
      {extra === 'reject' && (
        <DateNoteReason
          title={labels.pay.reject}
          label={labels.pay.rejectReason}
          onClose={() => setExtra(null)}
          onSave={async (reason) => {
            await decide('reject', reason);
          }}
        />
      )}
      {extra === 'cancelItems' && <CancelItemsModal data={data} onClose={() => setExtra(null)} onDone={refresh} />}
      {confirm && (
        <ModalDialog onClose={() => setConfirm(null)} width="small">
          <ModalHeader>
            <ModalTitle>{confirm === 'sent' ? t.sendTitle : t.cancelConfirm}</ModalTitle>
          </ModalHeader>
          {confirm === 'sent' && (
            <ModalBody>
              <p>{t.sendBody}</p>
            </ModalBody>
          )}
          <ModalFooter>
            <Button appearance="subtle" onClick={() => setConfirm(null)}>{labels.common.cancel}</Button>
            <Button appearance={confirm === 'cancelled' ? 'danger' : 'primary'} onClick={() => void setStatus(confirm)}>{confirm === 'sent' ? t.send : t.cancel}</Button>
          </ModalFooter>
        </ModalDialog>
      )}
      {receiving && <ReceiveModal data={data} onClose={closeReceive} />}
      {emailing && (
        <EmailModal
          url={`/api/purchase-orders/${o.id}/email`}
          title={`${labels.email.send} ${poNumber(o.number)}`}
          to={data.vendorEmail ?? null}
          subject={labels.pay.poSubject(poNumber(o.number), workspace?.legalName || workspace?.name || '')}
          message={labels.pay.poMessage(o.vendorName)}
          note={labels.pay.poEmailNote}
          onClose={() => setEmailing(false)}
          onDone={refresh}
        />
      )}
      {confirmDialog}
    </>
  );
}

function ReceiveModal({ data, onClose }: { data: PoDetail; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [v, setV] = useState({ receivedOn: today(), challanNumber: '', vehicleNumber: '', ewayBillNumber: '', notes: '' });
  const [qty, setQty] = useState<Record<string, string>>({});
  const [rejected, setRejected] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);
  const open = data.items.filter((i) => Number(i.quantity) - Number(i.receivedQty) > 0);
  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await api<{ receipt: { id: string } }>(`/api/purchase-orders/${data.order.id}/receipts`, {
        method: 'POST',
        json: {
          ...v,
          challanNumber: v.challanNumber || null,
          vehicleNumber: v.vehicleNumber || null,
          ewayBillNumber: v.ewayBillNumber.replace(/\s/g, '') || null,
          notes: v.notes || null,
          lines: open.map((i) => ({ itemId: i.id, quantity: num(qty[i.id] ?? ''), rejected: num(rejected[i.id] ?? '') })),
        },
      });
      if (data.order.projectId) {
        for (const f of files) {
          await uploadPhoto(data.order.projectId, { receiptId: res.receipt.id, caption: v.challanNumber ? `${t.challan} ${v.challanNumber}` : t.challanPhoto }, f);
        }
      }
      await queryClient.invalidateQueries({ queryKey: ['purchase'] });
      await queryClient.invalidateQueries({ queryKey: ['projects'] });
      await queryClient.invalidateQueries({ queryKey: ['project'] });
      toast(labels.poView.deliverySaved);
      onClose();
    } catch (e) {
      setError(e as Error);
    } finally {
      setSaving(false);
    }
  };
  const pv = labels.poView;
  const yesterday = new Date(Date.parse(`${today()}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  const allDue = () => {
    setQty(Object.fromEntries(open.map((i) => [i.id, String(Number(i.quantity) - Number(i.receivedQty))])));
    setRejected({});
  };
  const anything = open.some((i) => num(qty[i.id] ?? '') > 0 || num(rejected[i.id] ?? '') > 0);
  return (
    <ModalDialog onClose={onClose} shouldCloseOnEscapePress={false} width="medium">
      <ModalHeader>
        <ModalTitle>{t.receiveTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <p className="t-detail">{[poNumber(data.order.number), data.order.vendorName].join(' · ')}</p>
          <ErrorNotice error={error} />
          <div className="receive-head">
            <span className="field-label">{t.receivedOn}</span>
            <span className="line-picks">
              <Picks label={t.receivedOn} value={v.receivedOn} onChange={(receivedOn) => setV({ ...v, receivedOn })} options={[{ key: today(), label: pv.today }, { key: yesterday, label: pv.yesterday }]} />
              <DayPick id="rc-date" label={t.receivedOn} empty={pv.pickDate} value={v.receivedOn === today() || v.receivedOn === yesterday ? '' : v.receivedOn} onChange={(receivedOn) => setV({ ...v, receivedOn })} />
            </span>
          </div>
          <table className="receive-table">
            <thead>
              <tr>
                <th scope="col">{pv.item}</th>
                <th scope="col">{pv.stillDueCol}</th>
                <th scope="col">{t.acceptedQty}</th>
                <th scope="col">{t.rejectedQty}</th>
              </tr>
            </thead>
            <tbody>
              {open.map((i) => {
                const due = Number(i.quantity) - Number(i.receivedQty);
                const unit = units.find((u) => u.key === i.unit)?.label ?? i.unit;
                return (
                  <tr key={i.id}>
                    <td className="receive-item">{i.description}</td>
                    <td className="receive-due" data-label={pv.stillDueCol}>{`${due} ${unit}`}</td>
                    <td className="receive-num" data-label={t.acceptedQty}><Textfield aria-label={`${t.acceptedQty}: ${i.description}`} inputMode="decimal" placeholder="0" value={qty[i.id] ?? ''} onChange={(e) => { const q = e.currentTarget.value; setQty((x) => ({ ...x, [i.id]: q })); }} /></td>
                    <td className="receive-num" data-label={t.rejectedQty}><Textfield aria-label={`${t.rejectedQty}: ${i.description}`} inputMode="decimal" placeholder="0" value={rejected[i.id] ?? ''} onChange={(e) => { const q = e.currentTarget.value; setRejected((x) => ({ ...x, [i.id]: q })); }} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div>
            <Button spacing="compact" onClick={allDue}>{pv.allArrived}</Button>
          </div>
          {data.order.projectId ? (
            <div className="field">
              <span className="field-label">{t.challanPhotos}</span>
              <FilePick id="rc-photos" accept="image/*" multiple hint={t.challanPhotosHint} files={files} onFiles={(f) => setFiles(f.slice(0, 6))} />
            </div>
          ) : (
            <p className="muted">{t.photosNeedProject}</p>
          )}
          <TextAreaField id="rc-notes" label={t.receiveNotes} value={v.notes} onChange={(notes) => setV({ ...v, notes })} rows={2} />
          <div className="form-grid">
            <TextField id="rc-challan" label={t.challan} value={v.challanNumber} onChange={(challanNumber) => setV({ ...v, challanNumber })} />
            <TextField id="rc-vehicle" label={labels.pay.vehicleNumber} value={v.vehicleNumber} onChange={(vehicleNumber) => setV({ ...v, vehicleNumber: vehicleNumber.toUpperCase() })} />
            <TextField id="rc-eway" label={labels.pay.ewayBill} inputMode="numeric" value={v.ewayBillNumber} onChange={(ewayBillNumber) => setV({ ...v, ewayBillNumber })} />
          </div>
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button appearance="primary" isLoading={saving} isDisabled={!anything} onClick={() => void save()}>{pv.saveDelivery}</Button>
      </ModalFooter>
    </ModalDialog>
  );
}

export function PurchasePrint() {
  const { id = '' } = useParams();
  const query = useQuery({ queryKey: ['purchase', 'detail', id], queryFn: () => api<PoDetail>(`/api/purchase-orders/${id}`) });
  if (query.isPending) return <Loading />;
  if (!query.data) return <ErrorNotice error={query.error} />;
  return (
    <div className="print-page">
      <div className="print-toolbar">
        <LinkButton href={`/app/purchase/${query.data.order.id}`}>{labels.common.back}</LinkButton>
        <Button appearance="primary" onClick={() => window.print()}>{t.print}</Button>
      </div>
      <PoSheet data={query.data} />
    </div>
  );
}

/** The printable purchase order; embedded on the order page once it has been sent (Zoho Books). */
/** The order as the person on site needs it: who is bringing what, where and when. No prices, nothing to type into. */
function SiteOrder({ data }: { data: PoDetail }) {
  const { order: o, items } = data;
  const day = o.vendorDeliveryDate ?? o.expectedDate;
  const facts: Array<[string, string | null | undefined]> = [
    [t.vendor, [o.vendorName, o.vendorPhone ? formatPhone(o.vendorPhone) : null].filter(Boolean).join(' · ')],
    [t.expectedDate, day ? formatDate(day) : null],
    [t.deliveryAddress, o.deliveryAddress],
    [t.notes, o.notes],
  ];
  return (
    <Panel>
      <dl className="details">
        {facts.filter(([, x]) => x).map(([k, x]) => (
          <Fragment key={k}>
            <dt>{k}</dt>
            <dd>{x}</dd>
          </Fragment>
        ))}
      </dl>
      {o.status === 'draft' && <PhoneRows rows={items.map((i) => ({ key: i.id, title: i.description, meta: [i.hsnSac], amount: `${Number(i.quantity).toLocaleString('en-IN')} ${units.find((u) => u.key === i.unit)?.label ?? i.unit}` }))} />}
    </Panel>
  );
}

function PoSheet({ data, embedded }: { data: PoDetail; embedded?: boolean }) {
  usePaperTheme();
  const states = useFirmTypes().data?.states ?? [];
  const { order: o, items, firm, project, interState } = data;
  const stateName = (key: string | null) => states.find((s) => s.key === key)?.label ?? key ?? '';
  const totals = quoteTotals(items.map((i) => ({ quantity: Number(i.quantity), rate: Number(i.rate ?? 0), discountPercent: 0, gstRate: Number(i.gstRate) })), firm.state, o.vendorState);
  // A column of nothing only squeezes the rest.
  const coded = items.some((x) => x.hsnSac);
  return (
      <article className={embedded ? 'print-sheet print-sheet-embedded' : 'print-sheet'} {...PAPER}>
        <header className="print-head">
          <div className="print-firm">
            {firm.hasLogo && <img className="print-logo" src={`${API_URL}/api/workspace/logo?ws=${activeWorkspace.get() ?? ''}`} alt="" />}
            <div>
              <h1 className="print-firm-name">{firm.legalName || firm.name}</h1>
              {firm.branchName && <p>{firm.branchName}</p>}
              <p>{[firm.addressLine, firm.city, stateName(firm.state), firm.pincode].filter(Boolean).join(', ')}</p>
              <p>{[firm.phone ? formatPhone(firm.phone) : null, firm.email].filter(Boolean).join(' · ')}</p>
              {firm.gstin && <p>{`GSTIN ${firm.gstin}`}</p>}
            </div>
          </div>
          <div className="print-meta">
            <h2>{t.printTitle}</h2>
            <p>{poNumber(o.number)}</p>
            <p>{`${t.orderDate}: ${formatFullDate(o.orderDate)}`}</p>
            {o.expectedDate && <p>{`${t.expectedDate}: ${formatFullDate(o.expectedDate)}`}</p>}
          </div>
        </header>
        <section className="print-to">
          <h3>{t.vendor}</h3>
          <p className="print-strong">{o.vendorName}</p>
          {o.vendorPhone && <p>{formatPhone(o.vendorPhone)}</p>}
          {o.vendorGstin && <p>{`GSTIN ${o.vendorGstin}`}</p>}
          {o.vendorState && <p>{stateName(o.vendorState)}</p>}
          {project && <p>{`${t.poFor}: ${project.name}`}</p>}
          {o.deliveryAddress && <p className="prewrap-inline">{`${t.deliveryAddress}: ${o.deliveryAddress}`}</p>}
        </section>
        <table className="print-table print-items">
          <thead>
            <tr>
              <th>{labels.quotes.sno}</th>
              <th>{labels.quotes.description}</th>
              {coded && <th>{labels.quotes.hsn}</th>}
              <th className="num">{labels.quotes.qty}</th>
              <th className="num">{labels.quotes.rate}</th>
              <th className="num">{labels.quotes.gst}</th>
              <th className="num">{labels.quotes.amount}</th>
            </tr>
          </thead>
          <tbody>
            {items.map((i, n) => (
              <tr key={i.id}>
                <td className="print-cell-sno">{n + 1}</td>
                <td className="prewrap-inline print-cell-desc">{i.description}</td>
                {coded && <td className="print-cell-meta" data-label={i.hsnSac ? labels.quotes.hsn : undefined}>{i.hsnSac ?? ''}</td>}
                <td className="num print-cell-meta">{`${Number(i.quantity).toLocaleString('en-IN')} ${units.find((u) => u.key === i.unit)?.label ?? i.unit}`}</td>
                <td className="num print-cell-meta" data-label="×">{inr2(Number(i.rate ?? 0))}</td>
                <td className="num" data-label="GST">{`${Number(i.gstRate)}%`}</td>
                <td className="num print-cell-amount">{inr2(Number(i.amount ?? 0))}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="print-bottom">
          <div className="print-words">
            <h3>{labels.quotes.amountWords}</h3>
            <p>{rupeesInWords(totals.total)}</p>
          </div>
          <table className="print-totals">
            <tbody>
              <tr>
                <td>{labels.quotes.taxable}</td>
                <td className="num">{inr2(totals.taxable)}</td>
              </tr>
              {interState ? (
                <tr>
                  <td>{labels.quotes.igst}</td>
                  <td className="num">{inr2(totals.igst)}</td>
                </tr>
              ) : (
                <>
                  <tr>
                    <td>{labels.quotes.cgst}</td>
                    <td className="num">{inr2(totals.cgst)}</td>
                  </tr>
                  <tr>
                    <td>{labels.quotes.sgst}</td>
                    <td className="num">{inr2(totals.sgst)}</td>
                  </tr>
                </>
              )}
              {totals.roundOff !== 0 && (
                <tr>
                  <td>{labels.quotes.roundOff}</td>
                  <td className="num">{inrSigned(totals.roundOff)}</td>
                </tr>
              )}
              <tr className="print-grand">
                <td>{labels.quotes.total}</td>
                <td className="num">{inr2(totals.total)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        {o.notes && (
          <section className="print-terms">
            <p className="prewrap-inline">{o.notes}</p>
          </section>
        )}
        {o.terms && (
          <section className="print-terms">
            <h3>{t.terms}</h3>
            <p className="prewrap-inline">{o.terms}</p>
          </section>
        )}
        <footer className="print-signs">
          <div className="print-sign" />
          <div className="print-sign">
            <p>{`For ${firm.legalName || firm.name}`}</p>
            <p className="print-sign-line">{t.signature}</p>
          </div>
        </footer>
      </article>
  );
}

const pt = labels.portal;
const vb = labels.vendorBills;

/** An order's status, with the vendor's no or how far along they say it is. */
function OrderStatus({ o }: { o: { status: string; declinedAt?: string | null; percent?: number | null } }) {
  if (o.status === 'sent' && o.declinedAt) return <Lozenge appearance="removed">{pt.declinedShort}</Lozenge>;
  return (
    <span className="title-with-tag">
      <Lozenge appearance={statusAppearance[o.status] ?? 'default'}>{t.status[o.status]}</Lozenge>
      {(o.status === 'sent' || o.status === 'partly_received') && o.percent != null && <span className="muted">{pt.orderDone(o.percent)}</span>}
    </span>
  );
}

/** The vendor's view of a purchase order, opened from WhatsApp: acknowledge with a delivery date, or print it. */
export function SharedPurchase() {
  const { token = '' } = useParams();
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [declining, setDeclining] = useState(false);
  const [updating, setUpdating] = useState(false);
  const query = useQuery({
    queryKey: ['shared-po', token],
    queryFn: async () => {
      const res = await fetch(`${API_URL}/api/public/purchase-orders/${encodeURIComponent(token)}`);
      if (!res.ok) throw new Error(res.status === 404 ? labels.quotes.linkNotFound : labels.common.errorGeneric);
      return (await res.json()) as Omit<PoDetail, 'receipts' | 'project' | 'seeCosts'> & { order: PoDetail['order'] & { acknowledgedAt: string | null; acknowledgedBy: string | null; vendorDeliveryDate: string | null }; hasProject: boolean; brand: { accent: string }; updates: VendorUpdate[] };
    },
    retry: false,
  });
  if (query.isPending) return <Loading />;
  if (!query.data) return <ErrorNotice error={query.error} />;
  const o = query.data.order;
  return (
    <div className="print-page">
      <div className="print-toolbar">
        {o.acknowledgedAt ? (
          <span className="print-decided">{t.acknowledgedOn(o.acknowledgedBy ?? '', o.vendorDeliveryDate ? formatDate(o.vendorDeliveryDate) : '')}</span>
        ) : (
          o.status !== 'cancelled' && <Button appearance="primary" onClick={() => setOpen(true)}>{o.declinedAt ? pt.acceptAfterAll : t.acknowledge}</Button>
        )}
        {o.status !== 'cancelled' && !o.declinedAt && <Button appearance={o.acknowledgedAt ? 'primary' : 'default'} onClick={() => setUpdating(true)}>{pt.update}</Button>}
        {o.status !== 'cancelled' && <Button onClick={() => setSending(true)}>{labels.vendorBills.send}</Button>}
        {o.status === 'sent' && !o.declinedAt && <Button onClick={() => setDeclining(true)}>{pt.decline}</Button>}
        <Button onClick={() => window.print()}>{t.print}</Button>
      </div>
      {o.declinedAt && (
        <div className="po-progress">
          <SectionMessage appearance="warning" title={pt.declined}>
            <p>{o.declineReason}</p>
          </SectionMessage>
        </div>
      )}
      {sent && (
        <div className="po-progress">
          <SectionMessage appearance="success">
            <p>{sent}</p>
          </SectionMessage>
        </div>
      )}
      {query.data.updates.length > 0 && (
        <div className="po-progress">
          <VendorUpdates title={pt.updates} updates={query.data.updates} src={(id) => `${API_URL}/api/public/purchase-orders/${encodeURIComponent(token)}/photos/${id}`} />
        </div>
      )}
      <PoSheet data={{ ...query.data, receipts: [], project: null, seeCosts: true }} />
      {open && <AckModal token={token} onClose={() => setOpen(false)} onDone={() => void query.refetch()} />}
      {sending && <SendBillModal token={token} onClose={() => setSending(false)} onDone={() => setSent(labels.vendorBills.sent)} />}
      {declining && <DeclineModal token={token} onClose={() => setDeclining(false)} onDone={() => void query.refetch()} />}
      {updating && (
        <UpdateModal
          token={token}
          percent={query.data.updates[0]?.percent ?? null}
          photos={query.data.hasProject}
          onClose={() => setUpdating(false)}
          onDone={(failed) => {
            setSent(failed ? pt.photosFailed(failed) : pt.updateSent);
            void query.refetch();
          }}
        />
      )}
    </div>
  );
}

function AckModal({ token, onClose, onDone }: { token: string; onClose: () => void; onDone: () => void }) {
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{t.acknowledge}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <p>{t.acknowledgeBody}</p>
          <ErrorNotice error={error} />
          <TextField id="ack-name" label={labels.quotes.clientName} required value={name} onChange={setName} autoComplete="name" />
          <TextField id="ack-date" label={t.deliveryDate} type="date" required value={date} onChange={setDate} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="primary"
          isLoading={busy}
          isDisabled={!name.trim() || !date}
          onClick={async () => {
            setBusy(true);
            try {
              const res = await fetch(`${API_URL}/api/public/purchase-orders/${encodeURIComponent(token)}/acknowledge`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, deliveryDate: date }) });
              if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { message?: string }).message ?? labels.common.errorGeneric);
              onClose();
              onDone();
            } catch (e) {
              setError(e as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          {t.acknowledge}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

/** A short reason (sending an order back from approval). */
function DateNoteReason({ title, label, onClose, onSave }: { title: string; label: string; onClose: () => void; onSave: (reason: string) => Promise<unknown> }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{title}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <TextAreaField id="reason" label={label} required value={reason} onChange={setReason} />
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
              await onSave(reason);
              onClose();
            } catch (e) {
              setError(e as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          {title}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

/** Cancel part of what is still due on each line (Zoho's Cancel Items). */
function CancelItemsModal({ data, onClose, onDone }: { data: PoDetail; onClose: () => void; onDone: () => Promise<unknown> }) {
  const [qty, setQty] = useState<Record<string, string>>({});
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const due = (i: PoDetail['items'][number]) => Math.max(0, Number(i.quantity) - Number(i.cancelledQty ?? 0) - Math.max(Number(i.receivedQty), Number(i.billedQty ?? 0)));
  return (
    <ModalDialog onClose={onClose} width="medium">
      <ModalHeader>
        <ModalTitle>{labels.pay.cancelItemsTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          {data.items
            .filter((i) => due(i) > 0)
            .map((i) => (
              <TextField key={i.id} id={`ci-${i.id}`} label={`${i.description}: ${labels.pay.cancelQty}`} inputMode="decimal" value={qty[i.id] ?? ''} onChange={(x) => setQty({ ...qty, [i.id]: x })} hint={labels.pay.cancelable(due(i), units.find((u) => u.key === i.unit)?.label ?? i.unit)} />
            ))}
          <TextAreaField id="ci-reason" label={labels.pay.cancelReason} value={reason} onChange={setReason} rows={2} />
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
              const lines = Object.entries(qty).map(([itemId, x]) => ({ itemId, quantity: num(x) })).filter((l) => l.quantity > 0);
              await api(`/api/purchase-orders/${data.order.id}/cancel-items`, { method: 'POST', json: { lines, reason: reason || null } });
              await onDone();
              onClose();
            } catch (e) {
              setError(e as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          {labels.pay.cancelItems}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}


/** The vendor sends their bill from the order link (vendor portal): the file with its number, date and amount. */
function SendBillModal({ token, onClose, onDone }: { token: string; onClose: () => void; onDone: () => void }) {
  const [v, setV] = useState({ name: '', billNumber: '', billDate: '', amount: '' });
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{vb.sendTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <p>{vb.sendBody}</p>
          <ErrorNotice error={error} />
          <FilePick id="vb-file" files={file ? [file] : []} accept="application/pdf,image/*" hint={vb.file} onFiles={(list) => setFile(list[0] ?? null)} />
          <TextField id="vb-name" label={vb.name} required value={v.name} onChange={(name) => setV({ ...v, name })} autoComplete="name" />
          <TextField id="vb-number" label={vb.number} required value={v.billNumber} onChange={(billNumber) => setV({ ...v, billNumber })} />
          <TextField id="vb-date" label={vb.date} type="date" required value={v.billDate} onChange={(billDate) => setV({ ...v, billDate })} />
          <MoneyField id="vb-amount" label={vb.amount} required value={v.amount} onChange={(amount) => setV({ ...v, amount })} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="primary"
          isLoading={busy}
          isDisabled={!v.name.trim() || !v.billNumber.trim() || !v.billDate || !v.amount.trim() || !file}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              const body = new FormData();
              body.set('name', v.name.trim());
              body.set('billNumber', v.billNumber.trim());
              body.set('billDate', v.billDate);
              body.set('amount', v.amount.replace(/[^0-9.]/g, ''));
              body.set('file', file!);
              const res = await fetch(`${API_URL}/api/public/purchase-orders/${encodeURIComponent(token)}/bills`, { method: 'POST', body });
              if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { message?: string }).message ?? labels.common.errorGeneric);
              onDone();
              onClose();
            } catch (e) {
              setError(e as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          {vb.send}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

interface VendorBill {
  id: string;
  billNumber: string;
  billDate: string;
  amount: number;
  fileName: string;
  submittedBy: string;
  status: 'new' | 'recorded' | 'rejected';
  rejectReason: string | null;
  billId: string | null;
  createdAt: string;
}

/** On the order: bills the vendor sent from their link, to record as a bill or send back. */
function VendorBillsPanel({ orderId, onChange }: { orderId: string; onChange: () => unknown }) {
  const navigate = useNavigate();
  const q = useQuery({ queryKey: ['vendor-bills', orderId], queryFn: () => api<{ bills: VendorBill[] }>(`/api/purchase-orders/${orderId}/vendor-bills`) });
  const [rejecting, setRejecting] = useState<VendorBill | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const bills = q.data?.bills ?? [];
  if (!bills.length) return null;
  return (
    <Panel title={vb.panel}>
      <ErrorNotice error={error ?? q.error} />
      <ul className="site-list">
        {bills.map((x) => (
          <li key={x.id} className="site-list-item">
            <span className="site-list-head">
              <strong>{`${x.billNumber} · ${inr2(x.amount)}`}</strong>
              <Lozenge appearance={x.status === 'recorded' ? 'success' : x.status === 'rejected' ? 'removed' : 'inprogress'}>{vb.status[x.status]}</Lozenge>
            </span>
            <span className="muted">{[formatDate(x.billDate), x.submittedBy, x.rejectReason].filter(Boolean).join(' · ')}</span>
            <span className="quick-actions">
              <a className="btn-link" href={mediaSrc(`/api/purchase-orders/${orderId}/vendor-bills/${x.id}/file`)} target="_blank" rel="noopener noreferrer">
                {vb.view}
              </a>
              {x.status === 'new' && (
                <>
                  <Button
                    spacing="compact"
                    appearance="primary"
                    onClick={async () => {
                      setError(null);
                      try {
                        const r = await api<{ bill: { id: string }; difference: number }>(`/api/purchase-orders/${orderId}/vendor-bills/${x.id}/record`, { method: 'POST', json: {} });
                        toast(vb.recorded(Math.abs(r.difference) >= 1 ? inr2(Math.abs(r.difference)) : null), { kind: Math.abs(r.difference) >= 1 ? 'warning' : 'success' });
                        await onChange();
                        navigate(`/app/purchase/bills/${r.bill.id}`);
                      } catch (e) {
                        setError(e as Error);
                      }
                    }}
                  >
                    {vb.record}
                  </Button>
                  <Button spacing="compact" appearance="subtle" onClick={() => setRejecting(x)}>
                    {vb.sendBack}
                  </Button>
                </>
              )}
              {x.billId && (
                <Button spacing="compact" onClick={() => navigate(`/app/purchase/bills/${x.billId}`)}>
                  {vb.openBill}
                </Button>
              )}
            </span>
          </li>
        ))}
      </ul>
      {rejecting && (
        <DateNoteReason
          title={`${vb.sendBack}: ${rejecting.billNumber}`}
          label={vb.sendBackReason}
          onClose={() => setRejecting(null)}
          onSave={async (reason) => {
            await api(`/api/purchase-orders/${orderId}/vendor-bills/${rejecting.id}/reject`, { method: 'POST', json: { reason } });
            await q.refetch();
          }}
        />
      )}
    </Panel>
  );
}
