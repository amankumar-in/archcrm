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
  combine,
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
}

const plusHour = (time: string) => {
  const [h = 0, m = 0] = time.split(':').map(Number);
  return `${String(Math.min(h + 1, 23)).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

function fromEvent(data: EventData): Draft {
  const e = data.event;
  const s = new Date(e.startAt);
  const en = new Date(e.endAt);
  // All-day events end at midnight after the last day.
  const lastDay = e.allDay ? addDays(en, -1) : en;
  return {
    title: e.title,
    type: e.type,
    day: dayKey(s),
    endDay: dayKey(lastDay),
    start: timeKey(s),
    end: timeKey(en),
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
  };
}

function times(d: Draft) {
  if (d.allDay) {
    const start = parseDay(d.day);
    const last = parseDay(d.endDay && d.endDay >= d.day ? d.endDay : d.day);
    return { start, end: addDays(last, 1) };
  }
  return { start: combine(d.day, d.start), end: combine(d.day, d.end) };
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
    };
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [clashSeen, setClashSeen] = useState('');
  const [askScope, setAskScope] = useState<'save' | 'delete' | null>(null);

  const memberOptions = members
    .filter((m) => m.status === 'active' || m.userId === d.ownerId || d.attendees.includes(m.userId))
    .map((m) => ({ key: m.userId, label: m.name }));
  const typeOptions = Object.entries(t.types).map(([key, label]) => ({ key, label }));
  const reminderOptions = Object.entries(t.reminders).map(([key, label]) => ({ key, label }));
  // Worded from the chosen date, as in Google Calendar's repeat menu (CAL-116).
  const repeatOptions = ['', 'daily', 'weekdays', 'weekly', 'monthly', 'yearly'].map((key) => ({ key, label: repeatWords(key || null, d.day ? new Date(`${d.day}T12:00:00`) : new Date()) }));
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
  const save = async (scope?: Scope) => {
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
        reminderMinutes: Number(d.reminder) || null,
        recurrence: d.recurrence || null,
        recurrenceUntil: d.recurrence && d.recurrenceUntil ? d.recurrenceUntil : null,
      };
      if (data) await api(`/api/calendar/events/${data.event.id}${scope ? scopeQuery(scope) : ''}`, { method: 'PATCH', json });
      else await api('/api/calendar/events', { method: 'POST', json });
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

  return (
    <ModalDialog onClose={onClose} width="medium">
      <ModalHeader>
        <ModalTitle>{isNew ? t.newEvent : editable ? t.editEvent : data.event.title}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <form
          className="form"
          id="event-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <ErrorNotice error={error} />
          {!editable && !isNew && (
            <SectionMessage appearance="information">
              <p>{t.readOnly}</p>
            </SectionMessage>
          )}
          {data?.event.recurrence && editable && (
            <SectionMessage appearance="information">
              <p>{t.seriesNote}</p>
            </SectionMessage>
          )}
          <fieldset className="fieldset" disabled={!editable}>
            <div className="form">
              <TextField id="ev-title" label={t.eventTitle} required value={d.title} onChange={(title) => setD({ ...d, title })} error={errors.title} hint={isNew ? t.titleHint : undefined} />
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
              <Checkbox label={t.allDay} isChecked={d.allDay} onChange={(e) => setD({ ...d, allDay: e.currentTarget.checked, endDay: d.endDay < d.day ? d.day : d.endDay })} />
              <div className={d.allDay ? 'form-grid form-grid-pair' : 'form-grid'}>
                <TextField id="ev-day" label={t.date} type="date" required value={d.day} onChange={(day) => setD({ ...d, day, endDay: d.endDay < day ? day : d.endDay })} />
                {d.allDay && <TextField id="ev-end-day" label={t.endDate} type="date" value={d.endDay} onChange={(endDay) => setD({ ...d, endDay })} error={errors.end} />}
              </div>
              {!d.allDay && (
                <div className="form-grid form-grid-pair">
                  <TextField
                    id="ev-start"
                    label={t.start}
                    type="time"
                    required
                    value={d.start}
                    onChange={(s) => {
                      // Moving the start keeps the meeting's length.
                      const length = combine(d.day, d.end).getTime() - combine(d.day, d.start).getTime();
                      const next = new Date(combine(d.day, s).getTime() + (length > 0 ? length : 3_600_000));
                      setD({ ...d, start: s, end: dayKey(next) === d.day ? timeKey(next) : '23:59' });
                    }}
                  />
                  <TextField id="ev-end" label={t.end} type="time" required value={d.end} onChange={(en) => setD({ ...d, end: en })} error={timeError ?? errors.end} />
                </div>
              )}
              {clashes.length > 0 && (
                <SectionMessage appearance="warning" title={t.busyTitle}>
                  <ul className="plain-list">
                    {clashes.map((b, i) => (
                      <li key={`${b.userId}-${i}`}>{clashText(b)}</li>
                    ))}
                  </ul>
                </SectionMessage>
              )}
              <div className="form-grid">
                <SelectField id="ev-reminder" label={t.reminder} options={reminderOptions} value={d.reminder} onChange={(reminder) => setD({ ...d, reminder: reminder ?? '0' })} />
                <SelectField id="ev-repeat" label={t.repeat} options={repeatOptions} value={d.recurrence} onChange={(recurrence) => setD({ ...d, recurrence: recurrence ?? '' })} />
              </div>
              {d.recurrence && (
                <TextField id="ev-until" label={t.repeatUntil} type="date" value={d.recurrenceUntil} onChange={(recurrenceUntil) => setD({ ...d, recurrenceUntil })} error={errors.recurrenceUntil} hint={t.repeatUntilHint} />
              )}
              <TextField id="ev-location" label={t.location} value={d.location} onChange={(location) => setD({ ...d, location })} />
              <SelectField id="ev-owner" label={t.organiser} options={memberOptions} value={d.ownerId} onChange={(ownerId) => setD({ ...d, ownerId, attendees: d.attendees.filter((a) => a !== ownerId) })} />
              <MultiSelectField
                id="ev-attendees"
                label={t.attendees}
                options={memberOptions.filter((m) => m.key !== d.ownerId)}
                value={d.attendees}
                onChange={(attendees) => setD({ ...d, attendees })}
              />
              {data?.dealName && d.dealId && (
                <p className="muted">
                  {`${t.deal}: `}
                  <Link to={`/app/pipeline/${d.dealId}`}>{data.dealName}</Link>
                </p>
              )}
              {d.leadId && !isNew && (
                <p className="muted">
                  <Link to={`/app/leads/${d.leadId}`}>{t.openClient}</Link>
                </p>
              )}
              <TextAreaField id="ev-notes" label={t.notes} value={d.notes} onChange={(notes) => setD({ ...d, notes })} />
            </div>
          </fieldset>
          {!isNew && (d.leadId || d.dealId || (editable && can('calendar.delete'))) && (
            <div className="danger-row event-extra-actions">
              {(d.leadId || d.dealId) && <Button onClick={invite}>{t.inviteClient}</Button>}
              {editable && can('calendar.delete') && (
                <Button appearance={confirmDelete ? 'danger' : 'subtle'} onClick={() => (confirmDelete || occurrence ? void remove() : setConfirmDelete(true))}>
                  {confirmDelete ? t.deleteConfirm : labels.common.delete}
                </Button>
              )}
            </div>
          )}
        </form>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{editable ? labels.common.cancel : labels.common.close}</Button>
        {editable && (
          <Button type="submit" form="event-form" appearance={clashes.length > 0 && clashSeen === clashKey ? 'warning' : 'primary'} isLoading={saving} isDisabled={Boolean(timeError)}>
            {clashes.length > 0 && clashSeen === clashKey ? t.saveAnyway : labels.common.save}
          </Button>
        )}
      </ModalFooter>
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
    </ModalDialog>
  );
}

function rangeText(start: string, end: string) {
  const s = new Date(start);
  const e = new Date(end);
  const multi = dayKey(s) !== dayKey(new Date(e.getTime() - 1));
  return multi ? `${formatShortDay(s)} – ${formatShortDay(new Date(e.getTime() - 1))}` : formatRange(start, end);
}
