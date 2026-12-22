import Button, { IconButton } from '../ui/Button';
import { DatePicker } from '@atlaskit/datetime-picker';
import { AddIcon } from '../ui/icons';
import { DeleteIcon } from '../ui/icons';
import Select from '@atlaskit/select';
import Textfield from '@atlaskit/textfield';
import { opLabel, opTakesNothing, opsFor, type FieldTest, type TestField, type TestOp } from '../lib/field-tests';
import { PersonSelect } from './People';
import { labels } from '../labels';

const t = labels.automations;

/** The value a test compares with, or an action sets: a choice, a person, a day or typed text. */
export function TestValue({ field, value, onChange, label }: { field: TestField | undefined; value: unknown; onChange: (v: string | null) => void; label: string }) {
  const text = value == null ? '' : String(value);
  if (field?.kind === 'person') return <PersonSelect label={label} value={text || null} onChange={onChange} placeholder={t.choose} />;
  if (field?.choices) return <Select classNamePrefix="modal-select" aria-label={label} options={field.choices} value={field.choices.find((c) => c.value === text) ?? null} onChange={(o) => onChange(o?.value ?? null)} placeholder={t.choose} />;
  if (field?.kind === 'date') return <DatePicker label={label} value={text} locale="en-IN" dateFormat="D MMM YYYY" placeholder={t.pickDay} onChange={(v) => onChange(v || null)} />;
  return <Textfield aria-label={label} inputMode={field?.kind === 'number' ? 'decimal' : undefined} value={text} onChange={(e) => onChange(e.currentTarget.value)} />;
}

/** Rows of field, test and value, for validation rules and automations. */
export function FieldTests({ fields, value, onChange, max = 20 }: { fields: TestField[]; value: FieldTest[]; onChange: (v: FieldTest[]) => void; max?: number }) {
  const set = (i: number, c: FieldTest) => onChange(value.map((x, j) => (j === i ? c : x)));
  const start = (f: TestField | undefined): FieldTest => ({ field: f?.value ?? '', op: f ? opsFor[f.kind][0]! : 'is', value: null });
  return (
    <>
      {value.map((c, i) => {
        const f = fields.find((x) => x.value === c.field);
        const ops = f ? opsFor[f.kind] : (['is'] as TestOp[]);
        // A test saved before its field's kind allowed fewer choices still shows what it is.
        const shown = ops.includes(c.op) ? ops : [c.op, ...ops];
        const others = f ? fields.filter((x) => x.kind === f.kind && x.value !== f.value) : [];
        const needsField = c.op === 'gt_field' || c.op === 'lt_field';
        return (
          <div key={i} className="test-row">
            <Select classNamePrefix="modal-select" aria-label={t.field} options={fields} value={f ?? null} placeholder={t.whichField} onChange={(o) => o && set(i, start(o))} />
            <Select classNamePrefix="modal-select"
              aria-label={t.op}
              options={shown.filter((k) => (k !== 'gt_field' && k !== 'lt_field') || others.length > 0).map((k) => ({ value: k, label: opLabel(k, f?.kind) }))}
              value={{ value: c.op, label: opLabel(c.op, f?.kind) }}
              onChange={(o) => o && set(i, { ...c, op: o.value, value: opTakesNothing(o.value) || needsField || o.value.endsWith('_field') ? null : c.value })}
            />
            <IconButton appearance="subtle" icon={DeleteIcon} label={t.removeCondition} onClick={() => onChange(value.filter((_, j) => j !== i))} />
            {!opTakesNothing(c.op) && (
              <div className="test-value">
              {needsField ? (
                <Select classNamePrefix="modal-select" aria-label={t.otherField} options={others} value={others.find((x) => x.value === c.value) ?? null} placeholder={t.whichField} onChange={(o) => set(i, { ...c, value: o?.value ?? null })} />
              ) : c.op === 'shorter' || c.op === 'longer' ? (
                <Textfield aria-label={t.value} type="number" min={1} value={c.value == null ? '' : String(c.value)} elemAfterInput={<span className="input-suffix">{t.characters}</span>} onChange={(e) => set(i, { ...c, value: e.currentTarget.value === '' ? null : Number(e.currentTarget.value) })} />
              ) : (
                <TestValue field={f} value={c.value} label={t.value} onChange={(v) => set(i, { ...c, value: v })} />
              )}
              </div>
            )}
          </div>
        );
      })}
      <span>
        <Button appearance="subtle" iconBefore={AddIcon} isDisabled={value.length >= max} onClick={() => onChange([...value, start(fields[0])])}>{t.addCondition}</Button>
      </span>
    </>
  );
}
