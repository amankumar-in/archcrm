import { Checkbox } from '@atlaskit/checkbox';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ErrorNotice } from '../../components/common';
import { CreatePanel, useMarkDirty } from '../../components/CreatePanel';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { PersonField } from '../../components/People';
import { toast } from '../../components/Toast';
import { labels } from '../../labels';
import { api, ApiError } from '../../lib/api';
import { formatDateTime, leadNumber, useLeadOptions } from '../../lib/leads';
import { useVisitOptions, type Visit } from '../../lib/visits';
import { useSession } from '../../session/SessionProvider';
import Button from '../../ui/Button';
import { ChevronDownIcon } from '../../ui/icons';

const v = labels.visits;
const b = labels.bookVisit;
const pad = (n: number) => String(n).padStart(2, '0');
const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const plus = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
};
const dayFmt = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
/** Every half hour from 7 am to 9 pm, as "HH:MM". */
const TIMES = Array.from({ length: 29 }, (_, i) => `${pad(7 + Math.floor(i / 2))}:${i % 2 ? '30' : '00'}`);
const timeText = (t: string) => {
  const [h, m] = t.split(':').map(Number) as [number, number];
  return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'am' : 'pm'}`;
};
/** The next full hour between 10 am and 6 pm today, else 11 am tomorrow. */
function firstSlot(): { day: string; time: string } {
  const d = new Date();
  const h = d.getHours() + 1;
  return h > 18 ? { day: dayKey(plus(1)), time: '11:00' } : { day: dayKey(d), time: `${pad(Math.max(10, h))}:00` };
}

export interface VisitFor {
  /** Booked from a person in Contacts, who may have several jobs: `works` lets you say which one it is for. */
  contactId?: string;
  works?: Array<{ leadId?: string; dealId?: string; projectId?: string; name: string; address?: string | null }>;
  leadId?: string;
  dealId?: string;
  projectId?: string;
  /** Who the visit is for and what is already known, so nothing is typed twice. */
  name: string;
  ref?: string;
  phone?: string | null;
  area?: string;
  configuration?: string | null;
}

/**
 * Book a site visit in a window over the record you are on (a lead, a deal, a project). When and why come first;
 * the address, flat type and phone come from the record; after booking you are back on that record, and the visit
 * shows there.
 */
export function BookVisit({ target, onClose }: { target: VisitFor; onClose: () => void }) {
  return (
    <CreatePanel title={b.title} intro={[b.forWho(target.name), target.ref, target.area, target.phone].filter(Boolean).join(' · ')} onClose={onClose}>
      {() => <Form target={target} onClose={onClose} />}
    </CreatePanel>
  );
}

function Form({ target, onClose }: { target: VisitFor; onClose: () => void }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useSession();
  const markDirty = useMarkDirty();
  const purposes = useVisitOptions().data?.purposes ?? [];
  const configurations = useLeadOptions().data?.configurations ?? [];
  const reminders = useQuery({ queryKey: ['client-reminders'], queryFn: () => api<{ settings: { on: boolean; channel: string; hours: number[] } }>('/api/client-reminders'), staleTime: 60_000 });
  const slot = firstSlot();
  const [f, setF] = useState({ day: slot.day, time: slot.time, minutes: '60', purpose: 'measurement', address: target.works?.[0]?.address ?? target.area ?? '', mapsUrl: '', assignedTo: user?.id ?? '', landmark: '', gateNote: '', instructions: '', bhk: target.configuration ?? '', remind: true });
  const [pickDay, setPickDay] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);
  // With one job there is nothing to ask; with several, the running one is picked and can be changed.
  const works = target.works ?? [];
  const [work, setWork] = useState(works.length ? '0' : '');
  const job = works[Number(work || -1)];
  const onFile = (w: string) => works[Number(w || -1)]?.address ?? target.area ?? '';
  // Changing the job changes the address with it, unless one was typed.
  const pickWork = (w: string) => {
    setF((s) => (s.address === onFile(work) ? { ...s, address: onFile(w) } : s));
    setWork(w);
  };
  const set = <K extends keyof typeof f>(k: K) => (value: (typeof f)[K] | null) => {
    markDirty(true);
    setF((s) => ({ ...s, [k]: value ?? '' }));
  };

  const sat = plus(((6 - new Date().getDay() + 7) % 7) || 7);
  const days: Array<[string, string]> = [
    [dayKey(plus(0)), b.today(dayFmt.format(plus(0)))],
    [dayKey(plus(1)), b.tomorrow],
    ...(dayKey(sat) !== dayKey(plus(1)) ? ([[dayKey(sat), dayFmt.format(sat)]] as Array<[string, string]>) : []),
  ];
  const quickDay = days.some(([k]) => k === f.day);
  const top = purposes.slice(0, 4);
  const rest = purposes.slice(4);
  const pickedPurpose = purposes.find((p) => p.key === f.purpose);
  const on = reminders.data?.settings.on;

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const at = new Date(`${f.day}T${f.time}:00`);
      const res = await api<{ visit: Visit; newLead: { id: string; number: number } | null }>('/api/site-visits', {
        method: 'POST',
        quiet: true,
        json: {
          contactId: target.contactId,
          leadId: target.leadId ?? job?.leadId,
          dealId: target.dealId ?? job?.dealId,
          projectId: target.projectId ?? job?.projectId,
          purpose: f.purpose,
          noClientReminder: !f.remind,
          scheduledAt: at.toISOString(),
          durationMinutes: Number(f.minutes) || 60,
          address: f.address.trim() || (job?.projectId ? undefined : target.area) || undefined,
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
        ...(target.contactId ? [queryClient.invalidateQueries({ queryKey: ['contact', target.contactId] })] : []),
        ...(target.leadId ? [queryClient.invalidateQueries({ queryKey: ['lead', target.leadId] })] : []),
        ...(target.dealId ? [queryClient.invalidateQueries({ queryKey: ['deal', target.dealId] })] : []),
      ]);
      // You stay on the record you booked from; the confirmation offers the visit itself.
      if (res.newLead) await queryClient.invalidateQueries({ queryKey: ['leads'] });
      toast(res.newLead ? b.bookedWithLead(formatDateTime(at), leadNumber(res.newLead.number)) : b.booked(formatDateTime(at)), { actions: [{ label: b.open, run: () => navigate(`/app/site-visits/${res.visit.id}`) }] });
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
      <div className="field" role="group" aria-labelledby="bv-when">
        <span className="field-label" id="bv-when">{v.when} <span className="required" aria-hidden="true">*</span></span>
        <span className="chips">
          {days.map(([k, text]) => (
            <button key={k} type="button" className="chip" aria-pressed={f.day === k && !pickDay} onClick={() => { setPickDay(false); set('day')(k); }}>{text}</button>
          ))}
          <button type="button" className="chip" aria-pressed={pickDay || !quickDay} onClick={() => setPickDay(true)}>{pickDay || quickDay ? b.pickDate : dayFmt.format(new Date(`${f.day}T00:00`))}</button>
          {pickDay && <input className="when-input" type="date" aria-label={b.pickDate} min={dayKey(new Date())} value={f.day} onChange={(e) => e.currentTarget.value && set('day')(e.currentTarget.value)} />}
          <span className="chip chip-select">
            <select aria-label={b.time} value={f.time} onChange={(e) => set('time')(e.currentTarget.value)}>
              {TIMES.map((t) => (
                <option key={t} value={t}>{timeText(t)}</option>
              ))}
            </select>
            <ChevronDownIcon label="" size="small" />
          </span>
          <span className="chip chip-select">
            <select aria-label={v.duration} value={f.minutes} onChange={(e) => set('minutes')(e.currentTarget.value)}>
              {b.lengths.map(([m, text]) => (
                <option key={m} value={m}>{text}</option>
              ))}
            </select>
            <ChevronDownIcon label="" size="small" />
          </span>
        </span>
        {errors.scheduledAt && <span className="field-error" role="alert">{errors.scheduledAt}</span>}
      </div>
      {works.length > 0 && (
        <div className="field" role="group" aria-labelledby="bv-work">
          <span className="field-label" id="bv-work">{b.work}</span>
          <span className="chips">
            {works.map((w, i) => (
              <button key={w.projectId ?? w.dealId ?? w.leadId} type="button" className="chip" aria-pressed={work === String(i)} onClick={() => pickWork(String(i))}>{w.name}</button>
            ))}
            <button type="button" className="chip" aria-pressed={work === ''} onClick={() => pickWork('')}>{b.noWork}</button>
          </span>
        </div>
      )}
      <div className="field" role="group" aria-labelledby="bv-purpose">
        <span className="field-label" id="bv-purpose">{v.purpose} <span className="required" aria-hidden="true">*</span></span>
        <span className="chips">
          {top.map((p) => (
            <button key={p.key} type="button" className="chip" aria-pressed={f.purpose === p.key} onClick={() => set('purpose')(p.key)}>{p.label}</button>
          ))}
          {pickedPurpose && !top.includes(pickedPurpose) && <button type="button" className="chip is-on" aria-pressed="true">{pickedPurpose.label}</button>}
          {rest.length > 0 && (
            <span className="chip chip-select">
              <select aria-label={b.morePurposes(rest.length)} value="" onChange={(e) => e.currentTarget.value && set('purpose')(e.currentTarget.value)}>
                <option value="">{b.morePurposes(rest.length)}</option>
                {rest.map((p) => (
                  <option key={p.key} value={p.key}>{p.label}</option>
                ))}
              </select>
              <ChevronDownIcon label="" size="small" />
            </span>
          )}
        </span>
      </div>
      <div className="g2 create-row">
        <TextAreaField id="bv-address" label={v.address} rows={1} value={f.address} onChange={set('address')} error={errors.address} />
        <PersonField id="bv-assigned" label={v.assignedTo} value={f.assignedTo || null} onChange={set('assignedTo')} clearable />
      </div>
      <div className="folds">
        <details className="fold" open={errors.mapsUrl ? true : undefined}>
          <summary><span className="fold-title">{b.gettingIn}</span><span className="t-detail fill">{[v.mapsUrl, v.landmark, v.gateNote, v.instructions].join(' · ')}</span><ChevronDownIcon label="" size="small" /></summary>
          <div className="vstack">
            <TextField id="bv-maps" label={v.mapsUrl} type="url" inputMode="text" value={f.mapsUrl} onChange={set('mapsUrl')} error={errors.mapsUrl} hint={v.mapsHint} />
            <div className="g2 create-row">
              <TextField id="bv-landmark" label={v.landmark} value={f.landmark} onChange={set('landmark')} hint={v.landmarkHint} />
              <TextField id="bv-gate" label={v.gateNote} value={f.gateNote} onChange={set('gateNote')} hint={v.gateNoteHint} />
            </div>
            <TextAreaField id="bv-instructions" label={v.instructions} rows={2} value={f.instructions} onChange={set('instructions')} />
          </div>
        </details>
        <details className="fold">
          <summary><span className="fold-title">{b.property}</span><span className="t-detail fill">{f.bhk ? `${v.bhk}: ${configurations.find((c) => c.key === f.bhk)?.label ?? f.bhk}` : ''}</span><ChevronDownIcon label="" size="small" /></summary>
          <div className="g2 create-row">
            <SelectField id="bv-bhk" label={v.bhk} options={configurations.map((c) => ({ key: c.key, label: c.label }))} value={f.bhk || null} onChange={set('bhk')} clearable />
          </div>
        </details>
      </div>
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
