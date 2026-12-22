import { describe, expect, it } from 'vitest';
import { fromRrule, makeState, readState, toGoogle } from '../src/lib/google-calendar.js';
import type { calendarEvent } from '../src/db/schema/index.js';

type Event = typeof calendarEvent.$inferSelect;

const base: Event = {
  id: '00000000-0000-0000-0000-000000000001',
  workspaceId: '00000000-0000-0000-0000-000000000002',
  title: 'Site measure',
  type: 'client_meeting',
  startAt: new Date('2026-12-22T05:30:00Z'),
  endAt: new Date('2026-12-22T06:30:00Z'),
  allDay: false,
  noClientReminder: false,
  location: 'Bandra',
  notes: null,
  leadId: null,
  dealId: null,
  projectId: null,
  ownerId: 'u1',
  attendees: [],
  guestContacts: [],
  responses: {},
  reminderMinutes: 30,
  recurrence: null,
  recurrenceInterval: 1,
  recurrenceDays: [],
  recurrenceCount: null,
  color: null,
  showAs: 'busy',
  visibility: 'default',
  timeZone: 'Asia/Kolkata',
  reminders: [30],
  recurrenceUntil: null,
  exceptions: [],
  googleEventId: null,
  source: 'archcrm',
  createdBy: 'u1',
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('Google Calendar sync', () => {
  it('signs the connect state and refuses a tampered one', () => {
    const s = makeState('w1', 'u1');
    expect(readState(s)).toEqual({ workspaceId: 'w1', userId: 'u1', gmail: false });
    expect(readState(makeState('w1', 'u1', true))?.gmail).toBe(true);
    const [payload] = s.split('.');
    const forged = Buffer.from(JSON.stringify({ w: 'w1', u: 'someone-else', t: Date.now() })).toString('base64url');
    expect(readState(`${forged}.${s.split('.')[1]}`)).toBeNull();
    expect(readState(`${payload}.bad`)).toBeNull();
  });

  it('sends a meeting to Google with its time, place, reminders and our id', () => {
    const g = toGoogle(base);
    expect(g.summary).toBe('Site measure');
    expect(g.start).toEqual({ dateTime: '2026-12-22T05:30:00.000Z', timeZone: 'Asia/Kolkata' });
    expect(g.location).toBe('Bandra');
    expect(g.reminders).toEqual({ useDefault: false, overrides: [{ method: 'popup', minutes: 30 }] });
    expect(g.extendedProperties.private.archcrmId).toBe(base.id);
    expect(g.recurrence).toBeUndefined();
  });

  it('turns repeats into RRULEs, skipped days into EXDATEs, and reads them back', () => {
    const weekly = toGoogle({ ...base, recurrence: 'weekly', recurrenceDays: [1, 3], recurrenceInterval: 2, recurrenceUntil: '2027-03-31', exceptions: ['2026-12-28'] });
    expect(weekly.recurrence).toEqual(['RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;UNTIL=20270331T235959Z', 'EXDATE;TZID=Asia/Kolkata:20261228T110000']);
    expect(fromRrule(weekly.recurrence)).toEqual({ recurrence: 'weekly', recurrenceInterval: 2, recurrenceDays: [1, 3], recurrenceCount: null, recurrenceUntil: '2027-03-31' });
    expect(fromRrule(['RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR']).recurrence).toBe('weekdays');
    expect(fromRrule(['RRULE:FREQ=DAILY;COUNT=5'])).toMatchObject({ recurrence: 'daily', recurrenceCount: 5 });
    expect(fromRrule(['RRULE:FREQ=HOURLY']).recurrence).toBeNull();
    expect(fromRrule(undefined).recurrence).toBeNull();
  });

  it('sends an all-day meeting as Google dates', () => {
    const g = toGoogle({ ...base, allDay: true, startAt: new Date('2026-12-21T18:30:00Z'), endAt: new Date('2026-12-22T18:29:00Z') });
    expect(g.start).toEqual({ date: '2026-12-22' });
    expect(g.end).toEqual({ date: '2026-12-23' });
  });
});
