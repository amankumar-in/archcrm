import { DndContext, DragOverlay, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent, type DragStartEvent } from '@dnd-kit/core';
import { seriesClass } from '../../components/Charts';
import { DataTable } from '../../components/DataTable';
import { Initials } from '../../components/Initials';
import Button, { IconButton } from '@atlaskit/button/new';
import { DropdownItem, DropdownItemGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import EmptyState from '@atlaskit/empty-state';
import ArrowDownIcon from '@atlaskit/icon/core/arrow-down';
import ArrowUpIcon from '@atlaskit/icon/core/arrow-up';
import ChevronDownIcon from '@atlaskit/icon/core/chevron-down';
import CrossIcon from '@atlaskit/icon/core/cross';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import Select from '@atlaskit/select';
import Textfield from '@atlaskit/textfield';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader } from '../../components/common';
import { TextField } from '../../components/fields';
import { api } from '../../lib/api';
import { daysInStage, dealNumber, inrShort, type DealCard, type Pipeline, type Stage } from '../../lib/deals';
import { labelOf, useLeadOptions, useMembers } from '../../lib/leads';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { useIsMobile } from '../../shell/use-is-mobile';

const d = labels.deals;
const t = labels.pipelineView;
const sel = { menuPosition: 'fixed' as const, menuPortalTarget: document.body, classNamePrefix: 'modal-select', spacing: 'compact' as const };
const FILTERS = ['q', 'owner', 'source', 'close'] as const;
/** Stage colours in board order, like HubSpot's coloured lanes. */
const STAGE_TONES = ['blue', 'teal', 'yellow', 'orange', 'lime', 'green', 'red'];
type View = 'board' | 'list' | 'forecast';

const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });

/** What the card shows as the next step: the earliest visit or task, else the expected booking date. */
function nextStep(x: DealCard) {
  const visit = x.nextVisitAt ? new Date(x.nextVisitAt).getTime() : Infinity;
  const task = x.nextTaskAt ? new Date(x.nextTaskAt).getTime() : Infinity;
  if (visit !== Infinity && visit <= task) return { text: t.visit(shortDate(x.nextVisitAt!)), late: false };
  if (task !== Infinity) return { text: t.task(shortDate(x.nextTaskAt!)), late: task < Date.now() };
  if (x.expectedCloseDate) return { text: t.closeBy(shortDate(x.expectedCloseDate)), late: new Date(`${x.expectedCloseDate}T23:59:59+05:30`).getTime() < Date.now() };
  return null;
}

type BoardData = { pipeline: Pipeline | null; pipelines: Array<{ id: string; name: string }>; deals: DealCard[] };

export function PipelineBoard() {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { can } = useSession();
  const [params, setParams] = useSearchParams();
  const leadOptions = useLeadOptions().data;
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active');
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [editing, setEditing] = useState(false);
  const [creating, setCreating] = useState(false);
  const view = (params.get('view') as View) || 'board';

  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (!v) next.delete(k);
      else next.set(k, v);
    }
    setParams(next, { replace: true });
  };
  useEffect(() => {
    const id = setTimeout(() => {
      if (search.trim() !== (params.get('q') ?? '')) set({ q: search.trim() });
    }, 300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const query = new URLSearchParams();
  if (params.get('pipeline')) query.set('pipelineId', params.get('pipeline')!);
  for (const k of FILTERS) if (params.get(k)) query.set(k, params.get(k)!);
  const board = useQuery({
    queryKey: ['deals', query.toString()],
    queryFn: () => api<BoardData>(`/api/deals?${query}`),
    placeholderData: keepPreviousData,
  });

  if (board.isPending) return <Loading />;
  const pipeline = board.data?.pipeline;
  if (!pipeline) return <ErrorNotice error={board.error} />;
  const deals = board.data?.deals ?? [];
  const stageOf = (x: DealCard) => pipeline.stages.find((s) => s.id === x.stageId);
  const open = deals.filter((x) => stageOf(x)?.kind === 'open');
  const openSum = open.reduce((s, x) => s + (x.value ?? 0), 0);
  const weighted = open.reduce((s, x) => s + Math.round(((x.value ?? 0) * (stageOf(x)?.probability ?? 0)) / 100), 0);

  const opt = (list: Array<{ key: string; label: string }> | undefined, what: string) => [{ value: '', label: t.any(what) }, ...(list ?? []).map((o) => ({ value: o.key, label: o.label }))];
  const chips: Array<[string, Array<{ value: string; label: string }>, string]> = [
    ['owner', [{ value: '', label: t.any(t.owner) }, { value: 'me', label: labels.leads.me }, { value: 'unassigned', label: labels.leads.unassigned }, ...members.map((m) => ({ value: m.userId, label: m.name }))], t.owner],
    ['source', opt(leadOptions?.sources, t.source), t.source],
    ['close', [{ value: '', label: t.any(t.close) }, ...Object.entries(t.closeOptions).map(([value, label]) => ({ value, label }))], t.close],
  ];

  return (
    <>
      <PageHeader
        crumbs={[{ label: t.crumbs }, { label: t.crumbPipelines }]}
        title={
          <DropdownMenu<HTMLButtonElement>
            shouldRenderToParent
            trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
              <button type="button" {...props} ref={triggerRef} className="title-switch" aria-label={t.switchPipeline}>
                {pipeline.name}
                <ChevronDownIcon label="" color="currentColor" />
              </button>
            )}
          >
            <DropdownItemGroup>
              {(board.data?.pipelines ?? []).map((p) => (
                <DropdownItem key={p.id} isSelected={p.id === pipeline.id} onClick={() => set({ pipeline: p.id })}>
                  {p.name}
                </DropdownItem>
              ))}
            </DropdownItemGroup>
            {can('settings.workspace') && (
              <DropdownItemGroup hasSeparator>
                <DropdownItem onClick={() => setCreating(true)}>{t.newPipeline}</DropdownItem>
              </DropdownItemGroup>
            )}
          </DropdownMenu>
        }
        actions={
          <span className="quick-actions">
            {!isMobile && (
              <span className="seg" role="group" aria-label={t.views}>
                {(['board', 'list', 'forecast'] as const).map((v) => (
                  <button key={v} type="button" className={view === v ? 'is-on' : undefined} aria-pressed={view === v} onClick={() => set({ view: v === 'board' ? null : v })}>
                    {t[v]}
                  </button>
                ))}
              </span>
            )}
            {can('deals.create') && (
              <Button appearance="primary" onClick={() => navigate(`/app/pipeline/new?pipeline=${pipeline.id}`)}>
                {t.addDeal}
              </Button>
            )}
          </span>
        }
      />
      <div className="toolbar">
        {isMobile && (
          <span className="seg" role="group" aria-label={t.views}>
            {(['board', 'list', 'forecast'] as const).map((v) => (
              <button key={v} type="button" className={view === v ? 'is-on' : undefined} aria-pressed={view === v} onClick={() => set({ view: v === 'board' ? null : v })}>
                {t[v]}
              </button>
            ))}
          </span>
        )}
        <div className="toolbar-search">
          <Textfield isCompact aria-label={t.search} placeholder={t.search} value={search} onChange={(e) => setSearch(e.currentTarget.value)} />
        </div>
        {!isMobile &&
          chips.map(([key, opts, label]) => (
            <div key={key} className={`toolbar-select${params.get(key) ? ' is-on' : ''}`}>
              <Select aria-label={label} options={opts} value={opts.find((o) => o.value === (params.get(key) ?? '')) ?? opts[0]} onChange={(o) => set({ [key]: o?.value ?? null })} isSearchable={opts.length > 8} {...sel} />
            </div>
          ))}
        <span className="spacer" />
        <span className="toolbar-note">
          {t.summary(open.length, inrShort(openSum))} · {t.weightedSummary(inrShort(weighted))}
        </span>
        {can('settings.workspace') && (
          <Button appearance="subtle" onClick={() => setEditing(true)}>
            {t.editStages}
          </Button>
        )}
      </div>
      <ErrorNotice error={board.error} />
      {view === 'forecast' ? (
        <Forecast pipelineId={pipeline.id} query={query} />
      ) : deals.length === 0 && !FILTERS.some((k) => params.get(k)) ? (
        <EmptyState
          header={d.emptyBoard}
          description={d.emptyBoardBody}
          primaryAction={
            can('deals.create') && (
              <Button appearance="primary" onClick={() => navigate(`/app/pipeline/new?pipeline=${pipeline.id}`)}>
                {t.addDeal}
              </Button>
            )
          }
        />
      ) : view === 'list' ? (
        <DealList deals={deals} pipeline={pipeline} />
      ) : (
        <Board deals={deals} pipeline={pipeline} queryKey={['deals', query.toString()]} />
      )}
      {editing && <EditStages pipeline={pipeline} onClose={() => setEditing(false)} />}
      {creating && <NewPipeline onClose={() => setCreating(false)} onCreated={(id) => set({ pipeline: id })} />}
    </>
  );
}

function Board({ deals, pipeline, queryKey }: { deals: DealCard[]; pipeline: Pipeline; queryKey: string[] }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isMobile = useIsMobile();
  const { can } = useSession();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [phoneStage, setPhoneStage] = useState<string | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const openStages = pipeline.stages.filter((s) => s.kind === 'open');
  const won = pipeline.stages.find((s) => s.kind === 'won');
  const lost = pipeline.stages.find((s) => s.kind === 'lost');
  const byStage = (id: string) => deals.filter((x) => x.stageId === id);
  const maxSum = Math.max(1, ...openStages.map((s) => byStage(s.id).reduce((a, x) => a + (x.value ?? 0), 0)));
  const active = deals.find((x) => x.id === activeId);
  const canDrag = can('deals.edit') && !isMobile;

  const onDragEnd = async (e: DragEndEvent) => {
    setActiveId(null);
    const id = String(e.active.id);
    const target = e.over ? String(e.over.id) : null;
    const stage = pipeline.stages.find((s) => s.id === target);
    const current = deals.find((x) => x.id === id);
    if (!stage || !current || current.stageId === stage.id) return;
    // Booking and losing ask for details (advance, reason) on the deal page.
    if (stage.kind === 'won') return navigate(`/app/pipeline/${id}?book=1`);
    if (stage.kind === 'lost') return navigate(`/app/pipeline/${id}?lose=1`);
    setError(null);
    const previous = queryClient.getQueryData<BoardData>(queryKey);
    queryClient.setQueryData<BoardData>(queryKey, (old) => old && { ...old, deals: old.deals.map((x) => (x.id === id ? { ...x, stageId: stage.id, stageChangedAt: new Date().toISOString() } : x)) });
    try {
      await api(`/api/deals/${id}`, { method: 'PATCH', json: { stageId: stage.id } });
    } catch (err) {
      queryClient.setQueryData(queryKey, previous);
      setError(err as Error);
    }
    await queryClient.invalidateQueries({ queryKey: ['deals'] });
  };

  if (isMobile) {
    const current = openStages.find((s) => s.id === phoneStage) ?? openStages.find((s) => byStage(s.id).length > 0) ?? openStages[0]!;
    const list = byStage(current.id);
    return (
      <>
        <div className="stage-tabs" role="tablist" aria-label={d.stage}>
          {openStages.map((s, i) => (
            <button
              key={s.id}
              ref={(el) => {
                // Keep the open stage in view in the sideways-scrolling tab row.
                const row = el?.parentElement;
                if (el && row && s.id === current.id) row.scrollLeft += el.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - el.clientWidth) / 2;
              }}
              type="button"
              role="tab"
              aria-selected={s.id === current.id} className={s.id === current.id ? 'stage-tab is-active' : 'stage-tab'} onClick={() => setPhoneStage(s.id)}>
              <span className={`series-dot ${seriesClass(i)}`} aria-hidden="true" />
              <span>{s.name}</span>
              <span className="stage-tab-count">{byStage(s.id).length}</span>
            </button>
          ))}
        </div>
        <div className="dcol-cards">{list.length ? list.map((x) => <DealCardView key={x.id} deal={x} />) : <p className="muted">{d.empty}</p>}</div>
      </>
    );
  }

  return (
    <DndContext sensors={sensors} onDragStart={(e: DragStartEvent) => setActiveId(String(e.active.id))} onDragEnd={(e) => void onDragEnd(e)} onDragCancel={() => setActiveId(null)}>
      <ErrorNotice error={error} />
      <div className="dboard">
        {openStages.map((stage, index) => {
          const list = byStage(stage.id);
          const sum = list.reduce((a, x) => a + (x.value ?? 0), 0);
          return (
            <StageColumn key={stage.id} stage={stage} tone={STAGE_TONES[index % STAGE_TONES.length]!}>
              <header className="dcol-head">
                <span className={`series-dot ${seriesClass(index)}`} aria-hidden="true" />
                <span className="dcol-name">{stage.name}</span>
                <span className="dcol-count">{list.length}</span>
                <span className="spacer" />
                <span className="dcol-sum">{inrShort(sum)}</span>
              </header>
              <meter className={`dcol-bar ${seriesClass(index)}`} min={0} max={maxSum} value={sum} aria-label={`${stage.name} ${inrShort(sum)}`} />
              <div className="dcol-cards">
                {list.length === 0 && <p className="dcol-empty">{t.noDeals}</p>}
                {list.map((x) => (
                  <DraggableDeal key={x.id} deal={x} disabled={!canDrag} hidden={x.id === activeId} />
                ))}
              </div>
              {can('deals.create') && (
                <button type="button" className="dcol-add" onClick={() => navigate(`/app/pipeline/new?pipeline=${pipeline.id}&stage=${stage.id}`)}>
                  + {t.addDeal}
                </button>
              )}
            </StageColumn>
          );
        })}
      </div>
      {activeId && (
        <div className="dclose-zones">
          {won && <CloseZone stage={won} text={t.dropBooked} />}
          {lost && <CloseZone stage={lost} text={t.dropLost} />}
        </div>
      )}
      <DragOverlay dropAnimation={null}>{active ? <DealCardView deal={active} overlay /> : null}</DragOverlay>
    </DndContext>
  );
}

function StageColumn({ stage, tone, children }: { stage: Stage; tone: string; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage.id });
  return (
    <section ref={setNodeRef} className={`dcol tone-${tone}${isOver ? ' is-over' : ''}`} aria-label={stage.name}>
      {children}
    </section>
  );
}

function CloseZone({ stage, text }: { stage: Stage; text: string }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage.id });
  return (
    <div ref={setNodeRef} className={`dclose dclose-${stage.kind}${isOver ? ' is-over' : ''}`}>
      {text}
    </div>
  );
}

function DraggableDeal({ deal, disabled, hidden }: { deal: DealCard; disabled: boolean; hidden: boolean }) {
  const { setNodeRef, listeners, attributes } = useDraggable({ id: deal.id, disabled });
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} className={hidden ? 'dcard-slot is-dragging' : 'dcard-slot'}>
      <DealCardView deal={deal} />
    </div>
  );
}

/** Deals untouched in one stage for two weeks are flagged, like Pipedrive's rotting deals. */
const STALE_DAYS = 14;

function DealCardView({ deal, overlay }: { deal: DealCard; overlay?: boolean }) {
  const options = useLeadOptions().data;
  const requirement = [labelOf(options?.configurations, deal.configuration ?? null), labelOf(options?.services, deal.service ?? null)].filter(Boolean).join(' ');
  const place = deal.locality || deal.city;
  const step = nextStep(deal);
  const age = daysInStage(deal.stageChangedAt);
  const body = (
    <>
      <span className="dcard-name">{deal.name}</span>
      <span className="dcard-sub">{[requirement || (deal.clientName !== deal.name ? deal.clientName : null), place].filter(Boolean).join(' · ') || dealNumber(deal.number)}</span>
      <span className="dcard-row">
        <span className={deal.value != null ? 'dcard-value' : 'dcard-value is-empty'}>{deal.value != null ? inrShort(deal.value) : d.noValue}</span>
        <span className="spacer" />
        {deal.ownerName && (
          <Initials name={deal.ownerName} small />
        )}
      </span>
      <span className="dcard-meta">
        {step && <span className={step.late ? 'text-danger' : undefined}>{step.text}</span>}
        <span className={age >= STALE_DAYS ? 'dcard-age is-stale' : 'dcard-age'}>{d.daysInStage(age)}</span>
      </span>
    </>
  );
  if (overlay) return <div className="dcard is-overlay">{body}</div>;
  return (
    <Link to={`/app/pipeline/${deal.id}`} className="dcard" draggable={false}>
      {body}
    </Link>
  );
}

function DealList({ deals, pipeline }: { deals: DealCard[]; pipeline: Pipeline }) {
  const options = useLeadOptions().data;
  const queryClient = useQueryClient();
  const { can } = useSession();
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active');
  const stageOf = (x: DealCard) => pipeline.stages.find((s) => s.id === x.stageId);
  const w = (x: DealCard) => Math.round(((x.value ?? 0) * (stageOf(x)?.probability ?? 0)) / 100);
  const openStages = pipeline.stages.filter((s) => s.kind === 'open');
  const patchAll = async (list: DealCard[], json: Record<string, unknown>) => {
    for (const x of list) await api(`/api/deals/${x.id}`, { method: 'PATCH', json });
    await queryClient.invalidateQueries({ queryKey: ['deals'] });
  };
  return (
    <div className="list-panel">
      <DataTable
        id="deals"
        noun={d.count}
        rows={deals}
        rowKey={(x) => x.id}
        rowHref={(x) => `/app/pipeline/${x.id}`}
        exportName="deals"
        columns={[
          {
            key: 'deal',
            label: t.col.deal!,
            fixed: true,
            value: (x) => x.name,
            render: (x) => (
              <>
                <Link to={`/app/pipeline/${x.id}`} className="cell-main" onClick={(e) => e.stopPropagation()}>{x.name}</Link>
                <span className="cell-sub">{dealNumber(x.number)}</span>
              </>
            ),
          },
          { key: 'client', label: t.col.client!, value: (x) => x.clientName, render: (x) => x.clientName ?? '—' },
          {
            key: 'stage',
            label: t.col.stage!,
            value: (x) => stageOf(x)?.name,
            filter: pipeline.stages.map((st) => ({ value: st.name, label: st.name })),
            render: (x) => {
              const st = stageOf(x);
              const i = openStages.findIndex((o) => o.id === st?.id);
              return (
                <span className="cell-person">
                  <span className={`series-dot ${st?.kind === 'won' ? 's-won' : i >= 0 ? seriesClass(i) : ''}`} aria-hidden="true" />
                  {st?.name}
                </span>
              );
            },
          },
          { key: 'value', label: t.col.value!, align: 'end', value: (x) => x.value, filter: 'number', render: (x) => inrShort(x.value) },
          { key: 'weighted', label: t.col.weighted!, align: 'end', value: (x) => (stageOf(x)?.kind === 'open' ? w(x) : null), filter: 'number', render: (x) => (stageOf(x)?.kind === 'open' ? inrShort(w(x)) : '—') },
          { key: 'close', label: t.col.close!, value: (x) => x.expectedCloseDate, filter: 'date', render: (x) => (x.expectedCloseDate ? shortDate(x.expectedCloseDate) : '—') },
          { key: 'next', label: t.col.next!, value: (x) => nextStep(x)?.text, render: (x) => { const step = nextStep(x); return <span className={step?.late ? 'text-danger' : undefined}>{step?.text ?? '—'}</span>; } },
          { key: 'age', label: t.col.age!, value: (x) => daysInStage(x.stageChangedAt), filter: 'number', render: (x) => d.daysInStage(daysInStage(x.stageChangedAt)) },
          { key: 'source', label: t.col.source!, value: (x) => labelOf(options?.sources, x.source ?? null), render: (x) => labelOf(options?.sources, x.source ?? null) || '—' },
          { key: 'owner', label: t.col.owner!, value: (x) => x.ownerName, filter: members.map((m) => ({ value: m.name, label: m.name })), render: (x) => (x.ownerName ? <span className="cell-person"><Initials name={x.ownerName} small title={false} />{x.ownerName}</span> : '—') },
        ]}
        bulk={
          can('deals.edit')
            ? [
                { label: d.bulkOwner, choices: members.map((m) => ({ value: m.userId, label: m.name })), run: (list: DealCard[], v?: string) => patchAll(list, { ownerId: v }) },
                { label: d.bulkStage, choices: openStages.map((st) => ({ value: st.id, label: st.name })), run: (list: DealCard[], v?: string) => patchAll(list.filter((x) => stageOf(x)?.kind === 'open'), { stageId: v }) },
              ]
            : []
        }
      />
    </div>
  );
}

interface ForecastData {
  open: Array<{ id: string; name: string; value: number | null; expectedCloseDate: string | null; probability: number; ownerId: string | null; ownerName: string | null }>;
  booked: Array<{ month: string; count: number; value: number }>;
}

function Forecast({ pipelineId, query }: { pipelineId: string; query: URLSearchParams }) {
  const q = new URLSearchParams(query);
  q.set('pipelineId', pipelineId);
  const data = useQuery({ queryKey: ['deals', 'forecast', q.toString()], queryFn: () => api<ForecastData>(`/api/deals/forecast?${q}`) });
  const [nowMs] = useState(() => Date.now());
  if (data.isPending) return <Loading />;
  if (!data.data) return <ErrorNotice error={data.error} />;
  const { open, booked } = data.data;
  const nowIst = new Date(nowMs + 330 * 60_000);
  const monthAt = (offset: number) => new Date(Date.UTC(nowIst.getUTCFullYear(), nowIst.getUTCMonth() + offset, 1)).toISOString().slice(0, 7);
  const thisMonth = monthAt(0);
  const months = [0, 1, 2, 3, 4, 5].map(monthAt);
  const pastMonths = [-5, -4, -3, -2, -1, 0].map(monthAt);
  const monthLabel = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' });
  const bucketOf = (date: string | null) => (!date ? 'none' : date.slice(0, 7) < thisMonth ? 'overdue' : months.includes(date.slice(0, 7)) ? date.slice(0, 7) : 'later');
  const buckets = ['overdue', ...months, 'none'];
  const bucketName = (b: string) => (b === 'overdue' ? t.fOverdue : b === 'none' ? t.fNoDate : monthLabel(b));
  const wOf = (x: ForecastData['open'][number]) => Math.round(((x.value ?? 0) * x.probability) / 100);
  const sums = buckets.map((b) => {
    const list = open.filter((x) => bucketOf(x.expectedCloseDate) === b);
    return { b, count: list.length, value: list.reduce((s, x) => s + (x.value ?? 0), 0), weighted: list.reduce((s, x) => s + wOf(x), 0) };
  });
  const max = Math.max(1, ...sums.map((s) => s.value));
  const owners = [...new Map(open.map((x) => [x.ownerId ?? '', x.ownerName ?? t.fUnassigned])).entries()];
  const bookedMax = Math.max(1, ...booked.map((b) => b.value));
  return (
    <div className="forecast">
      <section className="surface stack-sm">
        <p className="muted">{t.fHelp}</p>
        <div className="table-wrap">
          <table className="dtable">
            <thead>
              <tr>
                <th>{t.fMonth}</th>
                <th className="r">{t.fDeals}</th>
                <th className="r">{t.fValue}</th>
                <th className="r">{t.fWeighted}</th>
                <th className="col-bar">
                  <span className="visually-hidden">{t.fValue}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {sums.map((s) => (
                <tr key={s.b}>
                  <td className={s.b === 'overdue' && s.count ? 'text-danger' : undefined}>{bucketName(s.b)}</td>
                  <td className="r num">{s.count}</td>
                  <td className="r num">{inrShort(s.value)}</td>
                  <td className="r num">{inrShort(s.weighted)}</td>
                  <td className="col-bar">
                    <span className="fbar">
                      <meter className="bar-meter" min={0} max={max} value={s.value} aria-label={`${bucketName(s.b)} ${t.fValue}`} />
                      <meter className="bar-meter is-weighted" min={0} max={max} value={s.weighted} aria-label={`${bucketName(s.b)} ${t.fWeighted}`} />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="surface stack-sm">
        <h2 className="panel-title">{t.fByOwner}</h2>
        <div className="table-wrap">
          <table className="dtable">
            <thead>
              <tr>
                <th>{t.col.owner}</th>
                {buckets.map((b) => (
                  <th key={b} className="r">
                    {bucketName(b)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {owners.map(([id, name]) => (
                <tr key={id || 'none'}>
                  <td>{name}</td>
                  {buckets.map((b) => {
                    const v = open.filter((x) => (x.ownerId ?? '') === id && bucketOf(x.expectedCloseDate) === b).reduce((s, x) => s + wOf(x), 0);
                    return (
                      <td key={b} className="r num">
                        {v ? inrShort(v) : '—'}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="surface stack-sm">
        <h2 className="panel-title">{t.fBookings}</h2>
        {pastMonths.map((m) => {
          const b = booked.find((x) => x.month === m);
          return (
            <div key={m} className="meter-row">
              <span>{monthLabel(m)}</span>
              <meter className="bar-meter" min={0} max={bookedMax} value={b?.value ?? 0} aria-label={monthLabel(m)} />
              <span className="num">{b?.count ?? 0}</span>
              <span className="num">{inrShort(b?.value ?? 0)}</span>
            </div>
          );
        })}
      </section>
    </div>
  );
}

function EditStages({ pipeline, onClose }: { pipeline: Pipeline; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(pipeline.name);
  const [stages, setStages] = useState(pipeline.stages.map((s) => ({ id: s.id as string | undefined, key: s.id, name: s.name, probability: s.probability, kind: s.kind })));
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);
  const patch = (i: number, p: Partial<(typeof stages)[number]>) => setStages((list) => list.map((s, j) => (j === i ? { ...s, ...p } : s)));
  const swap = (i: number, j: number) =>
    setStages((list) => {
      const next = [...list];
      [next[i], next[j]] = [next[j]!, next[i]!];
      return next;
    });
  const kindLabel = { open: t.kindOpen, won: t.kindWon, lost: t.kindLost };
  return (
    <ModalDialog onClose={onClose} width="medium">
      <ModalHeader>
        <ModalTitle>{t.stagesTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <TextField id="pipeline-name" label={t.newPipelineName} required value={name} onChange={setName} />
          <p className="muted">{t.stagesHelp}</p>
          <ol className="stage-edit">
            {stages.map((s, i) => (
              <li key={s.key} className="stage-edit-row">
                <Textfield isCompact aria-label={t.stageName} value={s.name} onChange={(e) => patch(i, { name: e.currentTarget.value })} />
                {s.kind === 'open' ? (
                  <Textfield
                    isCompact
                    type="number"
                    min={0}
                    max={100}
                    aria-label={`${t.probability} ${s.name}`}
                    value={String(s.probability)}
                    onChange={(e) => patch(i, { probability: Math.max(0, Math.min(100, Number(e.currentTarget.value) || 0)) })}
                    elemAfterInput={<span className="input-suffix">%</span>}
                  />
                ) : (
                  <span className="muted">{kindLabel[s.kind]}</span>
                )}
                <span className="quick-actions">
                  <IconButton appearance="subtle" spacing="compact" icon={ArrowUpIcon} label={t.moveUp(s.name)} isDisabled={i === 0} onClick={() => swap(i, i - 1)} />
                  <IconButton appearance="subtle" spacing="compact" icon={ArrowDownIcon} label={t.moveDown(s.name)} isDisabled={i === stages.length - 1} onClick={() => swap(i, i + 1)} />
                  <IconButton appearance="subtle" spacing="compact" icon={CrossIcon} label={t.removeStage(s.name)} isDisabled={s.kind !== 'open'} onClick={() => setStages((list) => list.filter((_, j) => j !== i))} />
                </span>
              </li>
            ))}
          </ol>
          <div>
            <Button
              onClick={() => {
                const at = stages.findIndex((s) => s.kind !== 'open');
                const next = [...stages];
                next.splice(at === -1 ? next.length : at, 0, { id: undefined, key: `new-${Date.now()}`, name: '', probability: 50, kind: 'open' });
                setStages(next);
              }}
            >
              {t.addStage}
            </Button>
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
          onClick={async () => {
            setSaving(true);
            setError(null);
            try {
              await api(`/api/pipelines/${pipeline.id}`, { method: 'PUT', json: { name: name.trim(), stages: stages.map(({ id, name: n, probability, kind }) => ({ id, name: n.trim(), probability, kind })) } });
              await Promise.all([queryClient.invalidateQueries({ queryKey: ['deals'] }), queryClient.invalidateQueries({ queryKey: ['pipelines'] })]);
              onClose();
            } catch (e) {
              setError(e as Error);
            } finally {
              setSaving(false);
            }
          }}
        >
          {labels.common.save}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

function NewPipeline({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [error, setError] = useState<Error | null>(null);
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{t.newPipeline}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <TextField id="new-pipeline" label={t.newPipelineName} required value={name} onChange={setName} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>
          {labels.common.cancel}
        </Button>
        <Button
          appearance="primary"
          isDisabled={!name.trim()}
          onClick={async () => {
            try {
              const res = await api<{ pipeline: { id: string } }>('/api/pipelines', { method: 'POST', json: { name: name.trim() } });
              await Promise.all([queryClient.invalidateQueries({ queryKey: ['deals'] }), queryClient.invalidateQueries({ queryKey: ['pipelines'] })]);
              onCreated(res.pipeline.id);
              onClose();
            } catch (e) {
              setError(e as Error);
            }
          }}
        >
          {labels.common.save}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}
