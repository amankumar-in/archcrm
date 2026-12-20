import type { ReactNode } from 'react';
import Button, { LinkButton } from '@atlaskit/button/new';
import EmptyState from '@atlaskit/empty-state';
import Lozenge from '../../components/Lozenge';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import SectionMessage from '@atlaskit/section-message';
import { AsyncSelect } from '@atlaskit/select';
import Textfield from '@atlaskit/textfield';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader, Panel, useConfirm } from '../../components/common';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { API_URL } from '../../config';
import { activeWorkspace, api, ApiError } from '../../lib/api';
import { formatDate, formatFullDate, formatPhone } from '../../lib/leads';
import { lineAmount, quoteTotals, units } from '../../lib/quote-math';
import { inr2, inrSigned } from '../../lib/quotations';
import { poNumber, statusAppearance, type PoDetail, type PoRow } from '../../lib/purchase';
import { photoUrl, uploadPhoto } from '../../lib/projects';
import { labels } from '../../labels';
import { toast } from '../../components/Toast';
import { BoqOrderDialog } from './BoqOrderDialog';
import { PurchaseTabs } from './BillPages';
import { LinkedTo, linkedName } from '../../components/LinkedTo';
import { PAPER, usePaperTheme } from '../../components/paper';
import { MoreActions, RecordLayout } from '../../components/Record';
import { DataTable } from '../../components/DataTable';
import { useIsMobile } from '../../shell/use-is-mobile';
import { useSession } from '../../session/SessionProvider';
import { useFirmTypes } from '../auth/fields';
import { rupeesInWords } from '../quotations/QuotationPrint';

const t = labels.purchase;
const unitOptions = units.map((u) => ({ key: u.key, label: u.label }));
const today = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

export function PurchaseList() {
  const [params, setParams] = useSearchParams();
  const { can } = useSession();
  const navigate = useNavigate();
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [error, setError] = useState<Error | null>(null);
  const status = params.get('status') ?? 'open';
  const query = useQuery({
    queryKey: ['purchase', status, params.get('q') ?? ''],
    queryFn: () => api<{ orders: PoRow[]; committed: number | null }>(`/api/purchase-orders?status=${status === 'all' ? '' : status}&q=${encodeURIComponent(params.get('q') ?? '')}`),
    placeholderData: keepPreviousData,
  });
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };
  const create = async () => {
    try {
      const res = await api<{ order: { id: string } }>('/api/purchase-orders', { method: 'POST', json: {} });
      navigate(`/app/purchase/${res.order.id}`);
    } catch (e) {
      setError(e as Error);
    }
  };
  const orders = query.data?.orders ?? [];
  const isMobile = useIsMobile();
  const tabs = [
    { key: 'open', label: t.open },
    { key: 'received', label: t.status.received },
    { key: 'all', label: t.all },
  ];
  const seg = (
    <div className="seg" role="group">
      {tabs.map((tab) => (
        <button key={tab.key} type="button" aria-pressed={status === tab.key} className={status === tab.key ? 'is-on' : undefined} onClick={() => set('status', tab.key === 'open' ? '' : tab.key)}>
          {tab.label}
        </button>
      ))}
    </div>
  );
  const searchBox = (
    <div className="toolbar-search">
      <Textfield aria-label={t.search} placeholder={t.search} value={search} onChange={(e) => setSearch(e.currentTarget.value)} onBlur={() => set('q', search.trim())} onKeyDown={(e) => e.key === 'Enter' && set('q', search.trim())} isCompact />
    </div>
  );
  const empty = <EmptyState header={t.empty} description={can('costs.view') ? t.emptyBody : t.emptyBodyNoProject} />;
  return (
    <>
      <PageHeader crumbs={[{ label: labels.sections.money }]} title={t.title} actions={can('purchase.create') && can('costs.view') && <Button appearance="primary" onClick={() => void create()}>{t.add}</Button>} />
      <PurchaseTabs active="orders" />
      <div className="list-panel">
        <ErrorNotice error={error ?? query.error} />
        {query.isPending && !query.data ? (
          <Loading />
        ) : isMobile ? (
          <>
            <form className="toolbar" role="search" onSubmit={(e) => { e.preventDefault(); set('q', search.trim()); }}>
              {seg}
              {searchBox}
            </form>
            {orders.length === 0 ? empty : <OrderList orders={orders} />}
          </>
        ) : (
          <OrderTable orders={orders} empty={empty} toolbar={<>{seg}{searchBox}</>} />
        )}
      </div>
    </>
  );
}

function OrderTable({ orders, empty, toolbar }: { orders: PoRow[]; empty: ReactNode; toolbar: ReactNode }) {
  const statuses = Object.values(t.status).map((v) => ({ value: v, label: v }));
  return (
    <DataTable
      id="purchase"
      noun={t.count}
      rows={orders}
      rowKey={(o) => o.id}
      rowHref={(o) => `/app/purchase/${o.id}`}
      exportName="purchase-orders"
      empty={empty}
      toolbar={toolbar}
      columns={[
        { key: 'date', label: t.colDate, value: (o) => o.orderDate, filter: 'date', render: (o) => formatDate(o.orderDate) },
        { key: 'number', label: t.colNumber, fixed: true, value: (o) => poNumber(o.number), render: (o) => <Link to={`/app/purchase/${o.id}`} onClick={(e) => e.stopPropagation()}>{poNumber(o.number)}</Link> },
        { key: 'vendor', label: t.colVendor, value: (o) => o.vendorName, render: (o) => <span className="strong">{o.vendorName}</span> },
        { key: 'project', label: labels.linked.col, value: (o) => linkedName(o), filter: [...new Set(orders.map((o) => o.projectName).filter((n): n is string => Boolean(n)))].map((n) => ({ value: n, label: n })), render: (o) => <LinkedTo record={o} /> },
        { key: 'expected', label: t.expectedDate, value: (o) => o.expectedDate, filter: 'date', render: (o) => (o.expectedDate ? formatDate(o.expectedDate) : '—') },
        { key: 'status', label: labels.leads.status, value: (o) => t.status[o.status] ?? o.status, filter: statuses, render: (o) => <Lozenge appearance={statusAppearance[o.status] ?? 'default'}>{t.status[o.status]}</Lozenge> },
        { key: 'amount', label: t.colAmount, align: 'end', value: (o) => o.total, filter: 'number', render: (o) => (o.total !== null ? inr2(o.total) : '—') },
      ]}
      rowActions={(o) => <LinkButton spacing="compact" appearance="subtle" href={`/app/purchase/${o.id}/print`}>{t.print}</LinkButton>}
    />
  );
}

function OrderList({ orders }: { orders: PoRow[] }) {
  return (
    <ul className="doc-list">
      {orders.map((o) => (
        <li key={o.id}>
          <Link to={`/app/purchase/${o.id}`} className="doc-row">
            <span className="doc-main">
              <span className="doc-title">{`${poNumber(o.number)} · ${o.vendorName}`}</span>
              <span className="doc-meta">{[o.projectName, formatDate(o.orderDate), o.expectedDate ? `${t.expectedDate}: ${formatDate(o.expectedDate)}` : null, o.total !== null ? inr2(o.total) : null].filter(Boolean).join(' · ')}</span>
            </span>
            <Lozenge appearance={statusAppearance[o.status] ?? 'default'}>{t.status[o.status]}</Lozenge>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Purchase orders panel on a project page, with the total ordered so far (for roles that see costs). */
export function ProjectPurchase({ projectId }: { projectId: string }) {
  const { can } = useSession();
  const navigate = useNavigate();
  const [error, setError] = useState<Error | null>(null);
  const [boq, setBoq] = useState(false);
  const query = useQuery({ queryKey: ['purchase', 'project', projectId], queryFn: () => api<{ orders: PoRow[]; committed: number | null }>(`/api/purchase-orders?projectId=${projectId}`) });
  const orders = query.data?.orders ?? [];
  return (
    <div className="stack-sm">
      <ErrorNotice error={error} />
      {query.data?.committed ? <p className="muted">{t.committed(inr2(query.data.committed))}</p> : null}
      {orders.length ? <OrderList orders={orders} /> : <p className="muted">{t.emptyBody}</p>}
      {can('purchase.create') && can('costs.view') && (
        <div className="quick-actions">
          <Button
            onClick={async () => {
              try {
                const res = await api<{ order: { id: string } }>('/api/purchase-orders', { method: 'POST', json: { projectId } });
                navigate(`/app/purchase/${res.order.id}`);
              } catch (e) {
                setError(e as Error);
              }
            }}
          >
            {t.add}
          </Button>
          <Button appearance="primary" onClick={() => setBoq(true)}>{t.fromBoq}</Button>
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
}
let seq = 0;
const num = (s: string) => Number(s.replace(/,/g, '')) || 0;

export function PurchaseDetail() {
  const { id = '' } = useParams();
  const query = useQuery({ queryKey: ['purchase', 'detail', id], queryFn: () => api<PoDetail>(`/api/purchase-orders/${id}`) });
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
  const editable = o.status === 'draft' && can('purchase.edit') && data.seeCosts;
  const gstOptions = (data.firm.gstRates ?? [0, 5, 18, 40]).map((g) => ({ key: String(g), label: `${g}%` }));
  const [h, setH] = useState({
    projectId: o.projectId,
    projectLabel: data.project?.name ?? '',
    vendorId: o.vendorId,
    vendorLabel: o.vendorName,
    vendorName: o.vendorName,
    vendorGstin: o.vendorGstin ?? '',
    vendorPhone: o.vendorPhone ?? '',
    vendorState: o.vendorState ?? '',
    orderDate: o.orderDate,
    expectedDate: o.expectedDate ?? '',
    deliveryAddress: o.deliveryAddress ?? '',
    notes: o.notes ?? '',
    terms: o.terms ?? '',
  });
  const [rows, setRows] = useState<Row[]>(() =>
    data.items.map((i) => ({ key: `p${++seq}`, id: i.id, description: i.description, hsnSac: i.hsnSac ?? '', unit: i.unit, quantity: String(Number(i.quantity)), rate: i.rate === null ? '' : String(i.rate), gstRate: String(Number(i.gstRate)), receivedQty: Number(i.receivedQty) })),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState<'sent' | 'cancelled' | null>(null);
  const [receiving, setReceiving] = useState(false);
  const items = rows.map((r) => ({ quantity: num(r.quantity), rate: num(r.rate), discountPercent: 0, gstRate: num(r.gstRate) }));
  const totals = quoteTotals(items, data.firm.state, h.vendorState || null);
  const setRow = (key: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['purchase'] });
  };
  const save = async () => {
    setSaving(true);
    setErrors({});
    setError(null);
    try {
      await api(`/api/purchase-orders/${o.id}`, {
        method: 'PUT',
        json: {
          projectId: h.projectId,
          vendorId: h.vendorId,
          vendorName: h.vendorName,
          vendorGstin: h.vendorGstin || null,
          vendorPhone: h.vendorPhone || null,
          vendorState: h.vendorState || null,
          orderDate: h.orderDate,
          expectedDate: h.expectedDate || null,
          deliveryAddress: h.deliveryAddress || null,
          notes: h.notes || null,
          terms: h.terms || null,
          items: rows
            .filter((r) => r.description.trim() || r.quantity || r.rate)
            .map((r) => ({ description: r.description, hsnSac: r.hsnSac || null, unit: r.unit, quantity: num(r.quantity), rate: num(r.rate), discountPercent: 0, gstRate: num(r.gstRate) })),
        },
      });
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
  const shareVendor = async (how: 'whatsapp' | 'copy') => {
    if (o.status === 'draft' && !(await askConfirm({ title: t.shareSendTitle, body: t.shareSendBody, action: how === 'whatsapp' ? t.shareVendor : t.copyLink }))) return;
    const win = how === 'whatsapp' ? window.open('', '_blank') : null;
    try {
      if (editable && !(await save())) {
        win?.close();
        return;
      }
      const res = await api<{ token: string; phone: string | null }>(`/api/purchase-orders/${o.id}/share`, { method: 'POST' });
      const url = `${window.location.origin}/po/${res.token}`;
      if (how === 'whatsapp') {
        const text = t.vendorLinkText(workspace?.legalName || workspace?.name || '', poNumber(o.number), url);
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
  const convertToBill = async () => {
    try {
      const res = await api<{ bill: { id: string } }>(`/api/purchase-orders/${o.id}/bill`, { method: 'POST' });
      navigate(`/app/purchase/bills/${res.bill.id}`);
    } catch (e) {
      setError(e as Error);
    }
  };

  return (
    <>
      <PageHeader
        crumbs={[{ label: labels.sections.money }, { label: t.title, to: '/app/purchase' }, ...(data.project ? [{ label: data.project.name, to: `/app/projects/${data.project.id}` }] : [])]}
        title={
          <span className="title-with-tag">
            {`${poNumber(o.number)} · ${h.vendorName || t.title}`}
            <Lozenge appearance={statusAppearance[o.status] ?? 'default'}>{t.status[o.status]}</Lozenge>
          </span>
        }
        description={[data.project?.name, formatDate(o.orderDate), data.seeCosts ? inr2(editable ? totals.total : (o.total ?? 0)) : null, o.acknowledgedAt ? t.acknowledgedOn(o.acknowledgedBy ?? '', o.vendorDeliveryDate ? formatDate(o.vendorDeliveryDate) : '') : null].filter(Boolean).join(' · ')}
        actions={
          <span className="quick-actions">
            {data.seeCosts && <LinkButton href={`/app/purchase/${o.id}/print`}>{t.print}</LinkButton>}
            {data.seeCosts && o.status !== 'cancelled' && can('purchase.edit') && (
              <>
                <Button onClick={() => void shareVendor('whatsapp')}>{t.shareVendor}</Button>
                <Button appearance="subtle" onClick={() => void shareVendor('copy')}>{t.copyLink}</Button>
              </>
            )}
            {data.seeCosts && (o.status === 'sent' || o.status === 'partly_received' || o.status === 'received') && can('purchase.create') && <Button onClick={() => void convertToBill()}>{t.convertToBill}</Button>}
            {editable && <Button appearance="primary" onClick={() => setConfirm('sent')}>{t.send}</Button>}
            {(o.status === 'sent' || o.status === 'partly_received') && can('purchase.edit') && <Button appearance="primary" onClick={() => setReceiving(true)}>{t.receive}</Button>}
            <MoreActions label={labels.invoices.more} items={[(o.status === 'sent' || o.status === 'partly_received') && can('purchase.edit') && data.seeCosts && { label: t.cancel, onClick: () => setConfirm('cancelled') }]} />
          </span>
        }
      />
      {!data.seeCosts && (
        <SectionMessage appearance="information">
          <p>{t.noRates}</p>
        </SectionMessage>
      )}
      <ErrorNotice error={error} />
      {editable || !data.seeCosts ? (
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
                <Panel>
                  <div className="form-grid">
                    <div className="field">
                      <label htmlFor="po-vendor" className="field-legend">{t.vendorPick}</label>
                      <AsyncSelect
                        inputId="po-vendor"
                        cacheOptions
                        defaultOptions
                        isClearable
                        isDisabled={!editable}
                        loadOptions={async (q: string) => {
                          const res = await api<{ contacts: Array<{ id: string; name: string; company: string | null; phone: string | null; gstin: string | null; state: string | null }> }>(
                            `/api/contacts?pageSize=20&type=vendor&q=${encodeURIComponent(q)}`,
                          );
                          return res.contacts.map((c) => ({ value: c.id, label: c.company ? `${c.company} (${c.name})` : c.name, c }));
                        }}
                        value={(h.vendorId ? { value: h.vendorId, label: h.vendorLabel } : null) as never}
                        onChange={(opt) => {
                          const sel = opt as { value: string; label: string; c: { name: string; company: string | null; phone: string | null; gstin: string | null; state: string | null } } | null;
                          if (!sel) return setH({ ...h, vendorId: null });
                          setH({ ...h, vendorId: sel.value, vendorLabel: sel.label, vendorName: sel.c.company ?? sel.c.name, vendorPhone: sel.c.phone ?? '', vendorGstin: sel.c.gstin ?? '', vendorState: sel.c.state ?? h.vendorState });
                        }}
                        menuPosition="fixed"
                        menuPortalTarget={document.body}
                        classNamePrefix="modal-select"
                      />
                      <span className="muted">{t.vendorPickHint}</span>
                    </div>
                    <div className="field">
                      <label htmlFor="po-project" className="field-legend">{t.project}</label>
                      <AsyncSelect
                        inputId="po-project"
                        cacheOptions
                        defaultOptions
                        isClearable
                        isDisabled={!editable}
                        placeholder={t.projectPick}
                        loadOptions={async (q: string) => {
                          const res = await api<{ projects: Array<{ id: string; name: string; clientName: string; number: number; siteAddress: string | null }> }>(`/api/projects?q=${encodeURIComponent(q)}`);
                          return res.projects.map((x) => ({ value: x.id, label: `${x.name} · ${x.clientName}`, address: x.siteAddress }));
                        }}
                        value={(h.projectId ? { value: h.projectId, label: h.projectLabel } : null) as never}
                        onChange={(opt) => {
                          const sel = opt as { value: string; label: string; address: string | null } | null;
                          setH({ ...h, projectId: sel?.value ?? null, projectLabel: sel?.label ?? '', deliveryAddress: h.deliveryAddress || sel?.address || '' });
                        }}
                        menuPosition="fixed"
                        menuPortalTarget={document.body}
                        classNamePrefix="modal-select"
                      />
                    </div>
                    <TextField id="po-vname" label={t.vendorName} required value={h.vendorName} onChange={(vendorName) => setH({ ...h, vendorName })} error={errors.vendorName} />
                    <TextField id="po-vphone" label={t.vendorPhone} type="tel" value={h.vendorPhone} onChange={(vendorPhone) => setH({ ...h, vendorPhone })} error={errors.vendorPhone} />
                    <TextField id="po-vgstin" label={t.vendorGstin} value={h.vendorGstin} onChange={(vendorGstin) => setH({ ...h, vendorGstin })} error={errors.vendorGstin} />
                    <SelectField id="po-vstate" label={t.vendorState} options={states} value={h.vendorState || null} onChange={(v) => setH({ ...h, vendorState: v ?? '' })} hint={t.vendorStateHint} />
                    <TextField id="po-date" label={t.orderDate} type="date" value={h.orderDate} onChange={(orderDate) => setH({ ...h, orderDate })} />
                    <TextField id="po-exp" label={t.expectedDate} type="date" value={h.expectedDate} onChange={(expectedDate) => setH({ ...h, expectedDate })} />
                  </div>
                  <TextAreaField id="po-deliver" label={t.deliveryAddress} value={h.deliveryAddress} onChange={(deliveryAddress) => setH({ ...h, deliveryAddress })} rows={2} />
                </Panel>
                <Panel title={t.items}>
                  <div className="stack">
                    <div className={data.seeCosts ? 'quote-table quote-table-po' : 'quote-table quote-table-po-site'} role="table" aria-label={t.items}>
                    <div className="quote-table-head" role="row" aria-hidden="true">
                      <span>{labels.quotes.description}</span>
                      <span>{labels.quotes.qty}</span>
                      <span>{labels.quotes.unit}</span>
                      {data.seeCosts && <span>{labels.quotes.rate}</span>}
                      {data.seeCosts && <span>{labels.quotes.gst}</span>}
                      <span>{labels.quotes.hsn}</span>
                      <span className="num">{data.seeCosts ? labels.quotes.amount : t.received}</span>
                      <span />
                    </div>
                    <ul className="quote-items">
                      {rows.map((r) => (
                        <li key={r.key} className="quote-item">
                          <TextAreaField id={`pd-${r.key}`} label={labels.quotes.description} required value={r.description} onChange={(description) => setRow(r.key, { description })} rows={2} />
                          <div className="quote-item-grid">
                            <TextField id={`pq-${r.key}`} label={labels.quotes.qty} inputMode="decimal" value={r.quantity} onChange={(quantity) => setRow(r.key, { quantity })} />
                            <SelectField id={`pu-${r.key}`} label={labels.quotes.unit} options={unitOptions} value={r.unit} onChange={(unit) => setRow(r.key, { unit: unit ?? 'nos' })} />
                            {data.seeCosts && <TextField id={`pr-${r.key}`} label={labels.quotes.rate} inputMode="decimal" value={r.rate} onChange={(rate) => setRow(r.key, { rate })} />}
                            {data.seeCosts && <SelectField id={`pg-${r.key}`} label={labels.quotes.gst} options={gstOptions} value={r.gstRate} onChange={(gstRate) => setRow(r.key, { gstRate: gstRate ?? '18' })} />}
                            <TextField id={`ph-${r.key}`} label={labels.quotes.hsn} value={r.hsnSac} onChange={(hsnSac) => setRow(r.key, { hsnSac })} />
                          </div>
                          <div className="quote-item-foot">
                            <span className="quote-item-amount">
                              {data.seeCosts && inr2(lineAmount({ quantity: num(r.quantity), rate: num(r.rate), discountPercent: 0, gstRate: 0 }))}
                              {o.status !== 'draft' && <span className="cell-sub">{`${t.received} ${r.receivedQty} / ${num(r.quantity)} ${units.find((u) => u.key === r.unit)?.label ?? r.unit}`}</span>}
                            </span>
                            <span className="quote-item-actions">
                              {editable && (
                                <Button appearance="subtle" spacing="compact" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}>
                                  {labels.quotes.removeItem}
                                </Button>
                              )}
                            </span>
                          </div>
                        </li>
                      ))}
                    </ul>
                    </div>
                    {editable && (
                      <div>
                        <Button onClick={() => setRows((rs) => [...rs, { key: `p${++seq}`, description: '', hsnSac: '', unit: 'nos', quantity: '', rate: '', gstRate: '18', receivedQty: 0 }])}>{t.addItem}</Button>
                      </div>
                    )}
                  </div>
                </Panel>
                {data.seeCosts && (
                  <Panel title={labels.quotes.total}>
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
                  </Panel>
                )}
                <Panel>
                  <TextAreaField id="po-notes" label={t.notes} value={h.notes} onChange={(notes) => setH({ ...h, notes })} rows={2} />
                  <TextAreaField id="po-terms" label={t.terms} value={h.terms} onChange={(terms) => setH({ ...h, terms })} />
                </Panel>
              </div>
            </fieldset>
            {editable && (
              <div className="form-actions form-actions-sticky">
                <Button type="submit" appearance="primary" isLoading={saving}>{t.saveDraft}</Button>
                {can('purchase.delete') && (
                  <Button
                    appearance="subtle"
                    onClick={async () => {
                      if (!(await askConfirm({ title: `${t.deleteDraft}?`, body: labels.common.cannotUndo, action: t.deleteDraft }))) return;
                      await api(`/api/purchase-orders/${o.id}`, { method: 'DELETE' });
                      await refresh();
                      navigate(data.project ? `/app/projects/${data.project.id}` : '/app/purchase', { replace: true });
                    }}
                  >
                    {t.deleteDraft}
                  </Button>
                )}
              </div>
            )}
          </form>
          {data.receipts.length > 0 && (
            <Panel title={t.receipts}>
              <ul className="followups">
                {data.receipts.map((r) => (
                  <li key={r.id} className="followup">
                    <div className="followup-main">
                      <span className="followup-name">{[formatFullDate(r.receivedOn), r.challanNumber ? `${t.challan}: ${r.challanNumber}` : null].filter(Boolean).join(' · ')}</span>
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
          )}
        </>
      ) : (
        <RecordLayout
          main={<PoSheet data={data} embedded />}
          side={
            <>
              <Panel title={t.received}>
                <ul className="followups">
                  {data.items.map((i) => (
                    <li key={i.id} className="followup">
                      <div className="followup-main">
                        <span className="followup-name">{i.description}</span>
                        <meter className="bar-meter" min={0} max={Number(i.quantity) || 1} value={Number(i.receivedQty)} aria-label={`${i.description} ${t.received}`} />
                        <span className="followup-when">{`${t.received} ${num(String(i.receivedQty))} / ${num(String(i.quantity))} ${units.find((u) => u.key === i.unit)?.label ?? i.unit}`}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              </Panel>
              {data.receipts.length > 0 && (
                <Panel title={t.receipts}>
                  <ul className="followups">
                    {data.receipts.map((r) => (
                      <li key={r.id} className="followup">
                        <div className="followup-main">
                          <span className="followup-name">{[formatFullDate(r.receivedOn), r.challanNumber ? `${t.challan}: ${r.challanNumber}` : null].filter(Boolean).join(' · ')}</span>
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
              )}
            </>
          }
        />
      )}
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
      {receiving && <ReceiveModal data={data} onClose={() => setReceiving(false)} />}
      {confirmDialog}
    </>
  );
}

function ReceiveModal({ data, onClose }: { data: PoDetail; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [v, setV] = useState({ receivedOn: today(), challanNumber: '', notes: '' });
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
      onClose();
    } catch (e) {
      setError(e as Error);
    } finally {
      setSaving(false);
    }
  };
  return (
    <ModalDialog onClose={onClose} shouldCloseOnEscapePress={false} width="medium">
      <ModalHeader>
        <ModalTitle>{t.receiveTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <div className="form-grid">
            <TextField id="rc-date" label={t.receivedOn} type="date" required value={v.receivedOn} onChange={(receivedOn) => setV({ ...v, receivedOn })} />
            <TextField id="rc-challan" label={t.challan} value={v.challanNumber} onChange={(challanNumber) => setV({ ...v, challanNumber })} />
          </div>
          <div>
            <Button
              spacing="compact"
              onClick={() => {
                setQty(Object.fromEntries(open.map((i) => [i.id, String(Number(i.quantity) - Number(i.receivedQty))])));
                setRejected({});
              }}
            >
              {t.receiveAll}
            </Button>
          </div>
          <ul className="receive-lines">
            {open.map((i) => {
              const due = Number(i.quantity) - Number(i.receivedQty);
              const unit = units.find((u) => u.key === i.unit)?.label ?? i.unit;
              return (
                <li key={i.id} className="receive-line">
                  <span className="receive-desc">
                    <span>{i.description}</span>
                    <span className="muted">{t.stillDue(due, unit)}</span>
                  </span>
                  <div className="receive-qty">
                    <TextField id={`rq-${i.id}`} label={t.acceptedQty} inputMode="decimal" value={qty[i.id] ?? ''} onChange={(q) => setQty((x) => ({ ...x, [i.id]: q }))} />
                    <TextField id={`rr-${i.id}`} label={t.rejectedQty} inputMode="decimal" value={rejected[i.id] ?? ''} onChange={(q) => setRejected((x) => ({ ...x, [i.id]: q }))} />
                  </div>
                </li>
              );
            })}
          </ul>
          {data.order.projectId ? (
            <div className="field">
              <span className="field-label">{t.challanPhotos}</span>
              <input
                id="rc-photos"
                type="file"
                accept="image/*"
                capture="environment"
                multiple
                aria-label={t.challanPhotos}
                onChange={(e) => setFiles(Array.from(e.currentTarget.files ?? []).slice(0, 6))}
              />
              <span className="muted">{files.length ? t.photosChosen(files.length) : t.challanPhotosHint}</span>
            </div>
          ) : (
            <p className="muted">{t.photosNeedProject}</p>
          )}
          <TextAreaField id="rc-notes" label={t.receiveNotes} value={v.notes} onChange={(notes) => setV({ ...v, notes })} rows={2} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button appearance="primary" isLoading={saving} onClick={() => void save()}>{labels.common.save}</Button>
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
        <LinkButton href={`/app/purchase/${query.data.order.id}`}>{labels.common.close}</LinkButton>
        <Button appearance="primary" onClick={() => window.print()}>{t.print}</Button>
      </div>
      <PoSheet data={query.data} />
    </div>
  );
}

/** The printable purchase order; embedded on the order page once it has been sent (Zoho Books). */
function PoSheet({ data, embedded }: { data: PoDetail; embedded?: boolean }) {
  usePaperTheme();
  const states = useFirmTypes().data?.states ?? [];
  const { order: o, items, firm, project, interState } = data;
  const stateName = (key: string | null) => states.find((s) => s.key === key)?.label ?? key ?? '';
  const totals = quoteTotals(items.map((i) => ({ quantity: Number(i.quantity), rate: Number(i.rate ?? 0), discountPercent: 0, gstRate: Number(i.gstRate) })), firm.state, o.vendorState);
  return (
      <article className={embedded ? 'print-sheet print-sheet-embedded' : 'print-sheet'} {...PAPER}>
        <header className="print-head">
          <div className="print-firm">
            {firm.hasLogo && <img className="print-logo" src={`${API_URL}/api/workspace/logo?ws=${activeWorkspace.get() ?? ''}`} alt="" />}
            <div>
              <h1 className="print-firm-name">{firm.legalName || firm.name}</h1>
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
              <th>{labels.quotes.hsn}</th>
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
                <td className="print-cell-meta" data-label={i.hsnSac ? labels.quotes.hsn : undefined}>{i.hsnSac ?? ''}</td>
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
              <tr>
                <td>{labels.quotes.roundOff}</td>
                <td className="num">{inrSigned(totals.roundOff)}</td>
              </tr>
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

/** The vendor's view of a purchase order, opened from WhatsApp: acknowledge with a delivery date, or print it. */
export function SharedPurchase() {
  const { token = '' } = useParams();
  const [open, setOpen] = useState(false);
  const query = useQuery({
    queryKey: ['shared-po', token],
    queryFn: async () => {
      const res = await fetch(`${API_URL}/api/public/purchase-orders/${encodeURIComponent(token)}`);
      if (!res.ok) throw new Error(res.status === 404 ? labels.quotes.linkNotFound : labels.common.errorGeneric);
      return (await res.json()) as Omit<PoDetail, 'receipts' | 'project' | 'seeCosts'> & { order: PoDetail['order'] & { acknowledgedAt: string | null; acknowledgedBy: string | null; vendorDeliveryDate: string | null } };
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
          <Button appearance="primary" onClick={() => setOpen(true)}>{t.acknowledge}</Button>
        )}
        <Button onClick={() => window.print()}>{t.print}</Button>
      </div>
      <PoSheet data={{ ...query.data, receipts: [], project: null, seeCosts: true }} />
      {open && <AckModal token={token} onClose={() => setOpen(false)} onDone={() => void query.refetch()} />}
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
