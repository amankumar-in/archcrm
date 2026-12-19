import Button, { LinkButton } from '@atlaskit/button/new';
import EmptyState from '@atlaskit/empty-state';
import Lozenge from '@atlaskit/lozenge';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import SectionMessage from '@atlaskit/section-message';
import Textfield from '@atlaskit/textfield';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader, Panel } from '../../components/common';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { API_URL } from '../../config';
import { activeWorkspace, api, ApiError } from '../../lib/api';
import { formatDate, formatFullDate, formatPhone, useMembers } from '../../lib/leads';
import {
  isLate,
  photoUrl,
  projectNumber,
  statusAppearance,
  useProjectOptions,
  type ProjectDetail,
  type ProjectRow,
  type Report,
  type Stage,
} from '../../lib/projects';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { ProjectPurchase } from '../purchase/PurchasePages';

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
  return (
    <>
      <PageHeader title={t.title} description={t.intro} actions={can('projects.create') && <LinkButton appearance="primary" href="/app/projects/new">{t.add}</LinkButton>} />
      <div className="stage-tabs" role="tablist">
        {tabs.map((tab) => (
          <button key={tab.key} type="button" role="tab" aria-selected={status === tab.key} className={`stage-tab${status === tab.key ? ' is-active' : ''}`} onClick={() => set('status', tab.key === 'active' ? '' : tab.key)}>
            {tab.label}
          </button>
        ))}
      </div>
      <form
        className="filters"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          set('q', search.trim());
        }}
      >
        <div className="filter-search">
          <Textfield aria-label={t.search} placeholder={t.search} value={search} onChange={(e) => setSearch(e.currentTarget.value)} onBlur={() => set('q', search.trim())} />
        </div>
      </form>
      <ErrorNotice error={query.error} />
      {query.isPending ? (
        <Loading />
      ) : projects.length === 0 ? (
        <EmptyState header={t.empty} description={t.emptyBody} />
      ) : (
        <ul className="project-list">
          {projects.map((p) => (
            <li key={p.id}>
              <Link to={`/app/projects/${p.id}`} className="project-card">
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
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active');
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
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);
  const memberOptions = members.map((m) => ({ key: m.userId, label: m.name }));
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
        : await api<{ project: { id: string } }>('/api/projects', { method: 'POST', json });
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
      <Link to={p ? `/app/projects/${p.id}` : '/app/projects'} className="back-link">{p ? p.name : t.title}</Link>
      <PageHeader title={p ? t.edit : t.newTitle} />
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
            <TextField id="pr-value" label={t.contractValue} inputMode="numeric" value={v.contractValue} onChange={(contractValue) => setV({ ...v, contractValue })} error={errors.contractValue} />
            <SelectField id="pr-manager" label={t.manager} options={memberOptions} value={v.managerId} onChange={(managerId) => setV({ ...v, managerId })} clearable />
            <SelectField id="pr-supervisor" label={t.supervisor} options={memberOptions} value={v.supervisorId} onChange={(supervisorId) => setV({ ...v, supervisorId })} clearable />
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
  const { can } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const p = data.project;
  const [reportFor, setReportFor] = useState<Report | 'new' | null>(null);
  const [stageFor, setStageFor] = useState<Stage | 'new' | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['project'] });
    await queryClient.invalidateQueries({ queryKey: ['projects'] });
  };
  const setStageStatus = async (s: Stage, status: Stage['status']) => {
    try {
      await api(`/api/projects/${p.id}/stages/${s.id}`, {
        method: 'PATCH',
        json: { name: s.name, status, plannedStart: s.plannedStart, plannedEnd: s.plannedEnd, paymentPercent: s.paymentPercent },
      });
      await refresh();
    } catch (e) {
      setError(e as Error);
    }
  };
  const stageName = (id: string | null) => data.stages.find((s) => s.id === id)?.name ?? null;
  const todaysReport = data.reports.find((r) => r.reportDate === data.today);
  const share = (r: Report) => {
    const workers = r.manpower.map((m) => `${m.count} ${m.trade}`).join(', ');
    const text = t.reportText(p.name, formatFullDate(r.reportDate), r.workDone, workers, r.nextPlan ?? '');
    window.open(`https://wa.me/${p.clientPhone ? p.clientPhone.replace(/\D/g, '') : ''}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };

  return (
    <>
      <Link to="/app/projects" className="back-link">{t.title}</Link>
      <PageHeader
        title={p.name}
        description={
          <span className="lead-head-meta">
            <span>{projectNumber(p.number)}</span>
            <Lozenge appearance={statusAppearance[p.status] ?? 'default'}>{t.status[p.status]}</Lozenge>
            <span>{t.progress(data.progress)}</span>
          </span>
        }
        actions={can('projects.edit') && <LinkButton href={`/app/projects/${p.id}/edit`}>{labels.common.edit}</LinkButton>}
      />
      <ErrorNotice error={error} />
      {(data.lateStages > 0 || data.overdue) && (
        <SectionMessage appearance="warning">
          <p>{[data.lateStages > 0 ? t.late(data.lateStages) : null, data.overdue ? t.overdue : null].filter(Boolean).join(' · ')}</p>
        </SectionMessage>
      )}
      <div className="detail-layout">
        <div className="stack">
          <Panel title={t.reports} actions={can('projects.edit') && <Button appearance="primary" onClick={() => setReportFor(todaysReport ?? 'new')}>{todaysReport ? t.editReport : t.addReport}</Button>}>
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
                      {r.manpower.length > 0 && <p className="muted">{r.manpower.map((m) => `${m.trade} ${m.count}`).join(' · ')}</p>}
                      {r.materials && <p><strong>{`${t.materials}: `}</strong>{r.materials}</p>}
                      {r.issues && <p className="text-danger"><strong>{`${t.issues}: `}</strong>{r.issues}</p>}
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
                        {can('projects.edit') && <Button appearance="subtle" spacing="compact" onClick={() => setReportFor(r)}>{labels.common.edit}</Button>}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </Panel>
        </div>
        <div className="stack">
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
                      {s.paymentPercent ? <span className="followup-when">{t.paymentDue(Number(s.paymentPercent), p.contractValue ? inr((p.contractValue * Number(s.paymentPercent)) / 100) : '')}</span> : null}
                    </button>
                    {can('projects.edit') && s.status !== 'done' && (
                      <Button spacing="compact" appearance={s.status === 'in_progress' ? 'primary' : 'default'} onClick={() => void setStageStatus(s, s.status === 'in_progress' ? 'done' : 'in_progress')}>
                        {s.status === 'in_progress' ? t.markDone : t.markStarted}
                      </Button>
                    )}
                  </li>
                );
              })}
            </ol>
          </Panel>
          {can('purchase.view') && (
            <Panel title={labels.purchase.title}>
              <ProjectPurchase projectId={p.id} />
            </Panel>
          )}
          <Panel title={t.team}>
            <dl className="details">
              <dt>{t.client}</dt>
              <dd>{p.clientName}{p.clientPhone ? ` · ${formatPhone(p.clientPhone)}` : ''}</dd>
              {p.siteAddress && (
                <>
                  <dt>{t.siteAddress}</dt>
                  <dd className="prewrap-inline">{p.siteAddress}</dd>
                </>
              )}
              <dt>{t.manager}</dt>
              <dd>{p.managerName ?? '—'}</dd>
              <dt>{t.supervisor}</dt>
              <dd>{p.supervisorName ?? '—'}</dd>
              {p.startDate && (
                <>
                  <dt>{t.startDate}</dt>
                  <dd>{formatFullDate(p.startDate)}</dd>
                </>
              )}
              {p.targetDate && (
                <>
                  <dt>{t.targetDate}</dt>
                  <dd>{formatFullDate(p.targetDate)}</dd>
                </>
              )}
              {p.contractValue ? (
                <>
                  <dt>{t.contractValue}</dt>
                  <dd>{inr(p.contractValue)}</dd>
                </>
              ) : null}
            </dl>
            {p.dealId && <Link to={`/app/pipeline/${p.dealId}`}>{labels.deals.deal}</Link>}
          </Panel>
          {can('projects.delete') && (
            <div className="danger-row">
              {!confirmDelete ? (
                <Button appearance="subtle" onClick={() => setConfirmDelete(true)}>{labels.common.delete}</Button>
              ) : (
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
        </div>
      </div>
      {reportFor && <ReportModal data={data} report={reportFor === 'new' ? null : reportFor} onClose={() => setReportFor(null)} />}
      {stageFor && <StageModal projectId={p.id} stage={stageFor === 'new' ? null : stageFor} onClose={() => setStageFor(null)} />}
    </>
  );
}

function uploadPhoto(projectId: string, reportId: string, file: File) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_URL}/api/projects/${projectId}/photos`);
    xhr.withCredentials = true;
    const ws = activeWorkspace.get();
    if (ws) xhr.setRequestHeader('x-workspace-id', ws);
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      let message: string = labels.common.errorGeneric;
      try {
        message = (JSON.parse(xhr.responseText) as { message?: string }).message ?? message;
      } catch {
        /* keep generic */
      }
      reject(new ApiError(xhr.status, 'upload_failed', message));
    };
    xhr.onerror = () => reject(new ApiError(0, 'network', labels.visits.uploadOffline));
    const form = new FormData();
    form.append('reportId', reportId);
    form.append('file', file);
    xhr.send(form);
  });
}

function ReportModal({ data, report, onClose }: { data: ProjectDetail; report: Report | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const trades = useProjectOptions().data?.trades ?? [];
  const input = useRef<HTMLInputElement>(null);
  const current = data.stages.find((s) => s.status === 'in_progress') ?? data.stages.find((s) => s.status === 'not_started');
  const [v, setV] = useState({
    reportDate: report?.reportDate ?? data.today,
    stageId: report?.stageId ?? current?.id ?? null,
    workDone: report?.workDone ?? '',
    materials: report?.materials ?? '',
    issues: report?.issues ?? '',
    nextPlan: report?.nextPlan ?? '',
  });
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
        json: { ...v, materials: v.materials || null, issues: v.issues || null, nextPlan: v.nextPlan || null, manpower: Object.entries(crew).map(([trade, count]) => ({ trade, count })) },
      });
      for (const [i, f] of files.entries()) {
        setProgress(t.uploading(i + 1, files.length));
        await uploadPhoto(data.project.id, res.report.id, f);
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
        <ModalTitle>{report ? t.editReport : t.addReport}</ModalTitle>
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
            <TextField id="dpr-date" label={t.reportDate} type="date" required value={v.reportDate} onChange={(reportDate) => setV({ ...v, reportDate })} error={errors.reportDate} />
            <SelectField id="dpr-stage" label={t.reportStage} options={stageOptions} value={v.stageId} onChange={(stageId) => setV({ ...v, stageId })} clearable />
          </div>
          <TextAreaField id="dpr-work" label={t.workDone} required value={v.workDone} onChange={(workDone) => setV({ ...v, workDone })} error={errors.workDone} hint={t.workDoneHint} />
          <fieldset className="fieldset crew">
            <legend className="field-legend">{t.manpower}</legend>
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
          <TextAreaField id="dpr-materials" label={t.materials} value={v.materials} onChange={(materials) => setV({ ...v, materials })} rows={2} />
          <TextAreaField id="dpr-issues" label={t.issues} value={v.issues} onChange={(issues) => setV({ ...v, issues })} rows={2} />
          <TextAreaField id="dpr-next" label={t.nextPlan} value={v.nextPlan} onChange={(nextPlan) => setV({ ...v, nextPlan })} rows={2} />
          <div className="field">
            <span className="field-legend">{t.photos}</span>
            <input ref={input} type="file" accept="image/*" multiple className="visually-hidden" onChange={(e) => setFiles(Array.from(e.currentTarget.files ?? []))} />
            <div className="doc-pick">
              <Button onClick={() => input.current?.click()}>{t.addPhotos}</Button>
              <span className="muted">{files.length ? files.map((f) => f.name).join(', ') : ''}</span>
            </div>
          </div>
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
    paymentPercent: stage?.paymentPercent ? String(Number(stage.paymentPercent)) : '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const statusList = Object.entries(t.stageStatus).map(([key, label]) => ({ key, label }));
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['project'] });
  const save = async () => {
    setErrors({});
    setError(null);
    try {
      const json = { name: v.name, status: v.status, plannedStart: v.plannedStart || null, plannedEnd: v.plannedEnd || null, paymentPercent: v.paymentPercent ? Number(v.paymentPercent) : null };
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
          <TextField id="st-pay" label={t.payment} inputMode="decimal" value={v.paymentPercent} onChange={(paymentPercent) => setV({ ...v, paymentPercent })} error={errors.paymentPercent} />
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
export function DealProject({ dealId }: { dealId: string }) {
  const { can } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [error, setError] = useState<Error | null>(null);
  const query = useQuery({ queryKey: ['projects', 'deal', dealId], queryFn: () => api<{ projects: ProjectRow[] }>(`/api/projects?dealId=${dealId}`) });
  const existing = query.data?.projects[0];
  if (query.isPending) return null;
  return (
    <div className="stack-sm">
      <ErrorNotice error={error} />
      {existing ? (
        <Link to={`/app/projects/${existing.id}`} className="followup-main">
          <span className="followup-name">{`${projectNumber(existing.number)} · ${existing.name}`}</span>
          <span className="followup-when">{[t.status[existing.status], t.progress(existing.progress), existing.currentStage ? t.current(existing.currentStage) : null].filter(Boolean).join(' · ')}</span>
        </Link>
      ) : (
        can('projects.create') && (
          <div>
            <Button
              onClick={async () => {
                try {
                  const res = await api<{ project: { id: string } }>('/api/projects', { method: 'POST', json: { dealId } });
                  await queryClient.invalidateQueries({ queryKey: ['projects'] });
                  navigate(`/app/projects/${res.project.id}`);
                } catch (e) {
                  setError(e as Error);
                }
              }}
            >
              {t.start}
            </Button>
          </div>
        )
      )}
    </div>
  );
}
