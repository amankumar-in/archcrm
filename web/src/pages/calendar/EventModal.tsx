import Button from '@atlaskit/button/new';
import { Checkbox } from '@atlaskit/checkbox';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import SectionMessage from '@atlaskit/section-message';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { ErrorNotice, Loading } from '../../components/common';
import { MultiSelectField, SelectField, TextAreaField, TextField } from '../../components/fields';
import { api, ApiError } from '../../lib/api';
import { addDays, combine, dayKey, formatRange, formatShortDay, parseDay, timeKey, type BusySlot, type CalendarEvent } from '../../lib/calendar';
import { useMembers } from '../../lib/leads';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';

const t = labels.calendar;

export interface EventDefaults {
  day?: string;
  time?: string;
  leadId?: string | null;
  dealId?: string | null;
  title?: string;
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
  dealId: string | null;
}

const plusHour = (time: string) => {
  const [h = 0, m = 0] = time.split(':').map(Number);
  return `${String(Math.min(h + 1, 23)).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

function fromEvent(e: CalendarEvent): Draft {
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
    dealId: e.dealId,
  };
}

function times(d: Draft) {
  if (d.allDay) {
    const start = parseDay(d.day);
    const last = parseDay(d.endDay && d.endDay >= d.day ? d.endDay : d.day);
    return { start, end: addDays(last, 1) };
  }
  const start = combine(d.day, d.start);
  let end = combine(d.day, d.end);
  // An end time earlier than the start means the meeting runs past midnight.
  if (end <= start) end = combine(dayKey(addDays(parseDay(d.day), 1)), d.end);
  return { start, end };
}

export function EventModal({ eventId, defaults, onClose }: { eventId?: string; defaults?: EventDefaults; onClose: () => void }) {
  const existing = useQuery({
    queryKey: ['calendar-event', eventId],
    queryFn: () => api<{ event: CalendarEvent; leadName: string | null; dealName: string | null; canChange: boolean }>(`/api/calendar/events/${eventId}`),
    enabled: Boolean(eventId),
  });
  if (eventId && existing.isPending) {
    return (
      <ModalDialog onClose={onClose}>
        <ModalBody>
          <Loading />
        </ModalBody>
      </ModalDialog>
    );
  }
  if (eventId && !existing.data) {
    return (
      <ModalDialog onClose={onClose}>
        <ModalBody>
          <ErrorNotice error={existing.error} />
        </ModalBody>
      </ModalDialog>
    );
  }
  return <EventForm key={eventId ?? 'new'} data={existing.data} defaults={defaults} onClose={onClose} />;
}

function EventForm({
  data,
  defaults,
  onClose,
}: {
  data?: { event: CalendarEvent; leadName: string | null; dealName: string | null; canChange: boolean };
  defaults?: EventDefaults;
  onClose: () => void;
}) {
  const { user, can } = useSession();
  const queryClient = useQueryClient();
  const members = useMembers().data?.members ?? [];
  const isNew = !data;
  const editable = isNew ? can('calendar.create') : data.canChange && can('calendar.edit');
  const [d, setD] = useState<Draft>(() => {
    if (data) return fromEvent(data.event);
    const time = defaults?.time ?? '11:00';
    const day = defaults?.day ?? dayKey(new Date());
    return {
      title: defaults?.title ?? '',
      type: 'client_meeting',
      day,
      endDay: day,
      start: time,
      end: plusHour(time),
      allDay: false,
      location: '',
      notes: '',
      ownerId: user?.id ?? null,
      attendees: [],
      leadId: defaults?.leadId ?? null,
      dealId: defaults?.dealId ?? null,
    };
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const memberOptions = members
    .filter((m) => m.status === 'active' || m.userId === d.ownerId || d.attendees.includes(m.userId))
    .map((m) => ({ key: m.userId, label: m.name }));
  const typeOptions = Object.entries(t.types).map(([key, label]) => ({ key, label }));
  const { start, end } = times(d);
  const people = [d.ownerId, ...d.attendees].filter((x): x is string => Boolean(x));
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

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['calendar'] });
    await queryClient.invalidateQueries({ queryKey: ['calendar-event'] });
  };

  const save = async () => {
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
      };
      if (data) await api(`/api/calendar/events/${data.event.id}`, { method: 'PATCH', json });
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

  const remove = async () => {
    if (!data) return;
    try {
      await api(`/api/calendar/events/${data.event.id}`, { method: 'DELETE' });
      await refresh();
      onClose();
    } catch (err) {
      setError(err as Error);
    }
  };

  const clashText = (b: BusySlot) => {
    const what = b.kind === 'leave' ? t.onLeave : b.title ? `${labels.calendar.kindOne[b.kind === 'visit' ? 'visit' : 'event']}: ${b.title}` : t.busyPrivate;
    const when = sameDayRange(b.start, b.end);
    return t.busyLine(b.name, what, when);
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
          <fieldset className="fieldset" disabled={!editable}>
            <div className="form">
              <TextField id="ev-title" label={t.eventTitle} required value={d.title} onChange={(title) => setD({ ...d, title })} error={errors.title} hint={isNew ? t.titleHint : undefined} />
              <SelectField id="ev-type" label={t.type} options={typeOptions} value={d.type} onChange={(type) => setD({ ...d, type: type ?? 'client_meeting', allDay: type === 'leave' ? true : d.allDay })} />
              <Checkbox label={t.allDay} isChecked={d.allDay} onChange={(e) => setD({ ...d, allDay: e.currentTarget.checked, endDay: d.endDay < d.day ? d.day : d.endDay })} />
              <div className={d.allDay ? 'form-grid form-grid-pair' : 'form-grid'}>
                <TextField id="ev-day" label={t.date} type="date" required value={d.day} onChange={(day) => setD({ ...d, day, endDay: d.endDay < day ? day : d.endDay })} />
                {d.allDay && <TextField id="ev-end-day" label={t.endDate} type="date" value={d.endDay} onChange={(endDay) => setD({ ...d, endDay })} error={errors.end} />}
              </div>
              {!d.allDay && (
                <div className="form-grid form-grid-pair">
                  <TextField id="ev-start" label={t.start} type="time" required value={d.start} onChange={(s) => setD({ ...d, start: s, end: d.end <= d.start ? plusHour(s) : d.end })} />
                  <TextField id="ev-end" label={t.end} type="time" required value={d.end} onChange={(en) => setD({ ...d, end: en })} error={errors.end} />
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
              <TextField id="ev-location" label={t.location} value={d.location} onChange={(location) => setD({ ...d, location })} />
              <SelectField id="ev-owner" label={t.organiser} options={memberOptions} value={d.ownerId} onChange={(ownerId) => setD({ ...d, ownerId, attendees: d.attendees.filter((a) => a !== ownerId) })} />
              <MultiSelectField
                id="ev-attendees"
                label={t.attendees}
                options={memberOptions.filter((m) => m.key !== d.ownerId)}
                value={d.attendees}
                onChange={(attendees) => setD({ ...d, attendees })}
              />
              {data?.leadName && d.leadId && (
                <p className="muted">
                  {`${t.lead}: `}
                  <Link to={`/app/leads/${d.leadId}`}>{data.leadName}</Link>
                </p>
              )}
              {data?.dealName && d.dealId && (
                <p className="muted">
                  {`${t.deal}: `}
                  <Link to={`/app/pipeline/${d.dealId}`}>{data.dealName}</Link>
                </p>
              )}
              <TextAreaField id="ev-notes" label={t.notes} value={d.notes} onChange={(notes) => setD({ ...d, notes })} />
            </div>
          </fieldset>
        </form>
      </ModalBody>
      <ModalFooter>
        {!isNew && editable && can('calendar.delete') && (
          <Button appearance={confirmDelete ? 'danger' : 'subtle'} onClick={() => (confirmDelete ? void remove() : setConfirmDelete(true))}>
            {confirmDelete ? t.deleteConfirm : labels.common.delete}
          </Button>
        )}
        <Button appearance="subtle" onClick={onClose}>{editable ? labels.common.cancel : labels.common.close}</Button>
        {editable && (
          <Button type="submit" form="event-form" appearance="primary" isLoading={saving}>
            {labels.common.save}
          </Button>
        )}
      </ModalFooter>
    </ModalDialog>
  );
}

function sameDayRange(start: string, end: string) {
  const s = new Date(start);
  const e = new Date(end);
  const multi = dayKey(s) !== dayKey(new Date(e.getTime() - 1));
  return multi ? `${formatShortDay(s)} – ${formatShortDay(new Date(e.getTime() - 1))}` : formatRange(start, end);
}
