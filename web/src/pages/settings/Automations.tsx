import Button, { IconButton } from '@atlaskit/button/new';
import { ErrorMessage, Label } from '@atlaskit/form';
import AddIcon from '@atlaskit/icon/core/add';
import DeleteIcon from '@atlaskit/icon/core/delete';
import Lozenge from '@atlaskit/lozenge';
import Select from '@atlaskit/select';
import Textfield from '@atlaskit/textfield';
import Toggle from '@atlaskit/toggle';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader, useConfirm } from '../../components/common';
import { DataTable, type Column } from '../../components/DataTable';
import { toast } from '../../components/Toast';
import { api, ApiError } from '../../lib/api';
import { usePipelines } from '../../lib/deals';
import { useAllFields } from '../../lib/fields';
import { formatDateTime, timeAgo, useLeadOptions, useMembers } from '../../lib/leads';
import { labels } from '../../labels';

const t = labels.automations;
type Obj = 'lead' | 'deal' | 'contact' | 'project' | 'task';
type Trigger = { type: 'created' } | { type: 'updated'; field?: string | null } | { type: 'stage_entered'; stageId: string };
type Condition = { field: string; op: 'is' | 'is_not' | 'empty' | 'not_empty' | 'gt' | 'lt' | 'contains'; value?: string | number | null };
type Action =
  | { type: 'assign'; userIds: string[] }
  | { type: 'create_task'; title: string; dueInDays?: number | null; assignTo?: string | null; priority?: 'low' | 'medium' | 'high' | null }
  | { type: 'update_field'; field: string; value: unknown }
  | { type: 'notify'; to: string; message: string }
  | { type: 'add_note'; body: string }
  | { type: 'webhook'; url: string };
interface Automation {
  id: string;
  name: string;
  object: Obj;
  trigger: Trigger;
  conditions: Condition[];
  actions: Action[];
  enabled: boolean;
  runs?: number;
  failed?: number;
  lastRun?: string | null;
}
interface Run {
  id: string;
  recordId: string;
  recordLabel: string | null;
  status: 'done' | 'skipped' | 'failed';
  log: string[];
  createdAt: string;
}

const objects: Obj[] = ['lead', 'deal', 'contact', 'project', 'task'];
/** Built-in fields an automation can test or set, per record (custom fields are added from Settings > Fields). */
const builtIn: Record<Obj, string[]> = {
  lead: ['source', 'status', 'priority', 'service', 'propertyType', 'budget', 'city', 'ownerId'],
  deal: ['stageId', 'value', 'ownerId', 'expectedCloseDate'],
  contact: ['type', 'city', 'ownerId'],
  project: ['status', 'jobType', 'managerId'],
  task: ['priority', 'status', 'assignedTo'],
};
const settable: Record<Obj, string[]> = { lead: ['status', 'priority'], deal: ['expectedCloseDate', 'value'], contact: ['type', 'city'], project: ['status'], task: ['priority', 'status'] };

/** Settings > Automations (HubSpot workflows): each one, what starts it, how often it ran and whether it's on. */
export function AutomationsList() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['automations'], queryFn: () => api<{ automations: Automation[] }>('/api/automations') });
  const columns: Array<Column<Automation>> = [
    { key: 'name', label: t.colName, fixed: true, render: (a) => <span className="cell-main">{a.name}</span>, value: (a) => a.name, filter: 'text' },
    { key: 'object', label: t.colObject, render: (a) => t.objects[a.object], value: (a) => t.objects[a.object], filter: objects.map((o) => ({ value: t.objects[o], label: t.objects[o] })) },
    { key: 'trigger', label: t.colTrigger, render: (a) => t.triggers[a.trigger.type] },
    { key: 'runs', label: t.colRuns, align: 'end', render: (a) => (a.failed ? <span className="quick-actions">{a.runs}<Lozenge appearance="removed">{t.failedN(a.failed)}</Lozenge></span> : String(a.runs ?? 0)), value: (a) => a.runs ?? 0 },
    { key: 'last', label: t.colLast, render: (a) => (a.lastRun ? timeAgo(a.lastRun) : '—'), value: (a) => a.lastRun ?? null, filter: 'date' },
    {
      key: 'on',
      label: t.colOn,
      render: (a) => (
        <span onClick={(e) => e.stopPropagation()} role="presentation">
          <Toggle
            label={t.toggle(a.name)}
            isChecked={a.enabled}
            onChange={async () => {
              await api(`/api/automations/${a.id}`, { method: 'PATCH', json: { enabled: !a.enabled } });
              await queryClient.invalidateQueries({ queryKey: ['automations'] });
            }}
          />
        </span>
      ),
      value: (a) => (a.enabled ? t.on : t.off),
    },
  ];
  return (
    <>
      <PageHeader crumbs={[{ label: labels.nav.settings, to: '/app/settings' }]} title={t.title} description={t.intro} actions={<Button appearance="primary" iconBefore={AddIcon} onClick={() => navigate('/app/settings/automations/new')}>{t.create}</Button>} />
      {q.isPending ? <Loading /> : q.error ? <ErrorNotice error={q.error} /> : (
        <DataTable id="automations" rows={q.data.automations} columns={columns} rowKey={(a) => a.id} rowHref={(a) => `/app/settings/automations/${a.id}`} noun={t.count} empty={<p className="muted">{t.empty}</p>} />
      )}
    </>
  );
}

/** The builder: When → Only if → Then, top to bottom (HubSpot's workflow editor, kept to one column), and its runs. */
export function AutomationBuilder() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const q = useQuery({ queryKey: ['automation', id], queryFn: () => api<{ automation: Automation; runs: Run[] }>(`/api/automations/${id}`), enabled: !isNew });
  if (!isNew && q.isPending) return <Loading />;
  if (!isNew && q.error) return <ErrorNotice error={q.error} />;
  return <Builder key={id ?? 'new'} initial={isNew ? null : q.data!.automation} runs={isNew ? [] : q.data!.runs} />;
}

function Builder({ initial, runs }: { initial: Automation | null; runs: Run[] }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [confirm, confirmUi] = useConfirm();
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active');
  const options = useLeadOptions().data;
  const pipelines = usePipelines().data?.pipelines ?? [];
  const allFields = useAllFields().data?.fields ?? [];
  const [name, setName] = useState(initial?.name ?? '');
  const [object, setObject] = useState<Obj>(initial?.object ?? 'lead');
  const [trigger, setTrigger] = useState<Trigger>(initial?.trigger ?? { type: 'created' });
  const [conditions, setConditions] = useState<Condition[]>(initial?.conditions ?? []);
  const [actions, setActions] = useState<Action[]>(initial?.actions ?? [{ type: 'create_task', title: '', dueInDays: 1, assignTo: 'owner' }]);
  const [enabled, setEnabled] = useState(initial?.enabled ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const customFor = allFields.filter((f) => f.object === object);
  const fieldOptions = [...builtIn[object].map((k) => ({ value: k, label: t.fields[k] ?? k })), ...customFor.map((f) => ({ value: `custom.${f.key}`, label: f.label }))];
  const setFieldOptions = [...settable[object].map((k) => ({ value: k, label: t.fields[k] ?? k })), ...customFor.map((f) => ({ value: `custom.${f.key}`, label: f.label }))];
  const memberOptions = members.map((m) => ({ value: m.userId, label: m.name }));
  const stageOptions = pipelines.flatMap((p) => p.stages.map((s) => ({ value: s.id, label: pipelines.length > 1 ? `${p.name}: ${s.name}` : s.name })));
  /** Choices for a field's value, when the field has a fixed list. */
  const choicesFor = (field: string): Array<{ value: string; label: string }> | null => {
    if (field === 'ownerId' || field === 'managerId' || field === 'assignedTo') return memberOptions;
    if (field === 'stageId') return stageOptions;
    if (object === 'lead' && options) {
      const map: Record<string, Array<{ key: string; label: string }>> = { source: options.sources, status: options.statuses, priority: options.priorities, service: options.services, propertyType: options.propertyTypes, budget: options.budgets };
      if (map[field]) return map[field]!.map((o) => ({ value: o.key, label: o.label }));
    }
    if (object === 'task' && field === 'priority') return ['urgent', 'high', 'normal', 'low'].map((k) => ({ value: k, label: t.priorities[k as 'urgent'] }));
    if (object === 'task' && field === 'status') return [{ value: 'open', label: t.open }, { value: 'done', label: t.done }];
    if (field.startsWith('custom.')) {
      const f = customFor.find((x) => `custom.${x.key}` === field);
      if (f && (f.type === 'select' || f.type === 'multi_select')) return f.options.map((o) => ({ value: o.key, label: o.label }));
      if (f?.type === 'checkbox') return [{ value: 'true', label: t.yes }, { value: 'false', label: t.no }];
    }
    return null;
  };
  const valueInput = (field: string, value: unknown, onChange: (v: string | null) => void, label: string) => {
    const choices = choicesFor(field);
    return choices ? (
      <Select aria-label={label} options={choices} value={choices.find((c) => c.value === String(value ?? '')) ?? null} onChange={(o) => onChange(o?.value ?? null)} placeholder={t.choose} />
    ) : (
      <Textfield aria-label={label} value={value == null ? '' : String(value)} onChange={(e) => onChange(e.currentTarget.value)} />
    );
  };
  const patchAction = (i: number, a: Partial<Action>) => setActions(actions.map((x, j) => (j === i ? ({ ...x, ...a } as Action) : x)));

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const json = { name, object, trigger, conditions, actions, enabled };
      const res = initial ? await api<{ automation: Automation }>(`/api/automations/${initial.id}`, { method: 'PUT', json }) : await api<{ automation: Automation }>('/api/automations', { method: 'POST', json });
      await queryClient.invalidateQueries({ queryKey: ['automations'] });
      await queryClient.invalidateQueries({ queryKey: ['automation', res.automation.id] });
      toast(t.saved(name), { kind: 'success' });
      if (!initial) navigate(`/app/settings/automations/${res.automation.id}`, { replace: true });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t.failed);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader
        crumbs={[{ label: labels.nav.settings, to: '/app/settings' }, { label: t.title, to: '/app/settings/automations' }]}
        title={initial ? initial.name : t.create}
        actions={
          <span className="quick-actions">
            <Toggle label={t.onLabel} isChecked={enabled} onChange={() => setEnabled(!enabled)} />
            <span className="muted">{enabled ? t.on : t.off}</span>
            {initial && (
              <Button
                appearance="subtle"
                iconBefore={DeleteIcon}
                onClick={async () => {
                  if (!(await confirm({ title: t.deleteTitle(initial.name), body: t.deleteBody, action: t.deleteAction, danger: true }))) return;
                  await api(`/api/automations/${initial.id}`, { method: 'DELETE' });
                  await queryClient.invalidateQueries({ queryKey: ['automations'] });
                  navigate('/app/settings/automations');
                }}
              >
                {t.deleteAction}
              </Button>
            )}
            <Button appearance="primary" isLoading={saving} onClick={() => void save()}>{labels.common.save}</Button>
          </span>
        }
      />
      {confirmUi}
      <div className="auto-flow">
        <section className="rcard auto-step">
          <h2 className="rcard-title">{t.nameStep}</h2>
          <Label htmlFor="auto-name">{t.name}</Label>
          <Textfield id="auto-name" value={name} placeholder={t.namePlaceholder} onChange={(e) => setName(e.currentTarget.value)} />
        </section>
        <section className="rcard auto-step">
          <h2 className="rcard-title">{t.when}</h2>
          <div className="auto-row">
            <Select
              aria-label={t.object}
              options={objects.map((o) => ({ value: o, label: t.objects[o] }))}
              value={{ value: object, label: t.objects[object] }}
              onChange={(o) => {
                if (!o) return;
                setObject(o.value);
                setConditions([]);
                if (o.value !== 'deal' && trigger.type === 'stage_entered') setTrigger({ type: 'created' });
              }}
            />
            <Select
              aria-label={t.trigger}
              options={(['created', 'updated', ...(object === 'deal' ? ['stage_entered'] : [])] as Array<Trigger['type']>).map((k) => ({ value: k, label: t.triggers[k] }))}
              value={{ value: trigger.type, label: t.triggers[trigger.type] }}
              onChange={(o) => o && setTrigger(o.value === 'stage_entered' ? { type: 'stage_entered', stageId: stageOptions[0]?.value ?? '' } : o.value === 'updated' ? { type: 'updated', field: null } : { type: 'created' })}
            />
            {trigger.type === 'updated' && (
              <Select aria-label={t.whichField} isClearable placeholder={t.anyField} options={fieldOptions} value={fieldOptions.find((f) => f.value === trigger.field) ?? null} onChange={(o) => setTrigger({ type: 'updated', field: o?.value ?? null })} />
            )}
            {trigger.type === 'stage_entered' && <Select aria-label={t.stage} options={stageOptions} value={stageOptions.find((s) => s.value === trigger.stageId) ?? null} onChange={(o) => o && setTrigger({ type: 'stage_entered', stageId: o.value })} />}
          </div>
        </section>
        <section className="rcard auto-step">
          <h2 className="rcard-title">{t.onlyIf}</h2>
          {conditions.length === 0 && <p className="muted">{t.noConditions}</p>}
          {conditions.map((c, i) => (
            <div key={i} className="auto-row">
              <Select aria-label={t.field} options={fieldOptions} value={fieldOptions.find((f) => f.value === c.field) ?? null} onChange={(o) => o && setConditions(conditions.map((x, j) => (j === i ? { ...x, field: o.value, value: null } : x)))} />
              <Select aria-label={t.op} options={(['is', 'is_not', 'empty', 'not_empty', 'gt', 'lt', 'contains'] as const).map((k) => ({ value: k, label: t.ops[k] }))} value={{ value: c.op, label: t.ops[c.op] }} onChange={(o) => o && setConditions(conditions.map((x, j) => (j === i ? { ...x, op: o.value } : x)))} />
              {c.op !== 'empty' && c.op !== 'not_empty' && valueInput(c.field, c.value, (v) => setConditions(conditions.map((x, j) => (j === i ? { ...x, value: v } : x))), t.value)}
              <IconButton appearance="subtle" icon={DeleteIcon} label={t.removeCondition} onClick={() => setConditions(conditions.filter((_, j) => j !== i))} />
            </div>
          ))}
          <Button appearance="subtle" iconBefore={AddIcon} onClick={() => setConditions([...conditions, { field: fieldOptions[0]?.value ?? 'status', op: 'is', value: null }])}>{t.addCondition}</Button>
        </section>
        <section className="rcard auto-step">
          <h2 className="rcard-title">{t.then}</h2>
          {actions.map((a, i) => (
            <div key={i} className="auto-action">
              <div className="auto-row">
                <Select
                  aria-label={t.actionType}
                  options={(['create_task', 'assign', 'update_field', 'notify', 'add_note', 'webhook'] as const).filter((k) => k !== 'add_note' || ['lead', 'deal', 'contact'].includes(object)).map((k) => ({ value: k, label: t.actions[k] }))}
                  value={{ value: a.type, label: t.actions[a.type] }}
                  onChange={(o) => {
                    if (!o) return;
                    const fresh: Record<Action['type'], Action> = { create_task: { type: 'create_task', title: '', dueInDays: 1, assignTo: 'owner' }, assign: { type: 'assign', userIds: [] }, update_field: { type: 'update_field', field: setFieldOptions[0]?.value ?? '', value: null }, notify: { type: 'notify', to: 'owner', message: '' }, add_note: { type: 'add_note', body: '' }, webhook: { type: 'webhook', url: '' } };
                    setActions(actions.map((x, j) => (j === i ? fresh[o.value] : x)));
                  }}
                />
                <IconButton appearance="subtle" icon={DeleteIcon} label={t.removeAction} onClick={() => setActions(actions.filter((_, j) => j !== i))} />
              </div>
              {a.type === 'create_task' && (
                <div className="auto-row">
                  <Textfield aria-label={t.taskTitle} placeholder={t.taskTitlePlaceholder} value={a.title} onChange={(e) => patchAction(i, { title: e.currentTarget.value })} />
                  <Textfield aria-label={t.dueIn} type="number" min={0} value={a.dueInDays == null ? '' : String(a.dueInDays)} onChange={(e) => patchAction(i, { dueInDays: e.currentTarget.value === '' ? null : Math.max(0, Math.round(Number(e.currentTarget.value))) })} elemAfterInput={<span className="input-suffix">{t.daysLater}</span>} />
                  <Select aria-label={t.assignTo} options={[{ value: 'owner', label: t.recordOwner }, ...memberOptions]} value={[{ value: 'owner', label: t.recordOwner }, ...memberOptions].find((o) => o.value === (a.assignTo ?? 'owner')) ?? null} onChange={(o) => patchAction(i, { assignTo: o?.value ?? 'owner' })} />
                </div>
              )}
              {a.type === 'assign' && <Select aria-label={t.rotateAmong} isMulti options={memberOptions} value={memberOptions.filter((o) => a.userIds.includes(o.value))} onChange={(l) => patchAction(i, { userIds: l.map((o) => o.value) })} placeholder={t.rotateAmong} />}
              {a.type === 'update_field' && (
                <div className="auto-row">
                  <Select aria-label={t.field} options={setFieldOptions} value={setFieldOptions.find((f) => f.value === a.field) ?? null} onChange={(o) => o && patchAction(i, { field: o.value, value: null })} />
                  {valueInput(a.field, a.value, (v) => patchAction(i, { value: v === 'true' ? true : v === 'false' ? false : v }), t.value)}
                </div>
              )}
              {a.type === 'notify' && (
                <div className="auto-row">
                  <Select aria-label={t.notifyWho} options={[{ value: 'owner', label: t.recordOwner }, ...memberOptions]} value={[{ value: 'owner', label: t.recordOwner }, ...memberOptions].find((o) => o.value === a.to) ?? null} onChange={(o) => o && patchAction(i, { to: o.value })} />
                  <Textfield aria-label={t.message} placeholder={t.messagePlaceholder} value={a.message} onChange={(e) => patchAction(i, { message: e.currentTarget.value })} />
                </div>
              )}
              {a.type === 'add_note' && <Textfield aria-label={t.note} value={a.body} placeholder={t.notePlaceholder} onChange={(e) => patchAction(i, { body: e.currentTarget.value })} />}
              {a.type === 'webhook' && <Textfield aria-label={t.url} value={a.url} placeholder="https://hooks.zapier.com/…" onChange={(e) => patchAction(i, { url: e.currentTarget.value })} />}
            </div>
          ))}
          <Button appearance="subtle" iconBefore={AddIcon} onClick={() => setActions([...actions, { type: 'create_task', title: '', dueInDays: 1, assignTo: 'owner' }])}>{t.addAction}</Button>
          <p className="muted">{t.nameHint}</p>
        </section>
        {error && <ErrorMessage>{error}</ErrorMessage>}
        {initial && (
          <section className="rcard auto-step">
            <h2 className="rcard-title">{t.history}</h2>
            {runs.length === 0 ? (
              <p className="muted">{t.noRuns}</p>
            ) : (
              <ul className="auto-runs">
                {runs.map((r) => (
                  <li key={r.id}>
                    <Lozenge appearance={r.status === 'failed' ? 'removed' : 'success'}>{t.status[r.status]}</Lozenge>
                    <span className="cell-main">{r.recordLabel}</span>
                    <span className="cell-sub">{formatDateTime(r.createdAt)}</span>
                    <span className="cell-sub">{r.log.join(' · ')}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </>
  );
}
