import { CustomFieldsCard } from '../../components/CustomFields';
import AddIcon from '@atlaskit/icon/core/add';
import DeleteIcon from '@atlaskit/icon/core/delete';
import CrossIcon from '@atlaskit/icon/core/cross';
import { Initials } from '../../components/Initials';
import Button, { IconButton } from '@atlaskit/button/new';
import { Checkbox } from '@atlaskit/checkbox';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import DateTimePicker from '@atlaskit/datetime-picker/date-time-picker';
import Select, { AsyncSelect } from '@atlaskit/select';
import TextArea from '@atlaskit/textarea';
import Textfield from '@atlaskit/textfield';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ErrorNotice, Loading } from '../../components/common';
import { MultiSelectField, SelectField, TextAreaField, TextField } from '../../components/fields';
import { API_URL } from '../../config';
import { activeWorkspace, api, ApiError } from '../../lib/api';
import { formatDate, formatDateTime, fromLocalInput, timeAgo, toLocalInput, useMembers } from '../../lib/leads';
import { repeatKey, repeatPresets, taskKey, type BoardData, type BoardStatus, type TaskDep, type TaskDetail } from '../../lib/taskboard';
import { formatSize, uploadForm } from '../../lib/documents';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { useIsMobile } from '../../shell/use-is-mobile';
import { BottomSheet, SheetChoices } from '../../components/Phone';
import { DropdownItem, DropdownItemGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import ShowMoreHorizontalIcon from '@atlaskit/icon/core/show-more-horizontal';
import ChevronDownIcon from '@atlaskit/icon/core/chevron-down';
import CalendarIcon from '@atlaskit/icon/core/calendar';
import CheckCircleIcon from '@atlaskit/icon/core/check-circle';
import { toast } from '../../components/Toast';
import { PriorityIcon } from '../../components/PriorityIcon';

const t = labels.tasks;
const b = t.board;
const sel = {
  menuPosition: 'fixed' as const,
  menuPortalTarget: document.body,
  classNamePrefix: 'modal-select',
};
const colorNames = ['blue', 'green', 'orange', 'red', 'teal', 'lime', 'magenta', 'yellow', 'gray'];

/** Card detail, Jira-style: the work on the left, the fields on the right. taskId null creates a new task. */
export function TaskPanel({ taskId, board, defaults, onClose, onCreated }: { taskId: string | null; board: BoardData; defaults: { assignedTo: string | null; projectId: string | null }; onClose: () => void; onCreated: (id: string) => void }) {
  const query = useQuery({
    queryKey: ['task', taskId],
    queryFn: () => api<TaskDetail>(`/api/tasks/${taskId}`),
    enabled: Boolean(taskId),
  });
  if (!taskId) return <NewTask board={board} defaults={defaults} onClose={onClose} onCreated={onCreated} />;
  return (
    <ModalDialog onClose={onClose} width="x-large" height="calc(100dvh - 7.5rem)" shouldCloseOnEscapePress label={b.title}>
      {query.isPending ? (
        <ModalBody>
          <Loading />
        </ModalBody>
      ) : !query.data ? (
        <ModalBody>
          <ErrorNotice error={query.error} />
        </ModalBody>
      ) : (
        <TaskEditor key={query.data.task.id} data={query.data} board={board} onClose={onClose} />
      )}
    </ModalDialog>
  );
}

export function NewTask({
  board,
  defaults,
  onClose,
  onCreated,
}: {
  board: BoardData;
  defaults: {
    assignedTo: string | null;
    projectId: string | null;
    leadId?: string | null;
    dealId?: string | null;
  };
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const queryClient = useQueryClient();
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active');
  const { can } = useSession();
  const [v, setV] = useState({
    title: '',
    notes: '',
    statusId: board.statuses[0]?.id ?? '',
    assignedTo: defaults.assignedTo,
    dueAt: '',
    priority: 'normal',
    labels: [] as string[],
    location: '',
    projectId: defaults.projectId,
    flagged: false,
  });
  const projects = useQuery({
    queryKey: ['projects', 'picker'],
    queryFn: () =>
      api<{
        projects: Array<{ id: string; name: string; clientName: string }>;
      }>('/api/projects?status=active'),
    enabled: can('projects.view'),
  });
  const labelOptions = board.labels.map((x) => ({ key: x.id, label: x.name }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const save = async () => {
    try {
      const res = await api<{ task: { id: string } }>('/api/tasks', {
        method: 'POST',
        json: {
          title: v.title,
          notes: v.notes,
          statusId: v.statusId,
          assignedTo: v.assignedTo,
          dueAt: fromLocalInput(v.dueAt),
          priority: v.priority,
          projectId: v.projectId,
          leadId: defaults.leadId ?? undefined,
          dealId: defaults.dealId ?? undefined,
          labels: v.labels,
          location: v.location || null,
          flagged: v.flagged,
        },
      });
      await queryClient.invalidateQueries({ queryKey: ['task-board'] });
      onCreated(res.task.id);
    } catch (e) {
      if (e instanceof ApiError && e.fields.length) setErrors(Object.fromEntries(e.fields.map((x) => [x.path, x.message])));
      setError(e as Error);
    }
  };
  return (
    <ModalDialog onClose={onClose} width="medium" shouldCloseOnEscapePress={false}>
      <ModalHeader>
        <ModalTitle>{t.add}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <form
          id="new-task"
          className="form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <ErrorNotice error={error} />
          <TextField id="nt-title" label={b.title} required value={v.title} onChange={(title) => setV({ ...v, title })} error={errors.title} />
          <div className="form-grid">
            <SelectField
              id="nt-status"
              label={b.status}
              options={board.statuses.map((s) => ({
                key: s.id,
                label: s.name,
              }))}
              value={v.statusId}
              onChange={(statusId) => setV({ ...v, statusId: statusId ?? v.statusId })}
            />
            <SelectField id="nt-assignee" label={b.assignee} options={members.map((m) => ({ key: m.userId, label: m.name }))} value={v.assignedTo} onChange={(assignedTo) => setV({ ...v, assignedTo })} clearable />
            <TextField id="nt-due" label={b.due} type="datetime-local" value={v.dueAt} onChange={(dueAt) => setV({ ...v, dueAt })} />
            <SelectField
              id="nt-prio"
              label={b.priority}
              options={Object.entries(t.priorities).map(([key, label]) => ({
                key,
                label,
              }))}
              value={v.priority}
              onChange={(priority) => setV({ ...v, priority: priority ?? 'normal' })}
            />
            <TextField id="nt-location" label={b.location} value={v.location} onChange={(location) => setV({ ...v, location })} hint={b.locationPlaceholder} />
            {can('projects.view') && (
              <SelectField
                id="nt-project"
                label={b.project}
                options={(projects.data?.projects ?? []).map((p) => ({
                  key: p.id,
                  label: p.name,
                }))}
                value={v.projectId}
                onChange={(projectId) => setV({ ...v, projectId })}
                clearable
              />
            )}
          </div>
          <MultiSelectField id="nt-labels" label={b.labels} options={labelOptions} value={v.labels} onChange={(list) => setV({ ...v, labels: list })} />
          <TextAreaField id="nt-notes" label={b.description} value={v.notes} onChange={(notes) => setV({ ...v, notes })} rows={4} hint={b.descriptionPlaceholder} />
          <Checkbox label={b.flagNew} isChecked={v.flagged} onChange={() => setV({ ...v, flagged: !v.flagged })} />
        </form>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>
          {labels.common.cancel}
        </Button>
        <Button appearance="primary" type="submit" form="new-task">
          {t.add}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

function TaskEditor({ data, board, onClose }: { data: TaskDetail; board: BoardData; onClose: () => void }) {
  const { can, user } = useSession();
  const queryClient = useQueryClient();
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active' || m.userId === data.task.assignedTo);
  const editable = can('tasks.edit');
  const task = data.task;
  const [title, setTitle] = useState(task.title);
  const [notes, setNotes] = useState(task.notes ?? '');
  const [newItem, setNewItem] = useState('');
  const [comment, setComment] = useState('');
  const [mentions, setMentions] = useState<string[]>([]);
  const [error, setError] = useState<Error | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [sheet, setSheet] = useState<'status' | 'assignee' | 'priority' | null>(null);
  const isMobile = useIsMobile();
  const [newLabel, setNewLabel] = useState<{
    name: string;
    color: string;
  } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState<number | null>(null);

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['task', task.id] });
    await queryClient.invalidateQueries({ queryKey: ['task-board'] });
    await queryClient.invalidateQueries({ queryKey: ['tasks'] });
  };
  const patch = async (json: Record<string, unknown>) => {
    setError(null);
    try {
      await api(`/api/tasks/${task.id}`, { method: 'PATCH', json });
      await refresh();
    } catch (e) {
      setError(e as Error);
    }
  };
  const call = async (path: string, init: { method: string; json?: unknown }) => {
    setError(null);
    try {
      await api(`/api/tasks/${task.id}${path}`, init);
      await refresh();
    } catch (e) {
      setError(e as Error);
    }
  };

  const done = data.checklist.filter((i) => i.done).length;
  const [feed, setFeed] = useState<'all' | 'comments' | 'history'>('all');
  const [editing, setEditing] = useState<'assignee' | 'due' | 'priority' | 'location' | 'labels' | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(true);
  const statusNow = board.statuses.find((x) => x.id === task.statusId);
  const isDone = statusNow?.category === 'done';
  const assigneeName = members.find((m) => m.userId === task.assignedTo)?.name ?? null;
  const late = Boolean(task.dueAt && new Date(task.dueAt) < new Date() && !isDone);
  const watching = Boolean(user?.id && task.watchers.includes(user.id));
  const toggleDone = () => {
    const target = isDone ? board.statuses.find((x) => x.category === 'todo') : board.statuses.find((x) => x.category === 'done');
    if (target) return patch({ statusId: target.id });
  };
  const duplicate = async () => {
    try {
      const res = await api<{ task: { id: string } }>('/api/tasks', {
        method: 'POST',
        quiet: true,
        json: { title: `${task.title} ${b.copySuffix}`, notes: task.notes, priority: task.priority, assignedTo: task.assignedTo, dueAt: task.dueAt, leadId: task.leadId, dealId: task.dealId, projectId: task.projectId, labels: task.labels, location: task.location },
      });
      await queryClient.invalidateQueries({ queryKey: ['task-board'] });
      toast(b.duplicated, { actions: [{ label: b.openCopy, run: () => window.location.assign(`/app/tasks?task=${res.task.id}`) }] });
    } catch (e) {
      setError(e as Error);
    }
  };
  // One feed for comments and history, newest first (Jira's Activity: All / Comments / History).
  const entries = [
    ...(feed !== 'history' ? data.comments.map((c) => ({ kind: 'comment' as const, id: c.id, who: c.authorName, at: c.createdAt, body: c.body, mentions: c.mentions, mine: c.createdBy === user?.id })) : []),
    ...(feed !== 'comments'
      ? (data.activity.length ? data.activity.map((a) => ({ kind: 'history' as const, id: a.id, who: a.byName, at: a.createdAt, body: a.body, mentions: [] as string[], mine: false })) : [{ kind: 'history' as const, id: 'created', who: data.reporterName, at: task.createdAt, body: b.createdThis, mentions: [] as string[], mine: false }])
      : []),
  ].sort((x, y) => +new Date(y.at) - +new Date(x.at));
  // Linked records, each once: a deal or project named after its lead is not listed again.
  const links = [
    task.projectId && data.projectName ? { to: `/app/projects/${task.projectId}`, name: data.projectName } : null,
    task.dealId && data.dealName ? { to: `/app/pipeline/${task.dealId}`, name: data.dealName } : null,
    task.leadId && data.leadName ? { to: `/app/leads/${task.leadId}`, name: data.leadName } : null,
  ].filter((x, i, all): x is { to: string; name: string } => Boolean(x) && all.findIndex((y) => y?.name === x!.name) === i);
  const statusOptions = board.statuses.map((s) => ({
    value: s.id,
    label: s.name,
  }));
  const memberOptions = members.map((m) => ({
    value: m.userId,
    label: m.name,
  }));
  const labelOptions = board.labels.map((l) => ({
    value: l.id,
    label: l.name,
  }));
  const prioOptions = Object.entries(t.priorities).map(([value, label]) => ({
    value,
    label,
  }));
  const fileUrl = (id: string) => `${API_URL}/api/tasks/${task.id}/attachments/${id}?ws=${activeWorkspace.get() ?? ''}`;

  const deleteConfirm = (
    <div className="stack-sm">
      <p className="text-danger">{b.deleteConfirm}</p>
      <span className="quick-actions">
        <Button
          appearance="danger"
          onClick={async () => {
            await api(`/api/tasks/${task.id}`, { method: 'DELETE' });
            await queryClient.invalidateQueries({ queryKey: ['task-board'] });
            onClose();
          }}
        >
          {labels.common.delete}
        </Button>
        <Button appearance="subtle" onClick={() => setConfirmDelete(false)}>
          {labels.common.cancel}
        </Button>
      </span>
    </div>
  );
  const sheetPick = (field: 'statusId' | 'assignedTo' | 'priority', v: string[]) => {
    setSheet(null);
    void patch({ [field]: field === 'assignedTo' ? (v[0] ?? null) : v[0] });
  };

  // Repeat and Reminder, in the details on a computer and in the stack on a phone.
  const repeatField = (
    <Select
                          aria-label={b.repeat}
                          spacing="compact"
                          isDisabled={!editable}
                          options={Object.keys(repeatPresets).map((k) => ({ value: k, label: b.repeats[k]! }))}
                          value={{ value: repeatKey(task.recurrence), label: b.repeats[repeatKey(task.recurrence)]! }}
                          onChange={(o) => {
                            const preset = o ? repeatPresets[o.value] : null;
                            // "Every week" repeats on the due date's weekday (Asana).
                            const rule = preset && preset.every === 'week' && !preset.weekdays && task.dueAt ? { ...preset, weekdays: [new Date(new Date(task.dueAt).getTime() + 330 * 60_000).getUTCDay()] } : preset;
                            void patch({ recurrence: rule });
                          }}
                          {...sel}
                        />
  );
  const remindField = (
    <Select
                          aria-label={b.remind}
                          spacing="compact"
                          isDisabled={!editable || !task.dueAt}
                          options={Object.entries(b.reminds).map(([value, label]) => ({ value, label }))}
                          value={{ value: task.remindBefore == null ? 'none' : String(task.remindBefore), label: b.reminds[task.remindBefore == null ? 'none' : String(task.remindBefore)] ?? b.reminds.none! }}
                          onChange={(o) => void patch({ remindBefore: !o || o.value === 'none' ? null : Number(o.value) })}
                          {...sel}
                        />
  );
  return (
    <>
      <ModalHeader>
        {/* Jira's breadcrumb: the record this task belongs to, then its own key. */}
        <ModalTitle>
          <span className="tp-crumbs">
            {links[0] && (
              <>
                <Link to={links[0].to}>{links[0].name}</Link>
                <span aria-hidden="true">/</span>
              </>
            )}
            {/* A subtask's parent, as Jira shows it in the breadcrumb. */}
            {data.parent && (
              <>
                <Link to={`?task=${data.parent.id}`} title={`${b.subtaskOf} ${taskKey(data.parent.number)} ${data.parent.title}`}>{taskKey(data.parent.number)}</Link>
                <span aria-hidden="true">/</span>
              </>
            )}
            <span className="tpanel-key">{taskKey(task.number)}</span>
          </span>
        </ModalTitle>
        <span className="quick-actions">
          <DropdownMenu<HTMLButtonElement>
            placement="bottom-end"
            shouldRenderToParent
            trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => <IconButton {...props} ref={triggerRef} appearance="subtle" icon={ShowMoreHorizontalIcon} label={b.more} />}
          >
            <DropdownItemGroup>
              <DropdownItem onClick={() => { void navigator.clipboard?.writeText(`${window.location.origin}/app/tasks?task=${task.id}`).catch(() => undefined); toast(b.taskLinkCopied); }}>{b.copyLink}</DropdownItem>
              <DropdownItem onClick={() => { void navigator.clipboard?.writeText(taskKey(task.number)).catch(() => undefined); toast(b.keyCopied); }}>{b.copyKey}</DropdownItem>
              <DropdownItem onClick={() => void patch({ watchers: watching ? task.watchers.filter((w) => w !== user?.id) : [...task.watchers, user?.id] })}>{watching ? b.stopWatching : b.watch}</DropdownItem>
              {can('tasks.create') && <DropdownItem onClick={() => void duplicate()}>{b.duplicate}</DropdownItem>}
            </DropdownItemGroup>
            {can('tasks.delete') && (
              <DropdownItemGroup hasSeparator>
                <DropdownItem onClick={() => setConfirmDelete(true)}>{b.deleteTask}</DropdownItem>
              </DropdownItemGroup>
            )}
          </DropdownMenu>
          <IconButton appearance="subtle" icon={CrossIcon} label={labels.common.close} onClick={onClose} />
        </span>
      </ModalHeader>
      <ModalBody>
        <ErrorNotice error={error} />
        <div className="tpanel">
          <div className="tpanel-main">
            {confirmDelete && deleteConfirm}
            <div className="tpanel-title">
              {/* Trello's completion circle: one click marks the task done (or opens it again). */}
              <button type="button" className={isDone ? 'tp-done is-on' : 'tp-done'} aria-pressed={isDone} aria-label={isDone ? b.markOpen : b.markDone} disabled={!editable} onClick={() => void toggleDone()}>
                <CheckCircleIcon label="" color="currentColor" />
              </button>
              <TextArea
                aria-label={b.title}
                value={title}
                isReadOnly={!editable}
                appearance="subtle"
                minimumRows={1}
                resize="smart"
                onChange={(e) => setTitle(e.currentTarget.value.replace(/\n/g, ' '))}
                onBlur={() => title.trim() && title !== task.title && void patch({ title: title.trim() })}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), (e.currentTarget as HTMLTextAreaElement).blur())}
              />
            </div>
            {isMobile && (
              <div className="tp-keys">
                <button type="button" className="tp-key is-status" disabled={!editable} onClick={() => setSheet('status')}>
                  {board.statuses.find((x) => x.id === task.statusId)?.name}
                  <ChevronDownIcon label="" size="small" color="currentColor" />
                </button>
                <button type="button" className="tp-key" disabled={!editable} onClick={() => setSheet('assignee')}>
                  {task.assignedTo ? <Initials name={members.find((m) => m.userId === task.assignedTo)?.name ?? ''} small title={false} /> : null}
                  {members.find((m) => m.userId === task.assignedTo)?.name ?? labels.leads.unassigned}
                </button>
                <label className={`tp-key${task.dueAt && new Date(task.dueAt) < new Date() && task.status !== 'done' ? ' is-late' : ''}`}>
                  <CalendarIcon label="" size="small" color="currentColor" />
                  <input
                    type="datetime-local"
                    aria-label={b.due}
                    disabled={!editable}
                    value={toLocalInput(task.dueAt)}
                    onChange={(e) =>
                      void patch({
                        dueAt: e.currentTarget.value ? fromLocalInput(e.currentTarget.value) : null,
                      })
                    }
                  />
                </label>
                <button type="button" className="tp-key" disabled={!editable} onClick={() => setSheet('priority')}>
                  {t.priorities[task.priority]}
                </button>
              </div>
            )}
            <section className="tpanel-section">
              <h3>{b.description}</h3>
              <TextArea
                aria-label={b.description}
                placeholder={b.descriptionPlaceholder}
                value={notes}
                isReadOnly={!editable}
                minimumRows={3}
                resize="smart"
                onChange={(e) => setNotes(e.currentTarget.value)}
                onBlur={() => notes !== (task.notes ?? '') && void patch({ notes: notes || null })}
              />
            </section>
            <section className="tpanel-section">
              <h3>{`${b.checklist}${data.checklist.length ? ` · ${b.checklistProgress(done, data.checklist.length)}` : ''}`}</h3>
              {data.checklist.length > 0 && <meter className="bar-meter" min={0} max={data.checklist.length} value={done} aria-label={b.checklistProgress(done, data.checklist.length)} />}
              <ul className="tcheck">
                {data.checklist.map((i) => (
                  <li key={i.id}>
                    <Checkbox
                      isChecked={i.done}
                      isDisabled={!editable}
                      label={i.text}
                      onChange={(e) =>
                        void call(`/checklist/${i.id}`, {
                          method: 'PATCH',
                          json: { done: e.currentTarget.checked },
                        })
                      }
                    />
                    {editable && <IconButton appearance="subtle" spacing="compact" icon={DeleteIcon} label={`${labels.common.delete} ${i.text}`} onClick={() => void call(`/checklist/${i.id}`, { method: 'DELETE' })} />}
                  </li>
                ))}
              </ul>
              {editable && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!newItem.trim()) return;
                    await call('/checklist', {
                      method: 'POST',
                      json: { text: newItem.trim() },
                    });
                    setNewItem('');
                  }}
                >
                  <Textfield isCompact aria-label={b.addItem} placeholder={b.addItem} value={newItem} onChange={(e) => setNewItem(e.currentTarget.value)} />
                </form>
              )}
            </section>
            {!task.parentId && <Subtasks data={data} editable={editable} members={members} onChanged={refresh} />}
            <Dependencies data={data} editable={editable} onChanged={refresh} />
            <section className="tpanel-section">
              <h3>{b.attachments}</h3>
              <ul className="tfiles">
                {data.attachments.map((a) => (
                  <li key={a.id}>
                    <a href={fileUrl(a.id)} target="_blank" rel="noopener noreferrer">
                      {a.fileName}
                    </a>
                    <span className="muted">{formatSize(a.sizeBytes)}</span>
                    {editable && (
                      <IconButton
                        appearance="subtle"
                        spacing="compact"
                        icon={DeleteIcon}
                        label={`${labels.common.delete} ${a.fileName}`}
                        onClick={() =>
                          void call(`/attachments/${a.id}`, {
                            method: 'DELETE',
                          })
                        }
                      />
                    )}
                  </li>
                ))}
              </ul>
              {editable && (
                <>
                  <input
                    ref={fileInput}
                    type="file"
                    className="visually-hidden"
                    onChange={async (e) => {
                      const f = e.currentTarget.files?.[0];
                      if (!f) return;
                      setUploading(0);
                      try {
                        await uploadForm(`/api/tasks/${task.id}/attachments`, {}, f, setUploading);
                        await refresh();
                      } catch (err) {
                        setError(err as Error);
                      } finally {
                        setUploading(null);
                      }
                    }}
                  />
                  <Button spacing="compact" isLoading={uploading !== null} onClick={() => fileInput.current?.click()}>
                    {b.attach}
                  </Button>
                </>
              )}
            </section>
            {/* Jira's Activity: one feed with All, Comments and History, newest first; the comment box on top. */}
            <section className="tpanel-section">
              <div className="tp-activity-head">
                <h3>{b.activityTitle}</h3>
                <div className="seg" role="tablist" aria-label={b.activityTitle}>
                  {(['all', 'comments', 'history'] as const).map((k) => (
                    <button key={k} type="button" role="tab" aria-selected={feed === k} className={feed === k ? 'is-on' : ''} onClick={() => setFeed(k)}>
                      {b.feeds[k]}
                    </button>
                  ))}
                </div>
              </div>
              <form
                className="tcomment-new"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!comment.trim()) return;
                  await call('/comments', {
                    method: 'POST',
                    json: { body: comment.trim(), mentions },
                  });
                  setComment('');
                  setMentions([]);
                }}
              >
                <TextArea aria-label={b.commentPlaceholder} placeholder={b.commentPlaceholder} value={comment} minimumRows={2} resize="smart" onChange={(e) => setComment(e.currentTarget.value)} />
                <div className="tcomment-actions">
                  <div className="toolbar-select">
                    <Select isMulti aria-label={b.mention} placeholder={b.mention} options={memberOptions} value={memberOptions.filter((o) => mentions.includes(o.value))} onChange={(list) => setMentions(list.map((o) => o.value))} {...sel} />
                  </div>
                  <Button type="submit" appearance="primary" isDisabled={!comment.trim()}>
                    {b.send}
                  </Button>
                </div>
              </form>
              <ul className="tactivity">
                {entries.map((x) =>
                  x.kind === 'comment' ? (
                    <li key={x.id} className="tcomment">
                      <Initials name={x.who} small />
                      <div className="grow">
                        <span className="tcomment-head">
                          <strong>{x.who ?? ''}</strong>
                          <span className="muted">{formatDateTime(x.at)}</span>
                        </span>
                        <p className="prewrap-inline">{x.body}</p>
                        {x.mentions.length > 0 && <span className="muted">{x.mentions.map((m) => `@${members.find((y) => y.userId === m)?.name ?? ''}`).join(' ')}</span>}
                      </div>
                      {x.mine && <IconButton appearance="subtle" spacing="compact" icon={DeleteIcon} label={labels.common.delete} onClick={() => void call(`/comments/${x.id}`, { method: 'DELETE' })} />}
                    </li>
                  ) : (
                    <li key={x.id} className="tp-history">
                      <strong>{x.who ?? ''}</strong> {x.body} <span className="muted">{formatDateTime(x.at)}</span>
                    </li>
                  ),
                )}
                {entries.length === 0 && <li className="muted">{b.noActivity}</li>}
              </ul>
            </section>
          </div>
          <aside className="tpanel-side">
            {!isMobile && (
              <>
                {/* Jira: the status is a coloured button at the top of the side, opening the other statuses. */}
                <DropdownMenu<HTMLButtonElement>
                  shouldRenderToParent
                  trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
                    <button {...props} ref={triggerRef} type="button" className={`tp-status cat-${statusNow?.category ?? 'todo'}`} disabled={!editable}>
                      {statusNow?.name}
                      <ChevronDownIcon label="" size="small" color="currentColor" />
                    </button>
                  )}
                >
                  <DropdownItemGroup>
                    {board.statuses.map((st) => (
                      <DropdownItem key={st.id} isSelected={st.id === task.statusId} onClick={() => void patch({ statusId: st.id })}>
                        <span className={`tp-status-opt cat-${st.category}`}>{st.name}</span>
                      </DropdownItem>
                    ))}
                  </DropdownItemGroup>
                </DropdownMenu>
                <section className="tp-details">
                  <button type="button" className="tp-details-head" aria-expanded={detailsOpen} onClick={() => setDetailsOpen(!detailsOpen)}>
                    <ChevronDownIcon label="" size="small" color="currentColor" />
                    {b.details}
                  </button>
                  {detailsOpen && (
                    <dl className="details tp-dl">
                      <dt>{b.assignee}</dt>
                      <dd>
                        {editing === 'assignee' ? (
                          <Select autoFocus defaultMenuIsOpen aria-label={b.assignee} isClearable options={memberOptions} value={memberOptions.find((o) => o.value === task.assignedTo) ?? null} onChange={(o) => { setEditing(null); void patch({ assignedTo: o?.value ?? null }); }} onBlur={() => setEditing(null)} {...sel} />
                        ) : (
                          <button type="button" className="tp-read" disabled={!editable} onClick={() => setEditing('assignee')}>
                            {assigneeName ? <Initials name={assigneeName} small title={false} /> : null}
                            {assigneeName ?? labels.leads.unassigned}
                          </button>
                        )}
                        {editable && task.assignedTo !== user?.id && editing !== 'assignee' && (
                          <button type="button" className="tp-link" onClick={() => void patch({ assignedTo: user?.id })}>{b.assignToMe}</button>
                        )}
                      </dd>
                      <dt>{b.due}</dt>
                      <dd>
                        {editing === 'due' ? (
                          <DateTimePicker
                            id="tp-due"
                            value={toLocalInput(task.dueAt)}
                            locale="en-IN"
                            spacing="compact"
                            clearControlLabel={`Clear ${b.due}`}
                            datePickerProps={{ dateFormat: 'D MMM YYYY', weekStartDay: 1, placeholder: 'Date', shouldShowCalendarButton: true, label: b.due }}
                            timePickerProps={{ placeholder: 'Time', label: `${b.due} time`, timeIsEditable: true }}
                            onChange={(iso) => {
                              const v = iso ? fromLocalInput(iso.slice(0, 16)) : null;
                              if (v !== (task.dueAt ? new Date(task.dueAt).toISOString() : null)) void patch({ dueAt: v });
                            }}
                          />
                        ) : (
                          <button type="button" className={`tp-read${late ? ' is-late' : ''}`} disabled={!editable} onClick={() => setEditing('due')}>
                            {task.dueAt ? formatDateTime(task.dueAt) : b.none}
                          </button>
                        )}
                        {editing === 'due' && <button type="button" className="tp-link" onClick={() => setEditing(null)}>{b.doneEditing}</button>}
                      </dd>
                      <dt>{b.repeat}</dt>
                      <dd>
                        {repeatField}
                        {task.recurrence && <span className="tp-hint">{b.repeatHint}</span>}
                      </dd>
                      <dt>{b.remind}</dt>
                      <dd>
                        {remindField}
                        {!task.dueAt && <span className="tp-hint">{b.remindNeedsDue}</span>}
                      </dd>
                      <dt>{b.priority}</dt>
                      <dd>
                        {editing === 'priority' ? (
                          <Select autoFocus defaultMenuIsOpen aria-label={b.priority} options={prioOptions} value={prioOptions.find((o) => o.value === task.priority) ?? null} onChange={(o) => { setEditing(null); if (o) void patch({ priority: o.value }); }} onBlur={() => setEditing(null)} {...sel} />
                        ) : (
                          <button type="button" className="tp-read" disabled={!editable} onClick={() => setEditing('priority')}>
                            <PriorityIcon priority={task.priority} label="" />
                            {t.priorities[task.priority]}
                          </button>
                        )}
                      </dd>
                      <dt>{b.location}</dt>
                      <dd>
                        {editing === 'location' ? (
                          <Textfield
                            autoFocus
                            isCompact
                            aria-label={b.location}
                            placeholder={b.locationPlaceholder}
                            defaultValue={task.location ?? ''}
                            onBlur={(e) => {
                              setEditing(null);
                              const v = e.currentTarget.value.trim() || null;
                              if (v !== (task.location ?? null)) void patch({ location: v });
                            }}
                            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                          />
                        ) : (
                          <button type="button" className="tp-read" disabled={!editable} onClick={() => setEditing('location')}>
                            {task.location || b.none}
                          </button>
                        )}
                      </dd>
                      <dt>{b.labels}</dt>
                      <dd>
                        {editing === 'labels' ? (
                          <Select autoFocus defaultMenuIsOpen isMulti aria-label={b.labels} options={labelOptions} value={labelOptions.filter((o) => task.labels.includes(o.value))} onChange={(list) => void patch({ labels: list.map((o) => o.value) })} onBlur={() => setEditing(null)} {...sel} />
                        ) : (
                          <button type="button" className="tp-read" disabled={!editable} onClick={() => setEditing('labels')}>
                            {task.labels.length ? (
                              <span className="tp-chips">
                                {task.labels.map((id) => {
                                  const l = board.labels.find((x) => x.id === id);
                                  return l ? <span key={id} className={`tlabel tlabel-${l.color}`}>{l.name}</span> : null;
                                })}
                              </span>
                            ) : (
                              b.none
                            )}
                          </button>
                        )}
                        {editable && !newLabel && <button type="button" className="tp-link" onClick={() => setNewLabel({ name: '', color: 'blue' })}>{b.newLabel}</button>}
                        {editable && newLabel && (
                          <form
                      className="tlabel-new"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!newLabel.name.trim()) return;
                        try {
                          const res = await api<{ label: { id: string } }>('/api/task-labels', {
                            method: 'POST',
                            json: {
                              name: newLabel.name.trim(),
                              color: newLabel.color,
                            },
                          });
                          await patch({ labels: [...task.labels, res.label.id] });
                          setNewLabel(null);
                        } catch (err) {
                          setError(err as Error);
                        }
                      }}
                    >
                      <Textfield
                        isCompact
                        aria-label={b.labelName}
                        placeholder={b.labelName}
                        value={newLabel.name}
                        onChange={(e) =>
                          setNewLabel({
                            ...newLabel,
                            name: e.currentTarget.value,
                          })
                        }
                      />
                      <div className="tlabel-colors" role="radiogroup" aria-label={b.labelColor}>
                        {colorNames.map((c) => (
                          <button
                            key={c}
                            type="button"
                            role="radio"
                            aria-checked={newLabel.color === c}
                            aria-label={b.colors[c]}
                            className={`tlabel-swatch tlabel-${c}${newLabel.color === c ? ' is-on' : ''}`}
                            onClick={() => setNewLabel({ ...newLabel, color: c })}
                          />
                        ))}
                      </div>
                      <Button type="submit" spacing="compact">
                        {labels.common.save}
                      </Button>
                    </form>
                        )}
                      </dd>
                      <dt>{b.createdLabel}</dt>
                      <dd>
                        <span className="tp-read is-static">{`${data.reporterName ?? '—'} · ${b.ago(timeAgo(task.createdAt))}`}</span>
                      </dd>
                    </dl>
                  )}
                </section>
                <CustomFieldsCard object="task" custom={(task as { custom?: Record<string, unknown> | null }).custom} endpoint={`/api/tasks/${task.id}`} canEdit={editable} queryKey={['task', task.id]} />
              </>
            )}
            {isMobile && (
              <>
            <Field label={b.repeat}>
              {repeatField}
              {task.recurrence && <span className="tp-hint">{b.repeatHint}</span>}
            </Field>
            <Field label={b.remind}>
              {remindField}
              {!task.dueAt && <span className="tp-hint">{b.remindNeedsDue}</span>}
            </Field>
            <Field label={b.location}>
              <Textfield
                isCompact
                key={task.location ?? ''}
                aria-label={b.location}
                placeholder={b.locationPlaceholder}
                isDisabled={!editable}
                defaultValue={task.location ?? ''}
                onBlur={(e) => {
                  const v = e.currentTarget.value.trim() || null;
                  if (v !== (task.location ?? null)) void patch({ location: v });
                }}
              />
            </Field>
            <Field label={b.labels}>
              <Select isMulti aria-label={b.labels} isDisabled={!editable} options={labelOptions} value={labelOptions.filter((o) => task.labels.includes(o.value))} onChange={(list) => void patch({ labels: list.map((o) => o.value) })} {...sel} />
              {editable &&
                (newLabel ? (
                  <form
                    className="tlabel-new"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!newLabel.name.trim()) return;
                      try {
                        const res = await api<{ label: { id: string } }>('/api/task-labels', {
                          method: 'POST',
                          json: {
                            name: newLabel.name.trim(),
                            color: newLabel.color,
                          },
                        });
                        await patch({ labels: [...task.labels, res.label.id] });
                        setNewLabel(null);
                      } catch (err) {
                        setError(err as Error);
                      }
                    }}
                  >
                    <Textfield
                      isCompact
                      aria-label={b.labelName}
                      placeholder={b.labelName}
                      value={newLabel.name}
                      onChange={(e) =>
                        setNewLabel({
                          ...newLabel,
                          name: e.currentTarget.value,
                        })
                      }
                    />
                    <div className="tlabel-colors" role="radiogroup" aria-label={b.labelColor}>
                      {colorNames.map((c) => (
                        <button
                          key={c}
                          type="button"
                          role="radio"
                          aria-checked={newLabel.color === c}
                          aria-label={b.colors[c]}
                          className={`tlabel-swatch tlabel-${c}${newLabel.color === c ? ' is-on' : ''}`}
                          onClick={() => setNewLabel({ ...newLabel, color: c })}
                        />
                      ))}
                    </div>
                    <Button type="submit" spacing="compact">
                      {labels.common.save}
                    </Button>
                  </form>
                ) : (
                  <div className="tpanel-field">
                    <Button spacing="compact" iconBefore={AddIcon} onClick={() => setNewLabel({ name: '', color: 'blue' })}>
                      {b.newLabel}
                    </Button>
                  </div>
                ))}
            </Field>
              </>
            )}
            {links.length > 0 && (
              <Field label={b.linked}>
                <div className="stack-sm">
                  {links.map((x) => (
                    <Link key={x.to} to={x.to}>
                      {x.name}
                    </Link>
                  ))}
                </div>
              </Field>
            )}
            {isMobile && (
              <Field label={b.reporter}>
                <span>{data.reporterName ?? '—'}</span>
                <span className="muted">{formatDateTime(task.createdAt)}</span>
              </Field>
            )}
            {task.watchers.length > 0 && <p className="muted">{b.watchers(task.watchers.length)}</p>}
          </aside>
        </div>
        {isMobile && (
          <BottomSheet open={sheet !== null} footer="none" title={sheet === 'status' ? b.status : sheet === 'assignee' ? b.assignee : b.priority} onClose={() => setSheet(null)}>
            {sheet === 'status' && <SheetChoices title="" options={statusOptions} value={task.statusId ? [task.statusId] : []} onChange={(v) => v[0] && sheetPick('statusId', v)} />}
            {sheet === 'assignee' && <SheetChoices title="" options={memberOptions} value={task.assignedTo ? [task.assignedTo] : []} onChange={(v) => sheetPick('assignedTo', v)} />}
            {sheet === 'priority' && <SheetChoices title="" options={prioOptions} value={[task.priority]} onChange={(v) => v[0] && sheetPick('priority', v)} />}
          </BottomSheet>
        )}
      </ModalBody>
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="tpanel-field">
      <span className="tpanel-label">{label}</span>
      {children}
    </div>
  );
}

/** Edit board columns: names, what each counts as, order. */
export function ColumnsModal({ statuses, onClose }: { statuses: BoardStatus[]; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [rows, setRows] = useState(() =>
    statuses.map((s) => ({
      key: s.id,
      id: s.id as string | undefined,
      name: s.name,
      category: s.category as string,
      wip: s.wipLimit ? String(s.wipLimit) : '',
    })),
  );
  const [error, setError] = useState<Error | null>(null);
  const kindOptions = Object.entries(b.kinds).map(([key, label]) => ({
    key,
    label,
  }));
  const move = (i: number, d: number) =>
    setRows((rs) => {
      const next = [...rs];
      const [x] = next.splice(i, 1);
      next.splice(i + d, 0, x!);
      return next;
    });
  return (
    <ModalDialog onClose={onClose} width="medium" shouldCloseOnEscapePress={false}>
      <ModalHeader>
        <ModalTitle>{b.columnsTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <p className="muted">{b.columnsHint}</p>
          <ul className="quote-items">
            {rows.map((r, i) => (
              <li key={r.key} className="quote-item">
                <div className="form-grid">
                  <TextField id={`col-n-${r.key}`} label={b.columnName} value={r.name} onChange={(name) => setRows((rs) => rs.map((x) => (x.key === r.key ? { ...x, name } : x)))} />
                  <SelectField id={`col-k-${r.key}`} label={b.columnKind} options={kindOptions} value={r.category} onChange={(category) => setRows((rs) => rs.map((x) => (x.key === r.key ? { ...x, category: category ?? 'doing' } : x)))} />
                  <TextField id={`col-w-${r.key}`} label={b.wipLimit} inputMode="numeric" hint={b.wipHint} value={r.wip} onChange={(wip) => setRows((rs) => rs.map((x) => (x.key === r.key ? { ...x, wip: wip.replace(/\D/g, '') } : x)))} />
                </div>
                <span className="quick-actions">
                  <Button spacing="compact" isDisabled={i === 0} onClick={() => move(i, -1)}>
                    ↑
                  </Button>
                  <Button spacing="compact" isDisabled={i === rows.length - 1} onClick={() => move(i, 1)}>
                    ↓
                  </Button>
                  <Button spacing="compact" appearance="subtle" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}>
                    {labels.common.delete}
                  </Button>
                </span>
              </li>
            ))}
          </ul>
          <div>
            <Button
              onClick={() =>
                setRows((rs) => [
                  ...rs,
                  {
                    key: `n${rs.length}-${Date.now()}`,
                    id: undefined,
                    name: '',
                    category: 'doing',
                    wip: '',
                  },
                ])
              }
            >
              {b.addColumn}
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
          onClick={async () => {
            try {
              await api('/api/task-statuses', {
                method: 'PUT',
                json: {
                  statuses: rows.map((r) => ({
                    id: r.id,
                    name: r.name,
                    category: r.category,
                    wipLimit: r.wip ? Number(r.wip) : null,
                  })),
                },
              });
              await queryClient.invalidateQueries({ queryKey: ['task-board'] });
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

/** Subtasks (Jira and Asana): smaller pieces of the task, each with its own person and due date, in their owners' work. */
function Subtasks({ data, editable, members, onChanged }: { data: TaskDetail; editable: boolean; members: Array<{ userId: string; name: string }>; onChanged: () => Promise<unknown> }) {
  const [, setParams] = useSearchParams();
  const [v, setV] = useState({ title: '', assignedTo: data.task.assignedTo ?? '', due: '' });
  const [error, setError] = useState<Error | null>(null);
  const list = data.subtasks ?? [];
  const done = list.filter((x) => x.status === 'done').length;
  const run = async (fn: () => Promise<unknown>) => {
    setError(null);
    try {
      await fn();
      await onChanged();
    } catch (e) {
      setError(e as Error);
    }
  };
  return (
    <section className="tpanel-section">
      <h3>{`${b.subtasks}${list.length ? ` · ${b.subtasksProgress(done, list.length)}` : ''}`}</h3>
      <ErrorNotice error={error} />
      <ul className="tcheck">
        {list.map((x) => (
          <li key={x.id}>
            <Checkbox isChecked={x.status === 'done'} isDisabled={!editable} label={`${taskKey(x.number)} ${x.title}`} onChange={(e) => void run(() => api(`/api/tasks/${x.id}`, { method: 'PATCH', json: { status: e.currentTarget.checked ? 'done' : 'open' } }))} />
            <span className="muted">{[x.assigneeName, x.dueAt ? formatDate(x.dueAt) : null].filter(Boolean).join(' · ')}</span>
            <Button spacing="compact" appearance="subtle" onClick={() => setParams((p) => { const n = new URLSearchParams(p); n.set('task', x.id); return n; })}>
              {b.subtaskOpen}
            </Button>
          </li>
        ))}
      </ul>
      {editable && (
        <form
          className="subtask-add"
          onSubmit={(e) => {
            e.preventDefault();
            if (!v.title.trim()) return;
            void run(async () => {
              await api('/api/tasks', { method: 'POST', json: { title: v.title.trim(), parentId: data.task.id, assignedTo: v.assignedTo || null, dueAt: v.due ? new Date(`${v.due}T18:00:00+05:30`).toISOString() : null } });
              setV({ ...v, title: '', due: '' });
            });
          }}
        >
          <Textfield isCompact aria-label={b.addSubtask} placeholder={b.addSubtask} value={v.title} onChange={(e) => setV({ ...v, title: e.currentTarget.value })} />
          <div className="subtask-person">
            <Select
              aria-label={b.subtaskPerson}
              spacing="compact"
              options={members.map((m) => ({ value: m.userId, label: m.name }))}
              value={members.filter((m) => m.userId === v.assignedTo).map((m) => ({ value: m.userId, label: m.name }))[0] ?? null}
              onChange={(o) => setV({ ...v, assignedTo: o?.value ?? '' })}
              {...sel}
            />
          </div>
          <div className="subtask-due">
            <Textfield isCompact type="date" aria-label={b.subtaskDue} value={v.due} onChange={(e) => setV({ ...v, due: e.currentTarget.value })} />
          </div>
          <Button type="submit" spacing="compact" isDisabled={!v.title.trim()}>
            {b.subtaskAdd}
          </Button>
        </form>
      )}
    </section>
  );
}

/** Dependencies (Jira's "is blocked by" and "blocks"): the tasks this one waits for, and the tasks waiting for it. */
function Dependencies({ data, editable, onChanged }: { data: TaskDetail; editable: boolean; onChanged: () => Promise<unknown> }) {
  const [, setParams] = useSearchParams();
  const [error, setError] = useState<Error | null>(null);
  const blockers = data.blockers ?? [];
  const blocks = data.blocks ?? [];
  const ids = blockers.map((x) => x.id);
  const open = blockers.filter((x) => x.status === 'open').length;
  const save = async (next: string[]) => {
    setError(null);
    try {
      await api(`/api/tasks/${data.task.id}`, { method: 'PATCH', quiet: true, json: { blockedBy: next } });
      await onChanged();
    } catch (e) {
      setError(e as Error);
    }
  };
  const openTask = (id: string) => setParams((p) => { const n = new URLSearchParams(p); n.set('task', id); return n; });
  const row = (x: TaskDep, removable: boolean) => (
    <li key={x.id} className="tdep">
      <span className={x.status === 'done' ? 'tdep-title is-done' : 'tdep-title'}>{`${taskKey(x.number)} ${x.title}`}</span>
      {x.status === 'done' ? <span className="loz loz-success">{b.depDone}</span> : <span className="muted">{[x.assigneeName, x.dueAt ? formatDate(x.dueAt) : null].filter(Boolean).join(' · ')}</span>}
      <Button spacing="compact" appearance="subtle" onClick={() => openTask(x.id)}>{b.subtaskOpen}</Button>
      {removable && editable && <IconButton spacing="compact" appearance="subtle" icon={CrossIcon} label={b.removeBlocker(taskKey(x.number))} onClick={() => void save(ids.filter((y) => y !== x.id))} />}
    </li>
  );
  return (
    <section className="tpanel-section">
      <h3>{b.blockedBy}</h3>
      <ErrorNotice error={error} />
      {open > 0 && <p className="tdep-warn">{b.waitingFor(open)}</p>}
      {blockers.length > 0 ? <ul className="tdeps">{blockers.map((x) => row(x, true))}</ul> : !editable && <p className="muted">{b.depNone}</p>}
      {editable && (
        <div className="tdep-add">
          <AsyncSelect
            aria-label={b.addBlocker}
            placeholder={b.addBlocker}
            spacing="compact"
            cacheOptions
            defaultOptions
            value={null}
            loadOptions={async (input: string) => {
              const res = await api<{ tasks: Array<{ id: string; number: number | null; title: string; kind?: string; parentId?: string | null }> }>(`/api/task-board?scope=all&doneDays=0${input ? `&q=${encodeURIComponent(input)}` : ''}`);
              return res.tasks
                .filter((x) => (x.kind ?? 'task') === 'task' && x.id !== data.task.id && !ids.includes(x.id))
                .slice(0, 20)
                .map((x) => ({ value: x.id, label: `${taskKey(x.number)} ${x.title}` }));
            }}
            onChange={(o) => { const opt = o as { value: string } | null; if (opt) void save([...ids, opt.value]); }}
            {...sel}
          />
        </div>
      )}
      {blocks.length > 0 && (
        <>
          <h3 className="tdep-sub">{b.blocks}</h3>
          <ul className="tdeps">{blocks.map((x) => row(x, false))}</ul>
        </>
      )}
    </section>
  );
}
