import { useChanged, useUnsaved } from '../../components/Unsaved';
import { BackToSettings } from './SettingsHome';
import { Card } from '../../ui/Card';
import { Picks } from '../../ui/Picks';
import Button, { IconButton } from '../../ui/Button';
import { PeopleSelect, PersonSelect } from '../../components/People';
import { ErrorMessage, Label } from '@atlaskit/form';
import { AddIcon } from '../../ui/icons';
import { DeleteIcon } from '../../ui/icons';
import Lozenge from '../../components/Lozenge';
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
import { ApprovalStep, DateStart, EmailStep, FormStart, HookStart, StageStart, WhatsAppStep } from './AutomationParts';
import { actionsFor, dateChoices, triggersFor, type Action, type AutomationObject, type Trigger } from '../../lib/automations';
import { FieldTests, TestValue } from '../../components/FieldTests';
import { useTestFields, type FieldTest } from '../../lib/field-tests';
import { useAllFields } from '../../lib/fields';
import { formatDateTime, timeAgo} from '../../lib/leads';
import { labels } from '../../labels';

const t = labels.automations;
type Obj = AutomationObject;
type Condition = FieldTest;
interface Automation {
  id: string;
  name: string;
  object: Obj;
  trigger: Trigger;
  conditions: Condition[];
  actions: Action[];
  enabled: boolean;
  hookUrl?: string | null;
  lastHook?: { at: string; fields: Record<string, string> } | null;
  runs?: number;
  failed?: number;
  lastRun?: string | null;
}
interface Run {
  id: string;
  recordId: string | null;
  recordLabel: string | null;
  status: 'running' | 'waiting' | 'done' | 'skipped' | 'failed' | 'rejected';
  log: string[];
  createdAt: string;
}

const runColour = { running: 'inprogress', waiting: 'moved', done: 'success', skipped: 'default', failed: 'removed', rejected: 'default' } as const;
// A lead and its place in a pipeline are one choice; "Applies" says which the automation watches.
const objects: Obj[] = ['lead', 'contact', 'project', 'task'];
const stageStarts: Array<Trigger['type']> = ['stage_entered', 'in_stage'];
/** Built-in fields an automation can set (custom fields are added from Settings > Fields). */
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
      <BackToSettings />
      <PageHeader title={t.title} actions={<Button appearance="primary" onClick={() => navigate('/app/settings/automations/new')}>{t.create}</Button>} />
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

  const { changed, saved: keep } = useChanged([name, object, trigger, conditions, actions, enabled]);
  const unsaved = useUnsaved(changed && !saving);
  const fieldOptions = useTestFields(object);
  const notSettable = allFields.filter((f) => f.object === object && (f.type === 'file' || f.type === 'formula' || f.type === 'link')).map((f) => `custom.${f.key}`);
  const setFieldOptions = fieldOptions.filter((f) => settable[object].includes(f.value) || (f.value.startsWith('custom.') && !notSettable.includes(f.value)));
  const stageOptions = pipelines.flatMap((p) => p.stages.map((s) => ({ value: s.id, label: pipelines.length > 1 ? `${p.name}: ${s.name}` : s.name })));
  /** Each start as it is when first picked. */
  const freshStart = (type: Trigger['type'], o: Obj): Trigger => {
    const stageId = stageOptions[0]?.value ?? '';
    switch (type) {
      case 'stage_entered':
        return { type, stageId };
      case 'in_stage':
        return { type, stageId, days: 7, time: '10:00' };
      case 'updated':
        return { type, field: null };
      case 'date':
        return { type, field: o === object ? (dateChoices(o, fieldOptions)[0]?.key ?? '') : 'createdAt', days: 0, time: '10:00' };
      case 'form_submitted':
        return { type, formId: null };
      case 'webhook':
        return { type, by: o === 'task' ? 'id' : 'phone', field: '' };
      default:
        return { type: 'created' };
    }
  };
  /** Another kind of record has other fields and actions, so what no longer fits is dropped. */
  const switchTo = (o: Obj, start: Trigger) => {
    setObject(o);
    setConditions([]);
    setTrigger(start);
    setActions(actions.filter((x) => actionsFor(o).includes(x.type)));
  };
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['automation', initial?.id] });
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
      keep();
      unsaved.release();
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
                  unsaved.release();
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
        <Card title={t.nameStep} className="auto-step">
          <Label htmlFor="auto-name">{t.name}</Label>
          <Textfield id="auto-name" value={name} placeholder={t.namePlaceholder} onChange={(e) => setName(e.currentTarget.value)} />
        </Card>
        <Card title={t.when} className="auto-step">
          <div className="auto-row">
            <Select classNamePrefix="modal-select"
              aria-label={t.object}
              options={objects.map((o) => ({ value: o, label: t.objects[o] }))}
              value={{ value: object === 'deal' ? 'lead' : object, label: t.objects[object] }}
              onChange={(o) => {
                if (!o || (o.value === 'lead' && object === 'deal')) return;
                switchTo(o.value, triggersFor(o.value).includes(trigger.type) ? freshStart(trigger.type, o.value) : { type: 'created' });
              }}
            />
            <Select classNamePrefix="modal-select"
              aria-label={t.trigger}
              options={[...triggersFor(object), ...(object === 'lead' ? stageStarts : [])].map((k) => ({ value: k, label: t.triggers[k] }))}
              value={{ value: trigger.type, label: t.triggers[trigger.type] }}
              onChange={(o) => {
                if (!o) return;
                // A stage is only reached once the lead is in a pipeline.
                if (object === 'lead' && stageStarts.includes(o.value)) switchTo('deal', freshStart(o.value, 'deal'));
                else setTrigger(freshStart(o.value, object));
              }}
            />
            {trigger.type === 'updated' && (
              <Select classNamePrefix="modal-select" aria-label={t.whichField} isClearable placeholder={t.anyField} options={fieldOptions} value={fieldOptions.find((f) => f.value === trigger.field) ?? null} onChange={(o) => setTrigger({ type: 'updated', field: o?.value ?? null })} />
            )}
            {trigger.type === 'stage_entered' && <Select classNamePrefix="modal-select" aria-label={t.stage} options={stageOptions} value={stageOptions.find((s) => s.value === trigger.stageId) ?? null} onChange={(o) => o && setTrigger({ type: 'stage_entered', stageId: o.value })} />}
          </div>
          {(object === 'lead' || object === 'deal') && (
            <div className="field">
              <span className="field-legend">{labels.fields.whenLabel}</span>
              <Picks label={labels.fields.whenLabel} value={object} options={(['lead', 'deal'] as const).map((k) => ({ key: k, label: labels.fields.when[k] }))} onChange={(k) => k !== object && switchTo(k, triggersFor(k).includes(trigger.type) ? freshStart(trigger.type, k) : { type: 'created' })} />
            </div>
          )}
          {trigger.type === 'created' && object === 'lead' && <p className="muted">{t.createdHint}</p>}
          {trigger.type === 'date' && <DateStart object={object} fields={fieldOptions} value={trigger} onChange={setTrigger} />}
          {trigger.type === 'in_stage' && <StageStart stages={stageOptions} value={trigger} onChange={setTrigger} />}
          {trigger.type === 'form_submitted' && <FormStart value={trigger} onChange={setTrigger} />}
          {trigger.type === 'webhook' && (
            <HookStart
              object={object}
              url={initial?.hookUrl ?? null}
              last={initial?.lastHook ?? null}
              value={trigger}
              onChange={setTrigger}
              onRefresh={refresh}
              onReplace={async () => {
                await api(`/api/automations/${initial!.id}/hook`, { method: 'POST', json: {} });
                await refresh();
              }}
            />
          )}
        </Card>
        <Card title={t.onlyIf} className="auto-step">
          {conditions.length === 0 && <p className="muted">{t.noConditions}</p>}
          <FieldTests fields={fieldOptions} value={conditions} onChange={setConditions} />
        </Card>
        <Card title={t.then} className="auto-step">
          {actions.map((a, i) => (
            <div key={i} className="auto-action">
              <div className="auto-row">
                <Select classNamePrefix="modal-select"
                  aria-label={t.actionType}
                  options={actionsFor(object).map((k) => ({ value: k, label: t.actions[k] }))}
                  value={{ value: a.type, label: t.actions[a.type] }}
                  onChange={(o) => {
                    if (!o) return;
                    const fresh: Record<Action['type'], Action> = { create_task: { type: 'create_task', title: '', dueInDays: 1, assignTo: 'owner' }, assign: { type: 'assign', userIds: [] }, update_field: { type: 'update_field', field: setFieldOptions[0]?.value ?? '', value: null }, notify: { type: 'notify', to: 'owner', message: '' }, add_note: { type: 'add_note', body: '' }, webhook: { type: 'webhook', url: '' }, whatsapp: { type: 'whatsapp', template: { name: '', language: 'en', body: '', params: [] } }, email: { type: 'email', subject: '', body: '' }, approval: { type: 'approval', to: ['manager'], message: '' } };
                    setActions(actions.map((x, j) => (j === i ? fresh[o.value] : x)));
                  }}
                />
                <IconButton appearance="subtle" icon={DeleteIcon} label={t.removeAction} onClick={() => setActions(actions.filter((_, j) => j !== i))} />
              </div>
              {a.type === 'create_task' && (
                <div className="auto-row">
                  <Textfield aria-label={t.taskTitle} placeholder={t.taskTitlePlaceholder} value={a.title} onChange={(e) => patchAction(i, { title: e.currentTarget.value })} />
                  <Textfield aria-label={t.dueIn} type="number" min={0} value={a.dueInDays == null ? '' : String(a.dueInDays)} onChange={(e) => patchAction(i, { dueInDays: e.currentTarget.value === '' ? null : Math.max(0, Math.round(Number(e.currentTarget.value))) })} elemAfterInput={<span className="input-suffix">{t.daysLater}</span>} />
                  <PersonSelect label={t.assignTo} extra={[{ value: 'owner', label: t.recordOwner }]} value={a.assignTo ?? 'owner'} onChange={(v) => v && patchAction(i, { assignTo: v })} />
                </div>
              )}
              {a.type === 'assign' && <PeopleSelect label={t.rotateAmong} value={a.userIds} onChange={(userIds) => patchAction(i, { userIds })} placeholder={t.rotateAmong} />}
              {a.type === 'update_field' && (
                <div className="auto-row">
                  <Select classNamePrefix="modal-select" aria-label={t.field} options={setFieldOptions} value={setFieldOptions.find((f) => f.value === a.field) ?? null} onChange={(o) => o && patchAction(i, { field: o.value, value: null })} />
                  <TestValue field={setFieldOptions.find((f) => f.value === a.field)} value={a.value} label={t.value} onChange={(v) => patchAction(i, { value: v === 'true' ? true : v === 'false' ? false : v })} />
                </div>
              )}
              {a.type === 'notify' && (
                <div className="auto-row">
                  <PersonSelect label={t.notifyWho} extra={[{ value: 'owner', label: t.recordOwner }]} value={a.to} onChange={(v) => v && patchAction(i, { to: v })} />
                  <Textfield aria-label={t.message} placeholder={t.messagePlaceholder} value={a.message} onChange={(e) => patchAction(i, { message: e.currentTarget.value })} />
                </div>
              )}
              {a.type === 'add_note' && <Textfield aria-label={t.note} value={a.body} placeholder={t.notePlaceholder} onChange={(e) => patchAction(i, { body: e.currentTarget.value })} />}
              {a.type === 'whatsapp' && <WhatsAppStep id={`auto-${i}`} value={a.template} onChange={(template) => patchAction(i, { template })} />}
              {a.type === 'email' && <EmailStep id={`auto-${i}`} value={a} onChange={(v) => patchAction(i, v)} />}
              {a.type === 'approval' && <ApprovalStep id={`auto-${i}`} value={a} last={i === actions.length - 1} onChange={(v) => patchAction(i, v)} />}
              {a.type === 'webhook' && <Textfield aria-label={t.url} value={a.url} placeholder="https://hooks.zapier.com/…" onChange={(e) => patchAction(i, { url: e.currentTarget.value })} />}
            </div>
          ))}
          <Button iconBefore={AddIcon} onClick={() => setActions([...actions, { type: 'create_task', title: '', dueInDays: 1, assignTo: 'owner' }])}>{t.addAction}</Button>
          <p className="muted">{t.nameHint}</p>
        </Card>
        {error && <ErrorMessage>{error}</ErrorMessage>}
        {initial && (
          <Card title={t.history} className="auto-step">
            {runs.length === 0 ? (
              <p className="muted">{t.noRuns}</p>
            ) : (
              <ul className="auto-runs">
                {runs.map((r) => (
                  <li key={r.id}>
                    <Lozenge appearance={runColour[r.status]}>{t.status[r.status]}</Lozenge>
                    <span className="cell-main">{r.recordLabel ?? t.noRecord}</span>
                    <span className="cell-sub">{formatDateTime(r.createdAt)}</span>
                    <span className="cell-sub">{r.log.join(' · ')}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}
      </div>
    </>
  );
}
