import Button, { IconButton } from '../ui/Button';
import { EditIcon } from '../ui/icons';
import { FieldValue, FileField, LocationField, opens } from './FieldValues';
import { PersonSelect } from './People';
import { RecordPicker, type PickedRecord } from './RecordPicker';
import { Checkbox } from '@atlaskit/checkbox';
import { DatePicker } from '@atlaskit/datetime-picker';
import { ErrorMessage, Label } from '@atlaskit/form';
import Select from '@atlaskit/select';
import TextArea from '@atlaskit/textarea';
import Textfield from '@atlaskit/textfield';
import { useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { api, ApiError } from '../lib/api';
import { showValue, useFields, type CustomField, type FieldObject } from '../lib/fields';
import { useMembers } from '../lib/leads';
import { labels } from '../labels';
import { HsCard } from './HsRecord';
import { toast } from './Toast';

const t = labels.fields;
const hasValue = (v: unknown) => v != null && v !== '' && !(Array.isArray(v) && !v.length);

/** One input for one custom field, by its type (HubSpot's field types). */
export function FieldInput({ field: f, value, onChange, id, invalid, parentValue }: { field: CustomField; value: unknown; onChange: (v: unknown) => void; id: string; invalid?: boolean; parentValue?: unknown }) {
  // Dependent choices: only the ones that fit the other field's current choice.
  const allowed = f.dependsOn && parentValue != null && parentValue !== '' ? f.dependsOn.map[String(parentValue)] : null;
  const choices = allowed ? f.options.filter((o) => allowed.includes(o.key)) : f.options;
  switch (f.type) {
    case 'formula':
      return <span className="muted">{showValue(f, value) || labels.fields.formulaEmpty}</span>;
    case 'long_text':
      return <TextArea id={id} value={String(value ?? '')} isInvalid={invalid} minimumRows={2} onChange={(e) => onChange(e.currentTarget.value)} />;
    case 'number':
    case 'currency':
      return <Textfield id={id} inputMode="decimal" value={value == null ? '' : String(value)} isInvalid={invalid} elemBeforeInput={f.type === 'currency' ? <span className="input-prefix">₹</span> : undefined} onChange={(e) => onChange(e.currentTarget.value)} />;
    case 'date':
      return <DatePicker id={id} value={value ? String(value) : ''} isInvalid={invalid} locale="en-IN" dateFormat="D MMM YYYY" onChange={(v) => onChange(v || null)} />;
    case 'select':
      return (
        <Select classNamePrefix="modal-select"
          inputId={id}
          isClearable
          isInvalid={invalid}
          options={choices.map((o) => ({ value: o.key, label: o.label }))}
          value={f.options.filter((o) => o.key === value).map((o) => ({ value: o.key, label: o.label }))[0] ?? null}
          onChange={(o) => onChange(o?.value ?? null)}
          placeholder={t.choose}
        />
      );
    case 'multi_select':
      return (
        <Select classNamePrefix="modal-select"
          inputId={id}
          isMulti
          isInvalid={invalid}
          options={f.options.map((o) => ({ value: o.key, label: o.label }))}
          value={f.options.filter((o) => Array.isArray(value) && (value as string[]).includes(o.key)).map((o) => ({ value: o.key, label: o.label }))}
          onChange={(list) => onChange(list.map((o) => o.value))}
          placeholder={t.choose}
        />
      );
    case 'checkbox':
      return <Checkbox id={id} isChecked={Boolean(value)} label={f.label} onChange={(e) => onChange(e.currentTarget.checked)} />;
    case 'user':
      return (
        <PersonSelect id={id} clearable invalid={invalid} value={value ? String(value) : null} onChange={onChange} placeholder={t.choose} />
      );
    case 'link':
      return <RecordPicker object={f.linkObject ?? 'contact'} id={id} value={(value as PickedRecord | null) ?? null} invalid={invalid} onChange={onChange} placeholder={t.findRecord} />;
    case 'file':
      return <FileField field={f} id={id} value={value} onChange={onChange} />;
    case 'location':
      return <LocationField id={id} value={value} invalid={invalid} onChange={onChange} />;
    default:
      return <Textfield id={id} type={f.type === 'email' ? 'email' : f.type === 'phone' ? 'tel' : 'text'} value={String(value ?? '')} isInvalid={invalid} onChange={(e) => onChange(e.currentTarget.value)} />;
  }
}

/**
 * The firm's fields inside a create form: those marked "show on create" (required ones always are), in order.
 * The values go to the server as the record's `custom`. On a lead, what describes the property or the job (a plot, a
 * kitchen, the scope) is asked with the property, the rest with the lead.
 */
const PROPERTY = ['Plot', 'Scope', 'Kitchen', 'Wardrobes'];
export function CustomFieldInputs({ object, about, value, onChange, error }: { object: FieldObject; about?: 'property' | 'lead'; value: Record<string, unknown>; onChange: (v: Record<string, unknown>) => void; error?: string | null }) {
  const fields = useFields(object).filter((f) => (f.showOnCreate || f.required) && f.type !== 'formula' && (!about || PROPERTY.includes(f.groupName) === (about === 'property')));
  const base = useId();
  if (!fields.length) return null;
  return (
    <>
      {fields.map((f) => (
        <div key={f.id} className="field">
          {f.type !== 'checkbox' && (
            <Label htmlFor={`${base}-${f.key}`}>
              {f.label}
              {f.required && <span className="required-mark" aria-hidden="true">{' *'}</span>}
            </Label>
          )}
          <FieldInput field={f} id={`${base}-${f.key}`} value={value[f.key]} parentValue={f.dependsOn ? value[f.dependsOn.field] : undefined} invalid={Boolean(error && error.includes(f.label))} onChange={(v) => onChange({ ...value, [f.key]: v })} />
          {f.description && <span className="cell-sub">{f.description}</span>}
          {error && error.includes(f.label) && <ErrorMessage>{error}</ErrorMessage>}
        </div>
      ))}
    </>
  );
}

export interface CustomFieldsProps {
  object: FieldObject;
  custom: Record<string, unknown> | null | undefined;
  endpoint: string;
  canEdit: boolean;
  queryKey: unknown[];
}

/** Draws one of the firm's fields on a record page, its value edited in place (HubSpot's About card). */
export function useCustomFieldRows({ custom, endpoint, canEdit, queryKey }: CustomFieldsProps) {
  const members = useMembers().data?.members ?? [];
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const base = useId();
  const edit = (f: CustomField) => {
    setError(null);
    setDraft(custom?.[f.key] ?? (f.type === 'multi_select' ? [] : null));
    setEditing(f.key);
  };
  const save = async (f: CustomField, v: unknown) => {
    setSaving(true);
    setError(null);
    try {
      await api(endpoint, { method: 'PATCH', json: { custom: { [f.key]: v === '' ? null : v } } });
      await queryClient.invalidateQueries({ queryKey });
      setEditing(null);
      toast(t.saved(f.label), { kind: 'success' });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t.saveFailed);
    } finally {
      setSaving(false);
    }
  };
  return (f: CustomField) => (
    <div key={f.id}>
      <dt>{f.label}</dt>
      <dd>
        {editing === f.key ? (
          <form
            className="cf-edit"
            onSubmit={(e) => {
              e.preventDefault();
              void save(f, draft);
            }}
          >
            <FieldInput field={f} id={`${base}-${f.key}`} value={draft} parentValue={f.dependsOn ? custom?.[f.dependsOn.field] : undefined} invalid={Boolean(error)} onChange={setDraft} />
            {error && <ErrorMessage>{error}</ErrorMessage>}
            <span className="quick-actions">
              <Button spacing="compact" appearance="subtle" onClick={() => setEditing(null)}>{labels.common.cancel}</Button>
              <Button type="submit" appearance="primary" spacing="compact" isLoading={saving}>{labels.common.save}</Button>
            </span>
          </form>
        ) : opens(f) && hasValue(custom?.[f.key]) ? (
          <span className="cf-open">
            <FieldValue field={f} value={custom?.[f.key]} people={members} />
            {canEdit && <IconButton appearance="subtle" spacing="compact" icon={EditIcon} label={t.editField(f.label)} onClick={() => edit(f)} />}
          </span>
        ) : canEdit && f.type !== 'formula' ? (
          <button
            type="button"
            className="cf-value"
            aria-label={t.editField(f.label)}
            onClick={() => edit(f)}
          >
            {showValue(f, custom?.[f.key], members) || <span className="muted">{t.noValue}</span>}
          </button>
        ) : (
          showValue(f, custom?.[f.key], members) || '—'
        )}
      </dd>
    </div>
  );
}

/** The firm's fields in a card for each group, for records without a page layout (a task, a visit, the firm's own objects). */
export function CustomFieldsCard(props: CustomFieldsProps) {
  const fields = useFields(props.object);
  const row = useCustomFieldRows(props);
  return (
    <>
      {[...new Set(fields.map((f) => f.groupName))].map((g) => (
        <HsCard key={g} title={g === 'Details' ? t.cardTitle : g}>
          <dl className="details hs-props">{fields.filter((f) => f.groupName === g).map(row)}</dl>
        </HsCard>
      ))}
    </>
  );
}
