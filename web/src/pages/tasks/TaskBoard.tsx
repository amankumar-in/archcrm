import { BottomSheet, ChipRow, Fab, SheetChoices } from '../../components/Phone';
import { dragAnnouncements } from '../../lib/dragAnnounce';
import ChevronDownIcon from '@atlaskit/icon/core/chevron-down';
import ChevronLeftIcon from '@atlaskit/icon/core/chevron-left';
import ChevronRightIcon from '@atlaskit/icon/core/chevron-right';
import RefreshIcon from '@atlaskit/icon/core/refresh';
import FlagIcon from '@atlaskit/icon/core/flag';
import LocationIcon from '@atlaskit/icon/core/location';
import OfficeBuildingIcon from '@atlaskit/icon/core/office-building';
import CalendarIcon from '@atlaskit/icon/core/calendar';
import Toggle from '@atlaskit/toggle';
import { Checkbox } from '@atlaskit/checkbox';
import { DropdownItem, DropdownItemCheckbox, DropdownItemCheckboxGroup, DropdownItemGroup, DropdownItemRadio, DropdownItemRadioGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import AddIcon from '@atlaskit/icon/core/add';
import BacklogIcon from '@atlaskit/icon/core/list-checklist';
import BoardIcon from '@atlaskit/icon/core/board';
import ChartIcon from '@atlaskit/icon/core/chart-bar';
import CrossIcon from '@atlaskit/icon/core/cross';
import FilterIcon from '@atlaskit/icon/core/filter';
import LayersIcon from '@atlaskit/icon/core/field-radio-group';
import ListIcon from '@atlaskit/icon/core/list-bulleted';
import SearchIcon from '@atlaskit/icon/core/search';
import ShareIcon from '@atlaskit/icon/core/share';
import ShowMoreHorizontalIcon from '@atlaskit/icon/core/show-more-horizontal';
import SortIcon from '@atlaskit/icon/core/sort-ascending';
import StarIcon from '@atlaskit/icon/core/star-unstarred';
import StarFilledIcon from '@atlaskit/icon/core/star-starred';
import TagIcon from '@atlaskit/icon/core/tag';
import TimelineIcon from '@atlaskit/icon/core/timeline';
import { toast } from '../../components/Toast';
import { useIsMobile } from '../../shell/use-is-mobile';
import { API_URL } from '../../config';
import Button, { IconButton } from '@atlaskit/button/new';
import CheckCircleIcon from '@atlaskit/icon/core/check-circle';
import { PriorityIcon } from '../../components/PriorityIcon';
import { Initials } from '../../components/Initials';
import AttachmentIcon from '@atlaskit/icon/core/attachment';
import CommentIcon from '@atlaskit/icon/core/comment';
import CheckboxCheckedIcon from '@atlaskit/icon/core/checkbox-checked';
import Textfield from '@atlaskit/textfield';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  KeyboardSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader } from '../../components/common';
import { activeWorkspace, api } from '../../lib/api';
import { formatDate, useMembers } from '../../lib/leads';
import { isOverdueTask, workHref, workKey, type BoardData, type BoardTask } from '../../lib/taskboard';
import { labels } from '../../labels';
import { DataTable } from '../../components/DataTable';
import { useSession } from '../../session/SessionProvider';
import { ColumnsModal, TaskPanel } from './TaskPanel';
import { ApprovalsList, useApprovals } from './Approvals';

const t = labels.tasks;
const b = t.board;

type Sort = 'manual' | 'updated' | 'due' | 'priority' | 'created';
const VIEWS = ['backlog', 'board', 'list', 'calendar', 'timeline'] as const;
const viewIcon = { backlog: BacklogIcon, board: BoardIcon, list: ListIcon, calendar: CalendarIcon, timeline: TimelineIcon };

/** Order cards inside a column (Jira's board sort). Manual keeps the order people dragged them into. */
export function sortTasks(list: BoardTask[], sort: Sort) {
  const by = {
    manual: (a: BoardTask, z: BoardTask) => a.position - z.position,
    updated: (a: BoardTask, z: BoardTask) => (z.updatedAt ?? '').localeCompare(a.updatedAt ?? ''),
    created: (a: BoardTask, z: BoardTask) => (z.createdAt ?? '').localeCompare(a.createdAt ?? ''),
    due: (a: BoardTask, z: BoardTask) => (a.dueAt ?? '9999').localeCompare(z.dueAt ?? '9999'),
    priority: (a: BoardTask, z: BoardTask) => (prioRank[a.priority] ?? 9) - (prioRank[z.priority] ?? 9),
  }[sort];
  return [...list].sort(by);
}

/** The old project board address opens the board inside its project. */
export function TaskBoardRoute() {
  const [params] = useSearchParams();
  if (params.get('scope') === 'project' && params.get('project')) {
    const rest = new URLSearchParams(params);
    rest.delete('scope');
    rest.delete('project');
    return <Navigate to={`/app/projects/${params.get('project')}/board${rest.toString() ? `?${rest}` : ''}`} replace />;
  }
  return <TaskBoardPage />;
}

/** A project's board, at /app/projects/:id/board. */
export function ProjectBoardRoute() {
  const { id = '' } = useParams();
  return <TaskBoardPage projectId={id} />;
}

/**
 * Without a project this is "My work" (Jira's For you): tasks from every lead, deal and project, grouped by project,
 * with Assigned to me, Created by me, Watching and All tabs. With a project it is that project's board.
 */
export function TaskBoardPage({ projectId: fixedProject, embedded = false }: { projectId?: string; embedded?: boolean } = {}) {
  const [params, setParams] = useSearchParams();
  const { can, user } = useSession();
  const queryClient = useQueryClient();
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active');
  const scope = fixedProject ? 'project' : (params.get('scope') ?? 'mine');
  const projectId = fixedProject ?? params.get('project') ?? '';
  const view = (params.get('view') ?? (scope === 'project' ? 'board' : 'list')) as (typeof VIEWS)[number];
  // On a phone one column shows at a time, so it opens by due date with overdue work at the top (Jira mobile).
  const defaultSort: Sort = window.matchMedia('(width < 48rem)').matches ? 'due' : 'updated';
  const sort = (params.get('sort') ?? defaultSort) as Sort;
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [editingColumns, setEditingColumns] = useState(false);
  const [insights, setInsights] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [searchOpen, setSearchOpen] = useState(() => Boolean(params.get('q')));
  const [quickOpen, setQuickOpen] = useState(false);
  const [phoneColumn, setPhoneColumn] = useState<string | null>(null);
  const isMobile = useIsMobile();
  const [starred, setStarred] = useState<string[]>(() => JSON.parse(localStorage.getItem('archcrm.tasks.starred') ?? '[]') as string[]);
  const navigate = useNavigate();
  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    setParams(next, { replace: true });
  };
  const filters = ['assignee', 'label', 'priority', 'due'] as const;
  const approving = scope === 'approvals';
  const waiting = useApprovals().data?.approvals.length ?? 0;
  const qs = new URLSearchParams({ scope: approving ? 'mine' : scope === 'project' && !projectId ? 'all' : scope });
  if (scope === 'project' && projectId) qs.set('projectId', projectId);
  for (const f of filters) if (params.get(f)) qs.set(f, params.get(f) as string);
  if (params.get('q')) qs.set('q', params.get('q') as string);
  const key = ['task-board', qs.toString()];
  const query = useQuery({ queryKey: key, queryFn: () => api<BoardData>(`/api/task-board?${qs.toString()}`), placeholderData: keepPreviousData });
  const projects = useQuery({ queryKey: ['projects', 'picker'], queryFn: () => api<{ projects: Array<{ id: string; name: string; clientName: string; status?: string }> }>('/api/projects?status=active'), enabled: can('projects.view') });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['task-board'] });
  const data = query.data;
  // Snags and RFIs open on their project; tasks open in the task view (one place to open any work item).
  const openItem = (id: string) => {
    const it = data?.tasks.find((x) => x.id === id);
    const href = it ? workHref(it) : null;
    if (href) navigate(href);
    else set({ task: id });
  };
  const openId = params.get('task');
  const project = projects.data?.projects.find((p) => p.id === projectId);
  // Trade swimlanes by default once cards carry trade labels, as on the reference board.
  const group = params.get('group') ?? (scope !== 'project' ? 'project' : data?.tasks.some((x) => x.labels.length) ? 'label' : '');
  const boardKey = scope === 'project' ? `p:${projectId}` : scope;
  const isStarred = starred.includes(boardKey);
  const anyFilter = filters.some((f) => params.get(f)) || params.get('q');
  const title = scope === 'project' ? (project?.name ?? b.projectBoard) : b.myWork;
  const overdue = (data?.tasks ?? []).filter(isOverdueTask).length;
  const pickedLabels = (params.get('label') ?? '').split(',').filter(Boolean);

  const quickAdd = async (statusId: string, text: string) => {
    await api('/api/tasks', {
      method: 'POST',
      json: { title: text, statusId, priority: 'normal', assignedTo: scope === 'mine' ? user?.id : undefined, projectId: scope === 'project' && projectId ? projectId : undefined },
    });
    await refresh();
  };

  const exportCsv = () => {
    if (!data) return;
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const statusName = (id: string) => data.statuses.find((st) => st.id === id)?.name ?? '';
    const rows = data.tasks.map((x) => [workKey(x), x.title, statusName(x.statusId), x.assignedName, x.priority, x.dueAt ? formatDate(x.dueAt) : '', x.location, x.labels.map((id) => data.labels.find((l) => l.id === id)?.name).join('; ')].map(esc).join(','));
    const url = URL.createObjectURL(new Blob([`\uFEFF${[b.csvHead, ...rows].join('\n')}`], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'tasks.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  if (isMobile) {
    const members2 = members;
    const filterCount = ['assignee', 'label', 'priority', 'due'].filter((k) => params.get(k)).length + (sort !== defaultSort ? 1 : 0);
    const chips = [
      params.get('assignee') && { key: 'assignee', label: members2.find((m) => m.userId === params.get('assignee'))?.name ?? b.assignee, onRemove: () => set({ assignee: null }) },
      ...pickedLabels.map((id) => ({ key: `l${id}`, label: data?.labels.find((x) => x.id === id)?.name ?? b.label, onRemove: () => set({ label: pickedLabels.filter((k) => k !== id).join(',') || null }) })),
      params.get('priority') && { key: 'priority', label: t.priorities[params.get('priority')!] ?? '', onRemove: () => set({ priority: null }) },
      params.get('due') && { key: 'due', label: b.dues[params.get('due')!] ?? '', onRemove: () => set({ due: null }) },
      sort !== defaultSort && { key: 'sort', label: b.sorts[sort], onRemove: () => set({ sort: null }) },
    ].filter(Boolean) as Array<{ key: string; label: string; onRemove: () => void }>;
    return (
      <div className="taskboard-page ph-page">
        {/* One row, as on Jira mobile: title, then search, filter, view and more as icons. Search opens in place. */}
        {searchOpen ? (
          <div className="ph-titlebar">
            <label className="ph-search-field">
              <SearchIcon label="" color="currentColor" />
              <input
                type="search"
                inputMode="search"
                autoFocus
                value={search}
                placeholder={b.searchDots}
                aria-label={b.searchDots}
                onChange={(e) => {
                  setSearch(e.currentTarget.value);
                  set({ q: e.currentTarget.value.trim() || null });
                }}
              />
            </label>
            <button
              type="button"
              className="link-button"
              onClick={() => {
                setSearchOpen(false);
                setSearch('');
                set({ q: null });
              }}
            >
              {labels.common.cancel}
            </button>
          </div>
        ) : (
          <div className="ph-titlebar">
            <h1 className="ph-title">{scope === 'project' ? title : b.myWork}</h1>
            {overdue > 0 && (
              <button type="button" className="tb-pill is-late" aria-pressed={params.get('due') === 'overdue'} onClick={() => set({ due: params.get('due') === 'overdue' ? null : 'overdue' })}>
                {b.overdueCount(overdue)}
              </button>
            )}
            <span className="spacer" />
            <IconButton appearance="subtle" icon={SearchIcon} label={b.searchDots} onClick={() => setSearchOpen(true)} />
            <span className="ph-icon-badge">
              <IconButton appearance="subtle" icon={FilterIcon} label={filterCount ? labels.phone.filtersN(filterCount) : labels.phone.filters} isSelected={filterCount > 0} onClick={() => setShowFilters(true)} />
              {filterCount > 0 && <span className="ph-filter-count">{filterCount}</span>}
            </span>
            <DropdownMenu<HTMLButtonElement>
              placement="bottom-end"
              shouldRenderToParent
              trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => <IconButton {...props} ref={triggerRef} appearance="subtle" icon={viewIcon[view as 'list' | 'board' | 'calendar'] ?? ListIcon} label={`${b.views}: ${b.viewNames[view as 'list']}`} />}
            >
              <DropdownItemGroup>
                {(['list', 'board', 'calendar'] as const).map((v) => (
                  <DropdownItem key={v} isSelected={view === v} onClick={() => set({ view: v === (scope === 'project' ? 'board' : 'list') ? null : v })}>
                    {b.viewNames[v]}
                  </DropdownItem>
                ))}
              </DropdownItemGroup>
            </DropdownMenu>
            <DropdownMenu<HTMLButtonElement>
              placement="bottom-end"
              shouldRenderToParent
              trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => <IconButton {...props} ref={triggerRef} appearance="subtle" icon={ShowMoreHorizontalIcon} label={b.more} />}
            >
              <DropdownItemGroup>
                <DropdownItem
                  onClick={async () => {
                    await navigator.clipboard?.writeText(window.location.href).catch(() => undefined);
                    toast(b.linkCopied);
                  }}
                >
                  {b.share}
                </DropdownItem>
                <DropdownItem onClick={() => setInsights(true)}>{b.insights}</DropdownItem>
                <DropdownItem onClick={exportCsv}>{b.exportCsv}</DropdownItem>
              </DropdownItemGroup>
            </DropdownMenu>
          </div>
        )}
        {scope !== 'project' && (
          <div className="ph-chips ph-scopes" role="tablist" aria-label={b.whose}>
            {(['mine', 'created', 'watching', 'all', 'approvals'] as const).map((k) => (
              <button key={k} type="button" role="tab" aria-selected={scope === k} className={scope === k ? 'ph-choice is-on' : 'ph-choice'} onClick={() => set({ scope: k === 'mine' ? null : k })}>
                {k === 'approvals' && waiting ? `${b.scopes[k]} (${waiting})` : b.scopes[k]}
              </button>
            ))}
          </div>
        )}
        <ChipRow chips={chips} onClearAll={() => set({ assignee: null, label: null, priority: null, due: null, sort: null })} />
        <ErrorNotice error={query.error} />
        {approving ? (
          <ApprovalsList />
        ) : !data ? (
          <Loading />
        ) : view === 'board' ? (
          <PhoneBoard data={data} sort={sort} onOpen={openItem} onColumn={setPhoneColumn} />
        ) : view === 'calendar' ? (
          <PhoneTaskAgenda data={data} onOpen={openItem} />
        ) : (
          <MyWorkList data={data} projects={projects.data?.projects ?? []} onOpen={openItem} />
        )}
        <BottomSheet open={showFilters} title={labels.phone.filters} onClose={() => setShowFilters(false)} onClear={() => set({ assignee: null, label: null, priority: null, due: null, sort: null })}>
          {members2.length > 1 && <SheetChoices title={b.assignee} options={members2.map((m) => ({ value: m.userId, label: m.name }))} value={params.get('assignee') ? [params.get('assignee')!] : []} onChange={(v) => set({ assignee: v[0] ?? null })} />}
          <SheetChoices title={b.due} options={Object.entries(b.dues).map(([value, label]) => ({ value, label }))} value={params.get('due') ? [params.get('due')!] : []} onChange={(v) => set({ due: v[0] ?? null })} />
          <SheetChoices title={b.priority} options={Object.entries(t.priorities).map(([value, label]) => ({ value, label }))} value={params.get('priority') ? [params.get('priority')!] : []} onChange={(v) => set({ priority: v[0] ?? null })} />
          {(data?.labels.length ?? 0) > 0 && <SheetChoices multi title={b.label} options={data!.labels.map((x) => ({ value: x.id, label: x.name }))} value={pickedLabels} onChange={(v) => set({ label: v.join(',') || null })} />}
          <SheetChoices title={b.sortBy} options={(Object.keys(b.sorts) as Sort[]).map((k) => ({ value: k, label: b.sorts[k] }))} value={[sort]} onChange={(v) => set({ sort: !v[0] || v[0] === defaultSort ? null : v[0] })} />
        </BottomSheet>
        {insights && data && (
          <BottomSheet open title={b.insights} onClose={() => setInsights(false)}>
            <Insights data={data} onClose={() => setInsights(false)} />
          </BottomSheet>
        )}
        {can('tasks.create') && data && !openId && !quickOpen && <Fab label={b.createTask} onClick={() => setQuickOpen(true)} />}
        {data && (
          <QuickAddSheet
            open={quickOpen}
            board={data}
            members={members2}
            statusId={view === 'board' ? (phoneColumn ?? data.statuses[0]?.id ?? null) : (data.statuses[0]?.id ?? null)}
            defaultAssignee={scope === 'mine' ? (user?.id ?? null) : null}
            projectId={scope === 'project' ? projectId || null : null}
            onClose={() => setQuickOpen(false)}
            onMore={() => {
              setQuickOpen(false);
              set({ task: 'new' });
            }}
            onCreated={refresh}
          />
        )}
        {openId && data && (
          <TaskPanel
            taskId={openId === 'new' ? null : openId}
            board={data}
            defaults={{ assignedTo: scope === 'mine' ? (user?.id ?? null) : null, projectId: scope === 'project' ? projectId || null : null }}
            onClose={() => set({ task: null })}
            onCreated={(id) => set({ task: id })}
          />
        )}
      </div>
    );
  }

  const taskFilters = (
    <>
        <form
          className="toolbar-search"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            set({ q: search.trim() || null });
          }}
        >
          <Textfield
            isCompact
            aria-label={b.search}
            placeholder={b.searchDots}
            value={search}
            onChange={(e) => setSearch(e.currentTarget.value)}
            onBlur={() => set({ q: search.trim() || null })}
            elemBeforeInput={<span className="input-icon"><SearchIcon label="" color="currentColor" /></span>}
          />
        </form>
        <span className="tb-filters-toggle">
          <Button iconBefore={FilterIcon} isSelected={showFilters} onClick={() => setShowFilters(!showFilters)}>
            {b.filters}
          </Button>
        </span>
        <span className={showFilters ? 'tb-extras is-open' : 'tb-extras'}>
        {members.length > 0 && (
          <span className="avatar-filter" role="group" aria-label={b.assignee}>
            <button type="button" className={!params.get('assignee') ? 'avatar-filter-all is-on' : 'avatar-filter-all'} aria-pressed={!params.get('assignee')} onClick={() => set({ assignee: null })}>
              {b.all}
            </button>
            {members.slice(0, 6).map((m) => (
              <button key={m.userId} type="button" className={params.get('assignee') === m.userId ? 'avatar-filter-item is-on' : 'avatar-filter-item'} aria-pressed={params.get('assignee') === m.userId} title={m.name} onClick={() => set({ assignee: params.get('assignee') === m.userId ? null : m.userId })}>
                <Initials name={m.name} image={m.image} title={false} />
              </button>
            ))}
            {members.length > 6 && (
              <DropdownMenu<HTMLButtonElement>
                shouldRenderToParent
                trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
                  <button {...props} ref={triggerRef} type="button" className="avatar-filter-more">
                    {`+${members.length - 6}`}
                  </button>
                )}
              >
                <DropdownItemGroup>
                  {members.slice(6).map((m) => (
                    <DropdownItem key={m.userId} elemBefore={<Initials name={m.name} image={m.image} small title={false} />} onClick={() => set({ assignee: m.userId })}>
                      {m.name}
                    </DropdownItem>
                  ))}
                </DropdownItemGroup>
              </DropdownMenu>
            )}
          </span>
        )}
        {user && scope === 'project' && (
          <label className="gc-toggle">
            <Toggle isChecked={params.get('assignee') === user.id} onChange={() => set({ assignee: params.get('assignee') === user.id ? null : user.id })} label={b.onlyMine} />
            <span>{b.onlyMine}</span>
          </label>
        )}
        {/* The list sorts by its column headers and Sort by; this sort is for the board, calendar and backlog. */}
        {view !== 'list' && (
        <DropdownMenu<HTMLButtonElement>
          shouldRenderToParent
          trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
            <Button {...props} ref={triggerRef} iconBefore={SortIcon} iconAfter={ChevronDownIcon}>
              {b.sorts[sort]}
            </Button>
          )}
        >
          <DropdownItemRadioGroup id="task-sort" title={b.sortBy}>
            {(Object.keys(b.sorts) as Sort[]).map((k) => (
              <DropdownItemRadio key={k} id={k} isSelected={sort === k} onClick={() => set({ sort: k === defaultSort ? null : k })}>
                {b.sorts[k]}
              </DropdownItemRadio>
            ))}
          </DropdownItemRadioGroup>
        </DropdownMenu>
        )}
        <DropdownMenu<HTMLButtonElement>
          shouldRenderToParent
          trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
            <Button {...props} ref={triggerRef} iconBefore={TagIcon} iconAfter={ChevronDownIcon} isSelected={pickedLabels.length > 0}>
              {pickedLabels.length === 1 ? (data?.labels.find((x) => x.id === pickedLabels[0])?.name ?? b.label) : pickedLabels.length > 1 ? `${b.label} (${pickedLabels.length})` : b.label}
            </Button>
          )}
        >
          <DropdownItemCheckboxGroup id="task-label" title={b.label}>
            {(data?.labels ?? []).map((x) => (
              <DropdownItemCheckbox
                key={x.id}
                id={x.id}
                isSelected={pickedLabels.includes(x.id)}
                onClick={() => {
                  const next = pickedLabels.includes(x.id) ? pickedLabels.filter((k) => k !== x.id) : [...pickedLabels, x.id];
                  set({ label: next.join(',') || null });
                }}
              >
                <span className="dd-label">
                  <span className={`tlabel tlabel-${x.color}`}>{x.name}</span>
                </span>
              </DropdownItemCheckbox>
            ))}
          </DropdownItemCheckboxGroup>
          {pickedLabels.length > 0 && (
            <DropdownItemGroup hasSeparator>
              <DropdownItem onClick={() => set({ label: null })}>{b.clear}</DropdownItem>
            </DropdownItemGroup>
          )}
        </DropdownMenu>
        <DropdownMenu<HTMLButtonElement>
          shouldRenderToParent
          trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
            <Button {...props} ref={triggerRef} iconBefore={FilterIcon} iconAfter={ChevronDownIcon} isSelected={Boolean(params.get('priority') || params.get('due'))}>
              {b.more}
            </Button>
          )}
        >
          <DropdownItemRadioGroup id="task-priority" title={b.priority}>
            <DropdownItemRadio id="any" isSelected={!params.get('priority')} onClick={() => set({ priority: null })}>{b.anyPriority}</DropdownItemRadio>
            {Object.entries(t.priorities).map(([k, name]) => (
              <DropdownItemRadio key={k} id={k} isSelected={params.get('priority') === k} onClick={() => set({ priority: k })}>
                {name}
              </DropdownItemRadio>
            ))}
          </DropdownItemRadioGroup>
          <DropdownItemRadioGroup id="task-due" title={b.due} hasSeparator>
            <DropdownItemRadio id="any" isSelected={!params.get('due')} onClick={() => set({ due: null })}>{b.anyDue}</DropdownItemRadio>
            {Object.entries(b.dues).map(([k, name]) => (
              <DropdownItemRadio key={k} id={k} isSelected={params.get('due') === k} onClick={() => set({ due: k })}>
                {name}
              </DropdownItemRadio>
            ))}
          </DropdownItemRadioGroup>
        </DropdownMenu>
        {(view === 'board' || view === 'timeline') && (
          <DropdownMenu<HTMLButtonElement>
            shouldRenderToParent
            trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
              <Button {...props} ref={triggerRef} iconBefore={LayersIcon} iconAfter={ChevronDownIcon}>
                {b.groups[group] ?? b.groupNone}
              </Button>
            )}
          >
            <DropdownItemRadioGroup id="task-group" title={b.groupBy}>
              <DropdownItemRadio id="none" isSelected={!group} onClick={() => set({ group: 'none' })}>{b.groupNone}</DropdownItemRadio>
              {Object.entries(b.groups).map(([k, name]) => (
                <DropdownItemRadio key={k} id={k} isSelected={group === k} onClick={() => set({ group: k })}>
                  {name}
                </DropdownItemRadio>
              ))}
            </DropdownItemRadioGroup>
          </DropdownMenu>
        )}
        {anyFilter && (
          <Button
            appearance="subtle"
            onClick={() => {
              setSearch('');
              set({ assignee: null, label: null, priority: null, due: null, q: null });
            }}
          >
            {b.clear}
          </Button>
        )}
        <span className="spacer" />
        <Button iconBefore={ChartIcon} isSelected={insights} onClick={() => setInsights(!insights)}>
          {b.insights}
        </Button>
        </span>
    </>
  );
  return (
    <div className="taskboard-page">
      {!embedded && (<PageHeader
        crumbs={scope === 'project' ? [{ label: labels.nav.projects, to: '/app/projects' }, { label: project?.name ?? b.projectBoard, to: `/app/projects/${projectId}` }] : [{ label: b.myWork, to: '/app/tasks' }]}
        title={
          <span className="tb-title">
            <DropdownMenu<HTMLButtonElement>
              shouldRenderToParent
              trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
                <button {...props} ref={triggerRef} type="button" className="tb-switch" aria-label={b.switchBoard}>
                  {scope === 'project' ? b.executionBoard : title}
                  <ChevronDownIcon label="" color="currentColor" />
                </button>
              )}
            >
              <DropdownItemGroup title={b.boards}>
                <DropdownItem onClick={() => navigate('/app/tasks')}>{b.myWork}</DropdownItem>
              </DropdownItemGroup>
              {(projects.data?.projects.length ?? 0) > 0 && (
                <DropdownItemGroup title={b.projectBoards} hasSeparator>
                  {projects.data!.projects.map((p) => (
                    <DropdownItem key={p.id} description={p.clientName} onClick={() => navigate(`/app/projects/${p.id}/board`)}>
                      {p.name}
                    </DropdownItem>
                  ))}
                </DropdownItemGroup>
              )}
            </DropdownMenu>
            {overdue ? (
              <button type="button" className="tb-pill is-late" aria-pressed={params.get('due') === 'overdue'} title={b.showOverdue} onClick={() => set({ due: params.get('due') === 'overdue' ? null : 'overdue' })}>
                {b.overdueCount(overdue)}
              </button>
            ) : (
              <span className="tb-pill is-ok">{b.onTrack}</span>
            )}
          </span>
        }
        actions={
          <span className="quick-actions">
            {isMobile ? (
              <IconButton
                icon={ShareIcon}
                label={b.share}
                onClick={async () => {
                  await navigator.clipboard?.writeText(window.location.href).catch(() => undefined);
                  toast(b.linkCopied);
                }}
              />
            ) : (
              <Button
                iconBefore={ShareIcon}
                onClick={async () => {
                  await navigator.clipboard?.writeText(window.location.href).catch(() => undefined);
                  toast(b.linkCopied);
                }}
              >
                {b.share}
              </Button>
            )}
            <IconButton
              icon={isStarred ? StarFilledIcon : StarIcon}
              label={isStarred ? b.unstar : b.star}
              isSelected={isStarred}
              onClick={() => {
                const next = isStarred ? starred.filter((k) => k !== boardKey) : [...starred, boardKey];
                setStarred(next);
                localStorage.setItem('archcrm.tasks.starred', JSON.stringify(next));
                toast(isStarred ? b.unstarred : b.starred);
              }}
            />
            <DropdownMenu<HTMLButtonElement>
              placement="bottom-end"
              shouldRenderToParent
              trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => <IconButton {...props} ref={triggerRef} icon={ShowMoreHorizontalIcon} label={b.more} />}
            >
              <DropdownItemGroup>
                {can('settings.workspace') && <DropdownItem onClick={() => setEditingColumns(true)}>{b.editColumns}</DropdownItem>}
                <DropdownItem onClick={exportCsv}>{b.exportCsv}</DropdownItem>
                <DropdownItem onClick={() => setInsights(true)}>{b.insights}</DropdownItem>
              </DropdownItemGroup>
            </DropdownMenu>
            {can('tasks.create') && data && (
              <Button appearance="primary" iconBefore={AddIcon} onClick={() => set({ task: 'new' })}>
                {b.createTask}
              </Button>
            )}
          </span>
        }
      />)}
      <div className="tb-tabs" role="tablist" aria-label={b.views}>
        {VIEWS.map((v) => {
          const Icon = viewIcon[v];
          return (
            <button key={v} type="button" role="tab" aria-selected={view === v} className={view === v ? 'tb-tab is-active' : 'tb-tab'} onClick={() => set({ view: v === (scope === 'project' ? 'board' : 'list') ? null : v })}>
              <Icon label="" color="currentColor" />
              <span className="tb-tab-text">{b.viewNames[v]}</span>
            </button>
          );
        })}
      </div>
      {scope !== 'project' && (
        <div className="tb-scopes" role="tablist" aria-label={b.whose}>
          {(['mine', 'created', 'watching', 'all', 'approvals'] as const).map((k) => (
            <button key={k} type="button" role="tab" aria-selected={scope === k} className={scope === k ? 'lpill is-on' : 'lpill'} onClick={() => set({ scope: k === 'mine' ? null : k })}>
              {k === 'approvals' && waiting ? `${b.scopes[k]} (${waiting})` : b.scopes[k]}
            </button>
          ))}
        </div>
      )}
      {/* In the list view these filters join the table's own toolbar, so there is one filter row (one app, one list). */}
      {view !== 'list' && !approving && <div className="toolbar tb-filters">{taskFilters}</div>}
      <ErrorNotice error={query.error} />
      <div className={insights ? 'tb-body has-insights' : 'tb-body'}>
        <div className="tb-main">
          {approving ? (
            <ApprovalsList />
          ) : !data ? (
            <Loading />
          ) : view === 'list' ? (
            // One task list everywhere (My work and a project board): the shared table, grouped by linked record in My work.
            <TaskList data={data} onOpen={openItem} mine={scope !== 'project'} toolbar={taskFilters} />
          ) : view === 'calendar' ? (
            <TaskCalendar data={data} onOpen={openItem} />
          ) : view === 'backlog' ? (
            <Backlog data={data} sort={sort} canCreate={can('tasks.create')} onOpen={openItem} onQuickAdd={quickAdd} />
          ) : view === 'timeline' ? (
            <Timeline data={data} group={group === 'none' ? '' : group} onOpen={openItem} />
          ) : (
            <Lanes data={data} group={group === 'none' ? '' : group} render={(lane, inLane) => <Board data={lane} inLane={inLane} sort={sort} queryKey={key} canEdit={can('tasks.edit')} canCreate={can('tasks.create')} onOpen={openItem} onQuickAdd={quickAdd} onManual={() => set({ sort: 'manual' })} />} />
          )}
        </div>
        {insights && data && <Insights data={data} onClose={() => setInsights(false)} />}
      </div>
      {openId && data && (
        <TaskPanel
          taskId={openId === 'new' ? null : openId}
          board={data}
          defaults={{ assignedTo: scope === 'mine' ? (user?.id ?? null) : null, projectId: scope === 'project' ? projectId || null : null }}
          onClose={() => set({ task: null })}
          onCreated={(id) => set({ task: id })}
        />
      )}
      {editingColumns && data && <ColumnsModal statuses={data.statuses} onClose={() => setEditingColumns(false)} />}
    </div>
  );
}

/** My work as a list grouped by project (Jira's For you): each group links to its project's board. */
function MyWorkList({ data, projects, onOpen }: { data: BoardData; projects: Array<{ id: string; name: string; clientName: string }>; onOpen: (id: string) => void }) {
  const queryClient = useQueryClient();
  const groups = new Map<string, { name: string; to: string | null; kind: 'project' | 'deal' | 'lead' | 'none'; tasks: BoardTask[] }>();
  // Open work first by due date, finished work after it.
  for (const x of [...sortTasks(data.tasks.filter((y) => y.status !== 'done'), 'due'), ...data.tasks.filter((y) => y.status === 'done')]) {
    const g = x.projectId
      ? { key: `p${x.projectId}`, name: x.projectName ?? b.noProject, to: `/app/projects/${x.projectId}/board`, kind: 'project' as const }
      : x.dealId
        ? { key: `d${x.dealId}`, name: x.dealName ?? '', to: `/app/pipeline/${x.dealId}`, kind: 'deal' as const }
        : x.leadId
          ? { key: `l${x.leadId}`, name: x.leadName ?? '', to: `/app/leads/${x.leadId}`, kind: 'lead' as const }
          : { key: 'none', name: b.noProject, to: null, kind: 'none' as const };
    const cur = groups.get(g.key) ?? { name: g.name, to: g.to, kind: g.kind, tasks: [] };
    cur.tasks.push(x);
    groups.set(g.key, cur);
  }
  const order = [...groups.entries()].sort((a, z) => ({ project: 0, deal: 1, lead: 2, none: 3 })[a[1].kind] - ({ project: 0, deal: 1, lead: 2, none: 3 })[z[1].kind] || a[1].name.localeCompare(z[1].name));
  const toggleDone = async (x: BoardTask) => {
    await api(`/api/tasks/${x.id}`, { method: 'PATCH', json: { status: x.status === 'done' ? 'open' : 'done' } });
    await queryClient.invalidateQueries({ queryKey: ['task-board'] });
  };
  if (!data.tasks.length) {
    return (
      <div className="mw-empty rcard">
        <h2 className="rcard-title">{b.mwEmptyTitle}</h2>
        <p className="muted">{b.mwEmptyBody}</p>
        {projects.length > 0 && (
          <ul className="mw-projects">
            {projects.map((p) => (
              <li key={p.id}>
                <span>
                  <strong>{p.name}</strong>
                  <span className="muted">{` · ${p.clientName}`}</span>
                </span>
                <Link to={`/app/projects/${p.id}/board`}>{b.openBoardShort}</Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }
  return (
    <div className="tbl">
      {order.map(([k, g]) => (
        <section key={k} className="tbl-sec">
          <div className="mw-head">
            <span className={`mw-kind k-${g.kind}`}>{b.groupKinds[g.kind]}</span>
            {g.to ? <Link to={g.to} className="tlane-name">{g.name}</Link> : <span className="tlane-name">{g.name}</span>}
            <span className="tlane-count">{b.taskCount(g.tasks.length)}</span>
            {g.kind === 'project' && g.to && <Link to={g.to} className="mw-board">{b.openBoardShort}</Link>}
          </div>
          <ul className="tbl-list">
            {g.tasks.map((x) => (
              <li key={x.id} className="mw-row">
                <Checkbox aria-label={x.status === 'done' ? b.markOpen : b.markDone} isChecked={x.status === 'done'} onChange={() => void toggleDone(x)} />
                <button type="button" className="tbl-row" onClick={() => onOpen(x.id)}>
                  <span className="tcard-key">{workKey(x)}</span>
                  <span className={x.status === 'done' ? 'tbl-title is-done' : 'tbl-title'}>{x.title}</span>
                  <span className="tbl-labels">
                    {x.labels.map((id) => {
                      const l = data.labels.find((y) => y.id === id);
                      return l ? <span key={id} className={`tlabel tlabel-${l.color}`}>{l.name}</span> : null;
                    })}
                  </span>
                  <span className="tbl-loc">{data.statuses.find((st) => st.id === x.statusId)?.name ?? ''}</span>
                  <span className="tprio-icon" title={t.priorities[x.priority]}>
                    <PriorityIcon priority={x.priority} label={t.priorities[x.priority] ?? x.priority} />
                  </span>
                  {x.dueAt ? <span className={`tcard-due${isOverdueTask(x) ? ' is-late' : x.status === 'done' ? ' is-done' : ''}`}>{formatDate(x.dueAt)}</span> : <span />}
                  {x.assignedName ? <Initials name={x.assignedName} image={x.assignedImage} small /> : <span />}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** A phone board: one column at a time, with column tabs and counts you can tap or swipe (Jira and Trello mobile). */
function PhoneBoard({ data, sort, onOpen, onColumn }: { data: BoardData; sort: Sort; onOpen: (id: string) => void; onColumn: (statusId: string) => void }) {
  const [active, setActiveRaw] = useState(0);
  const setActive = (i: number) => {
    setActiveRaw(i);
    if (data.statuses[i]) onColumn(data.statuses[i]!.id);
  };
  const cols = data.statuses.map((st) => ({ status: st, tasks: sortTasks(data.tasks.filter((x) => x.statusId === st.id), sort) }));
  const scroller = useRef<HTMLDivElement>(null);
  const go = (i: number) => {
    setActive(i);
    scroller.current?.children[i]?.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' });
  };
  return (
    <>
      <div className="ph-coltabs" role="tablist">
        {cols.map((c, i) => (
          <button key={c.status.id} type="button" role="tab" aria-selected={i === active} className={i === active ? 'ph-coltab is-active' : 'ph-coltab'} onClick={() => go(i)}>
            {c.status.name}
            <span className="tcol-count">{c.tasks.length}</span>
          </button>
        ))}
      </div>
      <div
        className="ph-columns"
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          const i = Math.round(el.scrollLeft / el.clientWidth);
          if (i !== active) setActive(i);
        }}
      >
        {cols.map((c) => (
          <section key={c.status.id} className="ph-column" aria-label={c.status.name}>
            {c.tasks.length === 0 ? (
              <p className="ph-empty">{b.noCards}</p>
            ) : (
              c.tasks.map((x) => (
                <button key={x.id} type="button" className="ph-card" onClick={() => onOpen(x.id)}>
                  <CardBody task={x} data={data} />
                </button>
              ))
            )}
          </section>
        ))}
      </div>
    </>
  );
}

/**
 * Quick add on a phone (Jira and Trello mobile): a title, and optionally who and when, then Create. The task lands in
 * the column you were looking at. "More fields" opens the full form.
 */
function QuickAddSheet({ open, board, members, statusId, defaultAssignee, projectId, onClose, onMore, onCreated }: { open: boolean; board: BoardData; members: Array<{ userId: string; name: string }>; statusId: string | null; defaultAssignee: string | null; projectId: string | null; onClose: () => void; onMore: () => void; onCreated: () => Promise<unknown> }) {
  const [title, setTitle] = useState('');
  const [who, setWho] = useState<string | null>(defaultAssignee);
  const [when, setWhen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<Error | null>(null);
  const dueFor = (k: string) => {
    const d = new Date();
    d.setHours(18, 0, 0, 0);
    if (k === 'tomorrow') d.setDate(d.getDate() + 1);
    if (k === 'week') d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7));
    return d.toISOString();
  };
  const status = board.statuses.find((x) => x.id === statusId);
  const save = async () => {
    if (!title.trim() || busy) return;
    setBusy(true);
    setErr(null);
    try {
      await api('/api/tasks', { method: 'POST', json: { title: title.trim(), statusId: statusId ?? undefined, priority: 'normal', assignedTo: who ?? undefined, dueAt: when ? dueFor(when) : undefined, projectId: projectId ?? undefined } });
      await onCreated();
      setTitle('');
      setWhen(null);
      onClose();
    } catch (e) {
      setErr(e as Error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <BottomSheet open={open} title={status ? b.quickAddIn(status.name) : b.createTask} footer="none" onClose={onClose}>
      <form
        className="ph-quick"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <ErrorNotice error={err} />
        <input className="ph-quick-title" autoFocus value={title} placeholder={b.quickAddPlaceholder} aria-label={b.title} onChange={(e) => setTitle(e.currentTarget.value)} />
        {members.length > 1 && <SheetChoices title={b.assignee} options={members.map((m) => ({ value: m.userId, label: m.name }))} value={who ? [who] : []} onChange={(v) => setWho(v[0] ?? null)} />}
        <SheetChoices title={b.due} options={(['today', 'tomorrow', 'week'] as const).map((k) => ({ value: k, label: b.quickDue[k] }))} value={when ? [when] : []} onChange={(v) => setWhen(v[0] ?? null)} />
        <div className="ph-quick-actions">
          <button type="button" className="link-button" onClick={onMore}>
            {b.moreFields}
          </button>
          <Button type="submit" appearance="primary" isDisabled={!title.trim()} isLoading={busy}>
            {b.create}
          </Button>
        </div>
      </form>
    </BottomSheet>
  );
}

/**
 * Tasks by day on a phone, as the Google Calendar app does: a schedule from the chosen day on, with a month strip that
 * drops down from the title (today in a filled circle, dots on days with tasks; tap a day to jump to it).
 */
function PhoneTaskAgenda({ data, onOpen }: { data: BoardData; onOpen: (id: string) => void }) {
  const [today] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  });
  const [from, setFrom] = useState(today);
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [open, setOpen] = useState(false);
  const key = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const byDay = new Map<string, BoardTask[]>();
  for (const x of data.tasks) {
    if (!x.dueAt) continue;
    const d = new Date(x.dueAt);
    byDay.set(key(d), [...(byDay.get(key(d)) ?? []), x]);
  }
  const start = new Date(month);
  start.setDate(1 - ((month.getDay() + 6) % 7));
  const grid = Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  const days = Array.from({ length: 30 }, (_, i) => new Date(from.getFullYear(), from.getMonth(), from.getDate() + i)).filter((d) => byDay.has(key(d)));
  const late = data.tasks.filter((x) => x.dueAt && x.status !== 'done' && new Date(x.dueAt) < today);
  const fmtMonth = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' });
  const fmtDay = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  const fmtTime = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' });
  const wd = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const dayName = (d: Date) => (key(d) === key(today) ? b.todayWord : key(d) === key(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1)) ? b.tomorrowWord : fmtDay.format(d));
  const fmtShort = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });
  // Overdue tasks sit together at the top, so each one carries its date as well as its time.
  const row = (x: BoardTask, withDate = false) => (
    <li key={x.id}>
      <button type="button" className={`ph-agenda-item${x.status === 'done' ? ' is-done' : isOverdueTask(x) ? ' is-late' : ''}`} onClick={() => onOpen(x.id)}>
        <span className="ph-agenda-time">{x.dueAt ? (withDate ? <><span className="ph-agenda-date-sm">{fmtShort.format(new Date(x.dueAt))}</span>{fmtTime.format(new Date(x.dueAt))}</> : fmtTime.format(new Date(x.dueAt))) : ''}</span>
        <span className="ph-agenda-main">
          <span className="ph-agenda-title">{x.title}</span>
          <span className="ph-agenda-sub">{[data.statuses.find((st) => st.id === x.statusId)?.name, x.projectName ?? x.dealName ?? x.leadName].filter(Boolean).join(' · ')}</span>
        </span>
      </button>
    </li>
  );
  return (
    <div className="ph-agenda">
      <button type="button" className="ph-month-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        {fmtMonth.format(month)}
        <ChevronDownIcon label="" color="currentColor" />
      </button>
      {open && (
        <div className="ph-month">
          <div className="ph-month-head">
            <IconButton appearance="subtle" icon={ChevronLeftIcon} label={b.earlier} onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} />
            <span className="spacer" />
            <IconButton appearance="subtle" icon={ChevronRightIcon} label={b.later} onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} />
          </div>
          <div className="ph-month-grid">
            {wd.map((w, i) => (
              <span key={`w${i}`} className="ph-month-wd">{w}</span>
            ))}
            {grid.map((d) => (
              <button
                key={key(d)}
                type="button"
                className={`ph-month-day${d.getMonth() !== month.getMonth() ? ' is-out' : ''}${key(d) === key(today) ? ' is-today' : ''}${key(d) === key(from) ? ' is-picked' : ''}`}
                aria-label={fmtDay.format(d)}
                onClick={() => {
                  setFrom(d);
                  setOpen(false);
                }}
              >
                <span>{d.getDate()}</span>
                {byDay.has(key(d)) && <i aria-hidden="true" />}
              </button>
            ))}
          </div>
        </div>
      )}
      {late.length > 0 && key(from) === key(today) && (
        <section className="ph-agenda-day">
          <h3 className="ph-agenda-date is-late">{b.overdue}</h3>
          <ul>{late.map((x) => row(x, true))}</ul>
        </section>
      )}
      {days.length === 0 && late.length === 0 && <p className="ph-empty">{b.noTasksAhead}</p>}
      {days.map((d) => (
        <section key={key(d)} className="ph-agenda-day">
          <h3 className={key(d) === key(today) ? 'ph-agenda-date is-today' : 'ph-agenda-date'}>{dayName(d)}</h3>
          <ul>{byDay.get(key(d))!.filter((x) => !(late.includes(x) && key(from) === key(today))).map((x) => row(x))}</ul>
        </section>
      ))}
    </div>
  );
}

/** Jira's Insights panel: how the board is doing at a glance, by column, person and due date. */
function Insights({ data, onClose }: { data: BoardData; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const [weekEnd] = useState(() => Date.now() + 7 * 86_400_000);
  const open = data.tasks.filter((x) => x.status !== 'done');
  const late = open.filter(isOverdueTask);
  const dueWeek = open.filter((x) => x.dueAt && !isOverdueTask(x) && new Date(x.dueAt).getTime() < weekEnd);
  const people = new Map<string, number>();
  for (const x of open) people.set(x.assignedName ?? b.unassigned, (people.get(x.assignedName ?? b.unassigned) ?? 0) + 1);
  const max = Math.max(1, ...data.statuses.map((st) => data.tasks.filter((x) => x.statusId === st.id).length));
  return (
    <aside className="tb-insights" aria-label={b.insights}>
      <div className="tb-insights-head">
        <h2>{b.insights}</h2>
        <IconButton appearance="subtle" spacing="compact" icon={CrossIcon} label={labels.common.close} onClick={onClose} />
      </div>
      <div className="tb-stats">
        <div className="tb-stat">
          <span className="tb-stat-num">{open.length}</span>
          <span>{b.openTasks}</span>
        </div>
        <div className={late.length ? 'tb-stat is-late' : 'tb-stat'}>
          <span className="tb-stat-num">{late.length}</span>
          <span>{b.overdue}</span>
        </div>
        <div className="tb-stat">
          <span className="tb-stat-num">{dueWeek.length}</span>
          <span>{b.dueThisWeek}</span>
        </div>
      </div>
      <h3>{b.byColumn}</h3>
      <ul className="tb-bars">
        {data.statuses.map((st) => {
          const n = data.tasks.filter((x) => x.statusId === st.id).length;
          return (
            <li key={st.id}>
              <span className="tb-bar-label">{st.name}</span>
              <meter className={`tb-bar tone-${st.category}`} min={0} max={max} value={n} aria-label={st.name} />
              <span className="tb-bar-num">{n}</span>
            </li>
          );
        })}
      </ul>
      <h3>{b.byPerson}</h3>
      <ul className="tb-people">
        {[...people.entries()]
          .sort((a, z) => z[1] - a[1])
          .map(([name, n]) => (
            <li key={name}>
              <Initials name={name} small title={false} />
              <span className="tb-bar-label">{name}</span>
              <span className="tb-bar-num">{n}</span>
            </li>
          ))}
      </ul>
    </aside>
  );
}

/** Jira's backlog: every column as a list, top to bottom, with a quick create at the end of each. */
function Backlog({ data, sort, canCreate, onOpen, onQuickAdd }: { data: BoardData; sort: Sort; canCreate: boolean; onOpen: (id: string) => void; onQuickAdd: (statusId: string, text: string) => Promise<void> }) {
  const [closed, setClosed] = useState<Set<string>>(new Set(data.statuses.filter((st) => st.category === 'done').map((st) => st.id)));
  return (
    <div className="tbl">
      {data.statuses.map((st) => {
        const list = sortTasks(data.tasks.filter((x) => x.statusId === st.id), sort);
        const isClosed = closed.has(st.id);
        return (
          <section key={st.id} className={`tbl-sec tone-${st.category}`}>
            <button
              type="button"
              className="tlane-head"
              aria-expanded={!isClosed}
              onClick={() => {
                const next = new Set(closed);
                if (isClosed) next.delete(st.id);
                else next.add(st.id);
                setClosed(next);
              }}
            >
              {isClosed ? <ChevronRightIcon label="" size="small" color="currentColor" /> : <ChevronDownIcon label="" size="small" color="currentColor" />}
              <span className="tlane-name">{st.name}</span>
              <span className="tlane-count">{b.taskCount(list.length)}</span>
            </button>
            {!isClosed && (
              <ul className="tbl-list">
                {list.map((x) => (
                  <li key={x.id}>
                    <button type="button" className="tbl-row" onClick={() => onOpen(x.id)}>
                      <span className="tcard-key">{workKey(x)}</span>
                      <span className={x.status === 'done' ? 'tbl-title is-done' : 'tbl-title'}>{x.title}</span>
                      <span className="tbl-labels">
                        {x.labels.map((id) => {
                          const l = data.labels.find((y) => y.id === id);
                          return l ? <span key={id} className={`tlabel tlabel-${l.color}`}>{l.name}</span> : null;
                        })}
                      </span>
                      <span className="tbl-loc">{x.location ?? ''}</span>
                      <span className="tprio-icon" title={t.priorities[x.priority]}>
                        <PriorityIcon priority={x.priority} label={t.priorities[x.priority] ?? x.priority} />
                      </span>
                      {x.dueAt ? <span className={`tcard-due${isOverdueTask(x) ? ' is-late' : x.status === 'done' ? ' is-done' : ''}`}>{formatDate(x.dueAt)}</span> : <span />}
                      {x.assignedName ? <Initials name={x.assignedName} image={x.assignedImage} small /> : <span />}
                    </button>
                  </li>
                ))}
                {list.length === 0 && <li className="tcol-empty">{b.noCards}</li>}
              </ul>
            )}
            {!isClosed && canCreate && <QuickAdd onAdd={(text) => onQuickAdd(st.id, text)} />}
          </section>
        );
      })}
    </div>
  );
}

/** Timeline (Jira's): one bar per task from when it was created to when it is due, over five weeks, with today marked. */
function Timeline({ data, group, onOpen }: { data: BoardData; group: string; onOpen: (id: string) => void }) {
  const [offset, setOffset] = useState(0);
  const DAYS = 35;
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7) - 7 + offset * 7);
  const dayOf = (iso: string) => Math.floor((new Date(iso).getTime() - start.getTime()) / 86_400_000);
  const todayCol = dayOf(new Date().toISOString());
  const days = Array.from({ length: DAYS }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  const dated = data.tasks.filter((x) => x.dueAt);
  const undated = data.tasks.filter((x) => !x.dueAt && x.status !== 'done');
  const groupName = (x: BoardTask) => {
    if (group === 'assignee') return x.assignedName ?? b.unassigned;
    if (group === 'priority') return t.priorities[x.priority] ?? x.priority;
    if (group === 'project') return x.projectName ?? x.dealName ?? x.leadName ?? b.noProject;
    if (group === 'label') return data.labels.find((l) => l.id === x.labels[0])?.name ?? b.noLabel;
    return '';
  };
  const lanes = new Map<string, BoardTask[]>();
  for (const x of [...dated].sort((a, z) => (a.dueAt ?? '').localeCompare(z.dueAt ?? ''))) lanes.set(groupName(x), [...(lanes.get(groupName(x)) ?? []), x]);
  const fmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });
  return (
    <div className="ttl">
      <div className="quick-actions">
        <IconButton icon={ChevronLeftIcon} label={b.earlier} onClick={() => setOffset(offset - 1)} />
        <Button onClick={() => setOffset(0)}>{labels.calendar.today}</Button>
        <IconButton icon={ChevronRightIcon} label={b.later} onClick={() => setOffset(offset + 1)} />
        <span className="muted">{`${fmt.format(days[0]!)} – ${fmt.format(days[DAYS - 1]!)}`}</span>
      </div>
      <div className="ttl-grid">
        <div className="ttl-head">
          <span className="ttl-name" />
          <span className="ttl-days">
            {days.map((d, i) => (
              <span key={i} className={`ttl-day${i === todayCol ? ' is-today' : ''}${d.getDay() === 0 ? ' is-sun' : ''}`}>
                {d.getDay() === 1 || i === 0 ? fmt.format(d) : ''}
              </span>
            ))}
          </span>
        </div>
        {[...lanes.entries()].map(([lane, list]) => (
          <section key={lane || 'all'}>
            {lane && <h3 className="ttl-lane">{`${lane} · ${b.taskCount(list.length)}`}</h3>}
            {list.map((x) => {
              // Bars run from when work started (created) to the due date, at least three days so the title reads.
              const end = dayOf(x.dueAt!);
              const start = Math.min(x.createdAt ? dayOf(x.createdAt) : end - 2, end - 2);
              const from = Math.max(0, start);
              const to = Math.min(DAYS - 1, end);
              const visible = to >= 0 && from <= DAYS - 1 && to >= from;
              return (
                <div key={x.id} className="ttl-row">
                  <button type="button" className="ttl-name" onClick={() => onOpen(x.id)}>
                    <span className="tcard-key">{workKey(x)}</span>
                    <span className="ttl-title">{x.title}</span>
                  </button>
                  <span className="ttl-days">
                    {todayCol >= 0 && todayCol < DAYS && <span className={`ttl-today ttl-at-${todayCol + 1}`} aria-hidden="true" />}
                    {visible && (
                      <button type="button" className={`ttl-bar ttl-at-${from + 1} ttl-span-${to - from + 1}${x.status === 'done' ? ' is-done' : isOverdueTask(x) ? ' is-late' : ''}`} onClick={() => onOpen(x.id)} title={`${x.title} · ${formatDate(x.dueAt!)}`}>
                        {x.assignedName && <Initials name={x.assignedName} image={x.assignedImage} small title={false} />}
                        <span>{x.title}</span>
                      </button>
                    )}
                  </span>
                </div>
              );
            })}
          </section>
        ))}
        {dated.length === 0 && <p className="muted ttl-empty">{b.noDated}</p>}
        {undated.length > 0 && (
          <section>
            <h3 className="ttl-lane">{`${b.unscheduled} · ${b.taskCount(undated.length)}`}</h3>
            {undated.map((x) => (
              <div key={x.id} className="ttl-row">
                <button type="button" className="ttl-name" onClick={() => onOpen(x.id)}>
                  <span className="tcard-key">{workKey(x)}</span>
                  <span className="ttl-title">{x.title}</span>
                </button>
                <span className="ttl-days ttl-unscheduled">{b.noDue}</span>
              </div>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}

/** Swimlanes (Jira "Group by"): one row of the board per assignee, priority, label or project, each collapsible. */
function Lanes({ data, group, render }: { data: BoardData; group: string; render: (lane: BoardData, inLane: boolean) => React.ReactNode }) {
  const [closed, setClosed] = useState<Set<string>>(new Set());
  if (!group) return <>{render(data, false)}</>;
  const collapsedCols = new Set(JSON.parse(localStorage.getItem('archcrm.tasks.collapsed') ?? 'null') ?? data.statuses.filter((st) => st.name.toLowerCase() === 'blocked').map((st) => st.id)) as Set<string>;
  const firstDoing = data.statuses.find((st) => st.category === 'doing')?.id;
  const keyOf = (x: BoardTask): Array<[string, string]> => {
    if (group === 'assignee') return [[x.assignedTo ?? '', x.assignedName ?? b.unassigned]];
    if (group === 'priority') return [[x.priority, t.priorities[x.priority] ?? x.priority]];
    if (group === 'project') return [[x.projectId ?? x.dealId ?? x.leadId ?? '', x.projectName ?? x.dealName ?? x.leadName ?? b.noProject]];
    const ls = x.labels.map((id) => data.labels.find((l) => l.id === id)).filter(Boolean) as BoardData['labels'];
    return ls.length ? ls.map((l) => [l.id, l.name] as [string, string]) : [['', b.noLabel]];
  };
  const lanes = new Map<string, { name: string; tasks: BoardTask[] }>();
  for (const x of data.tasks) for (const [k, name] of keyOf(x)) {
    const lane = lanes.get(k) ?? { name, tasks: [] };
    lane.tasks.push(x);
    lanes.set(k, lane);
  }
  const order = [...lanes.entries()].sort((a, z) => (group === 'priority' ? (prioRank[a[0]] ?? 9) - (prioRank[z[0]] ?? 9) : a[0] === '' ? 1 : z[0] === '' ? -1 : a[1].name.localeCompare(z[1].name)));
  return (
    <div className="tlanes">
      {/* One header row for every lane, kept in view while scrolling (Jira's swimlanes). */}
      <div className="tboard tboard-head" aria-hidden="true">
        {data.statuses.map((st) => {
          const n = data.tasks.filter((x) => x.statusId === st.id).length;
          return collapsedCols.has(st.id) ? (
            <span key={st.id} className="tcol-collapsed tcol-collapsed-head" />
          ) : (
            <span key={st.id} className={`tcol tcol-headcell tone-${st.category === 'done' ? 'green' : st.id === firstDoing ? 'blue' : 'gray'}${st.wipLimit && n > st.wipLimit ? ' is-over-limit' : ''}`}>
              <span className="tcol-head">
                <span className="tcol-name">{st.name}</span>
                <span className="tcol-count">{n}</span>
                {st.wipLimit ? <span className={n > st.wipLimit ? 'tcol-wip is-over' : 'tcol-wip'}>{`• ${b.wipShort(st.wipLimit)}`}</span> : null}
                <span className="spacer" />
              </span>
            </span>
          );
        })}
      </div>
      {order.map(([k, lane]) => (
        <section key={k || 'none'} className="tlane">
          <button
            type="button"
            className="tlane-head"
            aria-expanded={!closed.has(k)}
            onClick={() => {
              const next = new Set(closed);
              if (next.has(k)) next.delete(k);
              else next.add(k);
              setClosed(next);
            }}
          >
            {closed.has(k) ? <ChevronRightIcon label="" size="small" color="currentColor" /> : <ChevronDownIcon label="" size="small" color="currentColor" />}
            <span className="tlane-name">{lane.name}</span>
            <span className="tlane-count">{b.taskCount(lane.tasks.length)}</span>
          </button>
          {!closed.has(k) && render({ ...data, tasks: lane.tasks }, true)}
        </section>
      ))}
    </div>
  );
}

function Board({
  data,
  inLane = false,
  sort,
  onManual,
  queryKey,
  canEdit,
  canCreate,
  onOpen,
  onQuickAdd,
}: {
  data: BoardData;
  inLane?: boolean;
  sort: Sort;
  queryKey: string[];
  canEdit: boolean;
  canCreate: boolean;
  onOpen: (id: string) => void;
  onQuickAdd: (statusId: string, text: string) => Promise<void>;
  onManual: () => void;
}) {
  const queryClient = useQueryClient();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [over, setOver] = useState<{ statusId: string; beforeTaskId: string | null } | null>(null);
  const [error, setError] = useState<Error | null>(null);
  // A small move starts a drag, so a tap still opens the card; on touch, press and hold.
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 2 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 6 } }),
    useSensor(KeyboardSensor),
  );
  const columns = useMemo(
    () => data.statuses.map((st) => ({ status: st, tasks: sortTasks(data.tasks.filter((x) => x.statusId === st.id), sort) })),
    [data, sort],
  );
  const active = data.tasks.find((x) => x.id === activeId) ?? null;
  // The working column is tinted blue (reference board); review and other columns stay grey.
  const firstDoing = data.statuses.find((st) => st.category === 'doing')?.id;
  // Collapsed columns are remembered on this device, like Jira's.
  // A Blocked column starts collapsed on the right, as on the reference board.
  const [collapsed, setCollapsed] = useState<Set<string>>(() => {
    const saved = localStorage.getItem('archcrm.tasks.collapsed');
    return new Set(saved ? (JSON.parse(saved) as string[]) : data.statuses.filter((st) => st.name.toLowerCase() === 'blocked').map((st) => st.id));
  });
  const toggleCollapse = (id: string) => {
    const next = new Set(collapsed);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setCollapsed(next);
    localStorage.setItem('archcrm.tasks.collapsed', JSON.stringify([...next]));
  };

  const onDragStart = (e: DragStartEvent) => setActiveId(String(e.active.id));
  const onDragOver = (e: DragOverEvent) => {
    const id = e.over ? String(e.over.id) : null;
    if (!id) return setOver(null);
    if (id.startsWith('col:')) return setOver({ statusId: id.slice(4), beforeTaskId: null });
    const target = data.tasks.find((x) => x.id === id);
    if (target) setOver({ statusId: target.statusId, beforeTaskId: target.id });
  };
  const onDragEnd = async (e: DragEndEvent) => {
    const id = String(e.active.id);
    const dest = over;
    setActiveId(null);
    setOver(null);
    if (!dest || !e.over) return;
    const col = columns.find((c) => c.status.id === dest.statusId);
    if (!col) return;
    const list = col.tasks.filter((x) => x.id !== id);
    // Dropped on a card: goes just above it. Dropped on the column: goes to the bottom.
    const index = dest.beforeTaskId ? list.findIndex((x) => x.id === dest.beforeTaskId) : list.length;
    const above = index > 0 ? list[index - 1] : null;
    const below = index >= 0 && index < list.length ? list[index] : null;
    const moved = data.tasks.find((x) => x.id === id);
    if (!moved || (moved.statusId === dest.statusId && (below?.id === id || (above?.id === undefined && below === null && list.length === 0)))) return;
    const position = above && below ? (above.position + below.position) / 2 : above ? above.position + 1 : below ? below.position - 1 : 1;
    const done = col.status.category === 'done';
    if (sort !== 'manual') onManual();
    // Move the card on screen at once; the server confirms.
    queryClient.setQueryData<BoardData>(queryKey, (old) =>
      old ? { ...old, tasks: old.tasks.map((x) => (x.id === id ? { ...x, statusId: dest.statusId, position, status: done ? 'done' : 'open' } : x)) } : old,
    );
    try {
      await api(`/api/tasks/${id}/move`, { method: 'POST', json: { statusId: dest.statusId, beforeId: above?.id ?? null, afterId: below?.id ?? null } });
    } catch (err) {
      setError(err as Error);
    }
    await queryClient.invalidateQueries({ queryKey: ['task-board'] });
  };

  return (
    <>
      <ErrorNotice error={error} />
      <DndContext
        accessibility={{
          announcements: dragAnnouncements(
            (id) => data.tasks.find((x) => x.id === id)?.title ?? '',
            (id) => {
              const sid = id.startsWith('col:') ? id.slice(4) : data.tasks.find((x) => x.id === id)?.statusId;
              return data.statuses.find((st) => st.id === sid)?.name ?? '';
            },
          ),
          screenReaderInstructions: { draggable: labels.drag.instructions },
        }}
        sensors={sensors}
        onDragStart={onDragStart} onDragOver={onDragOver} onDragEnd={(e) => void onDragEnd(e)} onDragCancel={() => (setActiveId(null), setOver(null))}>
        <div className={inLane ? 'tboard is-lane' : 'tboard'}>
          {columns.map(({ status, tasks }) =>
            collapsed.has(status.id) ? (
              <button key={status.id} type="button" className="tcol-collapsed" onClick={() => toggleCollapse(status.id)} aria-label={b.expandColumn(status.name)}>
                <ChevronRightIcon label="" size="small" color="currentColor" />
                <span className="tcol-collapsed-name">{status.name}</span>
                <span className="tcol-count">{tasks.length}</span>
              </button>
            ) : (
              <Column key={status.id} statusId={status.id} tone={status.category === 'done' ? 'green' : status.id === firstDoing ? 'blue' : 'gray'} isOver={over?.statusId === status.id && !over.beforeTaskId && Boolean(activeId)} overLimit={Boolean(status.wipLimit && tasks.length > status.wipLimit)}>
                {!inLane && <div className="tcol-head">
                  <span className="tcol-name">{status.name}</span>
                  <span className="tcol-count">{tasks.length}</span>
                  {status.wipLimit ? <span className={tasks.length > status.wipLimit ? 'tcol-wip is-over' : 'tcol-wip'}>{`• ${b.wipShort(status.wipLimit)}`}</span> : null}
                  <span className="spacer" />
                  <IconButton appearance="subtle" spacing="compact" icon={ChevronLeftIcon} label={b.collapseColumn(status.name)} onClick={() => toggleCollapse(status.id)} />
                </div>}
                <div className="tcol-cards">
                  {tasks.map((x) => (
                    <Card key={x.id} task={x} data={data} disabled={!canEdit} dropBefore={over?.beforeTaskId === x.id && activeId !== x.id} dragging={activeId === x.id} onOpen={onOpen} />
                  ))}
                  {tasks.length === 0 && !inLane && <p className="tcol-empty">{b.noCards}</p>}
                </div>
                {canCreate && <QuickAdd onAdd={(text) => onQuickAdd(status.id, text)} />}
              </Column>
            ),
          )}
        </div>
        <DragOverlay dropAnimation={null}>{active ? <CardBody task={active} data={data} overlay /> : null}</DragOverlay>
      </DndContext>
    </>
  );
}

function Column({ statusId, tone, isOver, overLimit, children }: { statusId: string; tone: string; isOver: boolean; overLimit: boolean; children: React.ReactNode }) {
  const { setNodeRef } = useDroppable({ id: `col:${statusId}` });
  return (
    <section ref={setNodeRef} className={`tcol tone-${tone}${isOver ? ' is-over' : ''}${overLimit ? ' is-over-limit' : ''}`}>
      {children}
    </section>
  );
}

function Card({ task, data, disabled, dropBefore, dragging, onOpen }: { task: BoardTask; data: BoardData; disabled: boolean; dropBefore: boolean; dragging: boolean; onOpen: (id: string) => void }) {
  // Snags, RFIs and warranty claims move through their own steps on the project, so they are not dragged between task columns.
  const drag = useDraggable({ id: task.id, disabled: disabled || (task.kind ?? 'task') !== 'task' });
  const drop = useDroppable({ id: task.id });
  return (
    <div
      ref={(el) => {
        drag.setNodeRef(el);
        drop.setNodeRef(el);
      }}
      className={`tcard-wrap${dropBefore ? ' drop-before' : ''}${dragging ? ' is-dragging' : ''}`}
      {...drag.attributes}
      // A card that cannot be dragged still opens, so it is not disabled to a screen reader.
      aria-disabled={undefined}
      {...drag.listeners}
      onClick={() => onOpen(task.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onOpen(task.id);
        drag.listeners?.onKeyDown?.(e);
      }}
    >
      <CardBody task={task} data={data} />
    </div>
  );
}

function CardBody({ task, data, overlay }: { task: BoardTask; data: BoardData; overlay?: boolean }) {
  const late = isOverdueTask(task);
  const cardLabels = task.labels.map((id) => data.labels.find((l) => l.id === id)).filter(Boolean) as BoardData['labels'];
  const record = task.projectName ?? task.dealName ?? task.leadName;
  const recordKind = task.projectName ? b.linkKinds.project : task.dealName ? b.linkKinds.deal : b.linkKinds.lead;
  return (
    <article className={`tcard${task.status === 'done' ? ' is-done' : ''}${overlay ? ' is-overlay' : ''}${task.flagged ? ' is-flagged' : ''}`}>
      {task.coverId && <img className="tcard-cover" src={`${API_URL}/api/tasks/${task.id}/attachments/${task.coverId}?ws=${activeWorkspace.get() ?? ''}`} alt="" loading="lazy" />}
      <div className="tcard-title">
        {task.title}
        {task.blocked && <span className="tcard-blocked" title={b.blockedTip}>{b.blocked}</span>}
        {task.recurring && (
          <span className="tcard-flag" title={b.repeatsTip}>
            <RefreshIcon label={b.repeatsTip} size="small" color="currentColor" />
          </span>
        )}
        {task.flagged && (
          <span className="tcard-flag">
            <FlagIcon label={b.flagged} size="small" color="currentColor" />
          </span>
        )}
      </div>
      {((task.kind ?? 'task') !== 'task' || cardLabels.length > 0 || task.location || record) && (
        <div className="tcard-labels">
          {/* A snag or RFI says so, the same badge everywhere it appears. */}
          {(task.kind ?? 'task') !== 'task' && <span className={`twork-kind k-${task.kind}`}>{b.workKinds[task.kind!]}</span>}
          {cardLabels.map((l) => (
            <span key={l.id} className={`tlabel tlabel-${l.color}`}>
              {l.name}
            </span>
          ))}
          {task.location && (
            <span className="tcard-link" title={b.locationTip(task.location)}>
              <LocationIcon label={b.whereInHome} size="small" color="currentColor" />
              {task.location}
            </span>
          )}
          {record && (
            <span className="tcard-link" title={`${recordKind}: ${record}`}>
              <OfficeBuildingIcon label={recordKind} size="small" color="currentColor" />
              {record}
            </span>
          )}
        </div>
      )}
      <div className="tcard-body">
        <div className="tcard-rows">
          <div className="tcard-foot">
            <span className="tcard-key">{workKey(task)}</span>
            <span className="tprio-icon" title={t.priorities[task.priority]}>
              <PriorityIcon priority={task.priority} label={t.priorities[task.priority] ?? task.priority} />
            </span>
            {task.dueAt && (
              <span className={`tcard-due${late ? ' is-late' : task.status === 'done' ? ' is-done' : ''}`}>
                <CalendarIcon label="" size="small" color="currentColor" />
                {formatDate(task.dueAt)}
              </span>
            )}
            {task.checkTotal > 0 && (
              <span className={`tcard-meta${task.checkDone === task.checkTotal ? ' is-complete' : ''}`}>
                <CheckboxCheckedIcon label="" size="small" />
                {`${task.checkDone}/${task.checkTotal}`}
              </span>
            )}
          </div>
          {/* Zero counts are hidden, as Jira does (design audit S16). */}
          {(task.comments > 0 || task.attachments > 0) && (
            <div className="tcard-foot">
              {task.comments > 0 && (
                <span className="tcard-meta" title={b.comments}>
                  <CommentIcon label={b.comments} size="small" />
                  {task.comments}
                </span>
              )}
              {task.attachments > 0 && (
                <span className="tcard-meta" title={b.attachments}>
                  <AttachmentIcon label={b.attachments} size="small" />
                  {task.attachments}
                </span>
              )}
            </div>
          )}
        </div>
        {task.assignedName && <Initials name={task.assignedName} image={task.assignedImage} />}
      </div>
    </article>
  );
}

function QuickAdd({ onAdd }: { onAdd: (text: string) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  if (!open)
    return (
      <button type="button" className="tcol-add" onClick={() => setOpen(true)}>
        <AddIcon label="" size="small" color="currentColor" />
        {b.create}
      </button>
    );
  return (
    <form
      className="tcol-quick"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!text.trim()) return;
        setBusy(true);
        await onAdd(text.trim());
        setBusy(false);
        setText('');
      }}
    >
      <Textfield
        autoFocus
        isCompact
        aria-label={b.quickAddPlaceholder}
        placeholder={b.quickAddPlaceholder}
        value={text}
        isDisabled={busy}
        onChange={(e) => setText(e.currentTarget.value)}
        onKeyDown={(e) => e.key === 'Escape' && (setOpen(false), setText(''))}
        onBlur={() => !text.trim() && setOpen(false)}
      />
    </form>
  );
}

const prioRank: Record<string, number> = { urgent: 0, high: 1, normal: 2, low: 3 };

function TaskList({ data, onOpen, mine = false, toolbar }: { data: BoardData; onOpen: (id: string) => void; mine?: boolean; toolbar?: React.ReactNode }) {
  const queryClient = useQueryClient();
  const { can } = useSession();
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active');
  const statusName = (id: string) => data.statuses.find((s) => s.id === id)?.name ?? '';
  const patchAll = async (list: BoardTask[], json: Record<string, unknown>) => {
    // Bulk edits apply to tasks; snags and RFIs are changed on their project.
    for (const x of list.filter((y) => (y.kind ?? 'task') === 'task')) await api(`/api/tasks/${x.id}`, { method: 'PATCH', json });
    await queryClient.invalidateQueries({ queryKey: ['task-board'] });
  };
  const prio = Object.entries(t.priorities).map(([value, label]) => ({ value, label }));
  const status = (x: BoardTask) => data.statuses.find((s) => s.id === x.statusId);
  const toggleDone = async (x: BoardTask) => {
    await api(`/api/tasks/${x.id}`, { method: 'PATCH', quiet: true, json: { status: x.status === 'done' ? 'open' : 'done' } });
    await queryClient.invalidateQueries({ queryKey: ['task-board'] });
  };
  // What each task belongs to: project, deal or lead, linked both ways (the record shows the task too).
  const linked = (x: BoardTask) =>
    x.projectId
      ? { key: `p${x.projectId}`, label: x.projectName ?? '', to: `/app/projects/${x.projectId}/board`, kind: 'project' as const, order: 0 }
      : x.dealId
        ? { key: `d${x.dealId}`, label: x.dealName ?? '', to: `/app/pipeline/${x.dealId}`, kind: 'deal' as const, order: 1 }
        : x.leadId
          ? { key: `l${x.leadId}`, label: x.leadName ?? '', to: `/app/leads/${x.leadId}`, kind: 'lead' as const, order: 2 }
          : { key: 'none', label: b.noProject, to: null, kind: 'none' as const, order: 3 };
  return (
    <div className="list-panel">
      <DataTable
        id={mine ? 'mywork' : 'tasks'}
        defaultGroup={mine ? 'linked' : undefined}
        toolbar={toolbar}
        groupBy={[
          { key: 'linked', label: b.groupLinked, of: (x) => { const l = linked(x); return { key: l.key, order: l.order, label: <span className="dt-group-label"><span className={`mw-kind k-${l.kind}`}>{b.groupKinds[l.kind]}</span>{l.label}</span> }; } },
          { key: 'status', label: b.status, of: (x) => ({ key: x.statusId, order: data.statuses.findIndex((st) => st.id === x.statusId), label: status(x)?.name ?? '' }) },
          { key: 'assignee', label: b.assignee, of: (x) => ({ key: x.assignedTo ?? 'none', label: x.assignedName ?? labels.leads.unassigned }) },
          { key: 'priority', label: b.priority, of: (x) => ({ key: x.priority, order: -(prioRank[x.priority] ?? 0), label: t.priorities[x.priority] ?? x.priority }) },
        ]}
        rowActions={(x) => (
          (x.kind ?? 'task') === 'task' ? <IconButton appearance="subtle" spacing="compact" icon={CheckCircleIcon} label={x.status === 'done' ? b.markOpen : b.markDone} isSelected={x.status === 'done'} onClick={() => void toggleDone(x)} /> : null
        )}
        noun={b.count}
        rows={data.tasks}
        rowKey={(x) => x.id}
        onRowClick={(x) => onOpen(x.id)}
        exportName="tasks"
        empty={<p className="muted">{b.noCards}</p>}
        columns={[
          { key: 'key', label: b.key, value: (x) => x.number ?? 0, render: (x) => <span className="muted">{workKey(x)}</span> },
          {
            key: 'title',
            label: b.title,
            fixed: true,
            value: (x) => x.title,
            render: (x) => (
              <>
                {(x.kind ?? 'task') !== 'task' && <span className={`twork-kind k-${x.kind}`}>{b.workKinds[x.kind!]}</span>}{' '}
                <span className={x.status === 'done' ? 'cell-main is-done' : 'cell-main'}>{x.title}</span>
                {x.blocked && <span className="tcard-blocked" title={b.blockedTip}>{b.blocked}</span>}
              </>
            ),
          },
          { key: 'status', label: b.status, value: (x) => statusName(x.statusId), filter: data.statuses.map((s) => ({ value: s.name, label: s.name })), render: (x) => <span className={`tp-status-opt cat-${status(x)?.category ?? 'todo'}`}>{statusName(x.statusId)}</span> },
          { key: 'assignee', label: b.assignee, value: (x) => x.assignedName, filter: members.map((m) => ({ value: m.name, label: m.name })), render: (x) => (x.assignedName ? <span className="cell-person"><Initials name={x.assignedName} small title={false} />{x.assignedName}</span> : '—') },
          { key: 'due', label: b.due, value: (x) => x.dueAt, filter: 'date', render: (x) => <span className={isOverdueTask(x) ? 'text-danger' : undefined}>{x.dueAt ? formatDate(x.dueAt) : '—'}</span> },
          {
            key: 'priority',
            label: b.priority,
            value: (x) => prioRank[x.priority],
            render: (x) => (
              <span className="cell-person">
                <span className="tprio-icon" aria-hidden="true">
                  <PriorityIcon priority={x.priority} label="" />
                </span>
                {t.priorities[x.priority]}
              </span>
            ),
          },
          {
            key: 'labels',
            label: b.labels,
            value: (x) => x.labels.map((id) => data.labels.find((y) => y.id === id)?.name).filter(Boolean).join(', '),
            render: (x) =>
              x.labels.map((id) => {
                const l = data.labels.find((y) => y.id === id);
                return l ? <span key={id} className={`tlabel tlabel-${l.color}`}>{l.name}</span> : null;
              }),
          },
          {
            key: 'project',
            label: b.linkedTo,
            value: (x) => x.projectName ?? x.dealName ?? x.leadName,
            render: (x) => {
              const l = linked(x);
              return l.to ? <Link to={l.to} onClick={(e) => e.stopPropagation()}>{l.label}</Link> : '—';
            },
          },
        ]}
        bulk={
          can('tasks.edit')
            ? [
                { label: b.bulkStatus, choices: data.statuses.map((s) => ({ value: s.id, label: s.name })), run: (list: BoardTask[], v?: string) => patchAll(list, { statusId: v }) },
                { label: b.bulkAssign, choices: members.map((m) => ({ value: m.userId, label: m.name })), run: (list: BoardTask[], v?: string) => patchAll(list, { assignedTo: v }) },
                { label: b.bulkPriority, choices: prio, run: (list: BoardTask[], v?: string) => patchAll(list, { priority: v }) },
                {
                  label: labels.common.delete,
                  confirm: b.bulkDeleteTitle,
                  run: async (list: BoardTask[]) => {
                    for (const x of list.filter((y) => (y.kind ?? 'task') === 'task')) await api(`/api/tasks/${x.id}`, { method: 'DELETE' });
                    await queryClient.invalidateQueries({ queryKey: ['task-board'] });
                  },
                },
              ]
            : []
        }
      />
    </div>
  );
}

function TaskCalendar({ data, onOpen }: { data: BoardData; onOpen: (id: string) => void }) {
  const [anchor, setAnchor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const start = new Date(anchor);
  start.setDate(1 - ((anchor.getDay() + 6) % 7));
  const days = Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  const key = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const byDay = new Map<string, BoardTask[]>();
  for (const x of data.tasks) {
    if (!x.dueAt) continue;
    const k = key(new Date(x.dueAt));
    byDay.set(k, [...(byDay.get(k) ?? []), x]);
  }
  const month = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(anchor);
  const wd = new Intl.DateTimeFormat('en-IN', { weekday: 'short' });
  const today = key(new Date());
  return (
    <div className="stack-sm">
      <div className="quick-actions">
        <Button onClick={() => setAnchor(new Date(anchor.getFullYear(), anchor.getMonth() - 1, 1))}>‹</Button>
        <Button onClick={() => setAnchor(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}>{labels.calendar.today}</Button>
        <Button onClick={() => setAnchor(new Date(anchor.getFullYear(), anchor.getMonth() + 1, 1))}>›</Button>
        <strong>{month}</strong>
      </div>
      <div className="tcal">
        {days.slice(0, 7).map((d) => (
          <div key={`h${d.getDay()}`} className="tcal-dow">
            {wd.format(d)}
          </div>
        ))}
        {days.map((d) => (
          <div key={key(d)} className={`tcal-day${d.getMonth() !== anchor.getMonth() ? ' is-muted' : ''}${key(d) === today ? ' is-today' : ''}`}>
            <span className="tcal-num">{d.getDate()}</span>
            {(byDay.get(key(d)) ?? []).slice(0, 4).map((x) => (
              <button key={x.id} type="button" className={`tcal-item${x.status === 'done' ? ' is-done-text' : isOverdueTask(x) ? ' is-late' : ''}`} onClick={() => onOpen(x.id)}>
                {x.title}
              </button>
            ))}
            {(byDay.get(key(d))?.length ?? 0) > 4 && <span className="muted">{`+${(byDay.get(key(d))?.length ?? 0) - 4}`}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}
