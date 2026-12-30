import { AsyncSelect } from '@atlaskit/select';
import { RecordLink } from '../../components/RecordLink';
import { TextSelect } from '../../components/TextSelect';
import { CustomFieldsCard } from '../../components/CustomFields';
import { CreatePanel, useMarkDirty } from '../../components/CreatePanel';
import { RecordField, RecordSearch, recordIds, useRecord, type FoundRecord } from '../../components/RecordSearch';
import { kindIcons, TaskTag } from './TaskTag';

import { ArrowDownIcon, ChevronDownIcon, ArrowUpIcon, ChevronRightIcon, DeleteIcon } from '../../ui/icons';
import { CrossIcon } from '../../ui/icons';
import { Initials } from '../../components/Initials';
import Button, { IconButton } from '../../ui/Button';
import { Checkbox } from '@atlaskit/checkbox';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import TextArea from '@atlaskit/textarea';
import CreatableSelect from '@atlaskit/select/CreatableSelect';
import Textfield from '@atlaskit/textfield';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ErrorNotice, Loading } from '../../components/common';
import { MultiSelectField, SelectField, TextAreaField, TextField } from '../../components/fields';
import { API_URL } from '../../config';
import { activeWorkspace, api, ApiError } from '../../lib/api';
import { formatDateTime, timeAgo, useMembers } from '../../lib/leads';
import { repeatKey, repeatPresets, taskKey, type BoardData, type BoardStatus, type TaskDep, type TaskDetail } from '../../lib/taskboard';
import { formatSize, uploadForm } from '../../lib/documents';
import { PeopleSelect, PersonField, PersonSelect } from '../../components/People';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { useIsMobile } from '../../shell/use-is-mobile';
import { DropdownItem, DropdownItemGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import { ShowMoreHorizontalIcon } from '../../ui/icons';
import { CheckMarkIcon } from '../../ui/icons';
import { toast } from '../../components/Toast';
import { FilePick } from '../../components/FilePick';
import { Tabs } from '../../ui/Tabs';
import { DueField } from './DueField';
import { formatDue, hasTime } from './due';

const t = labels.tasks;
const b = t.board;
const sel = {
  menuPosition: 'fixed' as const,
  menuPortalTarget: document.body,
  classNamePrefix: 'modal-select',
};
const colorNames = ['blue', 'green', 'orange', 'red', 'teal', 'lime', 'magenta', 'yellow', 'gray'];

/** Card detail, Jira-style: the work on the left, the fields on the right. taskId null creates a new task. */
export function TaskPanel({ taskId, board, defaults, onClose, onCreated }: { taskId: string | null; board: BoardData; defaults: { assignedTo: string | null; projectId: string | null; leadId?: string | null; dealId?: string | null; contactId?: string | null; statusId?: string | null; dueAt?: string | null }; onClose: () => void; onCreated: (id: string) => void }) {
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

export function NewTask(props: Parameters<typeof NewTaskForm>[0]) {
  return (
    <CreatePanel title={t.add} onClose={props.onClose}>
      {() => <NewTaskForm {...props} />}
    </CreatePanel>
  );
}

function NewTaskForm({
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
    contactId?: string | null;
    statusId?: string | null;
    dueAt?: string | null;
  };
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const queryClient = useQueryClient();
  const first = defaults.statusId ?? board.statuses[0]?.id ?? '';
  const [v, setV] = useState({
    title: '',
    notes: '',
    statusId: first,
    assignedTo: defaults.assignedTo,
    dueAt: defaults.dueAt ?? null,
    priority: 'normal',
    labels: [] as string[],
    location: '',
  });
  // Filled in from the page it was opened on; undefined until someone chooses, so the name can arrive after the form.
  const opened = useRecord(defaults);
  const [chosen, setChosen] = useState<FoundRecord | null | undefined>(undefined);
  const linked = chosen === undefined ? opened : chosen;
  const kinds = board.labels.filter((x) => x.icon);
  const toggle = (id: string) => setV((x) => ({ ...x, labels: x.labels.includes(id) ? x.labels.filter((y) => y !== id) : [...x.labels, id] }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await api<{ task: { id: string } }>('/api/tasks', {
        method: 'POST',
        json: {
          title: v.title,
          notes: v.notes,
          statusId: v.statusId,
          assignedTo: v.assignedTo,
          dueAt: v.dueAt,
          priority: v.priority,
          ...(chosen === undefined ? { projectId: defaults.projectId, leadId: defaults.leadId, dealId: defaults.dealId, contactId: defaults.contactId } : recordIds(chosen)),
          labels: v.labels,
          location: v.location || null,
        },
      });
      await queryClient.invalidateQueries({ queryKey: ['task-board'] });
      await queryClient.invalidateQueries({ queryKey: ['menu-counts'] });
      onCreated(res.task.id);
    } catch (e) {
      if (e instanceof ApiError && e.fields.length) setErrors(Object.fromEntries(e.fields.map((x) => [x.path, x.message])));
      else setError(e as Error);
      setBusy(false);
    }
  };
  // A half-written task asks before it is thrown away.
  const markDirty = useMarkDirty();
  useEffect(() => markDirty(Boolean(v.title.trim() || v.notes.trim())), [markDirty, v.title, v.notes]);
  return (
        <form
          className="form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <ErrorNotice error={error} />
          <TextField id="nt-title" label={t.placeholder} required autoFocus value={v.title} onChange={(title) => setV({ ...v, title })} error={errors.title} />
          {kinds.length > 0 && (
            <div className="field">
              <span className="field-label" id="nt-kind">{b.kind}</span>
              <span className="kinds" role="group" aria-labelledby="nt-kind">
                {kinds.map((k) => {
                  const Icon = kindIcons[k.icon!];
                  return <button key={k.id} type="button" className="pick" aria-pressed={v.labels.includes(k.id)} onClick={() => toggle(k.id)}><Icon label="" size="small" />{k.name}</button>;
                })}
              </span>
            </div>
          )}
          <RecordField id="nt-link" label={b.linkRecord} types={['leads', 'projects', 'contacts']} value={linked} onChange={setChosen} />
          <DueField id="nt-due" value={v.dueAt} onChange={(dueAt) => setV((x) => ({ ...x, dueAt }))} />
          <PersonField id="nt-assignee" label={b.assignee} value={v.assignedTo} onChange={(assignedTo) => setV({ ...v, assignedTo })} clearable />
          <TextAreaField id="nt-notes" label={b.description} value={v.notes} onChange={(notes) => setV({ ...v, notes })} rows={2} />
          <details className="more-fields">
            <summary>{b.moreFields}<ChevronDownIcon label="" size="small" /></summary>
            <div className="form-grid">
              <SelectField id="nt-prio" label={b.priority} options={Object.entries(t.priorities).map(([key, label]) => ({ key, label }))} value={v.priority} onChange={(priority) => setV({ ...v, priority: priority ?? 'normal' })} />
              <SelectField id="nt-status" label={b.status} options={board.statuses.map((s) => ({ key: s.id, label: s.name }))} value={v.statusId} onChange={(statusId) => setV({ ...v, statusId: statusId ?? v.statusId })} />
              <MultiSelectField id="nt-labels" label={b.labels} placeholder={b.chooseTags} options={board.labels.filter((x) => !x.icon).map((x) => ({ key: x.id, label: x.name }))} value={v.labels.filter((id) => !kinds.some((k) => k.id === id))} onChange={(list) => setV({ ...v, labels: [...v.labels.filter((id) => kinds.some((k) => k.id === id)), ...list] })} />
              <TextField id="nt-location" label={b.location} placeholder={b.locationPlaceholder} value={v.location} onChange={(location) => setV({ ...v, location })} />
            </div>
          </details>
          <div className="create-foot">
            <span className="fill" />
            <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
            <Button appearance="primary" type="submit" isLoading={busy}>{t.add}</Button>
          </div>
        </form>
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
  const [relinking, setRelinking] = useState(false);
  const isMobile = useIsMobile();
  const [uploading, setUploading] = useState<number | null>(null);
  // A part with something in it shows; an empty one is a word to press.
  type Part = 'description' | 'checklist' | 'subtasks' | 'waiting' | 'files';
  const [opened, setOpened] = useState<Part[]>([]);
  const has: Record<Part, boolean> = { description: Boolean(task.notes), checklist: data.checklist.length > 0, subtasks: (data.subtasks?.length ?? 0) > 0, waiting: (data.blockers?.length ?? 0) > 0 || (data.blocks?.length ?? 0) > 0, files: data.attachments.length > 0 };
  const shows = (k: Part) => has[k] || opened.includes(k);
  const offered = (editable ? ([['description', b.addDescription], ['checklist', b.addChecklist], ...(!task.parentId && can('tasks.create') ? [['subtasks', b.addSubtask]] : []), ['waiting', b.blockedBy], ['files', b.attach]] as Array<[Part, string]>) : []).filter(([k]) => !shows(k));

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['task', task.id] });
    await queryClient.invalidateQueries({ queryKey: ['task-board'] });
    await queryClient.invalidateQueries({ queryKey: ['tasks'] });
    await queryClient.invalidateQueries({ queryKey: ['menu-counts'] });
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
  // A task the app wrote with no column of its own stands in the first one of its state, as on the board.
  const statusNow = board.statuses.find((x) => x.id === task.statusId) ?? board.statuses.find((x) => x.category === (task.status === 'done' ? 'done' : 'todo'));
  const isDone = statusNow?.category === 'done';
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
  // Linked records, each once. A deal and the lead it came from are one record on screen, so only the deal shows.
  const links = [
    task.projectId && data.projectName ? { to: `/app/projects/${task.projectId}`, name: data.projectName } : null,
    task.dealId && data.dealName ? { to: `/app/pipeline/${task.dealId}`, name: data.dealName } : null,
    !task.dealId && task.leadId && data.leadName ? { to: `/app/leads/${task.leadId}`, name: data.leadName } : null,
    task.contactId && data.contactName ? { to: `/app/contacts/${task.contactId}`, name: data.contactName } : null,
  ].filter((x, i, all): x is { to: string; name: string } => Boolean(x) && all.findIndex((y) => y?.name === x!.name) === i);
  const labelOptions = board.labels.map((l) => ({ value: l.id, label: l.name, tag: l }));
  const prioOptions = Object.entries(t.priorities).map(([value, label]) => ({ value, label }));
  const statusOptions = board.statuses.map((s) => ({ value: s.id, label: s.name }));
  const fileUrl = (id: string) => `${API_URL}/api/tasks/${task.id}/attachments/${id}?ws=${activeWorkspace.get() ?? ''}`;

  const deleteConfirm = (
    <div className="stack-sm">
      <p className="text-danger">{b.deleteConfirm}</p>
      <span className="quick-actions">
        <Button
          appearance="danger"
          onClick={async () => {
            await api(`/api/tasks/${task.id}`, { method: 'DELETE' });
            await refresh();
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
  const pick = (label: string, options: Array<{ value: string; label: string }>, value: string, onPick: (v: string) => void, off = !editable) => (
    off ? <span className="tp-read is-static">{options.find((o) => o.value === value)?.label}</span> : <TextSelect label={label} options={options.map((o) => ({ key: o.value, label: o.label }))} value={value} onChange={onPick} />
  );

  // The same fields in the same order at every width: beside the work on a computer, above it on a phone.
  const details = (
    <>
      <dl className="details tp-dl">
        <dt>{b.linkRecord}</dt>
        <dd>
          {links.map((x) => <RecordLink key={x.to} to={x.to}>{x.name}</RecordLink>)}
          {editable && (links.length === 0 || relinking) && <RecordSearch id="tp-link" label={b.linkRecord} types={['leads', 'projects', 'contacts']} value={null} onChange={(r) => { setRelinking(false); if (r) void patch(recordIds(r)); }} />}
          {editable && links.length > 0 && !relinking && <button type="button" className="lk" onClick={() => setRelinking(true)}>{b.linkChange}</button>}
        </dd>
        <dt>{b.status}</dt>
        <dd>{pick(b.status, statusOptions, statusNow?.id ?? '', (v) => void patch({ statusId: v }))}</dd>
        <dt>{b.assignee}</dt>
        <dd>
          <PersonSelect inline label={b.assignee} clearable disabled={!editable} value={task.assignedTo} onChange={(v) => void patch({ assignedTo: v })} />
          {editable && task.assignedTo !== user?.id && (
            <button type="button" className="tp-link" onClick={() => void patch({ assignedTo: user?.id })}>{b.assignToMe}</button>
          )}
        </dd>
        <dt>{b.due}</dt>
        <dd>
          <DueField id="tp-due" hideLabel disabled={!editable} value={task.dueAt} onChange={(dueAt) => void patch({ dueAt })} />
        </dd>
        <dt>{b.priority}</dt>
        <dd>{pick(b.priority, prioOptions, task.priority, (v) => void patch({ priority: v }))}</dd>
        <dt>{b.labels}</dt>
        <dd>
          <CreatableSelect
            isMulti
            spacing="compact"
            aria-label={b.labels}
            isDisabled={!editable}
            placeholder={b.chooseTags}
            formatOptionLabel={(o, meta) => ('tag' in o && meta.context === 'menu' ? <TaskTag tag={(o as { tag: BoardData['labels'][number] }).tag} /> : o.label)}
            options={labelOptions}
            value={labelOptions.filter((o) => task.labels.includes(o.value))}
            onChange={(list) => void patch({ labels: list.map((o) => o.value) })}
            formatCreateLabel={(name) => `${b.newLabel}: ${name}`}
            onCreateOption={async (name) => {
              try {
                // Each new tag takes the next colour.
                const res = await api<{ label: { id: string } }>('/api/task-labels', { method: 'POST', json: { name: name.trim(), color: colorNames[board.labels.length % colorNames.length] } });
                await patch({ labels: [...task.labels, res.label.id] });
              } catch (err) {
                setError(err as Error);
              }
            }}
            {...sel}
          />
          {can('settings.workspace') && <Link className="lk" to="/app/settings/task-tags">{t.tags.edit}</Link>}
        </dd>
        <dt>{b.location}</dt>
        <dd>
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
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          />
        </dd>
        <dt>{b.repeat}</dt>
        <dd>
          {pick(b.repeat, Object.keys(repeatPresets).map((k) => ({ value: k, label: b.repeats[k]! })), repeatKey(task.recurrence), (k) => {
            const preset = repeatPresets[k] ?? null;
            // "Every week" repeats on the due date's weekday (Asana).
            const rule = preset && preset.every === 'week' && !preset.weekdays && task.dueAt ? { ...preset, weekdays: [new Date(new Date(task.dueAt).getTime() + 330 * 60_000).getUTCDay()] } : preset;
            void patch({ recurrence: rule });
          })}
          {task.recurrence && <span className="tp-hint">{b.repeatHint}</span>}
        </dd>
        {/* A reminder counts back from a time, so it shows once the task has one. */}
        {task.dueAt && hasTime(task.dueAt) && (
          <>
            <dt>{b.remind}</dt>
            <dd>{pick(b.remind, Object.entries(b.reminds).map(([value, label]) => ({ value, label })), task.remindBefore == null ? 'none' : String(task.remindBefore), (v) => void patch({ remindBefore: v === 'none' ? null : Number(v) }))}</dd>
          </>
        )}
        <dt>{b.createdLabel}</dt>
        <dd>
          <span className="tp-read is-static">{`${data.reporterName ?? '—'} · ${b.ago(timeAgo(task.createdAt))}`}</span>
        </dd>
      </dl>
      {task.watchers.length > 0 && <p className="muted">{b.watchers(task.watchers.length)}</p>}
      <CustomFieldsCard object="task" custom={(task as { custom?: Record<string, unknown> | null }).custom} endpoint={`/api/tasks/${task.id}`} canEdit={editable} queryKey={['task', task.id]} />
    </>
  );

  return (
    <>
      <ModalHeader>
        <div className="tp-head">
        {/* Jira's breadcrumb: the record this task belongs to, then its own key. */}
        <ModalTitle>
          <span className="tp-crumbs">
            {links[0] && (
              <>
                <RecordLink to={links[0].to}>{links[0].name}</RecordLink>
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
          {editable && (
            <Button appearance={isDone ? 'default' : 'primary'} iconBefore={CheckMarkIcon} onClick={() => void toggleDone()}>
              {isDone ? b.markOpen : b.markDone}
            </Button>
          )}
          <DropdownMenu<HTMLButtonElement>
            placement="bottom-end"
            shouldRenderToParent
            trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => <IconButton {...props} ref={triggerRef} appearance="subtle" icon={ShowMoreHorizontalIcon} label={b.more} />}
          >
            <DropdownItemGroup>
              <DropdownItem onClick={() => { void navigator.clipboard?.writeText(`${window.location.origin}/app/tasks?task=${task.id}`).catch(() => undefined); toast(b.taskLinkCopied); }}>{b.copyLink}</DropdownItem>
              <DropdownItem onClick={() => void patch({ watchers: watching ? task.watchers.filter((w) => w !== user?.id) : [...task.watchers, user?.id] })}>{watching ? b.stopWatching : b.watch}</DropdownItem>
              {can('tasks.create') && <DropdownItem onClick={() => void duplicate()}>{b.duplicate}</DropdownItem>}
            </DropdownItemGroup>
            {can('tasks.delete') && (
              <DropdownItemGroup hasSeparator>
                <DropdownItem onClick={() => setConfirmDelete(true)}>{b.deleteTask}</DropdownItem>
              </DropdownItemGroup>
            )}
          </DropdownMenu>
        </span>
        </div>
      </ModalHeader>
      <ModalBody>
        <ErrorNotice error={error} />
        <div className="tpanel">
          <div className="tpanel-main">
            {confirmDelete && deleteConfirm}
            <div className="tpanel-title">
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
            {isMobile && details}
            {shows('description') && <section className="tpanel-section">
              <h3>{b.description}</h3>
              <TextArea
                aria-label={b.description}
                placeholder={b.descriptionPlaceholder}
                value={notes}
                isReadOnly={!editable}
                minimumRows={2}
                autoFocus={opened.includes('description')}
                resize="smart"
                onChange={(e) => setNotes(e.currentTarget.value)}
                onBlur={() => notes !== (task.notes ?? '') && void patch({ notes: notes || null })}
              />
            </section>}
            {shows('checklist') && <section className="tpanel-section">
                <h3>{`${b.checklist}${data.checklist.length ? ` · ${b.checklistProgress(done, data.checklist.length)}` : ''}`}</h3>
                {data.checklist.length > 0 && <meter className="bar-meter" min={0} max={data.checklist.length} value={done} aria-label={b.checklistProgress(done, data.checklist.length)} />}
                <ul className="tcheck">
                  {data.checklist.map((i) => (
                    <li key={i.id}>
                      <Checkbox isChecked={i.done} isDisabled={!editable} label={i.text} onChange={(e) => void call(`/checklist/${i.id}`, { method: 'PATCH', json: { done: e.currentTarget.checked } })} />
                      {editable && <IconButton appearance="subtle" spacing="compact" icon={DeleteIcon} label={`${labels.common.delete} ${i.text}`} onClick={() => void call(`/checklist/${i.id}`, { method: 'DELETE' })} />}
                    </li>
                  ))}
                </ul>
                {editable && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!newItem.trim()) return;
                      await call('/checklist', { method: 'POST', json: { text: newItem.trim() } });
                      setNewItem('');
                    }}
                  >
                    <Textfield isCompact autoFocus={opened.includes('checklist')} aria-label={b.addItem} placeholder={b.addItem} value={newItem} onChange={(e) => setNewItem(e.currentTarget.value)} />
                  </form>
                )}
              </section>}
            {!task.parentId && shows('subtasks') && <Subtasks data={data} editable={editable} onChanged={refresh} />}
            {shows('waiting') && <Dependencies data={data} editable={editable} onChanged={refresh} />}
            {shows('files') && (
              <section className="tpanel-section">
                <h3>{b.attachments}</h3>
                <ul className="tfiles">
                  {data.attachments.map((a) => (
                    <li key={a.id}>
                      <a href={fileUrl(a.id)} target="_blank" rel="noopener noreferrer">{a.fileName}</a>
                      <span className="muted">{formatSize(a.sizeBytes)}</span>
                      {editable && <IconButton appearance="subtle" spacing="compact" icon={DeleteIcon} label={`${labels.common.delete} ${a.fileName}`} onClick={() => void call(`/attachments/${a.id}`, { method: 'DELETE' })} />}
                    </li>
                  ))}
                </ul>
                {editable && uploading === null && (
                  <FilePick
                    id="tp-file"
                    files={[]}
                    onFiles={async ([f]) => {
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
                )}
                {uploading !== null && <Loading />}
              </section>
            )}
            {offered.length > 0 && (
              <div className="tp-add">
                {offered.map(([k, text]) => (
                  <button key={k} type="button" className="lk" onClick={() => setOpened([...opened, k])}>{text}</button>
                ))}
              </div>
            )}
            {/* Jira's Activity: one feed with All, Comments and History, newest first; the comment box on top. */}
            <section className="tpanel-section">
              <div className="tp-activity-head">
                <h3>{b.activityTitle}</h3>
                <Tabs label={b.activityTitle} value={feed} onChange={setFeed} tabs={(['all', 'comments', 'history'] as const).map((key) => ({ key, label: b.feeds[key] }))} />
              </div>
              <form
                className="tcomment-new"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!comment.trim()) return;
                  await call('/comments', { method: 'POST', json: { body: comment.trim(), mentions } });
                  setComment('');
                  setMentions([]);
                }}
              >
                <TextArea aria-label={b.commentPlaceholder} placeholder={b.commentPlaceholder} value={comment} minimumRows={1} resize="smart" onChange={(e) => setComment(e.currentTarget.value)} />
                {comment.trim() && (
                  <div className="tcomment-actions">
                    <div className="toolbar-select">
                      <PeopleSelect label={b.mention} placeholder={b.mention} value={mentions} onChange={setMentions} />
                    </div>
                    <Button type="submit">{b.send}</Button>
                  </div>
                )}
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
          {!isMobile && <aside className="tpanel-side">{details}</aside>}
        </div>
      </ModalBody>
    </>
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
                  <IconButton appearance="subtle" spacing="compact" icon={ArrowUpIcon} label={b.moveUp(r.name)} isDisabled={i === 0} onClick={() => move(i, -1)} />
                  <IconButton appearance="subtle" spacing="compact" icon={ArrowDownIcon} label={b.moveDown(r.name)} isDisabled={i === rows.length - 1} onClick={() => move(i, 1)} />
                  <IconButton appearance="subtle" spacing="compact" icon={DeleteIcon} label={b.removeColumn(r.name)} onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} />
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
function Subtasks({ data, editable, onChanged }: { data: TaskDetail; editable: boolean; onChanged: () => Promise<unknown> }) {
  const [, setParams] = useSearchParams();
  const [v, setV] = useState({ title: '', assignedTo: data.task.assignedTo ?? '', due: null as string | null });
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
            <span className="muted">{[x.assigneeName, x.dueAt ? formatDue(x.dueAt) : null].filter(Boolean).join(' · ')}</span>
            <IconButton appearance="subtle" spacing="compact" icon={ChevronRightIcon} label={`${b.subtaskOpen} ${x.title}`} onClick={() => setParams((p) => { const n = new URLSearchParams(p); n.set('task', x.id); return n; })} />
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
              await api('/api/tasks', { method: 'POST', json: { title: v.title.trim(), parentId: data.task.id, assignedTo: v.assignedTo || null, dueAt: v.due } });
              setV({ ...v, title: '', due: null });
            });
          }}
        >
          <Textfield isCompact aria-label={b.addSubtask} placeholder={b.addSubtask} value={v.title} onChange={(e) => setV({ ...v, title: e.currentTarget.value })} />
          <div className="subtask-person">
            <PersonSelect inline label={b.subtaskPerson} value={v.assignedTo || null} onChange={(id) => setV({ ...v, assignedTo: id ?? '' })} />
          </div>
          <DueField id="subtask-due" hideLabel label={b.subtaskDue} value={v.due} onChange={(due) => setV((x) => ({ ...x, due }))} />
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
      <button type="button" className={x.status === 'done' ? 'tdep-title tp-link is-done' : 'tdep-title tp-link'} onClick={() => openTask(x.id)}>{`${taskKey(x.number)} ${x.title}`}</button>
      {x.status === 'done' ? <span className="loz loz-success">{b.depDone}</span> : <span className="muted">{[x.assigneeName, x.dueAt ? formatDue(x.dueAt) : null].filter(Boolean).join(' · ')}</span>}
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
          <AsyncSelect className="is-search"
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
