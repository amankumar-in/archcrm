import { placeText } from '../../lib/map';
import { Counter } from '../../ui/Counter';
import { nowIst } from '../purchase/pickers';
import { ListSearch } from '../../components/ListSearch';
import { Card } from '../../ui/Card';
import { FilePick } from '../../components/FilePick';
import { RecordBranch } from '../../components/Branch';
import { ProjectWarranty } from './ProjectWarranty';
import { PunchList, useSnags } from './Snags';
import { RelatedCustomRecords } from '../custom/CustomRecords';
import { LabourTab, MaterialsTab } from './SiteOps';
import { LayoutCards } from '../../components/LayoutCards';
import { Checkbox } from '@atlaskit/checkbox';
import Button, { IconButton, LinkButton } from '../../ui/Button';
import EmptyState from '@atlaskit/empty-state';
import Lozenge from '../../components/Lozenge';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import SectionMessage from '@atlaskit/section-message';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader, Panel, useConfirm } from '../../components/common';
import { MoneyField, SelectField, TextAreaField, TextField } from '../../components/fields';
import { api, ApiError } from '../../lib/api';
import { formatDate, formatFullDate, formatPhone, whatsappUrl } from '../../lib/leads';
import { HsRecord } from '../../components/HsRecord';
import { Initials } from '../../components/Initials';
import { CameraIcon, EditIcon, PhoneIcon, WhatsappIcon, AddIcon } from '../../ui/icons';
import { emptyPayment, PaymentWindow, type PaymentValues } from '../../components/PaymentWindow';
import { RefundModal } from '../invoices/InvoiceMore';
import { SendQuote } from '../quotations/SendQuote';
import { Journey } from '../../components/Journey';
import { CreatePanel, useMarkDirty } from '../../components/CreatePanel';
import { MenuButton } from '../../components/MenuButton';
import { Photo } from '../../components/Photo';
import { ChevronDownIcon } from '../../ui/icons';
import { BookVisit } from '../visits/BookVisit';
import { ClientSearch, type ClientChoice } from '../visits/ClientSearch';
import { Measurements } from '../visits/Measurements';
import {
  photoUrl,
  uploadPhoto,
  projectNumber,
  projectState,
  useProjectOptions,
  type ProjectDetail,
  type ProjectRow,
  type Refund,
  type Report,
  type Stage,
} from '../../lib/projects';
import { PersonField } from '../../components/People';
import { useFirmTypes } from '../auth/fields';
import { labels } from '../../labels';
import { useFirmKind } from '../../lib/firm-kind';
import { useNewQuote } from '../../lib/quotations';
import { Activity, type Closeout, Overview, ProjectTiles, Quotes, StageList, Visits, ProjectCosts } from './ProjectHub';
import { StageModal } from './StageModal';
import { Upcoming } from '../../components/Upcoming';
import { SummaryCard } from '../../components/SummaryCard';
import { mediaSrc, ProjectGallery } from '../../components/media/Gallery';
import { TaskBoardPage } from '../tasks/TaskBoard';
import { Budget, ChangeOrders, Rfis, Selections, Timeline, useClientLink, useProjectTools } from './ProjectTools';
import { toast } from '../../components/Toast';
import { ViewPicker, ViewSwitch } from '../../components/ViewPicker';
import { useIsMobile } from '../../shell/use-is-mobile';
import { MapPlace } from '../../components/MapPlace';
import { useSession } from '../../session/SessionProvider';
import { ProjectPurchase } from '../purchase/PurchasePages';
import { useCreateInvoice } from '../invoices/InvoicePages';
import { LeadDesign } from '../leads/LeadDesign';
import { PaymentRecorded, receiptNumber, receiptPath } from './PaymentRecorded';
import type { InvoiceRow } from '../../lib/invoices';
import { invoiceState } from '../../lib/invoices';
import { RecordDocuments, UploadModal } from '../documents/DocumentsPages';
import { DataTable } from '../../components/DataTable';
import { MoreActions } from '../../components/Record';

const t = labels.projects;
const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const statusOptions = Object.entries(t.status).map(([key, label]) => ({ key, label }));

/** The project's one tag. */
function ProjectTag({ p, running }: { p: Parameters<typeof projectState>[0]; running?: boolean }) {
  const state = projectState(p, running);
  return <Lozenge appearance={state.tone}>{state.label}</Lozenge>;
}

export function ProjectsList() {
  const [params, setParams] = useSearchParams();
  const { can } = useSession();
  const [search, setSearch] = useState(params.get('q') ?? '');
  const status = params.get('status') ?? 'active';
  const query = useQuery({
    queryKey: ['projects', status, params.get('q') ?? ''],
    queryFn: () => api<{ projects: ProjectRow[] }>(`/api/projects?status=${status === 'all' ? '' : status}&q=${encodeURIComponent(params.get('q') ?? '')}`),
    placeholderData: keepPreviousData,
  });
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };
  const tabs = [
    { key: 'active', label: t.active! },
    { key: 'completed', label: t.status.completed! },
    { key: 'all', label: t.all! },
  ];
  const projects = query.data?.projects ?? [];
  const seg = (
    <ViewSwitch label={t.title} views={tabs} active={status} onChange={(k) => set('status', k === 'active' ? '' : k)} />
  );
  const searchBox = (
    <ListSearch aria-label={t.search} placeholder={t.search} value={search} onChange={(e) => setSearch(e.currentTarget.value)} onBlur={() => set('q', search.trim())} onKeyDown={(e) => e.key === 'Enter' && set('q', search.trim())} />
  );
  const empty = status === 'all' && !search ? <EmptyState header={t.empty} description={t.emptyBody} /> : <EmptyState header={search ? t.noMatch : t.noneIn(tabs.find((x) => x.key === status)?.label ?? '')} />;
  const statusFilter = Object.values(t.status).map((v) => ({ value: v, label: v }));
  return (
    <>
      <PageHeader crumbs={[{ label: labels.sections.work }]} title={t.title} actions={can('projects.create') && <LinkButton appearance="primary" href="/app/projects/new">{t.add}</LinkButton>} />
      <ErrorNotice error={query.error} />
      <div className="list-panel">
        {query.isPending && !query.data ? (
          <Loading />
        ) : (
          <DataTable
            id="projects"
            ownViews
            noun={t.count}
            rows={projects}
            rowKey={(p) => p.id}
            rowHref={(p) => `/app/projects/${p.id}`}
            exportName="projects"
            phone={{
              picker: <ViewPicker label={t.title} views={tabs.map((x) => ({ key: x.key, label: x.label ?? x.key }))} active={status} onChange={(k) => set('status', k === 'active' ? '' : k)} />,
              search: { value: search, onChange: (v) => { setSearch(v); set('q', v.trim()); }, placeholder: t.search },
              list: (shown) => (
                <ul className="project-list">
                {shown.map((p) => (
                  <li key={p.id}>
                    <Link to={`/app/projects/${p.id}`} className="project-card">
                      <span className="project-card-head">
                        <span className="project-card-title">{p.name}</span>
                        <ProjectTag p={p} />
                      </span>
                      <meter className="bar-meter" min={0} max={100} value={p.progress} aria-label={t.progress(p.progress)} />
                      <span className="project-card-meta">
                        <span>{p.status !== 'completed' && p.currentStage ? p.currentStage : t.progress(p.progress)}</span>
                        {p.targetDate && p.status !== 'completed' && <span>{labels.projectView.handover(formatDate(p.targetDate))}</span>}
                        {Boolean(p.toCollect && p.toCollect > 0) && <span className="strong">{t.toCollect(inr(p.toCollect!))}</span>}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              ),
            }}
            empty={empty}
            toolbar={<>{seg}{searchBox}</>}
            columns={[
              {
                key: 'name',
                label: t.colProject,
                fixed: true,
                value: (p) => p.name,
                render: (p) => (
                  <span className="cell-with-thumb">
                    {p.coverUrl && <Photo className="cell-thumb" src={mediaSrc(p.coverUrl)} loading="lazy" />}
                    <span>
                      <Link to={`/app/projects/${p.id}`} className="strong" onClick={(e) => e.stopPropagation()}>{p.name}</Link>
                      <span className="cell-sub">{[projectNumber(p.number), p.clientName !== p.name && p.clientName].filter(Boolean).join(' · ')}</span>
                    </span>
                  </span>
                ),
              },
              { key: 'status', label: labels.leads.status, value: (p) => t.status[p.status] ?? p.status, filter: status === 'active' ? statusFilter : undefined, render: (p) => <ProjectTag p={p} /> },
              {
                key: 'stage',
                label: t.colStage,
                value: (p) => (p.status !== 'completed' ? p.currentStage : null),
                render: (p) => (
                  <>
                    {p.status !== 'completed' ? (p.currentStage ?? '') : ''}
                    {p.lateStages > 0 && <span className="cell-sub text-danger">{t.late(p.lateStages)}</span>}
                  </>
                ),
              },
              {
                key: 'progress',
                label: t.colProgress,
                value: (p) => p.progress,
                filter: 'number',
                render: (p) => (
                  <span className="cell-meter" title={t.progressHow}>
                    <meter className="bar-meter" min={0} max={100} value={p.progress} aria-label={t.progress(p.progress)} />
                    <span className="num">{`${p.progress}%`}</span>
                  </span>
                ),
              },
              { key: 'target', label: t.targetDate, value: (p) => p.targetDate, filter: 'date', render: (p) => <span className={p.overdue ? 'text-danger' : undefined}>{p.targetDate ? formatDate(p.targetDate) : ''}</span> },
              ...(projects.some((p) => p.toCollect != null)
                ? [{ key: 'collect', label: t.colCollect, align: 'end' as const, value: (p: ProjectRow) => p.toCollect ?? null, filter: 'number' as const, render: (p: ProjectRow) => (p.toCollect != null && p.toCollect > 0 ? inr(p.toCollect) : '') }]
                : []),
              { secondary: true, key: 'report', label: t.colReport, value: (p) => p.lastReport, filter: 'date', render: (p) => (p.lastReport ? formatDate(p.lastReport) : '') },
            ]}
          />
        )}
      </div>
    </>
  );
}

/** New project page, or edit when an id is given. */
/** New and edit are the one window, over the page you came from. */
export function ProjectForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const query = useQuery({ queryKey: ['project', id], queryFn: () => api<ProjectDetail>(`/api/projects/${id}`), enabled: Boolean(id) });
  const close = () => navigate(id ? `/app/projects/${id}` : '/app/projects');
  if (id && query.isPending) return <Loading />;
  if (id && !query.data) return <ErrorNotice error={query.error} />;
  return (
    <>
      {query.data ? <ProjectView data={query.data} /> : <ProjectsList />}
      <CreatePanel title={id ? t.edit : t.newTitle} onClose={close}>
        {() => <ProjectFormInner data={query.data} onClose={close} />}
      </CreatePanel>
    </>
  );
}

function ProjectFormInner({ data, onClose }: { data?: ProjectDetail; onClose: () => void }) {
  const markDirty = useMarkDirty();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const states = useFirmTypes().data?.states ?? [];
  const p = data?.project;
  const { jobTypes } = useFirmKind();
  const templates = useProjectOptions().data?.templates ?? [];
  const [current, setCurrent] = useState(0);
  const [v, setV] = useState({
    name: p?.name ?? '',
    clientName: p?.clientName ?? '',
    clientPhone: formatPhone(p?.clientPhone),
    siteAddress: p?.siteAddress ?? '',
    status: p?.status ?? 'planning',
    startDate: p?.startDate ?? '',
    targetDate: p?.targetDate ?? '',
    contractValue: p?.contractValue ? String(p.contractValue) : '',
    managerId: p?.managerId ?? null,
    supervisorId: p?.supervisorId ?? null,
    notes: p?.notes ?? '',
    jobType: p?.jobType ?? jobTypes[0]!.key,
  });
  // The client is a person in Contacts: found by name or phone, or added here.
  const [client, setClient] = useState<ClientChoice | 'new' | undefined>(p ? { contactId: p.contactId ?? undefined, name: p.clientName, phone: p.clientPhone } : undefined);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);
  // A start date already past means the job is going: ask where it has got to.
  const stageNames = !p && v.startDate && v.startDate < nowIst() ? (templates.find((x) => x.key === v.jobType)?.stages ?? []) : [];
  const save = async () => {
    setSaving(true);
    setErrors({});
    setError(null);
    if (!client) return (setSaving(false), setErrors({ clientName: t.pickClient }));
    if (client === 'new' && !v.clientPhone.trim()) return (setSaving(false), setErrors({ clientPhone: t.clientPhoneNeeded }));
    try {
      const json = {
        ...v,
        contactId: client === 'new' ? null : (client.contactId ?? null),
        clientPhone: v.clientPhone || null,
        siteAddress: v.siteAddress || null,
        startDate: v.startDate || null,
        targetDate: v.targetDate || null,
        contractValue: v.contractValue ? Number(v.contractValue.replace(/,/g, '')) : null,
        notes: v.notes || null,
      };
      const res = p
        ? await api<{ project: { id: string }; place?: { from: string | null; to: string | null } | null }>(`/api/projects/${p.id}`, { method: 'PATCH', json })
        : await api<{ project: { id: string }; place?: null }>('/api/projects', { method: 'POST', json: { ...json, withStages: v.jobType !== 'custom', currentStage: stageNames.length ? current : 0 } });
      await queryClient.invalidateQueries({ queryKey: ['projects'] });
      await queryClient.invalidateQueries({ queryKey: ['project'] });
      await queryClient.invalidateQueries({ queryKey: ['invoices'] });
      // The tax on this job's drafts follows its address, and the person who moved it is told.
      if (res.place) {
        const name = (k: string) => states.find((s) => s.key === k)?.label ?? k;
        const { from, to } = res.place;
        toast(to ? (from ? t.placeMoved(name(from), name(to)) : t.placeSet(name(to))) : t.placeGone, to ? {} : { kind: 'warning' });
      }
      navigate(`/app/projects/${res.project.id}`, { replace: true });
    } catch (e) {
      if (e instanceof ApiError && e.fields.length) setErrors(Object.fromEntries(e.fields.map((x) => [x.path, x.message])));
      setError(e as Error);
    } finally {
      setSaving(false);
    }
  };
  return (
    <form
      className="create-form"
      noValidate
      onChange={() => markDirty(true)}
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <ErrorNotice error={error} />
      <div className="g2 create-row">
        {client === 'new' ? (
          <>
            <TextField id="pr-client" label={t.client} required autoFocus value={v.clientName} onChange={(clientName) => setV({ ...v, clientName })} error={errors.clientName} />
            <TextField id="pr-phone" label={t.clientPhone} required type="tel" inputMode="tel" value={v.clientPhone} onChange={(clientPhone) => setV({ ...v, clientPhone })} error={errors.clientPhone} />
          </>
        ) : (
          <ClientSearch
            chosen={client}
            error={errors.clientName}
            to={client?.contactId ? `/app/contacts/${client.contactId}` : undefined}
            onPick={(c) => {
              setClient(c);
              setV({ ...v, clientName: c?.name ?? '', clientPhone: c?.phone ?? '' });
            }}
            onNew={(typed) => {
              setClient('new');
              setV({ ...v, clientName: typed, clientPhone: '' });
            }}
          />
        )}
        <TextField id="pr-name" label={t.name} required value={v.name} onChange={(name) => setV({ ...v, name })} error={errors.name} />
        {p ? (
          <SelectField id="pr-status" label={labels.common.statusLabel} options={statusOptions} value={v.status} onChange={(status) => setV({ ...v, status: (status ?? 'planning') as typeof v.status })} hint={v.status === 'cancelled' && p.status !== 'cancelled' && (data.figures?.received ?? 0) - (data.figures?.billed ?? 0) + (data.figures?.credited ?? 0) > 0 ? t.cancelCredit(inr((data.figures?.received ?? 0) - (data.figures?.billed ?? 0) + (data.figures?.credited ?? 0))) : undefined} />
        ) : (
          <SelectField id="pr-type" label={t.jobType} options={jobTypes} value={v.jobType} onChange={(jobType) => setV({ ...v, jobType: jobType ?? jobTypes[0]!.key })} />
        )}
        <TextField id="pr-start" label={t.startDate} type="date" value={v.startDate} onChange={(startDate) => setV({ ...v, startDate })} error={errors.startDate} />
        <TextField id="pr-target" label={t.targetDate} type="date" value={v.targetDate} onChange={(targetDate) => setV({ ...v, targetDate })} error={errors.targetDate} />
        {stageNames.length > 0 && <SelectField id="pr-stage" label={t.currentStage} options={stageNames.map((label, i) => ({ key: String(i), label }))} value={String(Math.min(current, stageNames.length - 1))} onChange={(k) => setCurrent(Number(k ?? 0))} />}
        <MoneyField id="pr-value" label={t.contractValue} value={v.contractValue} onChange={(contractValue) => setV({ ...v, contractValue })} error={errors.contractValue} />
        <PersonField id="pr-manager" label={t.manager} value={v.managerId} onChange={(managerId) => setV({ ...v, managerId })} clearable />
        <PersonField id="pr-supervisor" label={t.supervisor} value={v.supervisorId} onChange={(supervisorId) => setV({ ...v, supervisorId })} clearable />
      </div>
      <TextAreaField id="pr-address" rows={1} label={t.siteAddress} value={v.siteAddress} onChange={(siteAddress) => setV({ ...v, siteAddress })} />
      {p && <TextAreaField id="pr-notes" rows={1} label={t.notes} value={v.notes} onChange={(notes) => setV({ ...v, notes })} />}
      <div className="create-foot">
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button type="submit" appearance="primary" isLoading={saving}>{p ? labels.common.save : t.create}</Button>
      </div>
    </form>
  );
}

export function ProjectDetailPage() {
  const { id = '' } = useParams();
  const query = useQuery({ queryKey: ['project', id], queryFn: () => api<ProjectDetail>(`/api/projects/${id}`) });
  if (query.isPending) return <Loading />;
  if (!query.data) return <ErrorNotice error={query.error} />;
  return <ProjectView data={query.data} />;
}

function ProjectView({ data }: { data: ProjectDetail }) {
  const { can, workspace } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const p = data.project;
  // Home's "Add today's report" lands here with the report open.
  const [reportFor, setReportFor] = useState<Report | 'new' | 'other' | null>(() => (new URLSearchParams(window.location.search).get('add') === '1' ? (data.reports.find((r) => r.reportDate === data.today) ?? 'new') : null));
  const [stageFor, setStageFor] = useState<Stage | 'new' | null>(null);
  const [ask, askDialog] = useConfirm();
  const [addingTask, setAddingTask] = useState(false);
  const [view, setView] = useState<'list' | 'timeline'>('list');
  const isMobile = useIsMobile();
  const [bookingVisit, setBookingVisit] = useState(false);
  const pv = labels.projectView;
  // The project hub (Procore project tools, Buildertrend job): each tab has its own address, /app/projects/:id/:tab.
  type Tab = 'overview' | 'photos' | 'board' | 'schedule' | 'visits' | 'reports' | 'changes' | 'selections' | 'punch' | 'warranty' | 'rfis' | 'materials' | 'money' | 'design' | 'documents' | 'activity';
  const tabKeys: Tab[] = ['overview', 'photos', 'board', 'schedule', 'visits', 'reports', 'changes', 'selections', 'punch', 'warranty', 'rfis', 'materials', 'money', 'design', 'documents', 'activity'];
  // Older and natural names for tabs still open the right one (/quotations, /payments, /snags…).
  const legacy: Record<string, Tab> = { stages: 'schedule', timeline: 'schedule', payments: 'money', budget: 'money', invoices: 'money', quotations: 'money', quotes: 'money', site: 'visits', measurements: 'visits', purchase: 'materials', labour: 'reports', team: 'overview', tasks: 'board', gallery: 'photos', media: 'photos', snags: 'punch', 'change-orders': 'changes', reports: 'reports' };
  const { tab: tabParam } = useParams();
  const [params] = useSearchParams();
  const wanted = tabParam ?? params.get('tab') ?? 'overview';
  const tab: Tab = (tabKeys as string[]).includes(wanted) ? (wanted as Tab) : (legacy[wanted] ?? 'overview');
  const base = `/app/projects/${p.id}`;
  const setTab = (k: Tab) => navigate(k === 'overview' ? base : `${base}/${k}`);
  const tools = useProjectTools(p.id).data;
  const snags = useSnags(p.id, tools?.punch).items;
  const clientLink = useClientLink(p.id);
  const newQuote = useNewQuote();
  const [paying, setPaying] = useState<string | null | false>(false);
  const [moneyError] = useState<Error | null>(null);
  const createInvoice = useCreateInvoice();
  const [editingPayment, setEditingPayment] = useState<ProjectDetail['payments'][number] | null>(null);
  // The payment just written down, by id; "latest" is the advance taken while the project was being started.
  const [query, setQuery] = useSearchParams();
  const [recorded, setRecordedState] = useState<string | null>(null);
  const asked = recorded ?? query.get('recorded');
  const setRecorded = (id: string | null) => {
    setRecordedState(id);
    if (query.has('recorded')) setQuery((q) => { q.delete('recorded'); return q; }, { replace: true });
  };
  const recordedPayment = asked && data.canSeeMoney ? (data.payments.find((x) => x.id === asked) ?? [...data.payments].sort((a, b) => (b.number ?? 0) - (a.number ?? 0))[0]) : undefined;
  const [scheduling, setScheduling] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['project'] });
    await queryClient.invalidateQueries({ queryKey: ['projects'] });
  };
  // One press starts or finishes a stage and says so, with Undo: nothing else changes that cannot be put back.
  const setStageStatus = async (s: Stage, status: Stage['status'], undo = true) => {
    try {
      await api(`/api/projects/${p.id}/stages/${s.id}`, {
        method: 'PATCH',
        quiet: true,
        json: { name: s.name, status, plannedStart: s.plannedStart, plannedEnd: s.plannedEnd },
      });
      // The stage's trade tasks are ticked or unticked with it.
      await Promise.all([refresh(), queryClient.invalidateQueries({ queryKey: ['tasks'] })]);
      if (undo && status !== 'not_started') toast(status === 'done' ? pv.done(s.name) : pv.started(s.name), { actions: [{ label: labels.home.t.undo, run: () => void setStageStatus(s, s.status, false) }] });
    } catch (e) {
      setError(e as Error);
    }
  };
  const stageName = (id: string | null) => data.stages.find((s) => s.id === id)?.name ?? null;
  // An architect's job is drawings and approvals; site reports and snags come only with work on site.
  const drawingJob = p.jobType === 'architecture';
  const [uploading, setUploading] = useState(false);
  const todaysReport = data.reports.find((r) => r.reportDate === data.today);
  // The end of a job has its own next step: close the snags, collect what is left, then complete the project.
  const workDone = p.status !== 'completed' && p.status !== 'cancelled' && data.stages.length > 0 && data.stages.every((s) => s.status === 'done');
  const closeout = useQuery({ queryKey: ['project', p.id, 'closeout'], queryFn: () => api<Closeout>(`/api/projects/${p.id}/closeout`), enabled: workDone || p.status === 'completed' }).data;
  const snagsOpen = snags.filter((x) => x.status !== 'closed').length;
  // A finished job that is still owed money asks for that first.
  const owed = p.status === 'completed' && data.canSeeMoney && (closeout?.balance ?? 0) > 0;
  const closing = owed
    ? { tab: 'money' as Tab, label: pv.collect(inr(closeout!.balance!)), go: () => setTab('money') }
    : !workDone || !can('projects.edit') || !closeout
    ? null
    : snagsOpen
      ? { tab: 'punch' as Tab, label: pv.closeSnags(snagsOpen), go: () => setTab('punch') }
      : data.canSeeMoney && closeout.unbilled?.amount && can('invoices.create')
        ? { tab: 'money' as Tab, label: labels.hub.raiseInvoice, go: () => setTab('money') }
      : data.canSeeMoney && closeout.balance
        ? { tab: 'money' as Tab, label: pv.collect(inr(closeout.balance)), go: () => setTab('money') }
        : data.canSeeMoney
          ? { tab: null, label: labels.hub.complete, go: () => navigate(`${base}?do=complete`) }
          : null;
  const setHold = async (hold: boolean) => {
    try {
      await api(`/api/projects/${p.id}/hold`, { method: 'POST', quiet: true, json: { hold } });
      toast(hold ? t.held : t.resumed);
      await queryClient.invalidateQueries();
    } catch (e) {
      setError(e as Error);
    }
  };
  const workersText = (r: Report) => r.manpower.map((m) => `${m.trade} × ${m.count}`).join(', ');
  const share = (r: Report) => {
    const text = t.reportText(p.name, formatFullDate(r.reportDate), r.workDone, workersText(r), r.nextPlan ?? '');
    window.open(`https://wa.me/${p.clientPhone ? p.clientPhone.replace(/\D/g, '') : ''}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };
  const shareTeam = (r: Report) => {
    const text = t.teamText(p.name, formatFullDate(r.reportDate), r.workDone, workersText(r), r.materials ?? '', r.issues ?? '', r.nextPlan ?? '');
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };
  const pm = labels.projectMoney;
  // Paid more than the job comes to, or the job is cancelled: the money goes back to the client.
  const [refunding, setRefunding] = useState(false);
  const canRefund = (data.refundable ?? 0) > 0 && can('invoices.edit') && (p.status === 'cancelled' || p.status === 'completed' || tab === 'money');
  const dueNow = data.milestones.filter((m) => m.isDue && m.due && m.received < m.due);
  // Agreed after booking and billed on its own: with the steps it adds up to what the project comes to.
  const extraWork = p.contractValue && data.figures?.contract != null ? Math.round(data.figures.contract - p.contractValue) : 0;
  const states = useFirmTypes().data?.states ?? [];
  const removeRefund = async (f: Refund) => {
    if (!(await ask({ title: labels.invoices.removeRefundTitle(f.number), body: labels.invoices.removeRefundBody, action: labels.invoices.removeRefund, danger: true }))) return;
    try {
      await api(`/api/refunds/${f.id}`, { method: 'DELETE' });
      await queryClient.invalidateQueries();
    } catch (e) {
      setError(e as Error);
    }
  };
  const [reminding, setReminding] = useState<string | null>(null);
  /** The invoice already raised for an instalment, so "Raise invoice" is not offered twice. */

  return (
    <>
      <HsRecord
        back={{ to: '/app/projects', label: t.title }}
        highlight={
          <>
            <span className="hs-avatar">
              {data.coverUrl ? (
                <Link to={`/app/projects/${p.id}/photos`} aria-label={labels.hub.tabs.photos}>
                  <Photo className="header-cover" src={mediaSrc(data.coverUrl)} fallback={<Initials name={p.name} title={false} />} />
                </Link>
              ) : (
                <Initials name={p.name} title={false} />
              )}
            </span>
            <h1 className="hs-name">{p.name}</h1>
            <span className="hs-tags">
              <ProjectTag p={{ status: p.status, overdue: data.overdue, lateStages: data.lateStages, progress: data.progress }} running={data.stages.length > 0} />
            </span>
            <span className="hs-sub">
              {p.contactId ? <Link className="lk" to={`/app/contacts/${p.contactId}`}>{p.clientName === p.name ? labels.quotes.linkContact : p.clientName}</Link> : p.clientName !== p.name && p.clientName}
              {[p.siteAddress?.split('\n')[0], p.targetDate && p.status !== 'completed' && p.status !== 'cancelled' ? pv.handover(formatDate(p.targetDate)) : null].filter(Boolean).map((x) => ` · ${x}`).join('')}
              {' · '}<span className="nowrap">{projectNumber(p.number)}</span>
            </span>
          </>
        }
        hub
        strip={data.lead ? <Journey from="project" id={p.id} here="project" /> : undefined}
        buttons={p.clientPhone ? [
          { key: 'call', label: labels.leads.call, icon: PhoneIcon, href: `tel:${p.clientPhone}` },
          { key: 'wa', label: labels.leads.whatsapp, icon: WhatsappIcon, href: whatsappUrl(p.clientPhone), external: true },
        ] : []}
        primary={
          <>
            {closing
              ? closing.tab !== tab && <Button appearance="primary" onClick={closing.go}>{closing.label}</Button>
              : canRefund
                ? <Button appearance="primary" onClick={() => setRefunding(true)}>{labels.invoices.refund}</Button>
                : p.status === 'on_hold'
                  ? can('projects.edit') && <Button appearance="primary" onClick={() => void setHold(false)}>{t.resume}</Button>
                : drawingJob && can('documents.create') && p.status !== 'completed' && p.status !== 'cancelled'
                  ? <Button appearance="primary" onClick={() => setUploading(true)}>{labels.documents.upload}</Button>
                : can('projects.edit') && p.status !== 'completed' && p.status !== 'cancelled' && <Button appearance="primary" iconBefore={CameraIcon} onClick={() => setReportFor(todaysReport ?? 'new')}>{todaysReport ? t.editReport : t.addReport}</Button>}
          </>
        }
        more={
              <MoreActions
                label={labels.invoices.more}
                items={[
                  // Less frequent project actions live here, not in a second row of buttons on the overview.
                  can('projects.edit') && can('tasks.create') && p.status !== 'completed' && p.status !== 'cancelled' && tools && !tools.tradeTasksMade && {
                    label: labels.hub.tasksFromQuote,
                    onClick: async () => {
                      try {
                        const res = await api<{ created: number }>(`/api/projects/${p.id}/tasks/from-quote`, { method: 'POST' });
                        toast(labels.hub.tasksMade(res.created));
                        await queryClient.invalidateQueries({ queryKey: ['project-tools'] });
                      } catch (e) {
                        setError(e as Error);
                      }
                    },
                  },
                  (Boolean(closing) || drawingJob || p.status === 'on_hold' || p.status === 'completed' || (canRefund && p.status !== 'cancelled')) && can('projects.edit') && { label: todaysReport ? t.editReport : t.addReport, onClick: () => setReportFor(todaysReport ?? 'new') },
                  // The overview has the pencil on Project details; the Money tab's Quotations card has New quotation.
                  can('projects.edit') && (tab !== 'overview' || isMobile) && { label: t.edit, onClick: () => navigate(`${base}/edit`) },
                  !canRefund && (data.refundable ?? 0) > 0 && can('invoices.edit') && { label: labels.invoices.refund, onClick: () => setRefunding(true) },
                  can('projects.edit') && (p.status === 'planning' || p.status === 'in_progress') && { label: t.hold, onClick: () => void setHold(true) },
                  can('projects.edit') && p.status !== 'completed' && p.status !== 'cancelled' && { label: labels.hub.complete, onClick: () => navigate(`${base}?do=complete`) },
                  // What the client will see, looked at before the link is sent.
                  can('projects.edit') && {
                    label: labels.ptools.viewClientPage,
                    onClick: async () => {
                      const win = window.open('', '_blank');
                      try {
                        const { url } = await clientLink();
                        if (win) win.location.href = url;
                      } catch (e) {
                        win?.close();
                        setError(e as Error);
                      }
                    },
                  },
                  can('projects.edit') && {
                    label: labels.ptools.shareClientPage,
                    onClick: async () => {
                      const win = window.open('', '_blank');
                      try {
                        const { url, phone } = await clientLink();
                        const target = `https://wa.me/${phone ? phone.replace(/\D/g, '') : ''}?text=${encodeURIComponent(labels.ptools.clientShareText(p.clientName, p.name, url))}`;
                        if (win) win.location.href = target;
                      } catch (e) {
                        win?.close();
                        setError(e as Error);
                      }
                    },
                  },
                  can('projects.edit') && {
                    label: labels.ptools.copyClientLink,
                    onClick: async () => {
                      try {
                        const { url } = await clientLink();
                        await navigator.clipboard.writeText(url);
                        toast(labels.ptools.linkCopied);
                      } catch (e) {
                        setError(e as Error);
                      }
                    },
                  },
                  can('quotations.create') && tab !== 'money' && { label: labels.quotes.newQuote, onClick: () => void newQuote({ projectId: p.id }).catch((e: Error) => setError(e)) },
                  can('projects.delete') && {
                    label: labels.common.delete,
                    onClick: async () => {
                      if (!(await ask({ title: t.deleteConfirm, body: labels.common.cannotUndo, action: t.deleteYes, danger: true }))) return;
                      await api(`/api/projects/${p.id}`, { method: 'DELETE' });
                      await refresh();
                      navigate('/app/projects', { replace: true });
                    },
                  },
                ]}
              />
        }
        about={null}
        tabs={(() => {
          const h = labels.hub.tabs;
          const count = (n: number | undefined) => n || undefined;
          type Item = { key: Tab; label: string; count?: number };
          const all: Array<Item | false> = [
            { key: 'overview', label: h.overview },
            { key: 'schedule', label: h.schedule },
            { key: 'reports', label: h.reports },
            { key: 'punch', label: h.punch, count: count(snags.filter((x) => x.status !== 'closed').length) },
            data.canSeeMoney && { key: 'money', label: h.money },
            can('tasks.view') && { key: 'board', label: h.board },
            { key: 'photos', label: h.photos },
            { key: 'materials', label: h.materials },
            can('documents.view') && Boolean(p.dealId || p.leadId) && { key: 'design', label: h.design },
            can('documents.view') && { key: 'documents', label: h.documents },
            can('site_visits.view') && { key: 'visits', label: h.measurements },
            data.canSeeMoney && { key: 'changes', label: h.changes, count: count(tools?.changeOrders.filter((c) => c.status !== 'approved' && c.status !== 'declined').length) },
            { key: 'selections', label: h.selections, count: count(tools?.selections.filter((x) => x.status !== 'approved').length) },
            { key: 'warranty', label: h.warranty },
            { key: 'activity', label: h.activity },
            { key: 'rfis', label: h.rfis, count: count(tools?.rfis.filter((x) => x.status === 'open').length) },
          ];
          // The owner watches time and money; a designer needs sizes and drawings; the site team reports, fixes and orders.
          const daily: Tab[] = drawingJob
            ? ['overview', 'schedule', 'design', 'documents', data.canSeeMoney ? 'money' : 'visits', 'visits']
            : data.canSeeMoney
            ? ['overview', 'schedule', 'reports', 'punch', 'money']
            : can('quotations.view') || !can('purchase.view')
              ? ['overview', 'design', 'visits', 'documents', 'photos', 'schedule']
              : ['overview', 'reports', 'punch', 'materials', 'schedule'];
          const shown = <T,>(list: Array<T | false>) => list.filter((x): x is T => Boolean(x));
          const items = shown(all);
          const main = [...new Set(daily)].flatMap((k) => items.filter((x) => x.key === k));
          return [...main, { key: 'more', label: labels.hub.moreTabs, items: items.filter((x) => !daily.includes(x.key)) }];
        })()}
        active={tab}
        onTab={(k: string) => setTab(k as Tab)}
        bare
        lead={
          <>
            {tab === 'overview' && <ProjectTiles data={data} tools={tools} base={base} />}
            {tab === 'money' && data.canSeeMoney && (
              <>
                <ProjectTiles data={data} tools={tools} base={base} money />
                {dueNow.map((m) => {
                  const inv = m.invoice;
                  return (
                    <section key={m.id} className="card card-late whats-next">
                      <span className="item-main">
                        <span className="item-title">{pm.dueTitle(m.label, inr(m.due! - m.received))}</span>
                        <span className="item-detail">{pm.dueSub(inr(m.received), inr(m.due!), inv?.number ?? (inv ? labels.invoices.draftNumber : null))}</span>
                      </span>
                      <span className="item-acts">
                        {inv && <LinkButton href={`/app/invoices/${inv.id}`}>{pm.openInvoice}</LinkButton>}
                        {m.canBill && can('invoices.create') && <Button onClick={() => void createInvoice({ projectId: p.id, milestoneId: m.id }).catch((e: Error) => setError(e))}>{labels.hub.raiseInvoice}</Button>}
                        {can('projects.edit') && <Button onClick={() => setPaying(m.id)}>{t.recordPayment}</Button>}
                        {can('projects.edit') && <Button onClick={() => setReminding(m.id)}>{t.remindPayment}</Button>}
                      </span>
                    </section>
                  );
                })}
              </>
            )}
          </>
        }
        main={
          <div className="stack proj-tab">
      <ErrorNotice error={error} />
            {tab === 'board' ? (isMobile ? <TaskBoardPage projectId={p.id} embedded /> : <section className="card rec-card"><div className="rec-body"><TaskBoardPage projectId={p.id} embedded /></div></section>) : (
              <>
          <>
            {tab === 'overview' && (
              <>
                <Overview data={data} tools={tools} base={base} onSet={(st, status) => void setStageStatus(st, status)} onStage={setStageFor} />
            {data.reports[0] && (
              <Card title={labels.hub.lastReport} actions={<Link className="lk" to={`${base}/reports`}>{pv.allReports(data.reports.length)}</Link>}>
                <span className="t-detail">{formatDate(data.reports[0].reportDate)}</span>
                <p className="prewrap-inline side-text">{data.reports[0].workDone}</p>
              </Card>
            )}
            <SummaryCard record={{ projectId: p.id }} version={`${data.reports.length}-${data.reports[0]?.id ?? ''}`} />
              </>
            )}
            {tab === 'photos' && <ProjectGallery projectId={p.id} canEdit={can('projects.edit')} />}
            {tab === 'materials' && (
              <>
                <MaterialsTab projectId={p.id} projectName={p.name} />
                {can('purchase.view') && (
                  <Panel title={labels.purchase.title}>
                    <ProjectPurchase projectId={p.id} />
                  </Panel>
                )}
              </>
            )}
            {tab === 'visits' && (
              <>
                <Measurements name={p.name} projectId={p.id} />
                <Visits data={data} />
              </>
            )}
            {tab === 'warranty' && <ProjectWarranty projectId={p.id} completedOn={p.completedOn ?? null} />}
            {tab === 'activity' && <Activity data={data} tools={tools} />}
            {tab === 'reports' && (
              <>
                <Panel
                  title={t.reports}
                  actions={
                    can('projects.edit') && (
                        <Button onClick={() => setReportFor('other')}>{t.reportOtherDay}</Button>
                    )
                  }
                >
                  {data.reports.length === 0 ? (
                    <p className="muted">{t.noReports}</p>
                  ) : (
                    <ol className="dpr-list">
                      {data.reports.map((r) => {
                        const total = r.manpower.reduce((sum, m) => sum + m.count, 0);
                        return (
                          <li key={r.id} className="dpr">
                            <div className="dpr-head">
                              <span className="dpr-date">{formatFullDate(r.reportDate)}</span>
                              <span className="muted">{[stageName(r.stageId), total ? t.workers(total) : null, r.byName].filter(Boolean).join(' · ')}</span>
                            </div>
                            <p className="prewrap-inline">{r.workDone}</p>
                            {r.manpower.length > 0 && <p className="muted">{workersText(r)}</p>}
                            {r.materials && <p><strong>{`${t.materials}: `}</strong>{r.materials}</p>}
                            {data.deliveries
                              .filter((dl) => dl.receivedOn === r.reportDate)
                              .map((dl) => (
                                <p key={dl.id}>
                                  <strong>{`${t.delivered} `}</strong>
                                  <Link to={`/app/purchase/${dl.orderId}`}>{`PO-${String(dl.orderNumber).padStart(4, '0')}`}</Link>
                                  {` ${dl.vendorName}${dl.challanNumber ? ` · ${labels.purchase.challan} ${dl.challanNumber}` : ''}: `}
                                  {dl.lines.map((l) => `${l.description} ${l.quantity} ${l.unit}${l.rejected ? ` (${labels.purchase.rejectedShort(l.rejected)})` : ''}`).join(', ')}
                                </p>
                              ))}
                            {(r.weather || r.delays.length > 0 || r.visitors) && (
                              <p className="muted">
                                {[
                                  r.weather ? t.weathers[r.weather] : null,
                                  r.delays.length ? t.delaysLine(r.delays.map((d) => `${t.delayReasons[d.reason] ?? d.reason} ${d.hours} h`).join(', ')) : null,
                                  r.visitors ? `${t.visitors}: ${r.visitors}` : null,
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                            )}
                            {r.issues && (
                              <p className="text-warning">
                                <strong>{`${t.issues}: `}</strong>
                                {r.issues}{' '}
                                {can('tasks.create') && (
                                  <Button
                                    spacing="compact"
                                    onClick={async () => {
                                      // A problem found on site goes onto the project's task board, linked back to this project.
                                      await api('/api/tasks', { method: 'POST', json: { title: r.issues!.slice(0, 200), notes: t.fromReport(formatFullDate(r.reportDate)), projectId: p.id, priority: 'high' } });
                                      await queryClient.invalidateQueries({ queryKey: ['tasks'] });
                                      toast(t.taskMade);
                                    }}
                                  >
                                    {t.makeTask}
                                  </Button>
                                )}
                              </p>
                            )}
                            {r.nextPlan && <p><strong>{`${t.nextPlan}: `}</strong>{r.nextPlan}</p>}
                            {r.photos.length > 0 && (
                              <div className="dpr-photos">
                                {r.photos.map((ph) => (
                                  <a key={ph} href={photoUrl(p.id, ph)} target="_blank" rel="noopener noreferrer">
                                    <Photo src={photoUrl(p.id, ph)} loading="lazy" />
                                  </a>
                                ))}
                              </div>
                            )}
                            <div className="quick-actions">
                              <Button spacing="compact" iconBefore={WhatsappIcon} onClick={() => share(r)}>{t.shareReport}</Button>
                              <Button spacing="compact" iconBefore={WhatsappIcon} onClick={() => shareTeam(r)}>{t.teamShare}</Button>
                              {can('projects.edit') && !r.completedAt && <IconButton icon={EditIcon} spacing="compact" onClick={() => setReportFor(r)} label={labels.common.edit} />}
                              {can('projects.edit') && (
                                <Button
                                  spacing="compact"
                                  onClick={async () => {
                                    await api(`/api/projects/${p.id}/reports/${r.id}/complete`, { method: 'POST', json: { reopen: Boolean(r.completedAt) } });
                                    await queryClient.invalidateQueries({ queryKey: ['project'] });
                                  }}
                                >
                                  {r.completedAt ? t.reopenDay : t.completeDay}
                                </Button>
                              )}
                              {r.completedAt && <span className="muted">{t.completedOn(formatFullDate(r.completedAt.slice(0, 10)))}</span>}
                              {r.sharedWithClient && <span className="muted">{t.sharedWithClient}</span>}
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  )}
                </Panel>
                <LabourTab projectId={p.id} reports={data.reports} />
              </>
            )}
            {tab === 'changes' && tools && <ChangeOrders data={data} tools={tools} />}
            {tab === 'selections' && tools && <Selections data={data} tools={tools} />}
            {tab === 'punch' && tools && <PunchList data={data} tools={tools} />}
            {tab === 'rfis' && tools && <Rfis data={data} tools={tools} />}
            {tab === 'schedule' && (
              <>
                <Card
                  title={labels.hub.schedule}
                  actions={
                    <>
                      {!isMobile && data.stages.some((x) => x.plannedStart && x.plannedEnd) && (
                        <div className="seg" role="group" aria-label={labels.hub.schedule}>
                          {(['list', 'timeline'] as const).map((key) => (
                            <button key={key} type="button" aria-pressed={view === key} className={view === key ? 'is-on' : undefined} onClick={() => setView(key)}>
                              {pv.views[key]}
                            </button>
                          ))}
                        </div>
                      )}
                      {can('projects.edit') && p.status !== 'cancelled' && <Button iconBefore={AddIcon} spacing="compact" onClick={() => setStageFor('new')}>{t.addStage}</Button>}
                    </>
                  }
                >
                  {data.stages.length === 0 ? <p className="muted">{labels.hub.noStages}</p> : (view === 'list' || isMobile) && <StageList data={data} onEdit={setStageFor} onSet={(st, status) => void setStageStatus(st, status)} />}
                  {data.stages.length > 0 && view === 'timeline' && !isMobile && <Timeline data={data} onStage={setStageFor} />}
                </Card>
              </>
            )}
            {tab === 'money' && (
              <>
                {data.canSeeMoney && (
                  <Card title={pm.schedule} className="proj-schedule" actions={can('projects.edit') && <><IconButton icon={EditIcon} spacing="compact" label={t.editSchedule} onClick={() => setScheduling(true)} />{!dueNow.length && p.status !== 'cancelled' && !(data.refundable ?? 0) && !(p.status === 'completed' && (data.figures?.balance ?? 1) <= 0) && <Button spacing="compact" onClick={() => setPaying(null)}>{t.recordPayment}</Button>}</>}>
                    {!p.contractValue && p.status !== 'cancelled' && can('projects.edit') && <p><LinkButton spacing="compact" href={`${base}/edit`}>{t.addContract}</LinkButton></p>}
                    {data.milestoneTotal !== 100 && <SectionMessage appearance="warning"><p>{`${t.scheduleTotal(data.milestoneTotal)}. ${t.scheduleMust}`}</p></SectionMessage>}
                    <table className="ptable">
                      <thead>
                        <tr>
                          <th scope="col">{pm.payment}</th>
                          <th scope="col" className="r wide-only">{pm.share}</th>
                          <th scope="col" className="r">{pm.amount}</th>
                          <th scope="col" className="wide-only">{pm.fallsDue}</th>
                          <th scope="col">{pm.status}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.milestones.map((m) => {
                          const left = (m.due ?? 0) - m.received;
                          const paid = m.due !== null && left <= 0;
                          const st = data.stages.find((x) => x.id === m.stageId);
                          return (
                            <tr key={m.id}>
                              <th scope="row">
                                {m.canBill && m.due !== null && !m.isDue && !paid && can('invoices.create') ? (
                                  <MenuButton label={m.label} appearance="subtle" spacing="compact" items={[
                                    { label: labels.hub.raiseInvoice, onClick: () => createInvoice({ projectId: p.id, milestoneId: m.id }).catch((e: Error) => setError(e)) },
                                    !paid && can('projects.edit') && { label: t.recordPayment, onClick: () => setPaying(m.id) },
                                  ]} />
                                ) : m.label}
                              </th>
                              <td className="r wide-only">{`${Number(m.percent)}%`}</td>
                              <td className="r">{m.due !== null && inr(m.due)}</td>
                              <td className="wide-only">
                                {m.stageName ? pm.whenDone(m.stageName) : pm.atStart}
                                {st?.plannedEnd && st.status !== 'done' && <span className="cell-sub">{pm.planned(formatDate(st.plannedEnd))}</span>}
                              </td>
                              <td>
                                {m.due !== null && <span className={`pill ${paid && (p.status !== 'cancelled' || m.invoice?.status === 'paid') ? 'pill-done' : m.isDue ? 'pill-late' : ''}`}>{p.status === 'cancelled' && m.invoice?.status !== 'paid' ? pm.cancelled : paid ? (m.billed || (m.invoice?.kind === 'tax' && m.invoice.number) ? pm.paid : pm.paidNotBilled) : m.isDue ? pm.dueNow : p.status === 'cancelled' ? pm.cancelled : pm.notDue}</span>}
                                {!paid && m.received > 0 && p.status !== 'cancelled' && <span className="cell-sub">{pm.receivedPart(inr(m.received))}</span>}
                                {m.invoice && can('invoices.view') && <span className="cell-sub"><Link className="lk" to={`/app/invoices/${m.invoice.id}`}>{m.invoice.number ?? labels.invoices.draftNumber}</Link></span>}
                                {/* A step that is due has its button in the strip above. */}
                                {m.canBill && m.due !== null && paid && can('invoices.create') && <span className="cell-sub"><Button spacing="compact" onClick={() => void createInvoice({ projectId: p.id, milestoneId: m.id }).catch((e: Error) => setError(e))}>{labels.hub.raiseInvoice}</Button></span>}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      {p.contractValue ? (
                        <tfoot>
                          {extraWork !== 0 && (
                            <tr>
                              <th scope="row">{pm.extraWork}</th>
                              <td className="r wide-only" />
                              <td className="r">{inr(extraWork)}</td>
                              <td className="wide-only" />
                              <td>
                                {(data.extra?.due ?? 0) > 0 && <span className="pill pill-late">{pv.dueNow(inr(data.extra!.due))}</span>}
                                {(data.extra?.received ?? 0) > 0 && <span className="cell-sub">{pm.receivedPart(inr(data.extra!.received))}</span>}
                              </td>
                            </tr>
                          )}
                          <tr>
                            <th scope="row">{pm.total}</th>
                            <td className="r wide-only">{extraWork ? '' : `${data.milestoneTotal}%`}</td>
                            <td className="r">{inr(p.contractValue + extraWork)}</td>
                            <td className="wide-only" />
                            <td>
                              {pm.receivedPart(inr((data.received ?? 0) + (data.figures?.refunded ?? 0)))}
                              {(data.figures?.refunded ?? 0) > 0 && <span className="cell-sub">{pv.refundedPart(inr(data.figures!.refunded))}</span>}
                            </td>
                          </tr>
                        </tfoot>
                      ) : null}
                    </table>
                    <ErrorNotice error={moneyError} />
                  </Card>
                )}
                {data.canSeeMoney && (
                  <Card title={pm.received} className="proj-schedule">
                    {data.payments.length === 0 ? (
                      <p className="muted">{pm.noPayments}</p>
                    ) : (
                      <table className="ptable">
                        <thead>
                          <tr>
                            <th scope="col">{pm.date}</th>
                            <th scope="col" className="r">{pm.amount}</th>
                            <th scope="col">{pm.how}</th>
                            <th scope="col" className="wide-only">{pm.forWhat}</th>
                            <th scope="col" className="wide-only">{pm.by}</th>
                            <th scope="col" aria-label={pv.actions} />
                          </tr>
                        </thead>
                        <tbody>
                          {data.payments.map((pay) => (
                            <tr key={pay.id}>
                              <td>{formatFullDate(pay.receivedOn)}</td>
                              <td className="r strong">{inr(pay.amount)}</td>
                              <td>
                                {[t.modes[pay.mode] ?? pay.mode, pay.reference].filter(Boolean).join(' ')}
                                {can('invoices.view') && <span className="cell-sub"><Link className="lk" to={receiptPath(pay)}>{receiptNumber(pay) ? labels.moneyDone.openReceipt(receiptNumber(pay)!) : labels.moneyDone.open}</Link></span>}
                              </td>
                              <td className="wide-only">{data.milestones.find((m) => m.id === pay.milestoneId)?.label ?? pay.note}</td>
                              <td className="wide-only">{pay.byName}</td>
                              <td className="r">{pay.src === 'p' && !pay.parts && can('projects.edit') && <IconButton spacing="compact" icon={EditIcon} label={labels.common.edit} onClick={() => setEditingPayment(pay)} />}</td>
                            </tr>
                          ))}
                          {(data.refunds ?? []).map((f) => (
                            <tr key={f.id}>
                              <td>{formatFullDate(f.refundedOn)}</td>
                              <td className="r strong">{`− ${inr(f.amount)}`}</td>
                              <td>{[t.modes[f.mode] ?? f.mode, f.reference].filter(Boolean).join(' ')}</td>
                              <td className="wide-only">{`${pv.refunded} ${f.number}`}</td>
                              <td className="wide-only">{f.byName}</td>
                              <td className="r">{can('invoices.edit') && <button type="button" className="lk" onClick={() => void removeRefund(f)}>{labels.invoices.removePayment}</button>}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                    {can('invoices.view') && <ProjectInvoices projectId={p.id} />}
                  </Card>
                )}
                <ProjectCosts projectId={p.id} />
                {can('quotations.view') && <Quotes data={data} />}
                {tools && <Budget data={data} tools={tools} />}
              </>
            )}
            {tab === 'design' && <LeadDesign leadId={p.dealId ? undefined : (p.leadId ?? undefined)} dealId={p.dealId ?? undefined} projectId={p.id} name={p.clientName} />}
            {tab === 'documents' && (
              <>
                {can('documents.view') && (
                  <RecordDocuments projectId={p.id} dealId={p.dealId ?? undefined} clientName={p.clientName} />
                )}
              </>
            )}
          </>
                      </>
            )}
          </div>
        }
        right={
          tab !== 'overview' ? null : (
          <>
            <Upcoming projectId={p.id} contactId={p.contactId ?? undefined} name={p.clientName} onVisit={() => setBookingVisit(true)} adding={addingTask} onAdding={setAddingTask} />
            <LayoutCards
              object="project"
              action={can('projects.edit') && <IconButton appearance="subtle" spacing="compact" icon={EditIcon} label={t.edit} onClick={() => navigate(`/app/projects/${p.id}/edit`)} />}
              standard={{
                client: (
                  <>
                    <dt>{labels.projects.colClient}</dt>
                    <dd>{p.clientName}{p.clientPhone ? <> <a className="lk" href={`tel:${p.clientPhone}`}>{formatPhone(p.clientPhone)}</a></> : null}</dd>
                  </>
                ),
                siteAddress: p.siteAddress && (
                  <>
                    <dt>{t.siteAddress}</dt>
                    <dd className="prewrap-inline">
                      {placeText(p.siteAddress)} <MapPlace kind="project" id={p.id} address={p.siteAddress} />
                    </dd>
                    {data.placeOfSupply && (
                      <>
                        <dt>{t.placeOfSupply}</dt>
                        <dd>{states.find((x) => x.key === data.placeOfSupply)?.label ?? data.placeOfSupply}</dd>
                      </>
                    )}
                  </>
                ),
                manager: p.managerName && (
                  <>
                    <dt>{t.manager}</dt>
                    <dd>{p.managerName}</dd>
                  </>
                ),
                supervisor: p.supervisorName && (
                  <>
                    <dt>{t.supervisor}</dt>
                    <dd>{p.supervisorName}</dd>
                  </>
                ),
                startDate: p.startDate && (
                  <>
                    <dt>{t.startDate}</dt>
                    <dd>{formatFullDate(p.startDate)}</dd>
                  </>
                ),
                targetDate: p.targetDate && (
                  <>
                    <dt>{t.targetDate}</dt>
                    <dd>{formatFullDate(p.targetDate)}</dd>
                  </>
                ),
                contractValue: data.canSeeMoney && p.contractValue && (
                  <>
                    <dt>{t.contract}</dt>
                    <dd>{inr(p.contractValue)}</dd>
                  </>
                ),
              }}
              extra={<RecordBranch kind="project" id={p.id} value={p.branchId} canEdit={can('projects.edit')} />}
              custom={p.custom}
              endpoint={`/api/projects/${p.id}`}
              canEdit={can('projects.edit')}
              queryKey={['project', p.id]}
            />
            <RelatedCustomRecords kind="project" id={p.id} label={p.name} />
          </>
          )
        }
      />
      {uploading && <UploadModal projectId={p.id} dealId={p.dealId ?? undefined} clientName={p.clientName} onClose={() => setUploading(false)} />}
      {bookingVisit && <BookVisit target={{ projectId: p.id, name: p.clientName, ref: projectNumber(p.number), phone: p.clientPhone }} onClose={() => setBookingVisit(false)} />}
      {reportFor && <ReportModal data={data} report={reportFor === 'new' || reportFor === 'other' ? null : reportFor} otherDay={reportFor === 'other'} onClose={() => setReportFor(null)} />}
      {reminding &&
        (() => {
          const m = data.milestones.find((x) => x.id === reminding);
          if (!m) return null;
          const left = (m.due ?? 0) - m.received;
          return (
            <SendQuote
              whatsappOnly
              title={pm.remindTitle(p.clientName)}
              initialMessage={t.paymentText(p.clientName, p.name, m.label, inr(left > 0 ? left : (m.due ?? 0)), workspace?.upiId ?? '')}
              number=""
              client={p.clientName}
              phone={p.clientPhone ?? ''}
              email=""
              total=""
              validUntil=""
              firm=""
              onClose={() => setReminding(null)}
              onCopy={() => undefined}
              onWhatsApp={(message) => {
                setReminding(null);
                window.open(`https://wa.me/${p.clientPhone ? p.clientPhone.replace(/\D/g, '') : ''}?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
              }}
            />
          );
        })()}
      {paying !== false && <PaymentModal data={data} milestoneId={paying} onClose={() => setPaying(false)} onSaved={(id) => setRecorded(id)} />}
      {recordedPayment && (
        <PaymentRecorded
          data={data}
          payment={recordedPayment}
          onClose={() => setRecorded(null)}
          onRaise={(milestoneId) => {
            setRecorded(null);
            void createInvoice({ projectId: p.id, milestoneId }).catch((e: Error) => setError(e));
          }}
        />
      )}
      {editingPayment && <PaymentModal data={data} milestoneId={editingPayment.milestoneId} payment={editingPayment} onClose={() => setEditingPayment(null)} />}
      {refunding && <RefundModal id={p.id} url={`/api/projects/${p.id}/refund`} left={data.refundable ?? 0} onClose={() => setRefunding(false)} onDone={() => queryClient.invalidateQueries()} />}
      {scheduling && <ScheduleModal data={data} onClose={() => setScheduling(false)} />}
      {stageFor && <StageModal projectId={p.id} stages={data.stages} stage={stageFor === 'new' ? null : stageFor} onClose={() => setStageFor(null)} />}
      {askDialog}
    </>
  );
}

function ProjectInvoices({ projectId }: { projectId: string }) {
  const pm = labels.projectMoney;
  const list = useQuery({ queryKey: ['invoices', `projectId=${projectId}`], queryFn: () => api<{ invoices: InvoiceRow[] }>(`/api/invoices?projectId=${projectId}`) });
  const rows = list.data?.invoices ?? [];
  return (
    <>
      <h2 className="card-title card-title-next">{pm.invoices}</h2>
      {rows.length === 0 ? (
        <p className="muted">{pm.noInvoices}</p>
      ) : (
        <table className="ptable">
          <thead>
            <tr>
              <th scope="col">{pm.number}</th>
              <th scope="col">{pm.date}</th>
              <th scope="col" className="r">{pm.amount}</th>
              <th scope="col" className="r wide-only">{pm.balance}</th>
              <th scope="col">{pm.status}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td><Link className="lk" to={`/app/invoices/${r.id}`}>{r.number ?? labels.invoices.draftNumber}</Link></td>
                <td>{formatFullDate(r.invoiceDate)}</td>
                <td className="r">{inr(r.total)}</td>
                <td className="r wide-only">{inr(r.balance)}</td>
                <td><span className={`pill ${invoiceState(r).look === 'success' ? 'pill-done' : r.overdue ? 'pill-late' : ''}`}>{r.overdue ? labels.invoices.overdue : invoiceState(r).label}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

function ReportModal({ data, report, otherDay, onClose }: { data: ProjectDetail; report: Report | null; otherDay?: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const trades = useProjectOptions().data?.trades ?? [];
  const current = data.stages.find((s) => s.status === 'in_progress') ?? data.stages.find((s) => s.status === 'not_started' && s.plannedStart !== null && s.plannedStart <= data.today);
  const yesterday = new Date(new Date(`${data.today}T00:00:00Z`).getTime() - 86_400_000).toISOString().slice(0, 10);
  const [v, setV] = useState({
    reportDate: report?.reportDate ?? (otherDay ? yesterday : data.today),
    stageId: report?.stageId ?? current?.id ?? null,
    workDone: report?.workDone ?? '',
    materials: report?.materials ?? '',
    issues: report?.issues ?? '',
    nextPlan: report?.nextPlan ?? '',
    weather: report?.weather ?? null,
    visitors: report?.visitors ?? '',
    sharedWithClient: report?.sharedWithClient ?? false,
  });
  const [delays, setDelays] = useState<Array<{ reason: string; hours: string; note: string }>>(() => (report?.delays ?? []).map((d) => ({ reason: d.reason, hours: String(d.hours), note: d.note ?? '' })));
  // The last report before this day, to repeat its crew and stage (Procore's Copy Daily Log, crew only).
  const previous = data.reports.find((r) => r.reportDate < v.reportDate);
  const [crew, setCrew] = useState<Record<string, number>>(() => Object.fromEntries((report?.manpower ?? []).map((m) => [m.trade, m.count])));
  const [files, setFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const stageOptions = data.stages.map((s) => ({ key: s.id, label: s.name }));
  const save = async () => {
    setErrors({});
    setError(null);
    if (v.workDone.trim() && !Object.values(crew).some(Boolean)) return setErrors({ manpower: t.manpowerNeeded });
    try {
      const res = await api<{ report: { id: string } }>(`/api/projects/${data.project.id}/reports`, {
        method: 'POST',
        json: {
          ...v,
          materials: v.materials || null,
          issues: v.issues || null,
          nextPlan: v.nextPlan || null,
          visitors: v.visitors || null,
          delays: delays.filter((d) => Number(d.hours) > 0).map((d) => ({ reason: d.reason, hours: Number(d.hours), note: d.note || null })),
          manpower: Object.entries(crew).map(([trade, count]) => ({ trade, count })),
        },
      });
      for (const [i, f] of files.entries()) {
        setProgress(t.uploading(i + 1, files.length));
        await uploadPhoto(data.project.id, { reportId: res.report.id }, f);
      }
      await queryClient.invalidateQueries({ queryKey: ['project'] });
      await queryClient.invalidateQueries({ queryKey: ['projects'] });
      onClose();
    } catch (e) {
      if (e instanceof ApiError && e.fields.length) setErrors(Object.fromEntries(e.fields.map((x) => [x.path, x.message])));
      setError(e as Error);
      setProgress(null);
    }
  };
  return (
    <ModalDialog onClose={onClose} shouldCloseOnEscapePress={false} width="medium">
      <ModalHeader>
        <ModalTitle>{report ? t.editReport : otherDay ? t.reportOtherDay : t.addReport}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <form
          id="dpr-form"
          className="form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <ErrorNotice error={error} />
          <div className="form-grid">
            <TextField
              id="dpr-date"
              label={t.reportDate}
              type="date"
              required
              value={v.reportDate}
              onChange={(reportDate) => {
                // A different day shows that day's report, or a blank one: never copy one day's data to another.
                const other = data.reports.find((r) => r.reportDate === reportDate);
                setV({ reportDate, stageId: other?.stageId ?? v.stageId, workDone: other?.workDone ?? '', materials: other?.materials ?? '', issues: other?.issues ?? '', nextPlan: other?.nextPlan ?? '', weather: other?.weather ?? null, visitors: other?.visitors ?? '', sharedWithClient: other?.sharedWithClient ?? false });
                setDelays((other?.delays ?? []).map((d) => ({ reason: d.reason, hours: String(d.hours), note: d.note ?? '' })));
                setCrew(Object.fromEntries((other?.manpower ?? []).map((m) => [m.trade, m.count])));
                setFiles([]);
              }}
              error={errors.reportDate}
            />
            <SelectField id="dpr-stage" label={t.reportStage} options={stageOptions} value={v.stageId} onChange={(stageId) => setV({ ...v, stageId })} clearable />
          </div>
          <TextAreaField id="dpr-work" label={t.workDone} required value={v.workDone} onChange={(workDone) => setV({ ...v, workDone })} error={errors.workDone} />
          <div className="field">
            <span className="field-legend">{t.photos}</span>
            <FilePick id="dpr-photos" accept="image/*" multiple files={files} onFiles={setFiles} />
          </div>
          <fieldset className="fieldset crew">
            <legend className="field-legend">{t.manpower}<span className="required" aria-hidden="true"> *</span></legend>
            {previous && previous.manpower.length > 0 && Object.values(crew).every((n) => !n) && (
              <span>
                <Button spacing="compact" onClick={() => setCrew(Object.fromEntries(previous.manpower.map((m) => [m.trade, m.count])))}>{t.sameCrew(formatFullDate(previous.reportDate))}</Button>
              </span>
            )}
            {errors.manpower && <span className="field-error" role="alert">{errors.manpower}</span>}
            <div className="crew-grid">
              {trades.map((trade) => (
                <div key={trade} className="crew-item">
                  <span className="crew-trade">{trade}</span>
                  <Counter label={trade} value={crew[trade] ?? 0} onChange={(n) => { setCrew((c) => ({ ...c, [trade]: n })); setErrors({}); }} />
                </div>
              ))}
            </div>
          </fieldset>
          {data.deliveries.some((dl) => dl.receivedOn === v.reportDate) && (
            <SectionMessage appearance="information" title={t.deliveriesToday}>
              <ul className="plain-list">
                {data.deliveries
                  .filter((dl) => dl.receivedOn === v.reportDate)
                  .map((dl) => (
                    <li key={dl.id}>
                      {`PO-${String(dl.orderNumber).padStart(4, '0')} ${dl.vendorName}: `}
                      {dl.lines.map((l) => `${l.description} ${l.quantity} ${l.unit}${l.rejected ? ` (${labels.purchase.rejectedShort(l.rejected)})` : ''}`).join(', ')}
                    </li>
                  ))}
              </ul>
              <p>{t.deliveriesTodayHint}</p>
            </SectionMessage>
          )}
          <TextAreaField id="dpr-issues" label={t.issues} value={v.issues} onChange={(issues) => setV({ ...v, issues })} rows={2} />
          <TextAreaField id="dpr-next" label={t.nextPlan} value={v.nextPlan} onChange={(nextPlan) => setV({ ...v, nextPlan })} rows={2} />
          <details className="fold">
            <summary><span className="fold-title">{t.moreDetail}</span><span className="t-detail fill">{t.moreDetailIn}</span><ChevronDownIcon label="" size="small" /></summary>
            <div className="stack-sm">
            <SelectField id="dpr-weather" label={t.weather} options={Object.entries(t.weathers).map(([key, label]) => ({ key, label }))} value={v.weather} onChange={(weather) => setV({ ...v, weather: weather as typeof v.weather })} clearable />
          <TextAreaField id="dpr-materials" label={t.materialsOther} value={v.materials} onChange={(materials) => setV({ ...v, materials })} rows={2} />
          <fieldset className="fieldset">
            <legend className="field-legend">{t.delays}</legend>
            {delays.map((d, i) => (
              <div key={i} className="form-grid delay-row">
                <SelectField id={`dl-r-${i}`} label={t.delayReason} options={Object.entries(t.delayReasons).map(([key, label]) => ({ key, label }))} value={d.reason} onChange={(reason) => setDelays(delays.map((x, j) => (j === i ? { ...x, reason: reason ?? 'other' } : x)))} />
                <TextField id={`dl-h-${i}`} label={t.delayHours} inputMode="decimal" value={d.hours} onChange={(hours) => setDelays(delays.map((x, j) => (j === i ? { ...x, hours } : x)))} />
                <TextField id={`dl-n-${i}`} label={t.delayNote} value={d.note} onChange={(note) => setDelays(delays.map((x, j) => (j === i ? { ...x, note } : x)))} />
              </div>
            ))}
            <span>
              <Button iconBefore={AddIcon} spacing="compact" onClick={() => setDelays([...delays, { reason: 'rain', hours: '', note: '' }])}>{t.addDelay}</Button>
            </span>
          </fieldset>
          <TextField id="dpr-visitors" label={t.visitors} value={v.visitors} onChange={(visitors) => setV({ ...v, visitors })} hint={t.visitorsHint} />
            </div>
          </details>
          <Checkbox label={t.shareWithClient} isChecked={v.sharedWithClient} onChange={(e) => setV({ ...v, sharedWithClient: e.currentTarget.checked })} />
          {progress && <p className="muted" role="status">{progress}</p>}
        </form>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button type="submit" form="dpr-form" appearance="primary" isLoading={progress !== null}>{labels.common.save}</Button>
      </ModalFooter>
    </ModalDialog>
  );
}

/** Project panel on a deal page: open the project, or start one. */
export function DealProject({ dealId, onStart }: { dealId: string; onStart: () => void }) {
  const { can } = useSession();
  const query = useQuery({ queryKey: ['projects', 'deal', dealId], queryFn: () => api<{ projects: ProjectRow[] }>(`/api/projects?dealId=${dealId}`) });
  const existing = query.data?.projects[0];
  if (query.isPending) return null;
  return existing ? (
    <Link to={`/app/projects/${existing.id}`} className="followup-main">
      <span className="followup-name">{`${projectNumber(existing.number)} · ${existing.name}`}</span>
      <span className="followup-when">{[t.status[existing.status], t.progress(existing.progress), existing.currentStage ? t.current(existing.currentStage) : null].filter(Boolean).join(' · ')}</span>
    </Link>
  ) : can('projects.create') ? (
    <div>
      <Button onClick={onStart}>{t.start}</Button>
    </div>
  ) : (
    <p className="muted">{labels.jobBooking.noProjectTitle}</p>
  );
}

function PaymentModal({ data, milestoneId, payment, onClose, onSaved }: { data: ProjectDetail; milestoneId: string | null; payment?: ProjectDetail['payments'][number]; onClose: () => void; /** A new payment has been written down. */ onSaved?: (id: string) => void }) {
  const queryClient = useQueryClient();
  const pw = labels.payment;
  const leftOn = (id: string | null) => {
    const m = data.milestones.find((x) => x.id === id);
    return m && m.due !== null ? Math.max(0, m.due - m.received) : 0;
  };
  // Money is usually for the next step still owed, so that one is chosen.
  const [start] = useState(() => (payment ? payment.milestoneId : (milestoneId ?? data.milestones.find((m) => m.due !== null && m.due > m.received)?.id ?? null)));
  const [step, setStep] = useState<string | null>(start);
  const [v, setV] = useState<PaymentValues>(() =>
    emptyPayment(
      payment
        ? { amount: String(payment.amount), date: payment.receivedOn, mode: payment.mode, reference: payment.reference ?? '', account: payment.depositTo ?? '', tds: payment.tds ? String(payment.tds) : '', charges: payment.bankCharges ? String(payment.bankCharges) : '', note: payment.note ?? '' }
        : { amount: leftOn(start) ? String(leftOn(start)) : '', date: data.today },
    ),
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const base = `/api/projects/${data.project.id}/payments`;
  const n = (x: string) => Number(x.replace(/,/g, '')) || 0;
  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setErrors({});
    setError(null);
    try {
      await work();
      await queryClient.invalidateQueries();
      onClose();
    } catch (e) {
      if (e instanceof ApiError && e.fields.length) setErrors(Object.fromEntries(e.fields.map((x) => [x.path, x.message])));
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  const save = () =>
    run(async () => {
      const json = { milestoneId: step, amount: n(v.amount), tds: n(v.tds), bankCharges: n(v.charges), receivedOn: v.date, mode: v.mode, reference: v.reference || null, depositTo: v.account || null, note: v.note || null };
      const res = await api<{ payment?: { id: string } }>(payment ? `${base}/${payment.id}` : base, { method: payment ? 'PATCH' : 'POST', json, quiet: !payment });
      if (payment) toast(pw.changed);
      else if (res.payment) onSaved?.(res.payment.id);
      else toast(pw.saved);
    });
  const stepLeft = step && !payment ? leftOn(step) : 0;
  const after = Math.round(stepLeft - n(v.amount) - n(v.tds) - n(v.charges));
  return (
    <PaymentWindow
      id="pay"
      title={payment ? pw.edit : undefined}
      button={payment ? labels.common.save : undefined}
      about={[data.project.clientName, projectNumber(data.project.number), !payment && (data.figures?.balance ?? 0) > 0 && `${labels.projectView.toCollect} ${inr(data.figures!.balance!)}`].filter(Boolean).join(' · ')}
      v={v}
      onChange={(patch) => setV({ ...v, ...patch })}
      received
      own={payment?.number ? `PR-${String(payment.number).padStart(4, '0')}` : null}
      amountError={errors.amount}
      account={{ label: pw.into, options: ['Bank account', 'Cash', 'UPI'] }}
      tds
      charges
      before={
        <SelectField
          id="pay-ms"
          label={pw.step}
          options={data.milestones.map((x) => ({ key: x.id, label: [x.label, leftOn(x.id) > 0 ? inr(leftOn(x.id)) : null].filter(Boolean).join(' · ') }))}
          value={step}
          onChange={(id) => {
            // The amount follows the step until another one is typed.
            if (!payment && (!v.amount || n(v.amount) === leftOn(step))) setV({ ...v, amount: leftOn(id) ? String(leftOn(id)) : '' });
            setStep(id);
          }}
          clearable
        />
      }
      summary={stepLeft > 0 && n(v.amount) > 0 && after !== 0 ? (after > 0 ? pw.left(inr(after)) : pw.over(inr(-after))) : null}
      over={after < 0}
      error={error}
      busy={busy}
      disabled={!n(v.amount) || (stepLeft > 0 && after < 0)}
      extra={
        payment && (
          <Button appearance={confirmDelete ? 'danger' : 'subtle'} onClick={() => (confirmDelete ? void run(() => api(`${base}/${payment.id}`, { method: 'DELETE' })) : setConfirmDelete(true))}>
            {confirmDelete ? labels.documents.deleteYes : t.deletePayment}
          </Button>
        )
      }
      onSave={() => void save()}
      onClose={onClose}
    />
  );
}

function ScheduleModal({ data, onClose }: { data: ProjectDetail; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [rows, setRows] = useState(() => data.milestones.map((m) => ({ id: m.id as string | undefined, key: m.id, label: m.label, percent: String(Number(m.percent)), stageId: m.stageId })));
  const [error, setError] = useState<Error | null>(null);
  const total = Math.round(rows.reduce((sum, r) => sum + (Number(r.percent) || 0), 0) * 100) / 100;
  const stageOptions = data.stages.map((s) => ({ key: s.id, label: s.name }));
  const set = (key: string, patch: Partial<(typeof rows)[number]>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const save = async () => {
    setError(null);
    try {
      await api(`/api/projects/${data.project.id}/milestones`, { method: 'PUT', json: { milestones: rows.map((r) => ({ id: r.id, label: r.label, percent: Number(r.percent) || 0, stageId: r.stageId })) } });
      await queryClient.invalidateQueries({ queryKey: ['project'] });
      onClose();
    } catch (e) {
      setError(e as Error);
    }
  };
  return (
    <ModalDialog onClose={onClose} shouldCloseOnEscapePress={false} width="medium">
      <ModalHeader>
        <ModalTitle>{t.editSchedule}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <ul className="quote-items">
            {rows.map((r) => (
              <li key={r.key} className="quote-item">
                <div className="form-grid">
                  <TextField id={`ms-l-${r.key}`} label={t.milestoneLabel} value={r.label} onChange={(label) => set(r.key, { label })} />
                  <TextField id={`ms-p-${r.key}`} label={t.milestonePercent} inputMode="decimal" value={r.percent} onChange={(percent) => set(r.key, { percent })} />
                </div>
                <SelectField id={`ms-s-${r.key}`} label={t.milestoneStage} options={stageOptions} value={r.stageId} onChange={(stageId) => set(r.key, { stageId })} clearable placeholder={t.milestoneStart} />
                <div>
                  <Button appearance="subtle" spacing="compact" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}>{labels.quotes.removeItem}</Button>
                </div>
              </li>
            ))}
          </ul>
          <div>
            <Button iconBefore={AddIcon} onClick={() => setRows((rs) => [...rs, { id: undefined, key: `n${rs.length}${Date.now()}`, label: '', percent: '', stageId: null }])}>{t.addMilestone}</Button>
          </div>
          <p className={total === 100 ? 'muted' : 'text-danger'}>{`${t.scheduleTotal(total)}${total === 100 ? '' : `. ${t.scheduleMust}`}`}</p>
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button appearance="primary" isDisabled={total !== 100} onClick={() => void save()}>{labels.common.save}</Button>
      </ModalFooter>
    </ModalDialog>
  );
}

