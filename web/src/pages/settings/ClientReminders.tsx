import { Checkbox } from '@atlaskit/checkbox';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Part } from './Part';
import { SelectField } from '../../components/fields';
import { toast } from '../../components/Toast';
import { api } from '../../lib/api';
import { WHATSAPP_MANAGER, type WaTemplate } from '../../lib/whatsapp';
import { labels } from '../../labels';

const t = labels.clientReminders;
interface Settings { on: boolean; channel: 'whatsapp' | 'sms'; hours: number[]; template: { name: string; language: string } | null }

/** Reminders to clients before visits and meetings (Calendly's workflows), by WhatsApp template or SMS. */
export function ClientReminders({ templates, loaded }: { templates: WaTemplate[]; /** WhatsApp has answered, so an empty list means there are none. */ loaded: boolean }) {
  const q = useQuery({ queryKey: ['client-reminders'], queryFn: () => api<{ settings: Settings; whatsappConnected: boolean; smsReady: boolean }>('/api/client-reminders') });
  const [v, setV] = useState<Settings | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  if (!q.data) return null;
  const saved = q.data.settings;
  const form = v ?? saved;
  const tplKey = form.template ? `${form.template.name}|${form.template.language}` : '';
  const rows: Array<[string, string]> = [
    [t.title, saved.on ? labels.developer.on : labels.developer.off],
    ...(saved.on
      ? ([
          [t.channel, t.channels[saved.channel] ?? saved.channel],
          [t.when, saved.hours.map((h) => t.hours[String(h)]).join(', ')],
        ] as Array<[string, string]>)
      : []),
  ];
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await api('/api/client-reminders', { method: 'PUT', json: form, quiet: true });
      await q.refetch();
      setOpen(false);
      toast(t.saved);
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Part
      title={t.title}
      open={open}
      dirty={v !== null && JSON.stringify(v) !== JSON.stringify(saved)}
      onOpen={() => {
        setV(saved);
        setError(null);
        setOpen(true);
      }}
      onClose={() => setOpen(false)}
      onSave={() => void save()}
      saving={busy}
      error={error}
      rows={rows}
      top={saved.on && saved.channel === 'whatsapp' && !q.data.whatsappConnected ? <p className="text-warning">{t.needsWhatsApp}</p> : undefined}
    >
      <Checkbox label={t.on} isChecked={form.on} onChange={(e) => setV({ ...form, on: e.currentTarget.checked })} />
      {form.on && (
        <>
          <SelectField id="cr-channel" label={t.channel} options={Object.entries(t.channels).filter(([key]) => key !== 'sms' || q.data.smsReady).map(([key, label]) => ({ key, label }))} value={form.channel === 'sms' && !q.data.smsReady ? null : form.channel} onChange={(c) => setV({ ...form, channel: (c as Settings['channel']) ?? 'whatsapp' })} />
          {form.channel === 'whatsapp' && !q.data.whatsappConnected && <p className="text-warning">{t.needsWhatsApp}</p>}
          {form.channel === 'sms' && !q.data.smsReady && <p className="text-warning">{t.needsSms}</p>}
          <fieldset className="field">
            <legend className="field-legend">{t.when}</legend>
            {['24', '2'].map((h) => (
              <Checkbox key={h} label={t.hours[h]} isChecked={form.hours.includes(Number(h))} onChange={(e) => setV({ ...form, hours: e.currentTarget.checked ? [...form.hours, Number(h)] : form.hours.filter((x) => x !== Number(h)) })} />
            ))}
          </fieldset>
          {form.channel === 'whatsapp' &&
            (templates.length ? (
              <SelectField
                id="cr-template"
                label={t.template}
                options={templates.map((x) => ({ key: `${x.name}|${x.language}`, label: `${x.name} · ${x.language}` }))}
                value={tplKey || null}
                onChange={(k) => {
                  const x = templates.find((y) => `${y.name}|${y.language}` === k);
                  setV({ ...form, template: x ? { name: x.name, language: x.language } : null });
                }}
                hint={t.templateHint}
              />
            ) : (
              q.data.whatsappConnected && loaded && (
                <p className="muted">
                  {t.noTemplates} <a className="lk" href={WHATSAPP_MANAGER} target="_blank" rel="noopener noreferrer">{t.createTemplate}</a> {t.createTemplateFor}
                </p>
              )
            ))}
        </>
      )}
    </Part>
  );
}
