import { useChanged } from '../../components/Unsaved';
import { BackToSettings } from './SettingsHome';
import Button, { IconButton } from '../../ui/Button';
import EmptyState from '@atlaskit/empty-state';
import { ErrorMessage, HelperMessage, Label } from '@atlaskit/form';
import { DeleteIcon } from '../../ui/icons';
import { RadioGroup } from '@atlaskit/radio';
import TextArea from '@atlaskit/textarea';
import Toggle from '@atlaskit/toggle';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader, useConfirm } from '../../components/common';
import { CreatePanel } from '../../components/CreatePanel';
import { DataTable, type Column } from '../../components/DataTable';
import { FieldTests } from '../../components/FieldTests';
import { TextField } from '../../components/fields';
import { Picks } from '../../ui/Picks';
import { Tabs } from '../../ui/Tabs';
import { toast } from '../../components/Toast';
import { api, ApiError } from '../../lib/api';
import { useCustomObjects } from '../../lib/custom-objects';
import { opLabel, opTakesNothing, useTestFields, type FieldTest, type TestField } from '../../lib/field-tests';
import { fieldObjects, type FieldObject } from '../../lib/fields';
import { useMembers } from '../../lib/leads';
import { labels } from '../../labels';

const t = labels.validation;

interface Rule {
  id: string;
  object: FieldObject;
  name: string;
  match: 'all' | 'any';
  tests: FieldTest[];
  message: string;
  enabled: boolean;
}

/** A rule's tests as a sentence: "Priority is Hot and Budget is empty". */
function useSentence(fields: TestField[]) {
  const people = useMembers().data?.members ?? [];
  return (r: Pick<Rule, 'tests' | 'match'>) =>
    r.tests
      .map((x) => {
        const f = fields.find((y) => y.value === x.field);
        const value = opTakesNothing(x.op) ? '' : x.op.endsWith('_field') ? (fields.find((y) => y.value === x.value)?.label ?? '') : f?.kind === 'person' ? (people.find((p) => p.userId === x.value)?.name ?? '') : (f?.choices?.find((c) => c.value === String(x.value))?.label ?? String(x.value ?? ''));
        return [f?.label ?? t.goneField, opLabel(x.op, f?.kind), value].filter(Boolean).join(' ');
      })
      .join(r.match === 'any' ? t.or : t.and);
}

/** Settings > Validation rules (Salesforce, Zoho CRM): what stops a record from being saved, and what the person is told. */
export function ValidationRules() {
  const [params, setParams] = useSearchParams();
  const own = useCustomObjects().data?.objects ?? [];
  const objects = [...fieldObjects.filter((o) => o !== 'deal'), ...own.map((o) => o.key)] as FieldObject[];
  const object = (objects.find((o) => o === params.get('object')) ?? 'lead') as FieldObject;
  const nameOf = (k: FieldObject) => own.find((o) => o.key === k)?.label ?? labels.fields.objects[k as 'lead'];
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['validation-rules'], queryFn: () => api<{ rules: Rule[] }>('/api/validation-rules') });
  const [editing, setEditing] = useState<Rule | 'new' | null>(null);
  const [confirm, confirmUi] = useConfirm();
  const fields = useTestFields(object);
  const sentence = useSentence(fields);
  const dealFields = useTestFields('deal');
  const dealSentence = useSentence(dealFields);
  const under = (r: Rule) => (r.object === 'deal' ? 'lead' : r.object);
  const saidBy = (r: Rule) => (r.object === 'deal' ? dealSentence(r) : sentence(r));
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['validation-rules'] });
  const add = <Button appearance="primary" onClick={() => setEditing('new')}>{t.create}</Button>;
  const columns: Array<Column<Rule>> = [
    { key: 'name', label: t.name, fixed: true, render: (r) => <span className="cell-main">{r.name}</span>, value: (r) => r.name, filter: 'text' },
    { key: 'tests', label: t.stopsWhen, render: saidBy, value: saidBy },
    ...(object === 'lead' ? [{ key: 'when', label: labels.fields.whenLabel, value: (r: Rule) => labels.fields.when[r.object as 'lead'], render: (r: Rule) => labels.fields.when[r.object as 'lead'] }] : []),
    { key: 'message', label: t.message, render: (r) => r.message, value: (r) => r.message },
    {
      key: 'on',
      label: labels.automations.colOn,
      value: (r) => (r.enabled ? labels.automations.on : labels.automations.off),
      render: (r) => (
        <span onClick={(e) => e.stopPropagation()} role="presentation">
          <Toggle
            label={labels.automations.toggle(r.name)}
            isChecked={r.enabled}
            onChange={async () => {
              await api(`/api/validation-rules/${r.id}`, { method: 'PATCH', json: { enabled: !r.enabled } });
              await refresh();
            }}
          />
        </span>
      ),
    },
  ];
  return (
    <>
      <BackToSettings />
      <PageHeader title={t.title} actions={add} />
      <Tabs label={labels.fields.objectsLabel} tabs={objects.map((k) => ({ key: k, label: nameOf(k), count: (q.data?.rules ?? []).filter((r) => under(r) === k).length }))} value={object} onChange={(k) => setParams({ object: k }, { replace: true })} />
      <ErrorNotice error={q.error} />
      {q.isPending ? (
        <Loading />
      ) : (
        <DataTable
          id={`validation-${object.replace(/_/g, '-')}`}
          rows={(q.data?.rules ?? []).filter((r) => under(r) === object)}
          columns={columns}
          rowKey={(r) => r.id}
          onRowClick={setEditing}
          noun={t.count}
          empty={<EmptyState header={t.emptyTitle(nameOf(object))} description={t.empty} />}
          rowActions={(r) => (
            <IconButton
              appearance="subtle"
              spacing="compact"
              icon={DeleteIcon}
              label={t.remove(r.name)}
              onClick={async () => {
                if (!(await confirm({ title: t.removeTitle(r.name), body: t.removeBody, action: t.removeAction, danger: true }))) return;
                await api(`/api/validation-rules/${r.id}`, { method: 'DELETE' });
                await refresh();
              }}
            />
          )}
        />
      )}
      {confirmUi}
      {editing && <RulePanel object={object} noun={nameOf(object)} rule={editing === 'new' ? null : editing} fields={fields} dealFields={dealFields} onClose={() => setEditing(null)} onSaved={refresh} />}
    </>
  );
}

function RulePanel({ object: tab, noun, rule, fields: leadFields, dealFields, onClose, onSaved }: { object: FieldObject; noun: string; rule: Rule | null; fields: TestField[]; dealFields: TestField[]; onClose: () => void; onSaved: () => Promise<unknown> }) {
  const [object, setObject] = useState<FieldObject>(rule?.object ?? tab);
  const fields = object === 'deal' ? dealFields : leadFields;
  const [name, setName] = useState(rule?.name ?? '');
  const [match, setMatch] = useState<Rule['match']>(rule?.match ?? 'all');
  const [tests, setTests] = useState<FieldTest[]>(rule?.tests ?? []);
  const [message, setMessage] = useState(rule?.message ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { changed } = useChanged([object, name, match, tests, message]);
  return (
    <CreatePanel title={rule ? t.editTitle(rule.name) : t.createTitle(noun)} onClose={onClose} dirty={changed && !busy}>
      {(_round, _another, close) => (
        <form
          className="stack create-form"
          noValidate
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError(null);
            try {
              const json = { name, match, tests, message };
              if (rule) await api(`/api/validation-rules/${rule.id}`, { method: 'PATCH', json });
              else await api('/api/validation-rules', { method: 'POST', json: { ...json, object } });
              await onSaved();
              toast(t.saved(name), { kind: 'success' });
              onClose();
            } catch (err) {
              setError(err instanceof ApiError ? err.message : labels.fields.saveFailed);
            } finally {
              setBusy(false);
            }
          }}
        >
          <TextField id="vr-name" label={t.name} required value={name} onChange={setName} hint={t.nameHint} />
          {tab === 'lead' && !rule && (
            <div className="field">
              <span className="field-legend">{labels.fields.whenLabel}</span>
              <Picks label={labels.fields.whenLabel} value={object as 'lead' | 'deal'} options={(['lead', 'deal'] as const).map((k) => ({ key: k, label: labels.fields.when[k] }))} onChange={(k) => { setObject(k); setTests([]); }} />
            </div>
          )}
          <fieldset className="field">
            <legend className="field-legend">{t.stopWhen(noun.toLowerCase())}</legend>
            <div className="stack-sm">
              <FieldTests fields={fields} value={tests} onChange={setTests} max={10} />
            </div>
          </fieldset>
          {tests.length > 1 && (
            <fieldset className="field">
              <legend className="field-legend">{t.match}</legend>
              <RadioGroup name="vr-match" value={match} options={[{ name: 'vr-match', value: 'all', label: t.matchAll }, { name: 'vr-match', value: 'any', label: t.matchAny }]} onChange={(e) => setMatch(e.currentTarget.value as Rule['match'])} />
            </fieldset>
          )}
          <div className="field">
            <Label htmlFor="vr-message">{t.message}</Label>
            <TextArea id="vr-message" value={message} minimumRows={2} maxLength={300} placeholder={t.messagePlaceholder} onChange={(e) => setMessage(e.currentTarget.value)} />
            <HelperMessage>{t.messageHelp}</HelperMessage>
          </div>
          <p className="muted">{t.where}</p>
          {error && <ErrorMessage>{error}</ErrorMessage>}
          <div className="form-actions create-panel-foot">
            <Button appearance="subtle" onClick={close}>{labels.common.cancel}</Button>
            <Button type="submit" appearance="primary" isLoading={busy}>{rule ? labels.common.save : t.create}</Button>
          </div>
        </form>
      )}
    </CreatePanel>
  );
}
