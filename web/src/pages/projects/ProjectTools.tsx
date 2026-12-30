import { Link } from 'react-router';
import { AddIcon } from '../../ui/icons';
// Project tools tabs (Procore, Buildertrend): timeline (Gantt), change orders, selections, snag list,
// RFIs and budget. Data comes from /api/projects/:id/tools.
import { WhenField } from '../../components/WhenField';
import Button from '../../ui/Button';
import { Checkbox } from '@atlaskit/checkbox';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import Select from '@atlaskit/select';
import Textfield from '@atlaskit/textfield';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import Lozenge from '../../components/Lozenge';
import { ErrorNotice, Loading, Panel, useConfirm } from '../../components/common';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { toast } from '../../components/Toast';
import { api, ApiError } from '../../lib/api';
import { formatDate, formatDateTime } from '../../lib/leads';
import { type ProjectDetail, type Stage } from '../../lib/projects';
import { inr0, useNewQuote, useQuoteCatalogue } from '../../lib/quotations';
import { PersonField } from '../../components/People';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { settleAmount } from '../../lib/money';

const t = labels.ptools;
const num = (s: string) => Number(s.replace(/,/g, '').replace('−', '-')) || 0;
const inrSigned = (n: number) => (n < 0 ? `− ${inr0(-n)}` : inr0(n));

export interface Tools {
  costCodes: string[];
  changeOrders: ChangeOrder[];
  changeSummary: { approved: number; pending: number; revisedContract: number | null; scheduleDays: number } | null;
  selections: Selection[];
  punch: Punch[];
  rfis: Rfi[];
  tradeTasksMade?: boolean;
  budget: Array<{ id: string | null; costCode: string; description: string | null; budget: number; estimated?: boolean; committed: number; spent: number; remaining: number; quoted: number; margin: number | null }>;
  clientLink: boolean;
}
interface ChangeOrder {
  id: string;
  number: number;
  title: string;
  description: string | null;
  reason: string;
  amount: number | null;
  gstRate: number;
  scheduleDays: number;
  status: 'draft' | 'sent' | 'approved' | 'declined';
  decidedAt: string | null;
  decidedBy: string | null;
  decisionNote: string | null;
  createdAt: string;
}
interface Option {
  id: string;
  name: string;
  brand: string | null;
  description: string | null;
  price: number | null;
  libraryItemId: string | null;
}
interface Selection {
  id: string;
  title: string;
  room: string | null;
  category: string | null;
  allowance: number | null;
  dueDate: string | null;
  status: 'open' | 'chosen' | 'approved';
  chosenOptionId: string | null;
  chosenBy: string | null;
  notes: string | null;
  overage: number | null;
  options: Option[];
}
export interface Punch {
  id: string;
  number: number;
  title: string;
  description: string | null;
  location: string | null;
  trade: string | null;
  priority: 'low' | 'medium' | 'high';
  assigneeId: string | null;
  assigneeName: string | null;
  dueDate: string | null;
  status: 'open' | 'ready_for_review' | 'closed';
  closedAt: string | null;
  vendorId: string | null;
  vendorName: string | null;
  photoId: string | null;
  fixPhotoId: string | null;
  fixedNote: string | null;
  fixedAt: string | null;
}
interface Rfi {
  id: string;
  number: number;
  subject: string;
  question: string;
  assigneeId: string | null;
  assigneeName: string | null;
  askedTo: string | null;
  dueDate: string | null;
  status: 'open' | 'answered' | 'closed';
  answer: string | null;
  answeredAt: string | null;
  answeredBy: string | null;
  costImpact: 'none' | 'yes' | 'unknown';
  scheduleImpact: 'none' | 'yes' | 'unknown';
  drawingRef: string | null;
}

export function useProjectTools(projectId: string) {
  return useQuery({ queryKey: ['project-tools', projectId], queryFn: () => api<Tools>(`/api/projects/${projectId}/tools`) });
}
const useRefresh = (projectId: string) => {
  const queryClient = useQueryClient();
  return async () => {
    await queryClient.invalidateQueries({ queryKey: ['project-tools', projectId] });
    await queryClient.invalidateQueries({ queryKey: ['project', projectId] });
  };
};
const fieldErrors = (e: unknown) => (e instanceof ApiError && e.fields.length ? Object.fromEntries(e.fields.map((f) => [f.path, f.message])) : {});

// ================= Timeline (Gantt) =================

const DAY = 86_400_000;
const ROW = 48; // matches var(--ds-space-600) on the name column
const HEAD = 48;
const toDay = (d: string) => Math.round(Date.parse(`${d}T00:00:00Z`) / DAY);
const fromDay = (n: number) => new Date(n * DAY).toISOString().slice(0, 10);
const monthShort = (n: number) => new Date(n * DAY).toLocaleDateString('en-IN', { month: 'short', timeZone: 'UTC' });

/** A stage that has started is drawn from the day it started, and a finished one to the day it ended; the rest as planned. */
const drawnFrom = (s: Stage) => toDay(s.status !== 'not_started' && s.actualStart ? s.actualStart : s.plannedStart!);
const drawnTo = (s: Stage) => Math.max(drawnFrom(s), toDay(s.status === 'done' && s.actualEnd ? s.actualEnd : s.plannedEnd!));

export function Timeline({ data, onStage }: { data: ProjectDetail; onStage: (s: Stage) => void }) {
  const { can } = useSession();
  const refresh = useRefresh(data.project.id);
  const span = (() => {
    const d = data.stages.filter((s) => s.plannedStart && s.plannedEnd);
    return d.length ? toDay(d[d.length - 1]!.plannedEnd!) - toDay(d[0]!.plannedStart!) : 0;
  })();
  // Short jobs by day, long ones by week (MS Project and Buildertrend pick the scale to fit).
  const [zoom, setZoom] = useState<'week' | 'month'>(span > 45 ? 'month' : 'week');
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [baseline, setBaseline] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [drag, setDrag] = useState<{ id: string; mode: 'move' | 'end'; startX: number; delta: number } | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const stages = data.stages.filter((s) => s.plannedStart && s.plannedEnd);
  const editable = can('projects.edit');
  const anchor = stages.length ? Math.max(toDay(stages[0]!.plannedStart!), Math.min(toDay(data.today), toDay(stages[stages.length - 1]!.plannedEnd!))) : 0;
  // Open with today (or the first stage) near the left edge.
  useEffect(() => {
    const el = scrollRef.current;
    const svg = svgRef.current;
    if (!el || !svg) return;
    const first = Number(svg.dataset.origin);
    const w = Number(svg.dataset.dayw);
    // From the first of a month where one is near, so its name is not cut.
    const at = Math.max(0, anchor - first - 5);
    const month = new Date((first + at) * DAY).getUTCDate() - 1;
    el.scrollLeft = Math.max(0, (at - (month < 14 ? month : 0)) * w);
  }, [anchor, zoom]);
  if (!stages.length) return <p className="muted">{t.noDates}</p>;
  const dayW = zoom === 'week' ? 28 : 9;
  const today = toDay(data.today);
  const starts = stages.flatMap((s) => [drawnFrom(s), s.baselineStart ? toDay(s.baselineStart) : Infinity]);
  const ends = stages.flatMap((s) => [drawnTo(s), s.baselineEnd ? toDay(s.baselineEnd) : -Infinity]);
  const first = Math.min(...starts, today) - 3;
  const last = Math.max(...ends, today) + 7;
  // Start on a Monday so week lines fall on Mondays.
  const origin = first - ((new Date(first * DAY).getUTCDay() + 6) % 7);
  const days = last - origin + 1;
  const width = days * dayW;
  const height = HEAD + stages.length * ROW;
  const x = (d: number) => (d - origin) * dayW;
  const ticks = Array.from({ length: days }, (_, i) => origin + i);
  const isLate = (s: Stage) => s.status !== 'done' && toDay(s.plannedEnd!) < today;

  const bar = (s: Stage) => {
    let a = drawnFrom(s);
    let b = drawnTo(s);
    if (drag?.id === s.id) {
      if (drag.mode === 'move') {
        a += drag.delta;
        b += drag.delta;
      } else b = Math.max(a, b + drag.delta);
    }
    return { a, b };
  };
  const onDown = (e: ReactPointerEvent, s: Stage, mode: 'move' | 'end') => {
    if (!editable || s.status === 'done') return;
    e.preventDefault();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    setDrag({ id: s.id, mode, startX: e.clientX, delta: 0 });
  };
  const onMove = (e: ReactPointerEvent) => {
    if (!drag) return;
    // Work that has begun cannot be given another first day; its end still can.
    if (drag.mode === 'move' && stages.find((s) => s.id === drag.id)?.status !== 'not_started') return;
    setDrag({ ...drag, delta: Math.round((e.clientX - drag.startX) / dayW) });
  };
  const onUp = async () => {
    if (!drag) return;
    const s = stages.find((x) => x.id === drag.id)!;
    const d = drag;
    setDrag(null);
    if (!d.delta) {
      onStage(s);
      return;
    }
    const { a, b } = bar(s);
    const next = d.mode === 'move' ? { plannedStart: fromDay(toDay(s.plannedStart!) + d.delta), plannedEnd: fromDay(toDay(s.plannedEnd!) + d.delta) } : { plannedEnd: fromDay(Math.max(a, toDay(s.plannedEnd!) + d.delta)) };
    void b;
    try {
      await api(`/api/projects/${data.project.id}/stages/${s.id}/schedule`, { method: 'PATCH', json: next });
      await refresh();
    } catch (err) {
      setError(err as Error);
    }
  };

  return (
    <>
      <span className="gantt-tools">
        <Checkbox label={t.showBaseline} isChecked={baseline} onChange={(e) => setBaseline(e.currentTarget.checked)} />
        <span className="seg" role="radiogroup" aria-label={t.timeline}>
          {(['week', 'month'] as const).map((z) => (
            <button key={z} type="button" role="radio" aria-checked={zoom === z} className={`seg-option${zoom === z ? ' is-selected' : ''}`} onClick={() => setZoom(z)}>
              {t.zoom[z]}
            </button>
          ))}
        </span>
      </span>
      <ErrorNotice error={error} />
      <div className="gantt">
        <ol className="gantt-names" aria-label={t.timeline}>
          {stages.map((s) => (
            <li key={s.id} className={`gantt-name${isLate(s) ? ' is-late' : ''}`}>
              <button type="button" className="link-button gantt-name-btn" onClick={() => editable && onStage(s)}>
                {s.name}
              </button>
              <span className="gantt-name-meta">{`${formatDate(fromDay(drawnFrom(s)))} – ${formatDate(fromDay(drawnTo(s)))}${s.dependsOnId ? ` · ${t.after(data.stages.find((x) => x.id === s.dependsOnId)?.name ?? '')}` : ''}`}</span>
            </li>
          ))}
        </ol>
 <div className="gantt-scroll" ref={scrollRef}>
          <svg ref={svgRef} data-origin={origin} data-dayw={dayW} className="gantt-svg" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={t.timeline} onPointerMove={onMove} onPointerUp={() => void onUp()} onPointerLeave={() => drag && void onUp()}>
            <defs>
              <marker id="gantt-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0,0 L8,4 L0,8 z" className="gantt-arrow-head" />
              </marker>
            </defs>
            {ticks.map((d) => {
              const date = new Date(d * DAY);
              const monday = date.getUTCDay() === 1;
              const firstOfMonth = date.getUTCDate() === 1;
              const weekend = date.getUTCDay() === 0;
              return (
                <g key={d}>
                  {weekend && zoom === 'week' && <rect className="gantt-weekend" x={x(d)} y={HEAD} width={dayW} height={height - HEAD} />}
                  {(zoom === 'week' ? true : monday) && <line className={monday ? 'gantt-grid gantt-grid-week' : 'gantt-grid'} x1={x(d)} x2={x(d)} y1={HEAD - 14} y2={height} />}
                  {zoom === 'week' && (
                    <text className="gantt-day" x={x(d) + dayW / 2} y={HEAD - 4} textAnchor="middle">
                      {date.getUTCDate()}
                    </text>
                  )}
                  {zoom === 'month' && monday && (
                    <text className="gantt-day" x={x(d) + 2} y={HEAD - 4}>
                      {date.getUTCDate()}
                    </text>
                  )}
                  {(firstOfMonth || d === origin) && (
                    <text className="gantt-month" x={x(d) + 4} y={14}>
                      {`${monthShort(d)} ${date.getUTCFullYear()}`}
                    </text>
                  )}
                </g>
              );
            })}
            {stages.map((s, i) => {
              const y = HEAD + i * ROW;
              return <line key={`row-${s.id}`} className="gantt-row-line" x1={0} x2={width} y1={y + ROW} y2={y + ROW} />;
            })}
            {/* Links: from the end of the stage before to the start of this one. */}
            {stages.map((s, i) => {
              const pre = stages.findIndex((x) => x.id === s.dependsOnId);
              if (pre < 0) return null;
              const p = bar(stages[pre]!);
              const c = bar(s);
              const x1 = x(p.b + 1);
              const y1 = HEAD + pre * ROW + ROW / 2;
              const x2 = x(c.a);
              const y2 = HEAD + i * ROW + ROW / 2;
              const mid = Math.max(x1 + 8, Math.min(x2 - 8, x1 + 8));
              return <path key={`link-${s.id}`} className="gantt-link" d={`M${x1},${y1} H${mid} V${y2} H${x2 - 2}`} markerEnd="url(#gantt-arrow)" />;
            })}
            {stages.map((s, i) => {
              const { a, b } = bar(s);
              const y = HEAD + i * ROW;
              const w = (b - a + 1) * dayW;
              // A running stage counts half, as the project's own percentage does.
              const fill = s.status === 'done' ? 100 : s.progress || (s.status === 'in_progress' ? 50 : 0);
              return (
                <g key={s.id} className={`gantt-bar gantt-${s.status}${isLate(s) ? ' is-late' : ''}${drag?.id === s.id ? ' is-dragging' : ''}`}>
                  {baseline && s.baselineStart && s.baselineEnd && (
                    <rect className="gantt-baseline" x={x(toDay(s.baselineStart))} y={y + ROW - 11} width={(toDay(s.baselineEnd) - toDay(s.baselineStart) + 1) * dayW} height={4} rx={2}>
                      <title>{`${t.baseline}: ${formatDate(s.baselineStart)} – ${formatDate(s.baselineEnd)}`}</title>
                    </rect>
                  )}
                  <rect className="gantt-bar-bg" x={x(a)} y={y + 9} width={w} height={ROW - 24} rx={4} onPointerDown={(e) => onDown(e, s, 'move')}>
                    <title>{`${s.name}: ${formatDate(fromDay(a))} – ${formatDate(fromDay(b))} (${t.days(b - a + 1)})`}</title>
                  </rect>
                  <rect className="gantt-bar-fill" x={x(a)} y={y + 9} width={(w * fill) / 100} height={ROW - 24} rx={4} pointerEvents="none" />
                  {w > 60 && (
                    <text className="gantt-bar-text" x={x(a) + 8} y={y + ROW / 2 + 1} pointerEvents="none">
                      {`${fill}%`}
                    </text>
                  )}
                  {editable && s.status !== 'done' && <rect className="gantt-handle" x={x(b + 1) - 6} y={y + 9} width={8} height={ROW - 24} onPointerDown={(e) => onDown(e, s, 'end')} />}
                </g>
              );
            })}
            {today >= origin && today <= last && (
              <g className="gantt-today">
                <line x1={x(today) + dayW / 2} x2={x(today) + dayW / 2} y1={HEAD - 14} y2={height} />
                <text x={x(today) + dayW / 2 + 4} y={HEAD - 18}>{t.today}</text>
              </g>
            )}
          </svg>
        </div>
      </div>
    </>
  );
}

// ================= Change orders =================

const coAppearance: Record<string, 'default' | 'inprogress' | 'success' | 'removed'> = { draft: 'default', sent: 'inprogress', approved: 'success', declined: 'removed' };

export function ChangeOrders({ data, tools }: { data: ProjectDetail; tools: Tools }) {
  const { can } = useSession();
  // A cancelled job takes no more changes.
  const edit = can('projects.edit') && data.project.status !== 'cancelled';
  const newQuote = useNewQuote();
  const refresh = useRefresh(data.project.id);
  const [editing, setEditing] = useState<ChangeOrder | 'new' | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [askConfirm, confirmDialog] = useConfirm();
  const money = data.canSeeMoney;
  const setStatus = async (co: ChangeOrder, status: string) => {
    try {
      await api(`/api/projects/${data.project.id}/change-orders/${co.id}/status`, { method: 'POST', json: { status } });
      await refresh();
    } catch (e) {
      setError(e as Error);
    }
  };
  const s = tools.changeSummary;
  return (
    <div className="stack">
      <ErrorNotice error={error} />
      <Panel title={t.tabs.changes} actions={edit && money && <Button iconBefore={AddIcon} onClick={() => setEditing('new')}>{t.newChange}</Button>}>
        {money && s && (s.approved !== 0 || s.pending !== 0) && s.revisedContract !== null && data.project.contractValue !== null && (
          <p className="co-sum">
            {t.sum(inr0(data.project.contractValue), inrSigned(s.approved), inr0(s.revisedContract))}
            <span className="muted">{[s.pending ? t.pendingSum(inrSigned(s.pending)) : null, s.scheduleDays ? t.daysAdded(s.scheduleDays) : null].filter(Boolean).join(' · ')}</span>
          </p>
        )}
        {tools.changeOrders.length === 0 ? (
          <p className="muted">{t.emptyChanges}</p>
        ) : (
          <ul className="tool-list">
            {tools.changeOrders.map((co) => (
              <li key={co.id} className="tool-row">
                <span className="tool-key">{`CO-${co.number}`}</span>
                <span className="tool-main">
                  <span className="title-with-tag">
                    <button type="button" className="link-button strong" onClick={() => co.status === 'draft' && money && setEditing(co)}>
                      {co.title}
                    </button>
                    <Lozenge appearance={coAppearance[co.status] ?? 'default'}>{t.coStatus[co.status]}</Lozenge>
                  </span>
                  <span className="muted">{[t.reasons[co.reason], co.scheduleDays ? t.days(co.scheduleDays) : null, co.decidedBy && co.decidedAt ? t.decidedBy(co.decidedBy, formatDateTime(co.decidedAt)) : null].filter(Boolean).join(' · ')}</span>
                  {co.decisionNote && <span className="tool-note">{co.decisionNote}</span>}
                </span>
                {co.amount !== null && (
                  <span className="tool-amount">
                    <span className="strong">{inrSigned(co.amount)}</span>
                    <span className="muted">{t.withGst(inrSigned(Math.round(co.amount * (1 + co.gstRate / 100))))}</span>
                  </span>
                )}
                {edit && money && (
                  <span className="tool-actions">
                    {co.status === 'draft' && <Button spacing="compact" onClick={() => void setStatus(co, 'sent')}>{t.send}</Button>}
                    {can('quotations.create') && co.amount !== null && co.amount > 0 && (
                      <Button spacing="compact" onClick={() => void newQuote({ projectId: data.project.id, changeOrderId: co.id }).catch((e: Error) => setError(e))}>
                        {t.asQuotation}
                      </Button>
                    )}
                    {co.status === 'sent' && (
                      <>
                        <Button spacing="compact" appearance="primary" onClick={() => void setStatus(co, 'approved')}>{t.approve}</Button>
                        <Button spacing="compact" onClick={() => void setStatus(co, 'declined')}>{t.decline}</Button>
                      </>
                    )}
                    {co.status === 'declined' && <Button spacing="compact" appearance="subtle" onClick={() => void setStatus(co, 'draft')}>{t.backToDraft}</Button>}
                    {co.status !== 'approved' && can('projects.delete') && (
                      <Button
                        spacing="compact"
                        appearance="subtle"
                        onClick={async () => {
                          if (!(await askConfirm({ title: `${labels.common.delete} CO-${co.number}?`, body: labels.common.cannotUndo, action: labels.common.delete, danger: true }))) return;
                          await api(`/api/projects/${data.project.id}/change-orders/${co.id}`, { method: 'DELETE' });
                          await refresh();
                        }}
                      >
                        {labels.common.delete}
                      </Button>
                    )}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {editing && <ChangeOrderModal projectId={data.project.id} co={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {confirmDialog}
    </div>
  );
}

function ChangeOrderModal({ projectId, co, onClose }: { projectId: string; co: ChangeOrder | null; onClose: () => void }) {
  const refresh = useRefresh(projectId);
  const [v, setV] = useState({ title: co?.title ?? '', description: co?.description ?? '', reason: co?.reason ?? 'client_request', amount: co?.amount ? String(co.amount) : '', gstRate: String(co?.gstRate ?? 18), scheduleDays: co?.scheduleDays ? String(co.scheduleDays) : '0' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <ModalDialog onClose={onClose}>
      <ModalHeader>
        <ModalTitle>{co ? t.editChange : t.newChange}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <TextField id="co-title" label={t.coTitle} required value={v.title} onChange={(title) => setV({ ...v, title })} error={errors.title} />
          <TextAreaField id="co-desc" label={t.coDescription} value={v.description} onChange={(description) => setV({ ...v, description })} />
          <div className="form-grid form-grid-pair">
            <SelectField id="co-reason" label={t.coReason} options={Object.entries(t.reasons).map(([key, label]) => ({ key, label }))} value={v.reason} onChange={(reason) => setV({ ...v, reason: reason ?? 'client_request' })} />
            <TextField id="co-amt" label={t.coAmount} inputMode="decimal" value={v.amount} onChange={(amount) => setV({ ...v, amount })} onBlur={() => setV((x) => ({ ...x, amount: settleAmount(x.amount) }))} hint={t.coAmountHint} error={errors.amount} />
            <SelectField id="co-gst" label={labels.quotes.gst} options={[0, 5, 18, 40].map((r) => ({ key: String(r), label: `${r}%` }))} value={v.gstRate} onChange={(gstRate) => setV({ ...v, gstRate: gstRate ?? '18' })} />
            <TextField id="co-days" label={t.coDays} inputMode="numeric" value={v.scheduleDays} onChange={(scheduleDays) => setV({ ...v, scheduleDays })} />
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
            setErrors({});
            try {
              const json = { title: v.title, description: v.description || null, reason: v.reason, amount: num(v.amount), gstRate: Number(v.gstRate), scheduleDays: Math.round(num(v.scheduleDays)) };
              if (co) await api(`/api/projects/${projectId}/change-orders/${co.id}`, { method: 'PATCH', json });
              else await api(`/api/projects/${projectId}/change-orders`, { method: 'POST', json });
              await refresh();
              onClose();
            } catch (e) {
              setErrors(fieldErrors(e));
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

// ================= Selections =================

const selAppearance: Record<string, 'default' | 'inprogress' | 'success'> = { open: 'default', chosen: 'inprogress', approved: 'success' };

export function Selections({ data, tools }: { data: ProjectDetail; tools: Tools }) {
  const { can } = useSession();
  const refresh = useRefresh(data.project.id);
  const [editing, setEditing] = useState<Selection | 'new' | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const money = data.canSeeMoney;
  const choose = async (sel: Selection, optionId: string | null, approve = false) => {
    try {
      await api(`/api/projects/${data.project.id}/selections/${sel.id}/choose`, { method: 'POST', json: { optionId, approve } });
      await refresh();
    } catch (e) {
      setError(e as Error);
    }
  };
  const makeChange = async (sel: Selection) => {
    try {
      await api(`/api/projects/${data.project.id}/selections/${sel.id}/change-order`, { method: 'POST' });
      await refresh();
      toast(t.tabs.changes);
    } catch (e) {
      setError(e as Error);
    }
  };
  const designed = Boolean(data.project.dealId || data.project.leadId) && can('documents.view');
  return (
    <Panel title={t.tabs.selections} actions={can('projects.edit') && !designed && <Button iconBefore={AddIcon} onClick={() => setEditing('new')}>{t.newSelection}</Button>}>
      {/* One place for choosing materials: the design's list. Choices already made here stay. */}
      {designed && (
        <p>
          {`${labels.materialList.chosenHere} `}
          <Link to={`/app/projects/${data.project.id}/design`}>{labels.materialList.open}</Link>
        </p>
      )}
      <ErrorNotice error={error} />
      {tools.selections.length === 0 ? (
        <p className="muted">{t.emptySelections}</p>
      ) : (
        <div className="selection-list">
          {tools.selections.map((sel) => (
            <section key={sel.id} className="selection-card" aria-label={sel.title}>
              <header className="selection-head">
                <span className="selection-title">
                  <span className="title-with-tag">
                    <button type="button" className="link-button strong" onClick={() => can('projects.edit') && setEditing(sel)}>
                      {sel.title}
                    </button>
                    <Lozenge appearance={selAppearance[sel.status] ?? 'default'}>{t.selStatus[sel.status]}</Lozenge>
                  </span>
                  <span className="muted">{[sel.room, sel.category, sel.dueDate ? `${t.due} ${formatDate(sel.dueDate)}` : null].filter(Boolean).join(' · ')}</span>
                </span>
                {money && sel.allowance !== null && <span className="selection-allowance">{`${t.allowanceShort} ${inr0(sel.allowance)}`}</span>}
              </header>
              <ul className="option-grid">
                {sel.options.map((o) => {
                  const chosen = sel.chosenOptionId === o.id;
                  const diff = money && o.price !== null && sel.allowance !== null ? o.price - sel.allowance : null;
                  return (
                    <li key={o.id} className={`option-card${chosen ? ' is-chosen' : ''}`}>
                      <span className="option-name">{o.name}</span>
                      {o.brand && <span className="material-tag">{o.brand}</span>}
                      {o.description && <span className="muted">{o.description}</span>}
                      {o.price !== null && <span className="option-price">{inr0(o.price)}</span>}
                      {diff !== null && diff !== 0 && <span className={diff > 0 ? 'option-over' : 'option-under'}>{diff > 0 ? t.overage(inr0(diff)) : t.under(inr0(-diff))}</span>}
                      {can('projects.edit') && sel.status !== 'approved' && (
                        <Button spacing="compact" appearance={chosen ? 'primary' : 'default'} onClick={() => void choose(sel, chosen ? null : o.id)}>
                          {chosen ? t.chosen : t.choose}
                        </Button>
                      )}
                    </li>
                  );
                })}
              </ul>
              {sel.chosenOptionId && (
                <footer className="selection-foot">
                  {sel.chosenBy && <span className="muted">{t.chosenBy(sel.chosenBy)}</span>}
                  {can('projects.edit') && sel.status === 'chosen' && <Button spacing="compact" appearance="primary" onClick={() => void choose(sel, sel.chosenOptionId, true)}>{t.approveChoice}</Button>}
                  {can('projects.edit') && money && sel.overage ? <Button spacing="compact" onClick={() => void makeChange(sel)}>{t.makeChange}</Button> : null}
                </footer>
              )}
            </section>
          ))}
        </div>
      )}
      {editing && <SelectionModal data={data} sel={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </Panel>
  );
}

function SelectionModal({ data, sel, onClose }: { data: ProjectDetail; sel: Selection | null; onClose: () => void }) {
  const refresh = useRefresh(data.project.id);
  const { can } = useSession();
  const catalogue = useQuoteCatalogue().data;
  const [v, setV] = useState({ title: sel?.title ?? '', room: sel?.room ?? '', category: sel?.category ?? '', allowance: sel?.allowance ? String(sel.allowance) : '', dueDate: sel?.dueDate ?? '', notes: sel?.notes ?? '' });
  const [options, setOptions] = useState(() => (sel?.options ?? []).map((o) => ({ ...o, price: o.price === null ? '' : String(o.price), key: o.id })));
  const [qty, setQty] = useState('1');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const [askConfirm, confirmDialog] = useConfirm();
  const materials = [...new Set((catalogue?.items ?? []).map((i) => i.material).filter((m): m is string => Boolean(m)))].sort();
  // Brands of one material become the options, priced at quantity × rate.
  const addMaterial = (material: string) => {
    const items = (catalogue?.items ?? []).filter((i) => i.active && i.material === material);
    const q = num(qty) || 1;
    setOptions((os) => [...os, ...items.map((i) => ({ id: '', key: `n${Math.random()}`, name: i.description, brand: i.brand, description: null, price: String(Math.round(i.rate * q)), libraryItemId: i.id }))]);
    if (!v.title) setV({ ...v, title: material, category: material.split(',')[0] ?? '' });
  };
  return (
    <ModalDialog onClose={onClose} width="large">
      <ModalHeader>
        <ModalTitle>{sel ? t.editSelection : t.newSelection}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <div className="form-grid">
            <TextField id="sel-title" label={t.selTitle} required value={v.title} onChange={(title) => setV({ ...v, title })} error={errors.title} />
            <TextField id="sel-room" label={t.selRoom} value={v.room} onChange={(room) => setV({ ...v, room })} />
            <TextField id="sel-cat" label={t.selCategory} value={v.category} onChange={(category) => setV({ ...v, category })} />
            {data.canSeeMoney && <TextField id="sel-allow" label={t.allowance} inputMode="decimal" value={v.allowance} onChange={(allowance) => setV({ ...v, allowance })} onBlur={() => setV((x) => ({ ...x, allowance: settleAmount(x.allowance) }))} />}
          </div>
          <WhenField id="sel-due" label={t.due} timeOptional value={v.dueDate} onChange={(dueDate) => setV({ ...v, dueDate })} />
          <div className="selection-catalogue">
            <div className="selection-catalogue-row">
              <Textfield aria-label={labels.quotes.qty} isCompact inputMode="decimal" value={qty} onChange={(e) => setQty(e.currentTarget.value)} elemAfterInput={<span className="input-affix">{labels.quotes.qty}</span>} />
              <div className="selection-catalogue-pick">
                <Select aria-label={t.fromCatalogue} placeholder={t.fromCatalogue} options={materials.map((m) => ({ value: m, label: m }))} value={null} onChange={(o) => o && addMaterial(o.value)} menuPosition="fixed" menuPortalTarget={document.body} classNamePrefix="modal-select" />
              </div>
            </div>
          </div>
          <span className="field-label">{t.options}</span>
          <ul className="option-edit-list">
            {options.map((o, i) => (
              <li key={o.key} className="option-edit">
                <TextField id={`op-n-${o.key}`} label={t.optionName} value={o.name} onChange={(name) => setOptions((os) => os.map((x, j) => (j === i ? { ...x, name } : x)))} />
                <TextField id={`op-b-${o.key}`} label={t.optionBrand} value={o.brand ?? ''} onChange={(brand) => setOptions((os) => os.map((x, j) => (j === i ? { ...x, brand } : x)))} />
                {data.canSeeMoney && <TextField id={`op-p-${o.key}`} label={t.optionPrice} inputMode="decimal" value={o.price} onChange={(price) => setOptions((os) => os.map((x, j) => (j === i ? { ...x, price } : x)))} onBlur={() => setOptions((os) => os.map((x, j) => (j === i ? { ...x, price: settleAmount(x.price) } : x)))} />}
                <Button appearance="subtle" spacing="compact" onClick={() => setOptions((os) => os.filter((_, j) => j !== i))}>{labels.quotes.removeItem}</Button>
              </li>
            ))}
          </ul>
          <span>
            <Button iconBefore={AddIcon} onClick={() => setOptions((os) => [...os, { id: '', key: `n${Math.random()}`, name: '', brand: '', description: null, price: '', libraryItemId: null }])}>{t.addOption}</Button>
          </span>
          <TextAreaField id="sel-notes" label={labels.quotes.notes} value={v.notes} onChange={(notes) => setV({ ...v, notes })} />
        </div>
      </ModalBody>
      <ModalFooter>
        {sel && can('projects.delete') && (
          <Button
            appearance="subtle"
            onClick={async () => {
              if (!(await askConfirm({ title: `${labels.common.delete} ${sel.title}?`, body: labels.common.cannotUndo, action: labels.common.delete, danger: true }))) return;
              await api(`/api/projects/${data.project.id}/selections/${sel.id}`, { method: 'DELETE' });
              await refresh();
              onClose();
            }}
          >
            {labels.common.delete}
          </Button>
        )}
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="primary"
          isLoading={busy}
          onClick={async () => {
            setBusy(true);
            setErrors({});
            try {
              const json = {
                title: v.title,
                room: v.room || null,
                category: v.category || null,
                allowance: num(v.allowance),
                dueDate: v.dueDate || null,
                notes: v.notes || null,
                options: options.filter((o) => o.name.trim()).map((o) => ({ ...(o.id ? { id: o.id } : {}), name: o.name, brand: o.brand || null, description: o.description, price: num(o.price), libraryItemId: o.libraryItemId })),
              };
              if (sel) await api(`/api/projects/${data.project.id}/selections/${sel.id}`, { method: 'PUT', json });
              else await api(`/api/projects/${data.project.id}/selections`, { method: 'POST', json });
              await refresh();
              onClose();
            } catch (e) {
              setErrors(fieldErrors(e));
              setError(e as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          {labels.common.save}
        </Button>
      </ModalFooter>
      {confirmDialog}
    </ModalDialog>
  );
}

// ================= RFIs =================

const rfiAppearance: Record<string, 'default' | 'inprogress' | 'success'> = { open: 'inprogress', answered: 'success', closed: 'default' };

export function Rfis({ data, tools }: { data: ProjectDetail; tools: Tools }) {
  const { can } = useSession();
  const [editing, setEditing] = useState<Rfi | 'new' | null>(null);
  return (
    <Panel title={t.tabs.rfis} actions={can('projects.edit') && <Button iconBefore={AddIcon} onClick={() => setEditing('new')}>{t.newRfi}</Button>}>
      {tools.rfis.length === 0 ? (
        <p className="muted">{t.emptyRfis}</p>
      ) : (
        <ul className="tool-list">
          {tools.rfis.map((x) => (
            <li key={x.id} className="tool-row">
              <span className="tool-key">{`RFI-${x.number}`}</span>
              <span className="tool-main">
                <span className="title-with-tag">
                  <button type="button" className="link-button strong" onClick={() => setEditing(x)}>
                    {x.subject}
                  </button>
                  <Lozenge appearance={rfiAppearance[x.status] ?? 'default'}>{t.rfiStatus[x.status]}</Lozenge>
                </span>
                <span className="muted">{[x.askedTo ?? x.assigneeName, x.dueDate ? `${t.dueDate} ${formatDate(x.dueDate)}` : null, x.answeredBy && x.answeredAt ? t.answeredBy(x.answeredBy, formatDateTime(x.answeredAt)) : null].filter(Boolean).join(' · ')}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {editing && <RfiModal data={data} item={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </Panel>
  );
}

interface RfiReply {
  id: string;
  body: string;
  authorName: string;
  external: boolean;
  official: boolean;
  createdAt: string;
}

/** The replies on an RFI, a reply box, and sending it to a consultant on a link (Procore's RFI responses). */
function RfiThread({ projectId, item, askedTo }: { projectId: string; item: Rfi; askedTo: string }) {
  const { can } = useSession();
  const queryClient = useQueryClient();
  const refresh = useRefresh(projectId);
  const key = ['rfi-replies', item.id];
  const q = useQuery({ queryKey: key, queryFn: () => api<{ responses: RfiReply[]; link: string | null; askedToEmail: string | null; sentAt: string | null }>(`/api/projects/${projectId}/rfis/${item.id}/responses`) });
  const [reply, setReply] = useState({ body: '', official: false });
  const [send, setSend] = useState({ name: askedTo, email: '' });
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState<'reply' | 'send' | null>(null);
  const edit = can('projects.edit');
  const reload = () => Promise.all([queryClient.invalidateQueries({ queryKey: key }), refresh()]);
  const run = async (kind: 'reply' | 'send', fn: () => Promise<unknown>) => {
    setBusy(kind);
    setError(null);
    try {
      await fn();
      await reload();
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(null);
    }
  };
  const replies = q.data?.responses ?? [];
  const link = q.data?.link ? `${window.location.origin}${q.data.link}` : null;
  return (
    <div className="stack">
      <ErrorNotice error={error} />
      <section className="stack-sm" aria-label={t.rfiReplies}>
        <h3 className="panel-subtitle">{t.rfiReplies}</h3>
        {replies.length === 0 ? (
          <p className="muted">{t.rfiNoReplies}</p>
        ) : (
          <ul className="tool-list">
            {replies.map((r) => (
              <li key={r.id} className="tool-row">
                <span className="tool-main">
                  <span className="strong">{[r.authorName, r.external ? t.rfiFromOutside : null, formatDateTime(r.createdAt)].filter(Boolean).join(' · ')}</span>
                  <span className="pre-wrap">{r.body}</span>
                </span>
                {r.official ? (
                  <Lozenge appearance="success">{t.rfiOfficial}</Lozenge>
                ) : (
                  edit && (
                    <Button spacing="compact" onClick={() => void run('reply', () => api(`/api/projects/${projectId}/rfis/${item.id}/responses/${r.id}/official`, { method: 'POST' }))}>
                      {t.rfiMakeOfficial}
                    </Button>
                  )
                )}
              </li>
            ))}
          </ul>
        )}
        {edit && (
          <div className="stack-sm">
            <TextAreaField id="rfi-reply" label={t.rfiReply} value={reply.body} onChange={(body) => setReply({ ...reply, body })} rows={2} />
            <Checkbox label={t.rfiReplyOfficial} isChecked={reply.official} onChange={(e) => setReply({ ...reply, official: e.currentTarget.checked })} />
            <span>
              <Button
                isLoading={busy === 'reply'}
                isDisabled={!reply.body.trim()}
                onClick={() =>
                  void run('reply', async () => {
                    await api(`/api/projects/${projectId}/rfis/${item.id}/responses`, { method: 'POST', json: reply });
                    setReply({ body: '', official: false });
                  })
                }
              >
                {t.rfiSendReply}
              </Button>
            </span>
          </div>
        )}
      </section>
      {edit && (
        <section className="stack-sm" aria-label={t.rfiSendTitle}>
          <h3 className="panel-subtitle">{t.rfiSendTitle}</h3>
          <p className="muted">{t.rfiSendHint}</p>
          {q.data?.sentAt && q.data.askedToEmail && <p className="muted">{t.rfiSent(q.data.askedToEmail, formatDateTime(q.data.sentAt))}</p>}
          <div className="form-grid form-grid-pair">
            <TextField id="rfi-send-name" label={t.rfiSendName} value={send.name} onChange={(name) => setSend({ ...send, name })} />
            <TextField id="rfi-send-email" label={t.rfiSendEmail} type="email" value={send.email} onChange={(email) => setSend({ ...send, email })} />
          </div>
          <span className="quick-actions">
            <Button isLoading={busy === 'send'} isDisabled={!send.email.trim()} onClick={() => void run('send', () => api(`/api/projects/${projectId}/rfis/${item.id}/send`, { method: 'POST', json: { email: send.email.trim(), name: send.name.trim() || null } }))}>
              {t.rfiSend}
            </Button>
            {link && (
              <Button
                onClick={() => {
                  void navigator.clipboard?.writeText(link).catch(() => undefined);
                  toast(t.rfiLinkCopied);
                }}
              >
                {t.rfiCopyLink}
              </Button>
            )}
          </span>
        </section>
      )}
    </div>
  );
}

function RfiModal({ data, item, onClose }: { data: ProjectDetail; item: Rfi | null; onClose: () => void }) {
  const refresh = useRefresh(data.project.id);
  const { can } = useSession();
  const [v, setV] = useState({ subject: item?.subject ?? '', question: item?.question ?? '', assigneeId: item?.assigneeId ?? '', askedTo: item?.askedTo ?? '', dueDate: item?.dueDate ?? '', costImpact: item?.costImpact ?? 'unknown', scheduleImpact: item?.scheduleImpact ?? 'unknown', answer: item?.answer ?? '', status: item?.status ?? 'open', drawingRef: item?.drawingRef ?? '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const impacts = Object.entries(t.impacts).map(([key, label]) => ({ key, label }));
  const editable = can('projects.edit');
  return (
    <ModalDialog onClose={onClose} width="large">
      <ModalHeader>
        <ModalTitle>{item ? `RFI-${item.number}` : t.newRfi}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <fieldset className="fieldset form" disabled={!editable}>
          <ErrorNotice error={error} />
          <TextField id="rfi-subj" label={t.subject} required value={v.subject} onChange={(subject) => setV({ ...v, subject })} error={errors.subject} />
          <TextAreaField id="rfi-q" label={t.question} required value={v.question} onChange={(question) => setV({ ...v, question })} error={errors.question} />
          <div className="form-grid">
            <TextField id="rfi-to" label={t.askedTo} value={v.askedTo} onChange={(askedTo) => setV({ ...v, askedTo })} />
            <TextField id="rfi-dwg" label={t.drawingRef} hint={t.drawingRefHint} value={v.drawingRef} onChange={(drawingRef) => setV({ ...v, drawingRef })} />
            <PersonField id="rfi-who" label={t.rfiAssignee} value={v.assigneeId || null} onChange={(assigneeId) => setV({ ...v, assigneeId: assigneeId ?? '' })} />
            <SelectField id="rfi-cost" label={t.costImpact} options={impacts} value={v.costImpact} onChange={(costImpact) => setV({ ...v, costImpact: (costImpact as Rfi['costImpact']) ?? 'unknown' })} />
            <SelectField id="rfi-sched" label={t.scheduleImpactField} options={impacts} value={v.scheduleImpact} onChange={(scheduleImpact) => setV({ ...v, scheduleImpact: (scheduleImpact as Rfi['scheduleImpact']) ?? 'unknown' })} />
            {item && <SelectField id="rfi-status" label={labels.leads.status} options={Object.entries(t.rfiStatus).map(([key, label]) => ({ key, label }))} value={v.status} onChange={(status) => setV({ ...v, status: (status as Rfi['status']) ?? 'open' })} />}
          </div>
          <WhenField id="rfi-due" label={t.dueDate} timeOptional value={v.dueDate} onChange={(dueDate) => setV({ ...v, dueDate })} />
          {item && <TextAreaField id="rfi-ans" label={t.answer} value={v.answer} onChange={(answer) => setV({ ...v, answer })} />}
          {item && <RfiThread projectId={data.project.id} item={item} askedTo={v.askedTo} />}
        </fieldset>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        {editable && (
          <Button
            appearance="primary"
            isLoading={busy}
            onClick={async () => {
              setBusy(true);
              setErrors({});
              try {
                const base = { subject: v.subject, question: v.question, assigneeId: v.assigneeId || null, askedTo: v.askedTo || null, dueDate: v.dueDate || null, costImpact: v.costImpact, scheduleImpact: v.scheduleImpact, drawingRef: v.drawingRef || null };
                if (item) await api(`/api/projects/${data.project.id}/rfis/${item.id}`, { method: 'PATCH', json: { ...base, status: v.status, answer: v.answer || null } });
                else await api(`/api/projects/${data.project.id}/rfis`, { method: 'POST', json: base });
                await refresh();
                onClose();
              } catch (e) {
                setErrors(fieldErrors(e));
                setError(e as Error);
              } finally {
                setBusy(false);
              }
            }}
          >
            {labels.common.save}
          </Button>
        )}
      </ModalFooter>
    </ModalDialog>
  );
}

// ================= Budget =================

export function Budget({ data, tools }: { data: ProjectDetail; tools: Tools }) {
  const { can } = useSession();
  const refresh = useRefresh(data.project.id);
  const [edit, setEdit] = useState<Array<{ key: string; costCode: string; budget: string }> | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const rows = tools.budget;
  const sum = (k: 'budget' | 'committed' | 'spent' | 'remaining') => rows.reduce((s, r) => s + r[k], 0);
  const quoted = rows.some((r) => r.quoted);
  const planned = rows.some((r) => r.budget);
  const start = () => setEdit((rows.length ? rows.filter((r) => r.id || r.budget) : tools.costCodes.slice(0, 8).map((c) => ({ costCode: c, budget: 0 }))).map((r) => ({ key: r.costCode, costCode: r.costCode, budget: r.budget ? String(r.budget) : '' })));
  return (
    <Panel
      title={t.budget}
      actions={
        can('projects.edit') &&
        !edit && (
          <span className="quick-actions">
            <Button
              onClick={async () => {
                try {
                  await api(`/api/projects/${data.project.id}/budget/from-quote`, { method: 'POST' });
                  await refresh();
                } catch (e) {
                  setError(e as Error);
                }
              }}
            >
              {t.fromQuote}
            </Button>
            <Button onClick={start}>{t.editBudget}</Button>
          </span>
        )
      }
    >
      <ErrorNotice error={error} />
      {edit ? (
        <div className="stack">
          <ul className="option-edit-list">
            {edit.map((r, i) => (
              <li key={r.key} className="option-edit budget-edit">
                <SelectField id={`bh-${r.key}`} label={t.costCode} options={[...new Set([...tools.costCodes, r.costCode])].map((c) => ({ key: c, label: c }))} value={r.costCode} onChange={(costCode) => setEdit(edit.map((x, j) => (j === i ? { ...x, costCode: costCode ?? x.costCode } : x)))} />
                <TextField id={`bb-${r.key}`} label={t.budgetCol} inputMode="decimal" value={r.budget} onChange={(budget) => setEdit(edit.map((x, j) => (j === i ? { ...x, budget } : x)))} onBlur={() => setEdit((e) => e?.map((x, j) => (j === i ? { ...x, budget: settleAmount(x.budget) } : x)) ?? null)} />
                <Button appearance="subtle" spacing="compact" onClick={() => setEdit(edit.filter((_, j) => j !== i))}>{labels.quotes.removeItem}</Button>
              </li>
            ))}
          </ul>
          <div className="quick-actions">
            <Button iconBefore={AddIcon} onClick={() => setEdit([...edit, { key: `n${edit.length}${Date.now()}`, costCode: tools.costCodes.find((c) => !edit.some((x) => x.costCode === c)) ?? 'Other', budget: '' }])}>{t.addHead}</Button>
            <Button appearance="subtle" onClick={() => setEdit(null)}>{labels.common.cancel}</Button>
            <Button
              appearance="primary"
              isLoading={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await api(`/api/projects/${data.project.id}/budget`, { method: 'PUT', json: { lines: edit.map((r) => ({ costCode: r.costCode, budget: num(r.budget) })) } });
                  await refresh();
                  setEdit(null);
                } catch (e) {
                  setError(e as Error);
                } finally {
                  setBusy(false);
                }
              }}
            >
              {t.saveBudget}
            </Button>
          </div>
        </div>
      ) : rows.length === 0 ? (
        <p className="muted">{t.emptyBudget}</p>
      ) : (
        <div className="rate-matrix-wrap">
          <table className="budget-table is-narrow">
            <thead>
              <tr>
                <th scope="col">{t.costCode}</th>
                {quoted && <th scope="col" className="num wide-only">{t.quotedCol}</th>}
                {planned && <th scope="col" className="num">{t.budgetCol}</th>}
                {quoted && planned && <th scope="col" className="num wide-only">{t.marginCol}</th>}
                <th scope="col" className="num">{t.committed}</th>
                <th scope="col" className="num wide-only">{t.spent}</th>
                {planned && <th scope="col" className="num">{t.remaining}</th>}
                {planned && <th scope="col" className="budget-bar-col" aria-label={t.committed} />}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                // A budget nobody set is not a budget passed: it reads "Not set", never "Over budget".
                const unset = !r.budget;
                const pct = r.budget ? Math.min(100, Math.round((r.committed / r.budget) * 100)) : 0;
                const over = !unset && r.committed > r.budget;
                return (
                  <tr key={r.costCode} className={over ? 'is-over' : undefined}>
                    <th scope="row">
                      {r.costCode}
                      {r.description && <span className="cell-sub">{r.description}</span>}
                    </th>
                    {quoted && <td className="num wide-only">{r.quoted ? inr0(r.quoted) : ''}</td>}
                    {planned && <td className="num">{unset ? <span className="muted">{t.notSet}</span> : r.estimated ? <span className="text-warning">{`${inr0(r.budget)} · ${t.estimateTag}`}</span> : inr0(r.budget)}</td>}
                    {quoted && planned && <td className="num wide-only">{r.margin === null ? '' : `${inr0(r.margin)} (${r.quoted ? Math.round((r.margin / r.quoted) * 100) : 0}%)`}</td>}
                    <td className="num">{inr0(r.committed)}</td>
                    <td className="num wide-only">{inr0(r.spent)}</td>
                    {planned && <td className="num strong">{unset ? <span className="muted">{t.notSet}</span> : over ? <span className="budget-over">{`${t.overBudget} ${inr0(-r.remaining)}`}</span> : inr0(r.remaining)}</td>}
                    {planned && <td className="budget-bar-col">
                      <svg className="budget-bar" viewBox="0 0 100 8" preserveAspectRatio="none" role="img" aria-label={`${pct}%`}>
                        <rect className="budget-bar-bg" x={0} y={0} width={100} height={8} rx={2} />
                        <rect className={over ? 'budget-bar-fill is-over' : 'budget-bar-fill'} x={0} y={0} width={pct} height={8} rx={2} />
                      </svg>
                    </td>}
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">{t.budgetTotal}</th>
                {quoted && <td className="num strong wide-only">{inr0(rows.reduce((x, r) => x + r.quoted, 0))}</td>}
                {planned && <td className="num strong">{inr0(sum('budget'))}</td>}
                {quoted && planned && <td className="num strong wide-only">{rows.some((r) => r.margin !== null) ? inr0(rows.reduce((x, r) => x + (r.margin ?? 0), 0)) : ''}</td>}
                <td className="num strong">{inr0(sum('committed'))}</td>
                <td className="num strong wide-only">{inr0(sum('spent'))}</td>
                {planned && <td className="num strong">{inr0(sum('remaining'))}</td>}
                {planned && <td />}
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </Panel>
  );
}

// ================= Client page link =================

export function useClientLink(projectId: string) {
  return async () => {
    const res = await api<{ token: string; phone: string | null }>(`/api/projects/${projectId}/client-link`, { method: 'POST' });
    return { url: `${window.location.origin}/p/${res.token}`, phone: res.phone };
  };
}

export function ToolsLoader({ projectId, children }: { projectId: string; children: (tools: Tools) => React.ReactNode }) {
  const q = useProjectTools(projectId);
  if (q.isPending) return <Loading />;
  if (!q.data) return <ErrorNotice error={q.error} />;
  return <>{children(q.data)}</>;
}
