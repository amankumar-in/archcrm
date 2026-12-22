import { BranchField, RecordBranch } from '../../components/Branch';
import { MoneyFiles } from '../../components/MoneyFiles';
import { LinkedTo } from '../../components/LinkedTo';
import { ChevronDownIcon } from '../../ui/icons';
import Button, { LinkButton } from '../../ui/Button';
import { DropdownItem, DropdownItemGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import EmptyState from '@atlaskit/empty-state';
import Lozenge from '../../components/Lozenge';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import SectionMessage, { SectionMessageAction } from '@atlaskit/section-message';
import { AsyncSelect } from '@atlaskit/select';
import Textfield from '@atlaskit/textfield';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader, Panel } from '../../components/common';
import { SelectField, TextAreaField, TextField, MoneyField } from '../../components/fields';
import { API_URL } from '../../config';
import { activeWorkspace, api, ApiError } from '../../lib/api';
import { inrShort } from '../../lib/deals';
import { invoiceStatusAppearance, type InvoiceDetail, type InvoiceRow } from '../../lib/invoices';
import { formatDate, formatFullDate } from '../../lib/leads';
import { quoteTotals } from '../../lib/quote-math';
import { inr2, inrSigned } from '../../lib/quotations';
import { labels } from '../../labels';
import { EmailModal } from '../../components/EmailModal';
import { ViewPicker } from '../../components/ViewPicker';
import { ItemTable } from '../../components/ItemTable';
import { HsRecord } from '../../components/HsRecord';
import { Journey } from '../../components/Journey';
import { SendQuote } from '../quotations/SendQuote';
import { ArrowRightIcon } from '../../ui/icons';
import { MenuButton } from '../../components/MenuButton';
import { toast } from '../../components/Toast';
import { DataTable } from '../../components/DataTable';
import { useSession } from '../../session/SessionProvider';
import { useIsMobile } from '../../shell/use-is-mobile';
import { useFirmTypes } from '../auth/fields';
import { DateNoteModal, HistoryPanel, PaidThroughField } from '../purchase/pickers';
import { InvoiceSheet } from './InvoicePrint';
import { AdvancesBanner, ApprovalBanner, EinvoicePanel, InvoiceSections, sharePortal } from './InvoiceMore';

const t = labels.invoices;
const q = labels.quotes;
const num = (s: string) => Number(s.replace(/,/g, '')) || 0;
const todayIst = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
let seq = 0;
const kindLabel = (k: string) => (k === 'tax' ? t.tax : k === 'proforma' ? t.proforma : k === 'retainer' ? t.newRetainer : k === 'debit_note' ? t.debitNote : t.creditNote);

/** Start a new invoice draft and open it. */
export function useCreateInvoice() {
  const navigate = useNavigate();
  return async (body: Record<string, string>) => {
    const res = await api<{ invoice: { id: string } }>('/api/invoices', { method: 'POST', json: body });
    navigate(`/app/invoices/${res.invoice.id}`);
  };
}

export function InvoiceList() {
  const { can } = useSession();
  const isMobile = useIsMobile();
  const [params, setParams] = useSearchParams();
  const queryClient = useQueryClient();
  const tab = params.get('tab') ?? 'all';
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [error] = useState<Error | null>(null);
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
    queryFn: () => api<{ invoices: InvoiceRow[]; summary: { outstanding: number; overdue: number; overdueCount: number; dueToday: number; dueIn30: number; avgDaysToPay: number | null; receivedThisMonth: number } }>(`/api/invoices?${apiQ}`),
    placeholderData: keepPreviousData,
  });
  const rows = list.data?.invoices ?? [];
  const s = list.data?.summary;
  const navigate = useNavigate();
  return (
    <>
      <PageHeader
        crumbs={[{ label: labels.invoices.module, to: '/app/invoices' }]}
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
                  <DropdownItem onClick={() => setNewKind('tax')}>{t.newTax}</DropdownItem>
                  <DropdownItem onClick={() => setNewKind('proforma')}>{t.newProforma}</DropdownItem>
                  <DropdownItem onClick={() => setNewKind('retainer')}>{t.newRetainer}</DropdownItem>
                  <DropdownItem onClick={() => navigate('/app/invoices/recurring/new')}>{t.newRecurring}</DropdownItem>
                </DropdownItemGroup>
              </DropdownMenu>
            )}
          </span>
        }
      />
      <InvoiceSections active="invoices" />
      {s && (
        <div className="kpi-grid">
          <button type="button" className="kpi kpi-button" aria-pressed={tab === 'unpaid'} onClick={() => setParams(new URLSearchParams(tab === 'unpaid' ? {} : { tab: 'unpaid' }), { replace: true })}>
            <span className="kpi-label">{t.kpiOutstanding}</span>
            <span className="kpi-value">{inrShort(s.outstanding)}</span>
            {/* Zoho Books counts only tax invoices as receivables; a proforma is a request, so say so. */}
            <span className="kpi-sub is-flat">{t.kpiOutstandingSub}</span>
          </button>
          <div className="kpi">
            <span className="kpi-label">{t.kpiDueToday}</span>
            <span className={s.dueToday ? 'kpi-value text-warning' : 'kpi-value'}>{inrShort(s.dueToday)}</span>
          </div>
          <div className="kpi">
            <span className="kpi-label">{t.kpiDue30}</span>
            <span className="kpi-value">{inrShort(s.dueIn30)}</span>
          </div>
          <button type="button" className="kpi kpi-button" aria-pressed={tab === 'overdue'} onClick={() => setParams(new URLSearchParams(tab === 'overdue' ? {} : { tab: 'overdue' }), { replace: true })}>
            <span className="kpi-label">{t.kpiOverdue}</span>
            <span className={s.overdue ? 'kpi-value text-danger' : 'kpi-value'}>{inrShort(s.overdue)}</span>
            <span className="kpi-sub is-flat">{t.kpiOverdueCount(s.overdueCount)}</span>
          </button>
          <Link to="/app/invoices/ageing" className="kpi">
            <span className="kpi-label">{t.kpiAvgDays}</span>
            <span className="kpi-value">{t.kpiDays(s.avgDaysToPay)}</span>
            <span className="kpi-sub is-flat">{t.ageing}</span>
          </Link>
        </div>
      )}
      <ErrorNotice error={error ?? list.error} />
      <div className="list-panel">
        {list.isPending && !list.data ? (
          <Loading />
        ) : isMobile ? (
          <>
            <div className="toolbar">
          <ViewPicker label={t.title} views={Object.entries(t.tabs).map(([key, label]) => ({ key, label }))} active={tab} onChange={(k) => setParams(new URLSearchParams(k === 'all' ? {} : { tab: k }), { replace: true })} />
          <div className="toolbar-search">
            <Textfield isCompact aria-label={t.search} placeholder={t.search} value={search} onChange={(e) => setSearch(e.currentTarget.value)} />
          </div>
            </div>
            {rows.length === 0 ? (
              <EmptyState header={t.empty} description={t.emptyBody} />
            ) : (
              <ul className="card-list">
            {rows.map((r) => (
              <li key={r.id} className="lead-card-item">
                <Link to={`/app/invoices/${r.id}`} className="lead-card">
                  <span className="lead-card-top">
                    <span className="lead-card-name">{r.clientName || '—'}</span>
                    <Lozenge appearance={r.overdue ? 'removed' : (invoiceStatusAppearance[r.status] ?? 'default')}>{r.overdue ? t.overdueBy(r.overdueDays ?? 1) : t.status[r.status]}</Lozenge>
                  </span>
                  <span className="lead-card-sub">{[r.number ?? t.draftNumber, kindLabel(r.kind), formatDate(r.invoiceDate)].join(' · ')}</span>
                  <span className="lead-card-meta">
                    <span className="print-strong">{inr2(r.total)}</span>
                    {r.balance > 0 && <span className={r.overdue ? 'text-danger' : undefined}>{`${t.balance} ${inr2(r.balance)}`}</span>}
                    {r.dueDate && r.balance > 0 && <span>{`${t.col.due} ${formatDate(r.dueDate)}`}</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
            )}
          </>
        ) : (
          <DataTable
            id="invoices"
            noun={t.count}
            rows={rows}
            rowKey={(r) => r.id}
            rowHref={(r) => `/app/invoices/${r.id}`}
            exportName="invoices"
            empty={
              tab !== 'all' ? (
                // An empty tab is not a first visit: say what is empty and offer all invoices (Zoho Books).
                <EmptyState header={t.emptyTab(t.tabs[tab] ?? '')} primaryAction={<Button onClick={() => setParams(new URLSearchParams(), { replace: true })}>{t.showAll}</Button>} />
              ) : (
                <EmptyState header={t.empty} description={t.emptyBody} primaryAction={<LinkButton href="/app/projects">{labels.emptyFlow.goProjects}</LinkButton>} />
              )
            }
            toolbar={
              <>
          <ViewPicker label={t.title} views={Object.entries(t.tabs).map(([key, label]) => ({ key, label }))} active={tab} onChange={(k) => setParams(new URLSearchParams(k === 'all' ? {} : { tab: k }), { replace: true })} />
          <div className="toolbar-search">
            <Textfield isCompact aria-label={t.search} placeholder={t.search} value={search} onChange={(e) => setSearch(e.currentTarget.value)} />
          </div>
              </>
            }
            columns={[
              {
                key: 'number',
                label: t.col.number,
                fixed: true,
                value: (r) => r.number ?? t.draftNumber,
                render: (r) => (
                  <>
                    <Link to={`/app/invoices/${r.id}`} className="cell-main" onClick={(e) => e.stopPropagation()}>{r.number ?? t.draftNoNumber}</Link>
                    <span className="cell-sub">{r.viewedAt ? `${kindLabel(r.kind)} · ${t.viewed}` : kindLabel(r.kind)}</span>
                  </>
                ),
              },
              { key: 'kind', label: t.col.kind, hidden: true, value: (r) => kindLabel(r.kind), filter: [t.kinds.tax, t.kinds.proforma, t.kinds.credit_note, t.kinds.debit_note].map((v) => ({ value: v, label: v })), render: (r) => kindLabel(r.kind) },
              { tabletHidden: true, key: 'date', label: t.col.date, value: (r) => r.invoiceDate, filter: 'date', render: (r) => formatDate(r.invoiceDate) },
              { key: 'client', label: t.col.client, value: (r) => r.clientName, render: (r) => r.clientName },
              { secondary: true, key: 'project', label: t.col.project, value: (r) => r.projectName, filter: [...new Set(rows.map((r) => r.projectName).filter(Boolean))].map((n) => ({ value: n!, label: n! })), render: (r) => <LinkedTo record={r} /> },
              { secondary: true, key: 'due', label: t.col.due, value: (r) => r.dueDate, filter: 'date', render: (r) => <span className={r.overdue ? 'text-danger' : undefined}>{r.dueDate ? formatDate(r.dueDate) : '—'}</span> },
              { key: 'amount', label: t.col.amount, align: 'end', value: (r) => (r.kind === 'credit_note' ? -r.total : r.total), filter: 'number', render: (r) => (r.kind === 'credit_note' ? `− ${inr2(r.total)}` : inr2(r.total)) },
              { key: 'balance', label: t.col.balance, align: 'end', value: (r) => r.balance, filter: 'number', render: (r) => (r.balance ? inr2(r.balance) : '—') },
              { key: 'status', label: t.col.status, value: (r) => (r.overdue ? t.overdue : t.status[r.status]), filter: [...Object.values(t.status), t.overdue].map((v) => ({ value: v, label: v })), render: (r) => <Lozenge appearance={r.overdue ? 'removed' : (invoiceStatusAppearance[r.status] ?? 'default')}>{r.overdue ? t.overdueBy(r.overdueDays ?? 1) : t.status[r.status]}</Lozenge> },
            ]}
            rowActions={(r) => (r.status !== 'draft' ? <LinkButton spacing="compact" appearance="subtle" href={`/app/invoices/${r.id}/print`}>{t.print}</LinkButton> : null)}
            bulk={
              can('invoices.delete')
                ? [
                    {
                      label: t.deleteDrafts,
                      confirm: t.deleteDraftsTitle,
                      run: async (list: InvoiceRow[]) => {
                        for (const r of list.filter((x) => x.status === 'draft')) await api(`/api/invoices/${r.id}`, { method: 'DELETE' });
                        await queryClient.invalidateQueries({ queryKey: ['invoices'] });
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
      { label: t.newFromProject, options: projects.projects.map((p) => ({ type: 'project' as const, value: p.id, label: `${p.name} · ${p.clientName}` })) },
      { label: t.newFromContact, options: contacts.contacts.map((c) => ({ type: 'contact' as const, value: c.id, label: [c.company ? `${c.company} (${c.name})` : c.name, c.phone].filter(Boolean).join(' · ') })) },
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
          {kind === 'retainer' && <p className="muted">{t.retainerHint}</p>}
          <div className="field">
            <label htmlFor="ni-pick" className="field-legend">
              {t.newWho}
            </label>
            <AsyncSelect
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
          <p>{t.exportBody}</p>
          <div className="form-grid">
            <TextField id="ex-from" label={t.from} type="date" value={from} onChange={setFrom} />
            <TextField id="ex-to" label={t.to} type="date" value={to} onChange={setTo} />
            <BranchField id="ex-branch" value={branch} onChange={setBranch} placeholder={labels.branches.all} clearable />
          </div>
          {can('costs.view') && <p className="muted">{t.tallyBody}</p>}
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
  if (!query.data) return <ErrorNotice error={query.error} />;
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
  const inv = data.invoice;
  const [editIssued, setEditIssued] = useState(false);
  const isMobile = useIsMobile();
  const isDraft = inv.status === 'draft';
  // Issued invoices can be edited too (Zoho's Edit on every state); void, written-off and held ones cannot.
  const canEditIssued = !isDraft && !['void', 'written_off', 'pending_approval'].includes(inv.status) && can('invoices.edit');
  const editable = (isDraft || editIssued) && can('invoices.edit');
  const gstOptions = (data.firm.gstRates ?? [0, 5, 18, 40]).map((g) => ({ key: String(g), label: `${g}%` }));
  const [h, setH] = useState({
    projectId: inv.projectId ?? null,
    projectLabel: data.project?.name ?? '',
    clientName: inv.clientName,
    clientAddress: inv.clientAddress ?? '',
    clientPhone: inv.clientPhone ?? '',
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
    data.items.map((i) => ({ key: `i${++seq}`, description: i.description, hsnSac: i.hsnSac ?? '', unit: i.unit, quantity: String(Number(i.quantity)), rate: String(Number(i.rate)), discountPercent: Number(i.discountPercent) ? String(Number(i.discountPercent)) : '', gstRate: String(Number(i.gstRate)) })),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);
  // Home's "Record payment" opens the invoice with the payment window already up (?pay=1).
  const [modal, setModal] = useState<'issue' | 'void' | 'pay' | 'delete' | 'remove' | 'writeoff' | 'expected' | 'email' | null>(() => (afterSave.id === data.invoice.id && afterSave.open === 'issue' && data.invoice.status === 'draft' ? 'issue' : new URLSearchParams(window.location.search).get('pay') && data.invoice.status !== 'draft' ? 'pay' : null));
  const [removeId, setRemoveId] = useState<string | null>(null);
  const items = rows.map((r) => ({ quantity: num(r.quantity), rate: num(r.rate), discountPercent: num(r.discountPercent), gstRate: num(r.gstRate) }));
  const totals = quoteTotals(items, data.firm.state, h.placeOfSupply || null);
  // While an issued invoice is being edited, the balance follows the new total.
  const balanceNow = editable && !isDraft ? Math.max(0, Math.round((totals.total - data.paid - data.credited) * 100) / 100) : data.balance;
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['invoices'] });
    // Money on an invoice changes the job's strip and its project.
    void queryClient.invalidateQueries({ queryKey: ['journey'] });
    void queryClient.invalidateQueries({ queryKey: ['project'] });
  };
  const title = inv.number ?? `${kindLabel(inv.kind)} · ${t.draftNumber}`;
  const termDays = h.dueDate ? Math.round((Date.parse(h.dueDate) - Date.parse(h.invoiceDate)) / 86_400_000) : null;
  const termKey = termDays !== null && String(termDays) in t.termOptions ? String(termDays) : null;

  /** Take the client's details from a project or a contact. */
  const fillClient = async (q: string, extra: Partial<typeof h>) => {
    try {
      const { client: c } = await api<{ client: { clientName?: string; clientPhone?: string | null; clientEmail?: string | null; clientGstin?: string | null; clientAddress?: string | null; placeOfSupply?: string | null } }>(`/api/invoices/client-details?${q}`);
      setH((cur) => ({
        ...cur,
        ...extra,
        clientName: c.clientName ?? cur.clientName,
        clientPhone: c.clientPhone ?? cur.clientPhone,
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
            .map((r) => ({ description: r.description, hsnSac: r.hsnSac || null, unit: r.unit, quantity: num(r.quantity), rate: num(r.rate), discountPercent: num(r.discountPercent), gstRate: num(r.gstRate) })),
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
        textMsg = message ? `${message.trim()} ${window.location.origin}/inv/${r.token}` : t.reminderDue(firm, r.number ?? '', inr2(r.balance), r.dueDate ? formatFullDate(r.dueDate) : '', r.daysLate, `${window.location.origin}/inv/${r.token}`);
      } else {
        const c = await clientLink();
        phone = c.phone;
        textMsg = t.shareText(firm, inv.number ?? '', inr2(Number(inv.total)), inv.dueDate ? formatFullDate(inv.dueDate) : '', c.link);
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
  const iv = labels.invoiceView;
  const [sending, setSendingState] = useState(() => afterSave.id === data.invoice.id && afterSave.open === 'send' && data.invoice.status === 'draft');
  const setSending = (on: boolean) => {
    if (!on) afterSave.open = '';
    setSendingState(on);
  };
  /** Save, then open the window that was asked for, whether or not the editor restarts in between. */
  const saveThen = (what: 'send' | 'issue') => {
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
  const [reminding, setReminding] = useState(false);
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
          const target = `https://wa.me/${c.phone ? c.phone.replace(/\D/g, '') : ''}?text=${encodeURIComponent(`${message.trim()} ${c.link}`.trim())}`;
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
  // Money is collected on tax invoices, debit notes and retainers.
  const payableKind = inv.kind === 'tax' || inv.kind === 'debit_note';
  const open = (payableKind || inv.kind === 'retainer') && (inv.status === 'issued' || inv.status === 'partly_paid');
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
              <Lozenge appearance={data.overdue ? 'removed' : (invoiceStatusAppearance[inv.status] ?? 'default')}>{data.overdue ? (overdueDays > 0 ? iv.overdueBy(overdueDays) : t.overdue) : t.status[inv.status]}</Lozenge>
            </span>
            <span className="hs-sub">
              {[inv.number ? kindLabel(inv.kind) : null, h.clientName].filter(Boolean).join(' · ')}
              {data.project && (
                <>
                  {' · '}
                  <Link className="lk" to={`/app/projects/${data.project.id}/money`}>{data.project.name}</Link>
                </>
              )}
              {` · ${[
                inr2(editable ? totals.total : Number(inv.total)),
                payableKind && inv.status !== 'draft' && inv.status !== 'void' ? `${t.balanceLine(inr2(data.paid), inr2(balanceNow))}${data.credited ? ` · ${t.creditsApplied} ${inr2(data.credited)}` : ''}` : null,
              ]
                .filter(Boolean)
                .join(' · ')}`}
            </span>
          </>
        }
        strip={<Journey from="invoice" id={inv.id} here="paid" />}
        lead={
          payableKind && !editIssued && open ? (
            <section className={`card whats-next ${overdueDays > 0 ? 'card-late' : 'card-next'}`}>
              <span className={overdueDays > 0 ? 'ic ic-late' : 'ic'} aria-hidden="true"><ArrowRightIcon label="" /></span>
              <span className="item-main">
                <span className="item-title">{labels.next.title}</span>
                <span className="item-detail">
                  {overdueDays > 0 ? t.nextOverdue(overdueDays, inr2(data.balance)) : inv.status === 'partly_paid' ? t.nextPartly(inr2(data.balance)) : t.nextSent(inr2(data.balance))}
                  {inv.viewedAt && ` ${t.viewedOn(formatFullDate(inv.viewedAt.slice(0, 10)))}`}
                </span>
              </span>
              <span className="item-acts">
                <Button onClick={() => setReminding(true)}>{t.remind}</Button>
                {can('invoices.edit') && <Button onClick={() => setModal('expected')}>{t.expectedPayment}</Button>}
              </span>
            </section>
          ) : null
        }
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
              canEditIssued && !isMobile && <Button onClick={() => setEditIssued(true)}>{labels.common.edit}</Button>
            )}
            {inv.status !== 'draft' && !isMobile && <LinkButton href={`/app/invoices/${inv.id}/print`}>{t.print}</LinkButton>}
            {inv.status !== 'draft' && inv.status !== 'void' && (
              <MenuButton
                label={labels.quoteX.send}
                items={[
                  { label: t.share, onClick: () => void whatsapp(false) },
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
              if (isMobile && inv.status !== 'draft') more.push({ key: 'print', label: t.print, run: () => navigate(`/app/invoices/${inv.id}/print`) });
              if (inv.kind === 'tax' && inv.status !== 'draft' && inv.status !== 'void' && can('invoices.create') && data.balance > 0)
                more.push({
                  key: 'credit',
                  label: t.newCreditNote,
                  run: () =>
                    void act(async () => {
                      const res = await api<{ invoice: { id: string } }>(`/api/invoices/${inv.id}/credit-note`, { method: 'POST' });
                      navigate(`/app/invoices/${res.invoice.id}`);
                    }),
                });
              if (inv.kind === 'tax' && inv.status !== 'draft' && inv.status !== 'void' && can('invoices.create'))
                more.push({
                  key: 'debit',
                  label: t.newDebitNote,
                  run: () =>
                    void act(async () => {
                      const res = await api<{ invoice: { id: string } }>(`/api/invoices/${inv.id}/debit-note`, { method: 'POST' });
                      navigate(`/app/invoices/${res.invoice.id}`);
                    }),
                });
              if (open && can('invoices.edit')) more.push({ key: 'writeoff', label: t.writeOff, run: () => setModal('writeoff') });
              if (inv.status === 'written_off' && can('invoices.edit')) more.push({ key: 'unwrite', label: t.cancelWriteOff, run: () => void act(() => api(`/api/invoices/${inv.id}/write-off`, { method: 'POST', json: { cancel: true } })) });
              if (inv.kind !== 'credit_note' && inv.kind !== 'debit_note' && can('invoices.create'))
                more.push({
                  key: 'clone',
                  label: t.clone,
                  run: () =>
                    void act(async () => {
                      const res = await api<{ invoice: { id: string } }>(`/api/invoices/${inv.id}/clone`, { method: 'POST' });
                      navigate(`/app/invoices/${res.invoice.id}`);
                    }),
                });
              if (inv.status !== 'draft' && inv.status !== 'void' && data.paid === 0 && can('invoices.edit')) more.push({ key: 'void', label: t.void, run: () => setModal('void') });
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
            {open && !editIssued && !(isMobile && payableKind) && can('invoices.edit') && (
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
                    const res = await api<{ invoice: { id: string } }>(`/api/invoices/${inv.id}/convert`, { method: 'POST' });
                    navigate(`/app/invoices/${res.invoice.id}`);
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
      {editIssued && (
        <SectionMessage appearance="information">
          <p>{t.editIssuedNote}</p>
        </SectionMessage>
      )}
      {open && (data.projectBilling?.unapplied ?? 0) > 0 && can('invoices.edit') && (
        <div className="next-strip next-strip-good" role="status">
          <span className="next-strip-text">{t.creditsAvailable(inr2(data.projectBilling!.unapplied))}</span>
          <Button spacing="compact" appearance="primary" onClick={() => void act(() => api(`/api/invoices/${inv.id}/apply-payments`, { method: 'POST' }))}>{t.applyCredits}</Button>
        </div>
      )}
      {inv.status === 'written_off' && inv.writeOffAmount != null && (
        <SectionMessage appearance="discovery">
          <p>{t.writtenOff(inr2(Number(inv.writeOffAmount)), inv.writtenOffOn ? formatFullDate(inv.writtenOffOn) : '', inv.writeOffReason ?? '')}</p>
        </SectionMessage>
      )}
      {editable && (data.unbilledExpenses ?? []).length > 0 && can('invoices.edit') && (
        <SectionMessage
          appearance="information"
          title={t.unbilledTitle(data.unbilledExpenses!.length)}
          actions={[<SectionMessageAction key="add" onClick={() => void act(() => api(`/api/invoices/${inv.id}/add-expenses`, { method: 'POST', json: { ids: data.unbilledExpenses!.map((e) => e.id) } }))}>{t.addExpenses}</SectionMessageAction>]}
        >
          <p>{t.unbilledBody}</p>
          <ul className="plain-list">
            {data.unbilledExpenses!.map((e) => (
              <li key={e.id}>{`${formatDate(e.date)} · ${e.description} · ${inr2(e.amount)}`}</li>
            ))}
          </ul>
        </SectionMessage>
      )}
      {inv.kind === 'proforma' && (
        <SectionMessage appearance="information">
          <p>{t.proformaNote}</p>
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
      {inv.milestoneId && editable && <p className="t-detail">{t.fromMilestone}</p>}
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
      {(inv.kind === 'credit_note' || inv.kind === 'debit_note') && editable && (
        <SectionMessage appearance="information">
          <p>{inv.kind === 'debit_note' ? t.debitNoteNote : t.creditNoteNote}</p>
        </SectionMessage>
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
                <div className="po-row2">
                  <div className="field">
                    <label htmlFor="in-contact" className="field-legend">
                      {t.pickClient}
                    </label>
                  <AsyncSelect
                    inputId="in-contact"
                    cacheOptions
                    defaultOptions
                    isClearable
                    placeholder={t.pickClientHint}
                    loadOptions={async (s: string) => {
                      const res = await api<{ contacts: Array<{ id: string; name: string; company: string | null; phone: string | null }> }>(`/api/contacts?pageSize=20&q=${encodeURIComponent(s)}`);
                      return res.contacts.map((c) => ({ value: c.id, label: [c.company ? `${c.company} (${c.name})` : c.name, c.phone].filter(Boolean).join(' · ') }));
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
                  </div>
                  <div className="field">
                    <label htmlFor="in-project" className="field-legend">
                      {t.project}
                    </label>
                    <AsyncSelect
                      inputId="in-project"
                      cacheOptions
                      defaultOptions
                      isClearable
                      isDisabled={!editable}
                      placeholder={t.projectPick}
                      loadOptions={async (s: string) => {
                        const res = await api<{ projects: Array<{ id: string; name: string; clientName: string }> }>(`/api/projects?q=${encodeURIComponent(s)}`);
                        return res.projects.map((x) => ({ value: x.id, label: `${x.name} · ${x.clientName}` }));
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
                    <TextField id="in-date" label={inv.kind === 'debit_note' ? t.debitDate : t.creditDate} type="date" value={h.invoiceDate} onChange={(invoiceDate) => setH({ ...h, invoiceDate })} />
                    <SelectField id="in-reason" label={t.creditReason} required options={Object.entries(inv.kind === 'debit_note' ? t.debitReasons : t.creditReasons).map(([key, label]) => ({ key, label }))} value={h.creditReason || null} onChange={(v) => setH({ ...h, creditReason: v ?? '' })} error={errors.creditReason} />
                  </div>
                ) : (
                <div className="form-grid">
                  <TextField id="in-date" label={t.invoiceDate} type="date" value={h.invoiceDate} onChange={(invoiceDate) => setH({ ...h, invoiceDate, dueDate: termKey ? addDays(invoiceDate, Number(termKey)) : h.dueDate })} />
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
                  <details className="fold">
                    <summary>
                      <span className="fold-title">{labels.quoteEdit.address}</span>
                      <span className="fill">{[h.clientAddress.split('\n')[0], h.clientGstin, states.find((x) => x.key === h.placeOfSupply)?.label].filter(Boolean).join(' · ') || labels.quoteEdit.addressEmpty}</span>
                      <ChevronDownIcon label="" size="small" color="currentColor" />
                    </summary>
                    <div className="po-row2">
                      <TextAreaField id="in-addr" label={t.clientAddress} value={h.clientAddress} onChange={(clientAddress) => setH({ ...h, clientAddress })} rows={2} />
                      <div className="vstack">
                        <TextField id="in-gstin" label={t.clientGstin} value={h.clientGstin} onChange={(clientGstin) => setH({ ...h, clientGstin })} error={errors.clientGstin} />
                  <SelectField
                    id="in-pos"
                    label={t.placeOfSupply}
                    options={states}
                    value={h.placeOfSupply || null}
                    onChange={(v) => setH({ ...h, placeOfSupply: v ?? '' })}
                    hint={h.placeOfSupply && data.firm.state && h.placeOfSupply !== data.firm.state ? q.posOtherState(states.find((x) => x.key === h.placeOfSupply)?.label ?? h.placeOfSupply) : t.placeHint}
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
                    newRow={(patch) => ({ key: `i${++seq}`, description: '', hsnSac: '', unit: 'nos', quantity: '1', rate: '', discountPercent: '', gstRate: '18', ...patch })}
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
                    <dt>{q.roundOff}</dt>
                    <dd>{inrSigned(totals.roundOff)}</dd>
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
                      <span className="fill">{h.notes.split('\n')[0] || iv.notesEmpty}</span>
                      <ChevronDownIcon label="" size="small" color="currentColor" />
                    </summary>
                    <TextAreaField id="in-notes" label={t.notes} value={h.notes} onChange={(notes) => setH({ ...h, notes })} rows={2} />
                  </details>
                  <details className="fold">
                    <summary>
                      <span className="fold-title">{t.termsText}</span>
                      <span className="fill">{h.terms.split('\n')[0] || iv.notesEmpty}</span>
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
            <dl className="details quote-totals">
              <dt>{q.taxable}</dt>
              <dd>{inr2(editable ? totals.taxable : Number(inv.taxable))}</dd>
              {(editable ? totals.interState : data.interState) ? (
                <>
                  <dt>{q.igst}</dt>
                  <dd>{inr2(editable ? totals.igst : Number(inv.igst))}</dd>
                </>
              ) : (
                <>
                  <dt>{q.cgst}</dt>
                  <dd>{inr2(editable ? totals.cgst : Number(inv.cgst))}</dd>
                  <dt>{q.sgst}</dt>
                  <dd>{inr2(editable ? totals.sgst : Number(inv.sgst))}</dd>
                </>
              )}
              <dt>{q.roundOff}</dt>
              <dd>{inrSigned(editable ? totals.roundOff : Number(inv.roundOff))}</dd>
              <dt className="quote-grand">{q.total}</dt>
              <dd className="quote-grand">{inr2(editable ? totals.total : Number(inv.total))}</dd>
              {payableKind && inv.status !== 'draft' && (
                <>
                  <dt>{t.paid}</dt>
                  <dd>{inr2(data.paid)}</dd>
                  {data.credited > 0 && (
                    <>
                      <dt>{t.creditsApplied}</dt>
                      <dd>{inr2(data.credited)}</dd>
                    </>
                  )}
                  <dt className="quote-grand">{t.balance}</dt>
                  <dd className={data.overdue ? 'quote-grand text-danger' : 'quote-grand'}>{inr2(balanceNow)}</dd>
                </>
              )}
            </dl>
            <dl className="side-kv">
              <dt>{t.col.client}</dt>
              <dd>{inv.contactId ? <Link className="lk" to={`/app/contacts/${inv.contactId}`}>{h.clientName}</Link> : h.clientName}</dd>
              {inv.clientGstin && (
                <>
                  <dt>GSTIN</dt>
                  <dd>{inv.clientGstin}</dd>
                </>
              )}
              <RecordBranch kind="invoice" id={inv.id} value={inv.branchId} canEdit={editable} />
              <dt>{t.col.date}</dt>
              <dd>{formatFullDate(inv.invoiceDate)}</dd>
              {inv.dueDate && (
                <>
                  <dt>{t.col.due}</dt>
                  <dd>{formatFullDate(inv.dueDate)}</dd>
                </>
              )}
            </dl>
          </Panel>
          {payableKind && inv.status !== 'draft' && (
            <Panel title={t.payments}>
              {data.payments.length === 0 ? (
                <p className="muted">{t.noPayments}</p>
              ) : (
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
                        <Button
                          appearance="subtle"
                          spacing="compact"
                          onClick={() => {
                            setRemoveId(p.id);
                            setModal('remove');
                          }}
                        >
                          {t.removePayment}
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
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
          title={iv.sendTitle(kindLabel(inv.kind), h.clientName)}
          initialMessage={iv.message(workspace?.legalName || workspace?.name || '', inr2(totals.total), h.dueDate ? formatFullDate(h.dueDate) : '')}
          lockNote={iv.lockNote}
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
      {reminding && (
        <SendQuote
          whatsappOnly
          title={iv.remindTitle(inv.number ?? '', h.clientName)}
          initialMessage={t.reminderDue(workspace?.legalName || workspace?.name || '', inv.number ?? '', inr2(data.balance), inv.dueDate ? formatFullDate(inv.dueDate) : '', overdueDays, '').trim()}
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
            <Button appearance="primary" onClick={() => void act(() => api(`/api/invoices/${inv.id}/issue`, { method: 'POST' }))}>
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
            <p>{modal === 'delete' ? t.deleteDraftBody : t.removePaymentBody}</p>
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
                  : void act(() => api(`/api/invoices/${inv.id}/payments/${removeId}`, { method: 'DELETE' }))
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
          message={t.invoiceMessage(inv.clientName, inv.number ?? '')}
          note={t.invoiceEmailNote}
          onClose={() => setModal(null)}
          onDone={refresh}
        />
      )}
      {modal === 'void' && <VoidModal id={inv.id} onDone={() => act(async () => undefined)} onClose={() => setModal(null)} />}
      {modal === 'pay' && <PaymentModal data={data} onDone={() => act(async () => undefined)} onClose={() => setModal(null)} />}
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

function VoidModal({ id, onDone, onClose }: { id: string; onDone: () => void; onClose: () => void }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState<Error | null>(null);
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{t.voidTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <p>{t.voidBody}</p>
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
          {t.void}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

export type ReceiptValues = { amount: string; tds: string; bankCharges: string; receivedOn: string; mode: string; reference: string; depositTo: string };

/**
 * Record or edit a payment received. As in Zoho, the amount is what reached the bank and never changes on its own;
 * TDS the client deducted and bank charges are added on top, and the line below shows what goes on the invoice.
 */
export function PaymentModal({ data, initial, due, url, method = 'POST', title, onDone, onClose }: { data?: InvoiceDetail; initial?: ReceiptValues; due?: number; url?: string; method?: 'POST' | 'PUT'; title?: string; onDone: () => void; onClose: () => void }) {
  const balance = due ?? data?.balance ?? 0;
  const [v, setV] = useState<ReceiptValues>(initial ?? { amount: String(balance), tds: '', bankCharges: '', receivedOn: todayIst(), mode: 'upi', reference: '', depositTo: '' });
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);
  const applied = Math.round((num(v.amount) + num(v.tds) + num(v.bankCharges)) * 100) / 100;
  const left = Math.round((balance - applied) * 100) / 100;
  return (
    <ModalDialog onClose={onClose} width="medium">
      <ModalHeader>
        <ModalTitle>{title ?? t.paymentTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <div className="form-grid form-grid-pair">
            <MoneyField id="pay-amount" label={t.amount} required value={v.amount} onChange={(amount) => setV({ ...v, amount })} />
            <TextField id="pay-date" label={t.receivedOn} type="date" value={v.receivedOn} onChange={(receivedOn) => setV({ ...v, receivedOn })} />
          </div>
          {balance > 0 && !initial && (
            <div className="lchips" role="group" aria-label={t.amount}>
              <button type="button" className="lchip" aria-pressed={num(v.amount) === balance} onClick={() => setV({ ...v, amount: String(balance) })}>{labels.invoiceView.fullBalance}</button>
              <button type="button" className="lchip" aria-pressed={num(v.amount) !== balance} onClick={() => { setV({ ...v, amount: '' }); document.getElementById('pay-amount')?.focus(); }}>{labels.invoiceView.part}</button>
            </div>
          )}
          <div className="form-grid form-grid-pair">
            <SelectField id="pay-mode" label={t.mode} options={Object.entries(t.modes).map(([key, label]) => ({ key, label }))} value={v.mode} onChange={(mode) => setV({ ...v, mode: mode ?? 'upi' })} />
            <TextField id="pay-ref" label={t.reference} value={v.reference} onChange={(reference) => setV({ ...v, reference })} />
          </div>
          <p className={left < -0.005 ? 'pay-summary pay-summary-over' : 'pay-summary'} aria-live="polite">
            {t.paySummary(inr2(applied), left < -0.005 ? t.payOver(inr2(-left)) : t.payLeft(inr2(Math.max(0, left))))}
          </p>
          <div className="folds">
            <details className="fold" open={Boolean(num(v.tds) || num(v.bankCharges))}>
              <summary>
                <span className="fold-title">{labels.invoiceView.lessPaid}</span>
                <span className="fill">{labels.invoiceView.lessPaidEmpty}</span>
                <ChevronDownIcon label="" size="small" color="currentColor" />
              </summary>
              <div className="form-grid form-grid-pair">
                <TextField id="pay-tds" label={t.tds} inputMode="decimal" value={v.tds} onChange={(tds) => setV({ ...v, tds })} hint={t.tdsHint} />
                <TextField id="pay-charges" label={t.bankCharges} inputMode="decimal" value={v.bankCharges} onChange={(bankCharges) => setV({ ...v, bankCharges })} hint={t.bankChargesHint} />
              </div>
            </details>
            <details className="fold" open={Boolean(v.depositTo)}>
              <summary>
                <span className="fold-title">{labels.invoiceView.depositFold}</span>
                <span className="fill">{v.depositTo}</span>
                <ChevronDownIcon label="" size="small" color="currentColor" />
              </summary>
              <PaidThroughField id="pay-deposit" value={v.depositTo} onChange={(depositTo) => setV({ ...v, depositTo })} options={['Bank account', 'Cash', 'UPI']} label={t.depositTo} hint={null} />
            </details>
          </div>
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>
          {labels.common.cancel}
        </Button>
        <Button
          appearance="primary"
          isLoading={saving}
          isDisabled={left < -0.005}
          onClick={async () => {
            setSaving(true);
            try {
              await api(url ?? `/api/invoices/${data!.invoice.id}/payments`, { method, json: { amount: num(v.amount), tds: num(v.tds), bankCharges: num(v.bankCharges), depositTo: v.depositTo || null, receivedOn: v.receivedOn, mode: v.mode, reference: v.reference || null } });
              onDone();
            } catch (e) {
              setError(e as Error);
            } finally {
              setSaving(false);
            }
          }}
        >
          {labels.invoiceView.savePayment}
        </Button>
      </ModalFooter>
    </ModalDialog>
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
  const q = useQuery({ queryKey: ['invoice-ageing'], queryFn: () => api<{ rows: Array<{ clientName: string; current: number; d15: number; d30: number; d45: number; over45: number; total: number; credit: number; net: number }> }>('/api/invoices/ageing') });
  const rows = q.data?.rows ?? [];
  const cols = ['current', 'd15', 'd30', 'd45', 'over45', 'total', 'credit', 'net'] as const;
  const head: Record<(typeof cols)[number], string> = { ...t.ageCols, credit: t.colCredit, net: t.colNet };
  return (
    <>
      {/* The same header as the other Invoices tabs, so the page doesn't jump when you change tabs. */}
      <PageHeader crumbs={[{ label: labels.invoices.module, to: '/app/invoices' }]} title={t.title} description={t.ageingIntro} />
      <InvoiceSections active="ageing" />
      <ErrorNotice error={q.error} />
      <Panel>
        {q.isPending ? (
          <Loading />
        ) : (
          // Zoho Books always shows the ageing buckets, even when nothing is owed.
          <div className="rate-matrix-wrap">
            <table className="budget-table">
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
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={cols.length + 1} className="muted">{t.noAgeing}</td>
                  </tr>
                )}
                {rows.map((r) => (
                  <tr key={r.clientName}>
                    <th scope="row">
                      <Link to={`/app/invoices?tab=unpaid&q=${encodeURIComponent(r.clientName)}`}>{r.clientName}</Link>
                    </th>
                    {cols.map((c) => (
                      <td key={c} className={`num${c === 'net' ? ' strong' : ''}${(c === 'd45' || c === 'over45') && r[c] > 0 ? ' text-danger' : ''}`}>
                        {r[c] ? inr2(r[c]) : '—'}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <th scope="row" className="strong">{t.ageCols.total}</th>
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
