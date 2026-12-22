import { DatePicker } from '@atlaskit/datetime-picker';
import { ErrorMessage, Label } from '@atlaskit/form';
import Window, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import Textfield from '@atlaskit/textfield';
import { useState } from 'react';
import { FieldInput } from '../../components/CustomFields';
import { PersonSelect } from '../../components/People';
import { labels } from '../../labels';
import { ApiError } from '../../lib/api';
import type { Stage } from '../../lib/deals';
import { useFields } from '../../lib/fields';
import type { PathLead } from '../../lib/leadPath';
import Button from '../../ui/Button';

const r = labels.stageRules;
const builtIn: Record<string, string> = { value: r.value, expectedCloseDate: r.close, ownerId: r.owner, notes: r.notes };

/** What the firm asks for before a lead enters this stage, and this one does not have yet. */
export const missingFields = (stage: Stage, x: PathLead) =>
  (stage.requiredFields ?? []).filter((k) => {
    const v = k in builtIn ? (x as unknown as Record<string, unknown>)[k] : (x.dealCustom ?? {})[k];
    return v == null || v === '' || (Array.isArray(v) && !v.length);
  });

/** Asks for the missing fields, then makes the move (Pipedrive's required-fields dialog). */
export function StageFieldsDialog({ lead, stage, onClose, onSave }: { lead: PathLead; stage: Stage; onClose: () => void; onSave: (values: Record<string, unknown>) => Promise<void> }) {
  const fields = useFields('deal');
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    setSaving(true);
    setError(null);
    const json: Record<string, unknown> = {};
    const custom: Record<string, unknown> = {};
    for (const k of missingFields(stage, lead)) {
      const v = values[k];
      if (k === 'value') json.value = v ? Number(String(v).replace(/[^\d]/g, '')) : null;
      else if (k in builtIn) json[k] = v || null;
      else custom[k] = v;
    }
    if (Object.keys(custom).length) json.custom = custom;
    try {
      await onSave(json);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : r.failed);
      setSaving(false);
    }
  };
  return (
    <Window onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{r.title(stage.name)}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="stack">
          {missingFields(stage, lead).map((k) => {
            const f = fields.find((x) => x.key === k);
            const id = `req-${k}`;
            return (
              <div key={k} className="field">
                <Label htmlFor={id}>{f?.label ?? builtIn[k]}</Label>
                {f ? (
                  <FieldInput field={f} id={id} value={values[k]} onChange={(v) => setValues({ ...values, [k]: v })} />
                ) : k === 'ownerId' ? (
                  <PersonSelect id={id} value={(values.ownerId as string) ?? null} onChange={(v) => setValues({ ...values, ownerId: v })} />
                ) : k === 'expectedCloseDate' ? (
                  <DatePicker id={id} locale="en-IN" dateFormat="D MMM YYYY" value={String(values[k] ?? '')} onChange={(v) => setValues({ ...values, [k]: v })} />
                ) : (
                  <Textfield id={id} inputMode={k === 'value' ? 'numeric' : undefined} value={String(values[k] ?? '')} onChange={(e) => setValues({ ...values, [k]: e.currentTarget.value })} />
                )}
              </div>
            );
          })}
          {error && <ErrorMessage>{error}</ErrorMessage>}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button appearance="primary" isLoading={saving} onClick={() => void save()}>{r.save}</Button>
      </ModalFooter>
    </Window>
  );
}
