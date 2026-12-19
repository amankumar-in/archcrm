import Button from '@atlaskit/button/new';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ErrorNotice, PageHeader, Panel } from '../../components/common';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { api, ApiError } from '../../lib/api';
import { fromLocalInput, toLocalInput, useMembers } from '../../lib/leads';
import { useVisitOptions, type Visit } from '../../lib/visits';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';

const v = labels.visits;

/** Next full hour from now, as the default visit time. */
function nextHour() {
  const d = new Date();
  d.setMinutes(0, 0, 0);
  d.setHours(d.getHours() + 1);
  return d.toISOString();
}

export function VisitForm() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const { user } = useSession();
  const purposes = useVisitOptions().data?.purposes ?? [];
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active');
  const leadId = params.get('leadId');
  const dealId = params.get('dealId');
  const fromName = params.get('name');
  const [f, setF] = useState({
    contactName: '',
    contactPhone: '',
    purpose: 'measurement',
    scheduledAt: toLocalInput(nextHour()),
    durationMinutes: '60',
    address: '',
    mapsUrl: '',
    assignedTo: user?.id ?? '',
    instructions: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof f) => (value: string | null) => setF((s) => ({ ...s, [k]: value ?? '' }));
  const linked = Boolean(leadId || dealId);

  return (
    <>
      <Link to="/app/site-visits" className="back-link">{v.title}</Link>
      <PageHeader title={v.newTitle} description={fromName ? `${v.from} ${fromName}` : undefined} />
      <form
        className="stack"
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          const local: Record<string, string> = {};
          if (!linked && !f.contactName.trim()) local.contactName = 'Enter who you are visiting.';
          if (!f.scheduledAt) local.scheduledAt = 'Choose the date and time.';
          setErrors(local);
          if (Object.keys(local).length) return;
          setSaving(true);
          setError(null);
          try {
            const res = await api<{ visit: Visit }>('/api/site-visits', {
              method: 'POST',
              json: {
                leadId: leadId || undefined,
                dealId: dealId || undefined,
                contactName: f.contactName || undefined,
                contactPhone: f.contactPhone || undefined,
                purpose: f.purpose,
                scheduledAt: fromLocalInput(f.scheduledAt),
                durationMinutes: Number(f.durationMinutes) || 60,
                address: f.address || undefined,
                mapsUrl: f.mapsUrl || undefined,
                assignedTo: f.assignedTo || null,
                instructions: f.instructions || undefined,
              },
            });
            await queryClient.invalidateQueries({ queryKey: ['visits'] });
            if (leadId) await queryClient.invalidateQueries({ queryKey: ['lead', leadId] });
            navigate(`/app/site-visits/${res.visit.id}`, { replace: true });
          } catch (err) {
            setSaving(false);
            if (err instanceof ApiError && err.fields.length) setErrors(Object.fromEntries(err.fields.map((x) => [x.path, x.message])));
            else setError(err as Error);
          }
        }}
      >
        <ErrorNotice error={error} />
        <Panel>
          <div className="form-grid">
            {!linked && <TextField id="v-name" label={v.who} required value={f.contactName} onChange={set('contactName')} error={errors.contactName} />}
            {!linked && <TextField id="v-phone" label={v.phone} type="tel" inputMode="tel" value={f.contactPhone} onChange={set('contactPhone')} error={errors.contactPhone} />}
            <SelectField id="v-purpose" label={v.purpose} required options={purposes} value={f.purpose} onChange={(x) => set('purpose')(x ?? 'measurement')} />
            <TextField id="v-when" label={v.when} required type="datetime-local" value={f.scheduledAt} onChange={set('scheduledAt')} error={errors.scheduledAt} />
            <TextField id="v-duration" label={v.duration} inputMode="numeric" value={f.durationMinutes} onChange={set('durationMinutes')} error={errors.durationMinutes} />
            <SelectField id="v-assigned" label={v.assignedTo} options={members.map((m) => ({ key: m.userId, label: m.name }))} value={f.assignedTo || null} onChange={set('assignedTo')} clearable />
          </div>
          <TextAreaField id="v-address" label={v.address} value={f.address} onChange={set('address')} error={errors.address} hint={linked ? 'Leave blank to use the area from the lead.' : undefined} />
          <TextField id="v-maps" label={v.mapsUrl} type="url" inputMode="text" value={f.mapsUrl} onChange={set('mapsUrl')} error={errors.mapsUrl} hint={v.mapsHint} />
          <TextAreaField id="v-instructions" label={v.instructions} value={f.instructions} onChange={set('instructions')} />
        </Panel>
        <div className="form-actions form-actions-sticky">
          <Button type="submit" appearance="primary" isLoading={saving}>{v.schedule}</Button>
          <Button appearance="subtle" onClick={() => navigate(-1)}>{labels.common.cancel}</Button>
        </div>
      </form>
    </>
  );
}
