import { fieldColumns, useFields } from '../../lib/fields';
import { PeopleChoices, PeopleMenu, mineOrNone, usePeopleText } from '../../components/People';
import { formatDate } from '../../lib/leads';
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
import AddIcon from '@atlaskit/icon/core/add';
import BoardIcon from '@atlaskit/icon/core/board';
import ChartBarIcon from '@atlaskit/icon/core/chart-bar';
import EditIcon from '@atlaskit/icon/core/edit';
import ListBulletedIcon from '@atlaskit/icon/core/list-bulleted';
import WarningIcon from '@atlaskit/icon/core/warning';
import ChevronLeftIcon from '@atlaskit/icon/core/chevron-left';
import ChevronRightIcon from '@atlaskit/icon/core/chevron-right';
import FilterIcon from '@atlaskit/icon/core/filter';
import InfoIcon from '@atlaskit/icon/core/information-circle';
import LocationIcon from '@atlaskit/icon/core/location';
import ShowMoreHorizontalIcon from '@atlaskit/icon/core/show-more-horizontal';
import ScalesIcon from '@atlaskit/icon/core/scales';
import Popup from '@atlaskit/popup';
import { Checkbox } from '@atlaskit/checkbox';
import { BottomSheet, ChipRow, Fab, SheetChoices } from '../../components/Phone';
import SearchIcon from '@atlaskit/icon/core/search';
import { toast } from '../../components/Toast';
import { useVisitOptions } from '../../lib/visits';
import Toggle from '@atlaskit/toggle';
import CrossIcon from '@atlaskit/icon/core/cross';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import Textfield from '@atlaskit/textfield';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import ChevronDoubleLeftIcon from '@atlaskit/icon/core/chevron-double-left';
import ChevronDoubleRightIcon from '@atlaskit/icon/core/chevron-double-right';
import SettingsIcon from '@atlaskit/icon/core/settings';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ErrorNotice, Loading } from '../../components/common';
import { TextField } from '../../components/fields';
import { api } from '../../lib/api';
import { dragAnnouncements } from '../../lib/dragAnnounce';
import { daysInStage, dealNumber, inrShort, usePipelines, type DealCard, type Pipeline, type Stage } from '../../lib/deals';
import { formatDateTime, formatPhone, labelOf, useLeadOptions, useMembers } from '../../lib/leads';
import { PageHeader } from '../../components/common';
import { PipelineEditor } from './PipelineEditor';
import { AddDealDialog } from './AddDealDialog';
import { BulkEditPanel, DealHoverCard, InlineEdit, RestoreDealsPanel, StageRequirementsDialog } from './DealListParts';
import { BulkTaskDialog } from '../../components/BulkTaskDialog';
import { CardFieldsContext, CardFieldsPanel, useCardFields, useCardFieldsInBoard, type CardField } from './CardFields';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { useIsMobile } from '../../shell/use-is-mobile';

const d = labels.deals;
const dl = labels.dealList;
const t = labels.pipelineView;
const FILTERS = ['q', 'owner', 'source', 'close', 'archived'] as const;
/** Stage colours in board order, like HubSpot's coloured lanes. */
const STAGE_TONES = ['blue', 'teal', 'yellow', 'orange', 'lime', 'green', 'red'];
type View = 'board' | 'list' | 'forecast';

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Kolkata',
  });

/** What the card shows as the next step: the earliest visit or task, else the expected booking date. */
function nextStep(x: DealCard) {
  const visit = x.nextVisitAt ? new Date(x.nextVisitAt).getTime() : Infinity;
  const task = x.nextTaskAt ? new Date(x.nextTaskAt).getTime() : Infinity;
  if (visit !== Infinity && visit <= task)
    return {
      text: t.visit(shortDate(x.nextVisitAt!)),
      late: false,
      call: false,
    };
  if (task !== Infinity)
    return {
      text: t.task(shortDate(x.nextTaskAt!)),
      late: task < Date.now(),
      call: true,
    };
  if (x.expectedCloseDate)
    return {
      text: t.closeBy(shortDate(x.expectedCloseDate)),
      late: new Date(`${x.expectedCloseDate}T23:59:59+05:30`).getTime() < Date.now(),
      call: false,
    };
  return null;
}

type SortKey = 'activity' | 'title' | 'value' | 'person' | 'close' | 'created' | 'updated' | 'owner';

/** Pipedrive's card status: red overdue, green today, grey later, yellow triangle when nothing is planned. */
function activityState(x: DealCard): 'overdue' | 'today' | 'future' | 'none' {
  const times = [x.nextTaskAt, x.nextVisitAt].filter(Boolean).map((v) => new Date(v!).getTime());
  if (!times.length) return 'none';
  const next = Math.min(...times);
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  if (next < start.getTime()) return 'overdue';
  return next < start.getTime() + 86_400_000 ? 'today' : 'future';
}

/** Days past the stage's rotting limit, counted from the last update (Pipedrive), or 0. */
function rotDays(x: DealCard, pipeline: Pipeline) {
  const st = pipeline.stages.find((s) => s.id === x.stageId);
  if (!st?.rottingDays || st.kind !== 'open') return 0;
  const idle = Math.floor((Date.now() - new Date(x.updatedAt ?? x.stageChangedAt).getTime()) / 86_400_000);
  return idle > st.rottingDays ? idle : 0;
}

function sortDeals(list: DealCard[], key: SortKey, desc: boolean) {
  const next = (x: DealCard) => Math.min(...[x.nextTaskAt, x.nextVisitAt].filter(Boolean).map((v) => new Date(v!).getTime()), Infinity);
  const val: Record<SortKey, (x: DealCard) => number | string> = {
    activity: next,
    title: (x) => x.name.toLowerCase(),
    value: (x) => x.value ?? -1,
    person: (x) => (x.clientName ?? '').toLowerCase(),
    close: (x) => (x.expectedCloseDate ? new Date(x.expectedCloseDate).getTime() : Infinity),
    created: (x) => (x.createdAt ? new Date(x.createdAt).getTime() : 0),
    updated: (x) => new Date(x.updatedAt ?? x.stageChangedAt).getTime(),
    owner: (x) => (x.ownerName ?? '').toLowerCase(),
  };
  const f = val[key];
  // Ties keep the newest deal first, as Pipedrive does.
  const out = [...list].sort((a, b) => (f(a) < f(b) ? -1 : f(a) > f(b) ? 1 : (b.createdAt ?? '').localeCompare(a.createdAt ?? '')));
  return desc ? out.reverse() : out;
}

type BoardData = {
  pipeline: Pipeline | null;
  pipelines: Array<{ id: string; name: string }>;
  deals: DealCard[];
};

export function PipelineBoard() {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { can } = useSession();
  const [params, setParams] = useSearchParams();
  const openAdd = () =>
    setParams((p) => {
      p.set('add', '1');
      p.delete('stage');
      return p;
    });
  const leadOptions = useLeadOptions().data;
  const ownerText = usePeopleText();
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [editing, setEditing] = useState(false);
  const [customising, setCustomising] = useState(false);
  const [creating, setCreating] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [phoneSheet, setPhoneSheet] = useState(false);
  const [phoneSearch, setPhoneSearch] = useState(false);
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

  // Pipedrive (Aug 2026): a persistent toggle shows won and lost deals on the board, for a chosen period.
  const closedPeriod = params.get('closed') ?? localStorage.getItem('archcrm.deals.closed') ?? 'off';
  const showClosed = closedPeriod !== 'off';
  const sortKey = (params.get('sort') as SortKey) || 'activity';
  const sortDesc = params.get('dir') === 'desc';
  const query = new URLSearchParams();
  if (params.get('pipeline')) query.set('pipelineId', params.get('pipeline')!);
  query.set('closed', showClosed ? closedPeriod : 'none');
  for (const k of FILTERS) if (params.get(k)) query.set(k, params.get(k)!);
  const board = useQuery({
    queryKey: ['deals', query.toString()],
    queryFn: () => api<BoardData>(`/api/deals?${query}`),
    placeholderData: keepPreviousData,
  });
  const cardFields = useCardFields(board.data?.pipeline?.id ?? '');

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
    ['owner', [{ value: '', label: t.any(t.owner) }, { value: 'me', label: labels.leads.me }, { value: 'unassigned', label: labels.leads.unassigned }], t.owner],
    ['source', opt(leadOptions?.sources, t.source), t.source],
    [
      'close',
      [
        { value: '', label: t.any(t.close) },
        ...Object.entries(t.closeOptions).map(([value, label]) => ({
          value,
          label,
        })),
      ],
      t.close,
    ],
  ];

  const setClosed = (v: string) => {
    localStorage.setItem('archcrm.deals.closed', v);
    set({ closed: v === 'off' ? null : v });
  };
  const activeChips = chips
    .filter(([k]) => params.get(k))
    .map(([k, opts, label]) => ({
      key: k,
      text: `${label} ${t.is} ${opts.find((o) => o.value === params.get(k))?.label ?? (k === 'owner' ? ownerText(params.get(k)!) : params.get(k))}`,
    }));
  const pipelineMenu = (
    <DropdownMenu<HTMLButtonElement>
      shouldRenderToParent
      trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
        <Button {...props} ref={triggerRef} iconBefore={BoardIcon} iconAfter={ChevronDownIcon}>
          <span className="pd-pipe-name">{pipeline.name}</span>
        </Button>
      )}
    >
      <DropdownItemGroup>
        {(board.data?.pipelines ?? []).map((p) => (
          <DropdownItem key={p.id} isSelected={p.id === pipeline.id} onClick={() => set({ pipeline: p.id })}>
            {p.name}
          </DropdownItem>
        ))}
      </DropdownItemGroup>
      {/* Card fields apply only to the person choosing them, so everyone can customise them. */}
      <DropdownItemGroup hasSeparator>
        <DropdownItem onClick={() => setCustomising(true)}>{labels.cardFields.title}</DropdownItem>
      </DropdownItemGroup>
      {can('settings.workspace') && (
        <DropdownItemGroup hasSeparator>
          <DropdownItem onClick={() => setEditing(true)}>{t.editPipeline}</DropdownItem>
          <DropdownItem onClick={() => setCreating(true)}>{t.newPipeline}</DropdownItem>
        </DropdownItemGroup>
      )}
    </DropdownMenu>
  );

  return (
    <>
      <h1 className="visually-hidden">{`${labels.nav.pipeline}: ${pipeline.name}`}</h1>
      {/* Pipedrive's Deals toolbar: views, + Deal, deal count with totals, then pipeline, pencil, filter and more. */}
      {isMobile ? (
        <>
          {/* Pipedrive's phone app: filter at the left, the pipeline name with a caret as the title, search and more at the right. */}
          <div className="ph-titlebar">
            <span className="ph-icon-badge">
              <IconButton appearance="subtle" icon={FilterIcon} label={t.filter} isSelected={activeChips.length > 0} onClick={() => setPhoneSheet(true)} />
              {activeChips.length > 0 && <span className="ph-filter-count">{activeChips.length}</span>}
            </span>
            <DropdownMenu<HTMLButtonElement>
              shouldRenderToParent
              trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
                <button {...props} ref={triggerRef} type="button" className="ph-month-toggle">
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
            </DropdownMenu>
            <span className="spacer" />
            <IconButton appearance="subtle" icon={SearchIcon} label={t.search} isSelected={phoneSearch} onClick={() => setPhoneSearch(!phoneSearch)} />
          </div>
          {phoneSearch && (
            <label className="ph-search-field">
              <SearchIcon label="" color="currentColor" />
              <input type="search" inputMode="search" autoFocus value={search} placeholder={t.search} aria-label={t.search} onChange={(e) => setSearch(e.currentTarget.value)} />
            </label>
          )}
          <ChipRow
            chips={activeChips.map((c) => ({
              key: c.key,
              label: c.text,
              onRemove: () => set({ [c.key]: null }),
            }))}
            onClearAll={() => set({ owner: null, source: null, close: null })}
          />
          <BottomSheet open={phoneSheet} title={t.filter} footer="done" onClose={() => setPhoneSheet(false)} onClear={() => set({ owner: null, source: null, close: null, stale: null })}>
            <PeopleChoices title={t.owner} teams extra={mineOrNone} value={params.get('owner')} onChange={(v) => set({ owner: v })} />
            {chips.slice(1).map(([key, opts, label]) => (
              <SheetChoices key={key} title={label} options={opts.filter((o) => o.value)} value={params.get(key) ? [params.get(key)!] : []} onChange={(v) => set({ [key]: v[0] ?? null })} />
            ))}
            <SheetChoices title={t.showClosed} options={(['off', 'month', 'quarter', 'year', 'all'] as const).map((k) => ({ value: k, label: t.periods[k]! }))} value={[closedPeriod]} onChange={(v) => setClosed(v[0] ?? 'off')} />
            <SheetChoices
              title={t.sortTitle}
              options={(Object.keys(t.sorts) as SortKey[]).map((k) => ({
                value: k,
                label: t.sorts[k],
              }))}
              value={[sortKey]}
              onChange={(v) => set({ sort: !v[0] || v[0] === 'activity' ? null : v[0] })}
            />
          </BottomSheet>
        </>
      ) : (
        <>
          {/* Same page header as every other screen (design audit S8): breadcrumb and title above the toolbar. */}
          <PageHeader crumbs={[{ label: labels.sections.sales }]} title={labels.nav.pipeline} />
          <div className="pd-toolbar">
            {!isMobile && (
              <span className="seg" role="group" aria-label={t.views}>
                {(['board', 'list', 'forecast'] as const).map((v) => {
                  const Icon = v === 'board' ? BoardIcon : v === 'list' ? ListBulletedIcon : ChartBarIcon;
                  return (
                    <button key={v} type="button" className={view === v ? 'is-on' : undefined} aria-pressed={view === v} aria-label={t[v]} title={t[v]} onClick={() => set({ view: v === 'board' ? null : v })}>
                      <Icon label="" color="currentColor" />
                    </button>
                  );
                })}
              </span>
            )}
            {can('deals.create') && (
              <Button appearance="primary" iconBefore={AddIcon} onClick={() => openAdd()}>
                {t.dealButton}
              </Button>
            )}
            <Popup
              isOpen={summaryOpen}
              onClose={() => setSummaryOpen(false)}
              placement="bottom-start"
              content={() => (
                <div className="pd-summary" role="dialog" aria-label={t.summaryTitle}>
                  <h3>{t.summaryTitle}</h3>
                  <dl>
                    <dt>{t.totalValue}</dt>
                    <dd>{inrShort(openSum)}</dd>
                    {pipeline.probabilityEnabled !== false && (
                      <>
                        <dt>{t.weightedLabel}</dt>
                        <dd>{inrShort(weighted)}</dd>
                      </>
                    )}
                    <dt>{t.dealCount}</dt>
                    <dd>{open.length}</dd>
                  </dl>
                </div>
              )}
              trigger={(props) => (
                <button {...props} type="button" className="pd-count" onClick={() => setSummaryOpen(!summaryOpen)}>
                  {showClosed ? t.nDeals(open.length) : t.nOpenDeals(open.length)}
                  <InfoIcon label={t.summaryTitle} size="small" color="currentColor" />
                </button>
              )}
            />
            <span className="spacer" />
            {!isMobile && (
              <div className="toolbar-search">
                <Textfield isCompact aria-label={t.search} placeholder={t.search} value={search} onChange={(e) => setSearch(e.currentTarget.value)} />
              </div>
            )}
            {pipelineMenu}
            {can('settings.workspace') && <IconButton icon={EditIcon} label={t.editPipeline} onClick={() => setEditing(true)} />}
            <PeopleMenu text={params.get('owner') ? ownerText(params.get('owner')!) : t.owner} teams extra={mineOrNone} multi={false} closeOnPick value={params.get('owner') ? [params.get('owner')!] : []} onToggle={(v) => set({ owner: params.get('owner') === v ? null : v })} onClear={() => set({ owner: null })} />
            <DropdownMenu<HTMLButtonElement>
              shouldRenderToParent
              placement="bottom-end"
              trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
                <Button {...props} ref={triggerRef} iconBefore={FilterIcon} iconAfter={ChevronDownIcon} isSelected={activeChips.length > 0}>
                  {t.filter}
                </Button>
              )}
            >
              {chips.slice(1).map(([key, opts, label], i) => (
                <DropdownItemGroup key={key} title={label} hasSeparator={i > 0}>
                  {opts.map((o) => (
                    <DropdownItem key={o.value || 'any'} isSelected={(params.get(key) ?? '') === o.value} onClick={() => set({ [key]: o.value || null })}>
                      {o.label}
                    </DropdownItem>
                  ))}
                </DropdownItemGroup>
              ))}
              <DropdownItemGroup title={t.savedFilters} hasSeparator>
                <DropdownItem isSelected={params.get('stale') === '1'} onClick={() => set({ stale: params.get('stale') === '1' ? null : '1' })}>
                  {t.rottenDeals}
                </DropdownItem>
              </DropdownItemGroup>
            </DropdownMenu>
            <DropdownMenu<HTMLButtonElement> shouldRenderToParent placement="bottom-end" trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => <IconButton {...props} ref={triggerRef} icon={ShowMoreHorizontalIcon} label={t.more} />}>
              <DropdownItemGroup>
                <DropdownItem onClick={() => navigate('/app/settings/close-reasons')}>{t.manageLostReasons}</DropdownItem>
                <DropdownItem onClick={() => navigate('/app/reports/lost')}>{t.lostReport}</DropdownItem>
              </DropdownItemGroup>
            </DropdownMenu>
          </div>
          <div className="pd-subbar">
            {activeChips.map((c) => (
              <span key={c.key} className="pd-chip">
                {c.text}
                <button type="button" aria-label={labels.phone.remove(c.text)} onClick={() => set({ [c.key]: null })}>
                  <CrossIcon label="" size="small" color="currentColor" />
                </button>
              </span>
            ))}
            {isMobile && (
              <div className="toolbar-search">
                <Textfield isCompact aria-label={t.search} placeholder={t.search} value={search} onChange={(e) => setSearch(e.currentTarget.value)} />
              </div>
            )}
            <span className="spacer" />
            <label className="gc-toggle">
              <Toggle isChecked={showClosed} onChange={() => setClosed(showClosed ? 'off' : 'month')} label={t.showClosed} />
              <span>{t.showClosed}</span>
            </label>
            {showClosed && (
              <DropdownMenu<HTMLButtonElement>
                shouldRenderToParent
                trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
                  <Button {...props} ref={triggerRef} appearance="subtle" iconAfter={ChevronDownIcon}>
                    {t.periods[closedPeriod]}
                  </Button>
                )}
              >
                <DropdownItemGroup>
                  {(['month', 'quarter', 'year', 'all'] as const).map((k) => (
                    <DropdownItem key={k} isSelected={closedPeriod === k} onClick={() => setClosed(k)}>
                      {t.periods[k]}
                    </DropdownItem>
                  ))}
                </DropdownItemGroup>
              </DropdownMenu>
            )}
            {view === 'board' && (
              <span className="pd-sort">
                <DropdownMenu<HTMLButtonElement>
                  shouldRenderToParent
                  placement="bottom-end"
                  trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
                    <Button {...props} ref={triggerRef} appearance="subtle" iconAfter={ChevronDownIcon}>
                      {t.sortBy(t.sorts[sortKey])}
                    </Button>
                  )}
                >
                  <DropdownItemGroup>
                    {(Object.keys(t.sorts) as SortKey[]).map((k) => (
                      <DropdownItem key={k} isSelected={sortKey === k} onClick={() => set({ sort: k === 'activity' ? null : k })}>
                        {k === 'activity' ? `${t.sorts[k]} ${t.defaultMark}` : t.sorts[k]}
                      </DropdownItem>
                    ))}
                  </DropdownItemGroup>
                </DropdownMenu>
                <IconButton appearance="subtle" icon={sortDesc ? ArrowDownIcon : ArrowUpIcon} label={t.changeOrder} onClick={() => set({ dir: sortDesc ? null : 'desc' })} />
              </span>
            )}
          </div>
        </>
      )}
      <ErrorNotice error={board.error} />
      {view === 'forecast' ? (
        <Forecast pipeline={pipeline} query={query} />
      ) : deals.length === 0 && !FILTERS.some((k) => params.get(k)) ? (
        <EmptyState
          header={d.emptyBoard}
          description={d.emptyBoardBody}
          primaryAction={
            can('deals.create') && (
              <Button appearance="primary" onClick={() => openAdd()}>
                {t.addDeal}
              </Button>
            )
          }
          secondaryAction={<Button onClick={() => navigate('/app/leads')}>{labels.emptyFlow.goLeads}</Button>}
        />
      ) : view === 'list' ? (
        <DealList deals={deals} pipeline={pipeline} />
      ) : (
        <CardFieldsContext.Provider value={cardFields}>
        <Board
          deals={sortDeals(params.get('stale') === '1' ? deals.filter((x) => rotDays(x, pipeline) > 0) : deals, sortKey, sortDesc)}
          pipeline={pipeline}
          pipelines={board.data?.pipelines ?? []}
          queryKey={['deals', query.toString()]}
          showClosed={showClosed}
        />
        </CardFieldsContext.Provider>
      )}
      {params.get('add') === '1' && (
        <AddDealDialog
          pipelineId={pipeline.id}
          stageId={params.get('stage')}
          onClose={() =>
            setParams((p) => {
              p.delete('add');
              p.delete('stage');
              return p;
            }, { replace: true })
          }
        />
      )}
      {customising && <CardFieldsPanel pipelineId={pipeline.id} pipelineName={pipeline.name} onClose={() => setCustomising(false)} />}
      {editing && <PipelineEditor pipeline={pipeline} onClose={() => setEditing(false)} onDeleted={() => { setEditing(false); setParams((p) => { p.delete('pipeline'); return p; }, { replace: true }); }} />}
      {creating && <NewPipeline onClose={() => setCreating(false)} onCreated={(id) => set({ pipeline: id })} />}
    </>
  );
}

function Board({ deals, pipeline, pipelines, queryKey, showClosed }: { deals: DealCard[]; pipeline: Pipeline; pipelines: Array<{ id: string; name: string }>; queryKey: string[]; showClosed: boolean }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isMobile = useIsMobile();
  const { can } = useSession();
  // "+ Deal" opens Pipedrive's Add deal dialog over the board (?add=1, with the column's stage when given).
  const [, setAddParams] = useSearchParams();
  const openAdd = (stage?: string) =>
    setAddParams((p) => {
      p.set('add', '1');
      if (stage) p.set('stage', stage);
      else p.delete('stage');
      return p;
    });
  const [activeId, setActiveId] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [requiring, setRequiring] = useState<{ deal: DealCard; stage: Stage } | null>(null);
  const [phoneStage, setPhoneStage] = useState<string | null>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const [moving, setMoving] = useState<DealCard | null>(null);
  const [deleting, setDeleting] = useState<DealCard | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 3 } }));
  const openStages = pipeline.stages.filter((s) => s.kind === 'open');
  const won = pipeline.stages.find((s) => s.kind === 'won');
  const lost = pipeline.stages.find((s) => s.kind === 'lost');
  // Won and lost columns follow the open stages when "Won and lost" is on (Pipedrive, Aug 2026).
  const boardStages = showClosed ? [...openStages, ...(won ? [won] : []), ...(lost ? [lost] : [])] : openStages;
  const byStage = (id: string) => deals.filter((x) => x.stageId === id);
  const active = deals.find((x) => x.id === activeId);
  const canDrag = can('deals.edit') && !isMobile;

  const onDragEnd = async (e: DragEndEvent) => {
    setActiveId(null);
    const id = String(e.active.id);
    const target = e.over ? String(e.over.id) : null;
    const current = deals.find((x) => x.id === id);
    if (target === 'other-pipeline' && current) return setMoving(current);
    if (target === 'delete-zone' && current) return setDeleting(current);
    const stage = pipeline.stages.find((s) => s.id === target);
    if (!stage || !current || current.stageId === stage.id) return;
    // Booking and losing ask for details (advance, reason) on the deal page.
    if (stage.kind === 'won') return navigate(`/app/pipeline/${id}?book=1`);
    if (stage.kind === 'lost') return navigate(`/app/pipeline/${id}?lose=1`);
    // Stage rules: missing required fields are asked for first (Pipedrive's required-fields dialog).
    const needs = (stage.requiredFields ?? []).some((k) => {
      const v = k in current ? (current as unknown as Record<string, unknown>)[k] : (current.custom ?? {})[k];
      return v == null || v === '' || (Array.isArray(v) && !v.length);
    });
    if (needs) return setRequiring({ deal: current, stage });
    setError(null);
    const previous = queryClient.getQueryData<BoardData>(queryKey);
    queryClient.setQueryData<BoardData>(
      queryKey,
      (old) =>
        old && {
          ...old,
          deals: old.deals.map((x) =>
            x.id === id
              ? {
                  ...x,
                  stageId: stage.id,
                  stageChangedAt: new Date().toISOString(),
                }
              : x,
          ),
        },
    );
    try {
      await api(`/api/deals/${id}`, {
        method: 'PATCH',
        json: { stageId: stage.id },
      });
    } catch (err) {
      queryClient.setQueryData(queryKey, previous);
      setError(err as Error);
    }
    await queryClient.invalidateQueries({ queryKey: ['deals'] });
  };

  if (isMobile) {
    // Pipedrive's phone app: one stage at a time, its value and count, a segmented line showing where you are; swipe to move.
    const phoneStages = boardStages;
    const idx = Math.max(
      0,
      phoneStages.findIndex((s) => s.id === phoneStage),
    );
    const current = phoneStages[idx] ?? phoneStages[0]!;
    const list = byStage(current.id);
    const sum = list.reduce((a, x) => a + (x.value ?? 0), 0);
    const goStage = (i: number) => phoneStages[i] && setPhoneStage(phoneStages[i]!.id);
    return (
      <div
        className="pd-phone"
        onTouchStart={(e) => {
          swipe.current = {
            x: e.touches[0]!.clientX,
            y: e.touches[0]!.clientY,
          };
        }}
        onTouchEnd={(e) => {
          const st = swipe.current;
          swipe.current = null;
          if (!st) return;
          const dx = e.changedTouches[0]!.clientX - st.x;
          if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(e.changedTouches[0]!.clientY - st.y) * 1.8) goStage(idx + (dx < 0 ? 1 : -1));
        }}
      >
        <div className="pd-segs" role="tablist" aria-label={d.stage}>
          {phoneStages.map((s, i) => (
            <button key={s.id} type="button" role="tab" aria-selected={i === idx} aria-label={s.name} className={`pd-seg${i === idx ? ' is-on' : ''}${i < idx ? ' is-past' : ''}`} onClick={() => goStage(i)} />
          ))}
        </div>
        <div className="pd-phone-stage">
          <IconButton appearance="subtle" icon={ChevronLeftIcon} label={t.prevStage} isDisabled={idx === 0} onClick={() => goStage(idx - 1)} />
          <span className="pd-phone-stage-text">
            <strong>{current.name}</strong>
            <span>{`${inrShort(sum)} · ${t.nDeals(list.length)}`}</span>
          </span>
          <IconButton appearance="subtle" icon={ChevronRightIcon} label={t.nextStage} isDisabled={idx === phoneStages.length - 1} onClick={() => goStage(idx + 1)} />
        </div>
        <ul className="pd-rows">
          {list.length === 0 && <li className="ph-empty">{t.noDeals}</li>}
          {list.map((x) => {
            const rot = rotDays(x, pipeline);
            return (
              <li key={x.id}>
                <Link to={`/app/pipeline/${x.id}`} className={`pd-row${rot > 0 ? ' is-rotting' : ''}`}>
                  <span className="pd-row-main">
                    <span className="pd-row-title">{x.name}</span>
                    <span className="pd-row-sub">{[x.value != null ? inrShort(x.value) : null, x.clientName !== x.name ? x.clientName : null, x.locality || x.city].filter(Boolean).join(' · ')}</span>
                  </span>
                  {rot > 0 && <span className="pd-rot">{t.daysShortD(rot)}</span>}
                  {!x.closedAt && (
                    <span className={`pd-status is-${activityState(x)}`} aria-label={t.activityStates[activityState(x)]}>
                      {activityState(x) === 'none' ? (
                        <WarningIcon label="" size="small" color="currentColor" />
                      ) : activityState(x) === 'overdue' ? (
                        <ChevronLeftIcon label="" size="small" color="currentColor" />
                      ) : (
                        <ChevronRightIcon label="" size="small" color="currentColor" />
                      )}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
        {can('deals.create') && current.kind === 'open' && <Fab label={t.addDeal} onClick={() => openAdd(current.id)} />}
      </div>
    );
  }

  return (
    <DndContext
      accessibility={{
        announcements: dragAnnouncements(
          (id) => deals.find((x) => x.id === id)?.name ?? '',
          (id) => (id === 'other-pipeline' ? t.dropOtherPipeline : (pipeline.stages.find((st) => st.id === id)?.name ?? '')),
        ),
        screenReaderInstructions: { draggable: labels.drag.instructions },
      }}
      sensors={sensors}
      onDragStart={(e: DragStartEvent) => setActiveId(String(e.active.id))}
      onDragEnd={(e) => void onDragEnd(e)}
      onDragCancel={() => setActiveId(null)}
    >
      <ErrorNotice error={error} />
      <div className="pd-boardwrap">
        <div className="dboard">
          {boardStages.map((stage, index) => {
            const list = byStage(stage.id);
            const sum = list.reduce((a, x) => a + (x.value ?? 0), 0);
            return (
              <StageColumn key={stage.id} stage={stage} tone={STAGE_TONES[index % STAGE_TONES.length]!}>
                {/* Pipedrive's stage header: a chevron pointing to the next stage, the name, then the plain total and count; the weighted value, when shown, is labelled as such. */}
                <header className={`dcol-head pd-chevron${stage.kind !== 'open' ? ` is-${stage.kind}` : ''}${pipeline.probabilityEnabled !== false ? ' has-weighted' : ''}`} title={`${stage.name}\n${t.totalLine(inrShort(sum), list.length)}`}>
                  <span className="dcol-name">{stage.name}</span>
                  <span className="dcol-meta">{`${inrShort(sum)} · ${t.nDeals(list.length)}`}</span>
                  {stage.kind === 'open' && stage.probability < 100 && pipeline.probabilityEnabled !== false && sum > 0 && (
                    <span className="dcol-meta dcol-weighted">{t.stageWeighted(inrShort(Math.round((sum * stage.probability) / 100)), stage.probability)}</span>
                  )}
                </header>
                {can('deals.create') && stage.kind === 'open' && (
                  <button type="button" className="dcol-add is-top" onClick={() => openAdd(stage.id)}>
                    <AddIcon label="" size="small" color="currentColor" />
                    {t.addDeal}
                  </button>
                )}
                <div className="dcol-cards">
                  {list.map((x) => (
                    <DraggableDeal key={x.id} deal={x} disabled={!canDrag} hidden={x.id === activeId} rot={rotDays(x, pipeline)} />
                  ))}
                </div>
              </StageColumn>
            );
          })}
        </div>
        {activeId && active && (
          <div className="dclose-zones" role="region" aria-label={t.dragging}>
            {can('deals.delete') && <DropZone id="delete-zone" kind="delete" text={t.zoneDelete} />}
            {lost && <DropZone id={lost.id} kind="lost" text={t.zoneLost} />}
            {won && <DropZone id={won.id} kind="won" text={t.zoneWon} />}
            {pipelines.length > 1 && <DropZone id="other-pipeline" kind="move" text={t.zoneMove} />}
          </div>
        )}
      </div>
      {deleting && (
        <ModalDialog onClose={() => setDeleting(null)} width="small">
          <ModalHeader>
            <ModalTitle appearance="danger">{t.deleteTitle(deleting.name)}</ModalTitle>
          </ModalHeader>
          <ModalBody>
            <p>{t.deleteBody}</p>
          </ModalBody>
          <ModalFooter>
            <Button appearance="subtle" onClick={() => setDeleting(null)}>
              {labels.common.cancel}
            </Button>
            <Button
              appearance="danger"
              onClick={async () => {
                const x = deleting;
                setDeleting(null);
                try {
                  await api(`/api/deals/${x.id}`, { method: 'DELETE' });
                  toast(t.closedToast);
                } catch (err) {
                  setError(err as Error);
                }
                await queryClient.invalidateQueries({ queryKey: ['deals'] });
              }}
            >
              {labels.common.delete}
            </Button>
          </ModalFooter>
        </ModalDialog>
      )}
      {moving && <MovePipelineModal deal={moving} current={pipeline.id} onClose={() => setMoving(null)} />}
      {requiring && (
        <StageRequirementsDialog
          deal={requiring.deal}
          stage={requiring.stage}
          onClose={() => setRequiring(null)}
          onDone={() => {
            setRequiring(null);
            void queryClient.invalidateQueries({ queryKey: ['deals'] });
          }}
        />
      )}
      <DragOverlay dropAnimation={null}>{active ? <DealCardView deal={active} overlay rot={rotDays(active, pipeline)} /> : null}</DragOverlay>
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

/** Pipedrive's drop bar while dragging: DELETE, LOST, WON and MOVE TO, dashed until a card is over them. */
function DropZone({ id, kind, text }: { id: string; kind: 'delete' | 'lost' | 'won' | 'move'; text: string }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div ref={setNodeRef} className={`dclose dclose-${kind}${isOver ? ' is-over' : ''}`}>
      {text}
    </div>
  );
}

/** Dropped on "Move to another pipeline": pick the pipeline; the deal goes to its first open stage. */
function MovePipelineModal({ deal, current, onClose }: { deal: DealCard; current: string; onClose: () => void }) {
  const queryClient = useQueryClient();
  const all = (usePipelines().data?.pipelines ?? []).filter((p) => p.id !== current);
  const [error, setError] = useState<Error | null>(null);
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{t.movePipelineTitle(deal.name)}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <ErrorNotice error={error} />
        <div className="stack-sm">
          {all.map((p) => {
            const first = p.stages.find((st) => st.kind === 'open');
            return (
              <Button
                key={p.id}
                shouldFitContainer
                isDisabled={!first}
                onClick={async () => {
                  try {
                    await api(`/api/deals/${deal.id}`, {
                      method: 'PATCH',
                      json: { stageId: first!.id },
                    });
                    await queryClient.invalidateQueries({
                      queryKey: ['deals'],
                    });
                    onClose();
                  } catch (e) {
                    setError(e as Error);
                  }
                }}
              >
                {first ? `${p.name} · ${first.name}` : p.name}
              </Button>
            );
          })}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>
          {labels.common.cancel}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

function DraggableDeal({ deal, disabled, hidden, rot }: { deal: DealCard; disabled: boolean; hidden: boolean; rot: number }) {
  const { setNodeRef, listeners, attributes } = useDraggable({
    id: deal.id,
    disabled,
  });
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} className={hidden ? 'dcard-slot is-dragging' : 'dcard-slot'}>
      <DealCardView deal={deal} rot={rot} />
    </div>
  );
}

/** The planned activities behind a card's status icon (Pipedrive): tick to finish, or schedule another. */
function ActivityPopover({ deal, state }: { deal: DealCard; state: ReturnType<typeof activityState> }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const tasks = useQuery({
    queryKey: ['deal-card-tasks', deal.id],
    queryFn: () =>
      api<{
        tasks: Array<{
          id: string;
          title: string;
          dueAt: string | null;
          status: string;
        }>;
      }>(`/api/tasks?dealId=${deal.id}&assigned=all&view=open`),
    enabled: open,
  });
  const visits = useQuery({
    queryKey: ['deal-card-visits', deal.id],
    queryFn: () =>
      api<{
        visits: Array<{
          id: string;
          purpose: string;
          status: string;
          scheduledAt: string;
        }>;
      }>(`/api/site-visits?range=upcoming&dealId=${deal.id}`),
    enabled: open,
  });
  const purposes = useVisitOptions().data?.purposes ?? [];
  const Icon = state === 'none' ? WarningIcon : state === 'overdue' ? ChevronLeftIcon : ChevronRightIcon;
  const rows = [
    ...(visits.data?.visits ?? [])
      .filter((v) => v.status === 'scheduled')
      .map((v) => ({
        key: `v${v.id}`,
        kind: 'visit' as const,
        id: v.id,
        title: purposes.find((p) => p.key === v.purpose)?.label ?? t.siteVisit,
        at: v.scheduledAt,
      })),
    ...(tasks.data?.tasks ?? []).map((x) => ({
      key: `t${x.id}`,
      kind: 'task' as const,
      id: x.id,
      title: x.title,
      at: x.dueAt,
    })),
  ].sort((x, y) => (x.at ?? '9').localeCompare(y.at ?? '9'));
  return (
    <Popup
      isOpen={open}
      onClose={() => setOpen(false)}
      placement="bottom-end"
      content={() => (
        <div className="pd-acts" role="dialog" aria-label={t.plannedActivities}>
          {state === 'none' || (rows.length === 0 && !tasks.isPending) ? (
            <p className="pd-acts-empty">{t.noActivitiesHint}</p>
          ) : (
            <ul>
              {rows.map((r) => (
                <li key={r.key}>
                  {r.kind === 'task' ? (
                    <Checkbox
                      aria-label={t.markDone}
                      onChange={async () => {
                        await api(`/api/tasks/${r.id}`, {
                          method: 'PATCH',
                          json: { status: 'done' },
                        });
                        await queryClient.invalidateQueries({
                          queryKey: ['deal-card-tasks', deal.id],
                        });
                        await queryClient.invalidateQueries({
                          queryKey: ['deals'],
                        });
                      }}
                    />
                  ) : (
                    <LocationIcon label={t.siteVisit} size="small" color="currentColor" />
                  )}
                  <button type="button" className="pd-acts-title" onClick={() => navigate(r.kind === 'task' ? `/app/tasks?task=${r.id}` : `/app/site-visits/${r.id}`)}>
                    {r.title}
                  </button>
                  {r.at && <span className={new Date(r.at).getTime() < Date.now() ? 'pd-acts-when is-late' : 'pd-acts-when'}>{formatDateTime(r.at)}</span>}
                </li>
              ))}
            </ul>
          )}
          <Button iconBefore={AddIcon} onClick={() => navigate(`/app/pipeline/${deal.id}?schedule=1`)}>
            {t.scheduleActivity}
          </Button>
        </div>
      )}
      trigger={(props) => (
        <button
          {...props}
          type="button"
          className={`pd-status is-${state}`}
          aria-label={t.activityStates[state]}
          title={t.activityStates[state]}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setOpen(!open);
          }}
        >
          <Icon label="" size="small" color="currentColor" />
        </button>
      )}
    />
  );
}

function DealCardView({ deal, overlay, rot = 0 }: { deal: DealCard; overlay?: boolean; rot?: number }) {
  const options = useLeadOptions().data;
  const fields = useCardFieldsInBoard();
  const on = (f: CardField) => fields.includes(f);
  const config = labelOf(options?.configurations, deal.configuration ?? null);
  const ptype = labelOf(options?.propertyTypes, deal.propertyType ?? null);
  const place = deal.locality || deal.city;
  const state = activityState(deal);
  // Pipedrive's card: the title, then the fields this person chose for this pipeline (Customise deal cards),
  // "person, home, place" in grey on one line, extra fields as small lines, then owner, value and the activity status.
  const sub = [on('client') && deal.clientName !== deal.name ? deal.clientName : null, on('home') ? [config, ptype].filter(Boolean).join(' ') : null, on('place') ? place : null].filter(Boolean).join(', ');
  const extra: Array<[CardField, string]> = (
    [
      ['number', dealNumber(deal.number)],
      ['phone', deal.phone ? formatPhone(deal.phone) : ''],
      ['close', deal.expectedCloseDate ? t.cardClose(formatDate(deal.expectedCloseDate)) : ''],
      ['age', d.daysInStage(daysInStage(deal.stageChangedAt))],
      ['created', deal.createdAt ? t.cardCreated(formatDate(deal.createdAt)) : ''],
      ['service', labelOf(options?.services, deal.service ?? null)],
      ['source', labelOf(options?.sources, deal.source ?? null)],
    ] as Array<[CardField, string]>
  ).filter(([f, v]) => on(f) && v);
  const body = (
    <>
      <span className="dcard-name">{deal.name}</span>
      {sub && (
        <span className="dcard-sub" title={sub}>
          {sub}
        </span>
      )}
      {extra.map(([f, v]) => (
        <span key={f} className="dcard-extra">
          {v}
        </span>
      ))}
      {deal.waitingFor && <span className="dcard-extra text-warning">{labels.approvals.waiting(deal.waitingFor)}</span>}
      <span className="dcard-row">
        {on('owner') && deal.ownerName && <Initials name={deal.ownerName} small />}
        {rot > 0 && <span className="pd-rot">{t.daysShortD(rot)}</span>}
        {on('value') && <span className={deal.value != null ? 'dcard-value' : 'dcard-value is-empty'}>{deal.value != null ? inrShort(deal.value) : d.noValue}</span>}
        <span className="spacer" />
        {deal.closedAt ? <span className="dchip is-next">{d.closedOn(formatDate(deal.closedAt))}</span> : overlay ? null : <ActivityPopover deal={deal} state={state} />}
      </span>
    </>
  );
  const cls = `dcard${rot > 0 ? ' is-rotting' : ''}`;
  if (overlay) return <div className={`${cls} is-overlay`}>{body}</div>;
  return (
    <Link to={`/app/pipeline/${deal.id}`} className={cls} draggable={false}>
      {body}
    </Link>
  );
}

function DealList({ deals, pipeline }: { deals: DealCard[]; pipeline: Pipeline }) {
  const options = useLeadOptions().data;
  const queryClient = useQueryClient();
  const { can } = useSession();
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active');
  const customFields = useFields('deal');
  const stageOf = (x: DealCard) => pipeline.stages.find((s) => s.id === x.stageId);
  const w = (x: DealCard) => Math.round(((x.value ?? 0) * (stageOf(x)?.probability ?? 0)) / 100);
  const openStages = pipeline.stages.filter((s) => s.kind === 'open');
  const patchAll = async (list: DealCard[], json: Record<string, unknown>) => {
    for (const x of list) await api(`/api/deals/${x.id}`, { method: 'PATCH', json });
    await queryClient.invalidateQueries({ queryKey: ['deals'] });
  };
  const openList = deals.filter((x) => stageOf(x)?.kind === 'open');
  const [params, setParams] = useSearchParams();
  const archived = params.get('archived') === '1';
  const [restoring, setRestoring] = useState(false);
  const archive = async (list: DealCard[], on: boolean) => {
    await api('/api/deals/archive', { method: 'POST', quiet: true, json: { ids: list.map((x) => x.id), archived: on } });
    await queryClient.invalidateQueries({ queryKey: ['deals'] });
    toast(on ? dl.archivedN(list.length) : dl.unarchivedN(list.length));
  };
  const removeAll = async (list: DealCard[]) => {
    for (const x of list) await api(`/api/deals/${x.id}`, { method: 'DELETE', quiet: true });
    await queryClient.invalidateQueries({ queryKey: ['deals'] });
    toast(dl.deletedN(list.length), { actions: can('deals.delete') ? [{ label: dl.restoreDeleted, run: () => setRestoring(true) }] : [] });
  };
  return (
    <div className="list-panel">
      {/* The Archive view and Restore data (Pipedrive), beside the totals. */}
      <p className="pd-list-links">
        <Button
          appearance="subtle"
          spacing="compact"
          isSelected={archived}
          onClick={() =>
            setParams((p) => {
              if (archived) p.delete('archived');
              else p.set('archived', '1');
              return p;
            })
          }
        >
          {archived ? dl.backToDeals : dl.archiveView}
        </Button>
        {can('deals.delete') && (
          <Button appearance="subtle" spacing="compact" onClick={() => setRestoring(true)}>
            {dl.restoreDeleted}
          </Button>
        )}
      </p>
      {restoring && <RestoreDealsPanel onClose={() => setRestoring(false)} />}
      {/* Pipedrive's list header: total, weighted total and count. */}
      <p className="pd-list-sum">
        <strong>{inrShort(openList.reduce((n, x) => n + (x.value ?? 0), 0))}</strong>
        {pipeline.probabilityEnabled !== false && (
          <>
            <ScalesIcon label={t.weightedLabel} size="small" color="currentColor" />
            <strong>{inrShort(openList.reduce((n, x) => n + w(x), 0))}</strong>
          </>
        )}
        <span className="muted">{`· ${t.nDeals(openList.length)}`}</span>
      </p>
      <DataTable
        id="deals"
        noun={d.count}
        rows={deals}
        rowKey={(x) => x.id}
        rowHref={(x) => `/app/pipeline/${x.id}`}
        exportName="deals"
        views={[
          {
            key: 'winback',
            label: labels.lost.winBack,
            state: {
              filters: [{ col: 'revisit', op: 'filled', value: '' }],
              match: 'all',
              sort: { key: 'revisit', dir: 1 },
              cols: null,
            },
          },
        ]}
        columns={[
          {
            key: 'revisit',
            label: d.revisitOn,
            hidden: true,
            value: (x) => x.revisitOn ?? null,
            filter: 'date',
            render: (x) => (x.revisitOn ? formatDate(x.revisitOn) : '—'),
          },
          {
            key: 'lostTo',
            label: d.lostTo,
            hidden: true,
            value: (x) => x.lostTo ?? null,
            render: (x) => x.lostTo ?? '—',
          },
          {
            key: 'deal',
            label: t.col.deal!,
            fixed: true,
            value: (x) => x.name,
            render: (x) => (
              <>
                {/* Won deals read green and lost deals red in the list (Pipedrive). */}
                <DealHoverCard deal={x} pipeline={pipeline}>
                  <Link to={`/app/pipeline/${x.id}`} className={`cell-main${stageOf(x)?.kind === 'won' ? ' text-success' : stageOf(x)?.kind === 'lost' ? ' text-danger' : ''}`} onClick={(e) => e.stopPropagation()}>
                    {x.name}
                  </Link>
                </DealHoverCard>
                <span className="cell-sub">{dealNumber(x.number)}</span>
              </>
            ),
          },
          {
            key: 'client',
            label: t.col.client!,
            value: (x) => x.clientName,
            render: (x) => x.clientName ?? '—',
          },
          {
            key: 'stage',
            label: t.col.stage!,
            value: (x) => stageOf(x)?.name,
            filter: pipeline.stages.map((st) => ({
              value: st.name,
              label: st.name,
            })),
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
          {
            key: 'value',
            label: t.col.value!,
            align: 'end',
            value: (x) => x.value,
            filter: 'number',
            // Pipedrive: a pencil on hover edits the value in place.
            render: (x) => (can('deals.edit') ? <InlineEdit label={t.col.value!} display={inrShort(x.value)} initial={x.value != null ? String(x.value) : ''} onSave={(v) => patchAll([x], { value: v ? Number(v.replace(/[^\d]/g, '')) : null })} /> : inrShort(x.value)),
          },
          ...(pipeline.probabilityEnabled === false ? [] : [{
            key: 'weighted',
            label: t.col.weighted!,
            align: 'end' as const,
            value: (x: DealCard) => (stageOf(x)?.kind === 'open' ? w(x) : null),
            filter: 'number' as const,
            render: (x: DealCard) => (stageOf(x)?.kind === 'open' ? inrShort(w(x)) : '—'),
          }]),
          {
            key: 'close',
            label: t.col.close!,
            value: (x) => x.expectedCloseDate,
            filter: 'date',
            render: (x) => {
              const shown = x.expectedCloseDate ? shortDate(x.expectedCloseDate) : '—';
              return can('deals.edit') ? <InlineEdit label={t.col.close!} type="date" display={shown} initial={x.expectedCloseDate ?? ''} onSave={(v) => patchAll([x], { expectedCloseDate: v || null })} /> : shown;
            },
          },
          {
            key: 'next',
            label: t.col.next!,
            value: (x) => nextStep(x)?.text,
            render: (x) => {
              const step = nextStep(x);
              return <span className={step?.late ? 'text-danger' : undefined}>{step?.text ?? '—'}</span>;
            },
          },
          {
            key: 'age',
            label: t.col.age!,
            value: (x) => daysInStage(x.stageChangedAt),
            filter: 'number',
            render: (x) => d.daysInStage(daysInStage(x.stageChangedAt)),
          },
          {
            key: 'source',
            label: t.col.source!,
            value: (x) => labelOf(options?.sources, x.source ?? null),
            render: (x) => labelOf(options?.sources, x.source ?? null) || '—',
          },
          {
            key: 'owner',
            label: t.col.owner!,
            value: (x) => x.ownerName,
            filter: 'people',
            render: (x) =>
              x.ownerName ? (
                <span className="cell-person">
                  <Initials name={x.ownerName} small title={false} />
                  {x.ownerName}
                </span>
              ) : (
                '—'
              ),
          },
          // The firm's own fields as optional columns (Settings > Fields).
          ...fieldColumns(customFields, members),
        ]}
        bulk={
          can('deals.edit')
            ? [
                {
                  label: d.bulkOwner,
                  people: true,
                  run: (list: DealCard[], v?: string) => patchAll(list, { ownerId: v }),
                },
                {
                  label: d.bulkStage,
                  choices: openStages.map((st) => ({
                    value: st.id,
                    label: st.name,
                  })),
                  run: (list: DealCard[], v?: string) =>
                    patchAll(
                      list.filter((x) => stageOf(x)?.kind === 'open'),
                      { stageId: v },
                    ),
                },
                // Pipedrive's selection bar: Schedule activities, Bulk edit, Archive (or Unarchive) and delete.
                ...(can('tasks.create') ? [{ label: dl.scheduleActivities, run: () => undefined, dialog: (list: DealCard[], done: (saved: boolean) => void) => <BulkTaskDialog targets={list.map((x) => ({ dealId: x.id }))} noun={dl.dealsNoun} onClose={done} /> }] : []),
                { label: dl.bulkEdit, run: () => undefined, dialog: (list: DealCard[], done: (saved: boolean) => void) => <BulkEditPanel deals={list} pipeline={pipeline} onClose={done} /> },
                archived
                  ? { label: dl.unarchive, run: (list: DealCard[]) => archive(list, false) }
                  : { label: dl.archive, confirm: dl.archiveConfirm, run: (list: DealCard[]) => archive(list, true) },
                ...(can('deals.delete') ? [{ label: labels.common.delete, confirm: dl.deleteConfirm, run: (list: DealCard[]) => removeAll(list) }] : []),
              ]
            : []
        }
      />
    </div>
  );
}


/**
 * Pipedrive's forecast view: deals in columns by month (or week or quarter) of expected close date, each column with
 * its open value, "+ won" in green and the total; cards carry a green bar for how far along the pipeline they are.
 * Dragging a card to another column changes its expected close date.
 */
function Forecast({ pipeline }: { pipeline: Pipeline; query?: URLSearchParams }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { can } = useSession();
  const [nowMs] = useState(() => Date.now());
  const [shift, setShift] = useState(0);
  const [interval, setIntervalKind] = useState<'week' | 'month' | 'quarter'>(() => (localStorage.getItem('archcrm.fc.interval') as 'week' | 'month' | 'quarter') ?? 'month');
  const [count, setCount] = useState<number>(() => Number(localStorage.getItem('archcrm.fc.cols')) || 4);
  const [showBy, setShowBy] = useState<'close' | 'created'>(() => (localStorage.getItem('archcrm.fc.by') as 'close' | 'created') ?? 'close');
  const [wonFirst, setWonFirst] = useState(() => localStorage.getItem('archcrm.fc.arrange') !== 'open');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const keep = (k: string, v: string) => localStorage.setItem(k, v);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 3 } }));
  const q = new URLSearchParams({ pipelineId: pipeline.id, closed: 'all' });
  const key = ['deals', 'forecast-board', q.toString()];
  const data = useQuery({ queryKey: key, queryFn: () => api<BoardData>(`/api/deals?${q}`) });
  if (data.isPending) return <Loading />;
  if (!data.data) return <ErrorNotice error={data.error} />;

  const stageOf = (x: DealCard) => pipeline.stages.find((st) => st.id === x.stageId);
  const openOrder = pipeline.stages.filter((st) => st.kind === 'open');
  // Period starts, in India: weeks from Monday, months, quarters.
  const today = new Date(nowMs + 330 * 60_000);
  const baseStart = (() => {
    const y = today.getUTCFullYear();
    const m = today.getUTCMonth();
    if (interval === 'week') {
      const dd = new Date(Date.UTC(y, m, today.getUTCDate()));
      dd.setUTCDate(dd.getUTCDate() - ((dd.getUTCDay() + 6) % 7));
      return dd;
    }
    return new Date(Date.UTC(y, interval === 'quarter' ? m - (m % 3) : m, 1));
  })();
  const periodStart = (i: number) => {
    const dd = new Date(baseStart);
    if (interval === 'week') dd.setUTCDate(dd.getUTCDate() + 7 * i);
    else dd.setUTCMonth(dd.getUTCMonth() + (interval === 'quarter' ? 3 : 1) * i);
    return dd;
  };
  const periods = Array.from({ length: count }, (_, i) => {
    const from = periodStart(shift + i);
    const to = periodStart(shift + i + 1);
    const label =
      interval === 'week'
        ? `${new Date(from).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })} – ${new Date(to.getTime() - 86_400_000).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })}`
        : interval === 'quarter'
          ? `Q${Math.floor(from.getUTCMonth() / 3) + 1} ${from.getUTCFullYear()}`
          : from.toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    return { id: from.toISOString().slice(0, 10), from, to, label };
  });
  const dateOf = (x: DealCard) => {
    const kind = stageOf(x)?.kind;
    if (kind === 'won' && x.closedAt) return new Date(new Date(x.closedAt).getTime() + 330 * 60_000);
    if (showBy === 'created') return x.createdAt ? new Date(new Date(x.createdAt).getTime() + 330 * 60_000) : null;
    return x.expectedCloseDate ? new Date(`${x.expectedCloseDate}T00:00:00Z`) : null;
  };
  const inPeriod = (x: DealCard, pr: (typeof periods)[number]) => {
    const kind = stageOf(x)?.kind;
    if (kind === 'lost') return false;
    const dt = dateOf(x);
    return Boolean(dt && dt >= pr.from && dt < pr.to);
  };
  const progress = (x: DealCard) => {
    const st = stageOf(x);
    if (st?.kind === 'won') return 100;
    const i = openOrder.findIndex((o) => o.id === x.stageId);
    return Math.round(((i + 1) / (openOrder.length + 1)) * 100);
  };
  const deals = data.data.deals;
  const active = deals.find((x) => x.id === activeId);

  const onDragEnd = async (e: DragEndEvent) => {
    setActiveId(null);
    const id = String(e.active.id);
    const pr = periods.find((x) => x.id === (e.over ? String(e.over.id) : ''));
    const deal = deals.find((x) => x.id === id);
    if (!pr || !deal || stageOf(deal)?.kind !== 'open' || inPeriod(deal, pr)) return;
    // Keep the day of the month where the period allows it, as Pipedrive moves the date into the new column.
    const old = deal.expectedCloseDate ? new Date(`${deal.expectedCloseDate}T00:00:00Z`) : pr.from;
    const target = new Date(pr.from);
    if (interval !== 'week') {
      target.setUTCDate(Math.min(old.getUTCDate(), new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate()));
      if (interval === 'quarter') target.setUTCMonth(pr.from.getUTCMonth() + (old.getUTCMonth() % 3));
    }
    const day = target.toISOString().slice(0, 10);
    setError(null);
    queryClient.setQueryData<BoardData>(key, (prev) => prev && { ...prev, deals: prev.deals.map((x) => (x.id === id ? { ...x, expectedCloseDate: day } : x)) });
    try {
      await api(`/api/deals/${id}`, { method: 'PATCH', json: { expectedCloseDate: day } });
      toast(t.closeDateMoved(formatDate(day)));
    } catch (err) {
      setError(err as Error);
    }
    await queryClient.invalidateQueries({ queryKey: ['deals'] });
  };

  return (
    <div className="pd-fc">
      <div className="pd-fc-bar">
        <IconButton appearance="subtle" icon={ChevronDoubleLeftIcon} label={t.fcBack(count)} onClick={() => setShift(shift - count)} />
        <IconButton appearance="subtle" icon={ChevronLeftIcon} label={t.fcPrev} onClick={() => setShift(shift - 1)} />
        <Button onClick={() => setShift(0)}>{labels.calendar.today}</Button>
        <IconButton appearance="subtle" icon={ChevronRightIcon} label={t.fcNext} onClick={() => setShift(shift + 1)} />
        <IconButton appearance="subtle" icon={ChevronDoubleRightIcon} label={t.fcForward(count)} onClick={() => setShift(shift + count)} />
        <span className="spacer" />
        <DropdownMenu<HTMLButtonElement>
          shouldRenderToParent
          placement="bottom-end"
          trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => <IconButton {...props} ref={triggerRef} icon={SettingsIcon} label={t.fcSettings} />}
        >
          <DropdownItemGroup title={t.fcShowBy}>
            {(['close', 'created'] as const).map((k) => (
              <DropdownItem key={k} isSelected={showBy === k} onClick={() => { setShowBy(k); keep('archcrm.fc.by', k); }}>{t.fcShowByOpts[k]}</DropdownItem>
            ))}
          </DropdownItemGroup>
          <DropdownItemGroup title={t.fcArrange} hasSeparator>
            <DropdownItem isSelected={wonFirst} onClick={() => { setWonFirst(true); keep('archcrm.fc.arrange', 'won'); }}>{t.fcWonFirst}</DropdownItem>
            <DropdownItem isSelected={!wonFirst} onClick={() => { setWonFirst(false); keep('archcrm.fc.arrange', 'open'); }}>{t.fcOpenFirst}</DropdownItem>
          </DropdownItemGroup>
          <DropdownItemGroup title={t.fcInterval} hasSeparator>
            {(['week', 'month', 'quarter'] as const).map((k) => (
              <DropdownItem key={k} isSelected={interval === k} onClick={() => { setIntervalKind(k); setShift(0); keep('archcrm.fc.interval', k); }}>{t.fcIntervals[k]}</DropdownItem>
            ))}
          </DropdownItemGroup>
          <DropdownItemGroup title={t.fcColumns} hasSeparator>
            {[3, 4, 5].map((n) => (
              <DropdownItem key={n} isSelected={count === n} onClick={() => { setCount(n); keep('archcrm.fc.cols', String(n)); }}>{String(n)}</DropdownItem>
            ))}
          </DropdownItemGroup>
        </DropdownMenu>
      </div>
      <ErrorNotice error={error} />
      <DndContext sensors={sensors} onDragStart={(e: DragStartEvent) => setActiveId(String(e.active.id))} onDragEnd={(e) => void onDragEnd(e)} onDragCancel={() => setActiveId(null)}>
        <div className={`pd-fc-cols pd-fc-n${count + (showBy === 'close' && deals.some((x) => stageOf(x)?.kind === 'open' && !x.expectedCloseDate) ? 1 : 0)}`}>
          {periods.map((pr) => {
            const list = deals.filter((x) => inPeriod(x, pr));
            const won = list.filter((x) => stageOf(x)?.kind === 'won');
            const open = list.filter((x) => stageOf(x)?.kind === 'open');
            const sum = (l: DealCard[]) => l.reduce((n, x) => n + (x.value ?? 0), 0);
            const weighted = open.reduce((n, x) => n + Math.round(((x.value ?? 0) * (stageOf(x)?.probability ?? 0)) / 100), 0);
            const ordered = wonFirst ? [...won, ...open] : [...open, ...won];
            return (
              <FcColumn key={pr.id} id={pr.id}>
                <header className="pd-fc-head" title={t.fcHeadHint}>
                  <strong>{pr.label}</strong>
                  <span>
                    {inrShort(sum(open))}
                    {won.length > 0 && <span className="text-success">{` + ${inrShort(sum(won))}`}</span>}
                    {` = ${inrShort(sum(open) + sum(won))}`}
                  </span>
                  {open.length > 0 && pipeline.probabilityEnabled !== false && <span className="muted">{t.fcWeighted(inrShort(weighted))}</span>}
                </header>
                <div className="pd-fc-cards">
                  {ordered.length === 0 && <p className="dcol-empty">{t.noDeals}</p>}
                  {ordered.map((x) => (
                    <FcCard key={x.id} deal={x} won={stageOf(x)?.kind === 'won'} pct={progress(x)} disabled={!can('deals.edit') || stageOf(x)?.kind !== 'open'} hidden={x.id === activeId} onOpen={() => navigate(`/app/pipeline/${x.id}`)} />
                  ))}
                </div>
              </FcColumn>
            );
          })}
          {/* Open deals without an expected close date wait here; drag one into a month to give it a date. */}
          {showBy === 'close' && deals.some((x) => stageOf(x)?.kind === 'open' && !x.expectedCloseDate) && (
            <section className="pd-fc-col is-nodate">
              <header className="pd-fc-head">
                <strong>{t.fcNoDate}</strong>
                <span>{inrShort(deals.filter((x) => stageOf(x)?.kind === 'open' && !x.expectedCloseDate).reduce((n, x) => n + (x.value ?? 0), 0))}</span>
              </header>
              <div className="pd-fc-cards">
                {deals
                  .filter((x) => stageOf(x)?.kind === 'open' && !x.expectedCloseDate)
                  .map((x) => (
                    <FcCard key={x.id} deal={x} won={false} pct={progress(x)} disabled={!can('deals.edit')} hidden={x.id === activeId} onOpen={() => navigate(`/app/pipeline/${x.id}`)} />
                  ))}
              </div>
            </section>
          )}
        </div>
        <DragOverlay dropAnimation={null}>{active ? <div className="pd-fc-card is-overlay"><strong>{active.name}</strong></div> : null}</DragOverlay>
      </DndContext>
    </div>
  );
}

function FcColumn({ id, children }: { id: string; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <section ref={setNodeRef} className={`pd-fc-col${isOver ? ' is-over' : ''}`}>
      {children}
    </section>
  );
}

function FcCard({ deal, won, pct, disabled, hidden, onOpen }: { deal: DealCard; won: boolean; pct: number; disabled: boolean; hidden: boolean; onOpen: () => void }) {
  const { setNodeRef, listeners, attributes } = useDraggable({ id: deal.id, disabled });
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} className={`pd-fc-card${won ? ' is-won' : ''}${hidden ? ' is-dragging' : ''}`} role="button" tabIndex={0} onClick={onOpen} onKeyDown={(e) => e.key === 'Enter' && onOpen()}>
      <strong>{deal.name}</strong>
      <span className="muted">{[deal.value != null ? inrShort(deal.value) : null, deal.clientName !== deal.name ? deal.clientName : null].filter(Boolean).join(' · ')}</span>
      {/* The green bar shows how far along the pipeline the deal is. */}
      <meter className="pd-fc-meter" min={0} max={100} value={pct} aria-label={t.fcProgress(pct)} />
    </div>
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
