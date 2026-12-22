import { RecordBranch } from '../../components/Branch';
import { ProjectWarranty } from './ProjectWarranty';
import { RelatedCustomRecords } from '../custom/CustomRecords';
import { LabourTab, MaterialsTab } from './SiteOps';
import { LayoutCards } from '../../components/LayoutCards';
import { Checkbox } from '@atlaskit/checkbox';
import Button, { IconButton, LinkButton } from '../../ui/Button';
import EmptyState from '@atlaskit/empty-state';
import Lozenge from '../../components/Lozenge';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import SectionMessage from '@atlaskit/section-message';
import Textfield from '@atlaskit/textfield';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader, Panel } from '../../components/common';
import { SelectField, TextAreaField, TextField, MoneyField } from '../../components/fields';
import { api, ApiError } from '../../lib/api';
import { formatDate, formatFullDate, formatPhone, whatsappUrl } from '../../lib/leads';
import { HsAdd, HsCard, HsRecord } from '../../components/HsRecord';
import { RecordTasks } from '../tasks/TaskParts';
import { Initials } from '../../components/Initials';
import { CameraIcon, EditIcon, PhoneIcon, RupeeIcon } from '../../ui/icons';
import { SendQuote } from '../quotations/SendQuote';
import { Journey } from '../../components/Journey';
import { BookVisit } from '../visits/BookVisit';
import { ProjectTiles } from './ProjectHub';
import {
  isLate,
  photoUrl,
  uploadPhoto,
  projectNumber,
  statusAppearance,
  useProjectOptions,
  type ProjectDetail,
  type ProjectRow,
  type Report,
  type Stage,
} from '../../lib/projects';
import { PersonField } from '../../components/People';
import { labels } from '../../labels';
import { useNewQuote } from '../../lib/quotations';
import { Activity, Overview, Quotes, Site, Team, Visits } from './ProjectHub';
import { mediaSrc, ProjectGallery } from '../../components/media/Gallery';
import { TaskBoardPage } from '../tasks/TaskBoard';
import { Budget, ChangeOrders, PunchList, Rfis, Selections, Timeline, useClientLink, useProjectTools } from './ProjectTools';
import { toast } from '../../components/Toast';
import { useIsMobile } from '../../shell/use-is-mobile';
import { MapPlace } from '../../components/MapPlace';
import { MapsLink } from '../../components/MapsLink';
import { useSession } from '../../session/SessionProvider';
import { ProjectPurchase } from '../purchase/PurchasePages';
import { useCreateInvoice } from '../invoices/InvoicePages';
import type { InvoiceRow } from '../../lib/invoices';
import { RecordDocuments } from '../documents/DocumentsPages';
import { DataTable } from '../../components/DataTable';
import { MoreActions } from '../../components/Record';

const t = labels.projects;
const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const statusOptions = Object.entries(t.status).map(([key, label]) => ({ key, label }));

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
    { key: 'active', label: t.active },
    { key: 'completed', label: t.status.completed },
    { key: 'all', label: t.all },
  ];
  const projects = query.data?.projects ?? [];
  const isMobile = useIsMobile();
  const seg = (
    <div className="seg" role="group">
      {tabs.map((tab) => (
        <button key={tab.key} type="button" aria-pressed={status === tab.key} className={status === tab.key ? 'is-on' : undefined} onClick={() => set('status', tab.key === 'active' ? '' : tab.key)}>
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
  const empty = <EmptyState header={t.empty} description={t.emptyBody} />;
  const statusFilter = Object.values(t.status).map((v) => ({ value: v, label: v }));
  return (
    <>
      <PageHeader crumbs={[{ label: labels.sections.work }]} title={t.title} actions={can('projects.create') && <LinkButton appearance="primary" href="/app/projects/new">{t.add}</LinkButton>} />
      <ErrorNotice error={query.error} />
      <div className="list-panel">
        {query.isPending && !query.data ? (
          <Loading />
        ) : isMobile ? (
          <>
            <div className="toolbar">
              {seg}
              {searchBox}
            </div>
            {projects.length === 0 ? (
              empty
            ) : (
              <ul className="project-list">
                {projects.map((p) => (
                  <li key={p.id}>
                    <Link to={`/app/projects/${p.id}`} className="project-card">
                      {p.coverUrl && <img className="project-card-cover" src={mediaSrc(p.coverUrl)} alt="" loading="lazy" />}
                      <span className="project-card-head">
                        <span className="project-card-title">{p.name}</span>
                        <Lozenge appearance={statusAppearance[p.status] ?? 'default'}>{t.status[p.status]}</Lozenge>
                      </span>
                      <span className="muted">{[projectNumber(p.number), p.clientName, p.siteAddress].filter(Boolean).join(' · ')}</span>
                      <meter className="bar-meter" min={0} max={100} value={p.progress} aria-label={t.progress(p.progress)} />
                      <span className="project-card-meta">
                        <span>{t.progress(p.progress)}</span>
                        {p.currentStage && p.status !== 'completed' && <span>{t.current(p.currentStage)}</span>}
                        {p.lateStages > 0 && <span className="text-danger">{t.late(p.lateStages)}</span>}
                        {p.overdue && <span className="text-danger">{t.overdue}</span>}
                        {p.targetDate && <span>{`${t.targetDate}: ${formatDate(p.targetDate)}`}</span>}
                        <span>{p.lastReport ? t.lastReport(formatDate(p.lastReport)) : t.noReport}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <DataTable
            id="projects"
            noun={t.count}
            rows={projects}
            rowKey={(p) => p.id}
            rowHref={(p) => `/app/projects/${p.id}`}
            exportName="projects"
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
                    {p.coverUrl ? <img className="cell-thumb" src={mediaSrc(p.coverUrl)} alt="" loading="lazy" /> : <span className="cell-thumb cell-thumb-empty" aria-hidden="true" />}
                    <span>
                      <Link to={`/app/projects/${p.id}`} className="strong" onClick={(e) => e.stopPropagation()}>{p.name}</Link>
                      <span className="cell-sub">{projectNumber(p.number)}</span>
                    </span>
                  </span>
                ),
              },
              { key: 'client', label: t.colClient, value: (p) => p.clientName, render: (p) => p.clientName ?? '—' },
              { key: 'status', label: labels.leads.status, value: (p) => t.status[p.status] ?? p.status, filter: statusFilter, render: (p) => <Lozenge appearance={statusAppearance[p.status] ?? 'default'}>{t.status[p.status]}</Lozenge> },
              {
                key: 'stage',
                label: t.colStage,
                value: (p) => (p.status !== 'completed' ? p.currentStage : null),
                render: (p) => (
                  <>
                    {p.status !== 'completed' ? (p.currentStage ?? '—') : '—'}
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
                  <span className="cell-meter">
                    <meter className="bar-meter" min={0} max={100} value={p.progress} aria-label={t.progress(p.progress)} />
                    <span className="num">{`${p.progress}%`}</span>
                  </span>
                ),
              },
              { secondary: true, key: 'target', label: t.targetDate, value: (p) => p.targetDate, filter: 'date', render: (p) => <span className={p.overdue ? 'text-danger' : undefined}>{p.targetDate ? formatDate(p.targetDate) : '—'}</span> },
              { key: 'report', label: t.colReport, value: (p) => p.lastReport, filter: 'date', render: (p) => (p.lastReport ? formatDate(p.lastReport) : t.noReport) },
            ]}
          />
        )}
      </div>
    </>
  );
}

/** New project page, or edit when an id is given. */
export function ProjectForm() {
  const { id } = useParams();
  const query = useQuery({ queryKey: ['project', id], queryFn: () => api<ProjectDetail>(`/api/projects/${id}`), enabled: Boolean(id) });
  if (id && query.isPending) return <Loading />;
  if (id && !query.data) return <ErrorNotice error={query.error} />;
  return <ProjectFormInner data={query.data} />;
}

function ProjectFormInner({ data }: { data?: ProjectDetail }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const p = data?.project;
  const [v, setV] = useState({
    name: p?.name ?? '',
    clientName: p?.clientName ?? '',
    clientPhone: p?.clientPhone ?? '',
    siteAddress: p?.siteAddress ?? '',
    status: p?.status ?? 'planning',
    startDate: p?.startDate ?? '',
    targetDate: p?.targetDate ?? '',
    contractValue: p?.contractValue ? String(p.contractValue) : '',
    managerId: p?.managerId ?? null,
    supervisorId: p?.supervisorId ?? null,
    notes: p?.notes ?? '',
    jobType: p?.jobType ?? 'full_home',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    setErrors({});
    setError(null);
    try {
      const json = {
        ...v,
        clientPhone: v.clientPhone || null,
        siteAddress: v.siteAddress || null,
        startDate: v.startDate || null,
        targetDate: v.targetDate || null,
        contractValue: v.contractValue ? Number(v.contractValue.replace(/,/g, '')) : null,
        notes: v.notes || null,
      };
      const res = p
        ? await api<{ project: { id: string } }>(`/api/projects/${p.id}`, { method: 'PATCH', json })
        : await api<{ project: { id: string } }>('/api/projects', { method: 'POST', json: { ...json, withStages: v.jobType !== 'custom' } });
      await queryClient.invalidateQueries({ queryKey: ['projects'] });
      await queryClient.invalidateQueries({ queryKey: ['project'] });
      navigate(`/app/projects/${res.project.id}`, { replace: true });
    } catch (e) {
      if (e instanceof ApiError && e.fields.length) setErrors(Object.fromEntries(e.fields.map((x) => [x.path, x.message])));
      setError(e as Error);
    } finally {
      setSaving(false);
    }
  };
  return (
    <>
      <PageHeader
        crumbs={[{ label: p ? p.name : t.title, to: p ? `/app/projects/${p.id}` : '/app/projects' }]} title={p ? t.edit : t.newTitle} />
      <form
        className="stack"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <ErrorNotice error={error} />
        <Panel>
          <div className="form-grid">
            <TextField id="pr-name" label={t.name} required value={v.name} onChange={(name) => setV({ ...v, name })} error={errors.name} />
            <TextField id="pr-client" label={t.client} required value={v.clientName} onChange={(clientName) => setV({ ...v, clientName })} error={errors.clientName} />
            <TextField id="pr-phone" label={t.clientPhone} type="tel" inputMode="tel" value={v.clientPhone} onChange={(clientPhone) => setV({ ...v, clientPhone })} error={errors.clientPhone} />
            {p && <SelectField id="pr-status" label={labels.common.statusLabel} options={statusOptions} value={v.status} onChange={(status) => setV({ ...v, status: (status ?? 'planning') as typeof v.status })} />}
            <TextField id="pr-start" label={t.startDate} type="date" value={v.startDate} onChange={(startDate) => setV({ ...v, startDate })} />
            <TextField id="pr-target" label={t.targetDate} type="date" value={v.targetDate} onChange={(targetDate) => setV({ ...v, targetDate })} error={errors.targetDate} />
            <TextField id="pr-value" label={t.contractValue} inputMode="numeric" value={v.contractValue} onChange={(contractValue) => setV({ ...v, contractValue })} error={errors.contractValue} hint={t.contractHint} />
            {!p && <SelectField id="pr-type" label={t.jobType} options={Object.entries(t.jobTypes).map(([key, label]) => ({ key, label }))} value={v.jobType} onChange={(jobType) => setV({ ...v, jobType: jobType ?? 'full_home' })} />}
            <PersonField id="pr-manager" label={t.manager} value={v.managerId} onChange={(managerId) => setV({ ...v, managerId })} clearable />
            <PersonField id="pr-supervisor" label={t.supervisor} value={v.supervisorId} onChange={(supervisorId) => setV({ ...v, supervisorId })} clearable />
          </div>
          <TextAreaField id="pr-address" label={t.siteAddress} value={v.siteAddress} onChange={(siteAddress) => setV({ ...v, siteAddress })} />
          <TextAreaField id="pr-notes" label={t.notes} value={v.notes} onChange={(notes) => setV({ ...v, notes })} />
        </Panel>
        <div className="form-actions">
          <Button type="submit" appearance="primary" isLoading={saving}>{labels.common.save}</Button>
          <LinkButton appearance="subtle" href={p ? `/app/projects/${p.id}` : '/app/projects'}>{labels.common.cancel}</LinkButton>
        </div>
      </form>
    </>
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
  const [reportFor, setReportFor] = useState<Report | 'new' | 'other' | null>(null);
  const [stageFor, setStageFor] = useState<Stage | 'new' | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [bookingVisit, setBookingVisit] = useState(false);
  const pv = labels.projectView;
  // The project hub (Procore project tools, Buildertrend job): each tab has its own address, /app/projects/:id/:tab.
  type Tab = 'overview' | 'photos' | 'board' | 'schedule' | 'site' | 'visits' | 'reports' | 'quotes' | 'changes' | 'selections' | 'punch' | 'warranty' | 'rfis' | 'purchase' | 'materials' | 'labour' | 'money' | 'documents' | 'team' | 'activity';
  const tabKeys: Tab[] = ['overview', 'photos', 'board', 'schedule', 'site', 'visits', 'reports', 'quotes', 'changes', 'selections', 'punch', 'warranty', 'rfis', 'purchase', 'materials', 'labour', 'money', 'documents', 'team', 'activity'];
  // Older and natural names for tabs still open the right one (/quotations, /payments, /snags…).
  const legacy: Record<string, Tab> = { stages: 'schedule', timeline: 'schedule', payments: 'money', budget: 'money', invoices: 'money', quotations: 'quotes', tasks: 'board', gallery: 'photos', media: 'photos', snags: 'punch', 'change-orders': 'changes', reports: 'reports' };
  const { tab: tabParam } = useParams();
  const [params] = useSearchParams();
  const wanted = tabParam ?? params.get('tab') ?? 'overview';
  const tab: Tab = (tabKeys as string[]).includes(wanted) ? (wanted as Tab) : (legacy[wanted] ?? 'overview');
  const base = `/app/projects/${p.id}`;
  const setTab = (k: Tab) => navigate(k === 'overview' ? base : `${base}/${k}`);
  const tools = useProjectTools(p.id).data;
  const clientLink = useClientLink(p.id);
  const newQuote = useNewQuote();
  const [confirmDone, setConfirmDone] = useState<Stage | null>(null);
  const [paying, setPaying] = useState<string | null | false>(false);
  const [moneyError] = useState<Error | null>(null);
  const createInvoice = useCreateInvoice();
  const [editingPayment, setEditingPayment] = useState<ProjectDetail['payments'][number] | null>(null);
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
      await refresh();
      if (undo && status !== 'not_started') toast(status === 'done' ? pv.done(s.name) : pv.started(s.name), { actions: [{ label: labels.home.t.undo, run: () => void setStageStatus(s, s.status, false) }] });
    } catch (e) {
      setError(e as Error);
    }
  };
  const stageName = (id: string | null) => data.stages.find((s) => s.id === id)?.name ?? null;
  const todaysReport = data.reports.find((r) => r.reportDate === data.today);
  const workersText = (r: Report) => r.manpower.map((m) => `${m.trade} × ${m.count}`).join(', ');
  const share = (r: Report) => {
    const text = t.reportText(p.name, formatFullDate(r.reportDate), r.workDone, workersText(r), r.nextPlan ?? '');
    window.open(`https://wa.me/${p.clientPhone ? p.clientPhone.replace(/\D/g, '') : ''}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };
  const shareTeam = (r: Report) => {
    const text = t.teamText(p.name, formatFullDate(r.reportDate), r.workDone, workersText(r), r.materials ?? '', r.issues ?? '', r.nextPlan ?? '');
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };
  // From the one source of figures (includes approved change orders), never worked out here.
  const balance = data.figures?.balance ?? 0;
  const pm = labels.projectMoney;
  const dueNow = data.milestones.filter((m) => m.isDue && m.due && m.received < m.due);
  const dueTotal = dueNow.reduce((n, m) => n + (m.due! - m.received), 0);
  const [reminding, setReminding] = useState<string | null>(null);
  const projectInvoices = useQuery({ queryKey: ['invoices', `projectId=${p.id}`], enabled: tab === 'money' && can('invoices.view'), queryFn: () => api<{ invoices: InvoiceRow[] }>(`/api/invoices?projectId=${p.id}`) }).data?.invoices ?? [];
  /** The invoice already raised for an instalment, so "Raise invoice" is not offered twice. */
  const invoiceFor = (milestoneId: string) => projectInvoices.find((x) => x.milestoneId === milestoneId && x.status !== 'void') ?? null;

  return (
    <>
      <HsRecord
        back={{ to: '/app/projects', label: t.title }}
        highlight={
          <>
            {data.coverUrl ? (
              <Link to={`/app/projects/${p.id}/photos`} className="hs-avatar" aria-label={labels.hub.tabs.photos}>
                <img className="header-cover" src={mediaSrc(data.coverUrl)} alt="" />
              </Link>
            ) : (
              <span className="hs-avatar">
                <Initials name={p.name} title={false} />
              </span>
            )}
            <h1 className="hs-name">{p.name}</h1>
            <span className="hs-tags">
              <Lozenge appearance={statusAppearance[p.status] ?? 'default'}>{t.status[p.status]}</Lozenge>
              {(p.status === 'in_progress' || p.status === 'planning') && data.stages.length > 0 && <Lozenge appearance={data.lateStages > 0 || data.overdue ? 'removed' : 'success'}>{data.lateStages > 0 || data.overdue ? pv.late : pv.onTime}</Lozenge>}
            </span>
            <span className="hs-sub">
              {[projectNumber(p.number), p.siteAddress?.split('\n')[0]].filter(Boolean).join(' · ')}
              {p.clientPhone && (
                <>
                  {' · '}
                  <a className="lk" href={`tel:${p.clientPhone}`}>{formatPhone(p.clientPhone)}</a>
                </>
              )}
              {[p.managerName ? pv.manager(p.managerName) : null, p.supervisorName ? pv.supervisor(p.supervisorName) : null, p.startDate && p.targetDate ? pv.dates(formatDate(p.startDate), formatDate(p.targetDate)) : null].filter(Boolean).map((x) => ` · ${x}`).join('')}
              {can('projects.edit') && (
                <>
                  {' · '}
                  <Link className="lk" to={`/app/projects/${p.id}/edit`}>{labels.common.edit}</Link>
                </>
              )}
            </span>
          </>
        }
        hub
        strip={<Journey from="project" id={p.id} here="project" />}
        buttons={[]}
        primary={
          <>
            {can('projects.edit') && <Button appearance="primary" iconBefore={CameraIcon} onClick={() => setReportFor(todaysReport ?? 'new')}>{todaysReport ? t.editReport : t.addReport}</Button>}
            <LinkButton iconBefore={PhoneIcon} href={p.clientPhone ? `tel:${p.clientPhone}` : '#'} isDisabled={!p.clientPhone}>{labels.leads.call}</LinkButton>
            <LinkButton href={p.clientPhone ? whatsappUrl(p.clientPhone) : '#'} target="_blank" isDisabled={!p.clientPhone}>{labels.leads.whatsapp}</LinkButton>
          </>
        }
        more={
              <MoreActions
                label={labels.invoices.more}
                items={[
                  // Less frequent project actions live here, not in a second row of buttons on the overview.
                  can('projects.edit') && can('tasks.create') && p.status !== 'completed' && tools && !tools.tradeTasksMade && {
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
                  can('projects.edit') && p.status !== 'completed' && { label: labels.hub.complete, onClick: () => navigate(`${base}?do=complete`) },
                  can('projects.edit') && {
                    label: labels.ptools.shareClientPage,
                    onClick: async () => {
                      const win = window.open('', '_blank');
                      try {
                        const { url, phone } = await clientLink();
                        const target = `https://wa.me/${phone ? phone.replace(/\D/g, '') : ''}?text=${encodeURIComponent(labels.ptools.clientShareText(p.name, url))}`;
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
                  can('site_visits.create') && { label: labels.recordActions.visit!, onClick: () => setBookingVisit(true) },
                  can('quotations.create') && { label: labels.quotes.newQuote, onClick: () => void newQuote({ projectId: p.id }).catch((e: Error) => setError(e)) },
                  can('projects.delete') && { label: labels.common.delete, onClick: () => setConfirmDelete(true) },
                ]}
              />
        }
        about={null}
        tabs={(() => {
        const allTabs: Array<{ key: Tab; label: string; count?: number }> = [
          { key: 'overview', label: labels.hub.tabs.overview },
          { key: 'photos', label: labels.hub.tabs.photos },
          ...(can('tasks.view') ? [{ key: 'board' as const, label: labels.hub.tabs.board }] : []),
          { key: 'schedule', label: labels.hub.tabs.schedule, count: data.stages.length },
          { key: 'site', label: labels.hub.tabs.site },
          ...(can('site_visits.view') ? [{ key: 'visits' as const, label: labels.hub.tabs.visits }] : []),
          { key: 'reports', label: labels.hub.tabs.reports, count: data.reports.length },
          ...(can('quotations.view') ? [{ key: 'quotes' as const, label: labels.hub.tabs.quotes }] : []),
          ...(data.canSeeMoney ? [{ key: 'changes' as const, label: labels.hub.tabs.changes, count: tools?.changeOrders.length }] : []),
          { key: 'selections', label: labels.hub.tabs.selections, count: tools?.selections.length },
          { key: 'punch', label: labels.hub.tabs.punch, count: tools?.punch.filter((x) => x.status !== 'closed').length },
          { key: 'warranty', label: labels.hub.tabs.warranty },
          { key: 'rfis', label: labels.hub.tabs.rfis, count: tools?.rfis.filter((x) => x.status === 'open').length },
          ...(can('purchase.view') ? [{ key: 'purchase' as const, label: labels.hub.tabs.purchase }] : []),
          { key: 'materials', label: labels.hub.tabs.materials },
          { key: 'labour', label: labels.hub.tabs.labour },
          ...(data.canSeeMoney ? [{ key: 'money' as const, label: labels.hub.tabs.money }] : []),
          ...(can('documents.view') ? [{ key: 'documents' as const, label: labels.hub.tabs.documents }] : []),
          { key: 'team', label: labels.hub.tabs.team },
          { key: 'activity', label: labels.hub.tabs.activity },
        ];
          // Six main tabs; the project's other tools sit under More, so the tab row stays one line.
          const mainKeys: Tab[] = ['overview', 'schedule', 'board', 'reports', 'photos', 'visits', 'money', 'purchase', 'documents', 'changes'];
          allTabs.sort((x, y) => (mainKeys.indexOf(x.key) + 1 || 99) - (mainKeys.indexOf(y.key) + 1 || 99));
          const extra = allTabs.filter((x) => !mainKeys.includes(x.key));
          return [...allTabs.filter((x) => mainKeys.includes(x.key)), { key: 'more', label: labels.hub.moreTabs, count: extra.reduce((n, x) => n + (x.count ?? 0), 0) || undefined, items: extra.map((x) => ({ key: x.key, label: x.label, count: x.count })) }];
        })()}
        active={tab}
        onTab={(k: string) => setTab(k as Tab)}
        lead={
          (
            <>
              {data.stages.length > 0 && (
                <nav className="card journey stage-strip" aria-label={t.stages}>
                  <ol className="jsteps">
                    {data.stages.map((st) => (
                      <li key={st.id} className="journey-step">
                        <button type="button" className={`jstep${st.status === 'done' ? ' is-done' : isLate(st, data.today) ? ' is-late' : st.status === 'in_progress' ? ' is-now' : ''}`} onClick={() => (can('projects.edit') ? setStageFor(st) : setTab('schedule'))}>
                          <span>{st.name}</span>
                        </button>
                      </li>
                    ))}
                  </ol>
                  {(() => {
                    const now = data.stages.find((x) => x.status === 'in_progress') ?? data.stages.find((x) => x.status !== 'done');
                    return now ? <p className="stage-strip-now">{pv.stageNow(data.stages.indexOf(now) + 1, data.stages.length, now.name)}</p> : null;
                  })()}
                </nav>
              )}
              {tab === 'overview' && <ProjectTiles data={data} tools={tools} base={base} />}
              {tab === 'money' &&
                data.canSeeMoney &&
                dueNow.map((m) => {
                  const inv = invoiceFor(m.id);
                  return (
                    <section key={m.id} className="card card-late whats-next">
                      <span className="ic ic-late" aria-hidden="true"><RupeeIcon label="" /></span>
                      <span className="item-main">
                        <span className="item-title">{pm.dueTitle(m.label, inr(m.due! - m.received))}</span>
                        <span className="item-detail">{pm.dueSub(inr(m.received), inr(m.due!), inv?.number ?? (inv ? labels.invoices.draftNumber : null))}</span>
                      </span>
                      <span className="item-acts">
                        {inv ? (
                          <LinkButton appearance="primary" href={`/app/invoices/${inv.id}`}>{pm.openInvoice}</LinkButton>
                        ) : (
                          can('invoices.create') && <Button appearance="primary" onClick={() => void createInvoice({ projectId: p.id, milestoneId: m.id }).catch((e: Error) => setError(e))}>{labels.hub.raiseInvoice}</Button>
                        )}
                        {can('projects.edit') && <Button onClick={() => setPaying(m.id)}>{t.recordPayment}</Button>}
                        {can('projects.edit') && <Button onClick={() => setReminding(m.id)}>{t.remindPayment}</Button>}
                      </span>
                    </section>
                  );
                })}
            </>
          )
        }
        main={
          <div className="stack">
      <ErrorNotice error={error} />
            {tab === 'board' ? <TaskBoardPage projectId={p.id} embedded /> : (
              <>
          <>
            {tab === 'overview' && <Overview data={data} tools={tools} base={base} onStart={(st) => void setStageStatus(st, 'in_progress')} onDone={(st) => void setStageStatus(st, 'done')} onStage={(st) => setStageFor(st)} />}
            {tab === 'photos' && <ProjectGallery projectId={p.id} canEdit={can('projects.edit')} />}
            {tab === 'site' && <Site data={data} />}
            {tab === 'materials' && <MaterialsTab projectId={p.id} projectName={p.name} />}
            {tab === 'labour' && <LabourTab projectId={p.id} />}
            {tab === 'visits' && <Visits data={data} />}
            {tab === 'quotes' && <Quotes data={data} />}
            {tab === 'team' && <Team data={data} tools={tools} />}
            {tab === 'warranty' && <ProjectWarranty projectId={p.id} completedOn={p.completedOn ?? null} completed={p.status === 'completed'} />}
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
                              <p className="text-danger">
                                <strong>{`${t.issues}: `}</strong>
                                {r.issues}{' '}
                                {can('tasks.create') && (
                                  <Button
                                    spacing="compact"
                                    appearance="subtle"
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
                                    <img src={photoUrl(p.id, ph)} alt="" loading="lazy" />
                                  </a>
                                ))}
                              </div>
                            )}
                            <div className="quick-actions">
                              <Button appearance="subtle" spacing="compact" onClick={() => share(r)}>{t.shareReport}</Button>
                              <Button appearance="subtle" spacing="compact" onClick={() => shareTeam(r)}>{t.teamShare}</Button>
                              {can('projects.edit') && !r.completedAt && <Button appearance="subtle" spacing="compact" onClick={() => setReportFor(r)}>{labels.common.edit}</Button>}
                              {can('projects.edit') && (
                                <Button
                                  appearance="subtle"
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
              </>
            )}
            {tab === 'changes' && tools && <ChangeOrders data={data} tools={tools} />}
            {tab === 'selections' && tools && <Selections data={data} tools={tools} />}
            {tab === 'punch' && tools && <PunchList data={data} tools={tools} />}
            {tab === 'rfis' && tools && <Rfis data={data} tools={tools} />}
            {tab === 'schedule' && (
              <>
                <Timeline data={data} />
                <Panel title={t.stages} actions={can('projects.edit') && <Button spacing="compact" onClick={() => setStageFor('new')}>{t.addStage}</Button>}>
                  <ol className="stage-list-steps">
                    {data.stages.map((s) => {
                      const late = isLate(s, data.today);
                      return (
                        <li key={s.id} className={`step step-${s.status}${late ? ' is-late' : ''}`}>
                          <button type="button" className="step-main library-row" onClick={() => can('projects.edit') && setStageFor(s)}>
                            <span className="step-name">{s.name}</span>
                            <span className="followup-when">
                              {[t.stageStatus[s.status], late ? t.lateBadge : null, s.plannedStart && s.plannedEnd ? `${t.planned} ${formatDate(s.plannedStart)} – ${formatDate(s.plannedEnd)}` : null].filter(Boolean).join(' · ')}
                            </span>
                            {(s.actualStart || s.actualEnd) && <span className="followup-when">{`${t.actual} ${s.actualStart ? formatDate(s.actualStart) : '…'} – ${s.actualEnd ? formatDate(s.actualEnd) : '…'}`}</span>}
                          </button>
                          {can('projects.edit') && s.status !== 'done' && (
                            <Button spacing="compact" appearance={s.status === 'in_progress' ? 'primary' : 'default'} onClick={() => (s.status === 'in_progress' ? setConfirmDone(s) : void setStageStatus(s, 'in_progress'))}>
                              {s.status === 'in_progress' ? t.markDone : t.markStarted}
                            </Button>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                </Panel>
              </>
            )}
            {tab === 'money' && (
              <>
                {data.canSeeMoney && (
                  <section className="proj-schedule">
                    <header className="hstack">
                      <h2 className="card-title fill">{pm.schedule}</h2>
                      {can('projects.edit') && <Button spacing="compact" onClick={() => setScheduling(true)}>{t.editSchedule}</Button>}
                      {can('projects.edit') && <Button spacing="compact" onClick={() => setPaying(null)}>{t.recordPayment}</Button>}
                    </header>
                    {!p.contractValue && <p className="muted">{t.noContract}</p>}
                    {data.milestoneTotal !== 100 && <SectionMessage appearance="warning"><p>{`${t.scheduleTotal(data.milestoneTotal)}. ${t.scheduleMust}`}</p></SectionMessage>}
                    <table className="ptable">
                      <thead>
                        <tr>
                          <th scope="col">{pm.payment}</th>
                          <th scope="col" className="r">{pm.share}</th>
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
                              <th scope="row">{m.label}</th>
                              <td className="r">{`${Number(m.percent)}%`}</td>
                              <td className="r">{m.due !== null ? inr(m.due) : '—'}</td>
                              <td className="wide-only">
                                {m.stageName ? pm.whenDone(m.stageName) : pm.atStart}
                                {st?.plannedEnd && st.status !== 'done' && <span className="cell-sub">{pm.planned(formatDate(st.plannedEnd))}</span>}
                              </td>
                              <td>
                                <span className={`pill ${paid ? 'pill-done' : m.isDue ? 'pill-late' : ''}`}>{paid ? pm.paid : m.isDue ? pm.dueNow(inr(left)) : pm.notDue}</span>
                                {!paid && m.received > 0 && <span className="cell-sub">{pm.receivedPart(inr(m.received))}</span>}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      {p.contractValue ? (
                        <tfoot>
                          <tr>
                            <th scope="row">{pm.total}</th>
                            <td className="r">{`${data.milestoneTotal}%`}</td>
                            <td className="r">{inr(p.contractValue)}</td>
                            <td className="wide-only" />
                            <td>{pm.receivedPart(inr(data.received ?? 0))}</td>
                          </tr>
                        </tfoot>
                      ) : null}
                    </table>
                    <ErrorNotice error={moneyError} />
                  </section>
                )}
                {data.canSeeMoney && (
                  <section className="proj-schedule">
                    <h2 className="card-title">{pm.received}</h2>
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
                              <td>{[t.modes[pay.mode] ?? pay.mode, pay.reference].filter(Boolean).join(' ')}</td>
                              <td className="wide-only">{data.milestones.find((m) => m.id === pay.milestoneId)?.label ?? pay.note ?? '—'}</td>
                              <td className="wide-only">{pay.byName ?? '—'}</td>
                              <td className="r">{can('projects.edit') && <button type="button" className="lk" onClick={() => setEditingPayment(pay)}>{labels.common.edit}</button>}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                    {can('invoices.view') && <ProjectInvoices projectId={p.id} />}
                  </section>
                )}
                {tools && <Budget data={data} tools={tools} />}
              </>
            )}
            {tab === 'purchase' && (
              <>
                {can('purchase.view') && (
                  <Panel title={labels.purchase.title}>
                    <ProjectPurchase projectId={p.id} />
                  </Panel>
                )}
              </>
            )}
            {tab === 'documents' && (
              <>
                {can('documents.view') && (
                  <Panel title={labels.documents.title}>
                    <RecordDocuments projectId={p.id} dealId={p.dealId ?? undefined} clientName={p.clientName} />
                  </Panel>
                )}
              </>
            )}
          </>
                      </>
            )}
          </div>
        }
        right={
          tab === 'money' && data.canSeeMoney ? (
            <>
              <section className="card tile">
                <span className="t-detail">{pv.received}</span>
                <span className="t-num">{inr(data.received ?? 0)}</span>
                {p.contractValue ? <span className="bar"><span className="bar-fill" data-w={String(Math.min(10, Math.round(((data.received ?? 0) / p.contractValue) * 10)))} /></span> : null}
                <dl className="side-kv">
                  <dt>{labels.hub.contract}</dt>
                  <dd>{p.contractValue ? inr(p.contractValue) : '—'}</dd>
                  <dt>{t.receivedTotal}</dt>
                  <dd>{inr(data.received ?? 0)}</dd>
                  <dt>{balance < 0 ? t.overpaid : t.outstanding}</dt>
                  <dd className={balance < 0 ? 'strong text-warning' : 'strong'}>{inr(Math.abs(balance))}</dd>
                  <dt>{pm.dueNowLine}</dt>
                  <dd className={dueTotal > 0 ? 'text-danger strong' : undefined}>{inr(dueTotal)}</dd>
                </dl>
              </section>
              {data.figures && (
                <Link to={`${base}/purchase`} className="card tile">
                  <span className="t-detail">{pv.spent}</span>
                  <span className="t-num">{inr(data.figures.vendorBilled)}</span>
                  <span className="tile-sub">{pm.spentSub(inr(data.figures.purchases), data.figures.purchaseOrders)}</span>
                </Link>
              )}
            </>
          ) : tab !== 'overview' ? (confirmDelete ? <></> : null) : (
          <>
            <section className="card side-card">
              <header className="hstack">
                <h2 className="card-title fill">{labels.hub.lastReport}</h2>
                <Link className="lk" to={`${base}/reports`}>{pv.allReports(data.reports.length)}</Link>
              </header>
              {data.reports[0] ? (
                <>
                  <span className="t-detail">{formatDate(data.reports[0].reportDate)}</span>
                  <p className="prewrap-inline side-text">{data.reports[0].workDone}</p>
                </>
              ) : (
                <p className="t-detail side-text">{labels.hub.noReport}</p>
              )}
            </section>
            {can('tasks.view') && (
              <HsCard title={labels.hub.tabs.board} action={<HsAdd label={labels.hub.openBoard} onClick={() => setTab('board')} />}>
                <RecordTasks projectId={p.id} />
              </HsCard>
            )}
            <section className="card side-card">
              <dl className="side-kv side-links">
                <dt>{t.client}</dt>
                <dd>{p.contactId ? <Link className="lk" to={`/app/contacts/${p.contactId}`}>{p.clientName}</Link> : p.clientName}</dd>
                {data.deal && (
                  <>
                    <dt>{labels.tasks.board.groupKinds.deal}</dt>
                    <dd><Link className="lk" to={`/app/pipeline/${data.deal.id}`}>{[`D-${String(data.deal.number).padStart(4, '0')}`, data.deal.stage].filter(Boolean).join(' · ')}</Link></dd>
                  </>
                )}
                {data.quote && (
                  <>
                    <dt>{labels.journey.steps.quotation}</dt>
                    <dd><Link className="lk" to={`/app/quotations/${data.quote.id}`}>{data.quote.label}</Link></dd>
                  </>
                )}
                {data.lead && (
                  <>
                    <dt>{labels.tasks.board.groupKinds.lead}</dt>
                    <dd><Link className="lk" to={`/app/leads/${data.lead.id}`}>{`L-${String(data.lead.number).padStart(4, '0')}`}</Link></dd>
                  </>
                )}
              </dl>
            </section>
            <LayoutCards
              object="project"
              action={can('projects.edit') && <IconButton appearance="subtle" spacing="compact" icon={EditIcon} label={labels.common.edit} onClick={() => navigate(`/app/projects/${p.id}/edit`)} />}
              standard={{
                client: (
                  <>
                    <dt>{t.client}</dt>
                    <dd>{p.clientName}{p.clientPhone ? ` · ${formatPhone(p.clientPhone)}` : ''}</dd>
                  </>
                ),
                siteAddress: p.siteAddress && (
                  <>
                    <dt>{t.siteAddress}</dt>
                    <dd className="prewrap-inline">
                      {p.siteAddress} <MapsLink address={p.siteAddress} />
                    </dd>
                  </>
                ),
                map: (
                  <>
                    <dt>{labels.map.title}</dt>
                    <dd><MapPlace kind="project" id={p.id} address={p.siteAddress} /></dd>
                  </>
                ),
                manager: (
                  <>
                    <dt>{t.manager}</dt>
                    <dd>{p.managerName ?? '—'}</dd>
                  </>
                ),
                supervisor: (
                  <>
                    <dt>{t.supervisor}</dt>
                    <dd>{p.supervisorName ?? '—'}</dd>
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
                contractValue: p.contractValue && (
                  <>
                    <dt>{t.contractValue}</dt>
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
            {can('projects.delete') && confirmDelete && (
              <div className="danger-row">
                {(
                  <SectionMessage appearance="error" title={t.deleteConfirm}>
                    <div className="quick-actions">
                      <Button
                        appearance="danger"
                        onClick={async () => {
                          await api(`/api/projects/${p.id}`, { method: 'DELETE' });
                          await refresh();
                          navigate('/app/projects', { replace: true });
                        }}
                      >
                        {t.deleteYes}
                      </Button>
                      <Button appearance="subtle" onClick={() => setConfirmDelete(false)}>{labels.common.cancel}</Button>
                    </div>
                  </SectionMessage>
                )}
              </div>
            )}
            <RelatedCustomRecords kind="project" id={p.id} label={p.name} />
          </>
          )
        }
      />
      {bookingVisit && <BookVisit target={{ projectId: p.id, name: p.clientName, ref: projectNumber(p.number), phone: p.clientPhone }} onClose={() => setBookingVisit(false)} />}
      {reportFor && <ReportModal data={data} report={reportFor === 'new' || reportFor === 'other' ? null : reportFor} otherDay={reportFor === 'other'} onClose={() => setReportFor(null)} />}
      {confirmDone && (
        <ModalDialog onClose={() => setConfirmDone(null)} width="small">
          <ModalHeader>
            <ModalTitle>{t.markDoneTitle(confirmDone.name)}</ModalTitle>
          </ModalHeader>
          <ModalBody>
            <p>{t.markDoneBody}</p>
          </ModalBody>
          <ModalFooter>
            <Button appearance="subtle" onClick={() => setConfirmDone(null)}>{labels.common.cancel}</Button>
            <Button
              appearance="primary"
              onClick={async () => {
                await setStageStatus(confirmDone, 'done');
                setConfirmDone(null);
              }}
            >
              {t.markDone}
            </Button>
          </ModalFooter>
        </ModalDialog>
      )}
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
      {paying !== false && <PaymentModal data={data} milestoneId={paying} onClose={() => setPaying(false)} />}
      {editingPayment && <PaymentModal data={data} milestoneId={editingPayment.milestoneId} payment={editingPayment} onClose={() => setEditingPayment(null)} />}
      {scheduling && <ScheduleModal data={data} onClose={() => setScheduling(false)} />}
      {stageFor && <StageModal projectId={p.id} stage={stageFor === 'new' ? null : stageFor} onClose={() => setStageFor(null)} />}
    </>
  );
}

function ProjectInvoices({ projectId }: { projectId: string }) {
  const pm = labels.projectMoney;
  const list = useQuery({ queryKey: ['invoices', `projectId=${projectId}`], queryFn: () => api<{ invoices: InvoiceRow[] }>(`/api/invoices?projectId=${projectId}`) });
  const rows = list.data?.invoices ?? [];
  return (
    <>
      <h2 className="card-title">{pm.invoices}</h2>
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
                <td><span className={`pill ${r.status === 'paid' ? 'pill-done' : r.overdue ? 'pill-late' : ''}`}>{r.overdue ? labels.invoices.overdue : labels.invoices.status[r.status]}</span></td>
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
  const input = useRef<HTMLInputElement>(null);
  const current = data.stages.find((s) => s.status === 'in_progress') ?? data.stages.find((s) => s.status === 'not_started');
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
            <SelectField id="dpr-weather" label={t.weather} options={Object.entries(t.weathers).map(([key, label]) => ({ key, label }))} value={v.weather} onChange={(weather) => setV({ ...v, weather: weather as typeof v.weather })} clearable />
          </div>
          <TextAreaField id="dpr-work" label={t.workDone} required value={v.workDone} onChange={(workDone) => setV({ ...v, workDone })} error={errors.workDone} hint={t.workDoneHint} />
          <fieldset className="fieldset crew">
            <legend className="field-legend">{t.manpower}</legend>
            {previous && previous.manpower.length > 0 && Object.values(crew).every((n) => !n) && (
              <span>
                <Button spacing="compact" onClick={() => setCrew(Object.fromEntries(previous.manpower.map((m) => [m.trade, m.count])))}>{t.sameCrew(formatFullDate(previous.reportDate))}</Button>
              </span>
            )}
            <div className="crew-grid">
              {trades.map((trade) => (
                <div key={trade} className="crew-item">
                  <span className="crew-trade">{trade}</span>
                  <div className="crew-stepper">
                    <Button spacing="compact" aria-label={`${trade} −`} onClick={() => setCrew((c) => ({ ...c, [trade]: Math.max(0, (c[trade] ?? 0) - 1) }))}>−</Button>
                    <span className="crew-count" aria-live="polite">{crew[trade] ?? 0}</span>
                    <Button spacing="compact" aria-label={`${trade} +`} onClick={() => setCrew((c) => ({ ...c, [trade]: (c[trade] ?? 0) + 1 }))}>+</Button>
                  </div>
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
          <TextAreaField id="dpr-materials" label={t.materialsOther} value={v.materials} onChange={(materials) => setV({ ...v, materials })} rows={2} />
          <TextAreaField id="dpr-issues" label={t.issues} value={v.issues} onChange={(issues) => setV({ ...v, issues })} rows={2} />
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
              <Button spacing="compact" onClick={() => setDelays([...delays, { reason: 'rain', hours: '', note: '' }])}>{t.addDelay}</Button>
            </span>
          </fieldset>
          <TextField id="dpr-visitors" label={t.visitors} value={v.visitors} onChange={(visitors) => setV({ ...v, visitors })} hint={t.visitorsHint} />
          <TextAreaField id="dpr-next" label={t.nextPlan} value={v.nextPlan} onChange={(nextPlan) => setV({ ...v, nextPlan })} rows={2} />
          <div className="field">
            <span className="field-legend">{t.photos}</span>
            <input ref={input} type="file" accept="image/*" multiple className="visually-hidden" onChange={(e) => setFiles(Array.from(e.currentTarget.files ?? []))} />
            <div className="doc-pick">
              <Button onClick={() => input.current?.click()}>{t.addPhotos}</Button>
              <span className="muted">{files.length ? files.map((f) => f.name).join(', ') : ''}</span>
            </div>
          </div>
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

function StageModal({ projectId, stage, onClose }: { projectId: string; stage: Stage | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [v, setV] = useState({
    name: stage?.name ?? '',
    status: stage?.status ?? 'not_started',
    plannedStart: stage?.plannedStart ?? '',
    plannedEnd: stage?.plannedEnd ?? '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const statusList = Object.entries(t.stageStatus).map(([key, label]) => ({ key, label }));
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['project'] });
  const save = async () => {
    setErrors({});
    setError(null);
    try {
      const json = { name: v.name, status: v.status, plannedStart: v.plannedStart || null, plannedEnd: v.plannedEnd || null };
      if (stage) await api(`/api/projects/${projectId}/stages/${stage.id}`, { method: 'PATCH', json });
      else await api(`/api/projects/${projectId}/stages`, { method: 'POST', json });
      await refresh();
      onClose();
    } catch (e) {
      if (e instanceof ApiError && e.fields.length) setErrors(Object.fromEntries(e.fields.map((x) => [x.path, x.message])));
      setError(e as Error);
    }
  };
  return (
    <ModalDialog onClose={onClose} shouldCloseOnEscapePress={false}>
      <ModalHeader>
        <ModalTitle>{stage ? stage.name : t.addStage}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <TextField id="st-name" label={t.stageName} required value={v.name} onChange={(name) => setV({ ...v, name })} error={errors.name} />
          <SelectField id="st-status" label={labels.common.statusLabel} options={statusList} value={v.status} onChange={(status) => setV({ ...v, status: (status ?? 'not_started') as typeof v.status })} />
          <div className="form-grid form-grid-pair">
            <TextField id="st-ps" label={t.plannedStart} type="date" value={v.plannedStart} onChange={(plannedStart) => setV({ ...v, plannedStart })} />
            <TextField id="st-pe" label={t.plannedEnd} type="date" value={v.plannedEnd} onChange={(plannedEnd) => setV({ ...v, plannedEnd })} error={errors.plannedEnd} />
          </div>
        </div>
      </ModalBody>
      <ModalFooter>
        {stage && (
          <Button
            appearance="subtle"
            onClick={async () => {
              await api(`/api/projects/${projectId}/stages/${stage.id}`, { method: 'DELETE' });
              await refresh();
              onClose();
            }}
          >
            {labels.common.delete}
          </Button>
        )}
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button appearance="primary" onClick={() => void save()}>{labels.common.save}</Button>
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

function PaymentModal({ data, milestoneId, payment, onClose }: { data: ProjectDetail; milestoneId: string | null; payment?: ProjectDetail['payments'][number]; onClose: () => void }) {
  const queryClient = useQueryClient();
  const modes = useProjectOptions().data?.paymentModes ?? ['upi', 'neft', 'rtgs', 'imps', 'cheque', 'cash', 'card'];
  const m = data.milestones.find((x) => x.id === milestoneId);
  const left = m && m.due !== null ? Math.max(0, m.due - m.received) : 0;
  const [v, setV] = useState(() =>
    payment
      ? { milestoneId: payment.milestoneId, amount: String(payment.amount), receivedOn: payment.receivedOn, mode: payment.mode, reference: payment.reference ?? '', note: payment.note ?? '' }
      : { milestoneId, amount: left ? String(left) : '', receivedOn: data.today, mode: 'upi', reference: '', note: '' },
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const save = async () => {
    setErrors({});
    setError(null);
    try {
      const json = { ...v, amount: Number(v.amount.replace(/,/g, '')) || 0, reference: v.reference || null, note: v.note || null };
      if (payment) await api(`/api/projects/${data.project.id}/payments/${payment.id}`, { method: 'PATCH', json });
      else await api(`/api/projects/${data.project.id}/payments`, { method: 'POST', json });
      await queryClient.invalidateQueries({ queryKey: ['project'] });
      onClose();
    } catch (e) {
      if (e instanceof ApiError && e.fields.length) setErrors(Object.fromEntries(e.fields.map((x) => [x.path, x.message])));
      setError(e as Error);
    }
  };
  return (
    <ModalDialog onClose={onClose} shouldCloseOnEscapePress={false}>
      <ModalHeader>
        <ModalTitle>{payment ? t.editPayment : t.recordPayment}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <SelectField id="pay-ms" label={t.forMilestone} options={data.milestones.map((x) => ({ key: x.id, label: x.label }))} value={v.milestoneId} onChange={(milestoneId) => setV({ ...v, milestoneId })} clearable />
          <div className="form-grid form-grid-pair">
            <MoneyField id="pay-amt" label={t.amount} required value={v.amount} onChange={(amount) => setV({ ...v, amount })} error={errors.amount} />
            <TextField id="pay-date" label={t.receivedOn} type="date" required value={v.receivedOn} onChange={(receivedOn) => setV({ ...v, receivedOn })} />
          </div>
          <div className="form-grid form-grid-pair">
            <SelectField id="pay-mode" label={t.mode} options={modes.map((k) => ({ key: k, label: t.modes[k] ?? k }))} value={v.mode} onChange={(mode) => setV({ ...v, mode: mode ?? 'upi' })} />
            <TextField id="pay-ref" label={t.reference} value={v.reference} onChange={(reference) => setV({ ...v, reference })} />
          </div>
          <TextAreaField id="pay-note" label={t.notes} value={v.note} onChange={(note) => setV({ ...v, note })} rows={2} />
        </div>
      </ModalBody>
      <ModalFooter>
        {payment && (
          <Button
            appearance={confirmDelete ? 'danger' : 'subtle'}
            onClick={async () => {
              if (!confirmDelete) return setConfirmDelete(true);
              try {
                await api(`/api/projects/${data.project.id}/payments/${payment.id}`, { method: 'DELETE' });
                await queryClient.invalidateQueries({ queryKey: ['project'] });
                onClose();
              } catch (e) {
                setError(e as Error);
              }
            }}
          >
            {confirmDelete ? labels.documents.deleteYes : t.deletePayment}
          </Button>
        )}
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button appearance="primary" onClick={() => void save()}>{labels.common.save}</Button>
      </ModalFooter>
    </ModalDialog>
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
            <Button onClick={() => setRows((rs) => [...rs, { id: undefined, key: `n${rs.length}${Date.now()}`, label: '', percent: '', stageId: null }])}>{t.addMilestone}</Button>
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

