import { RecordLink } from '../../components/RecordLink';
import Button from '../../ui/Button';
import { AddIcon } from '../../ui/icons';
import { Checkbox } from '@atlaskit/checkbox';
import Lozenge from '../../components/Lozenge';
import Textfield from '@atlaskit/textfield';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorNotice } from '../../components/common';
import { api } from '../../lib/api';
import { isOverdue } from '../../lib/leads';
import { priorityAppearance, type Task } from '../../lib/tasks';
import type { BoardData } from '../../lib/taskboard';
import { PersonSelect } from '../../components/People';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { DueField } from './DueField';
import { formatDue } from './due';
import { TaskPanel } from './TaskPanel';

const t = labels.tasks;

/** Invalidate every task list and the dashboard after a change. */
export function useRefreshTasks() {
  const queryClient = useQueryClient();
  return async () => {
    await queryClient.invalidateQueries({ queryKey: ['tasks'] });
    await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };
}

/** One-line quick add: title, due and (optionally) who. Links to a lead or deal when given. */
export function QuickAddTask({ leadId, dealId, contactId, projectId, onDone, onCancel }: { leadId?: string; dealId?: string; contactId?: string; projectId?: string; onDone?: () => void; onCancel?: () => void }) {
  const { user, can } = useSession();
  const refresh = useRefreshTasks();
  const [title, setTitle] = useState('');
  const [due, setDue] = useState<string | null>(null);
  const [assignee, setAssignee] = useState<string | null>(user?.id ?? null);
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);
  if (!can('tasks.create')) return null;
  const id = leadId ?? dealId ?? contactId ?? projectId ?? 'list';
  return (
    <form
      className="task-add"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!title.trim()) return;
        setSaving(true);
        setError(null);
        try {
          await api('/api/tasks', { method: 'POST', json: { title, dueAt: due, assignedTo: assignee, leadId, dealId, contactId, projectId } });
          onDone?.();
          setTitle('');
          setDue(null);
          await refresh();
        } catch (err) {
          setError(err as Error);
        } finally {
          setSaving(false);
        }
      }}
    >
      <ErrorNotice error={error} />
      <Textfield autoFocus={Boolean(onCancel)} aria-label={t.placeholder} placeholder={t.placeholder} value={title} onChange={(e) => setTitle(e.currentTarget.value)} />
      <DueField id={`task-due-${id}`} value={due} onChange={setDue} />
      <div className="task-add-foot">
        <span className="field-label">{t.assignedTo}</span>
        <div className="task-add-person">
          <PersonSelect inline label={t.assignedTo} value={assignee} onChange={setAssignee} clearable placeholder={labels.tasks.board.unassigned} />
        </div>
        <span className="task-add-submit">
          {onCancel && <Button appearance="subtle" onClick={onCancel}>{labels.common.cancel}</Button>}
          <Button type="submit" appearance="primary" isLoading={saving} isDisabled={!title.trim()}>{t.add}</Button>
        </span>
      </div>
    </form>
  );
}

export function TaskList({ tasks, showLinks = true, emptyText = t.empty }: { tasks: Task[]; showLinks?: boolean; emptyText?: string }) {
  const refresh = useRefreshTasks();
  const { can } = useSession();
  const [editing, setEditing] = useState<string | null>(null);
  // The same task window as everywhere else; it needs the columns and tags.
  const board = useQuery({ queryKey: ['task-board', 'picker'], queryFn: () => api<BoardData>('/api/task-board?scope=all&doneDays=0'), enabled: Boolean(editing) });
  // Tasks just ticked stay in place for a few seconds with an Undo, so a mis-tap is easy to fix.
  const [justDone, setJustDone] = useState<Record<string, ReturnType<typeof setTimeout>>>({});
  const finish = (id: string) =>
    setJustDone((m) => {
      const { [id]: _gone, ...rest } = m;
      return rest;
    });
  const setStatus = async (task: Task, status: 'open' | 'done') => {
    await api(`/api/tasks/${task.id}`, { method: 'PATCH', json: { status } });
    if (status === 'done') {
      const timer = setTimeout(() => {
        finish(task.id);
        void refresh();
      }, 6000);
      setJustDone((m) => ({ ...m, [task.id]: timer }));
    } else {
      if (justDone[task.id]) clearTimeout(justDone[task.id]);
      finish(task.id);
      await refresh();
    }
  };
  if (!tasks.length) return <p className="muted">{emptyText}</p>;
  return (
    <>
      <ul className="tasks">
        {tasks.map((task) => {
          const pending = Boolean(justDone[task.id]);
          const done = task.status === 'done' || pending;
          return (
            <li key={task.id} className={done ? 'task is-done' : 'task'}>
              <span className="task-check">
                <Checkbox
                  isChecked={done}
                  isDisabled={!can('tasks.edit')}
                  aria-label={done ? t.markOpen(task.title) : t.markDone(task.title)}
                  onChange={(e) => void setStatus(task, e.currentTarget.checked ? 'done' : 'open')}
                />
              </span>
              <button type="button" className="task-main" onClick={() => setEditing(task.id)}>
                <span className="task-title">{task.title}</span>
                <span className="task-meta">
                  {task.dueAt && <span className={!done && isOverdue(task.dueAt) ? 'text-danger' : undefined}>{formatDue(task.dueAt)}</span>}
                  {task.assignedName && <span>{task.assignedName}</span>}
                </span>
              </button>
              <span className="task-side">
                {pending && (
                  <Button spacing="compact" onClick={() => void setStatus(task, 'open')} aria-label={`${t.undo}: ${task.title}`}>
                    {t.undo}
                  </Button>
                )}
                {task.priority !== 'normal' && <Lozenge appearance={priorityAppearance[task.priority]}>{t.priorities[task.priority]}</Lozenge>}
                {showLinks && task.leadId && !task.dealId && <RecordLink to={`/app/leads/${task.leadId}`} className="task-link">{task.leadName}</RecordLink>}
                {showLinks && task.dealId && <RecordLink to={`/app/pipeline/${task.dealId}`} className="task-link">{task.dealName}</RecordLink>}
              </span>
            </li>
          );
        })}
      </ul>
      {editing && board.data && (
        <TaskPanel
          taskId={editing}
          board={board.data}
          defaults={{ assignedTo: null, projectId: null }}
          onClose={() => {
            setEditing(null);
            void refresh();
          }}
          onCreated={setEditing}
        />
      )}
    </>
  );
}

/**
 * Tasks section for a lead, deal or contact page: the record's open tasks first, then recent done ones, and
 * "+ Add task" which opens the composer only when wanted (no form sitting in the sidebar, design audit S7).
 * A contact lists the tasks on its leads and deals too.
 */
export function RecordTasks({ leadId, dealId, contactId, projectId }: { leadId?: string; dealId?: string; contactId?: string; projectId?: string }) {
  const [adding, setAdding] = useState(false);
  const q = leadId ? `leadId=${leadId}` : dealId ? `dealId=${dealId}` : projectId ? `projectId=${projectId}` : `contactId=${contactId}`;
  const tasks = useQuery({ queryKey: ['tasks', q], queryFn: () => api<{ tasks: Task[] }>(`/api/tasks?${q}`) });
  const open = (tasks.data?.tasks ?? []).filter((x) => x.status === 'open');
  const done = (tasks.data?.tasks ?? []).filter((x) => x.status === 'done').slice(0, 5);
  return (
    <div className="stack">
      <TaskList tasks={[...open, ...done]} showLinks={Boolean(contactId)} emptyText={t.empty} />
      {adding ? (
        <QuickAddTask leadId={leadId} dealId={dealId} contactId={contactId} projectId={projectId} onDone={() => setAdding(false)} />
      ) : (
        <span>
          <Button spacing="compact" iconBefore={AddIcon} onClick={() => setAdding(true)}>
            {t.add}
          </Button>
        </span>
      )}
    </div>
  );
}
