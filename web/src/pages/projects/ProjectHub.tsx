// Project hub tabs (Procore project home, Buildertrend job): overview, site rooms, visits, quotations,
// team and activity. The other tabs live in ProjectsPages and ProjectTools.
import { SummaryCard } from '../../components/SummaryCard';
import { featureLine } from '../visits/RoomFeatures';
import type { RoomFeature } from '../../lib/visits';
import Button, { LinkButton } from '../../ui/Button';
import EmptyState from '@atlaskit/empty-state';
import SectionMessage from '@atlaskit/section-message';
import { toast } from '../../components/Toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Checkbox } from '@atlaskit/checkbox';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import { Link, useSearchParams } from 'react-router';
import Lozenge from '../../components/Lozenge';
import { ErrorNotice, Loading, Panel } from '../../components/common';
import { api } from '../../lib/api';
import { formatDate, formatDateTime } from '../../lib/leads';
import { isLate, type ProjectDetail, type Stage } from '../../lib/projects';
import { displayStatus, inr0, inr2, quoteNumber, roomArea, statusAppearance, useNewQuote } from '../../lib/quotations';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { type Tools, useProjectTools } from './ProjectTools';
import { useVisitOptions } from '../../lib/visits';

const t = labels.hub;


interface Closeout {
  openStages: number;
  openSnags: number;
  openTasks: number;
  balance: number | null;
  reviewUrl: string | null;
}

/** Close-out (Procore, Buildertrend): what is still open, then the handover checklist, then complete. */
function CompleteDialog({ projectId, closeout, onClose }: { projectId: string; closeout: Closeout; onClose: () => void }) {
  const queryClient = useQueryClient();
  const items = labels.hub.handoverItems;
  const [done, setDone] = useState<Set<string>>(new Set());
  const [finishStages, setFinishStages] = useState(false);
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
          {warnings.length > 0 ? (
            <SectionMessage appearance="warning" title={labels.hub.stillOpen}>
              <ul>
                {warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </SectionMessage>
          ) : (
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
            try {
              await api(`/api/projects/${projectId}/complete`, { method: 'POST', json: { checklist: [...done], finishStages } });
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

/** The four things asked of a project every day: is it on time, what has come in, what has gone out, what is open. */
export function ProjectTiles({ data, tools, base }: { data: ProjectDetail; tools?: Tools; base: string }) {
  const pv = labels.projectView;
  const current = data.stages.find((s) => s.status === 'in_progress') ?? data.stages.find((s) => s.status !== 'done');
  const openSnags = tools?.punch.filter((x) => x.status !== 'closed').length ?? 0;
  const openRfis = tools?.rfis.filter((x) => x.status === 'open').length ?? 0;
  const f = data.figures;
  const contract = f?.contract ?? tools?.changeSummary?.revisedContract ?? data.project.contractValue;
  const received = f?.received ?? data.received ?? 0;
  const balance = contract !== null && contract !== undefined ? contract - received : null;
  return (
    <div className="g4 proj-tiles">
      <Link to={`${base}/schedule`} className="card tile">
        <span className="t-detail">{pv.progress}</span>
        <span className="t-num">{`${data.progress}%`}</span>
        <span className={data.lateStages > 0 ? 'tile-sub text-danger' : 'tile-sub text-success'}>
          {data.lateStages > 0 ? pv.lateStages(data.lateStages) : !current ? (data.stages.length ? pv.allDone : pv.nothingLatePlain) : current.plannedEnd ? pv.nothingLate(current.name, formatDate(current.plannedEnd)) : pv.nothingLatePlain}
        </span>
      </Link>
      {data.canSeeMoney && (
        <Link to={`${base}/money`} className="card tile">
          <span className="t-detail">{pv.received}</span>
          <span className="t-num">{inr0(received)}</span>
          {contract ? <span className="tile-sub">{pv.contract(inr0(contract))}</span> : null}
          {balance !== null && balance !== 0 && <span className={balance < 0 ? 'tile-sub text-warning' : 'tile-sub'}>{balance < 0 ? pv.overpaid(inr0(-balance)) : pv.toCollect(inr0(balance))}</span>}
        </Link>
      )}
      {data.canSeeMoney && f && (
        <Link to={`${base}/purchase`} className="card tile">
          <span className="t-detail">{pv.spent}</span>
          <span className="t-num">{inr0(f.purchases)}</span>
          <span className="tile-sub">{pv.spentSub(f.purchaseOrders)}</span>
        </Link>
      )}
      <Link to={`${base}/punch`} className="card tile">
        <span className="t-detail">{pv.openItems}</span>
        <span className="t-num">{openSnags + openRfis}</span>
        <span className="tile-sub">{pv.openSub(openSnags, openRfis)}</span>
      </Link>
    </div>
  );
}

export function Overview({ data, tools, base, onStart, onDone, onStage }: { data: ProjectDetail; tools?: Tools; base: string; onStart: (s: Stage) => void; onDone: (s: Stage) => void; onStage: (s: Stage) => void }) {
  const pv = labels.projectView;
  const { can } = useSession();
  const p = data.project;
  const current = data.stages.find((s) => s.status === 'in_progress') ?? data.stages.find((s) => s.status !== 'done');
  const pendingChanges = tools?.changeOrders.filter((c) => c.status === 'sent').length ?? 0;
  const openSelections = tools?.selections.filter((s) => s.status === 'open').length ?? 0;
  const closeout = useQuery({ queryKey: ['project-closeout', p.id], queryFn: () => api<Closeout>(`/api/projects/${p.id}/closeout`) }).data;
  const [completing, setCompleting] = useState(false);
  const [params, setParams] = useSearchParams();
  const referral = () => {
    const text = labels.hub.referralText(p.clientName.split(',')[0] ?? p.clientName, p.name, closeout?.reviewUrl ?? null);
    window.open(`https://wa.me/${p.clientPhone ? p.clientPhone.replace(/\D/g, '') : ''}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };
  return (
    <div className="stack">
      {p.status === 'completed' && (
        <SectionMessage appearance="success" title={labels.hub.completedTitle}>
          <p>{labels.hub.completedBody}</p>
          <div className="quick-actions">
            <Button appearance="primary" onClick={referral}>{labels.hub.askReferral}</Button>
            <LinkButton href={`${base}/warranty`}>{labels.warranty.add}</LinkButton>
          </div>
        </SectionMessage>
      )}
      {(completing || params.get('do') === 'complete') && closeout && (
        <CompleteDialog
          projectId={p.id}
          closeout={closeout}
          onClose={() => {
            setCompleting(false);
            setParams({}, { replace: true });
          }}
        />
      )}
      {(pendingChanges > 0 || openSelections > 0 || data.lateStages > 0) && (
        <Panel title={t.needsAttention}>
          <ul className="tool-list">
            {data.lateStages > 0 && (
              <li className="tool-row">
                <Lozenge appearance="removed">{t.late}</Lozenge>
                <Link to={`${base}/schedule`} className="tool-main">{labels.projects.late(data.lateStages)}</Link>
              </li>
            )}
            {pendingChanges > 0 && (
              <li className="tool-row">
                <Lozenge appearance="inprogress">{t.waiting}</Lozenge>
                <Link to={`${base}/changes`} className="tool-main">{t.changesWaiting(pendingChanges)}</Link>
              </li>
            )}
            {openSelections > 0 && (
              <li className="tool-row">
                <Lozenge appearance="inprogress">{t.waiting}</Lozenge>
                <Link to={`${base}/selections`} className="tool-main">{t.selectionsOpen(openSelections)}</Link>
              </li>
            )}
          </ul>
        </Panel>
      )}
      <section className="proj-schedule">
        <header className="hstack">
          <h2 className="card-title fill">{t.schedule}</h2>
          <Link className="lk" to={`${base}/schedule`}>{pv.openTimeline}</Link>
        </header>
        <table className="ptable">
          <thead>
            <tr>
              <th scope="col">{t.stageCol}</th>
              <th scope="col" className="wide-only">{t.startCol}</th>
              <th scope="col" className="wide-only">{t.endCol}</th>
              <th scope="col" className="sched-dates">{pv.datesCol}</th>
              <th scope="col">{t.statusCol}</th>
              <th scope="col" aria-label={labels.projectView.actions} />
            </tr>
          </thead>
          <tbody>
            {data.stages.map((s) => {
              const late = isLate(s, data.today);
              // One button, on the row whose turn it is: the stage in progress can be finished, the next one started.
              const turn = can('projects.edit') && (s.status === 'in_progress' || (s.status === 'not_started' && s.id === current?.id) || (s.status === 'not_started' && data.stages[data.stages.indexOf(s) - 1]?.status === 'in_progress'));
              return (
                <tr key={s.id}>
                  <th scope="row">
                    {can('projects.edit') ? (
                      <button type="button" className="lk-plain" onClick={() => onStage(s)}>{s.name}</button>
                    ) : (
                      s.name
                    )}
                  </th>
                  <td className="wide-only">{s.plannedStart ? formatDate(s.plannedStart) : '—'}</td>
                  <td className="wide-only">{s.plannedEnd ? formatDate(s.plannedEnd) : '—'}</td>
                  <td className="sched-dates">{s.plannedStart && s.plannedEnd ? `${formatDate(s.plannedStart)} – ${formatDate(s.plannedEnd)}` : '—'}</td>
                  <td>
                    <span className={`pill ${s.status === 'done' ? 'pill-done' : late ? 'pill-late' : s.status === 'in_progress' ? 'pill-now' : ''}`}>{late ? labels.projects.lateBadge : (labels.projects.stageStatus[s.status] ?? s.status)}</span>
                  </td>
                  <td className="num">
                    {turn && (
                      <Button spacing="compact" onClick={() => (s.status === 'in_progress' ? onDone(s) : onStart(s))}>
                        {s.status === 'in_progress' ? pv.markDone : pv.start}
                      </Button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
      <SummaryCard record={{ projectId: p.id }} version={`${data.reports.length}-${data.reports[0]?.id ?? ''}`} />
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
  rooms: Array<{ id: string; name: string; lengthFt: number | null; widthFt: number | null; heightFt: number | null; notes: string | null; features?: RoomFeature[] }>;
}

function useSite(projectId: string) {
  return useQuery({ queryKey: ['project-site', projectId], queryFn: () => api<{ visits: SiteVisit[] }>(`/api/projects/${projectId}/site`) });
}

/** Rooms and sizes measured on the linked visits; the latest measurement of each room wins. */
export function Site({ data }: { data: ProjectDetail }) {
  const q = useSite(data.project.id);
  if (q.isPending) return <Loading />;
  if (!q.data) return <ErrorNotice error={q.error} />;
  const seen = new Set<string>();
  const rooms = q.data.visits.flatMap((v) => v.rooms.map((r) => ({ ...r, visit: v }))).filter((r) => (seen.has(r.name.toLowerCase()) ? false : (seen.add(r.name.toLowerCase()), true)));
  const total = rooms.reduce((s, r) => s + (roomArea(r) ?? 0), 0);
  return (
    <Panel title={t.site} actions={data.project.siteAddress && <span className="muted">{data.project.siteAddress.split('\n')[0]}</span>}>
      {rooms.length === 0 ? (
        <EmptyState header={t.noRooms} description={t.noRoomsBody} />
      ) : (
        <div className="rate-matrix-wrap">
          <table className="budget-table">
            <thead>
              <tr>
                <th scope="col">{t.room}</th>
                <th scope="col" className="num">{t.length}</th>
                <th scope="col" className="num">{t.width}</th>
                <th scope="col" className="num">{t.height}</th>
                <th scope="col" className="num">{t.area}</th>
                <th scope="col">{t.notes}</th>
                <th scope="col">{t.measuredOn}</th>
              </tr>
            </thead>
            <tbody>
              {rooms.map((r) => (
                <tr key={r.id}>
                  <th scope="row">{r.name}</th>
                  <td className="num">{r.lengthFt ? `${r.lengthFt} ft` : '—'}</td>
                  <td className="num">{r.widthFt ? `${r.widthFt} ft` : '—'}</td>
                  <td className="num">{r.heightFt ? `${r.heightFt} ft` : '—'}</td>
                  <td className="num strong">{roomArea(r) ? `${roomArea(r)!.toLocaleString('en-IN')} sq ft` : '—'}</td>
                  <td>
                    {r.notes ?? ''}
                    {(r.features ?? []).length > 0 && (
                      <ul className="room-feature-list">
                        {r.features!.map((f) => (
                          <li key={f.id} className="cell-sub">{featureLine(f)}</li>
                        ))}
                      </ul>
                    )}
                  </td>
                  <td>
                    <Link to={`/app/site-visits/${r.visit.id}`}>{formatDate(r.visit.scheduledAt)}</Link>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" colSpan={4}>{t.totalArea}</th>
                <td className="num strong">
                  {`${Math.round(total).toLocaleString('en-IN')} sq ft`}
                  {/* The same area in gaj (9 sq ft), as North Indian clients say it. */}
                  <span className="cell-sub">{t.inGaj(Math.round(total / 9))}</span>
                </td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </Panel>
  );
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
        <EmptyState header={t.noVisits} description={t.noVisitsBody} />
      ) : (
        <ul className="tool-list">
          {q.data.visits.map((v) => (
            <li key={v.id} className="tool-row">
              <span className="tool-key">{`V-${String(v.number).padStart(4, '0')}`}</span>
              <span className="tool-main">
                <Link to={`/app/site-visits/${v.id}`} className="strong">{purposes.find((x) => x.key === v.purpose)?.label ?? v.purpose}</Link>
                <span className="muted">{[formatDateTime(v.scheduledAt), v.assignedName, t.roomsAndMedia(v.rooms.length, v.mediaCount)].filter(Boolean).join(' · ')}</span>
                {v.outcome && <span className="tool-note">{v.outcome}</span>}
              </span>
              <Lozenge appearance={v.status === 'completed' ? 'success' : v.status === 'cancelled' || v.status === 'no_show' ? 'removed' : 'inprogress'}>{statusText[v.status] ?? v.status}</Lozenge>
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
          {can('quotations.create') && <Button appearance="primary" onClick={() => void newQuote({ projectId: data.project.id })}>{labels.quotes.newQuote}</Button>}
        </span>
      }
    >
      {q.isPending ? (
        <Loading />
      ) : rows.length === 0 ? (
        <EmptyState header={labels.quotes.empty} description={t.quotesBody} />
      ) : (
        <ul className="tool-list">
          {rows.map((x) => {
            const shown = displayStatus(x);
            return (
              <li key={x.id} className="tool-row">
                <span className="tool-key">{quoteNumber(x.number, x.version)}</span>
                <span className="tool-main">
                  <Link to={`/app/quotations/${x.id}`} className="strong">{x.title}</Link>
                  <span className="muted">{formatDate(x.quoteDate)}</span>
                </span>
                {data.canSeeMoney && <span className="tool-amount strong">{inr2(x.total)}</span>}
                <Lozenge appearance={statusAppearance[shown] ?? 'default'}>{labels.quotes.status[shown] ?? labels.quotes.status2[shown]}</Lozenge>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

/** Who works on the job: manager, supervisor, and everyone with tasks or snags on it. */
export function Team({ data, tools }: { data: ProjectDetail; tools?: Tools }) {
  const p = data.project;
  const people = new Map<string, { name: string; roles: Set<string> }>();
  const add = (id: string | null | undefined, name: string | null | undefined, role: string) => {
    if (!id || !name) return;
    const cur = people.get(id) ?? { name, roles: new Set<string>() };
    cur.roles.add(role);
    people.set(id, cur);
  };
  add(p.managerId, p.managerName, t.roleManager);
  add(p.supervisorId, p.supervisorName, t.roleSupervisor);
  for (const x of tools?.punch ?? []) add(x.assigneeId, x.assigneeName, t.roleSnags);
  for (const x of tools?.rfis ?? []) add(x.assigneeId, x.assigneeName, t.roleRfis);
  return (
    <Panel title={t.team} actions={<LinkButton spacing="compact" href={`/app/projects/${p.id}/edit`}>{labels.common.edit}</LinkButton>}>
      <ul className="tool-list">
        <li className="tool-row">
          <span className="tool-main">
            <span className="strong">{p.clientName}</span>
            <span className="muted">{[t.roleClient, p.clientPhone].filter(Boolean).join(' · ')}</span>
          </span>
        </li>
        {[...people.entries()].map(([id, x]) => (
          <li key={id} className="tool-row">
            <span className="tool-main">
              <span className="strong">{x.name}</span>
              <span className="muted">{[...x.roles].join(', ')}</span>
            </span>
          </li>
        ))}
      </ul>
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
        <ol className="quote-history">
          {events.slice(0, 100).map((e, i) => (
            <li key={`${e.at}-${i}`} className="quote-history-item">
              <span className="quote-history-label">{e.text}</span>
              <span className="quote-history-when">{[formatDate(e.at), e.who].filter(Boolean).join(' · ')}</span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}
