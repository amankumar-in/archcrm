import Button, { IconButton } from '../../ui/Button';
import { Checkbox } from '@atlaskit/checkbox';
import { AddIcon } from '../../ui/icons';
import { ArrowDownIcon } from '../../ui/icons';
import { ArrowUpIcon } from '../../ui/icons';
import { DeleteIcon } from '../../ui/icons';
import { DownloadIcon } from '../../ui/icons';
import Select from '@atlaskit/select';
import Textfield from '@atlaskit/textfield';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { useFields } from '../../lib/fields';
import type { FormQuestion } from '../../lib/lead-sources';
import { labels } from '../../labels';

const t = labels.formBuilder;
const types: FormQuestion['type'][] = ['text', 'long_text', 'number', 'date', 'select', 'checkbox'];

/**
 * The form builder (HubSpot forms): add the firm's own lead fields or free questions, put them on steps for a
 * multi-step form, and show a question only when an earlier answer matches. Built-in contact fields stay on step 1.
 */
export function QuestionsEditor({ value, onChange, stepTitles, onStepTitles, picklists }: { value: FormQuestion[]; onChange: (q: FormQuestion[]) => void; stepTitles: string[]; onStepTitles: (t: string[]) => void; picklists: Array<{ id: string; label: string; options: string[] }> }) {
  // A visitor can't choose the firm's own records, people or files.
  const fields = useFields('lead').filter((f) => !['link', 'file', 'user', 'formula'].includes(f.type));
  const patch = (i: number, p: Partial<FormQuestion>) => onChange(value.map((q, j) => (j === i ? { ...q, ...p } : q)));
  const move = (i: number, by: number) => {
    const j = i + by;
    if (j < 0 || j >= value.length) return;
    const next = [...value];
    [next[i], next[j]] = [next[j]!, next[i]!];
    onChange(next);
  };
  const steps = Math.max(1, ...value.map((q) => q.step));
  const fieldOptions = fields.map((f) => ({ value: f.key, label: f.label }));
  return (
    <fieldset className="fieldset fb">
      <legend className="field-legend">{t.title}</legend>
      <p className="muted">{t.intro}</p>
      {value.map((q, i) => {
        // A question can depend on a built-in picklist or on an earlier question with choices.
        const parents = [...picklists, ...value.slice(0, i).filter((x) => x.type === 'select' || x.type === 'checkbox').map((x) => ({ id: x.id, label: x.label, options: x.type === 'checkbox' ? ['yes', 'no'] : x.options }))];
        const parent = parents.find((p) => p.id === q.showIf?.id);
        return (
          <div key={q.id} className="fb-q">
            <div className="auto-row">
              <Select classNamePrefix="modal-select" aria-label={t.source} options={[{ value: 'question', label: t.newQuestion }, ...(fieldOptions.length ? [{ value: 'custom', label: t.leadField }] : [])]} value={{ value: q.source, label: q.source === 'custom' ? t.leadField : t.newQuestion }} onChange={(o) => o && patch(i, { source: o.value as FormQuestion['source'], key: o.value === 'custom' ? (fieldOptions[0]?.value ?? null) : null, label: o.value === 'custom' ? (fieldOptions[0]?.label ?? '') : q.label })} />
              {q.source === 'custom' ? (
                <Select classNamePrefix="modal-select" aria-label={t.field} options={fieldOptions} value={fieldOptions.find((f) => f.value === q.key) ?? null} onChange={(o) => o && patch(i, { key: o.value, label: o.label })} />
              ) : (
                <Textfield aria-label={t.question} placeholder={t.questionPlaceholder} value={q.label} onChange={(e) => patch(i, { label: e.currentTarget.value })} />
              )}
              <span className="quick-actions">
                <IconButton appearance="subtle" spacing="compact" icon={ArrowUpIcon} label={t.up} onClick={() => move(i, -1)} />
                <IconButton appearance="subtle" spacing="compact" icon={ArrowDownIcon} label={t.down} onClick={() => move(i, 1)} />
                <IconButton appearance="subtle" spacing="compact" icon={DeleteIcon} label={t.remove} onClick={() => onChange(value.filter((_, j) => j !== i))} />
              </span>
            </div>
            <div className="auto-row">
              {q.source === 'question' && <Select classNamePrefix="modal-select" aria-label={t.type} options={types.map((k) => ({ value: k, label: t.types[k] }))} value={{ value: q.type, label: t.types[q.type] }} onChange={(o) => o && patch(i, { type: o.value })} />}
              {q.source === 'question' && q.type === 'select' && <Textfield aria-label={t.options} placeholder={t.optionsPlaceholder} value={q.options.join(', ')} onChange={(e) => patch(i, { options: e.currentTarget.value.split(',').map((x) => x.trim()).filter(Boolean) })} />}
              <Select classNamePrefix="modal-select" aria-label={t.step} options={[1, 2, 3, 4, 5].map((n) => ({ value: n, label: t.stepN(n) }))} value={{ value: q.step, label: t.stepN(q.step) }} onChange={(o) => o && patch(i, { step: o.value })} />
              <Checkbox isChecked={q.required} onChange={(e) => patch(i, { required: e.currentTarget.checked })} label={t.required} />
            </div>
            <div className="auto-row">
              <Select classNamePrefix="modal-select" aria-label={t.showIf} isClearable placeholder={t.always} options={parents.map((p) => ({ value: p.id, label: t.showIfLabel(p.label) }))} value={parent ? { value: parent.id, label: t.showIfLabel(parent.label) } : null} onChange={(o) => patch(i, { showIf: o ? { id: o.value, value: parents.find((p) => p.id === o.value)?.options[0] ?? '' } : null })} />
              {parent && <Select classNamePrefix="modal-select" aria-label={t.equals} options={parent.options.map((o) => ({ value: o, label: o }))} value={{ value: q.showIf!.value, label: q.showIf!.value }} onChange={(o) => o && patch(i, { showIf: { id: parent.id, value: o.value } })} />}
            </div>
          </div>
        );
      })}
      <div>
        <Button appearance="subtle" iconBefore={AddIcon} onClick={() => onChange([...value, { id: `q${Date.now().toString(36)}`, source: 'question', label: '', type: 'text', options: [], required: false, step: steps }])}>{t.add}</Button>
      </div>
      {steps > 1 &&
        Array.from({ length: steps - 1 }, (_, k) => (
          <label key={k} className="pe-field">
            <span>{t.stepTitle(k + 2)}</span>
            <Textfield value={stepTitles[k] ?? ''} placeholder={t.stepTitlePlaceholder} onChange={(e) => onStepTitles(Array.from({ length: steps - 1 }, (_, j) => (j === k ? e.currentTarget.value : (stepTitles[j] ?? ''))))} />
          </label>
        ))}
    </fieldset>
  );
}

/** A QR code of the form link, for exhibitions, site boards and the office counter. */
export function FormQr({ url, name }: { url: string; name: string }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let live = true;
    void QRCode.toDataURL(`${url}?utm_source=qr&utm_medium=offline`, { margin: 2, width: 480, errorCorrectionLevel: 'M' }).then((u) => live && setSrc(u));
    return () => {
      live = false;
    };
  }, [url]);
  if (!src) return null;
  return (
    <div className="fb-qr">
      <img src={src} alt={t.qrAlt} className="fb-qr-img" />
      <div className="stack-sm">
        <strong>{t.qrTitle}</strong>
        <span className="muted">{t.qrHint}</span>
        <div>
          <Button iconBefore={DownloadIcon} onClick={() => { const a = document.createElement('a'); a.href = src; a.download = `${name.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'form'}-qr.png`; a.click(); }}>{t.qrDownload}</Button>
        </div>
      </div>
    </div>
  );
}
