import { dragAnnouncements } from '../../lib/dragAnnounce';
import ChevronDownIcon from '@atlaskit/icon/core/chevron-down';
import ChevronLeftIcon from '@atlaskit/icon/core/chevron-left';
import ChevronRightIcon from '@atlaskit/icon/core/chevron-right';
import FlagIcon from '@atlaskit/icon/core/flag';
import LocationIcon from '@atlaskit/icon/core/location';
import CalendarIcon from '@atlaskit/icon/core/calendar';
import Toggle from '@atlaskit/toggle';
import { API_URL } from '../../config';
import Button, { IconButton } from '@atlaskit/button/new';
import { PriorityIcon } from '../../components/PriorityIcon';
import { Initials } from '../../components/Initials';
import AttachmentIcon from '@atlaskit/icon/core/attachment';
import CommentIcon from '@atlaskit/icon/core/comment';
import CheckboxCheckedIcon from '@atlaskit/icon/core/checkbox-checked';
import Select from '@atlaskit/select';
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
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader } from '../../components/common';
import { activeWorkspace, api } from '../../lib/api';
import { formatDate, useMembers } from '../../lib/leads';
import { isOverdueTask, taskKey, type BoardData, type BoardTask } from '../../lib/taskboard';
import { labels } from '../../labels';
import { DataTable } from '../../components/DataTable';
import { useSession } from '../../session/SessionProvider';
import { ColumnsModal, TaskPanel } from './TaskPanel';

const t = labels.tasks;
const b = t.board;
const sel = { menuPosition: 'fixed' as const, menuPortalTarget: document.body, classNamePrefix: 'modal-select', spacing: 'compact' as const };

export function TaskBoardPage() {
  const [params, setParams] = useSearchParams();
  const { can, user } = useSession();
  const queryClient = useQueryClient();
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active');
  const scope = params.get('scope') ?? 'mine';
  const projectId = params.get('project') ?? '';
  const view = params.get('view') ?? 'board';
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [editingColumns, setEditingColumns] = useState(false);
  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    setParams(next, { replace: true });
  };
  const filters = ['assignee', 'label', 'priority', 'due'] as const;
  const qs = new URLSearchParams({ scope: scope === 'project' && !projectId ? 'all' : scope });
  if (scope === 'project' && projectId) qs.set('projectId', projectId);
  for (const f of filters) if (params.get(f)) qs.set(f, params.get(f) as string);
  if (params.get('q')) qs.set('q', params.get('q') as string);
  const key = ['task-board', qs.toString()];
  const query = useQuery({ queryKey: key, queryFn: () => api<BoardData>(`/api/task-board?${qs.toString()}`), placeholderData: keepPreviousData });
  const projects = useQuery({ queryKey: ['projects', 'picker'], queryFn: () => api<{ projects: Array<{ id: string; name: string; clientName: string }> }>('/api/projects?status=active'), enabled: can('projects.view') });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['task-board'] });
  const data = query.data;
  const openId = params.get('task');

  const scopeOptions = [
    { value: 'mine', label: b.myWork },
    { value: 'all', label: b.allTasks },
    ...(projects.data?.projects ?? []).map((p) => ({ value: `p:${p.id}`, label: `${b.projectBoard}: ${p.name}` })),
  ];
  const scopeValue = scope === 'project' ? `p:${projectId}` : scope;
  const memberOptions = [{ value: '', label: b.anyone }, { value: 'none', label: b.unassigned }, ...members.map((m) => ({ value: m.userId, label: m.name }))];
  const labelOptions = [{ value: '', label: b.anyLabel }, ...(data?.labels ?? []).map((l) => ({ value: l.id, label: l.name }))];
  const priorityOptions = [{ value: '', label: b.anyPriority }, ...Object.entries(t.priorities).map(([value, label]) => ({ value, label }))];
  const dueOptions = [{ value: '', label: b.anyDue }, ...Object.entries(b.dues).map(([value, label]) => ({ value, label }))];
  const anyFilter = filters.some((f) => params.get(f)) || params.get('q');
  const groupOptions = [{ value: '', label: b.groupNone }, ...Object.entries(b.groups).map(([value, label]) => ({ value, label }))];
  const title = scope === 'project' ? (projects.data?.projects.find((p) => p.id === projectId)?.name ?? b.projectBoard) : scope === 'mine' ? b.myWork : b.allTasks;

  const quickAdd = async (statusId: string, text: string) => {
    await api('/api/tasks', {
      method: 'POST',
      json: { title: text, statusId, priority: 'normal', assignedTo: scope === 'mine' ? user?.id : undefined, projectId: scope === 'project' && projectId ? projectId : undefined },
    });
    await refresh();
  };

  return (
    <div className="taskboard-page">
      <PageHeader
        crumbs={[{ label: labels.nav.tasks, to: '/app/tasks' }]}
        title={title}
        actions={
          <span className="quick-actions">
            {can('settings.workspace') && <Button onClick={() => setEditingColumns(true)}>{b.editColumns}</Button>}
            {can('tasks.create') && data && (
              <Button appearance="primary" onClick={() => set({ task: 'new' })}>
                {t.add}
              </Button>
            )}
          </span>
        }
      />
      <div className="toolbar">
        <div className="seg" role="group" aria-label={b.viewBoard}>
          {(['board', 'list', 'calendar'] as const).map((v) => (
            <button key={v} type="button" className={view === v ? 'is-on' : ''} onClick={() => set({ view: v === 'board' ? null : v })}>
              {v === 'board' ? b.viewBoard : v === 'list' ? b.viewList : b.viewCalendar}
            </button>
          ))}
        </div>
        <div className="toolbar-select toolbar-scope">
          <Select
            aria-label={b.projectBoard}
            options={scopeOptions}
            value={scopeOptions.find((o) => o.value === scopeValue) ?? scopeOptions[0]}
            onChange={(o) => {
              const v = o?.value ?? 'mine';
              if (v.startsWith('p:')) set({ scope: 'project', project: v.slice(2) });
              else set({ scope: v === 'mine' ? null : v, project: null });
            }}
            {...sel}
            isSearchable
          />
        </div>
        <form
          className="toolbar-search"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            set({ q: search.trim() || null });
          }}
        >
          <Textfield isCompact aria-label={b.search} placeholder={b.search} value={search} onChange={(e) => setSearch(e.currentTarget.value)} onBlur={() => set({ q: search.trim() || null })} />
        </form>
        {(
          [
            ['assignee', memberOptions, b.assignee],
            ['label', labelOptions, b.label],
            ['priority', priorityOptions, b.priority],
            ['due', dueOptions, b.due],
          ] as const
        ).map(([f, opts, label]) => (
          <div key={f} className={`toolbar-select${params.get(f) ? ' is-on' : ''}`}>
            <Select aria-label={label} options={opts} value={opts.find((o) => o.value === (params.get(f) ?? '')) ?? opts[0]} onChange={(o) => set({ [f]: o?.value || null })} {...sel} isSearchable={opts.length > 8} />
          </div>
        ))}
        {members.length > 1 && (
          <span className="avatar-filter" role="group" aria-label={b.assignee}>
            {members.slice(0, 6).map((m) => (
              <button key={m.userId} type="button" className={params.get('assignee') === m.userId ? 'avatar-filter-item is-on' : 'avatar-filter-item'} aria-pressed={params.get('assignee') === m.userId} title={m.name} onClick={() => set({ assignee: params.get('assignee') === m.userId ? null : m.userId })}>
                <Initials name={m.name} small title={false} />
              </button>
            ))}
            {members.length > 6 && <span className="avatar-filter-more">{`+${members.length - 6}`}</span>}
          </span>
        )}
        {scope !== 'mine' && user && (
          <label className="gc-toggle">
            <Toggle isChecked={params.get('assignee') === user.id} onChange={() => set({ assignee: params.get('assignee') === user.id ? null : user.id })} label={b.onlyMine} />
            <span>{b.onlyMine}</span>
          </label>
        )}
        {view === 'board' && (
          <div className="toolbar-select toolbar-group">
            <Select aria-label={b.groupBy} options={groupOptions} value={groupOptions.find((o) => o.value === (params.get('group') ?? '')) ?? groupOptions[0]} onChange={(o) => set({ group: o?.value || null })} {...sel} />
          </div>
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
      </div>
      <ErrorNotice error={query.error} />
      {!data ? (
        <Loading />
      ) : view === 'list' ? (
        <TaskList data={data} onOpen={(id) => set({ task: id })} />
      ) : view === 'calendar' ? (
        <TaskCalendar data={data} onOpen={(id) => set({ task: id })} />
      ) : (
        <Lanes data={data} group={params.get('group') ?? ''} render={(lane) => <Board data={lane} queryKey={key} canEdit={can('tasks.edit')} canCreate={can('tasks.create')} onOpen={(id) => set({ task: id })} onQuickAdd={quickAdd} />} />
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
      {editingColumns && data && <ColumnsModal statuses={data.statuses} onClose={() => setEditingColumns(false)} />}
    </div>
  );
}

/** Swimlanes (Jira "Group by"): one row of the board per assignee, priority, label or project, each collapsible. */
function Lanes({ data, group, render }: { data: BoardData; group: string; render: (lane: BoardData) => React.ReactNode }) {
  const [closed, setClosed] = useState<Set<string>>(new Set());
  if (!group) return <>{render(data)}</>;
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
          {!closed.has(k) && render({ ...data, tasks: lane.tasks })}
        </section>
      ))}
    </div>
  );
}

function Board({
  data,
  queryKey,
  canEdit,
  canCreate,
  onOpen,
  onQuickAdd,
}: {
  data: BoardData;
  queryKey: string[];
  canEdit: boolean;
  canCreate: boolean;
  onOpen: (id: string) => void;
  onQuickAdd: (statusId: string, text: string) => Promise<void>;
}) {
  const queryClient = useQueryClient();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [over, setOver] = useState<{ statusId: string; beforeTaskId: string | null } | null>(null);
  const [error, setError] = useState<Error | null>(null);
  // A small move starts a drag, so a tap still opens the card; on touch, press and hold.
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 6 } }),
    useSensor(KeyboardSensor),
  );
  const columns = useMemo(
    () => data.statuses.map((st) => ({ status: st, tasks: data.tasks.filter((x) => x.statusId === st.id).sort((a, z) => a.position - z.position) })),
    [data],
  );
  const active = data.tasks.find((x) => x.id === activeId) ?? null;
  // Collapsed columns are remembered on this device, like Jira's.
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set(JSON.parse(localStorage.getItem('archcrm.tasks.collapsed') ?? '[]') as string[]));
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
        <div className="tboard">
          {columns.map(({ status, tasks }) =>
            collapsed.has(status.id) ? (
              <button key={status.id} type="button" className="tcol-collapsed" onClick={() => toggleCollapse(status.id)} aria-label={b.expandColumn(status.name)}>
                <ChevronRightIcon label="" size="small" color="currentColor" />
                <span className="tcol-collapsed-name">{status.name}</span>
                <span className="tcol-count">{tasks.length}</span>
              </button>
            ) : (
              <Column key={status.id} statusId={status.id} tone={status.category === 'done' ? 'green' : status.category === 'doing' ? 'blue' : 'gray'} isOver={over?.statusId === status.id && !over.beforeTaskId && Boolean(activeId)} overLimit={Boolean(status.wipLimit && tasks.length > status.wipLimit)}>
                <div className="tcol-head">
                  <span className="tcol-name">{status.name}</span>
                  <span className="tcol-count">{tasks.length}</span>
                  {status.wipLimit ? <span className={tasks.length > status.wipLimit ? 'tcol-wip is-over' : 'tcol-wip'}>{b.wipShort(status.wipLimit)}</span> : null}
                  <span className="spacer" />
                  <IconButton appearance="subtle" spacing="compact" icon={ChevronLeftIcon} label={b.collapseColumn(status.name)} onClick={() => toggleCollapse(status.id)} />
                </div>
                <div className="tcol-cards">
                  {tasks.map((x) => (
                    <Card key={x.id} task={x} data={data} disabled={!canEdit} dropBefore={over?.beforeTaskId === x.id && activeId !== x.id} dragging={activeId === x.id} onOpen={onOpen} />
                  ))}
                  {tasks.length === 0 && <p className="tcol-empty">{b.noCards}</p>}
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
  const drag = useDraggable({ id: task.id, disabled });
  const drop = useDroppable({ id: task.id });
  return (
    <div
      ref={(el) => {
        drag.setNodeRef(el);
        drop.setNodeRef(el);
      }}
      className={`tcard-wrap${dropBefore ? ' drop-before' : ''}${dragging ? ' is-dragging' : ''}`}
      {...drag.attributes}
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
  return (
    <article className={`tcard${task.status === 'done' ? ' is-done' : ''}${overlay ? ' is-overlay' : ''}${task.flagged ? ' is-flagged' : ''}`}>
      {task.coverId && <img className="tcard-cover" src={`${API_URL}/api/tasks/${task.id}/attachments/${task.coverId}?ws=${activeWorkspace.get() ?? ''}`} alt="" loading="lazy" />}
      {cardLabels.length > 0 && (
        <div className="tcard-labels">
          {cardLabels.map((l) => (
            <span key={l.id} className={`tlabel tlabel-${l.color}`}>
              {l.name}
            </span>
          ))}
        </div>
      )}
      <div className="tcard-title">
        {task.title}
        {task.flagged && <FlagIcon label={b.flagged} size="small" color="currentColor" />}
      </div>
      {(task.projectName || task.leadName || task.dealName) && (
        <div className="tcard-link">
          <LocationIcon label="" size="small" color="currentColor" />
          {task.projectName ?? task.dealName ?? task.leadName}
        </div>
      )}
      <div className="tcard-foot">
        <span className="tcard-key">{taskKey(task.number)}</span>
        <span className="tprio-icon" title={t.priorities[task.priority]}>
          <PriorityIcon priority={task.priority} label={t.priorities[task.priority] ?? task.priority} />
        </span>
        {task.dueAt && <span className={`tcard-due${late ? ' is-late' : task.status === 'done' ? ' is-done' : ''}`}><CalendarIcon label="" size="small" color="currentColor" />{formatDate(task.dueAt)}</span>}
        {task.checkTotal > 0 && (
          <span className={`tcard-meta${task.checkDone === task.checkTotal ? ' is-complete' : ''}`}>
            <CheckboxCheckedIcon label="" size="small" />
            {`${task.checkDone}/${task.checkTotal}`}
          </span>
        )}
        {task.comments > 0 && (
          <span className="tcard-meta">
            <CommentIcon label="" size="small" />
            {task.comments}
          </span>
        )}
        {task.attachments > 0 && (
          <span className="tcard-meta">
            <AttachmentIcon label="" size="small" />
            {task.attachments}
          </span>
        )}
        <span className="spacer" />
        {task.assignedName && (
          <Initials name={task.assignedName} small />
        )}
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
        {b.quickAdd}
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

function TaskList({ data, onOpen }: { data: BoardData; onOpen: (id: string) => void }) {
  const queryClient = useQueryClient();
  const { can } = useSession();
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active');
  const statusName = (id: string) => data.statuses.find((s) => s.id === id)?.name ?? '';
  const patchAll = async (list: BoardTask[], json: Record<string, unknown>) => {
    for (const x of list) await api(`/api/tasks/${x.id}`, { method: 'PATCH', json });
    await queryClient.invalidateQueries({ queryKey: ['task-board'] });
  };
  const prio = Object.entries(t.priorities).map(([value, label]) => ({ value, label }));
  return (
    <div className="list-panel">
      <DataTable
        id="tasks"
        noun={b.count}
        rows={data.tasks}
        rowKey={(x) => x.id}
        onRowClick={(x) => onOpen(x.id)}
        exportName="tasks"
        empty={<p className="muted">{b.noCards}</p>}
        columns={[
          { key: 'key', label: b.key, value: (x) => x.number ?? 0, render: (x) => <span className="muted">{taskKey(x.number)}</span> },
          { key: 'title', label: b.title, fixed: true, value: (x) => x.title, render: (x) => <span className="cell-main">{x.title}</span> },
          { key: 'status', label: b.status, value: (x) => statusName(x.statusId), filter: data.statuses.map((s) => ({ value: s.name, label: s.name })), render: (x) => statusName(x.statusId) },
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
          { key: 'project', label: b.project, value: (x) => x.projectName ?? x.dealName ?? x.leadName, render: (x) => x.projectName ?? x.dealName ?? x.leadName ?? '—' },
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
                    for (const x of list) await api(`/api/tasks/${x.id}`, { method: 'DELETE' });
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
