import { Checkbox } from '@atlaskit/checkbox';
import Button from '@atlaskit/button/new';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { ErrorNotice, PageHeader, Panel } from '../../components/common';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { api, ApiError } from '../../lib/api';
import { fromLocalInput, toLocalInput, useMembers, useLeadOptions } from '../../lib/leads';
import { useVisitOptions, type Visit } from '../../lib/visits';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';

const v = labels.visits;

/** A sensible default visit time: the next full hour between 10 am and 6 pm, otherwise 11 am the next day. */
function defaultVisitTime() {
  const d = new Date();
  d.setMinutes(0, 0, 0);
  d.setHours(d.getHours() + 1);
  if (d.getHours() < 10) d.setHours(10);
  if (d.getHours() > 18) {
    d.setDate(d.getDate() + 1);
    d.setHours(11);
  }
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
  const projectId = params.get('projectId');
  // A service visit booked from a warranty claim.
  const claimId = params.get('claimId');
  const linkedLead = useQuery({
    queryKey: ['lead', leadId],
    queryFn: () => api<{ lead: { name: string; locality: string | null; city: string | null } }>(`/api/leads/${leadId}`),
    enabled: Boolean(leadId),
  });
  const linkedDeal = useQuery({
    queryKey: ['deal', dealId],
    queryFn: () => api<{ deal: { name: string }; lead: { locality: string | null; city: string | null } | null }>(`/api/deals/${dealId}`),
    enabled: Boolean(dealId),
  });
  // A project knows its client and site, so a visit booked from it asks for neither.
  const linkedProject = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => api<{ project: { clientName: string; siteAddress: string | null } }>(`/api/projects/${projectId}`),
    enabled: Boolean(projectId),
  });
  const fromName = linkedLead.data?.lead.name ?? linkedDeal.data?.deal.name ?? linkedProject.data?.project.clientName ?? null;
  const area = linkedLead.data?.lead ?? linkedDeal.data?.lead ?? null;
  const suggestedAddress = area ? [area.locality, area.city].filter(Boolean).join(', ') : (linkedProject.data?.project.siteAddress ?? '');
  const leadOptions = useLeadOptions();
  const [f, setF] = useState({
    contactName: '',
    contactPhone: '',
    purpose: params.get('purpose') ?? 'measurement',
    scheduledAt: toLocalInput(defaultVisitTime()),
    durationMinutes: '60',
    address: '',
    mapsUrl: '',
    assignedTo: user?.id ?? '',
    instructions: params.get('note') ?? '',
    landmark: '',
    gateNote: '',
    bhk: '',
    noClientReminder: false,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof f) => (value: string | null) => setF((s) => ({ ...s, [k]: value ?? '' }));
  const linked = Boolean(leadId || dealId || projectId);

  return (
    <>
      <PageHeader
        crumbs={[{ label: v.title, to: '/app/site-visits' }]} title={v.newTitle} description={fromName ? `${v.from} ${fromName}` : undefined} />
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
                projectId: projectId || undefined,
                warrantyClaimId: claimId || undefined,
                contactName: f.contactName || undefined,
                contactPhone: f.contactPhone || undefined,
                purpose: f.purpose,
                noClientReminder: f.noClientReminder,
                scheduledAt: fromLocalInput(f.scheduledAt),
                durationMinutes: Number(f.durationMinutes) || 60,
                address: f.address.trim() || suggestedAddress || undefined,
                mapsUrl: f.mapsUrl || undefined,
                assignedTo: f.assignedTo || null,
                instructions: f.instructions || undefined,
                landmark: f.landmark || undefined,
                gateNote: f.gateNote || undefined,
                bhk: f.bhk || undefined,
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
          <TextAreaField
            id="v-address"
            label={v.address}
            // The lead's area is offered as a hint, not typed into the box, so a full address is never glued onto it.
            value={f.address}
            onChange={set('address')}
            hint={suggestedAddress && !f.address.trim() ? v.addressFromLead(suggestedAddress) : undefined}
            error={errors.address}
          />
          <div className="form-grid">
            <TextField id="v-landmark" label={v.landmark} value={f.landmark} onChange={set('landmark')} hint={v.landmarkHint} />
            <SelectField id="v-bhk" label={v.bhk} options={(leadOptions.data?.configurations ?? []).map((c) => ({ key: c.key, label: c.label }))} value={f.bhk || null} onChange={set('bhk')} clearable />
          </div>
          <TextField id="v-gate" label={v.gateNote} value={f.gateNote} onChange={set('gateNote')} hint={v.gateNoteHint} />
          <TextField id="v-maps" label={v.mapsUrl} type="url" inputMode="text" value={f.mapsUrl} onChange={set('mapsUrl')} error={errors.mapsUrl} hint={v.mapsHint} />
          <TextAreaField id="v-instructions" label={v.instructions} value={f.instructions} onChange={set('instructions')} />
          <Checkbox label={labels.clientReminders.optOut} isChecked={f.noClientReminder} onChange={(e) => setF({ ...f, noClientReminder: e.currentTarget.checked })} />
        </Panel>
        <div className="form-actions form-actions-sticky">
          <Button type="submit" appearance="primary" isLoading={saving}>{v.schedule}</Button>
          <Button appearance="subtle" onClick={() => navigate(-1)}>{labels.common.cancel}</Button>
        </div>
      </form>
    </>
  );
}
