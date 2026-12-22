// The starts and steps of the automation builder that need more than one box (docs/research/automations.md).
import { TimePick } from '../../components/DayPick';
import Button from '../../ui/Button';
import SectionMessage from '@atlaskit/section-message';
import Toggle from '@atlaskit/toggle';
import { Link } from 'react-router';
import { ErrorNotice, useConfirm } from '../../components/common';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { PeopleField } from '../../components/People';
import { dateChoices, useAutomationOptions, type ActionOf, type AutomationObject, type TriggerOf } from '../../lib/automations';
import type { CampaignField, Param } from '../../lib/campaigns';
import type { TestField } from '../../lib/field-tests';
import { formatDateTime } from '../../lib/leads';
import { MessagePreview } from '../campaigns/CampaignParts';
import { CopyField } from './LeadSourceDetail';
import { labels } from '../../labels';

const t = labels.automations;
const c = labels.campaigns;
const TEXT = 'text';
const FIELDS = Object.keys(c.fields) as CampaignField[];
const whole = (v: string, min: number) => Math.min(365, Math.max(min, Math.round(Number(v) || 0)));

/** Days before, on or after a date, at a time of day. */
export function DateStart({ object, fields, value, onChange }: { object: AutomationObject; fields: TestField[]; value: TriggerOf<'date'>; onChange: (v: TriggerOf<'date'>) => void }) {
  const side = value.days < 0 ? 'before' : value.days > 0 ? 'after' : 'on';
  return (
    <>
      <div className="cmp-fields">
        <SelectField id="auto-date" label={t.date} options={dateChoices(object, fields)} value={value.field || null} onChange={(field) => onChange({ ...value, field: field ?? '' })} />
        <SelectField
          id="auto-side"
          label={t.side}
          options={(['before', 'on', 'after'] as const).map((key) => ({ key, label: t.sides[key] }))}
          value={side}
          onChange={(s) => onChange({ ...value, days: s === 'on' ? 0 : (Math.abs(value.days) || 1) * (s === 'before' ? -1 : 1) })}
        />
        {side !== 'on' && <TextField id="auto-days" label={t.days} type="number" inputMode="numeric" value={String(Math.abs(value.days))} onChange={(v) => onChange({ ...value, days: whole(v, 1) * (side === 'before' ? -1 : 1) })} />}
        <div className="field"><span className="field-label">{t.time}</span><TimePick label={t.time} value={value.time} onChange={(time) => onChange({ ...value, time })} /></div>
      </div>
      <span className="auto-toggle">
        <Toggle id="auto-yearly" isChecked={Boolean(value.yearly)} onChange={() => onChange({ ...value, yearly: !value.yearly })} />
        <label htmlFor="auto-yearly">{t.yearly}</label>
      </span>
      <p className="muted">{t.dateHint}</p>
    </>
  );
}

/** So many days after a deal entered a stage. */
export function StageStart({ stages, value, onChange }: { stages: Array<{ value: string; label: string }>; value: TriggerOf<'in_stage'>; onChange: (v: TriggerOf<'in_stage'>) => void }) {
  return (
    <>
      <div className="cmp-fields">
        <SelectField id="auto-stage" label={t.stage} options={stages.map((s) => ({ key: s.value, label: s.label }))} value={value.stageId || null} onChange={(v) => onChange({ ...value, stageId: v ?? '' })} />
        <TextField id="auto-days" label={t.daysInStage} type="number" inputMode="numeric" value={String(value.days)} onChange={(v) => onChange({ ...value, days: whole(v, 1) })} />
        <div className="field"><span className="field-label">{t.time}</span><TimePick label={t.time} value={value.time} onChange={(time) => onChange({ ...value, time })} /></div>
      </div>
      <p className="muted">{t.stageHint}</p>
    </>
  );
}

export function FormStart({ value, onChange }: { value: TriggerOf<'form_submitted'>; onChange: (v: TriggerOf<'form_submitted'>) => void }) {
  const q = useAutomationOptions();
  const forms = q.data?.forms ?? [];
  return (
    <>
      <ErrorNotice error={q.error} />
      <SelectField id="auto-form" label={t.form} options={[{ key: 'any', label: t.anyForm }, ...forms.map((f) => ({ key: f.id, label: f.name }))]} value={value.formId ?? 'any'} onChange={(v) => onChange({ ...value, formId: !v || v === 'any' ? null : v })} hint={q.data && !forms.length ? <Link to="/app/settings/lead-sources">{t.noForms}</Link> : t.formHint} />
    </>
  );
}

/** Where the other system sends its messages, the last one that came, and which of its fields finds the record. */
export function HookStart({ object, url, last, value, onChange, onRefresh, onReplace }: { object: AutomationObject; url: string | null; last: { at: string; fields: Record<string, string> } | null; value: TriggerOf<'webhook'>; onChange: (v: TriggerOf<'webhook'>) => void; onRefresh: () => Promise<unknown>; onReplace: () => Promise<void> }) {
  const [confirm, confirmUi] = useConfirm();
  const got = Object.entries(last?.fields ?? {});
  const names = [...new Set([...got.map(([k]) => k), ...(value.field ? [value.field] : [])])];
  return (
    <>
      {confirmUi}
      {url ? <CopyField label={t.hookUrl} value={url} hint={t.hookHint} /> : <p className="muted">{t.hookSave}</p>}
      {url && (
        <span className="quick-actions">
          <Button onClick={() => void onRefresh()}>{t.hookCheck}</Button>
          <Button
            appearance="subtle"
            onClick={async () => {
              if (await confirm({ title: t.hookReplaceTitle, body: t.hookReplaceBody, action: t.hookReplace, danger: true })) await onReplace();
            }}
          >
            {t.hookReplace}
          </Button>
        </span>
      )}
      {url && !last && <p className="muted">{t.hookNone}</p>}
      {last && (
        <div className="stack-sm">
          <span className="muted">{t.hookLast(formatDateTime(last.at))}</span>
          {got.length === 0 ? (
            <p className="muted">{t.hookEmpty}</p>
          ) : (
            <dl className="details hs-props">
              {got.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      )}
      <div className="cmp-fields">
        <SelectField id="auto-by" label={t.findBy(t.objects[object].toLowerCase())} options={(object === 'task' ? (['id'] as const) : (['phone', 'email', 'id'] as const)).map((key) => ({ key, label: t.by[key] }))} value={value.by} onChange={(v) => onChange({ ...value, by: (v ?? 'phone') as typeof value.by })} />
        {got.length ? (
          <SelectField id="auto-field" label={t.hookField} options={names.map((key) => ({ key, label: key }))} value={value.field || null} onChange={(v) => onChange({ ...value, field: v ?? '' })} />
        ) : (
          <TextField id="auto-field" label={t.hookField} value={value.field} hint={t.hookFieldHint} onChange={(field) => onChange({ ...value, field })} />
        )}
      </div>
      {got.length > 0 && <p className="muted">{t.hookFill(got[0]![0])}</p>}
    </>
  );
}

/** An approved template, what fills its blanks, and how it will look. */
export function WhatsAppStep({ id, value, onChange }: { id: string; value: ActionOf<'whatsapp'>['template']; onChange: (v: ActionOf<'whatsapp'>['template']) => void }) {
  const q = useAutomationOptions();
  const templates = q.data?.templates ?? [];
  const found = templates.find((x) => x.name === value.name && x.language === value.language);
  const setParam = (i: number, p: Partial<Param>) => onChange({ ...value, params: value.params.map((x, j) => (j === i ? { ...x, ...p } : x)) });
  if (q.data && !q.data.connected) {
    return (
      <SectionMessage appearance="warning">
        <p>
          {t.waOff} <Link to="/app/settings/whatsapp">{t.waConnect}</Link>
        </p>
      </SectionMessage>
    );
  }
  const list = templates.map((x) => ({ key: `${x.name}|${x.language}`, label: `${x.name.replace(/_/g, ' ')} (${x.language})` }));
  const key = value.name ? `${value.name}|${value.language}` : null;
  return (
    <div className="auto-message">
      <div className="stack-sm">
        <ErrorNotice error={q.error ?? (q.data?.templatesError ? new Error(q.data.templatesError) : null)} />
        <SelectField
          id={`${id}-tpl`}
          label={c.template}
          hint={t.templateHint}
          options={key && !found ? [...list, { key, label: value.name.replace(/_/g, ' ') }] : list}
          value={key}
          onChange={(k) => {
            const x = templates.find((y) => `${y.name}|${y.language}` === k);
            if (x) onChange({ name: x.name, language: x.language, body: x.body, params: Array.from({ length: x.params }, (_, i) => (i === 0 ? { kind: 'field', value: 'first_name', fallback: c.there } : { kind: 'text', value: '' })) });
          }}
        />
        {value.params.map((p, i) => (
          <div key={i} className="cmp-fields">
            <SelectField id={`${id}-p${i}`} label={c.blank(i + 1)} options={[...FIELDS.map((k) => ({ key: k, label: c.fields[k] })), { key: TEXT, label: c.sameText }]} value={p.kind === 'text' ? TEXT : p.value} onChange={(v) => setParam(i, v === TEXT || !v ? { kind: 'text', value: '', fallback: null } : { kind: 'field', value: v, fallback: v === 'first_name' || v === 'name' ? c.there : '' })} />
            {p.kind === 'text' ? <TextField id={`${id}-v${i}`} label={c.text} value={p.value} onChange={(v) => setParam(i, { value: v })} /> : <TextField id={`${id}-v${i}`} label={c.fallback} value={p.fallback ?? ''} hint={t.fallbackHint} onChange={(fallback) => setParam(i, { fallback })} />}
          </div>
        ))}
        <p className="muted">{t.optOutHint}</p>
      </div>
      {value.body && <MessagePreview body={value.body} values={value.params.map((p) => (p.kind === 'text' ? p.value : ''))} blankName={(i) => (value.params[i - 1]?.kind === 'field' ? c.fields[value.params[i - 1]!.value as CampaignField] : c.blank(i))} headerText={found?.headerText} footer={found?.footer} buttons={found?.buttons} />}
    </div>
  );
}

export function EmailStep({ id, value, onChange }: { id: string; value: ActionOf<'email'>; onChange: (v: ActionOf<'email'>) => void }) {
  return (
    <div className="stack-sm">
      <TextField id={`${id}-subject`} label={t.subject} value={value.subject} onChange={(subject) => onChange({ ...value, subject })} />
      <TextAreaField id={`${id}-body`} label={t.emailBody} rows={6} value={value.body} hint={t.emailFill} onChange={(body) => onChange({ ...value, body })} />
      <p className="muted">
        {t.emailFrom} {t.optOutHint}
      </p>
    </div>
  );
}

export function ApprovalStep({ id, value, last, onChange }: { id: string; value: ActionOf<'approval'>; last: boolean; onChange: (v: ActionOf<'approval'>) => void }) {
  return (
    <div className="stack-sm">
      <PeopleField id={`${id}-to`} label={t.askWho} extra={[{ value: 'manager', label: t.ownersManager }]} value={value.to} onChange={(to) => onChange({ ...value, to })} />
      <TextField id={`${id}-ask`} label={t.askWhat} hint={t.askHint} value={value.message} onChange={(message) => onChange({ ...value, message })} />
      <p className="muted">{last ? t.askLast : t.askThen}</p>
    </div>
  );
}
