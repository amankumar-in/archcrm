import Button from '../../ui/Button';
import { Checkbox } from '@atlaskit/checkbox';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import SectionMessage from '@atlaskit/section-message';
import { AsyncSelect } from '@atlaskit/select';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { ErrorNotice, Loading, useConfirm } from '../../components/common';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import Textfield from '@atlaskit/textfield';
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
import { useMembers } from '../../lib/leads';
import { PersonField } from '../../components/People';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { DayPick, TimePick } from '../../components/DayPick';
import { useGuestSearch, type GuestOption } from './useGuestSearch';
import { TextSelect } from '../../components/TextSelect';
import { ClientSearch, type ClientChoice } from '../visits/ClientSearch';
import { toast } from '../../components/Toast';
import { EVENT_COLORS, inZone, zonedInstant } from '../../lib/calendar';
import { CrossIcon } from '../../ui/icons';
import { ChevronLeftIcon } from '../../ui/icons';
import { ChevronRightIcon } from '../../ui/icons';
import { IconButton } from '../../ui/Button';
import { createPortal } from 'react-dom';

const t = labels.calendar;

export interface EventDefaults {
  day?: string;
  time?: string;
  leadId?: string | null;
  dealId?: string | null;
  projectId?: string | null;
  title?: string;
  /** The name of the lead, deal or project above, when the page that opened this knows it. */
  clientLabel?: string;
  /** People in Contacts to put on the meeting. */
  guests?: Array<{ id: string; name: string }>;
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
  projectName?: string | null;
  clientPhone: string | null;
  canChange: boolean;
  guestContacts?: Array<{ id: string; name: string; phone: string | null; email: string | null }>;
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
  /** The name on the lead, deal or project the meeting is linked to. */
  clientLabel: string | null;
  dealId: string | null;
  projectId: string | null;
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
  guestContacts: Array<{ id: string; name: string }>;
  noClientReminder: boolean;
}

const UNIT_MIN = { minutes: 1, hours: 60, days: 1440, weeks: 10080 } as const;
const toReminder = (m: number): { n: string; unit: 'minutes' | 'hours' | 'days' | 'weeks' } =>
  m && m % 10080 === 0 ? { n: String(m / 10080), unit: 'weeks' } : m && m % 1440 === 0 ? { n: String(m / 1440), unit: 'days' } : m && m % 60 === 0 ? { n: String(m / 60), unit: 'hours' } : { n: String(m), unit: 'minutes' };
const HOME_ZONE = 'Asia/Kolkata';
/** Every time zone the browser knows, India first (Google's searchable list). */
const ZONES = (() => {
  const all = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.('timeZone') ?? ['Asia/Kolkata', 'Asia/Dubai', 'Asia/Singapore', 'Europe/London', 'America/New_York'];
  return ['Asia/Kolkata', ...all.filter((z) => z !== 'Asia/Kolkata' && z !== 'Asia/Calcutta')];
})();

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
    clientLabel: data.leadName ?? data.dealName ?? data.projectName ?? null,
    dealId: e.dealId,
    projectId: e.projectId ?? null,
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
    guestContacts: (data.guestContacts ?? []).map((g) => ({ id: g.id, name: g.name })),
    noClientReminder: Boolean(e.noClientReminder),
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
    // Always edit the meeting as it is now: a drag or another person may have changed it since it was last opened.
    // Without this the editor could show (and save back) an old time (calendar review 4, data loss).
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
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
  const waiting = source ? existing.isPending || !existing.isFetchedAfterMount : !defaults?.time && dayBusy.isPending && Boolean(user);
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
  const findGuests = useGuestSearch();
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
      clientLabel: defaults.clientLabel ?? null,
      dealId: defaults.dealId ?? null,
      projectId: defaults.projectId ?? null,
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
      guestContacts: defaults.guests ?? [],
      noClientReminder: false,
    };
  });
  // Google asks before throwing away edits ("Discard unsaved changes?"); × used to drop them silently.
  const [initialDraft] = useState(d);
  const [askConfirm, confirmDialog] = useConfirm();
  const tryClose = async () => {
    if (editable && JSON.stringify(d) !== JSON.stringify(initialDraft) && !(await askConfirm({ title: t.discardTitle, body: t.discardBody, action: t.discard, danger: true }))) return;
    onClose();
  };
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [clashSeen, setClashSeen] = useState('');
  const [askScope, setAskScope] = useState<'save' | 'delete' | null>(null);
  const [askInvite, setAskInvite] = useState<Scope | 'none' | null>(null);
  const [pane, setPane] = useState<'details' | 'find'>('details');
  const [moreOptions, setMoreOptions] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [customBackup, setCustomBackup] = useState<Draft | null>(null);
  const [findDayOffset, setFindDayOffset] = useState(0);

  // The client is the person behind the linked lead, deal or project, else the first person from Contacts on it.
  const linked = d.projectId ? (['projectId', d.projectId, `/app/projects/${d.projectId}`] as const) : d.dealId ? (['dealId', d.dealId, `/app/pipeline/${d.dealId}`] as const) : d.leadId ? (['leadId', d.leadId, `/app/leads/${d.leadId}`] as const) : null;
  const named = useQuery({
    queryKey: ['visit-client', linked?.[0], linked?.[1]],
    queryFn: () => api<{ clients: ClientChoice[] }>(`/api/site-visits/clients?${linked![0]}=${linked![1]}`),
    enabled: Boolean(linked) && !d.clientLabel,
  });
  const person = linked ? d.guestContacts.find((g) => g.name === d.clientLabel) : d.guestContacts[0];
  const clientName = linked ? (d.clientLabel ?? named.data?.clients[0]?.name ?? '…') : person?.name;
  const client: ClientChoice | undefined = clientName ? { name: clientName, contactId: person?.id } : undefined;
  const pickClient = (next: ClientChoice | undefined) => {
    const work = next?.works?.[0] ?? next;
    const others = d.guestContacts.filter((g) => g.id !== person?.id && g.id !== next?.contactId);
    setD({
      ...d,
      projectId: work?.projectId ?? null,
      dealId: work?.dealId ?? null,
      leadId: work?.leadId ?? null,
      clientLabel: next?.name ?? null,
      guestContacts: next?.contactId ? [{ id: next.contactId, name: next.name }, ...others] : others,
    });
  };

  // A call you promised is a task, not a meeting; one saved earlier as a call still says so.
  const typeOptions = Object.entries(t.types).filter(([key]) => key !== 'call' || d.type === 'call').map(([key, label]) => ({ key, label }));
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
        projectId: d.projectId,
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
        guestContacts: d.guestContacts.map((g) => g.id),
        noClientReminder: d.noClientReminder,
      };
      const sep = (q: string) => (q ? '&' : '?');
      const scoped = scope ? scopeQuery(scope) : '';
      const n = notifyGuests ? `${sep(scoped)}notify=1` : '';
      if (data) {
        await api(`/api/calendar/events/${data.event.id}${scoped}${n}`, { method: 'PATCH', json });
        toast(t.eventSaved);
      }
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
  const zoneName = (z: string) => `${new Intl.DateTimeFormat('en-IN', { timeZone: z, timeZoneName: 'long' }).formatToParts(new Date()).find((x) => x.type === 'timeZoneName')?.value ?? z} (${z.split('/').pop()?.replace('_', ' ')})`;
  const guestIds = [d.ownerId, ...d.attendees].filter((x): x is string => Boolean(x));
  const responses = data?.event.responses ?? {};
  const findDay = (() => {
    const x = new Date(`${d.day}T12:00:00`);
    x.setDate(x.getDate() + findDayOffset);
    return dayKey(x);
  })();
  const findQ = useQuery({
    queryKey: ['calendar-busy-find', findDay, d.timeZone, guestIds.join(',')],
    queryFn: () => api<{ busy: BusySlot[] }>(`/api/calendar/busy?start=${encodeURIComponent(zonedInstant(findDay, '00:00', d.timeZone).toISOString())}&end=${encodeURIComponent(zonedInstant(findDay, '23:59', d.timeZone).toISOString())}&people=${guestIds.join(',')}${data ? `&exclude=${data.event.id}` : ''}`),
    enabled: pane === 'find' && Boolean(d.day) && guestIds.length > 0,
  });
  /** Row in the 7 AM to 9 PM grid (2 is 7:00), clamped to the grid. */
  const slotRow = (iso: string) => {
    const x = inZone(new Date(iso), d.timeZone);
    if (x.day < findDay) return 2;
    if (x.day > findDay) return 58;
    const [hh = 0, mm = 0] = x.time.split(':').map(Number);
    return Math.max(2, Math.min(58, (hh - 7) * 4 + Math.floor(mm / 15) + 2));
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
          <IconButton appearance="subtle" icon={CrossIcon} label={labels.common.close} onClick={() => void tryClose()} />
          {confirmDialog}
          <input className="ev-title" aria-label={t.eventTitle} placeholder={t.addTitle} value={d.title} disabled={!editable} onChange={(e) => setD({ ...d, title: e.currentTarget.value })} />
          {!isNew && editable && can('calendar.delete') && (
            <Button appearance={confirmDelete ? 'danger' : 'subtle'} onClick={() => (confirmDelete || occurrence ? void remove() : setConfirmDelete(true))}>
              {confirmDelete ? t.deleteConfirm : labels.common.delete}
            </Button>
          )}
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
            {/* Google's date line, each part pressed to change it: the day, from, to, and the last day when there is one. */}
            <div className="ev-when">
              <DayPick id="ev-day" label={t.startDate} value={d.day} onChange={(v) => setD({ ...d, day: v, endDay: d.endDay < v || d.endDay === d.day ? v : d.endDay })} />
              {!d.allDay && (
                <>
                  <TimePick
                    quarters
                    label={t.start}
                    value={d.start}
                    onChange={(sv) => {
                      // Moving the start keeps the meeting's length.
                      const length = zonedInstant(d.endDay || d.day, d.end, d.timeZone).getTime() - zonedInstant(d.day, d.start, d.timeZone).getTime();
                      const next = inZone(new Date(zonedInstant(d.day, sv, d.timeZone).getTime() + (length > 0 ? length : 3_600_000)), d.timeZone);
                      setD({ ...d, start: sv, end: next.time, endDay: next.day });
                    }}
                  />
                  <span className="muted">{t.to}</span>
                  <TimePick quarters label={t.end} value={d.end} onChange={(v) => setD({ ...d, end: v })} />
                </>
              )}
              {(d.allDay || d.endDay !== d.day) && (
                <>
                  {d.allDay && <span className="muted">{t.to}</span>}
                  <DayPick id="ev-end-day" label={t.endDate} value={d.endDay} min={d.day} onChange={(v) => setD({ ...d, endDay: v })} />
                </>
              )}
              <Checkbox label={t.allDay} isChecked={d.allDay} onChange={(e) => setD({ ...d, allDay: e.currentTarget.checked, endDay: d.endDay < d.day ? d.day : d.endDay })} />
            </div>
            {(timeError || errors.end) && <p className="text-danger ev-err">{timeError ?? errors.end}</p>}
            <div className="ev-optrow">
              <TextSelect
                label={t.repeat}
                options={[...repeatChoices.map((k) => ({ key: k || 'none', label: repeatLabel(k) })), { key: 'custom', label: isCustom ? t.customRepeat(d.recurrenceInterval, d.recurrence) : t.custom }]}
                value={isCustom ? 'custom' : d.recurrence || 'none'}
                onChange={(v) => {
                  if (v === 'custom') {
                    const until = new Date(`${d.day}T12:00:00`);
                    until.setMonth(until.getMonth() + 3);
                    setD({ ...d, recurrence: d.recurrence || 'weekly', recurrenceUntil: d.recurrenceUntil || dayKey(until), recurrenceCount: d.recurrenceCount || '13' });
                    setCustomBackup(d);
                    setCustomOpen(true);
                  } else setD({ ...d, recurrence: v === 'none' || !v ? '' : v, recurrenceInterval: 1, recurrenceDays: [], ends: 'never', recurrenceCount: '', recurrenceUntil: '' });
                }}
              />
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
                  <label><input type="radio" checked={d.ends === 'on'} onChange={() => setD({ ...d, ends: 'on' })} /> {t.on} <DayPick label={t.repeatUntil} disabled={d.ends !== 'on'} value={d.recurrenceUntil} empty={labels.when.pick} min={d.day} onChange={(v) => setD({ ...d, recurrenceUntil: v })} /></label>
                  <label><input type="radio" checked={d.ends === 'after'} onChange={() => setD({ ...d, ends: 'after' })} /> {t.after} <input type="number" min={1} max={730} aria-label={t.occurrences} disabled={d.ends !== 'after'} value={d.recurrenceCount} onChange={(e) => setD({ ...d, recurrenceCount: e.currentTarget.value })} /> {t.occurrences}</label>
                </div>
                {errors.recurrenceUntil && <p className="text-danger">{errors.recurrenceUntil}</p>}
                <div className="quick-actions">
                  <Button appearance="subtle" onClick={() => { if (customBackup) setD(customBackup); setCustomOpen(false); }}>{labels.common.cancel}</Button>
                  <Button appearance="primary" onClick={() => setCustomOpen(false)}>{t.done}</Button>
                </div>
              </section>
            )}
            <div className="chips" role="tablist">
              {(['details', 'find'] as const).map((k) => (
                <button key={k} type="button" role="tab" aria-selected={pane === k} className={pane === k ? 'chip is-on' : 'chip'} onClick={() => setPane(k)}>
                  {t.panes[k]}
                </button>
              ))}
            </div>
            {pane === 'find' ? (
              <div className="ev-find" aria-label={t.panes.find}>
                {/* Google's Find a time: the day as a grid, one column per guest, busy time in grey and this meeting in
                    blue; click a free slot to move the meeting there. */}
                <div className="ev-find-nav">
                  <IconButton appearance="subtle" icon={ChevronLeftIcon} label={t.previous} onClick={() => setFindDayOffset(findDayOffset - 1)} />
                  <strong>{formatDay(new Date(`${findDay}T12:00:00`))}</strong>
                  <IconButton appearance="subtle" icon={ChevronRightIcon} label={t.next} onClick={() => setFindDayOffset(findDayOffset + 1)} />
                </div>
                <div className={`ev-findgrid ev-findcols-${Math.min(guestIds.length, 8)}`}>
                  <span className="ev-findcorner" />
                  {guestIds.map((id) => (
                    <span key={`h${id}`} className="ev-findhead">{members.find((x) => x.userId === id)?.name ?? id}</span>
                  ))}
                  {Array.from({ length: 14 }, (_, hr) => (
                    <span key={`g${hr}`} className={`ev-findhour ev-fr-${hr * 4 + 3}`}>{`${(hr + 7) % 12 || 12} ${hr + 7 < 12 ? 'AM' : 'PM'}`}</span>
                  ))}
                  {guestIds.map((id, ci) => (
                    <div key={`c${id}`} className={`ev-findcol ev-fc-${ci + 2}`}>
                      {Array.from({ length: 56 }, (_, slot) => (
                        <button
                          key={slot}
                          type="button"
                          className={`ev-findslot ev-fr-${slot + 2}`}
                          aria-label={t.pickSlot(`${Math.floor(slot / 4) + 7}:${String((slot % 4) * 15).padStart(2, '0')}`)}
                          onClick={() => {
                            const h0 = Math.floor(slot / 4) + 7;
                            const m0 = (slot % 4) * 15;
                            const startTime = `${String(h0).padStart(2, '0')}:${String(m0).padStart(2, '0')}`;
                            const length = zonedInstant(d.endDay || d.day, d.end, d.timeZone).getTime() - zonedInstant(d.day, d.start, d.timeZone).getTime();
                            const next = inZone(new Date(zonedInstant(findDay, startTime, d.timeZone).getTime() + (length > 0 ? length : 3_600_000)), d.timeZone);
                            setD({ ...d, day: findDay, start: startTime, end: next.time, endDay: next.day });
                            setFindDayOffset(0);
                          }}
                        />
                      ))}
                      {(findQ.data?.busy ?? [])
                        .filter((x) => x.userId === id)
                        .map((x, i) => {
                          const [r0, r1] = [slotRow(x.start), slotRow(x.end)];
                          return r1 > r0 ? <span key={i} className={`ev-findbusy ev-fr-${r0} ev-fs-${r1 - r0}`} title={clashText(x)} /> : null;
                        })}
                      {findDay === d.day && slotRow(start.toISOString()) < slotRow(end.toISOString()) && <span className={`ev-findnew ev-fr-${slotRow(start.toISOString())} ev-fs-${slotRow(end.toISOString()) - slotRow(start.toISOString())}`} />}
                    </div>
                  ))}
                </div>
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
                <ClientSearch optional chosen={client} to={linked?.[2] ?? (person && `/app/contacts/${person.id}`)} onPick={pickClient} />
                <TextField id="ev-location" label={t.location} value={d.location} onChange={(location) => setD({ ...d, location })} />
                <TextAreaField id="ev-notes" label={t.description} value={d.notes} onChange={(notes) => setD({ ...d, notes })} />
                {/* What, who, when and where are above. The rest is for the odd meeting. */}
                {!moreOptions ? (
                  <div>
                    <Button appearance="subtle" onClick={() => setMoreOptions(true)}>{t.moreOptions}</Button>
                  </div>
                ) : (
                  <>
                    <div>
                      <TextSelect label={t.timeZoneLabel} options={ZONES.map((z) => ({ key: z, label: zoneName(z) }))} value={d.timeZone} onChange={(v) => setD({ ...d, timeZone: v })} />
                    </div>
                    {/* Notifications: one row each, number and unit, with Add notification (Google). */}
                    <div className="field">
                      <span className="field-legend">{t.notifications}</span>
                      {d.reminders.map((r, i) => (
                        <div key={i} className="ev-row">
                          <span className="ev-num">
                            <Textfield isCompact type="number" min={0} aria-label={t.notifications} value={r.n} onChange={(e) => setD({ ...d, reminders: d.reminders.map((x, j) => (j === i ? { ...x, n: e.currentTarget.value } : x)) })} />
                          </span>
                          <span className="ev-unit">
                            <SelectField id={`ev-unit-${i}`} label={t.unit} hideLabel options={(['minutes', 'hours', 'days', 'weeks'] as const).map((u) => ({ key: u, label: t.reminderUnits[u] }))} value={r.unit} onChange={(v) => v && setD({ ...d, reminders: d.reminders.map((x, j) => (j === i ? { ...x, unit: v as typeof r.unit } : x)) })} />
                          </span>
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
                    <div className="ev-meta">
                      <PersonField id="ev-owner" label={t.organiser} value={d.ownerId} onChange={(ownerId) => setD({ ...d, ownerId, attendees: d.attendees.filter((x) => x !== ownerId) })} />
                      <SelectField id="ev-showas" label={t.showAs} options={[{ key: 'busy', label: t.busyWord }, { key: 'free', label: t.freeWord }]} value={d.showAs} onChange={(v) => v && setD({ ...d, showAs: v as 'busy' | 'free' })} />
                      <SelectField id="ev-vis" label={t.visibility} options={(['default', 'public', 'private'] as const).map((v) => ({ key: v, label: t.visibilities[v] }))} value={d.visibility} onChange={(v) => v && setD({ ...d, visibility: v as Draft['visibility'] })} />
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
                  </>
                )}
              </>
            )}
          </div>
          <aside className="ev-side">
            {d.type === 'client_meeting' && (d.leadId || d.dealId) && (
              <Checkbox label={labels.clientReminders.optOut} isChecked={d.noClientReminder} onChange={(e) => setD({ ...d, noClientReminder: e.currentTarget.checked })} />
            )}
            <h2 className="ev-side-title">{t.guests}</h2>
            <div className="field">
              <label htmlFor="ev-guest-add" className="field-legend">{t.addGuests}</label>
              <AsyncSelect className="is-search"
                inputId="ev-guest-add"
                cacheOptions
                defaultOptions
                placeholder={t.guestSearch}
                value={null}
                loadOptions={(input: string) => findGuests(input, { users: [d.ownerId, ...d.attendees].filter((x): x is string => Boolean(x)), contacts: d.guestContacts.map((g) => g.id) })}
                onChange={(o) => {
                  const v = o as GuestOption | null;
                  if (v?.team) setD({ ...d, attendees: [...d.attendees, v.value] });
                  else if (v) setD({ ...d, guestContacts: [...d.guestContacts, { id: v.value, name: v.name }] });
                }}
                menuPosition="fixed"
                menuPortalTarget={document.body}
                classNamePrefix="modal-select"
              />
            </div>
            <p className="muted">{t.guestCount(guestIds.length + d.guestContacts.length - (person ? 1 : 0), guestIds.filter((g) => g === d.ownerId || responses[g] === 'yes').length)}</p>
            <ul className="ev-guests">
              {guestIds.map((g) => {
                const m = members.find((x) => x.userId === g);
                const ans = g === d.ownerId ? 'yes' : responses[g];
                return (
                  <li key={g}>
                    <span className={`gc-rsvp-badge${ans ? ` is-${ans}` : ''}`}>
                      <span className="ev-avatar">{(m?.name ?? '?').split(' ').map((x) => x[0]).join('').slice(0, 2)}</span>
                    </span>
                    <span className="ev-guest-name">
                      {m?.name ?? g}
                      <span className="muted">{g === d.ownerId ? t.organiser : ans ? t.answers[ans] : t.awaiting}</span>
                    </span>
                    {g !== d.ownerId && editable && <IconButton appearance="subtle" spacing="compact" icon={CrossIcon} label={t.removeGuest(m?.name ?? '')} onClick={() => setD({ ...d, attendees: d.attendees.filter((x) => x !== g) })} />}
                  </li>
                );
              })}
              {d.guestContacts.filter((g) => g.id !== person?.id).map((g) => (
                <li key={g.id}>
                  <span className="ev-avatar is-contact">{g.name.split(' ').map((x) => x[0]).join('').slice(0, 2)}</span>
                  <span className="ev-guest-name">
                    <Link to={`/app/contacts/${g.id}`}>{g.name}</Link>
                    <span className="muted">{t.contactWord}</span>
                  </span>
                  {editable && <IconButton appearance="subtle" spacing="compact" icon={CrossIcon} label={t.removeGuest(g.name)} onClick={() => setD({ ...d, guestContacts: d.guestContacts.filter((x) => x.id !== g.id) })} />}
                </li>
              ))}
            </ul>
            {!isNew && (d.leadId || d.dealId) && <Button onClick={invite}>{t.inviteClient}</Button>}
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
