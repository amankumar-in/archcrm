import { useFirmKind } from '../../lib/firm-kind';
import { useMembers } from '../../lib/leads';
import { AddressField } from '../../components/AddressField';
import { Checkbox } from '@atlaskit/checkbox';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ErrorNotice, Loading } from '../../components/common';
import { CreatePanel, useMarkDirty } from '../../components/CreatePanel';
import { dayKey, DayPick, TimePick } from '../../components/DayPick';
import { TextAreaField, TextField } from '../../components/fields';
import { PersonSelect } from '../../components/People';
import { TextSelect } from '../../components/TextSelect';
import { ClientSearch, type ClientChoice } from './ClientSearch';
import { toast } from '../../components/Toast';
import { labels } from '../../labels';
import { api, ApiError } from '../../lib/api';
import { formatDateTime, formatPhone, leadNumber, useLeadOptions } from '../../lib/leads';
import { useVisitOptions, type Visit } from '../../lib/visits';
import { useSession } from '../../session/SessionProvider';
import Button from '../../ui/Button';

const v = labels.visits;
const b = labels.bookVisit;
const pad = (n: number) => String(n).padStart(2, '0');
const plus = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
};
/** The next full hour between 10 am and 6 pm today, else 11 am tomorrow. */
function firstSlot(): { day: string; time: string } {
  const d = new Date();
  const h = d.getHours() + 1;
  return h > 18 ? { day: dayKey(plus(1)), time: '11:00' } : { day: dayKey(d), time: `${pad(Math.max(10, h))}:00` };
}

/** Who the visit is for and what is already known about them, so nothing is typed twice. */
export type VisitFor = ClientChoice;

/** What the place you booked from already knows about the visit itself. */
export interface VisitPreset {
  /** A record to book for, when only its id is known (a link, or Create on its page). */
  leadId?: string;
  dealId?: string;
  projectId?: string;
  contactId?: string;
  /** A warranty claim this is the service visit for. */
  claimId?: string;
  purpose?: string;
  note?: string;
  /** "YYYY-MM-DD" and "HH:MM", from the day or slot pressed on the calendar. */
  day?: string;
  time?: string;
  minutes?: number;
  address?: string;
}

/**
 * Book a site visit in a window over the page you are on: the one booking form, from a lead, deal, project or
 * contact, and from Site visits, Calendar and Create, where you first choose the client. When and why come first;
 * the address, flat type and phone come from the record; after booking you are still where you were.
 */
export function BookVisit({ target, preset = {}, onClose }: { target?: VisitFor; preset?: VisitPreset; onClose: () => void }) {
  const { leadId, dealId, projectId, contactId } = preset;
  const of = Object.entries({ projectId, dealId, leadId, contactId }).find(([, id]) => id);
  const linked = useQuery({
    queryKey: ['visit-client', of?.join('=')],
    queryFn: () => api<{ clients: VisitFor[] }>(`/api/site-visits/clients?${of![0]}=${of![1]}`),
    enabled: !target && Boolean(of),
  });
  const known = target ?? linked.data?.clients[0];
  return (
    <CreatePanel title={b.title} intro={target && [target.name, formatPhone(target.phone ?? null)].filter(Boolean).join(' · ')} onClose={onClose}>
      {() => (!target && of && linked.isPending ? <Loading /> : <Form initial={known} fixed={Boolean(target)} preset={preset} onClose={onClose} />)}
    </CreatePanel>
  );
}

function Form({ initial, fixed, preset, onClose }: { initial?: VisitFor; fixed: boolean; preset: VisitPreset; onClose: () => void }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useSession();
  const members = useMembers();
  const markDirty = useMarkDirty();
  const purposes = useVisitOptions().data?.purposes ?? [];
  const firm = useFirmKind();
  const bhk = firm.type === 'design_build' ? firm.lead.configuration : v.bhk;
  const configurations = useLeadOptions().data?.configurations ?? [];
  const reminders = useQuery({ queryKey: ['client-reminders'], queryFn: () => api<{ settings: { on: boolean; channel: string; hours: number[] } }>('/api/client-reminders'), staleTime: 60_000 });
  const slot = firstSlot();
  // Opened without a record: the client is chosen here, or is someone new.
  const [chosen, setChosen] = useState<VisitFor | undefined>(initial);
  const [fresh, setFresh] = useState<{ name: string; phone: string } | null>(null);
  const target: VisitFor = chosen ?? { name: '' };
  const addressOf = (t?: VisitFor) => t?.works?.[0]?.address ?? t?.area ?? '';
  const past = Boolean(preset.day && preset.day < dayKey(new Date()));
  const [f, setF] = useState({ day: preset.day && !past ? preset.day : slot.day, time: preset.time && !past ? preset.time : slot.time, minutes: String(preset.minutes ?? 60), purpose: preset.purpose ?? 'measurement', address: preset.address ?? addressOf(initial), mapsUrl: '', assignedTo: user?.id ?? '', landmark: '', gateNote: '', instructions: preset.note ?? '', bhk: initial?.configuration ?? '', remind: true });
  const [access, setAccess] = useState(Boolean(preset.note));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);
  // With one job there is nothing to ask; with several, the running one is picked and can be changed.
  const works = target.works ?? [];
  // Finished work is never assumed: the visit is probably about something new.
  const firstWork = (t?: VisitFor) => (t?.works?.length && !t.works[0]!.done ? '0' : '');
  const [work, setWork] = useState(firstWork(initial));
  const job = works[Number(work || -1)];
  const onFile = (w: string) => works[Number(w || -1)]?.address ?? target.area ?? '';
  // Changing the job changes the address with it, unless one was typed.
  const pickWork = (w: string) => {
    setF((s) => (s.address === onFile(work) ? { ...s, address: onFile(w) } : s));
    setWork(w);
  };
  const pickClient = (next: VisitFor | undefined) => {
    markDirty(true);
    setF((s) => ({ ...s, address: s.address === addressOf(chosen) ? addressOf(next) : s.address, bhk: next?.configuration ?? s.bhk }));
    setWork(firstWork(next));
    setChosen(next);
    setFresh(null);
    setErrors({});
  };
  const set = <K extends keyof typeof f>(k: K) => (value: (typeof f)[K] | null) => {
    markDirty(true);
    setF((s) => ({ ...s, [k]: value ?? '' }));
  };

  const on = reminders.data?.settings.on;

  const save = async () => {
    if (!chosen && !fresh?.name.trim()) return setErrors(fresh ? { contactName: b.needName } : { client: b.needClient });
    setSaving(true);
    setError(null);
    try {
      const at = new Date(`${f.day}T${f.time}:00`);
      const res = await api<{ visit: Visit; newLead: { id: string; number: number } | null }>('/api/site-visits', {
        method: 'POST',
        quiet: true,
        json: {
          contactId: target.contactId,
          contactName: fresh?.name.trim() || undefined,
          contactPhone: fresh?.phone.trim() || undefined,
          warrantyClaimId: preset.claimId,
          leadId: target.leadId ?? job?.leadId,
          dealId: target.dealId ?? job?.dealId,
          projectId: target.projectId ?? job?.projectId,
          purpose: f.purpose,
          noClientReminder: !f.remind,
          scheduledAt: at.toISOString(),
          durationMinutes: Number(f.minutes) || 60,
          // With only a map link, the address is whatever the link says, never an old one.
          address: f.address.trim() || (job?.projectId || f.mapsUrl ? undefined : target.area) || undefined,
          mapsUrl: f.mapsUrl || undefined,
          assignedTo: f.assignedTo || null,
          instructions: f.instructions || undefined,
          landmark: f.landmark || undefined,
          gateNote: f.gateNote || undefined,
          bhk: f.bhk || undefined,
        },
      });
      markDirty(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['visits'] }),
        queryClient.invalidateQueries({ queryKey: ['journey'] }),
        queryClient.invalidateQueries({ queryKey: ['calendar'] }),
        queryClient.invalidateQueries({ queryKey: ['visit-client'] }),
        queryClient.invalidateQueries({ queryKey: ['map'] }),
        queryClient.invalidateQueries({ queryKey: ['contacts'] }),
        ...(target.projectId ? [queryClient.invalidateQueries({ queryKey: ['project', target.projectId] })] : []),
        ...(target.contactId ? [queryClient.invalidateQueries({ queryKey: ['contact', target.contactId] })] : []),
        ...(target.leadId ? [queryClient.invalidateQueries({ queryKey: ['lead', target.leadId] })] : []),
        ...(target.dealId ? [queryClient.invalidateQueries({ queryKey: ['deal', target.dealId] })] : []),
      ]);
      // You stay on the record you booked from; the confirmation offers the visit itself.
      if (res.newLead) await queryClient.invalidateQueries({ queryKey: ['leads'] });
      const told = f.assignedTo && f.assignedTo !== user?.id ? members.data?.members.find((m) => m.id === f.assignedTo)?.name : undefined;
      toast([res.newLead ? b.bookedWithLead(formatDateTime(at), leadNumber(res.newLead.number)) : b.booked(formatDateTime(at)), told && b.told(told)].filter(Boolean).join('. '), { actions: [{ label: b.open, run: () => navigate(`/app/site-visits/${res.visit.id}`) }] });
      onClose();
    } catch (err) {
      setSaving(false);
      if (err instanceof ApiError && err.fields.length) setErrors(Object.fromEntries(err.fields.map((x) => [x.path, x.message])));
      else setError(err as Error);
    }
  };

  return (
    <form
      className="create-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <ErrorNotice error={error} />
      {!fixed &&
        (fresh ? (
          <div className="g2 create-row">
            <TextField id="bv-name" label={b.newName} required autoFocus value={fresh.name} onChange={(name) => { markDirty(true); setFresh({ ...fresh, name }); }} error={errors.contactName} />
            <div className="bv-newphone">
              <TextField id="bv-phone" label={v.phone} type="tel" inputMode="tel" value={fresh.phone} onChange={(phone) => { markDirty(true); setFresh({ ...fresh, phone }); }} error={errors.contactPhone} />
              <Button onClick={() => setFresh(null)}>{b.searchInstead}</Button>
            </div>
          </div>
        ) : (
          <ClientSearch chosen={chosen} onPick={pickClient} onNew={(name) => { setFresh(/^[+\d\s-]+$/.test(name) ? { name: '', phone: name } : { name, phone: '' }); setErrors({}); }} error={errors.client} />
        ))}
      {/* One line for each answer: what it is on the left, the answer itself on the right, pressed to change it. */}
      <dl className="lines">
        <dt>{b.when}</dt>
        <dd>
          <DayPick id="bv-day" label={v.when} min={dayKey(new Date())} value={f.day} onChange={set('day')} />
          <TimePick label={b.time} value={f.time} onChange={set('time')} />
          <TextSelect label={v.duration} value={f.minutes} onChange={set('minutes')} options={[...(b.lengths.some(([m]) => m === f.minutes) ? [] : [{ key: f.minutes, label: v.lengthOf(Number(f.minutes)) }]), ...b.lengths.map(([key, label]) => ({ key, label }))]} />
          {errors.scheduledAt && <span className="field-error" role="alert">{errors.scheduledAt}</span>}
        </dd>
        <dt>{v.purpose}</dt>
        <dd><TextSelect label={v.purpose} value={f.purpose} onChange={set('purpose')} options={purposes} /></dd>
        <dt>{v.assignedTo}</dt>
        <dd><PersonSelect inline label={v.assignedTo} clearable placeholder={b.nobody} value={f.assignedTo || null} onChange={set('assignedTo')} /></dd>
        {works.length > 0 && (
          <>
            <dt>{b.work}</dt>
            <dd><TextSelect label={b.work} value={work} onChange={pickWork} options={[...works.map((w, i) => ({ key: String(i), label: w.name })), { key: '', label: b.noWork }]} /></dd>
          </>
        )}
        {fresh && firm.asks('configuration') && configurations.length > 0 && (
          <>
            <dt>{bhk}</dt>
            <dd><TextSelect label={bhk} value={f.bhk} onChange={set('bhk')} options={[{ key: '', label: b.noWork }, ...configurations]} /></dd>
          </>
        )}
      </dl>
      <AddressField id="bv-address" label={v.address} value={f.address} mapsUrl={f.mapsUrl} onChange={(next) => { markDirty(true); setF((s) => ({ ...s, ...next })); }} error={errors.address ?? errors.mapsUrl} />
      {access ? (
        <>
          <TextAreaField id="bv-instructions" label={b.noteFor} autoFocus rows={1} value={f.instructions} onChange={set('instructions')} />
          <div className="g2 create-row">
            <TextField id="bv-landmark" label={v.landmark} value={f.landmark} onChange={set('landmark')} hint={v.landmarkHint} />
            <TextField id="bv-gate" label={v.gateNote} value={f.gateNote} onChange={set('gateNote')} hint={v.gateNoteHint} />
          </div>
        </>
      ) : (
        <div><button type="button" className="lk" onClick={() => setAccess(true)}>{b.gettingIn}</button></div>
      )}
      {/* Only offered when the organization sends reminders at all, and it says what will go and when. */}
      {on && (
        <div className="bv-remind">
          <Checkbox label={b.remind} isChecked={f.remind} onChange={(e) => set('remind')(e.currentTarget.checked)} />
          <p className="t-detail">
            {b.remindHow(reminders.data!.settings.channel === 'sms' ? labels.messages.sms : labels.leads.whatsapp, reminders.data!.settings.hours)}{' '}
            <Link className="lk" to="/app/settings/messages" target="_blank">{b.seeMessage}</Link>
          </p>
        </div>
      )}
      <div className="create-foot">
        <span className="fill" />
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button type="submit" appearance="primary" isLoading={saving}>{b.book}</Button>
      </div>
    </form>
  );
}
