import Button from '@atlaskit/button/new';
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
import { api } from '../../lib/api';
import { formatDate, useMembers } from '../../lib/leads';
import { isOverdueTask, taskKey, type BoardData, type BoardTask } from '../../lib/taskboard';
import { labels } from '../../labels';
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
        <Board data={data} queryKey={key} canEdit={can('tasks.edit')} canCreate={can('tasks.create')} onOpen={(id) => set({ task: id })} onQuickAdd={quickAdd} />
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
      <DndContext sensors={sensors} onDragStart={onDragStart} onDragOver={onDragOver} onDragEnd={(e) => void onDragEnd(e)} onDragCancel={() => (setActiveId(null), setOver(null))}>
        <div className="tboard">
          {columns.map(({ status, tasks }) => (
            <Column key={status.id} statusId={status.id} tone={status.category === 'done' ? 'green' : status.category === 'doing' ? 'blue' : 'gray'} isOver={over?.statusId === status.id && !over.beforeTaskId && Boolean(activeId)}>
              <div className="tcol-head">
                <span className="tcol-name">{status.name}</span>
                <span className="tcol-count">{tasks.length}</span>
              </div>
              <div className="tcol-cards">
                {tasks.map((x) => (
                  <Card key={x.id} task={x} data={data} disabled={!canEdit} dropBefore={over?.beforeTaskId === x.id && activeId !== x.id} dragging={activeId === x.id} onOpen={onOpen} />
                ))}
                {tasks.length === 0 && <p className="tcol-empty">{b.noCards}</p>}
              </div>
              {canCreate && <QuickAdd onAdd={(text) => onQuickAdd(status.id, text)} />}
            </Column>
          ))}
        </div>
        <DragOverlay dropAnimation={null}>{active ? <CardBody task={active} data={data} overlay /> : null}</DragOverlay>
      </DndContext>
    </>
  );
}

function Column({ statusId, tone, isOver, children }: { statusId: string; tone: string; isOver: boolean; children: React.ReactNode }) {
  const { setNodeRef } = useDroppable({ id: `col:${statusId}` });
  return (
    <section ref={setNodeRef} className={`tcol tone-${tone}${isOver ? ' is-over' : ''}`}>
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
    <article className={`tcard${task.status === 'done' ? ' is-done' : ''}${overlay ? ' is-overlay' : ''}`}>
      {cardLabels.length > 0 && (
        <div className="tcard-labels">
          {cardLabels.map((l) => (
            <span key={l.id} className={`tlabel tlabel-${l.color}`}>
              {l.name}
            </span>
          ))}
        </div>
      )}
      <div className="tcard-title">{task.title}</div>
      {(task.projectName || task.leadName || task.dealName) && <div className="tcard-link">{task.projectName ?? task.dealName ?? task.leadName}</div>}
      <div className="tcard-foot">
        <span className="tcard-key">{taskKey(task.number)}</span>
        <span className="tprio-icon" title={t.priorities[task.priority]}>
          <PriorityIcon priority={task.priority} label={t.priorities[task.priority] ?? task.priority} />
        </span>
        {task.dueAt && <span className={`tcard-due${late ? ' is-late' : ''}`}>{formatDate(task.dueAt)}</span>}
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

type SortKey = 'key' | 'title' | 'status' | 'assignee' | 'due' | 'priority';
const prioRank: Record<string, number> = { urgent: 0, high: 1, normal: 2, low: 3 };

function TaskList({ data, onOpen }: { data: BoardData; onOpen: (id: string) => void }) {
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'due', dir: 1 });
  const statusName = (id: string) => data.statuses.find((s) => s.id === id)?.name ?? '';
  const statusPos = (id: string) => data.statuses.find((s) => s.id === id)?.position ?? 0;
  const rows = [...data.tasks].sort((a, z) => {
    const v = (x: BoardTask): string | number =>
      sort.key === 'key' ? (x.number ?? 0) : sort.key === 'title' ? x.title.toLowerCase() : sort.key === 'status' ? statusPos(x.statusId) : sort.key === 'assignee' ? (x.assignedName ?? '~') : sort.key === 'priority' ? prioRank[x.priority]! : (x.dueAt ?? '9999');
    const av = v(a);
    const zv = v(z);
    return (av < zv ? -1 : av > zv ? 1 : 0) * sort.dir;
  });
  const th = (k: SortKey, label: string, cls?: string) => (
    <th className={cls} aria-sort={sort.key === k ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="th-sort" onClick={() => setSort({ key: k, dir: sort.key === k ? (sort.dir === 1 ? -1 : 1) : 1 })}>
        {label}
        {sort.key === k ? (sort.dir === 1 ? ' ↑' : ' ↓') : ''}
      </button>
    </th>
  );
  return (
    <div className="table-wrap">
      <table className="dtable">
        <thead>
          <tr>
            {th('key', b.key)}
            {th('title', b.title)}
            {th('status', b.status)}
            {th('assignee', b.assignee)}
            {th('due', b.due)}
            {th('priority', b.priority)}
            <th>{b.labels}</th>
            <th>{b.project}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((x) => (
            <tr key={x.id} className="is-clickable" onClick={() => onOpen(x.id)}>
              <td className="muted">{taskKey(x.number)}</td>
              <td className={`cell-main${x.status === 'done' ? ' is-done-text' : ''}`}>{x.title}</td>
              <td>{statusName(x.statusId)}</td>
              <td>{x.assignedName ?? '—'}</td>
              <td className={isOverdueTask(x) ? 'text-danger' : undefined}>{x.dueAt ? formatDate(x.dueAt) : '—'}</td>
              <td>
                <span className="tprio-icon" aria-hidden="true">
                  <PriorityIcon priority={x.priority} label="" />
                </span>{' '}
                {t.priorities[x.priority]}
              </td>
              <td>
                {x.labels.map((id) => {
                  const l = data.labels.find((y) => y.id === id);
                  return l ? (
                    <span key={id} className={`tlabel tlabel-${l.color}`}>
                      {l.name}
                    </span>
                  ) : null;
                })}
              </td>
              <td>{x.projectName ?? x.dealName ?? x.leadName ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && <p className="muted table-empty">{b.noCards}</p>}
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
