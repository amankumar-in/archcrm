import Button from '@atlaskit/button/new';
import { Checkbox } from '@atlaskit/checkbox';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import SectionMessage from '@atlaskit/section-message';
import { AsyncSelect } from '@atlaskit/select';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { ErrorNotice, Loading } from '../../components/common';
import { MultiSelectField, SelectField, TextAreaField, TextField } from '../../components/fields';
import { api, ApiError } from '../../lib/api';
import {
  addDays,
  dayKey,
  firstFreeSlot,
  formatDay,
  formatRange,
  formatShortDay,
  googleCalendarLink,
  parseDay,
  timeKey,
  type BusySlot,
  type CalendarEvent,
} from '../../lib/calendar';
import { repeatWords } from '../../lib/calendar';
import { formatPhone, useMembers } from '../../lib/leads';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { toast } from '../../components/Toast';
import { EVENT_COLORS, inZone, zonedInstant } from '../../lib/calendar';
import CrossIcon from '@atlaskit/icon/core/cross';
import { IconButton } from '@atlaskit/button/new';
import { createPortal } from 'react-dom';

const t = labels.calendar;

export interface EventDefaults {
  day?: string;
  time?: string;
  leadId?: string | null;
  dealId?: string | null;
  title?: string;
  leadLabel?: string;
  /** End time picked by dragging across the grid. */
  endTime?: string;
  type?: string;
  /** Start from a copy of another meeting (Duplicate). */
  copy?: Draft;
}

interface EventData {
  event: CalendarEvent;
  leadName: string | null;
  dealName: string | null;
  clientPhone: string | null;
  canChange: boolean;
}

interface Draft {
  title: string;
  type: string;
  day: string;
  endDay: string;
  start: string;
  end: string;
  allDay: boolean;
  location: string;
  notes: string;
  ownerId: string | null;
  attendees: string[];
  leadId: string | null;
  leadLabel: string | null;
  dealId: string | null;
  reminder: string;
  recurrence: string;
  recurrenceUntil: string;
  recurrenceInterval: number;
  recurrenceDays: number[];
  recurrenceCount: string;
  ends: 'never' | 'on' | 'after';
  color: string | null;
  showAs: 'busy' | 'free';
  visibility: 'default' | 'public' | 'private';
  timeZone: string;
  reminders: Array<{ n: string; unit: 'minutes' | 'hours' | 'days' | 'weeks' }>;
}

const UNIT_MIN = { minutes: 1, hours: 60, days: 1440, weeks: 10080 } as const;
const toReminder = (m: number): { n: string; unit: 'minutes' | 'hours' | 'days' | 'weeks' } =>
  m && m % 10080 === 0 ? { n: String(m / 10080), unit: 'weeks' } : m && m % 1440 === 0 ? { n: String(m / 1440), unit: 'days' } : m && m % 60 === 0 ? { n: String(m / 60), unit: 'hours' } : { n: String(m), unit: 'minutes' };
const HOME_ZONE = 'Asia/Kolkata';

const plusHour = (time: string) => {
  const [h = 0, m = 0] = time.split(':').map(Number);
  return `${String(Math.min(h + 1, 23)).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

function fromEvent(data: EventData): Draft {
  const e = data.event;
  const s = new Date(e.startAt);
  const en = new Date(e.endAt);
  const zone = e.timeZone ?? HOME_ZONE;
  // All-day events end at midnight after the last day.
  const lastDay = e.allDay ? addDays(en, -1) : en;
  return {
    title: e.title,
    type: e.type,
    day: e.allDay ? dayKey(s) : inZone(s, zone).day,
    endDay: e.allDay ? dayKey(lastDay) : inZone(en, zone).day,
    start: inZone(s, zone).time,
    end: inZone(en, zone).time,
    allDay: e.allDay,
    location: e.location ?? '',
    notes: e.notes ?? '',
    ownerId: e.ownerId,
    attendees: e.attendees,
    leadId: e.leadId,
    leadLabel: data.leadName,
    dealId: e.dealId,
    reminder: e.reminderMinutes ? String(e.reminderMinutes) : '0',
    recurrence: e.recurrence ?? '',
    recurrenceUntil: e.recurrenceUntil ?? '',
    recurrenceInterval: e.recurrenceInterval ?? 1,
    recurrenceDays: e.recurrenceDays ?? [],
    recurrenceCount: e.recurrenceCount ? String(e.recurrenceCount) : '',
    ends: e.recurrenceCount ? 'after' : e.recurrenceUntil ? 'on' : 'never',
    color: e.color ?? null,
    showAs: e.showAs ?? 'busy',
    visibility: e.visibility ?? 'default',
    timeZone: zone,
    reminders: (e.reminders?.length ? e.reminders : e.reminderMinutes ? [e.reminderMinutes] : []).map(toReminder),
  };
}

function times(d: Draft) {
  if (d.allDay) {
    const start = parseDay(d.day);
    const last = parseDay(d.endDay && d.endDay >= d.day ? d.endDay : d.day);
    return { start, end: addDays(last, 1) };
  }
  // Google's date row: start date and time to end time and end date, read in the event's time zone.
  return { start: zonedInstant(d.day, d.start, d.timeZone), end: zonedInstant(d.endDay && d.endDay >= d.day ? d.endDay : d.day, d.end, d.timeZone) };
}

export function EventModal({ eventId, copyOf, occurrence, defaults, onClose }: { eventId?: string; copyOf?: string | null; occurrence?: string | null; defaults?: EventDefaults; onClose: () => void }) {
  const { user } = useSession();
  const source = eventId ?? copyOf ?? undefined;
  const existing = useQuery({
    queryKey: ['calendar-event', source],
    queryFn: () => api<EventData>(`/api/calendar/events/${source}`),
    enabled: Boolean(source),
  });
  // A new meeting opens on the first free hour of the day, never in the past and never on top of
  // something already booked. Late in the day, that is the next day's first free hour.
  const wanted = defaults?.day ?? dayKey(new Date());
  const dayStart = parseDay(wanted < dayKey(new Date()) ? dayKey(new Date()) : wanted);
  const dayBusy = useQuery({
    queryKey: ['calendar-busy-day', dayKey(dayStart), user?.id],
    queryFn: () =>
      api<{ busy: BusySlot[] }>(
        `/api/calendar/busy?start=${encodeURIComponent(dayStart.toISOString())}&end=${encodeURIComponent(addDays(dayStart, 2).toISOString())}&people=${user?.id ?? ''}`,
      ),
    enabled: !eventId && !defaults?.time && Boolean(user),
  });
  const waiting = source ? existing.isPending : !defaults?.time && dayBusy.isPending && Boolean(user);
  if (waiting) {
    return (
      <ModalDialog onClose={onClose}>
        <ModalBody>
          <Loading />
        </ModalBody>
      </ModalDialog>
    );
  }
  if (source && !existing.data) {
    return (
      <ModalDialog onClose={onClose}>
        <ModalBody>
          <ErrorNotice error={existing.error} />
        </ModalBody>
      </ModalDialog>
    );
  }
  let day = dayKey(dayStart);
  let time = defaults?.time ?? firstFreeSlot(day, dayBusy.data?.busy ?? []);
  if (!time) {
    day = dayKey(addDays(dayStart, 1));
    time = firstFreeSlot(day, dayBusy.data?.busy ?? []) ?? '10:00';
  }
  if (copyOf && existing.data) {
    const copy = { ...fromEvent(existing.data), recurrence: '', recurrenceUntil: '' } as Draft;
    return <EventForm key={`copy-${copyOf}`} occurrence={null} defaults={{ ...defaults, copy }} onClose={onClose} />;
  }
  return <EventForm key={eventId ?? 'new'} data={eventId ? existing.data : undefined} occurrence={existing.data?.event.recurrence ? (occurrence ?? null) : null} defaults={{ ...defaults, day, time }} onClose={onClose} />;
}

type Scope = 'one' | 'following' | 'all';

function EventForm({ data, occurrence, defaults, onClose }: { data?: EventData; occurrence: string | null; defaults: EventDefaults; onClose: () => void }) {
  const { user, can } = useSession();
  const queryClient = useQueryClient();
  const members = useMembers().data?.members ?? [];
  const isNew = !data;
  const editable = isNew ? can('calendar.create') : data.canChange && can('calendar.edit');
  const [d, setD] = useState<Draft>(() => {
    if (data) {
      const draft = fromEvent(data);
      // Opened from one meeting of a series: show that meeting's day.
      if (occurrence) {
        const s = new Date(occurrence);
        const length = new Date(data.event.endAt).getTime() - new Date(data.event.startAt).getTime();
        const e = new Date(s.getTime() + length);
        return { ...draft, day: dayKey(s), endDay: dayKey(data.event.allDay ? addDays(e, -1) : e), start: timeKey(s), end: timeKey(e) };
      }
      return draft;
    }
    if (defaults.copy) return defaults.copy;
    const time = defaults.time ?? '11:00';
    const day = defaults.day ?? dayKey(new Date());
    return {
      title: defaults.title ?? '',
      type: defaults.type ?? 'client_meeting',
      day,
      endDay: day,
      start: time,
      end: defaults.endTime ?? plusHour(time),
      allDay: false,
      location: '',
      notes: '',
      ownerId: user?.id ?? null,
      attendees: [],
      leadId: defaults.leadId ?? null,
      leadLabel: defaults.leadId ? (defaults.leadLabel ?? null) : null,
      dealId: defaults.dealId ?? null,
      reminder: '30',
      recurrence: '',
      recurrenceUntil: '',
      recurrenceInterval: 1,
      recurrenceDays: [],
      recurrenceCount: '',
      ends: 'never',
      color: null,
      showAs: 'busy',
      visibility: 'default',
      timeZone: HOME_ZONE,
      reminders: [{ n: '30', unit: 'minutes' }],
    };
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [clashSeen, setClashSeen] = useState('');
  const [askScope, setAskScope] = useState<'save' | 'delete' | null>(null);
  const [askInvite, setAskInvite] = useState<Scope | 'none' | null>(null);
  const [pane, setPane] = useState<'details' | 'find'>('details');
  const [customOpen, setCustomOpen] = useState(false);

  const memberOptions = members
    .filter((m) => m.status === 'active' || m.userId === d.ownerId || d.attendees.includes(m.userId))
    .map((m) => ({ key: m.userId, label: m.name }));
  const typeOptions = Object.entries(t.types).map(([key, label]) => ({ key, label }));
  const { start, end } = times(d);
  const people = [d.ownerId, ...d.attendees].filter((x): x is string => Boolean(x));
  const timeError = d.day && !d.allDay && end <= start ? t.endBeforeStart : null;
  const validTimes = Boolean(d.day) && end > start;

  const busy = useQuery({
    queryKey: ['calendar-busy', start.toISOString(), end.toISOString(), people.join(','), data?.event.id],
    queryFn: () =>
      api<{ busy: BusySlot[] }>(
        `/api/calendar/busy?start=${encodeURIComponent(start.toISOString())}&end=${encodeURIComponent(end.toISOString())}&people=${people.join(',')}${data ? `&exclude=${data.event.id}` : ''}`,
      ),
    enabled: editable && validTimes && people.length > 0 && d.type !== 'leave',
  });
  const clashes = busy.data?.busy ?? [];
  const clashKey = clashes.map((b) => `${b.userId}${b.start}`).join('|');
  const mustConfirmClash = clashes.length > 0 && clashSeen !== clashKey;

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['calendar'] });
    await queryClient.invalidateQueries({ queryKey: ['calendar-event'] });
  };

  const scopeQuery = (scope: Scope) => (occurrence ? `?scope=${scope}&occurrence=${encodeURIComponent(occurrence)}` : '');
  const save = async (scope?: Scope, notifyGuests: boolean | null = null) => {
    if (timeError) return;
    // A repeating meeting asks which meetings to change.
    if (occurrence && !scope) {
      if (mustConfirmClash) {
        setClashSeen(clashKey);
        return;
      }
      setAskScope('save');
      return;
    }
    // With a clash, the first press only shows it; the button then reads "Save anyway".
    if (mustConfirmClash) {
      setClashSeen(clashKey);
      return;
    }
    // Google asks before telling guests: "Send invitations?" (Send / Don't send / Back to editing).
    if (d.attendees.length > 0 && notifyGuests === null) {
      setAskInvite(scope ?? 'none');
      return;
    }
    // Ask once for permission to show reminders as phone or desktop notifications.
    if (Number(d.reminder) && typeof Notification !== 'undefined' && Notification.permission === 'default') void Notification.requestPermission();
    setSaving(true);
    setErrors({});
    setError(null);
    try {
      const json = {
        title: d.title,
        type: d.type,
        startAt: start.toISOString(),
        endAt: end.toISOString(),
        allDay: d.allDay,
        location: d.location || null,
        notes: d.notes || null,
        ownerId: d.ownerId,
        attendees: d.attendees,
        leadId: d.leadId,
        dealId: d.dealId,
        reminders: d.reminders.map((r) => Number(r.n) * UNIT_MIN[r.unit]).filter((m) => Number.isFinite(m) && m >= 0),
        recurrence: d.recurrence || null,
        recurrenceUntil: d.recurrence && d.ends === 'on' && d.recurrenceUntil ? d.recurrenceUntil : null,
        recurrenceInterval: d.recurrenceInterval,
        recurrenceDays: d.recurrence === 'weekly' ? d.recurrenceDays : [],
        recurrenceCount: d.recurrence && d.ends === 'after' && Number(d.recurrenceCount) > 0 ? Number(d.recurrenceCount) : null,
        color: d.color,
        showAs: d.showAs,
        visibility: d.visibility,
        timeZone: d.timeZone,
      };
      const sep = (q: string) => (q ? '&' : '?');
      const scoped = scope ? scopeQuery(scope) : '';
      const n = notifyGuests ? `${sep(scoped)}notify=1` : '';
      if (data) await api(`/api/calendar/events/${data.event.id}${scoped}${n}`, { method: 'PATCH', json });
      else {
        const res = await api<{ event: { id: string } }>(`/api/calendar/events${n.replace('&', '?')}`, { method: 'POST', json });
        // Google: "Event saved" with Undo.
        toast(t.eventSaved, { actions: [{ label: t.undo, run: () => void api(`/api/calendar/events/${res.event.id}`, { method: 'DELETE' }).then(refresh) }] });
      }
      await refresh();
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.fields.length) setErrors(Object.fromEntries(err.fields.map((x) => [x.path === 'startAt' || x.path === 'endAt' ? 'end' : x.path, x.message])));
      setError(err as Error);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (scope?: Scope) => {
    if (!data) return;
    if (occurrence && !scope) {
      setAskScope('delete');
      return;
    }
    try {
      await api(`/api/calendar/events/${data.event.id}${scope ? scopeQuery(scope) : ''}`, { method: 'DELETE' });
      await refresh();
      onClose();
    } catch (err) {
      setError(err as Error);
    }
  };

  const clashText = (b: BusySlot) => {
    const what = b.kind === 'leave' ? t.onLeave : b.title ? `${t.kindOne[b.kind === 'visit' ? 'visit' : 'event']}: ${b.title}` : t.busyPrivate;
    return t.busyLine(b.name, what, rangeText(b.start, b.end));
  };

  // Invite the client on WhatsApp with an "Add to Google Calendar" link they can tap.
  const clientPhone = data?.clientPhone ?? null;
  const invite = () => {
    const when = d.allDay ? formatDay(start) : `${formatDay(start)}, ${formatRange(start.toISOString(), end.toISOString())}`;
    const link = googleCalendarLink({ title: d.title, start, end, allDay: d.allDay, location: d.location });
    const text = t.inviteText(d.title, when, d.location, link);
    window.open(`https://wa.me/${clientPhone ? clientPhone.replace(/\D/g, '') : ''}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };

  const dayDate = d.day ? new Date(`${d.day}T12:00:00`) : new Date();
  const repeatChoices = ['', 'daily', 'weekly', 'monthly', 'monthly_nth', 'yearly', 'weekdays'];
  const isCustom = d.recurrenceInterval > 1 || (d.recurrence === 'weekly' && d.recurrenceDays.length > 0) || d.ends !== 'never';
  const repeatLabel = (key: string) => repeatWords(key || null, dayDate);
  const zones = ['Asia/Kolkata', 'Asia/Dubai', 'Asia/Singapore', 'Europe/London', 'America/New_York', 'America/Los_Angeles', 'Australia/Sydney'];
  const zoneName = (z: string) => `${new Intl.DateTimeFormat('en-IN', { timeZone: z, timeZoneName: 'long' }).formatToParts(new Date()).find((x) => x.type === 'timeZoneName')?.value ?? z} (${z.split('/').pop()?.replace('_', ' ')})`;
  const guestIds = [d.ownerId, ...d.attendees].filter((x): x is string => Boolean(x));
  const responses = data?.event.responses ?? {};
  const findDay = useQuery({
    queryKey: ['calendar-busy-find', d.day, guestIds.join(',')],
    queryFn: () => api<{ busy: BusySlot[] }>(`/api/calendar/busy?start=${encodeURIComponent(zonedInstant(d.day, '00:00', d.timeZone).toISOString())}&end=${encodeURIComponent(zonedInstant(d.day, '23:59', d.timeZone).toISOString())}&people=${guestIds.join(',')}${data ? `&exclude=${data.event.id}` : ''}`),
    enabled: pane === 'find' && Boolean(d.day) && guestIds.length > 0,
  });
  const hourPct = (iso: string) => {
    const x = inZone(new Date(iso), d.timeZone);
    const [h = 0, m = 0] = x.time.split(':').map(Number);
    return x.day < d.day ? 0 : x.day > d.day ? 24 : h + m / 60;
  };

  // Google Calendar's full event page: × and the title across the top, Save at the right; event details on the
  // left with the date row, time zone, repeat and notifications; guests on the right.
  return createPortal(
    <div className="ev-page" role="dialog" aria-modal="true" aria-label={isNew ? t.newEvent : t.editEvent}>
      <form
        className="ev-form"
        id="event-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <header className="ev-top">
          <IconButton appearance="subtle" icon={CrossIcon} label={labels.common.close} onClick={onClose} />
          <input className="ev-title" aria-label={t.eventTitle} placeholder={t.addTitle} value={d.title} disabled={!editable} onChange={(e) => setD({ ...d, title: e.currentTarget.value })} />
          {editable && (
            <Button type="submit" appearance={clashes.length > 0 && clashSeen === clashKey ? 'warning' : 'primary'} isLoading={saving} isDisabled={Boolean(timeError)}>
              {clashes.length > 0 && clashSeen === clashKey ? t.saveAnyway : labels.common.save}
            </Button>
          )}
        </header>
        {errors.title && <p className="text-danger ev-err">{errors.title}</p>}
        <ErrorNotice error={error} />
        {!editable && !isNew && (
          <SectionMessage appearance="information">
            <p>{t.readOnly}</p>
          </SectionMessage>
        )}
        <fieldset className="fieldset ev-body" disabled={!editable}>
          <div className="ev-main">
            {/* Date row: start date, start time "to" end time, end date; then time zone, all day and repeat. */}
            <div className="ev-daterow">
              <input type="date" aria-label={t.date} value={d.day} onChange={(e) => setD({ ...d, day: e.currentTarget.value, endDay: d.endDay < e.currentTarget.value ? e.currentTarget.value : d.endDay })} />
              {!d.allDay && (
                <input
                  type="time"
                  aria-label={t.start}
                  value={d.start}
                  onChange={(e) => {
                    const sv = e.currentTarget.value;
                    // Moving the start keeps the meeting's length.
                    const length = zonedInstant(d.endDay || d.day, d.end, d.timeZone).getTime() - zonedInstant(d.day, d.start, d.timeZone).getTime();
                    const next = inZone(new Date(zonedInstant(d.day, sv, d.timeZone).getTime() + (length > 0 ? length : 3_600_000)), d.timeZone);
                    setD({ ...d, start: sv, end: next.time, endDay: next.day });
                  }}
                />
              )}
              <span className="ev-to">{t.to}</span>
              {!d.allDay && <input type="time" aria-label={t.end} value={d.end} onChange={(e) => setD({ ...d, end: e.currentTarget.value })} />}
              <input type="date" aria-label={t.endDate} value={d.endDay} onChange={(e) => setD({ ...d, endDay: e.currentTarget.value })} />
            </div>
            {(timeError || errors.end) && <p className="text-danger ev-err">{timeError ?? errors.end}</p>}
            <div className="ev-row">
              <Checkbox label={t.allDay} isChecked={d.allDay} onChange={(e) => setD({ ...d, allDay: e.currentTarget.checked, endDay: d.endDay < d.day ? d.day : d.endDay })} />
              <label className="ev-inline">
                <span className="visually-hidden">{t.timeZoneLabel}</span>
                <select value={d.timeZone} onChange={(e) => setD({ ...d, timeZone: e.currentTarget.value })}>
                  {zones.map((z) => (
                    <option key={z} value={z}>{zoneName(z)}</option>
                  ))}
                </select>
              </label>
              <label className="ev-inline">
                <span className="visually-hidden">{t.repeat}</span>
                <select
                  value={isCustom ? 'custom' : d.recurrence}
                  onChange={(e) => {
                    const v = e.currentTarget.value;
                    if (v === 'custom') {
                      setD({ ...d, recurrence: d.recurrence || 'weekly' });
                      setCustomOpen(true);
                    } else setD({ ...d, recurrence: v, recurrenceInterval: 1, recurrenceDays: [], ends: 'never', recurrenceCount: '', recurrenceUntil: '' });
                  }}
                >
                  {repeatChoices.map((k) => (
                    <option key={k} value={k}>{repeatLabel(k)}</option>
                  ))}
                  <option value="custom">{isCustom ? t.customRepeat(d.recurrenceInterval, d.recurrence) : t.custom}</option>
                </select>
              </label>
            </div>
            {customOpen && (
              <section className="ev-custom" aria-label={t.custom}>
                <div className="ev-row">
                  <span>{t.repeatEvery}</span>
                  <input type="number" min={1} max={99} aria-label={t.repeatEvery} value={d.recurrenceInterval} onChange={(e) => setD({ ...d, recurrenceInterval: Math.max(1, Math.min(99, Number(e.currentTarget.value) || 1)) })} />
                  <select aria-label={t.unit} value={d.recurrence === 'monthly_nth' ? 'monthly' : d.recurrence === 'weekdays' ? 'daily' : d.recurrence} onChange={(e) => setD({ ...d, recurrence: e.currentTarget.value })}>
                    {(['daily', 'weekly', 'monthly', 'yearly'] as const).map((u) => (
                      <option key={u} value={u}>{t.units[u]}</option>
                    ))}
                  </select>
                </div>
                {d.recurrence === 'weekly' && (
                  <div className="ev-row" role="group" aria-label={t.repeatOn}>
                    <span>{t.repeatOn}</span>
                    {[1, 2, 3, 4, 5, 6, 0].map((wd) => {
                      const on = d.recurrenceDays.includes(wd) || (!d.recurrenceDays.length && dayDate.getDay() === wd);
                      return (
                        <button key={wd} type="button" aria-pressed={on} className={on ? 'ev-wd is-on' : 'ev-wd'} onClick={() => {
                          const base = d.recurrenceDays.length ? d.recurrenceDays : [dayDate.getDay()];
                          const next = on ? base.filter((x) => x !== wd) : [...base, wd];
                          setD({ ...d, recurrenceDays: next.length ? next : base });
                        }}>
                          {t.weekdayLetters[wd]}
                        </button>
                      );
                    })}
                  </div>
                )}
                <div className="ev-ends" role="radiogroup" aria-label={t.ends}>
                  <span>{t.ends}</span>
                  <label><input type="radio" checked={d.ends === 'never'} onChange={() => setD({ ...d, ends: 'never' })} /> {t.never}</label>
                  <label><input type="radio" checked={d.ends === 'on'} onChange={() => setD({ ...d, ends: 'on' })} /> {t.on} <input type="date" aria-label={t.repeatUntil} disabled={d.ends !== 'on'} value={d.recurrenceUntil} onChange={(e) => setD({ ...d, recurrenceUntil: e.currentTarget.value })} /></label>
                  <label><input type="radio" checked={d.ends === 'after'} onChange={() => setD({ ...d, ends: 'after' })} /> {t.after} <input type="number" min={1} max={730} aria-label={t.occurrences} disabled={d.ends !== 'after'} value={d.recurrenceCount} onChange={(e) => setD({ ...d, recurrenceCount: e.currentTarget.value })} /> {t.occurrences}</label>
                </div>
                {errors.recurrenceUntil && <p className="text-danger">{errors.recurrenceUntil}</p>}
                <div><Button onClick={() => setCustomOpen(false)}>{t.done}</Button></div>
              </section>
            )}
            <div className="seg ev-tabs" role="tablist">
              {(['details', 'find'] as const).map((k) => (
                <button key={k} type="button" role="tab" aria-selected={pane === k} className={pane === k ? 'is-on' : undefined} onClick={() => setPane(k)}>
                  {t.panes[k]}
                </button>
              ))}
            </div>
            {pane === 'find' ? (
              <div className="ev-find" aria-label={t.panes.find}>
                {guestIds.map((id) => {
                  const m = members.find((x) => x.userId === id);
                  const slots = (findDay.data?.busy ?? []).filter((b) => b.userId === id);
                  return (
                    <div key={id} className="ev-find-row">
                      <span className="ev-find-name">{m?.name ?? id}</span>
                      <span className="ev-find-track">
                        {slots.map((b, i) => (
                          <span key={i} className={`ev-find-busy ev-h-${Math.floor(hourPct(b.start))} ev-w-${Math.max(1, Math.ceil(hourPct(b.end) - hourPct(b.start)))}`} title={clashText(b)} />
                        ))}
                        <span className={`ev-find-new ev-h-${Math.floor(hourPct(start.toISOString()))} ev-w-${Math.max(1, Math.ceil(hourPct(end.toISOString()) - hourPct(start.toISOString())))}`} />
                      </span>
                    </div>
                  );
                })}
                <p className="muted">{t.findHint}</p>
              </div>
            ) : (
              <>
                {clashes.length > 0 && (
                  <SectionMessage appearance="warning" title={t.busyTitle}>
                    <ul className="plain-list">
                      {clashes.map((b, i) => (
                        <li key={`${b.userId}-${i}`}>{clashText(b)}</li>
                      ))}
                    </ul>
                  </SectionMessage>
                )}
                <SelectField id="ev-type" label={t.type} options={typeOptions} value={d.type} onChange={(type) => setD({ ...d, type: type ?? 'client_meeting', allDay: type === 'leave' ? true : d.allDay })} />
                <div className="field">
                  <label htmlFor="ev-client" className="field-legend">{t.client}</label>
                  <AsyncSelect
                    inputId="ev-client"
                    cacheOptions
                    defaultOptions
                    isClearable
                    placeholder={t.clientPlaceholder}
                    loadOptions={async (input: string) => {
                      const res = await api<{ leads: Array<{ id: string; name: string; phone: string; locality: string | null }> }>(`/api/leads?pageSize=20&q=${encodeURIComponent(input)}`);
                      return res.leads.map((x) => ({ value: x.id, label: [x.name, formatPhone(x.phone), x.locality].filter(Boolean).join(' · ') }));
                    }}
                    value={d.leadId ? { value: d.leadId, label: d.leadLabel ?? '…' } : null}
                    onChange={(o) => {
                      const opt = o as { value: string; label: string } | null;
                      setD({ ...d, leadId: opt?.value ?? null, leadLabel: opt?.label ?? null });
                    }}
                    menuPosition="fixed"
                    menuPortalTarget={document.body}
                    classNamePrefix="modal-select"
                  />
                </div>
                <TextField id="ev-location" label={t.location} value={d.location} onChange={(location) => setD({ ...d, location })} />
                {/* Notifications: one row each, number and unit, with Add notification (Google). */}
                <div className="field">
                  <span className="field-legend">{t.notifications}</span>
                  {d.reminders.map((r, i) => (
                    <div key={i} className="ev-row">
                      <input type="number" min={0} aria-label={t.notifications} value={r.n} onChange={(e) => setD({ ...d, reminders: d.reminders.map((x, j) => (j === i ? { ...x, n: e.currentTarget.value } : x)) })} />
                      <select aria-label={t.unit} value={r.unit} onChange={(e) => setD({ ...d, reminders: d.reminders.map((x, j) => (j === i ? { ...x, unit: e.currentTarget.value as typeof r.unit } : x)) })}>
                        {(['minutes', 'hours', 'days', 'weeks'] as const).map((u) => (
                          <option key={u} value={u}>{t.reminderUnits[u]}</option>
                        ))}
                      </select>
                      <span className="muted">{t.before}</span>
                      <IconButton appearance="subtle" spacing="compact" icon={CrossIcon} label={t.removeNotification} onClick={() => setD({ ...d, reminders: d.reminders.filter((_, j) => j !== i) })} />
                    </div>
                  ))}
                  {d.reminders.length < 5 && (
                    <div>
                      <Button appearance="subtle" onClick={() => setD({ ...d, reminders: [...d.reminders, { n: '10', unit: 'minutes' }] })}>{t.addNotification}</Button>
                    </div>
                  )}
                </div>
                <div className="ev-row ev-meta">
                  <SelectField id="ev-owner" label={t.organiser} options={memberOptions} value={d.ownerId} onChange={(ownerId) => setD({ ...d, ownerId, attendees: d.attendees.filter((a) => a !== ownerId) })} />
                  <label className="field">
                    <span className="field-legend">{t.showAs}</span>
                    <select value={d.showAs} onChange={(e) => setD({ ...d, showAs: e.currentTarget.value as 'busy' | 'free' })}>
                      <option value="busy">{t.busyWord}</option>
                      <option value="free">{t.freeWord}</option>
                    </select>
                  </label>
                  <label className="field">
                    <span className="field-legend">{t.visibility}</span>
                    <select value={d.visibility} onChange={(e) => setD({ ...d, visibility: e.currentTarget.value as Draft['visibility'] })}>
                      {(['default', 'public', 'private'] as const).map((v) => (
                        <option key={v} value={v}>{t.visibilities[v]}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="field">
                  <span className="field-legend">{t.colour}</span>
                  <div className="ev-colors" role="radiogroup" aria-label={t.colour}>
                    <button type="button" role="radio" aria-checked={!d.color} aria-label={t.defaultColour} className={!d.color ? 'ev-swatch is-default is-on' : 'ev-swatch is-default'} onClick={() => setD({ ...d, color: null })} />
                    {EVENT_COLORS.map((c) => (
                      <button key={c} type="button" role="radio" aria-checked={d.color === c} aria-label={t.colours[c]} title={t.colours[c]} className={`ev-swatch cal-color-${c}${d.color === c ? ' is-on' : ''}`} onClick={() => setD({ ...d, color: c })} />
                    ))}
                  </div>
                </div>
                <TextAreaField id="ev-notes" label={t.description} value={d.notes} onChange={(notes) => setD({ ...d, notes })} />
                {data?.dealName && d.dealId && (
                  <p className="muted">
                    {`${t.deal}: `}
                    <Link to={`/app/pipeline/${d.dealId}`}>{data.dealName}</Link>
                  </p>
                )}
              </>
            )}
          </div>
          <aside className="ev-side">
            <h2 className="ev-side-title">{t.guests}</h2>
            <MultiSelectField id="ev-attendees" label={t.addGuests} options={memberOptions.filter((m) => m.key !== d.ownerId)} value={d.attendees} onChange={(attendees) => setD({ ...d, attendees })} />
            <p className="muted">{t.guestCount(guestIds.length, guestIds.filter((g) => g === d.ownerId || responses[g] === 'yes').length)}</p>
            <ul className="ev-guests">
              {guestIds.map((g) => {
                const m = members.find((x) => x.userId === g);
                const ans = g === d.ownerId ? 'yes' : responses[g];
                return (
                  <li key={g}>
                    <span className={`gc-rsvp-badge${ans ? ` is-${ans}` : ''}`}>
                      <span className="ev-avatar">{(m?.name ?? '?').split(' ').map((x) => x[0]).join('').slice(0, 2)}</span>
                    </span>
                    <span>
                      {m?.name ?? g}
                      <span className="muted">{g === d.ownerId ? ` · ${t.organiser}` : ans ? ` · ${t.answers[ans]}` : ` · ${t.awaiting}`}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
            {!isNew && (d.leadId || d.dealId) && <Button onClick={invite}>{t.inviteClient}</Button>}
            {!isNew && editable && can('calendar.delete') && (
              <Button appearance={confirmDelete ? 'danger' : 'subtle'} onClick={() => (confirmDelete || occurrence ? void remove() : setConfirmDelete(true))}>
                {confirmDelete ? t.deleteConfirm : labels.common.delete}
              </Button>
            )}
          </aside>
        </fieldset>
      </form>
      {askInvite && (
        <ModalDialog onClose={() => setAskInvite(null)} width="small">
          <ModalHeader>
            <ModalTitle>{t.sendInvites}</ModalTitle>
          </ModalHeader>
          <ModalBody>
            <p>{t.sendInvitesBody}</p>
          </ModalBody>
          <ModalFooter>
            <Button appearance="subtle" onClick={() => setAskInvite(null)}>{t.backToEditing}</Button>
            <Button onClick={() => { const sc = askInvite; setAskInvite(null); void save(sc === 'none' ? undefined : sc, false); }}>{t.dontSend}</Button>
            <Button appearance="primary" onClick={() => { const sc = askInvite; setAskInvite(null); void save(sc === 'none' ? undefined : sc, true); }}>{t.send}</Button>
          </ModalFooter>
        </ModalDialog>
      )}
      {askScope && (
        <ModalDialog onClose={() => setAskScope(null)} width="small">
          <ModalHeader>
            <ModalTitle>{askScope === 'save' ? t.scopeSaveTitle : t.scopeDeleteTitle}</ModalTitle>
          </ModalHeader>
          <ModalBody>
            <div className="scope-choices">
              {(['one', 'following', 'all'] as const).map((scope) => (
                <Button
                  key={scope}
                  appearance={askScope === 'delete' && scope !== 'one' ? 'danger' : 'default'}
                  shouldFitContainer
                  onClick={() => {
                    setAskScope(null);
                    void (askScope === 'save' ? save(scope) : remove(scope));
                  }}
                >
                  {t.scopes[scope]}
                </Button>
              ))}
            </div>
          </ModalBody>
          <ModalFooter>
            <Button appearance="subtle" onClick={() => setAskScope(null)}>{labels.common.cancel}</Button>
          </ModalFooter>
        </ModalDialog>
      )}
    </div>,
    document.body,
  );
}

function rangeText(start: string, end: string) {
  const s = new Date(start);
  const e = new Date(end);
  const multi = dayKey(s) !== dayKey(new Date(e.getTime() - 1));
  return multi ? `${formatShortDay(s)} – ${formatShortDay(new Date(e.getTime() - 1))}` : formatRange(start, end);
}
