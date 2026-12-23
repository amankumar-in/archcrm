import { FilterSheet, narrowing, type FilterGroup } from '../../components/FilterSheet';
import { RecordLink } from '../../components/RecordLink';
import { ListSearch } from '../../components/ListSearch';
import { BottomSheet, ChipRow, PhoneListBar } from '../../components/Phone';
import { PeopleMenu, usePeopleText } from '../../components/People';
import { TextSelect } from '../../components/TextSelect';
import { dragAnnouncements } from '../../lib/dragAnnounce';
import { DropdownItem, DropdownItemGroup, } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import { AddIcon, AttachmentIcon, CalendarIcon, CheckboxCheckedIcon, CheckCircleIcon, ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, CommentIcon, FlagIcon, LocationIcon, OfficeBuildingIcon, RefreshIcon, ShowMoreHorizontalIcon, CrossIcon } from '../../ui/icons';
import { toast } from '../../components/Toast';
import { useIsMobile } from '../../shell/use-is-mobile';
import { API_URL } from '../../config';
import Button, { IconButton } from '../../ui/Button';
import { PriorityIcon } from '../../components/PriorityIcon';
import { Initials } from '../../components/Initials';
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
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader } from '../../components/common';
import { activeWorkspace, api } from '../../lib/api';
import { useMembers } from '../../lib/leads';
import { CallModal, isCall } from './CallModal';
import { isOverdueTask, workHref, workKey, type BoardData, type BoardTask } from '../../lib/taskboard';
import { labels } from '../../labels';
import { DataTable } from '../../components/DataTable';
import { useSession } from '../../session/SessionProvider';
import { ColumnsModal, TaskPanel } from './TaskPanel';
import { ApprovalsList, useApprovals } from './Approvals';
import { dueGroup, formatDue, hasTime } from './due';

const t = labels.tasks;
const b = t.board;

type Sort = 'manual' | 'updated' | 'due' | 'priority' | 'created';
const VIEWS = ['list', 'board', 'calendar'] as const;
type View = (typeof VIEWS)[number];
const SCOPES = ['mine', 'created', 'watching', 'all', 'approvals'] as const;

const prioRank: Record<string, number> = { urgent: 0, high: 1, normal: 2, low: 3 };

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
 * Without a project this is "Tasks": tasks from every lead, deal and project, as a list by due date, a board or a
 * calendar, for one person or everyone. With a project it is that project's board.
 */
export function TaskBoardPage({ projectId: fixedProject, embedded = false }: { projectId?: string; embedded?: boolean } = {}) {
  const [params, setParams] = useSearchParams();
  const { can, user } = useSession();
  const queryClient = useQueryClient();
  const personText = usePeopleText();
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active');
  const scope = fixedProject ? 'project' : (params.get('scope') ?? 'mine');
  const projectId = fixedProject ?? params.get('project') ?? '';
  const home: View = scope === 'project' ? 'board' : 'list';
  const asked = params.get('view') as View | null;
  const view: View = asked && VIEWS.includes(asked) ? asked : home;
  const isMobile = useIsMobile();
  // On a phone one column shows at a time, so it opens by due date with overdue work at the top (Jira mobile).
  const defaultSort: Sort = isMobile ? 'due' : 'updated';
  const sort = (params.get('sort') ?? defaultSort) as Sort;
  const search = params.get('q') ?? '';
  const [editingColumns, setEditingColumns] = useState(false);
  const [insights, setInsights] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [openedAt] = useState(() => Date.now());
  // The column a new task starts in: the one whose button was pressed, or the one on screen on a phone.
  const [newIn, setNewIn] = useState<string | null>(null);
  const [phoneColumn, setPhoneColumn] = useState<string | null>(null);
  const [calling, setCalling] = useState<BoardTask | null>(null);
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
  if (search) qs.set('q', search);
  const key = ['task-board', qs.toString()];
  const query = useQuery({ queryKey: key, queryFn: () => api<BoardData>(`/api/task-board?${qs.toString()}`), placeholderData: keepPreviousData });
  const projects = useQuery({ queryKey: ['projects', 'picker'], queryFn: () => api<{ projects: Array<{ id: string; name: string; clientName: string; status?: string }> }>('/api/projects?status=active'), enabled: can('projects.view') });
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['task-board'] });
    await queryClient.invalidateQueries({ queryKey: ['menu-counts'] });
  };
  // On Tasks a project narrows the list; a project's own board asks the server for only its tasks.
  // What the phone's filter may offer: the same tasks with nothing chosen, so no choice comes back empty.
  const whole = new URLSearchParams({ scope: qs.get('scope')! });
  if (scope === 'project' && projectId) whole.set('projectId', projectId);
  const offer = useQuery({ queryKey: ['task-board', whole.toString()], queryFn: () => api<BoardData>(`/api/task-board?${whole.toString()}`), enabled: isMobile, placeholderData: keepPreviousData });
  const data = query.data && projectId ? (scope === 'project' ? { ...query.data, oneProject: true } : { ...query.data, tasks: query.data.tasks.filter((x) => x.projectId === projectId) }) : query.data;
  // Snags and RFIs open on their project; tasks open in the task view (one place to open any work item).
  const openItem = (id: string) => {
    const it = data?.tasks.find((x) => x.id === id);
    const href = it ? workHref(it) : null;
    if (href) navigate(href);
    else set({ task: id });
  };
  const toggleDone = async (x: BoardTask) => {
    // Ticking a call asks how it went. (The window is drawn once, outside the rows, so a press in it opens no row.)
    if (x.status !== 'done' && isCall(x)) return setCalling(x);
    const next = x.status === 'done' ? 'open' : 'done';
    const save = async (status: string) => {
      await api(`/api/tasks/${x.id}`, { method: 'PATCH', quiet: true, json: { status } });
      await refresh();
    };
    await save(next);
    if (next === 'done') toast(labels.home.taskDone, { actions: [{ label: t.undo, run: () => void save('open') }] });
  };
  const openId = params.get('task');
  const project = projects.data?.projects.find((p) => p.id === projectId);
  // Trade swimlanes by default once cards carry trade labels, as on the reference board.
  const group = params.get('group') ?? (scope === 'project' && data?.tasks.some((x) => x.labels.length) ? 'label' : '');
  const lane = group === 'none' ? '' : group;
  const title = scope === 'project' ? (project?.name ?? b.projectBoard) : labels.nav.tasks;
  const pickedLabels = (params.get('label') ?? '').split(',').filter(Boolean);
  // In "Assigned to me" every task is mine, so there is no one to choose between and no name to repeat.
  const byPerson = scope !== 'mine';
  // A day pressed in the calendar: the new task is due that day, with no time.
  const [newDue, setNewDue] = useState<string | null>(null);
  const addOn = (day: Date) => {
    setNewDue(new Date(day.getFullYear(), day.getMonth(), day.getDate(), 23, 59).toISOString());
    addIn(null);
  };
  const addIn = (statusId: string | null) => {
    setNewIn(statusId);
    set({ task: 'new' });
  };

  const exportCsv = () => {
    if (!data) return;
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const statusName = (id: string) => data.statuses.find((st) => st.id === id)?.name ?? '';
    const rows = data.tasks.map((x) => [workKey(x), x.title, statusName(x.statusId), x.assignedName, t.priorities[x.priority], x.dueAt ? formatDue(x.dueAt) : '', x.location, x.labels.map((id) => data.labels.find((l) => l.id === id)?.name).join('; ')].map(esc).join(','));
    const url = URL.createObjectURL(new Blob([`\uFEFF${[b.csvHead, ...rows].join('\n')}`], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'tasks.csv';
    link.click();
    URL.revokeObjectURL(url);
  };
  const copyLink = async () => {
    await navigator.clipboard?.writeText(window.location.href).catch(() => undefined);
    toast(b.linkCopied);
  };

  const scopeName = (k: (typeof SCOPES)[number]) => (k === 'approvals' && waiting ? `${b.scopes[k]} (${waiting})` : b.scopes[k]!);
  // Whose tasks: one choice.
  const whose = scope !== 'project' && <TextSelect label={b.whose} options={SCOPES.map((k) => ({ key: k, label: scopeName(k) }))} value={scope as (typeof SCOPES)[number]} onChange={(k) => set({ scope: k === 'mine' ? null : k, assignee: null })} />;
  const boards = scope !== 'project' && (projects.data?.projects.length ?? 0) > 0 && (
    <TextSelect search={b.findProject} label={b.project} options={[{ key: '', label: b.allProjects! }, ...projects.data!.projects.map((p) => ({ key: p.id, label: p.name }))]} value={projectId} onChange={(id) => set({ project: id || null })} />
  );
  const pickView = (v: string) => set({ view: v === home ? null : v });
  const viewChoices = VIEWS.map((key) => ({ key, label: b.viewNames[key]! }));
  // A phone has no width for three tabs beside search, filter and New task: the view is one choice there.
  const views = isMobile ? <TextSelect label={b.views} options={viewChoices} value={view} onChange={pickView} /> : (
    <div className="seg" role="group" aria-label={b.views}>
      {viewChoices.map((v) => <button key={v.key} type="button" className="seg-option" aria-pressed={view === v.key} onClick={() => pickView(v.key)}>{v.label}</button>)}
    </div>
  );
  // The same choices beside the board and in the phone's filter sheet, each one press.
  const dueChoice = <TextSelect label={b.due} options={[{ key: '', label: b.anyDue }, ...Object.entries(b.dues).map(([key, label]) => ({ key, label }))]} value={params.get('due') ?? ''} onChange={(v) => set({ due: v || null })} />;
  const priorityChoice = <TextSelect label={b.priority} options={[{ key: '', label: b.anyPriority }, ...Object.entries(t.priorities).map(([key, label]) => ({ key, label }))]} value={params.get('priority') ?? ''} onChange={(v) => set({ priority: v || null })} />;
  // Choosing a person is the shared picker: teams, departments and leads show.
  const personChoice = byPerson && members.length > 1 && (
    <PeopleMenu text={params.get('assignee') ? personText(params.get('assignee')!) : b.anyone} teams extra={[{ value: 'none', label: b.unassigned }]} multi={false} closeOnPick value={params.get('assignee') ? [params.get('assignee')!] : []} onToggle={(v) => set({ assignee: params.get('assignee') === v ? null : v })} onClear={() => set({ assignee: null })} />
  );
  const tagChoice = (data?.labels.length ?? 0) > 0 && <TextSelect label={b.label} options={[{ key: '', label: b.anyTag }, ...data!.labels.map((x) => ({ key: x.id, label: x.name }))]} value={params.get('label') ?? ''} onChange={(v) => set({ label: v || null })} />;
  const sortChoice = <TextSelect label={b.sortBy} options={(Object.keys(b.sorts) as Sort[]).map((key) => ({ key, label: b.sorts[key]! }))} value={sort} onChange={(v) => set({ sort: v === defaultSort ? null : v })} />;
  const more = (
    <DropdownMenu<HTMLButtonElement>
      placement="bottom-end"
      shouldRenderToParent
      trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => <IconButton {...props} ref={triggerRef} appearance="subtle" icon={ShowMoreHorizontalIcon} label={b.more} />}
    >
      <DropdownItemGroup>
        <DropdownItem onClick={() => setInsights(true)}>{b.insights}</DropdownItem>
        <DropdownItem onClick={() => void copyLink()}>{b.share}</DropdownItem>
        {!isMobile && <DropdownItem onClick={exportCsv}>{b.exportCsv}</DropdownItem>}
        {can('settings.workspace') && !isMobile && <DropdownItem onClick={() => setEditingColumns(true)}>{b.editColumns}</DropdownItem>}
      </DropdownItemGroup>
    </DropdownMenu>
  );

  const panel = (
    <>
      {calling && <CallModal task={calling} onClose={() => setCalling(null)} />}
      {openId && data && (
        <TaskPanel
          taskId={openId === 'new' ? null : openId}
          board={data}
          defaults={{ assignedTo: scope === 'mine' ? (user?.id ?? null) : null, projectId: projectId || null, statusId: openId === 'new' ? (newIn ?? (isMobile && view === 'board' ? phoneColumn : null)) : null, dueAt: openId === 'new' ? newDue : null }}
          onClose={() => {
            setNewIn(null);
            setNewDue(null);
            set({ task: null });
          }}
          // A new task closes the form and shows in the list, so the next one is one press away.
          onCreated={(id) => {
            setNewIn(null);
            setNewDue(null);
            set({ task: null });
            toast(b.created, { actions: [{ label: b.openTask, run: () => set({ task: id }) }] });
          }}
        />
      )}
    </>
  );

  if (isMobile) {
    const all = offer.data?.tasks ?? [];
    const due = (x: BoardTask, when: string) => {
      if (when === 'none') return !x.dueAt;
      if (!x.dueAt || x.status === 'done') return false;
      const at = new Date(x.dueAt).getTime();
      if (when === 'overdue') return isOverdueTask(x);
      const start = new Date(openedAt).setHours(0, 0, 0, 0);
      return at >= start && at < start + (when === 'today' ? 1 : 7) * 86_400_000;
    };
    /** What the other choices leave, so no choice comes back empty. */
    const left = (but: string) =>
      all.filter(
        (x) =>
          (but === 'project' || scope === 'project' || !projectId || x.projectId === projectId) &&
          (but === 'assignee' || !params.get('assignee') || !/^([0-9a-z-]{20,}|none)$/i.test(params.get('assignee')!) || (x.assignedTo ?? 'none') === params.get('assignee')) &&
          (but === 'priority' || !params.get('priority') || x.priority === params.get('priority')) &&
          (but === 'due' || !params.get('due') || due(x, params.get('due')!)) &&
          (but === 'label' || !pickedLabels.length || x.labels.some((id) => pickedLabels.includes(id))),
      );
    const one = (key: string, title: string, options: Array<{ value: string; label: string }>): FilterGroup => ({ key, title, single: true, options, value: params.get(key) ? [params.get(key)!] : [], onChange: (v) => set({ [key]: v[0] ?? null }) });
    const named = (list: Array<[string, string]>) => [...new Map(list).entries()].sort((x, y) => x[1].localeCompare(y[1], 'en-IN')).map(([value, label]) => ({ value, label }));
    const held = (value: string, options: Array<{ value: string; label: string }>) => (value && !options.some((o) => o.value === value) ? [{ value, label: value === 'none' ? b.unassigned : personText(value) }] : []);
    const theirs = left('assignee');
    const people = [
      ...(theirs.some((x) => !x.assignedTo) ? [{ value: 'none', label: b.unassigned }] : []),
      ...named(theirs.flatMap((x): Array<[string, string]> => (x.assignedTo ? [[x.assignedTo, x.assignedName ?? '']] : []))),
    ];
    const tags = offer.data?.labels.filter((x) => pickedLabels.includes(x.id) || left('label').some((y) => y.labels.includes(x.id))) ?? [];
    const groups = narrowing([
      ...(scope === 'project' ? [] : [one('project', b.project, named(left('project').flatMap((x): Array<[string, string]> => (x.projectId ? [[x.projectId, x.projectName ?? '']] : []))))]),
      ...(byPerson ? [one('assignee', b.whose, [...people, ...held(params.get('assignee') ?? '', people)])] : []),
      one('due', b.due, Object.entries(b.dues).filter(([key]) => params.get('due') === key || left('due').some((x) => due(x, key))).map(([value, label]) => ({ value, label }))),
      one('priority', b.priority, Object.entries(t.priorities).filter(([key]) => params.get('priority') === key || left('priority').some((x) => x.priority === key)).map(([value, label]) => ({ value, label }))),
      { key: 'label', title: b.label, options: tags.map((x) => ({ value: x.id, label: x.name })), value: pickedLabels, onChange: (v) => set({ label: v.join(',') || null }) },
      ...(view === 'board' ? [{ key: 'sort', title: b.sortBy, single: true, options: (Object.keys(b.sorts) as Sort[]).map((key) => ({ value: key, label: b.sorts[key]! })), value: [sort], onChange: (v: string[]) => set({ sort: v[0] && v[0] !== defaultSort ? v[0] : null }) }] : []),
    ]);
    const filterCount = filters.filter((k) => params.get(k)).length + (scope !== 'project' && projectId ? 1 : 0) + (sort !== defaultSort ? 1 : 0);
    const chips = [
      scope !== 'project' && projectId && { key: 'project', label: `${b.project}: ${project?.name ?? ''}`, onRemove: () => set({ project: null }) },
      params.get('assignee') && { key: 'assignee', label: `${b.whose}: ${params.get('assignee') === 'none' ? b.unassigned : personText(params.get('assignee')!)}`, onRemove: () => set({ assignee: null }) },
      ...pickedLabels.map((id) => ({ key: `l${id}`, label: `${b.label}: ${(offer.data ?? data)?.labels.find((x) => x.id === id)?.name ?? ''}`, onRemove: () => set({ label: pickedLabels.filter((k) => k !== id).join(',') || null }) })),
      params.get('priority') && { key: 'priority', label: `${b.priority}: ${t.priorities[params.get('priority')!] ?? ''}`, onRemove: () => set({ priority: null }) },
      params.get('due') && { key: 'due', label: `${b.due}: ${b.dues[params.get('due')!] ?? ''}`, onRemove: () => set({ due: null }) },
      sort !== defaultSort && { key: 'sort', label: b.sorts[sort], onRemove: () => set({ sort: null }) },
    ].filter(Boolean) as Array<{ key: string; label: string; onRemove: () => void }>;
    // A short list is read at a glance. Once something narrows it, the button stays so it can be taken off.
    const canFilter = !approving && groups.length > 0 && (filterCount > 0 || Boolean(search) || all.length > 12);
    const listBar = (picker: ReactNode, action?: ReactNode) => (
      <PhoneListBar picker={picker} action={action} search={{ value: search, onChange: (v) => set({ q: v || null }), placeholder: b.searchDots }} filterCount={filterCount} onFilter={canFilter ? () => setShowFilters(true) : undefined} />
    );
    const addButton = can('tasks.create') && data && (
      <Button appearance="primary" onClick={() => addIn(null)}>
        {b.createTask}
      </Button>
    );
    return (
      <div className="taskboard-page ph-page">
        {/* The title and its buttons; under them whose tasks, the view, search and filter. Inside a project the page
            already carries the name. */}
        {embedded ? (
          listBar(views, addButton)
        ) : (
          <>
            <div className="ph-titlebar">
              <h1 className="ph-title">{title}</h1>
              <span className="spacer" />
              {addButton}
              {more}
            </div>
            {listBar(<>{whose}{views}</>)}
          </>
        )}
        <ChipRow chips={chips} onClearAll={() => set({ assignee: null, label: null, priority: null, due: null, sort: null, ...(scope === 'project' ? {} : { project: null }) })} />
        <ErrorNotice error={query.error} />
        {approving ? (
          <ApprovalsList />
        ) : !data ? (
          <Loading />
        ) : view === 'board' ? (
          <PhoneBoard data={data} sort={sort} onOpen={openItem} onColumn={setPhoneColumn} />
        ) : view === 'calendar' ? (
          <PhoneTaskAgenda data={data} onOpen={openItem} onAdd={can('tasks.create') ? addOn : undefined} />
        ) : (
          <PhoneList data={data} byPerson={byPerson} showRecord={scope !== 'project'} onOpen={openItem} onDone={toggleDone} />
        )}
        <FilterSheet open={showFilters} groups={groups} show={labels.table.showN(b.taskCount(data?.tasks.length ?? 0))} onClose={() => setShowFilters(false)} onClear={() => set({ assignee: null, label: null, priority: null, due: null, sort: null, ...(scope === 'project' ? {} : { project: null }) })} />
        {insights && data && (
          <BottomSheet open title={b.insights} onClose={() => setInsights(false)}>
            <Insights data={data} onShow={(due) => { setInsights(false); set({ due }); }} onClose={() => setInsights(false)} />
          </BottomSheet>
        )}
        {panel}
      </div>
    );
  }

  // Board and calendar filters. The list has the shared table's own Filter, Group and Columns instead.
  const boardFilters = (
    <div className="toolbar tb-filters">
      {whose}
      {boards}
      <ListSearch aria-label={b.search} placeholder={b.searchDots} value={search} onChange={(e) => set({ q: e.currentTarget.value || null })} />
      {personChoice}
      {dueChoice}
      {priorityChoice}
      {tagChoice}
      {view === 'board' && (
        <>
          {sortChoice}
          <TextSelect label={b.groupBy} options={[{ key: 'none', label: b.groupNone }, ...Object.entries(b.groups).map(([key, label]) => ({ key, label }))]} value={lane || 'none'} onChange={(v) => set({ group: v })} />
        </>
      )}
      {(filters.some((f) => params.get(f)) || search || (scope !== 'project' && projectId)) && (
        <Button appearance="subtle" spacing="compact" onClick={() => set({ assignee: null, label: null, priority: null, due: null, q: null, ...(scope === 'project' ? {} : { project: null }) })}>
          {b.clear}
        </Button>
      )}
    </div>
  );

  const actions = (
    <span className="quick-actions">
      {views}
      {can('tasks.create') && data && (
        <Button appearance="primary" onClick={() => addIn(null)}>
          {b.createTask}
        </Button>
      )}
      {more}
    </span>
  );

  return (
    <div className="taskboard-page">
      {embedded ? (
        <div className="tb-embedded">{actions}</div>
      ) : (
        <PageHeader
          crumbs={scope === 'project' ? [{ label: labels.nav.projects, to: '/app/projects' }, { label: project?.name ?? b.projectBoard, to: `/app/projects/${projectId}` }] : []}
          title={title}
          actions={actions}
        />
      )}
      {(view !== 'list' || approving) && (approving ? <div className="toolbar tb-filters">{whose}</div> : boardFilters)}
      <ErrorNotice error={query.error} />
      <div className={insights ? 'tb-body has-insights' : 'tb-body'}>
        <div className="tb-main">
          {approving ? (
            <ApprovalsList />
          ) : !data ? (
            <Loading />
          ) : view === 'list' ? (
            <TaskTable
              data={data}
              mine={scope !== 'project'}
              byPerson={byPerson}
              onOpen={openItem}
              onDone={toggleDone}
              toolbar={<span className="quick-actions">{whose}{boards}</span>}
              search={{ value: search, onChange: (v) => set({ q: v || null }), placeholder: b.searchDots }}
            />
          ) : view === 'calendar' ? (
            <TaskCalendar data={data} onOpen={openItem} onAdd={can('tasks.create') ? addOn : undefined} />
          ) : (
            <Lanes data={data} group={lane} render={(laneData, inLane) => <Board data={laneData} inLane={inLane} sort={sort} queryKey={key} canEdit={can('tasks.edit')} canCreate={can('tasks.create')} onOpen={openItem} onAdd={addIn} onManual={() => set({ sort: 'manual' })} />} />
          )}
        </div>
        {insights && data && <Insights data={data} onShow={(due) => set({ due })} onClose={() => setInsights(false)} />}
      </div>
      {panel}
      {editingColumns && data && <ColumnsModal statuses={data.statuses} onClose={() => setEditingColumns(false)} />}
    </div>
  );
}

/** The round "mark done" button at the start of a row (Asana, Google Tasks). */
function DoneButton({ task, onDone }: { task: BoardTask; onDone: (x: BoardTask) => Promise<void> }) {
  const { can } = useSession();
  const done = task.status === 'done';
  // Snags and RFIs are closed on their project.
  if (task.kind === 'followup' ? !can('leads.view') : (task.kind ?? 'task') !== 'task' || !can('tasks.edit')) return <span className="tp-done is-none" aria-hidden="true" />;
  return (
    <button
      type="button"
      className={done ? 'tp-done is-on' : 'tp-done'}
      aria-pressed={done}
      aria-label={done ? t.markOpen(task.title) : t.markDone(task.title)}
      onClick={(e) => {
        e.stopPropagation();
        void onDone(task);
      }}
    >
      <CheckCircleIcon label="" color="currentColor" />
    </button>
  );
}

/** The record a task is for, unless its name already says it ("Call Rohan Bhide"). */
const recordName = (x: BoardTask) => {
  const name = x.projectName ?? x.dealName ?? x.leadName;
  return name && x.title.includes(name) ? null : name;
};

/** The phone list, under the same due date headings as the table. */
function PhoneList({ data, byPerson, showRecord, onOpen, onDone }: { data: BoardData; byPerson: boolean; showRecord: boolean; onOpen: (id: string) => void; onDone: (x: BoardTask) => Promise<void> }) {
  const [showDone, setShowDone] = useState(false);
  if (!data.tasks.length) return <p className="ph-empty">{b.noCards}</p>;
  const groups = new Map<number, { key: string; label: string; tasks: BoardTask[] }>();
  for (const x of sortTasks(data.tasks, 'due')) {
    const g = dueGroup(x);
    const cur = groups.get(g.order) ?? { key: g.key, label: g.label, tasks: [] };
    cur.tasks.push(x);
    groups.set(g.order, cur);
  }
  return (
    <div className="tbl">
      {[...groups.entries()]
        .sort((a, z) => a[0] - z[0])
        .map(([, g]) => (
          <section key={g.key} className="tbl-sec">
            {g.key === 'done' ? (
              <button type="button" className="tlane-head" aria-expanded={showDone} onClick={() => setShowDone(!showDone)}>
                {showDone ? <ChevronDownIcon label="" size="small" color="currentColor" /> : <ChevronRightIcon label="" size="small" color="currentColor" />}
                <span className="tlane-name">{g.label}</span>
                <span className="tlane-count">{g.tasks.length}</span>
              </button>
            ) : (
              <h2 className={g.key === 'late' ? 'mw-head is-late' : 'mw-head'}>
                {g.label}
                <span className="tlane-count">{g.tasks.length}</span>
              </h2>
            )}
            {(g.key !== 'done' || showDone) && (
              <ul className="tbl-list">
                {g.tasks.map((x) => (
                  <li key={x.id} className="mw-row">
                    <DoneButton task={x} onDone={onDone} />
                    <button type="button" className="mw-open" onClick={() => onOpen(x.id)}>
                      <span className={x.status === 'done' ? 'tbl-title is-done' : 'tbl-title'}>{x.title}</span>
                      <span className="mw-sub">
                        {(x.kind ?? 'task') !== 'task' && x.kind !== 'followup' && <span className={`twork-kind k-${x.kind}`}>{b.workKinds[x.kind!]}</span>}
                        {x.dueAt && <span className={isOverdueTask(x) ? 'text-danger' : undefined}>{formatDue(x.dueAt)}</span>}
                        {showRecord && recordName(x) && <span>{recordName(x)}</span>}
                        {(x.priority === 'urgent' || x.priority === 'high') && <span className="strong">{t.priorities[x.priority]}</span>}
                        {x.blocked && <span className="tcard-blocked">{b.blocked}</span>}
                      </span>
                    </button>
                    {byPerson && x.assignedName && <Initials name={x.assignedName} image={x.assignedImage} small />}
                  </li>
                ))}
              </ul>
            )}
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
 * Tasks by day on a phone, as the Google Calendar app does: a schedule from the chosen day on, with a month strip that
 * drops down from the title (today in a filled circle, dots on days with tasks; tap a day to jump to it).
 */
function PhoneTaskAgenda({ data, onOpen, onAdd }: { data: BoardData; onOpen: (id: string) => void; onAdd?: (day: Date) => void }) {
  const [today] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  });
  const [from, setFrom] = useState(today);
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [open, setOpen] = useState(false);
  const key = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const byDay = new Map<string, BoardTask[]>();
  for (const x of sortTasks(data.tasks, 'due')) {
    if (!x.dueAt) continue;
    const d = new Date(x.dueAt);
    byDay.set(key(d), [...(byDay.get(key(d)) ?? []), x]);
  }
  const start = new Date(month);
  start.setDate(1 - ((month.getDay() + 6) % 7));
  const grid = Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  const days = Array.from({ length: 30 }, (_, i) => new Date(from.getFullYear(), from.getMonth(), from.getDate() + i)).filter((d) => byDay.has(key(d)));
  const late = data.tasks.filter((x) => x.dueAt && x.status !== 'done' && new Date(x.dueAt) < today).sort((x, y) => x.dueAt!.localeCompare(y.dueAt!));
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
        <span className="ph-agenda-time">{x.dueAt ? <>{withDate && <span className="ph-agenda-date-sm">{fmtShort.format(new Date(x.dueAt))}</span>}{hasTime(x.dueAt) ? fmtTime.format(new Date(x.dueAt)) : ''}</> : ''}</span>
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
                  // An empty day is pressed to put a task on it.
                  if (!byDay.has(key(d))) onAdd?.(d);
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

/** How the work stands at a glance: by status and by person. The three numbers filter the tasks when pressed. */
function Insights({ data, onShow, onClose }: { data: BoardData; onShow: (due: string | null) => void; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const [today] = useState(() => new Date().setHours(0, 0, 0, 0));
  const open = data.tasks.filter((x) => x.status !== 'done');
  const late = open.filter(isOverdueTask);
  // The same seven days as the "Due in 7 days" filter, so the number and what it opens agree.
  const week = open.filter((x) => x.dueAt && new Date(x.dueAt).getTime() >= today && new Date(x.dueAt).getTime() < today + 7 * 86_400_000);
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
        <button type="button" className="tb-stat" onClick={() => onShow(null)}>
          <span className="tb-stat-num">{open.length}</span>
          <span>{b.openTasks}</span>
        </button>
        <button type="button" className={late.length ? 'tb-stat is-late' : 'tb-stat'} onClick={() => onShow('overdue')}>
          <span className="tb-stat-num">{late.length}</span>
          <span>{b.overdue}</span>
        </button>
        <button type="button" className="tb-stat" onClick={() => onShow('week')}>
          <span className="tb-stat-num">{week.length}</span>
          <span>{b.dueThisWeek}</span>
        </button>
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
  onAdd,
}: {
  data: BoardData;
  inLane?: boolean;
  sort: Sort;
  queryKey: string[];
  canEdit: boolean;
  canCreate: boolean;
  onOpen: (id: string) => void;
  onAdd: (statusId: string) => void;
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
                {canCreate && (
                  <button type="button" className="tcol-add" onClick={() => onAdd(status.id)}>
                    <AddIcon label="" size="small" color="currentColor" />
                    {b.createTask}
                  </button>
                )}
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
  const record = data.oneProject ? null : recordName(task);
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
          {(task.kind ?? 'task') !== 'task' && task.kind !== 'followup' && <span className={`twork-kind k-${task.kind}`}>{b.workKinds[task.kind!]}</span>}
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
            {task.kind !== 'followup' && <span className="tcard-key">{workKey(task)}</span>}
            {task.priority !== 'normal' && (
              <span className="tprio-icon" title={t.priorities[task.priority]}>
                <PriorityIcon priority={task.priority} label={t.priorities[task.priority] ?? task.priority} />
                {t.priorities[task.priority]}
              </span>
            )}
            {task.dueAt && (
              <span className={`tcard-due${late ? ' is-late' : task.status === 'done' ? ' is-done' : ''}`}>
                <CalendarIcon label="" size="small" color="currentColor" />
                {formatDue(task.dueAt)}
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

/** One task list everywhere (Tasks and a project board): the shared table, under due date headings in Tasks. */
function TaskTable({ data, onOpen, onDone, mine, byPerson, toolbar, search }: { data: BoardData; onOpen: (id: string) => void; onDone: (x: BoardTask) => Promise<void>; mine: boolean; byPerson: boolean; toolbar: React.ReactNode; search: { value: string; onChange: (v: string) => void; placeholder: string } }) {
  const queryClient = useQueryClient();
  const { can } = useSession();
  const statusName = (id: string) => data.statuses.find((s) => s.id === id)?.name ?? '';
  const patchAll = async (list: BoardTask[], json: Record<string, unknown>) => {
    // Bulk edits apply to tasks; snags and RFIs are changed on their project.
    for (const x of list.filter((y) => (y.kind ?? 'task') === 'task')) await api(`/api/tasks/${x.id}`, { method: 'PATCH', json });
    await queryClient.invalidateQueries({ queryKey: ['task-board'] });
    await queryClient.invalidateQueries({ queryKey: ['menu-counts'] });
  };
  const prio = Object.entries(t.priorities).map(([value, label]) => ({ value, label }));
  const status = (x: BoardTask) => data.statuses.find((s) => s.id === x.statusId);
  // What each task belongs to: project, deal or lead, linked both ways (the record shows the task too).
  const linked = (x: BoardTask) =>
    x.projectId
      ? { key: `p${x.projectId}`, label: x.projectName ?? '', to: `/app/projects/${x.projectId}`, kind: 'project' as const, order: 0 }
      : x.dealId
        ? { key: `d${x.dealId}`, label: x.dealName ?? '', to: `/app/pipeline/${x.dealId}`, kind: 'deal' as const, order: 1 }
        : x.leadId
          ? { key: `l${x.leadId}`, label: x.leadName ?? '', to: `/app/leads/${x.leadId}`, kind: 'lead' as const, order: 2 }
          : { key: 'none', label: b.noProject, to: null, kind: 'none' as const, order: 3 };
  return (
    <div className="list-panel">
      <DataTable
        id={mine ? 'mywork' : 'tasks'}
        defaultGroup="due"
        defaultSort={{ key: 'due', dir: 1 }}
        toolbar={toolbar}
        search={search}
        quick={[...(byPerson ? ['assignee'] : []), 'priority', 'labels', 'status']}
        groupBy={[
          { key: 'due', label: b.due, of: (x) => { const g = dueGroup(x); return { key: g.key, order: g.order, label: <span className={g.key === 'late' ? 'text-danger' : undefined}>{g.label}</span> }; } },
          { key: 'linked', label: b.groupLinked, of: (x) => { const l = linked(x); return { key: l.key, order: l.order, label: <span className="dt-group-label"><span className={`mw-kind k-${l.kind}`}>{b.groupKinds[l.kind]}</span>{l.label}</span> }; } },
          { key: 'status', label: b.status, of: (x) => ({ key: x.statusId, order: data.statuses.findIndex((st) => st.id === x.statusId), label: status(x)?.name ?? '' }) },
          ...(byPerson ? [{ key: 'assignee', label: b.assignee, of: (x: BoardTask) => ({ key: x.assignedTo ?? 'none', label: x.assignedName ?? labels.leads.unassigned }) }] : []),
          { key: 'priority', label: b.priority, of: (x) => ({ key: x.priority, order: prioRank[x.priority] ?? 9, label: t.priorities[x.priority] ?? x.priority }) },
        ]}
        noun={b.count}
        rows={data.tasks}
        rowKey={(x) => x.id}
        onRowClick={(x) => onOpen(x.id)}
        exportName="tasks"
        empty={<p className="muted">{b.noCards}</p>}
        columns={[
          {
            key: 'title',
            label: b.title,
            fixed: true,
            value: (x) => x.title,
            render: (x) => {
              const tags = x.labels.map((id) => data.labels.find((y) => y.id === id)).filter(Boolean) as BoardData['labels'];
              return (
                <span className="tb-cell">
                  <DoneButton task={x} onDone={onDone} />
                  <span>
                    <span className={x.status === 'done' ? 'cell-main is-done' : 'cell-main'}>{x.title}</span>
                    <span className="cell-sub tb-sub">
                      {(x.kind ?? 'task') !== 'task' && x.kind !== 'followup' && <span className={`twork-kind k-${x.kind}`}>{b.workKinds[x.kind!]}</span>}
                      {x.kind !== 'followup' && <span>{workKey(x)}</span>}
                      {x.location && <span>{x.location}</span>}
                      {tags.map((l) => <span key={l.id} className={`tlabel tlabel-${l.color}`}>{l.name}</span>)}
                      {x.blocked && <span className="tcard-blocked" title={b.blockedTip}>{b.blocked}</span>}
                    </span>
                  </span>
                </span>
              );
            },
          },
          { key: 'due', label: b.due, value: (x) => x.dueAt, filter: 'date', render: (x) => (x.dueAt ? <span className={isOverdueTask(x) ? 'text-danger' : undefined}>{formatDue(x.dueAt)}</span> : null) },
          {
            key: 'project',
            label: b.linkRecord,
            value: (x) => recordName(x),
            render: (x) => {
              const l = linked(x);
              return l.to ? <RecordLink to={l.to} onClick={(e) => e.stopPropagation()}>{l.label}</RecordLink> : null;
            },
          },
          { key: 'status', label: b.status, value: (x) => statusName(x.statusId), filter: data.statuses.map((s) => ({ value: s.name, label: s.name })), render: (x) => <span className={`tp-status-opt cat-${status(x)?.category ?? 'todo'}`}>{statusName(x.statusId)}</span> },
          ...(byPerson ? [{ key: 'assignee', label: b.assignee, value: (x: BoardTask) => x.assignedName, filter: 'people' as const, render: (x: BoardTask) => (x.assignedName ? <span className="cell-person"><Initials name={x.assignedName} small title={false} />{x.assignedName}</span> : null) }] : []),
          {
            key: 'priority',
            label: b.priority,
            value: (x) => t.priorities[x.priority],
            sortBy: (x) => prioRank[x.priority],
            filter: prio.map((o) => ({ value: o.label, label: o.label })),
            // Normal is the usual case, so only the others are marked.
            render: (x) =>
              x.priority === 'normal' ? null : (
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
            hidden: true,
            value: (x) => x.labels.map((id) => data.labels.find((y) => y.id === id)?.name).filter(Boolean).join(', '),
            filter: data.labels.map((l) => ({ value: l.name, label: l.name })),
            render: (x) =>
              x.labels.map((id) => {
                const l = data.labels.find((y) => y.id === id);
                return l ? <span key={id} className={`tlabel tlabel-${l.color}`}>{l.name}</span> : null;
              }),
          },
        ]}
        bulk={
          can('tasks.edit')
            ? [
                { label: b.bulkStatus, choices: data.statuses.map((s) => ({ value: s.id, label: s.name })), run: (list: BoardTask[], v?: string) => patchAll(list, { statusId: v }) },
                { label: b.bulkAssign, people: true, run: (list: BoardTask[], v?: string) => patchAll(list, { assignedTo: v }) },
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

function TaskCalendar({ data, onOpen, onAdd }: { data: BoardData; onOpen: (id: string) => void; onAdd?: (day: Date) => void }) {
  const [anchor, setAnchor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const start = new Date(anchor);
  start.setDate(1 - ((anchor.getDay() + 6) % 7));
  const days = Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  const key = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const byDay = new Map<string, BoardTask[]>();
  // Earliest first within a day.
  for (const x of sortTasks(data.tasks, 'due')) {
    if (!x.dueAt) continue;
    const k = key(new Date(x.dueAt));
    byDay.set(k, [...(byDay.get(k) ?? []), x]);
  }
  const month = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(anchor);
  const wd = new Intl.DateTimeFormat('en-IN', { weekday: 'short' });
  const dayLong = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long' });
  const today = key(new Date());
  return (
    <div className="stack-sm">
      <div className="quick-actions">
        <IconButton appearance="subtle" spacing="compact" icon={ChevronLeftIcon} label={b.earlier} onClick={() => setAnchor(new Date(anchor.getFullYear(), anchor.getMonth() - 1, 1))} />
        <Button spacing="compact" onClick={() => setAnchor(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}>{labels.calendar.today}</Button>
        <IconButton appearance="subtle" spacing="compact" icon={ChevronRightIcon} label={b.later} onClick={() => setAnchor(new Date(anchor.getFullYear(), anchor.getMonth() + 1, 1))} />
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
            {(byDay.get(key(d)) ?? []).map((x) => (
              <button key={x.id} type="button" className={`tcal-item${x.status === 'done' ? ' is-done-text' : isOverdueTask(x) ? ' is-late' : ''}`} title={x.title} onClick={() => onOpen(x.id)}>
                {x.title}
              </button>
            ))}
            {/* The rest of the day is one press: a task due then. */}
            {onAdd && <button type="button" className="tcal-add" aria-label={b.addOn(dayLong.format(d))} title={b.createTask} onClick={() => onAdd(d)}><AddIcon label="" color="currentColor" /></button>}
          </div>
        ))}
      </div>
    </div>
  );
}
