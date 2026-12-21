import Button from '@atlaskit/button/new';
import AddIcon from '@atlaskit/icon/core/add';
import { Checkbox } from '@atlaskit/checkbox';
import Lozenge from '../../components/Lozenge';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle, ModalTransition } from '@atlaskit/modal-dialog';
import Textfield from '@atlaskit/textfield';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { ErrorNotice } from '../../components/common';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { api, ApiError } from '../../lib/api';
import { formatDateTime, fromLocalInput, isOverdue, toLocalInput, useMembers } from '../../lib/leads';
import { priorityAppearance, type Task } from '../../lib/tasks';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';

const t = labels.tasks;
const priorityOptions = Object.entries(t.priorities).map(([key, label]) => ({ key, label }));

/** Invalidate every task list and the dashboard after a change. */
export function useRefreshTasks() {
  const queryClient = useQueryClient();
  return async () => {
    await queryClient.invalidateQueries({ queryKey: ['tasks'] });
    await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };
}

/** One-line quick add: title, due and (optionally) who. Links to a lead or deal when given. */
export function QuickAddTask({ leadId, dealId, contactId, projectId, onDone }: { leadId?: string; dealId?: string; contactId?: string; projectId?: string; onDone?: () => void }) {
  const { user, can } = useSession();
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active');
  const refresh = useRefreshTasks();
  const [title, setTitle] = useState('');
  const [due, setDue] = useState('');
  const [assignee, setAssignee] = useState<string | null>(user?.id ?? null);
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);
  if (!can('tasks.create')) return null;
  return (
    <form
      className="task-add"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!title.trim()) return;
        setSaving(true);
        setError(null);
        try {
          await api('/api/tasks', { method: 'POST', json: { title, dueAt: fromLocalInput(due), assignedTo: assignee, leadId, dealId, contactId, projectId } });
          onDone?.();
          setTitle('');
          setDue('');
          await refresh();
        } catch (err) {
          setError(err as Error);
        } finally {
          setSaving(false);
        }
      }}
    >
      <ErrorNotice error={error} />
      <div className="task-add-row">
        <div className="task-add-title">
          <Textfield aria-label={t.placeholder} placeholder={t.placeholder} value={title} onChange={(e) => setTitle(e.currentTarget.value)} />
        </div>
        <TextField id={`task-due-${leadId ?? dealId ?? contactId ?? projectId ?? 'list'}`} label={t.due} type="datetime-local" value={due} onChange={setDue} />
        <SelectField id={`task-assignee-${leadId ?? dealId ?? contactId ?? projectId ?? 'list'}`} label={t.assignedTo} options={members.map((m) => ({ key: m.userId, label: m.name }))} value={assignee} onChange={setAssignee} />
        <div className="task-add-submit">
          <Button type="submit" appearance="primary" isLoading={saving} isDisabled={!title.trim()}>{t.add}</Button>
        </div>
      </div>
    </form>
  );
}

function EditTask({ task, onClose }: { task: Task; onClose: () => void }) {
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active' || m.userId === task.assignedTo);
  const refresh = useRefreshTasks();
  const { can } = useSession();
  const [v, setV] = useState({ title: task.title, notes: task.notes ?? '', dueAt: toLocalInput(task.dueAt), priority: task.priority as string, assignedTo: task.assignedTo });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  return (
    <ModalDialog onClose={onClose}>
      <ModalHeader>
        <ModalTitle>{t.editTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <TextField id="et-title" label={t.task} required value={v.title} onChange={(title) => setV({ ...v, title })} error={errors.title} />
          <TextField id="et-due" label={t.due} type="datetime-local" value={v.dueAt} onChange={(dueAt) => setV({ ...v, dueAt })} />
          <SelectField id="et-priority" label={t.priority} options={priorityOptions} value={v.priority} onChange={(p) => setV({ ...v, priority: p ?? 'normal' })} inModal />
          <SelectField id="et-assignee" label={t.assignedTo} options={members.map((m) => ({ key: m.userId, label: m.name }))} value={v.assignedTo} onChange={(a) => setV({ ...v, assignedTo: a })} clearable inModal />
          <TextAreaField id="et-notes" label={t.notes} value={v.notes} onChange={(notes) => setV({ ...v, notes })} />
        </div>
      </ModalBody>
      <ModalFooter>
        {can('tasks.delete') && (
          <Button
            appearance="subtle"
            onClick={async () => {
              await api(`/api/tasks/${task.id}`, { method: 'DELETE' });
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
          onClick={async () => {
            try {
              await api(`/api/tasks/${task.id}`, {
                method: 'PATCH',
                json: { title: v.title, notes: v.notes || null, dueAt: fromLocalInput(v.dueAt), priority: v.priority, assignedTo: v.assignedTo },
              });
              await refresh();
              onClose();
            } catch (err) {
              if (err instanceof ApiError && err.fields.length) setErrors(Object.fromEntries(err.fields.map((x) => [x.path, x.message])));
              else setError(err as Error);
            }
          }}
        >
          {labels.common.save}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

export function TaskList({ tasks, showLinks = true, emptyText = t.empty }: { tasks: Task[]; showLinks?: boolean; emptyText?: string }) {
  const refresh = useRefreshTasks();
  const { can } = useSession();
  const [editing, setEditing] = useState<Task | null>(null);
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
              <button type="button" className="task-main" onClick={() => can('tasks.edit') && setEditing(task)}>
                <span className="task-title">{task.title}</span>
                <span className="task-meta">
                  <span className={!done && isOverdue(task.dueAt) ? 'text-danger' : undefined}>{task.dueAt ? formatDateTime(task.dueAt) : t.noDue}</span>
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
                {showLinks && task.leadId && <Link to={`/app/leads/${task.leadId}`} className="task-link">{task.leadName}</Link>}
                {showLinks && task.dealId && <Link to={`/app/pipeline/${task.dealId}`} className="task-link">{task.dealName}</Link>}
              </span>
            </li>
          );
        })}
      </ul>
      <ModalTransition>{editing && <EditTask task={editing} onClose={() => setEditing(null)} />}</ModalTransition>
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
          <Button spacing="compact" appearance="subtle" iconBefore={AddIcon} onClick={() => setAdding(true)}>
            {t.add}
          </Button>
        </span>
      )}
    </div>
  );
}
