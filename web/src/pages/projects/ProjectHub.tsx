import { useKept } from '../../lib/useKept';
// Project hub tabs (Procore project home, Buildertrend job): overview, stages, visits, quotations and activity. The other tabs live in ProjectsPages and ProjectTools.
import { Card } from '../../ui/Card';
import Button, { LinkButton } from '../../ui/Button';
import { CheckMarkIcon, AddIcon } from '../../ui/icons';
import SectionMessage from '@atlaskit/section-message';
import { toast } from '../../components/Toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Checkbox } from '@atlaskit/checkbox';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import { Link, useSearchParams } from 'react-router';
import Lozenge from '../../components/Lozenge';
import { ErrorNotice, Loading, Panel } from '../../components/common';
import { api } from '../../lib/api';
import { formatDate, formatDateTime } from '../../lib/leads';
import { costsSoFar, isLate, type ProjectDetail, type Stage } from '../../lib/projects';
import { displayStatus, inr0, inr2, quoteNumber, statusAppearance, useNewQuote } from '../../lib/quotations';
import { useCreateInvoice } from '../invoices/InvoicePages';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { type Tools, useProjectTools } from './ProjectTools';
import { useSnags } from './Snags';
import { useVisitOptions } from '../../lib/visits';

const t = labels.hub;


export interface Closeout {
  openStages: number;
  openSnags: number;
  openTasks: number;
  balance: number | null;
  /** Work on no tax invoice yet. `open` without amounts is for someone who does not see money. */
  unbilled?: { amount: number | null; received: number | null; open?: boolean; items: Array<{ label: string; amount: number; milestoneId?: string; quotationId?: string; draftId?: string }> };
  reviewUrl: string | null;
}

/** What the job has not billed yet, each part with the button that bills it. Shown before a job is closed, and after if it was closed without. */
export function Unbilled({ projectId, unbilled, children }: { projectId: string; unbilled: Closeout['unbilled']; children?: ReactNode }) {
  const h = labels.hub;
  const { can } = useSession();
  const create = useCreateInvoice();
  const [error, setError] = useState<Error | null>(null);
  if (unbilled?.open) return <SectionMessage appearance="warning"><p>{h.unbilledHidden}</p></SectionMessage>;
  if (!unbilled?.amount) return null;
  return (
    <section className="card card-warn unbilled">
      <h3 className="item-title">{h.unbilled(inr0(unbilled.amount))}</h3>
      {(unbilled.received ?? 0) > 0 && <p className="item-detail">{unbilled.received! >= unbilled.amount - 1 ? h.unbilledAllReceived : h.unbilledReceived(inr0(unbilled.received!))}</p>}
      <ErrorNotice error={error} />
      <ul className="portal-plan">
        {unbilled.items.map((i) => (
          <li key={i.milestoneId ?? i.quotationId ?? 'rest'}>
            <span>
              {i.label || h.unbilledRest}
              {unbilled.items.length > 1 && <span className="t-detail">{inr0(i.amount)}</span>}
            </span>
            {can('invoices.create') && (i.draftId ? (
              <LinkButton spacing="compact" href={`/app/invoices/${i.draftId}`}>{h.openDraft}</LinkButton>
            ) : (
              <Button spacing="compact" onClick={() => void create(i.quotationId ? { quotationId: i.quotationId } : { projectId, ...(i.milestoneId ? { milestoneId: i.milestoneId } : {}) }).catch((e: Error) => setError(e))}>{h.raiseInvoice}</Button>
            ))}
          </li>
        ))}
      </ul>
      {children}
    </section>
  );
}

/** Close-out (Procore, Buildertrend): what is still open, then the handover checklist, then complete. */
function CompleteDialog({ projectId, closeout, onClose }: { projectId: string; closeout: Closeout; onClose: () => void }) {
  const queryClient = useQueryClient();
  const items = labels.hub.handoverItems;
  const [done, setDone] = useState<Set<string>>(new Set());
  const [finishStages, setFinishStages] = useState(false);
  // Money that is on no invoice stops the job from closing, unless someone says it is billed elsewhere.
  const [elsewhere, setElsewhere] = useState(false);
  const unbilled = Boolean(closeout.unbilled?.open || closeout.unbilled?.amount);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const warnings = [
    closeout.openStages ? labels.hub.warnStages(closeout.openStages) : null,
    closeout.openSnags ? labels.hub.warnSnags(closeout.openSnags) : null,
    closeout.openTasks ? labels.hub.warnTasks(closeout.openTasks) : null,
    closeout.balance ? labels.hub.warnBalance(inr0(closeout.balance)) : null,
  ].filter((w): w is string => Boolean(w));
  return (
    <ModalDialog onClose={onClose}>
      <ModalHeader>
        <ModalTitle>{labels.hub.completeTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <Unbilled projectId={projectId} unbilled={closeout.unbilled}>
            <Checkbox label={labels.hub.billedElsewhere} isChecked={elsewhere} onChange={(e) => setElsewhere(e.currentTarget.checked)} />
          </Unbilled>
          {warnings.length > 0 ? (
            <SectionMessage appearance="warning" title={labels.hub.stillOpen}>
              <ul>
                {warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </SectionMessage>
          ) : unbilled ? null : (
            <SectionMessage appearance="success">
              <p>{labels.hub.allClear}</p>
            </SectionMessage>
          )}
          <fieldset className="fieldset stack-sm">
            <legend className="field-label">{labels.hub.handover}</legend>
            {items.map((x) => (
              <Checkbox
                key={x}
                label={x}
                isChecked={done.has(x)}
                onChange={(e) => {
                  const next = new Set(done);
                  if (e.currentTarget.checked) next.add(x);
                  else next.delete(x);
                  setDone(next);
                }}
              />
            ))}
          </fieldset>
          {closeout.openStages > 0 && <Checkbox label={labels.hub.finishStages(closeout.openStages)} isChecked={finishStages} onChange={(e) => setFinishStages(e.currentTarget.checked)} />}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="primary"
          isLoading={busy}
          isDisabled={done.size < items.length || (closeout.openStages > 0 && !finishStages)}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await api(`/api/projects/${projectId}/complete`, { method: 'POST', json: { checklist: [...done], finishStages, billedElsewhere: elsewhere } });
              await queryClient.invalidateQueries();
              onClose();
            } catch (e) {
              setError(e as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          {labels.hub.complete}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

/** What is still to collect, what fell due and what has been spent: the same three figures on the overview and the Money tab. */
export function ProjectTiles({ data, tools, base, money = false }: { data: ProjectDetail; tools?: Tools; base: string; money?: boolean }) {
  const pv = labels.projectView;
  const current = data.stages.find((s) => s.status === 'in_progress') ?? data.stages.find((s) => s.status !== 'done');
  const late = data.stages.filter((s) => isLate(s, data.today));
  const snags = useSnags(data.project.id, tools?.punch).items.filter((x) => x.status !== 'closed');
  const toCheck = snags.filter((x) => x.status === 'ready_for_review').length;
  const rfis = tools?.rfis.filter((x) => x.status === 'open').length ?? 0;
  const f = data.figures;
  const budget = tools?.budget.reduce((n, r) => n + r.budget, 0) ?? 0;
  const over = f && budget > 0 ? costsSoFar(f) - budget : 0;
  const contract = f?.contract ?? data.project.contractValue;
  const received = f?.received ?? data.received ?? 0;
  const refunded = f?.refunded ?? 0;
  // From the one source of figures: a cancelled job has no contract left to collect.
  const balance = f ? f.balance : contract !== null && contract !== undefined ? contract - received : null;
  const dueNow = data.milestones.reduce((n, m) => n + (m.isDue && m.due && m.received < m.due ? m.due - m.received : 0), 0) + (data.extra?.due ?? 0);
  return (
    <div className="g4 proj-tiles">
      {!money && (
        <Link to={`${base}/schedule`} className="card tile">
          <span className="t-detail">{pv.progress}</span>
          <span className="t-num">{`${data.progress}%`}</span>
          {data.project.status === 'cancelled' ? null : late[0] ? (
            <span className="tile-sub text-danger">{pv.wasDue(late[0].name, formatDate(late[0].plannedEnd!))}</span>
          ) : current ? (
            <span className="tile-sub">{current.plannedEnd ? pv.stageEnds(current.name, formatDate(current.plannedEnd)) : current.name}</span>
          ) : data.stages.length ? (
            <span className="tile-sub text-success">{pv.allDone}</span>
          ) : null}
        </Link>
      )}
      {data.canSeeMoney && (
        <Link to={`${base}/money`} className="card tile">
          <span className="t-detail">{balance !== null && (balance < 0 || (balance === 0 && data.project.status === 'cancelled')) ? pv.advanceHeld : pv.toCollect}</span>
          <span className="t-num">{balance === null ? inr0(received) : inr0(Math.abs(balance))}</span>
          <span className="tile-sub">{balance === null ? pv.noContract : data.project.status === 'cancelled' ? pv.receivedOnly(inr0(received + refunded)) : pv.receivedOf(inr0(received + refunded), inr0(contract!))}</span>
          {refunded > 0 && <span className="tile-sub">{pv.refundedPart(inr0(refunded))}</span>}
          {dueNow > 0 && <span className="tile-sub text-danger">{pv.dueNow(inr0(dueNow))}</span>}
        </Link>
      )}
      {data.canSeeMoney && f && (
        <Link to={`${base}/money`} className="card tile">
          <span className="t-detail">{pv.spent}</span>
          <span className="t-num">{inr0(costsSoFar(f))}</span>
          {budget > 0 && <span className={over > 0 ? 'tile-sub text-danger' : 'tile-sub'}>{over > 0 ? pv.overBudget(inr0(over), inr0(budget)) : pv.ofBudget(inr0(budget))}</span>}
        </Link>
      )}
      {!money && !(data.project.jobType === 'architecture' && !snags.length && !rfis) && (
        <Link to={`${base}/punch`} className="card tile">
          <span className="t-detail">{pv.openSnags}</span>
          <span className="t-num">{snags.length}</span>
          {toCheck > 0 && <span className="tile-sub text-warning">{pv.toCheck(toCheck)}</span>}
          {rfis > 0 && <span className="tile-sub">{pv.rfisOpen(rfis)}</span>}
        </Link>
      )}
    </div>
  );
}

interface Cost { key: string; date: string; who: string; what: string; amount: number; to: string | null }

/** What the job has cost, one line each: date, who, what, how much. */
export function ProjectCosts({ projectId }: { projectId: string }) {
  const pv = labels.projectView;
  const [all, setAll] = useState(false);
  const q = useQuery({ queryKey: ['project-costs', projectId], queryFn: () => api<{ total: number; costs: Cost[] }>(`/api/projects/${projectId}/costs`) });
  if (!q.data) return <ErrorNotice error={q.error} />;
  const { costs, total } = q.data;
  return (
    <Card title={pv.spent} actions={costs.length > 0 && <span className="t-num-sm">{inr0(total)}</span>}>
      {costs.length === 0 ? (
        <p className="muted">{pv.noCosts}</p>
      ) : (
        <ul className="cost-rows">
          {(all ? costs : costs.slice(0, 8)).map((c) => (
            <li key={c.key}>
              <span className="muted cost-date">{formatDate(c.date)}</span>
              <span className="cost-main">
                <span className="strong">{c.who}</span>
                {c.to ? <Link className="lk" to={c.to}>{c.what}</Link> : <span className="muted">{c.what}</span>}
              </span>
              <span className="cost-amount">{inr0(c.amount)}</span>
            </li>
          ))}
        </ul>
      )}
      {!all && costs.length > 8 && <Button spacing="compact" onClick={() => setAll(true)}>{pv.allCosts(costs.length)}</Button>}
    </Card>
  );
}

/** The job's stages, one row each, on every screen size. The mark says how far a stage is; Start or Mark done is on every one not finished. */
export function StageList({ data, stages = data.stages, justDone, onEdit, onSet }: { /** Finished since the page opened: these can be taken back here. */ justDone?: ReadonlySet<string>; data: ProjectDetail; stages?: Stage[]; onEdit: (s: Stage) => void; onSet: (s: Stage, status: Stage['status']) => void }) {
  const pv = labels.projectView;
  const { can } = useSession();
  const edit = can('projects.edit') && data.project.status !== 'cancelled';
  return (
    <ol className="stage-rows">
      {stages.map((s) => {
        const late = isLate(s, data.today);
        // Work on a site overlaps, so any stage can start: every row has its next step.
        const turn = edit && s.status !== 'done';
        const planned = s.plannedStart && s.plannedEnd ? `${formatDate(s.plannedStart)} – ${formatDate(s.plannedEnd)}` : s.plannedEnd ? formatDate(s.plannedEnd) : null;
        const when = s.status === 'done' ? (s.actualEnd ? pv.doneOn(formatDate(s.actualEnd)) : null) : s.status === 'in_progress' && s.actualStart ? [pv.startedOn(formatDate(s.actualStart)), s.plannedEnd ? (late ? null : pv.dueOn(formatDate(s.plannedEnd))) : null].filter(Boolean).join(' · ') : late ? null : planned;
        return (
          <li key={s.id} className={`stage-row is-${s.status}${late ? ' is-late' : ''}`}>
            <span className="stage-dot" aria-hidden="true">{s.status === 'done' && <CheckMarkIcon label="" size="small" />}</span>
            <span className="stage-main">
              {edit ? <button type="button" className="lk-plain stage-name" onClick={() => onEdit(s)}>{s.name}</button> : <span className="stage-name">{s.name}</span>}
              <span className="stage-when">
                {late && <span className="text-danger">{`${pv.lateSince(formatDate(s.plannedEnd!))}${when ? ' · ' : ''}`}</span>}
                {when}
              </span>
            </span>
            {edit && s.status === 'done' && justDone?.has(s.id) && <Button spacing="compact" onClick={() => onSet(s, 'in_progress')}>{pv.notDone}</Button>}
            {turn && (
              <Button spacing="compact" onClick={() => onSet(s, s.status === 'in_progress' ? 'done' : 'in_progress')}>
                {s.status === 'in_progress' ? pv.markDone : pv.start}
              </Button>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** A job already closed with money never billed says so until it is billed, or someone says it is billed elsewhere. */
export function ClosedUnbilled({ projectId, closeout }: { projectId: string; closeout: Closeout }) {
  const queryClient = useQueryClient();
  const { can } = useSession();
  if (closeout.unbilled?.open) return null;
  return (
    <Unbilled projectId={projectId} unbilled={closeout.unbilled}>
      {can('projects.edit') && (
        <div>
          <button type="button" className="lk" onClick={() => void api(`/api/projects/${projectId}/complete`, { method: 'POST', json: { billedElsewhere: true } }).then(() => queryClient.invalidateQueries({ queryKey: ['project'] }))}>{labels.hub.billedElsewhere}</button>
        </div>
      )}
    </Unbilled>
  );
}

export function Overview({ data, tools, base, onSet, onStage }: { data: ProjectDetail; tools?: Tools; base: string; onSet: (s: Stage, status: Stage['status']) => void; onStage: (s: Stage) => void }) {
  const pv = labels.projectView;
  const p = data.project;
  const pendingChanges = tools?.changeOrders.filter((c) => c.status === 'sent').length ?? 0;
  const openSelections = tools?.selections.filter((s) => s.status === 'open').length ?? 0;
  const closeout = useQuery({ queryKey: ['project', p.id, 'closeout'], queryFn: () => api<Closeout>(`/api/projects/${p.id}/closeout`) }).data;
  const [params, setParams] = useSearchParams();
  // What is late, what is being done and what comes next; the Schedule tab has the rest.
  const open = data.stages.filter((s) => s.status !== 'done');
  const next = open.filter((s) => s.status === 'not_started' && !isLate(s, data.today)).slice(0, 2);
  const going = data.stages.filter((s) => s.status !== 'done' && (s.status === 'in_progress' || isLate(s, data.today) || next.includes(s)));
  const kept = useKept(going.map((s) => s.id));
  const now = data.stages.filter((s) => going.includes(s) || (s.status === 'done' && kept.has(s.id)));
  const referral = () => {
    const text = labels.hub.referralText(p.clientName.split(',')[0] ?? p.clientName, p.name, closeout?.reviewUrl ?? null);
    window.open(`https://wa.me/${p.clientPhone ? p.clientPhone.replace(/\D/g, '') : ''}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };
  return (
    <div className="stack">
      {p.status === 'completed' && closeout && <ClosedUnbilled projectId={p.id} closeout={closeout} />}
      {p.status === 'completed' && (
        <SectionMessage appearance="success" title={labels.hub.completedTitle}>
          <div className="quick-actions">
            {/* Nobody asks a favour of a client who still owes them. */}
            {!closeout?.balance && <Button appearance="primary" onClick={referral}>{labels.hub.askReferral}</Button>}
            <LinkButton iconBefore={AddIcon} href={`${base}/warranty`}>{labels.warranty.add}</LinkButton>
          </div>
        </SectionMessage>
      )}
      {params.get('do') === 'complete' && closeout && <CompleteDialog projectId={p.id} closeout={closeout} onClose={() => setParams({}, { replace: true })} />}
      {(pendingChanges > 0 || openSelections > 0) && (
        <Card title={t.needsAttention}>
          <ul className="go-list">
            {pendingChanges > 0 && (
              <li><Link className="go-row" to={`${base}/changes`}><span className="item-main">{t.changesWaiting(pendingChanges)}</span></Link></li>
            )}
            {openSelections > 0 && (
              <li><Link className="go-row" to={`${base}/selections`}><span className="item-main">{t.selectionsOpen(openSelections)}</span></Link></li>
            )}
          </ul>
        </Card>
      )}
      {/* With every stage done the progress tile says so; an empty card would only repeat it. */}
      {now.length > 0 && (
        <Card title={t.schedule} actions={<Link className="lk" to={`${base}/schedule`}>{pv.allStages(data.stages.length)}</Link>}>
          <StageList data={data} stages={now} justDone={kept} onEdit={onStage} onSet={onSet} />
        </Card>
      )}
    </div>
  );
}

interface SiteVisit {
  id: string;
  number: number;
  purpose: string;
  status: string;
  scheduledAt: string;
  address: string | null;
  outcome: string | null;
  assignedName: string | null;
  mediaCount: number;
  rooms: Array<{ id: string }>;
}

function useSite(projectId: string) {
  return useQuery({ queryKey: ['project-site', projectId], queryFn: () => api<{ visits: SiteVisit[] }>(`/api/projects/${projectId}/site`) });
}

export function Visits({ data }: { data: ProjectDetail }) {
  const { can } = useSession();
  const q = useSite(data.project.id);
  const purposes = useVisitOptions().data?.purposes ?? [];
  const statusText = labels.visits.status as Record<string, string>;
  return (
    <Panel title={t.visits} actions={can('site_visits.create') && <LinkButton appearance="primary" href={`/app/site-visits/new?projectId=${data.project.id}`}>{t.scheduleVisit}</LinkButton>}>
      {q.isPending ? (
        <Loading />
      ) : !q.data?.visits.length ? (
        <p className="muted">{t.noVisits}</p>
      ) : (
        <ul className="tool-list">
          {q.data.visits.map((v) => (
            <li key={v.id} className="tool-row">
              <span className="tool-key">{`V-${String(v.number).padStart(4, '0')}`}</span>
              <span className="tool-main">
                <span className="title-with-tag">
                  <Link to={`/app/site-visits/${v.id}`} className="strong">{purposes.find((x) => x.key === v.purpose)?.label ?? v.purpose}</Link>
                  <Lozenge appearance={v.status === 'completed' ? 'success' : v.status === 'cancelled' || v.status === 'no_show' ? 'removed' : 'inprogress'}>{statusText[v.status] ?? v.status}</Lozenge>
                </span>
                <span className="muted">{[formatDateTime(v.scheduledAt), v.assignedName, t.roomsAndMedia(v.rooms.length, v.mediaCount)].filter(Boolean).join(' · ')}</span>
                {v.outcome && <span className="tool-note">{v.outcome}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

interface QuoteRow {
  id: string;
  number: number;
  version: number;
  title: string;
  status: string;
  validUntil: string | null;
  viewedAt: string | null;
  total: number;
  quoteDate: string;
}

export function Quotes({ data }: { data: ProjectDetail }) {
  const { can } = useSession();
  const newQuote = useNewQuote();
  const q = useQuery({ queryKey: ['quotations', `projectId=${data.project.id}`], queryFn: () => api<{ quotations: QuoteRow[] }>(`/api/quotations?projectId=${data.project.id}`) });
  const rows = q.data?.quotations ?? [];
  const tools = useProjectTools(data.project.id);
  const tradeDone = tools.data?.tradeTasksMade ?? true;
  return (
    <Panel
      title={labels.quotes.title}
      actions={
        <span className="quick-actions">
          {can('tasks.create') && rows.some((x) => x.status === 'accepted') && !tradeDone && (
            <Button
              onClick={async () => {
                const res = await api<{ created: number }>(`/api/projects/${data.project.id}/tasks/from-quote`, { method: 'POST' });
                toast(t.tasksMade(res.created));
                await tools.refetch();
              }}
            >
              {t.tasksFromQuote}
            </Button>
          )}
          {can('quotations.create') && <Button iconBefore={AddIcon} spacing="compact" onClick={() => void newQuote({ projectId: data.project.id })}>{labels.quotes.newQuote}</Button>}
        </span>
      }
    >
      {q.isPending ? (
        <Loading />
      ) : rows.length === 0 ? (
        <p className="muted">{labels.quotes.empty}</p>
      ) : (
        <ul className="tool-list">
          {rows.map((x) => {
            const shown = displayStatus(x);
            return (
              <li key={x.id} className="tool-row">
                <span className="tool-key">{quoteNumber(x.number, x.version)}</span>
                <span className="tool-main">
                  <span className="title-with-tag">
                    <Link to={`/app/quotations/${x.id}`} className="strong">{x.title}</Link>
                    <Lozenge appearance={statusAppearance[shown] ?? 'default'}>{labels.quotes.status[shown] ?? labels.quotes.status2[shown]}</Lozenge>
                  </span>
                  <span className="muted">{formatDate(x.quoteDate)}</span>
                </span>
                {data.canSeeMoney && <span className="tool-amount strong">{inr2(x.total)}</span>}
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

/** Everything that happened on the job, newest first. */
export function Activity({ data, tools }: { data: ProjectDetail; tools?: Tools }) {
  const events: Array<{ at: string; text: string; who?: string | null }> = [];
  for (const r of data.reports) events.push({ at: `${r.reportDate}T18:00:00`, text: t.evReport(r.workDone.split('\n')[0] ?? ''), who: r.byName });
  for (const s of data.stages) {
    if (s.actualStart) events.push({ at: `${s.actualStart}T09:00:00`, text: t.evStageStarted(s.name) });
    if (s.actualEnd) events.push({ at: `${s.actualEnd}T17:00:00`, text: t.evStageDone(s.name) });
  }
  for (const pay of data.payments) events.push({ at: `${pay.receivedOn}T12:00:00`, text: t.evPayment(inr0(pay.amount)), who: pay.byName });
  for (const c of tools?.changeOrders ?? []) {
    events.push({ at: c.createdAt, text: t.evChange(c.number, c.title) });
    if (c.decidedAt && c.decidedBy) events.push({ at: c.decidedAt, text: t.evChangeDecided(c.number, labels.ptools.coStatus[c.status] ?? c.status), who: c.decidedBy });
  }
  for (const x of tools?.punch ?? []) if (x.closedAt) events.push({ at: x.closedAt, text: t.evSnagClosed(x.number, x.title) });
  for (const x of tools?.rfis ?? []) if (x.answeredAt) events.push({ at: x.answeredAt, text: t.evRfi(x.number, x.subject), who: x.answeredBy });
  events.sort((a, b) => b.at.localeCompare(a.at));
  return (
    <Panel title={t.activity}>
      {events.length === 0 ? (
        <p className="muted">{t.noActivity}</p>
      ) : (
        <ol className="tool-list">
          {events.slice(0, 100).map((e, i) => (
            <li key={`${e.at}-${i}`} className="tool-row">
              <span className="tool-main">
                <span>{e.text}</span>
                <span className="muted">{[formatDate(e.at), e.who].filter(Boolean).join(' · ')}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}
