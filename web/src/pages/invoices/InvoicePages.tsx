import { Figures, PhoneRows } from '../purchase/parts';
import { BackLink } from '../../ui/BackLink';
import { ListSearch, NoSearchMatch } from '../../components/ListSearch';
import { BranchField, RecordBranch } from '../../components/Branch';
import { MoneyFiles } from '../../components/MoneyFiles';
import { LinkedTo } from '../../components/LinkedTo';
import { ChevronDownIcon, AddIcon, EditIcon } from '../../ui/icons';
import Button, { LinkButton } from '../../ui/Button';
import { DropdownItem, DropdownItemGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import EmptyState from '@atlaskit/empty-state';
import Lozenge from '../../components/Lozenge';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import SectionMessage, { SectionMessageAction } from '@atlaskit/section-message';
import { AsyncSelect } from '@atlaskit/select';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader, Panel } from '../../components/common';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { API_URL } from '../../config';
import { activeWorkspace, api, ApiError, openUnsaved } from '../../lib/api';
import { invoiceState, type InvoiceDetail, type InvoiceRow } from '../../lib/invoices';
import { formatDate, formatFullDate, formatPhone } from '../../lib/leads';
import { projectNumber, projectChoice } from '../../lib/projects';
import { quoteTotals } from '../../lib/quote-math';
import { inr2, inrFull, inrSigned, oneLineAddress, quoteNumber } from '../../lib/quotations';
import { labels } from '../../labels';
import { EmailModal } from '../../components/EmailModal';
import { ViewPicker } from '../../components/ViewPicker';
import { ItemTable } from '../../components/ItemTable';
import { HsRecord } from '../../components/HsRecord';
import { Journey } from '../../components/Journey';
import { SendQuote } from '../quotations/SendQuote';
import { MenuButton } from '../../components/MenuButton';
import { toast } from '../../components/Toast';
import { DataTable } from '../../components/DataTable';
import { useSession } from '../../session/SessionProvider';
import { useIsMobile } from '../../shell/use-is-mobile';
import { useFirmTypes } from '../auth/fields';
import { DateNoteModal, HistoryPanel } from '../purchase/pickers';
import { InvoiceSheet } from './InvoicePrint';
import { emptyPayment, PaymentWindow, type PaymentValues } from '../../components/PaymentWindow';
import { AdvancesBanner, ApprovalBanner, EinvoicePanel, InvoiceSections, sharePortal } from './InvoiceMore';

const t = labels.invoices;
const q = labels.quotes;
const num = (s: string) => Number(s.replace(/,/g, '')) || 0;
const todayIst = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
let seq = 0;
const kindLabel = (k: string) => (k === 'tax' ? t.tax : k === 'proforma' ? t.proforma : k === 'retainer' ? t.retainer : k === 'debit_note' ? t.debitNote : t.creditNote);

const amountOf = (r: InvoiceRow) => (r.kind === 'credit_note' ? `− ${inrFull(r.total)}` : inrFull(r.total));

function StateTag({ row }: { row: Parameters<typeof invoiceState>[0] }) {
  const s = invoiceState(row);
  return <Lozenge appearance={s.look}>{s.label}</Lozenge>;
}

/** Opens a new invoice; it is stored when something is typed or it is sent. */
export function useCreateInvoice() {
  const navigate = useNavigate();
  return async (body: Record<string, string>) => {
    navigate(`/app/invoices/${await openUnsaved('invoices', '/api/invoices', body)}`);
  };
}

export function InvoiceList() {
  const { can } = useSession();
  const [params, setParams] = useSearchParams();
  const queryClient = useQueryClient();
  const tab = params.get('tab') ?? 'all';
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [exporting, setExporting] = useState(false);
  const [newKind, setNewKind] = useState<'tax' | 'proforma' | 'retainer' | null>(() => (params.get('new') === 'tax' || params.get('new') === 'proforma' ? params.get('new') as 'tax' | 'proforma' : null));
  useEffect(() => {
    const id = setTimeout(() => {
      const next = new URLSearchParams(params);
      if (search.trim()) next.set('q', search.trim());
      else next.delete('q');
      if (next.toString() !== params.toString()) setParams(next, { replace: true });
    }, 300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);
  const apiQ = new URLSearchParams({ tab });
  if (params.get('q')) apiQ.set('q', params.get('q')!);
  const list = useQuery({
    queryKey: ['invoices', apiQ.toString()],
    queryFn: () => api<{ invoices: InvoiceRow[]; summary: { outstanding: number; overdue: number; overdueCount: number; dueToday: number; dueIn30: number; scheduledDue: number; avgDaysToPay: number | null; receivedThisMonth: number } }>(`/api/invoices?${apiQ}`),
    placeholderData: keepPreviousData,
  });
  const asked = params.get('q') ?? '';
  const noMatch = <NoSearchMatch q={asked} onClear={() => { setSearch(''); setParams((p) => { const next = new URLSearchParams(p); next.delete('q'); return next; }, { replace: true }); }} />;
  const rows = list.data?.invoices ?? [];
  const s = list.data?.summary;
  const navigate = useNavigate();
  return (
    <>
      <PageHeader
        crumbs={[]}
        title={t.title}
        actions={
          <span className="quick-actions">
            {can('data.export') && <Button onClick={() => setExporting(true)}>{t.exportRegister}</Button>}
            {can('invoices.create') && (
              <DropdownMenu<HTMLButtonElement>
                placement="bottom-end"
                shouldRenderToParent
                trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
                  <Button {...props} ref={triggerRef} appearance="primary" iconAfter={ChevronDownIcon}>
                    {t.new}
                  </Button>
                )}
              >
                <DropdownItemGroup>
                  <DropdownItem description={t.newWhat.tax} onClick={() => setNewKind('tax')}>{t.tax}</DropdownItem>
                  <DropdownItem description={t.newWhat.retainer} onClick={() => setNewKind('retainer')}>{t.retainer}</DropdownItem>
                  <DropdownItem description={t.newWhat.proforma} onClick={() => setNewKind('proforma')}>{t.proforma}</DropdownItem>
                  <DropdownItem description={t.newWhat.recurring} onClick={() => navigate('/app/invoices/recurring/new')}>{t.recurringOne}</DropdownItem>
                </DropdownItemGroup>
              </DropdownMenu>
            )}
          </span>
        }
      />
      <InvoiceSections active="invoices" />
      {s && (
        <div className="kpi-grid is-wrap">
          <button type="button" className="kpi kpi-button" aria-pressed={tab === 'unpaid'} onClick={() => setParams(new URLSearchParams(tab === 'unpaid' ? {} : { tab: 'unpaid' }), { replace: true })}>
            <span className="kpi-label">{t.kpiOutstanding}</span>
            <span className="kpi-value">{inrFull(s.outstanding)}</span>
          </button>
          <button type="button" className="kpi kpi-button" aria-pressed={tab === 'overdue'} onClick={() => setParams(new URLSearchParams(tab === 'overdue' ? {} : { tab: 'overdue' }), { replace: true })}>
            <span className="kpi-label">{t.kpiOverdue}</span>
            <span className={s.overdue ? 'kpi-value text-danger' : 'kpi-value'}>{inrFull(s.overdue)}</span>
            {s.overdueCount > 0 && <span className="kpi-sub is-flat">{t.kpiOverdueCount(s.overdueCount)}</span>}
          </button>
          <div className="kpi">
            <span className="kpi-label">{t.kpiDue30}</span>
            <span className="kpi-value">{inrFull(s.dueIn30)}</span>
          </div>
          {/* What the payment schedules say is owed, billed or not: the figure Home and the project show. */}
          {s.scheduledDue > 0 && (
            <Link className="kpi kpi-button" to="/app/reports?report=collections">
              <span className="kpi-label">{t.kpiScheduled}</span>
              <span className="kpi-value">{inrFull(s.scheduledDue)}</span>
            </Link>
          )}
        </div>
      )}
      <ErrorNotice error={list.error} />
      <div className="list-panel">
        {list.isPending && !list.data ? (
          <Loading />
        ) : (
          <DataTable
            id="invoices"
            noun={t.count}
            rows={rows}
            rowKey={(r) => r.id}
            rowHref={(r) => `/app/invoices/${r.id}`}
            exportName="invoices"
            phone={{
              picker: <ViewPicker label={t.title} views={Object.entries(t.tabs).map(([key, label]) => ({ key, label }))} active={tab} onChange={(k) => setParams(new URLSearchParams(k === 'all' ? {} : { tab: k }), { replace: true })} />,
              search: { value: search, onChange: setSearch, placeholder: t.search },
              list: (shown) => (
                <ul className="card-list">
            {shown.map((r) => (
              <li key={r.id} className="lead-card-item">
                <Link to={`/app/invoices/${r.id}`} className="lead-card">
                  <span className="lead-card-top">
                    <span className="lead-card-name">{r.clientName || q.noClient}</span>
                    <StateTag row={r} />
                  </span>
                  <span className="lead-card-meta">
                    <span>{r.number ?? kindLabel(r.kind)}</span>
                    <span>{formatDate(r.invoiceDate)}</span>
                    <span className="strong num">{amountOf(r)}</span>
                  </span>
                  {r.balance > 0 && (r.balance !== r.total || (r.dueDate && !r.overdue)) && (
                    <span className="lead-card-sub">{[r.balance !== r.total && `${t.balance} ${inrFull(r.balance)}`, r.dueDate && !r.overdue && `${t.col.due} ${formatDate(r.dueDate)}`].filter(Boolean).join(' · ')}</span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
              ),
            }}
            empty={
              asked ? noMatch : tab !== 'all' ? (
                <EmptyState
                  header={t.noneFound}
                  primaryAction={
                    <Button
                      onClick={() => {
                        setSearch('');
                        setParams(new URLSearchParams(), { replace: true });
                      }}
                    >
                      {t.showAll}
                    </Button>
                  }
                />
              ) : (
                <EmptyState header={t.empty} primaryAction={can('invoices.create') ? <Button iconBefore={AddIcon} onClick={() => setNewKind('tax')}>{t.newTax}</Button> : undefined} />
              )
            }
            ownViews
            toolbar={
              <>
          <ViewPicker label={t.title} views={Object.entries(t.tabs).map(([key, label]) => ({ key, label }))} active={tab} onChange={(k) => setParams(new URLSearchParams(k === 'all' ? {} : { tab: k }), { replace: true })} />
          <ListSearch aria-label={t.search} placeholder={t.search} value={search} onChange={(e) => setSearch(e.currentTarget.value)} />
              </>
            }
            columns={[
              {
                key: 'number',
                label: t.col.number,
                fixed: true,
                value: (r) => r.number ?? kindLabel(r.kind),
                render: (r) => (
                  <>
                    <Link to={`/app/invoices/${r.id}`} className="cell-main" onClick={(e) => e.stopPropagation()}>{r.number ?? kindLabel(r.kind)}</Link>
                    <span className="cell-sub">{[formatDate(r.invoiceDate), r.number && r.kind !== 'tax' ? kindLabel(r.kind) : null].filter(Boolean).join(' · ')}</span>
                  </>
                ),
              },
              {
                key: 'client',
                label: t.col.client,
                value: (r) => r.clientName,
                render: (r) => (
                  <>
                    <span>{r.clientName || q.noClient}</span>
                    {r.projectName && r.projectName !== r.clientName && <span className="cell-sub">{r.projectName}</span>}
                  </>
                ),
              },
              { key: 'status', label: t.col.status, value: (r) => (r.overdue ? t.overdue : invoiceState(r).label), render: (r) => <StateTag row={r} /> },
              { key: 'due', label: t.col.due, value: (r) => r.dueDate, filter: 'date', render: (r) => (r.dueDate && (r.balance > 0 || r.status === 'draft') ? <span className={r.overdue ? 'text-danger' : undefined}>{formatDate(r.dueDate)}</span> : <span className="muted">—</span>) },
              { key: 'amount', label: t.col.amount, align: 'end', value: (r) => (r.kind === 'credit_note' ? -r.total : r.total), filter: 'number', render: (r) => <span className="strong">{amountOf(r)}</span> },
              { key: 'balance', label: t.balance, align: 'end', value: (r) => r.balance, filter: 'number', render: (r) => (r.balance ? (
                <>
                  {inrFull(r.balance)}
                  {r.overdue && can('invoices.edit') && <span className="cell-sub"><Link to={`/app/invoices/${r.id}?remind=1`} className="lk" onClick={(e) => e.stopPropagation()}>{t.remindRow}</Link></span>}
                </>
              ) : <span className="muted">—</span>) },
              { key: 'kind', label: t.col.kind, hidden: true, value: (r) => kindLabel(r.kind), filter: ['tax', 'proforma', 'retainer', 'credit_note', 'debit_note'].map((k) => ({ value: kindLabel(k), label: kindLabel(k) })), render: (r) => kindLabel(r.kind) },
              { key: 'date', label: t.invoiceDate, hidden: true, value: (r) => r.invoiceDate, filter: 'date', render: (r) => formatDate(r.invoiceDate) },
              { key: 'project', label: t.col.project, hidden: true, value: (r) => r.projectName, filter: [...new Set(rows.map((r) => r.projectName).filter(Boolean))].map((n) => ({ value: n!, label: n! })), render: (r) => <LinkedTo record={r} /> },
            ]}
            bulk={
              can('invoices.delete')
                ? [
                    {
                      label: t.deleteDrafts,
                      confirm: t.deleteDraftsTitle,
                      applies: (r: InvoiceRow) => r.status === 'draft',
                      run: async (list: InvoiceRow[]) => {
                        const drafts = list.filter((x) => x.status === 'draft');
                        for (const r of drafts) await api(`/api/invoices/${r.id}`, { method: 'DELETE' });
                        await queryClient.invalidateQueries({ queryKey: ['invoices'] });
                        return labels.table.bulkDeleted(drafts.length === 1 ? '1 draft' : `${drafts.length} drafts`);
                      },
                    },
                  ]
                : []
            }
          />
        )}
      </div>
      {exporting && <ExportModal onClose={() => setExporting(false)} />}
      {newKind && <NewInvoiceModal kind={newKind} onClose={() => setNewKind(null)} />}
    </>
  );
}

/** Who the invoice is for, before anything is saved: cancelling leaves no empty draft behind. */
function NewInvoiceModal({ kind, onClose }: { kind: 'tax' | 'proforma' | 'retainer'; onClose: () => void }) {
  const create = useCreateInvoice();
  const [pick, setPick] = useState<{ type: 'project' | 'contact'; value: string; label: string } | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const load = async (s: string) => {
    const [projects, contacts] = await Promise.all([
      api<{ projects: Array<{ id: string; name: string; clientName: string }> }>(`/api/projects?q=${encodeURIComponent(s)}`).catch(() => ({ projects: [] })),
      api<{ contacts: Array<{ id: string; name: string; company: string | null; phone: string | null }> }>(`/api/contacts?pageSize=20&q=${encodeURIComponent(s)}`).catch(() => ({ contacts: [] })),
    ]);
    return [
      { label: t.newFromProject, options: projects.projects.map((p) => ({ type: 'project' as const, value: p.id, label: projectChoice(p) })) },
      { label: t.newFromContact, options: contacts.contacts.map((c) => ({ type: 'contact' as const, value: c.id, label: [c.company ? `${c.company} (${c.name})` : c.name, formatPhone(c.phone)].filter(Boolean).join(' · ') })) },
    ];
  };
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{kind === 'tax' ? t.newTax : kind === 'retainer' ? t.newRetainer : t.newProforma}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <div className="field">
            <label htmlFor="ni-pick" className="field-legend">
              {t.newWho}
            </label>
            <AsyncSelect className="is-search"
              inputId="ni-pick"
              cacheOptions
              defaultOptions
              isClearable
              placeholder={t.newWhoHint}
              loadOptions={load}
              value={pick as never}
              onChange={(o) => setPick(o as typeof pick)}
              menuPosition="fixed"
              menuPortalTarget={document.body}
              classNamePrefix="modal-select"
            />
          </div>
          {!pick && <TextField id="ni-name" label={t.newOrName} value={name} onChange={setName} />}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>
          {labels.common.cancel}
        </Button>
        <Button
          appearance="primary"
          isLoading={busy}
          isDisabled={!pick && !name.trim()}
          onClick={async () => {
            setBusy(true);
            try {
              await create({ kind, ...(pick ? { [pick.type === 'project' ? 'projectId' : 'contactId']: pick.value } : { clientName: name.trim() }) });
            } catch (e) {
              setError(e as Error);
              setBusy(false);
            }
          }}
        >
          {t.newContinue}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

function ExportModal({ onClose }: { onClose: () => void }) {
  const { can } = useSession();
  const today = todayIst();
  const fyStart = (() => {
    const [y, m] = today.split('-').map(Number) as [number, number];
    return `${m >= 4 ? y : y - 1}-04-01`;
  })();
  const [from, setFrom] = useState(fyStart);
  const [to, setTo] = useState(today);
  const [branch, setBranch] = useState<string | null>(null);
  const only = branch ? `&branch=${branch}` : '';
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{t.exportTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <div className="form-grid">
            <TextField id="ex-from" label={t.from} type="date" value={from} onChange={setFrom} />
            <TextField id="ex-to" label={t.to} type="date" value={to} onChange={setTo} />
            <BranchField id="ex-branch" value={branch} onChange={setBranch} placeholder={labels.branches.all} clearable />
          </div>
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>
          {labels.common.cancel}
        </Button>
        {can('costs.view') && (
          <a className="btn-link" href={`${API_URL}/api/exports/tally?from=${from}&to=${to}${only}&ws=${activeWorkspace.get() ?? ''}`} onClick={() => setTimeout(onClose, 300)}>
            {t.downloadTally}
          </a>
        )}
        <a className="btn-link btn-link-primary" href={`${API_URL}/api/invoices/export?from=${from}&to=${to}${only}&ws=${activeWorkspace.get() ?? ''}`} onClick={() => setTimeout(onClose, 300)}>
          {t.download}
        </a>
      </ModalFooter>
    </ModalDialog>
  );
}

export function InvoicePage() {
  const { id = '' } = useParams();
  const query = useQuery({ queryKey: ['invoices', 'detail', id], queryFn: () => api<InvoiceDetail>(`/api/invoices/${id}`) });
  if (query.isPending) return <Loading />;
  if (!query.data) return <><BackLink to="/app/invoices">{labels.invoices.module}</BackLink><ErrorNotice error={query.error} /></>;
  return <InvoiceEditor key={`${id}-${query.data.invoice.status}-${query.data.payments.length}-${query.data.items.map((i) => i.id).join('.')}`} data={query.data} />;
}

interface Row {
  key: string;
  description: string;
  hsnSac: string;
  unit: string;
  quantity: string;
  rate: string;
  discountPercent: string;
  /** A discount in rupees: what a quotation's own discount becomes on each line of its invoice. */
  discountMode: 'pct' | 'amt';
  discountAmount: string;
  gstRate: string;
}

/**
 * Saving a draft gives its lines new ids, which starts the editor afresh. What the person pressed (send, or issue) is
 * kept here across that restart, so the window they asked for still opens. It used to be lost: the button did nothing.
 */
const afterSave = { id: '', open: '' as '' | 'send' | 'issue' };

function InvoiceEditor({ data }: { data: InvoiceDetail }) {
  const { can, workspace, role } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const states = (useFirmTypes().data?.states ?? []).map((s) => ({ key: s.key, label: s.label }));
  const stateName = (k: string) => states.find((s) => s.key === k)?.label ?? k;
  const inv = data.invoice;
  const [editIssued, setEditIssued] = useState(false);
  const isMobile = useIsMobile();
  const isDraft = inv.status === 'draft';
  // Issued invoices can be edited too (Zoho's Edit on every state); void, written-off and held ones cannot.
  const canEditIssued = !isDraft && !['void', 'written_off', 'pending_approval'].includes(inv.status) && can('invoices.edit');
  const editable = (isDraft || editIssued) && can('invoices.edit');
  const gstOptions = (data.firm.gstRates ?? [0, 5, 18, 40]).map((g) => ({ key: String(g), label: `${g}%` }));
  const [h, setH] = useState({
    contactId: inv.contactId ?? null,
    projectId: inv.projectId ?? null,
    projectLabel: data.project?.name ?? '',
    clientName: inv.clientName,
    clientAddress: inv.clientAddress ?? '',
    clientPhone: formatPhone(inv.clientPhone),
    clientEmail: inv.clientEmail ?? '',
    clientGstin: inv.clientGstin ?? '',
    placeOfSupply: inv.placeOfSupply ?? '',
    invoiceDate: inv.invoiceDate,
    dueDate: inv.dueDate ?? '',
    notes: inv.notes ?? '',
    terms: inv.terms ?? '',
    creditReason: inv.creditReason ?? '',
  });
  const [rows, setRows] = useState<Row[]>(() =>
    data.items.map((i) => ({ key: `i${++seq}`, description: i.description, hsnSac: i.hsnSac ?? '', unit: i.unit, quantity: String(Number(i.quantity)), rate: String(Number(i.rate)), discountPercent: Number(i.discountPercent) ? String(Number(i.discountPercent)) : '', discountMode: Number(i.discountAmount) ? 'amt' : 'pct', discountAmount: Number(i.discountAmount) ? String(Number(i.discountAmount)) : '', gstRate: String(Number(i.gstRate)) })),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);
  // Home's "Record payment" opens the invoice with the payment window already up (?pay=1).
  const [modal, setModal] = useState<'issue' | 'void' | 'pay' | 'delete' | 'remove' | 'writeoff' | 'expected' | 'email' | null>(() => (afterSave.id === data.invoice.id && afterSave.open === 'issue' && data.invoice.status === 'draft' ? 'issue' : new URLSearchParams(window.location.search).get('pay') && data.invoice.status !== 'draft' ? 'pay' : null));
  const [removeId, setRemoveId] = useState<string | null>(null);
  const discountOf = (r: Row) => (r.discountMode === 'amt' ? { discountPercent: 0, discountAmount: num(r.discountAmount) } : { discountPercent: num(r.discountPercent), discountAmount: null });
  const items = rows.map((r) => ({ quantity: num(r.quantity), rate: num(r.rate), ...discountOf(r), gstRate: num(r.gstRate) }));
  const totals = quoteTotals(items, data.firm.state, h.placeOfSupply || null);
  // Where the work is, when the bill goes to another address: it is why the place of supply is what it is.
  const otherSite = inv.siteAddress && oneLineAddress(inv.siteAddress) !== oneLineAddress(h.clientAddress) ? oneLineAddress(inv.siteAddress) : null;
  const placeUnknown = isDraft && !h.placeOfSupply && Boolean(data.firm.state) && totals.cgst + totals.sgst + totals.igst > 0;
  // While an issued invoice is being edited, the balance follows the new total.
  const balanceNow = editable && !isDraft ? Math.max(0, Math.round((totals.total - data.paid - data.credited) * 100) / 100) : data.balance;
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['invoices'] });
    // Money on an invoice changes the job's strip and its project.
    void queryClient.invalidateQueries({ queryKey: ['journey'] });
    void queryClient.invalidateQueries({ queryKey: ['project'] });
  };
  const title = inv.number ?? kindLabel(inv.kind);
  const termDays = h.dueDate ? Math.round((Date.parse(h.dueDate) - Date.parse(h.invoiceDate)) / 86_400_000) : null;
  const termKey = termDays !== null && String(termDays) in t.termOptions ? String(termDays) : null;

  /** Take the client's details from a project or a contact. */
  const fillClient = async (q: string, extra: Partial<typeof h>) => {
    try {
      const { client: c } = await api<{ client: { contactId?: string | null; clientName?: string; clientPhone?: string | null; clientEmail?: string | null; clientGstin?: string | null; clientAddress?: string | null; placeOfSupply?: string | null } }>(`/api/invoices/client-details?${q}`);
      setH((cur) => ({
        ...cur,
        ...extra,
        contactId: c.contactId ?? cur.contactId,
        clientName: c.clientName ?? cur.clientName,
        clientPhone: c.clientPhone ? formatPhone(c.clientPhone) : cur.clientPhone,
        clientEmail: c.clientEmail ?? cur.clientEmail,
        clientGstin: c.clientGstin ?? cur.clientGstin,
        clientAddress: c.clientAddress ?? cur.clientAddress,
        placeOfSupply: c.placeOfSupply ?? cur.placeOfSupply,
      }));
    } catch (e) {
      setError(e as Error);
    }
  };
  const save = async () => {
    setSaving(true);
    setErrors({});
    setError(null);
    try {
      await api(`/api/invoices/${inv.id}`, {
        method: 'PUT',
        json: {
          contactId: h.contactId,
          projectId: h.projectId,
          clientName: h.clientName,
          clientAddress: h.clientAddress || null,
          clientPhone: h.clientPhone || null,
          clientEmail: h.clientEmail || null,
          clientGstin: h.clientGstin || null,
          placeOfSupply: h.placeOfSupply || null,
          invoiceDate: h.invoiceDate,
          notes: h.notes || null,
          terms: inv.kind === 'credit_note' ? null : h.terms || null,
          dueDate: inv.kind === 'credit_note' ? null : h.dueDate || null,
          creditReason: inv.kind === 'credit_note' || inv.kind === 'debit_note' ? h.creditReason || null : null,
          items: rows
            .filter((r) => r.description.trim() || r.quantity || r.rate)
            .map((r) => ({ description: r.description, hsnSac: r.hsnSac || null, unit: r.unit, quantity: num(r.quantity), rate: num(r.rate), ...discountOf(r), gstRate: num(r.gstRate) })),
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
  // The page is drawn afresh after a payment; the link that opened the window must not open it again.
  const payOnce = () => new URLSearchParams(window.location.search).get('pay') && navigate(window.location.pathname, { replace: true });
  const act = async (fn: () => Promise<unknown>) => {
    setError(null);
    try {
      await fn();
      await refresh();
      setModal(null);
    } catch (e) {
      setError(e as Error);
      setModal(null);
    }
  };
  const clientLink = async () => {
    const res = await api<{ token: string; phone: string | null }>(`/api/invoices/${inv.id}/share`, { method: 'POST' });
    return { link: `${window.location.origin}/inv/${res.token}`, phone: res.phone };
  };
  const whatsapp = async (reminder: boolean, message?: string) => {
    // Open the window first (inside the click), so phones and pop-up blockers allow it.
    const win = window.open('', '_blank');
    try {
      const firm = workspace?.legalName || workspace?.name || '';
      let textMsg: string;
      let phone: string | null;
      if (reminder) {
        // A reminder says how late the payment is, and is kept in the invoice's history.
        const r = await api<{ token: string; phone: string | null; balance: number; daysLate: number; number: string | null; dueDate: string | null }>(`/api/invoices/${inv.id}/reminder`, { method: 'POST' });
        phone = r.phone;
        // The words are the ones shown in the preview; only the link is added here.
        textMsg = message ? `${message.trim()}\n${window.location.origin}/inv/${r.token}` : t.reminderDue(inv.clientName, firm, r.number ?? '', inr2(r.balance), r.dueDate ? formatFullDate(r.dueDate) : '', r.daysLate, `${window.location.origin}/inv/${r.token}`, r.balance < Number(inv.total) ? inr2(Number(inv.total)) : '');
      } else {
        const c = await clientLink();
        phone = c.phone;
        textMsg = `${message?.trim() || sendText(Number(inv.total))}\n${c.link}`;
      }
      const target = `https://wa.me/${phone ? phone.replace(/\D/g, '') : ''}?text=${encodeURIComponent(textMsg)}`;
      if (win) win.location.href = target;
      else window.open(target, '_blank', 'noopener');
      await refresh();
    } catch (e) {
      win?.close();
      setError(e as Error);
    }
  };
  // Money is collected on tax invoices, debit notes and retainers.
  const payableKind = inv.kind === 'tax' || inv.kind === 'debit_note' || inv.kind === 'retainer';
  const iv = labels.invoiceView;
  /** The words that go with the invoice. Money already received, or held and about to be used on it, is not asked for again. */
  const sendText = (total: number) => {
    const taken = Number(inv.total) - data.ask.due;
    const left = Math.max(0, Math.round((total - taken) * 100) / 100);
    const asks = inv.kind === 'proforma' || payableKind;
    return iv.message(h.clientName, workspace?.legalName || workspace?.name || '', inv.number ?? '', inr2(total), !asks || taken < 0.5 ? null : left ? inr2(left) : '', asks && left && h.dueDate ? formatFullDate(h.dueDate) : '');
  };
  const [sending, setSendingState] = useState(() => afterSave.id === data.invoice.id && afterSave.open === 'send' && data.invoice.status === 'draft');
  const setSending = (on: boolean) => {
    if (!on) afterSave.open = '';
    setSendingState(on);
  };
  /** Save, then open the window that was asked for, whether or not the editor restarts in between. */
  const saveThen = (what: 'send' | 'issue') => {
    // Said before the question, not after it.
    if ((inv.kind === 'credit_note' || inv.kind === 'debit_note') && !h.creditReason) {
      setError(new Error(t.needReason));
      return;
    }
    afterSave.id = inv.id;
    afterSave.open = what;
    void save().then((ok) => {
      afterSave.open = ok ? afterSave.open : '';
      if (!ok) return;
      if (what === 'send') setSendingState(true);
      else setModal('issue');
    });
  };
  // Once the restarted editor has opened the window, the note is used up.
  useEffect(() => {
    afterSave.open = '';
  }, []);
  // "Remind" on an overdue row in the list opens the invoice with the message ready to read.
  const [reminding, setReminding] = useState(() => new URLSearchParams(window.location.search).has('remind'));
  // Sending again on WhatsApp shows the message first, like every other send.
  const [sharing, setSharing] = useState(false);
  // Once the invoice has a number its link exists, and the window shows it with the message.
  const sharedLink = useQuery({ queryKey: ['invoice-link', inv.id], enabled: (sharing || reminding || sending) && inv.status !== 'draft', queryFn: clientLink });
  // One Send window for an invoice the client is billed with; notes, and invoices above the approval limit, keep "Issue".
  const sendable = (inv.kind === 'tax' || inv.kind === 'proforma' || inv.kind === 'retainer') && !(inv.kind === 'tax' && workspace?.invoiceApprovalLimit != null && totals.total > workspace.invoiceApprovalLimit && role?.key !== 'owner');
  /** Sending numbers and locks the invoice first, then goes the way that was chosen. */
  const issueThen = async (how: 'whatsapp' | 'copy' | 'email' | 'none', message = '') => {
    setSending(false);
    const win = how === 'whatsapp' ? window.open('', '_blank') : null;
    try {
      const res = await api<{ invoice: { number: string | null; status: string } }>(`/api/invoices/${inv.id}/issue`, { method: 'POST' });
      const number = res.invoice?.number ?? '';
      if (res.invoice?.status === 'pending_approval') {
        win?.close();
      } else if (how === 'whatsapp' || how === 'copy') {
        const c = await clientLink();
        if (how === 'whatsapp') {
          const target = `https://wa.me/${c.phone ? c.phone.replace(/\D/g, '') : ''}?text=${encodeURIComponent(`${message.trim()}\n${c.link}`.trim())}`;
          if (win) win.location.href = target;
          else window.open(target, '_blank', 'noopener');
        } else {
          await navigator.clipboard.writeText(c.link).catch(() => undefined);
        }
      }
      toast(iv.issued(number), how === 'copy' ? { description: t.copied } : {});
      await refresh();
      if (how === 'email') setModal('email');
    } catch (e) {
      win?.close();
      setError(e as Error);
    }
  };
  const open = payableKind && (inv.status === 'issued' || inv.status === 'partly_paid');
  const today = todayIst();
  const overdueDays = open && inv.dueDate && inv.dueDate < today ? Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${inv.dueDate}T00:00:00Z`)) / 86_400_000) : 0;

  return (
    <>
      <HsRecord
        back={{ to: '/app/invoices', label: labels.invoices.module }}
        highlight={
          <>
            <h1 className="hs-name">{title}</h1>
            <span className="hs-tags">
              <StateTag row={{ status: inv.status, overdue: data.overdue, overdueDays, paid: data.paid, credited: data.credited }} />
            </span>
            <span className="hs-sub">
              {inv.number && `${kindLabel(inv.kind)} · `}
              {inv.contactId ? <Link className="lk" to={`/app/contacts/${inv.contactId}`}>{h.clientName}</Link> : h.clientName}
              {data.project && (
                <>
                  {' · '}
                  <Link className="lk" to={`/app/projects/${data.project.id}/money`}>{data.project.name === h.clientName ? projectNumber(data.project.number) : data.project.name}</Link>
                </>
              )}
              {isMobile && open && ` · ${t.balance} ${inrFull(balanceNow)}`}
            </span>
          </>
        }
        strip={<Journey from="invoice" id={inv.id} here="paid" />}
        buttons={[]}
        primary={<>
            {editIssued ? (
              <>
                <Button appearance="subtle" onClick={() => setEditIssued(false)}>{labels.common.cancel}</Button>
                <Button
                  appearance="primary"
                  isLoading={saving}
                  onClick={() =>
                    void save().then((ok) => {
                      if (!ok) return;
                      setEditIssued(false);
                      toast(labels.common.saved);
                    })
                  }
                >
                  {labels.common.save}
                </Button>
              </>
            ) : (
              canEditIssued && !isMobile && <Button iconBefore={EditIcon} onClick={() => setEditIssued(true)}>{labels.common.edit}</Button>
            )}
            {inv.status !== 'draft' && !isMobile && <LinkButton href={`/app/invoices/${inv.id}/print?pdf=1`}>{q.print}</LinkButton>}
            {inv.status !== 'draft' && inv.status !== 'void' && (
              <MenuButton
                label={labels.quoteX.send}
                items={[
                  open && data.ask.due > 0 && { label: t.remind, onClick: () => setReminding(true) },
                  { label: t.share, onClick: () => setSharing(true) },
                  inv.status !== 'pending_approval' && { label: t.emailInvoice, onClick: () => setModal('email') },
                  {
                    label: t.copyLink,
                    onClick: () =>
                      void clientLink().then(async ({ link }) => {
                        await navigator.clipboard.writeText(link);
                        toast(t.copied);
                      }),
                  },
                  Boolean(inv.contactId) && { label: t.portalLink, onClick: () => void sharePortal(inv.contactId!, workspace?.legalName || workspace?.name || '').catch((e: Error) => setError(e)) },
                ]}
              />
            )}
            {(() => {
              // Less frequent actions live in a More menu, as in Zoho Books, so the row stays short.
              const more: Array<{ key: string; label: string; run: () => void }> = [];
              // On a phone, Edit and Print move into More so the actions fit one row.
              if (isMobile && canEditIssued && !editIssued) more.push({ key: 'edit', label: labels.common.edit, run: () => setEditIssued(true) });
              if (isMobile && inv.status !== 'draft') more.push({ key: 'print', label: q.print, run: () => navigate(`/app/invoices/${inv.id}/print?pdf=1`) });
              if (inv.kind === 'tax' && inv.status !== 'draft' && inv.status !== 'void' && can('invoices.create') && Number(inv.total) > data.credited + 0.5)
                more.push({
                  key: 'credit',
                  label: t.newCreditNote,
                  run: () =>
                    void act(async () => {
                      navigate(`/app/invoices/${await openUnsaved('invoices', `/api/invoices/${inv.id}/credit-note`)}`);
                    }),
                });
              if (inv.kind === 'tax' && inv.status !== 'draft' && inv.status !== 'void' && can('invoices.create'))
                more.push({
                  key: 'debit',
                  label: t.newDebitNote,
                  run: () =>
                    void act(async () => {
                      navigate(`/app/invoices/${await openUnsaved('invoices', `/api/invoices/${inv.id}/debit-note`)}`);
                    }),
                });
              if (open && can('invoices.edit')) more.push({ key: 'expected', label: t.expectedPayment, run: () => setModal('expected') });
              if (open && can('invoices.edit')) more.push({ key: 'writeoff', label: t.writeOff, run: () => setModal('writeoff') });
              if (inv.status === 'written_off' && can('invoices.edit')) more.push({ key: 'unwrite', label: t.cancelWriteOff, run: () => void act(() => api(`/api/invoices/${inv.id}/write-off`, { method: 'POST', json: { cancel: true } })) });
              if (inv.kind !== 'credit_note' && inv.kind !== 'debit_note' && can('invoices.create'))
                more.push({
                  key: 'clone',
                  label: t.clone,
                  run: () =>
                    void act(async () => {
                      navigate(`/app/invoices/${await openUnsaved('invoices', `/api/invoices/${inv.id}/clone`)}`);
                    }),
                });
              if (inv.status !== 'draft' && inv.status !== 'void' && data.paid === 0 && can('invoices.edit')) more.push({ key: 'void', label: t.voidOf(t.papers[inv.kind] ?? 'invoice'), run: () => setModal('void') });
              if (isDraft && editable && can('invoices.delete')) more.push({ key: 'delete', label: t.deleteDraft, run: () => setModal('delete') });
              return more.length ? (
                // Opens to the right and in a layer above the page: rendered in place it slid under the menu and the panels.
                <DropdownMenu<HTMLButtonElement>
                  placement="bottom-start"
                  trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
                    <Button {...props} ref={triggerRef} iconAfter={ChevronDownIcon}>
                      {t.more}
                    </Button>
                  )}
                >
                  <DropdownItemGroup>
                    {more.map((m) => (
                      <DropdownItem key={m.key} onClick={m.run}>
                        {m.label}
                      </DropdownItem>
                    ))}
                  </DropdownItemGroup>
                </DropdownMenu>
              ) : null;
            })()}
            {open && !editIssued && can('invoices.edit') && (
              <Button appearance="primary" onClick={() => setModal('pay')}>
                {t.recordPayment}
              </Button>
            )}
            {isDraft && editable && !isMobile && <Button isLoading={saving} onClick={() => void save().then((ok) => ok && toast(labels.common.saved))}>{t.saveDraft}</Button>}
            {isDraft && editable && sendable && <Button appearance="primary" onClick={() => saveThen('send')}>{labels.quoteEdit.send}</Button>}
            {isDraft && editable && !sendable && (
              <Button appearance="primary" onClick={() => saveThen('issue')}>
                {inv.kind === 'credit_note' ? t.issueCredit : inv.kind === 'debit_note' ? t.issueDebit : inv.kind === 'tax' && workspace?.invoiceApprovalLimit != null && totals.total > workspace.invoiceApprovalLimit && role?.key !== 'owner' ? t.submitForApproval : t.issue}
              </Button>
            )}
            {inv.kind === 'proforma' && (inv.status === 'issued' || inv.status === 'paid') && can('invoices.create') && !(data.related ?? []).some((r) => r.kind === 'tax') && (
              <Button
                appearance="primary"
                onClick={() =>
                  void act(async () => {
                    navigate(`/app/invoices/${await openUnsaved('invoices', `/api/invoices/${inv.id}/convert`)}`);
                  })
                }
              >
                {t.convert}
              </Button>
            )}
          </>}
        about={null}
        tabs={[]}
        active="document"
        onTab={() => undefined}
        main={
          <div className="stack">
      <ApprovalBanner data={data} onChange={refresh} />
      <AdvancesBanner data={data} onChange={refresh} />
      {open && (data.projectBilling?.unapplied ?? 0) > 0 && can('invoices.edit') && (
        <div className="next-strip next-strip-good" role="status">
          <span className="next-strip-text">{(data.projectBilling!.held ?? []).map((h) => (h.label ? t.heldFor(inrFull(h.amount), h.label) : t.advancesTitle(inrFull(h.amount)))).join(' · ')}</span>
          <Button spacing="compact" onClick={() => void act(() => api(`/api/invoices/${inv.id}/apply-payments`, { method: 'POST' }))}>{t.useAdvances}</Button>
        </div>
      )}
      {can('invoices.edit') && (data.unpaidRetainers ?? []).map((r) => (
        <div key={r.id} className="next-strip next-strip-warn" role="status">
          <span className="next-strip-text">
            <Link className="lk" to={`/app/invoices/${r.id}`}>{r.number}</Link>
            {t.retainerUnpaid(inrFull(r.total))}
          </span>
          <Button spacing="compact" onClick={() => void act(() => api(`/api/invoices/${r.id}/void`, { method: 'POST', json: { reason: t.retainerVoidReason } }))}>{t.voidRetainer}</Button>
        </div>
      ))}
      {data.place && (data.place.site || data.place.billing || data.place.quotation) && (
        <div className="next-strip next-strip-warn" role="status">
          <span className="next-strip-text">
            {data.place.site ? (
              t.placeSite(stateName(data.place.site), stateName(inv.placeOfSupply!))
            ) : data.place.billing ? (
              t.placeBilling(stateName(data.place.billing), stateName(inv.placeOfSupply!))
            ) : (
              <>
                <Link className="lk" to={`/app/quotations/${data.place.quotation!.id}`}>{quoteNumber(data.place.quotation!.number, data.place.quotation!.version)}</Link>
                {t.placeQuote(stateName(data.place.quotation!.place), stateName(inv.placeOfSupply!))}
              </>
            )}
          </span>
        </div>
      )}
      {inv.status === 'written_off' && inv.writeOffAmount != null && (
        <SectionMessage appearance="discovery">
          <p>{t.writtenOff(inr2(Number(inv.writeOffAmount)), inv.writtenOffOn ? formatFullDate(inv.writtenOffOn) : '', inv.writeOffReason ?? '')}</p>
        </SectionMessage>
      )}
      {editable && (data.unbilledExpenses ?? []).length > 0 && can('invoices.edit') && (
        <SectionMessage
          appearance="warning"
          title={t.unbilledTitle(data.unbilledExpenses!.length)}
          actions={[<SectionMessageAction key="add" onClick={() => void act(() => api(`/api/invoices/${inv.id}/add-expenses`, { method: 'POST', json: { ids: data.unbilledExpenses!.map((e) => e.id) } }))}>{t.addExpenses}</SectionMessageAction>]}
        >
          <ul className="plain-list">
            {data.unbilledExpenses!.map((e) => (
              <li key={e.id}>{`${formatDate(e.date)} · ${e.description} · ${inr2(e.amount)}`}</li>
            ))}
          </ul>
        </SectionMessage>
      )}
      {inv.status === 'void' && inv.voidReason && (
        <SectionMessage appearance="warning">
          <p>{t.voided(inv.voidReason)}</p>
        </SectionMessage>
      )}
      {editable && inv.kind === 'tax' && !data.firm.gstin && (
        <SectionMessage appearance="warning">
          <p>{t.noGstin}</p>
        </SectionMessage>
      )}
      {editable && data.projectBilling?.contract != null && data.projectBilling.invoicedOther + totals.total > data.projectBilling.contract + 1 && inv.kind === 'tax' && (
        <SectionMessage appearance="warning">
          <p>{t.overContract(inr2(data.projectBilling.contract), inr2(data.projectBilling.invoicedOther))}</p>
        </SectionMessage>
      )}
      {inv.kind !== 'credit_note' && isDraft && !data.firm.bank.upi && !data.firm.bank.number && can('settings.workspace') && (
        <div className="next-strip next-strip-warn" role="status">
          <span className="next-strip-text">{t.setupMissing}</span>
          <LinkButton spacing="compact" href="/app/settings/firm">{t.setupLink}</LinkButton>
        </div>
      )}
      {(data.related ?? []).length > 0 && (
        <p className="quick-actions">
          {(data.related ?? []).map((r) => (
            <Link key={r.id} to={`/app/invoices/${r.id}`}>
              {r.kind === 'tax' && inv.kind === 'proforma' ? t.convertedTo(r.number ?? t.draftNumber) : r.kind === 'proforma' ? t.madeFrom(r.number ?? '') : inv.kind === 'debit_note' ? t.addsTo(r.number ?? '') : t.reduces(r.number ?? '')}
            </Link>
          ))}
        </p>
      )}
      <ErrorNotice error={error} />
        {!editable ? (
          <div className="invoice-preview">
            <InvoiceSheet data={data} logoUrl={`${API_URL}/api/workspace/logo?ws=${activeWorkspace.get() ?? ''}`} embedded />
          </div>
        ) : (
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
                <div className="po-row3">
                  <TextField id="in-name" label={t.clientName} required value={h.clientName} onChange={(clientName) => setH({ ...h, clientName })} error={errors.clientName} />
                  <TextField id="in-phone" label={t.clientPhone} type="tel" value={h.clientPhone} onChange={(clientPhone) => setH({ ...h, clientPhone })} error={errors.clientPhone} />
                  <TextField id="in-email" label={t.clientEmail} type="email" value={h.clientEmail} onChange={(clientEmail) => setH({ ...h, clientEmail })} error={errors.clientEmail} />
                </div>
                <div className={h.contactId || h.projectId ? undefined : 'po-row2'}>
                  {!h.contactId && !h.projectId && <div className="field">
                    <label htmlFor="in-contact" className="field-legend">
                      {t.pickClient}
                    </label>
                  <AsyncSelect className="is-search"
                    inputId="in-contact"
                    cacheOptions
                    defaultOptions
                    isClearable
                    placeholder={t.pickClientHint}
                    loadOptions={async (s: string) => {
                      const res = await api<{ contacts: Array<{ id: string; name: string; company: string | null; phone: string | null }> }>(`/api/contacts?pageSize=20&q=${encodeURIComponent(s)}`);
                      return res.contacts.map((c) => ({ value: c.id, label: [c.company ? `${c.company} (${c.name})` : c.name, formatPhone(c.phone)].filter(Boolean).join(' · ') }));
                    }}
                    value={null}
                    onChange={(opt) => {
                      const sel = opt as { value: string } | null;
                      if (sel) void fillClient(`contactId=${sel.value}`, {});
                    }}
                    menuPosition="fixed"
                    menuPortalTarget={document.body}
                    classNamePrefix="modal-select"
                  />
                  </div>}
                  <div className="field">
                    <label htmlFor="in-project" className="field-legend">
                      {t.project}
                    </label>
                    <AsyncSelect className="is-search"
                      inputId="in-project"
                      cacheOptions
                      defaultOptions
                      isClearable
                      isDisabled={!editable}
                      placeholder={t.projectPick}
                      loadOptions={async (s: string) => {
                        const res = await api<{ projects: Array<{ id: string; name: string; clientName: string }> }>(`/api/projects?q=${encodeURIComponent(s)}`);
                        return res.projects.map((x) => ({ value: x.id, label: projectChoice(x) }));
                      }}
                      value={(h.projectId ? { value: h.projectId, label: h.projectLabel } : null) as never}
                      onChange={(opt) => {
                        const sel = opt as { value: string; label: string } | null;
                        setH({ ...h, projectId: sel?.value ?? null, projectLabel: sel?.label ?? '' });
                        if (sel) void fillClient(`projectId=${sel.value}`, { projectId: sel.value, projectLabel: sel.label });
                      }}
                      menuPosition="fixed"
                      menuPortalTarget={document.body}
                      classNamePrefix="modal-select"
                    />
                  </div>
                </div>
                {inv.kind === 'credit_note' || inv.kind === 'debit_note' ? (
                  <div className="form-grid">
                    <TextField id="in-date" label={inv.kind === 'debit_note' ? t.debitDate : t.creditDate} type="date" required value={h.invoiceDate} onChange={(invoiceDate) => setH({ ...h, invoiceDate })} />
                    <SelectField id="in-reason" label={t.creditReason} required options={Object.entries(inv.kind === 'debit_note' ? t.debitReasons : t.creditReasons).map(([key, label]) => ({ key, label }))} value={h.creditReason || null} onChange={(v) => setH({ ...h, creditReason: v ?? '' })} error={errors.creditReason} />
                  </div>
                ) : (
                <div className="form-grid">
                  <TextField id="in-date" label={t.invoiceDate} type="date" required value={h.invoiceDate} onChange={(invoiceDate) => setH({ ...h, invoiceDate, dueDate: termKey ? addDays(invoiceDate, Number(termKey)) : h.dueDate })} />
                  <SelectField
                    id="in-terms"
                    label={t.terms}
                    options={Object.entries(t.termOptions).map(([key, label]) => ({ key, label }))}
                    value={termKey}
                    onChange={(v) => v !== null && setH({ ...h, dueDate: addDays(h.invoiceDate, Number(v)) })}
                  />
                  <TextField id="in-due" label={t.dueDate} type="date" value={h.dueDate} onChange={(dueDate) => setH({ ...h, dueDate })} />
                </div>
                )}
                <div className="folds">
                  <details className="fold" open={placeUnknown || undefined}>
                    <summary>
                      <span className="fold-title">{labels.quoteEdit.address}</span>
                      <span className="fill">{[h.clientAddress.split('\n')[0], otherSite && `${t.siteAddress}: ${otherSite}`, h.clientGstin, states.find((x) => x.key === h.placeOfSupply)?.label].filter(Boolean).join(' · ')}</span>
                      <ChevronDownIcon label="" size="small" color="currentColor" />
                    </summary>
                    <div className="po-row2">
                      <div className="vstack">
                        <TextAreaField id="in-addr" label={t.clientAddress} value={h.clientAddress} onChange={(clientAddress) => setH({ ...h, clientAddress })} rows={2} />
                        {otherSite && <span className="t-detail">{`${t.siteAddress}: ${otherSite}`}</span>}
                      </div>
                      <div className="vstack">
                        <TextField id="in-gstin" label={t.clientGstin} value={h.clientGstin} onChange={(clientGstin) => setH({ ...h, clientGstin })} error={errors.clientGstin} />
                  <SelectField
                    id="in-pos"
                    label={t.placeOfSupply}
                    options={states}
                    value={h.placeOfSupply || null}
                    onChange={(v) => setH({ ...h, placeOfSupply: v ?? '' })}
                    error={placeUnknown ? q.placeAsk : undefined}
                    hint={h.placeOfSupply && data.firm.state && h.placeOfSupply !== data.firm.state ? q.posOtherState(states.find((x) => x.key === h.placeOfSupply)?.label ?? h.placeOfSupply) : undefined}
                  />
                      </div>
                    </div>
                  </details>
                </div>
              </section>
              <Panel title={t.items}>
                <div className="stack">
                  <ItemTable
                    id="inv-items"
                    rows={rows}
                    onChange={setRows}
                    editable={editable}
                    discount
                    catalogue="sale"
                    gstOptions={gstOptions}
                    newRow={(patch) => ({ key: `i${++seq}`, description: '', hsnSac: '', unit: 'nos', quantity: '1', rate: '', discountPercent: '', discountMode: 'pct', discountAmount: '', gstRate: '18', ...patch })}
                  />
                  <dl className="details quote-totals">
                    <dt>{q.taxable}</dt>
                    <dd>{inr2(totals.taxable)}</dd>
                    {totals.interState ? (
                      <>
                        <dt>{q.igst}</dt>
                        <dd>{inr2(totals.igst)}</dd>
                      </>
                    ) : (
                      <>
                        <dt>{q.cgst}</dt>
                        <dd>{inr2(totals.cgst)}</dd>
                        <dt>{q.sgst}</dt>
                        <dd>{inr2(totals.sgst)}</dd>
                      </>
                    )}
                    {totals.roundOff !== 0 && (
                      <>
                        <dt>{q.roundOff}</dt>
                        <dd>{inrSigned(totals.roundOff)}</dd>
                      </>
                    )}
                    <dt className="quote-grand">{q.total}</dt>
                    <dd className="quote-grand">{inr2(totals.total)}</dd>
                  </dl>
                </div>
              </Panel>
              <section className="po-top">
                <div className="folds">
                  <details className="fold">
                    <summary>
                      <span className="fold-title">{t.notes}</span>
                      <span className="fill"></span>
                      <ChevronDownIcon label="" size="small" color="currentColor" />
                    </summary>
                    <TextAreaField id="in-notes" label={t.notes} value={h.notes} onChange={(notes) => setH({ ...h, notes })} rows={2} />
                  </details>
                  <details className="fold">
                    <summary>
                      <span className="fold-title">{t.termsText}</span>
                      <span className="fill"></span>
                      <ChevronDownIcon label="" size="small" color="currentColor" />
                    </summary>
                    <TextAreaField id="in-tc" label={t.termsText} value={h.terms} onChange={(terms) => setH({ ...h, terms })} />
                  </details>
                </div>
              </section>
            </div>
          </fieldset>
        </form>
        )}
      <MoneyFiles type="invoice" id={inv.id} />
          </div>
        }
        right={isDraft && editable ? null : (
          <div className="stack">
          <Panel>
            <dl className="money-side">
              {editable && (
                <>
                  <dt>{q.taxable}</dt>
                  <dd>{inr2(totals.taxable)}</dd>
                  <dt>{totals.interState ? q.igst : t.gstBoth}</dt>
                  <dd>{inr2(totals.igst + totals.cgst + totals.sgst)}</dd>
                </>
              )}
              <dt>{q.total}</dt>
              <dd className="strong">{inr2(editable ? totals.total : Number(inv.total))}</dd>
              {payableKind && inv.status !== 'draft' && (data.paid > 0 || data.credited > 0) && (
                <>
                  {data.paid > 0 && (
                    <>
                      <dt>{t.received}</dt>
                      <dd>{inr2(data.paid)}</dd>
                    </>
                  )}
                  {data.credited > 0 && (
                    <>
                      <dt>{t.creditsApplied}</dt>
                      <dd>{inr2(data.credited)}</dd>
                    </>
                  )}
                  <dt>{t.balance}</dt>
                  <dd className={data.overdue ? 'strong text-danger' : 'strong'}>{inr2(balanceNow)}</dd>
                </>
              )}
              {inv.dueDate && open && (
                <>
                  <dt>{t.col.due}</dt>
                  <dd className={data.overdue ? 'text-danger' : undefined}>{formatFullDate(inv.dueDate)}</dd>
                </>
              )}
              {inv.expectedPaymentDate && open && (
                <>
                  <dt>{t.expectedPayment}</dt>
                  <dd>{formatFullDate(inv.expectedPaymentDate)}</dd>
                </>
              )}
              {inv.viewedAt && (
                <>
                  <dt>{t.viewed}</dt>
                  <dd>{formatFullDate(inv.viewedAt)}</dd>
                </>
              )}
            </dl>
            <dl className="side-kv">
              <RecordBranch kind="invoice" id={inv.id} value={inv.branchId} canEdit={editable} />
            </dl>
          </Panel>
          {payableKind && data.payments.length > 0 && (
            <Panel title={t.payments}>
                <ul className="followups">
                  {data.payments.map((p) => (
                    <li key={p.id} className="followup">
                      <div className="followup-main">
                        <Link className="followup-name" to={`/app/invoices/payments/${p.src ?? 'i'}/${p.id}`}>
                          {[p.number ? `PR-${String(p.number).padStart(4, '0')}` : null, inr2(p.amount), t.modes[p.mode] ?? p.mode].filter(Boolean).join(' · ')}
                        </Link>
                        {(p.tds || p.bankCharges) ? <span className="followup-when">{[p.tds ? t.tdsLine(inr2(p.tds)) : null, p.bankCharges ? t.chargesLine(inr2(p.bankCharges)) : null, p.depositTo].filter(Boolean).join(' · ')}</span> : null}
                        <span className="followup-when">{[formatFullDate(p.receivedOn), p.reference, p.byName].filter(Boolean).join(' · ')}</span>
                      </div>
                      {can('invoices.edit') && inv.status !== 'void' && (
                        <button
                          type="button"
                          className="lk"
                          onClick={() => {
                            setRemoveId(p.id);
                            setModal('remove');
                          }}
                        >
                          {t.removePayment}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
            </Panel>
          )}
          {(data.debits ?? []).length > 0 && (
            <Panel title={t.debitNotes}>
              <ul className="followups">
                {(data.debits ?? []).map((c) => (
                  <li key={c.id} className="followup">
                    <div className="followup-main">
                      <Link to={`/app/invoices/${c.id}`} className="followup-name">{`${c.number ?? t.draftNumber} · ${inr2(Number(c.total))}`}</Link>
                      <span className="followup-when">{[formatFullDate(c.invoiceDate), t.status[c.status]].join(' · ')}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          {(data.credits ?? []).length > 0 && (
            <Panel title={t.creditNotes}>
              <ul className="followups">
                {(data.credits ?? []).map((c) => (
                  <li key={c.id} className="followup">
                    <div className="followup-main">
                      <Link to={`/app/invoices/${c.id}`} className="followup-name">{`${c.number ?? t.draftNumber} · ${inr2(Number(c.total))}`}</Link>
                      <span className="followup-when">{[formatFullDate(c.invoiceDate), t.status[c.status]].join(' · ')}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          </div>
        )}
      />
      {sending && (
        <SendQuote
          link={sharedLink.data?.link ?? null}
          title={iv.sendTitle(kindLabel(inv.kind), h.clientName)}
          initialMessage={sendText(totals.total)}
          number=""
          client={h.clientName}
          phone={h.clientPhone}
          email={h.clientEmail}
          total={inr2(totals.total)}
          validUntil=""
          firm=""
          onClose={() => setSending(false)}
          onWhatsApp={(message) => void issueThen('whatsapp', message)}
          onCopy={() => void issueThen('copy')}
          onEmail={() => void issueThen('email')}
          onMarkSent={() => void issueThen('none')}
        />
      )}
      {sharing && (
        <SendQuote
          link={sharedLink.data?.link ?? null}
          whatsappOnly
          title={iv.sendTitle(kindLabel(inv.kind), h.clientName)}
          initialMessage={sendText(Number(inv.total))}
          number=""
          client={h.clientName}
          phone={h.clientPhone}
          email=""
          total=""
          validUntil=""
          firm=""
          onClose={() => setSharing(false)}
          onCopy={() => undefined}
          onWhatsApp={(message) => {
            setSharing(false);
            void whatsapp(false, message);
          }}
        />
      )}
      {reminding && (
        <SendQuote
          link={sharedLink.data?.link ?? null}
          whatsappOnly
          title={iv.remindTitle(inv.number ?? '', h.clientName)}
          initialMessage={t.reminderDue(inv.clientName, workspace?.legalName || workspace?.name || '', inv.number ?? '', inr2(data.ask.due), inv.dueDate ? formatFullDate(inv.dueDate) : '', overdueDays, '', data.ask.due < Number(inv.total) ? inr2(Number(inv.total)) : '').trim()}
          number=""
          client={h.clientName}
          phone={inv.clientPhone ?? ''}
          email=""
          total=""
          validUntil=""
          firm=""
          onClose={() => setReminding(false)}
          onCopy={() => undefined}
          onWhatsApp={(message) => {
            setReminding(false);
            void whatsapp(true, message);
          }}
        />
      )}
      {modal === 'issue' && (
        <ModalDialog onClose={() => setModal(null)} width="small">
          <ModalHeader>
            <ModalTitle>{inv.kind === 'credit_note' ? t.issueCreditTitle : inv.kind === 'debit_note' ? t.issueDebitTitle : t.issueTitle}</ModalTitle>
          </ModalHeader>
          <ModalBody>
            <p>{inv.kind === 'credit_note' ? t.issueCreditBody : inv.kind === 'debit_note' ? t.issueDebitBody : t.issueBody}</p>
          </ModalBody>
          <ModalFooter>
            <Button appearance="subtle" onClick={() => setModal(null)}>
              {labels.common.cancel}
            </Button>
            <Button appearance="primary" onClick={() => void act(async () => {
              const done = await api<{ pendingApproval?: boolean }>(`/api/invoices/${inv.id}/issue`, { method: 'POST' });
              if (!done.pendingApproval) toast(t.issued(t.papers[inv.kind] ?? 'invoice'));
            })}>
              {inv.kind === 'credit_note' ? t.issueCredit : inv.kind === 'debit_note' ? t.issueDebit : t.issue}
            </Button>
          </ModalFooter>
        </ModalDialog>
      )}
      {(modal === 'delete' || modal === 'remove') && (
        <ModalDialog onClose={() => setModal(null)} width="small">
          <ModalHeader>
            <ModalTitle appearance="danger">{modal === 'delete' ? t.deleteDraftTitle : t.removePaymentConfirm}</ModalTitle>
          </ModalHeader>
          <ModalBody>
            <p>{modal === 'delete' ? t.deleteDraftBody : t.removePaymentBody(Boolean(data.project))}</p>
          </ModalBody>
          <ModalFooter>
            <Button appearance="subtle" onClick={() => setModal(null)}>
              {labels.common.cancel}
            </Button>
            <Button
              appearance="danger"
              onClick={() =>
                modal === 'delete'
                  ? void api(`/api/invoices/${inv.id}`, { method: 'DELETE' }).then(async () => {
                      await refresh();
                      navigate('/app/invoices', { replace: true });
                    })
                  : void act(async () => {
                      await api(`/api/invoices/${inv.id}/payments/${removeId}`, { method: 'DELETE' });
                      toast(t.paymentRemoved);
                    })
              }
            >
              {modal === 'delete' ? t.deleteDraft : t.removePayment}
            </Button>
          </ModalFooter>
        </ModalDialog>
      )}
      {modal === 'email' && (
        <EmailModal
          url={`/api/invoices/${inv.id}/email`}
          title={`${t.emailInvoice} ${inv.number ?? ''}`}
          to={inv.clientEmail}
          subject={t.invoiceSubject(inv.number ?? '', workspace?.legalName || workspace?.name || '')}
          message={t.invoiceMessage(inv.clientName, inv.number ?? '', data.ask.due > 0 ? inr2(data.ask.due) : '', inv.dueDate ? formatFullDate(inv.dueDate) : '')}
          note={t.invoiceEmailNote}
          onClose={() => setModal(null)}
          onDone={refresh}
        />
      )}
      {modal === 'void' && <VoidModal id={inv.id} paper={t.papers[inv.kind] ?? 'invoice'} onDone={() => act(async () => undefined)} onClose={() => setModal(null)} />}
      {modal === 'pay' && <PaymentModal data={data} onDone={() => { payOnce(); void act(async () => undefined); }} onClose={() => { payOnce(); setModal(null); }} />}
      {modal === 'expected' && (
        <DateNoteModal
          title={t.expectedPayment}
          initial={inv.expectedPaymentDate ?? inv.dueDate ?? today}
          onClose={() => setModal(null)}
          onSave={async (date, note) => {
            await api(`/api/invoices/${inv.id}/expected-payment`, { method: 'POST', json: { date, note } });
            await refresh();
          }}
        />
      )}
      {modal === 'writeoff' && <WriteOffModal id={inv.id} balance={data.balance} onDone={() => act(async () => undefined)} onClose={() => setModal(null)} />}
      <EinvoicePanel data={data} onChange={refresh} />
      {inv.status !== 'draft' && <HistoryPanel entity="invoice" entityId={inv.id} items={data.history ?? []} onChange={refresh} />}
    </>
  );
}

function VoidModal({ id, paper, onDone, onClose }: { id: string; paper: string; onDone: () => void; onClose: () => void }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState<Error | null>(null);
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{t.voidTitle(paper)}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <p>{t.voidBody(paper)}</p>
          <TextField id="void-reason" label={t.voidReason} required value={reason} onChange={setReason} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>
          {labels.common.cancel}
        </Button>
        <Button
          appearance="danger"
          onClick={async () => {
            try {
              await api(`/api/invoices/${id}/void`, { method: 'POST', json: { reason } });
              onDone();
            } catch (e) {
              setError(e as Error);
            }
          }}
        >
          {t.voidOf(paper)}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

export type ReceiptValues = { amount: string; tds: string; bankCharges: string; receivedOn: string; mode: string; reference: string; depositTo: string; note?: string };

/** Record or edit a payment received. The amount is what reached the bank; TDS and bank charges are added on top. */
export function PaymentModal({ data, initial, own, due, url, onDone, onClose }: { data?: InvoiceDetail; initial?: ReceiptValues; /** The number of the payment being edited, so it does not warn about itself. */ own?: string | null; due?: number; /** Where a changed payment is saved. */ url?: string; onDone: () => void; onClose: () => void }) {
  const pw = labels.payment;
  const balance = due ?? data?.balance ?? 0;
  const [v, setV] = useState<PaymentValues>(emptyPayment(initial ? { amount: initial.amount, date: initial.receivedOn, mode: initial.mode, reference: initial.reference, account: initial.depositTo, tds: initial.tds, charges: initial.bankCharges, note: initial.note ?? '' } : { amount: String(balance) }));
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);
  const applied = Math.round((num(v.amount) + num(v.tds) + num(v.charges)) * 100) / 100;
  const left = Math.round((balance - applied) * 100) / 100;
  const inv = data?.invoice;
  // More than is due is kept as the client's advance, as it is when they pay several invoices at once.
  const keeps = left < -0.005 && !url && Boolean(inv?.contactId) && !num(v.tds) && !num(v.charges);
  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const facts = { receivedOn: v.date, mode: v.mode, reference: v.reference || null, depositTo: v.account || null };
      if (keeps) await api('/api/payments/receive', { method: 'POST', json: { ...facts, contactId: inv!.contactId, amount: num(v.amount), description: v.note || null, allocations: [{ invoiceId: inv!.id, amount: inv!.projectId ? Math.floor(balance) : balance }] } });
      else await api(url ?? `/api/invoices/${inv!.id}/payments`, { method: url ? 'PUT' : 'POST', json: { ...facts, amount: num(v.amount), tds: num(v.tds), bankCharges: num(v.charges), note: v.note || null } });
      toast(url ? pw.changed : pw.saved);
      onDone();
    } catch (e) {
      setError(e as Error);
    } finally {
      setSaving(false);
    }
  };
  return (
    <PaymentWindow
      id="pay"
      title={url ? pw.edit : undefined}
      button={url ? labels.common.save : undefined}
      about={inv ? [inv.clientName, inv.number, pw.due(inrFull(balance))].filter(Boolean).join(' · ') : undefined}
      v={v}
      onChange={(patch) => setV({ ...v, ...patch })}
      received
      own={initial ? own : undefined}
      account={{ label: pw.into, options: ['Bank account', 'Cash', 'UPI'] }}
      tds
      charges
      summary={num(v.amount) > 0 && left !== 0 ? (left > 0 ? pw.left(inrFull(left)) : keeps ? pw.kept(inrFull(-left)) : pw.over(inrFull(-left))) : null}
      over={left < -0.005 && !keeps}
      error={error}
      busy={saving}
      disabled={!(url ? applied : num(v.amount)) || (left < -0.005 && !keeps)}
      onSave={() => void save()}
      onClose={onClose}
    />
  );
}

function WriteOffModal({ id, balance, onDone, onClose }: { id: string; balance: number; onDone: () => void; onClose: () => void }) {
  const [v, setV] = useState({ date: todayIst(), reason: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle appearance="warning">{t.writeOffTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <p>{t.writeOffBody(inr2(balance))}</p>
          <TextField id="wo-date" label={t.writeOffDate} type="date" required value={v.date} onChange={(date) => setV({ ...v, date })} />
          <TextAreaField id="wo-reason" label={t.writeOffReason} required value={v.reason} onChange={(reason) => setV({ ...v, reason })} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="warning"
          isLoading={busy}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await api(`/api/invoices/${id}/write-off`, { method: 'POST', json: v });
              onDone();
            } catch (e) {
              setError(e as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          {t.writeOff}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

/** Receivables ageing (Zoho's Aging Summary): what each client owes, by how late it is. */
export function InvoiceAgeing() {
  const query = useQuery({ queryKey: ['invoice-ageing'], queryFn: () => api<{ rows: Array<{ clientName: string; contactId: string | null; current: number; d15: number; d30: number; d45: number; over45: number; total: number; credit: number }> }>('/api/invoices/ageing') });
  const rows = query.data?.rows ?? [];
  const isMobile = useIsMobile();
  // Advances held are money for work not billed yet: beside what is owed, never taken off it.
  const cols = (['current', 'd15', 'd30', 'd45', 'over45', 'total', 'credit'] as const).filter((c) => c !== 'credit' || rows.some((r) => r.credit > 0));
  const head: Record<(typeof cols)[number], string> = { ...t.ageCols, credit: t.colCredit };
  return (
    <>
      {/* The same header as the other Invoices tabs, so the page doesn't jump when you change tabs. */}
      <PageHeader crumbs={[]} title={t.title} />
      <InvoiceSections active="ageing" />
      <ErrorNotice error={query.error} />
      <Panel>
        {query.isPending ? (
          <Loading />
        ) : rows.length === 0 && isMobile ? (
          <EmptyState header={t.noAgeing} />
        ) : isMobile ? (
          // Eight columns do not fit a phone: each client is a row, with what is late said in words.
          <>
            <Figures items={[{ label: t.owedToYou, value: inrFull(rows.reduce((x, r) => x + r.total, 0)) }, { label: head.credit, value: inrFull(rows.reduce((x, r) => x + r.credit, 0)), hide: !rows.some((r) => r.credit > 0) }]} />
            <PhoneRows
              rows={rows.map((r) => {
                const late = r.d15 + r.d30 + r.d45 + r.over45;
                return {
                  key: r.contactId ?? r.clientName,
                  to: r.contactId ? `/app/contacts/${r.contactId}?tab=money` : `/app/invoices?tab=unpaid&q=${encodeURIComponent(r.clientName)}`,
                  title: r.clientName,
                  meta: [r.credit > 0 && t.paidAhead(inrFull(r.credit))],
                  amount: inrFull(r.total),
                  tag: late > 0 ? <span className="text-danger">{t.lateAmount(inrFull(late))}</span> : <span className="muted">{t.toPay}</span>,
                };
              })}
            />
          </>
        ) : (
          <div className="rate-matrix-wrap">
            <table className="budget-table is-aligned is-narrow">
              <thead>
                <tr>
                  <th scope="col">{t.col.client}</th>
                  {cols.map((c) => (
                    <th key={c} scope="col" className="num">
                      {head[c]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.contactId ?? r.clientName}>
                    <th scope="row">
                      <Link to={r.contactId ? `/app/contacts/${r.contactId}?tab=money` : `/app/invoices?tab=unpaid&q=${encodeURIComponent(r.clientName)}`}>{r.clientName}</Link>
                    </th>
                    {cols.map((c) => (
                      <td key={c} className={`num${c === 'total' ? ' strong' : ''}${(c === 'd15' || c === 'd30' || c === 'd45' || c === 'over45') && r[c] > 0 ? ' text-danger' : ''}`}>
                        {r[c] ? inrFull(r[c]) : ''}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <th scope="row" className="strong">{labels.projectMoney.total}</th>
                  {cols.map((c) => {
                    const sum = rows.reduce((x, r) => x + r[c], 0);
                    return <td key={c} className="num strong">{sum || !rows.length ? inrFull(sum) : ''}</td>;
                  })}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}
