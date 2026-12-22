import Button from '@atlaskit/button/new';
import { Checkbox } from '@atlaskit/checkbox';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { ErrorNotice, Panel } from '../../components/common';
import { SelectField } from '../../components/fields';
import { toast } from '../../components/Toast';
import { api } from '../../lib/api';
import { type WaTemplate } from '../../lib/whatsapp';
import { labels } from '../../labels';

const t = labels.clientReminders;
interface Settings { on: boolean; channel: 'whatsapp' | 'sms'; hours: number[]; template: { name: string; language: string } | null }

/** Reminders to clients before visits and meetings (Calendly's workflows), by WhatsApp template or SMS. */
export function ClientReminders({ templates }: { templates: WaTemplate[] }) {
  const q = useQuery({ queryKey: ['client-reminders'], queryFn: () => api<{ settings: Settings; whatsappConnected: boolean; smsReady: boolean }>('/api/client-reminders') });
  const [v, setV] = useState<Settings | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (q.data && !v) setV(q.data.settings);
  }, [q.data, v]);
  if (!v || !q.data) return null;
  const tplKey = v.template ? `${v.template.name}|${v.template.language}` : '';
  return (
    <Panel title={t.title}>
      <div className="form">
        <p className="muted">{t.body}</p>
        <ErrorNotice error={error} />
        <Checkbox label={t.on} isChecked={v.on} onChange={(e) => setV({ ...v, on: e.currentTarget.checked })} />
        <SelectField id="cr-channel" label={t.channel} options={Object.entries(t.channels).filter(([key]) => key !== 'sms' || q.data.smsReady).map(([key, label]) => ({ key, label }))} value={v.channel === 'sms' && !q.data.smsReady ? null : v.channel} onChange={(c) => setV({ ...v, channel: (c as Settings['channel']) ?? 'whatsapp' })} />
        {v.channel === 'whatsapp' && !q.data.whatsappConnected && <p className="text-warning">{t.needsWhatsApp}</p>}
        {v.channel === 'sms' && !q.data.smsReady && <p className="text-warning">{t.needsSms}</p>}
        <fieldset className="field">
          <legend className="field-legend">{t.when}</legend>
          {['24', '2'].map((h) => (
            <Checkbox key={h} label={t.hours[h]} isChecked={v.hours.includes(Number(h))} onChange={(e) => setV({ ...v, hours: e.currentTarget.checked ? [...v.hours, Number(h)] : v.hours.filter((x) => x !== Number(h)) })} />
          ))}
        </fieldset>
        {v.channel === 'whatsapp' &&
          (templates.length ? (
            <SelectField
              id="cr-template"
              label={t.template}
              options={templates.map((x) => ({ key: `${x.name}|${x.language}`, label: `${x.name} · ${x.language}` }))}
              value={tplKey || null}
              onChange={(k) => {
                const x = templates.find((y) => `${y.name}|${y.language}` === k);
                setV({ ...v, template: x ? { name: x.name, language: x.language } : null });
              }}
              hint={t.templateHint}
            />
          ) : (
            q.data.whatsappConnected && <p className="muted">{t.noTemplates}</p>
          ))}
        <div className="form-actions">
          <Button
            appearance="primary"
            isLoading={busy}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                await api('/api/client-reminders', { method: 'PUT', json: v });
                toast(t.saved);
              } catch (e) {
                setError(e as Error);
              } finally {
                setBusy(false);
              }
            }}
          >
            {t.save}
          </Button>
        </div>
      </div>
    </Panel>
  );
}
