import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

const at = (dayOffset: number, hour: number, minute = 0) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + dayOffset);
  d.setUTCHours(hour, minute, 0, 0);
  return d.toISOString();
};
const range = `from=${encodeURIComponent(at(-1, 0))}&to=${encodeURIComponent(at(7, 0))}`;

describe('calendar', () => {
  let owner: Client;
  let sales: Client;
  let salesId: string;
  let ownerId: string;
  let leadId: string;
  let meetingId: string;

  it('creates a client meeting with an invited teammate and shows it on both calendars', async () => {
    ({ owner, member: sales } = await firmWithMember(app, 'sales'));
    const members = (await call(app, owner, 'GET', '/api/members')).json().members as Array<{ userId: string; roleKey: string }>;
    salesId = members.find((m) => m.roleKey === 'sales')!.userId;
    ownerId = members.find((m) => m.roleKey === 'owner')!.userId;
    leadId = (await call(app, owner, 'POST', '/api/leads', { name: 'Rohit Mehra', phone: '9876501234', source: 'walk_in' })).json().lead.id;

    const res = await call(app, owner, 'POST', '/api/calendar/events', {
      title: 'Material selection at showroom',
      type: 'showroom_visit',
      startAt: at(2, 5),
      endAt: at(2, 7),
      location: 'Hettich showroom, Andheri',
      leadId,
      attendees: [salesId, salesId],
    });
    expect(res.statusCode).toBe(201);
    meetingId = res.json().event.id;
    expect(res.json().event.attendees).toEqual([salesId]);

    const salesCal = (await call(app, sales, 'GET', `/api/calendar?${range}`)).json().items;
    expect(salesCal.filter((i: { kind: string }) => i.kind === 'event')).toHaveLength(1);
    const ownerCal = (await call(app, owner, 'GET', `/api/calendar?${range}`)).json().items;
    expect(ownerCal[0]).toMatchObject({ kind: 'event', title: 'Material selection at showroom', leadId });
  });

  it('rejects an end before the start and people outside the firm', async () => {
    const bad = await call(app, owner, 'POST', '/api/calendar/events', { title: 'x', type: 'call', startAt: at(1, 6), endAt: at(1, 5) });
    expect(bad.statusCode).toBe(400);
    const outsider = await call(app, owner, 'POST', '/api/calendar/events', { title: 'x', type: 'call', startAt: at(1, 5), endAt: at(1, 6), attendees: ['nobody'] });
    expect(outsider.statusCode).toBe(400);
  });

  it('merges site visits, task due dates and lead follow-ups', async () => {
    await call(app, owner, 'POST', '/api/site-visits', { leadId, scheduledAt: at(3, 4), assignedTo: salesId, purpose: 'measurement' });
    await call(app, owner, 'POST', '/api/tasks', { title: 'Send mood board', dueAt: at(1, 9), assignedTo: salesId, priority: 'normal' });
    await call(app, owner, 'PATCH', `/api/leads/${leadId}`, { ownerId: salesId });
    await call(app, sales, 'POST', `/api/leads/${leadId}/activities`, { type: 'call', body: 'Asked to call back', outcome: 'call_back', nextFollowUpAt: at(4, 6) });
    const items = (await call(app, sales, 'GET', `/api/calendar?${range}`)).json().items as Array<{ kind: string }>;
    const kinds = items.map((i) => i.kind).sort();
    expect(kinds).toEqual(['event', 'follow_up', 'task', 'visit']);
    const onlyVisits = (await call(app, sales, 'GET', `/api/calendar?${range}&kinds=visit`)).json().items;
    expect(onlyVisits).toHaveLength(1);
    const leadCal = (await call(app, owner, 'GET', `/api/calendar?${range}&leadId=${leadId}`)).json().items as Array<{ kind: string }>;
    expect(leadCal.map((i) => i.kind).sort()).toEqual(['event', 'follow_up', 'visit']);
  });

  it('warns about double bookings without showing private details', async () => {
    const busy = (await call(app, sales, 'GET', `/api/calendar/busy?start=${encodeURIComponent(at(2, 6))}&end=${encodeURIComponent(at(2, 8))}&people=${salesId},${ownerId}`)).json().busy;
    expect(busy.map((b: { userId: string }) => b.userId).sort()).toEqual([ownerId, salesId].sort());
    const excluded = (await call(app, owner, 'GET', `/api/calendar/busy?start=${encodeURIComponent(at(2, 6))}&end=${encodeURIComponent(at(2, 8))}&people=${salesId}&exclude=${meetingId}`)).json().busy;
    expect(excluded).toHaveLength(0);
    // The owner's private meeting: the sales user learns the owner is busy, not what the meeting is.
    await call(app, owner, 'POST', '/api/calendar/events', { title: 'Bank meeting', type: 'internal', startAt: at(5, 5), endAt: at(5, 6) });
    const ownerBusy = (await call(app, sales, 'GET', `/api/calendar/busy?start=${encodeURIComponent(at(5, 5))}&end=${encodeURIComponent(at(5, 6))}&people=${ownerId}`)).json().busy;
    expect(ownerBusy).toEqual([expect.objectContaining({ userId: ownerId, title: null })]);
  });

  it('lets attendees view but only the organiser change, and keeps other calendars private', async () => {
    expect((await call(app, sales, 'GET', `/api/calendar/events/${meetingId}`)).json().canChange).toBe(false);
    const body = { title: 'Moved', type: 'showroom_visit', startAt: at(2, 6), endAt: at(2, 8) };
    expect((await call(app, sales, 'PATCH', `/api/calendar/events/${meetingId}`, body)).statusCode).toBe(403);
    expect((await call(app, owner, 'PATCH', `/api/calendar/events/${meetingId}`, { ...body, attendees: [salesId] })).statusCode).toBe(200);
    expect((await call(app, sales, 'GET', `/api/calendar?${range}&who=${ownerId}`)).statusCode).toBe(403);
    const everyone = (await call(app, owner, 'GET', `/api/calendar?${range}&who=all`)).json().items as Array<{ title: string }>;
    expect(everyone.some((i) => i.title === 'Bank meeting')).toBe(true);
    const salesAll = (await call(app, sales, 'GET', `/api/calendar?${range}&who=all`)).json().items as Array<{ title: string }>;
    expect(salesAll.some((i) => i.title === 'Bank meeting')).toBe(false);
    expect((await call(app, sales, 'DELETE', `/api/calendar/events/${meetingId}`)).statusCode).toBe(403);
    expect((await call(app, owner, 'DELETE', `/api/calendar/events/${meetingId}`)).statusCode).toBe(200);
  });

  it('repeats weekly until a date and reminds attendees when the time comes', async () => {
    const { owner: o2, member: m2 } = await firmWithMember(app, 'designer');
    const members = (await call(app, o2, 'GET', '/api/members')).json().members as Array<{ userId: string; roleKey: string }>;
    const designerId = members.find((m) => m.roleKey === 'designer')!.userId;
    const until = at(20, 0).slice(0, 10);
    const res = await call(app, o2, 'POST', '/api/calendar/events', {
      title: 'Weekly site review', type: 'internal', startAt: at(1, 4), endAt: at(1, 5), recurrence: 'weekly', recurrenceUntil: until, attendees: [designerId],
    });
    expect(res.statusCode).toBe(201);
    const wide = `from=${encodeURIComponent(at(-1, 0))}&to=${encodeURIComponent(at(40, 0))}`;
    const items = (await call(app, m2, 'GET', `/api/calendar?${wide}`)).json().items.filter((i: { title: string }) => i.title === 'Weekly site review');
    expect(items).toHaveLength(3);
    expect(items[0].repeats).toBe(true);
    const busy = (await call(app, o2, 'GET', `/api/calendar/busy?start=${encodeURIComponent(at(8, 4))}&end=${encodeURIComponent(at(8, 5))}&people=${designerId}`)).json().busy;
    expect(busy).toHaveLength(1);
    // Reminder: a meeting 20 minutes away with a 30-minute reminder is due now; one 2 hours away is not.
    const soon = new Date(Date.now() + 20 * 60_000);
    await call(app, o2, 'POST', '/api/calendar/events', { title: 'Call Mr. Shah', type: 'call', startAt: soon.toISOString(), endAt: new Date(soon.getTime() + 15 * 60_000).toISOString(), reminderMinutes: 30, attendees: [designerId] });
    const later = new Date(Date.now() + 120 * 60_000);
    await call(app, o2, 'POST', '/api/calendar/events', { title: 'Later call', type: 'call', startAt: later.toISOString(), endAt: new Date(later.getTime() + 15 * 60_000).toISOString(), reminderMinutes: 30 });
    const reminders = (await call(app, m2, 'GET', '/api/calendar/reminders')).json().reminders;
    expect(reminders.map((r: { title: string }) => r.title)).toEqual(['Call Mr. Shah']);
    expect((await call(app, o2, 'POST', '/api/calendar/events', { title: 'x', type: 'call', startAt: at(1, 4), endAt: at(1, 5), reminderMinutes: -5 })).statusCode).toBe(400);
  });

  it('changes or deletes one meeting, this and following, or the whole series', async () => {
    const { owner: o3 } = await firmWithMember(app, 'accounts');
    const created = (await call(app, o3, 'POST', '/api/calendar/events', { title: 'Site review', type: 'internal', startAt: at(1, 4), endAt: at(1, 5), recurrence: 'daily', recurrenceUntil: at(5, 0).slice(0, 10) })).json().event;
    const wide = `from=${encodeURIComponent(at(0, 0))}&to=${encodeURIComponent(at(10, 0))}`;
    const list = async () => (await call(app, o3, 'GET', `/api/calendar?${wide}`)).json().items.map((i: { title: string; start: string }) => `${i.title}@${i.start}`);
    expect(await list()).toHaveLength(5);
    const body = { title: 'Site review (client joins)', type: 'internal', startAt: at(2, 6), endAt: at(2, 7) };
    // Only day 2 moves to 6:00.
    await call(app, o3, 'PATCH', `/api/calendar/events/${created.id}?scope=one&occurrence=${encodeURIComponent(at(2, 4))}`, body);
    let items = await list();
    expect(items).toHaveLength(5);
    expect(items).toContain(`Site review (client joins)@${at(2, 6)}`);
    expect(items).not.toContain(`Site review@${at(2, 4)}`);
    // Delete only day 3.
    await call(app, o3, 'DELETE', `/api/calendar/events/${created.id}?scope=one&occurrence=${encodeURIComponent(at(3, 4))}`);
    expect(await list()).toHaveLength(4);
    // This and following from day 4: rename the rest.
    await call(app, o3, 'PATCH', `/api/calendar/events/${created.id}?scope=following&occurrence=${encodeURIComponent(at(4, 4))}`, { title: 'Final reviews', type: 'internal', startAt: at(4, 4), endAt: at(4, 5), recurrence: 'daily', recurrenceUntil: at(5, 0).slice(0, 10) });
    items = await list();
    expect(items.filter((x: string) => x.startsWith('Final reviews@'))).toHaveLength(2);
    expect(items.filter((x: string) => x.startsWith('Site review@'))).toHaveLength(1);
  });

  it('moves one meeting of a series, the following ones or all, and undoes a move', async () => {
    const created = (await call(app, owner, 'POST', '/api/calendar/events', { title: 'Scope test', type: 'internal', startAt: at(2, 4), endAt: at(2, 5), recurrence: 'weekly', attendees: [salesId] })).json().event;
    const wide = `from=${encodeURIComponent(at(0, 0))}&to=${encodeURIComponent(at(30, 0))}`;
    const list = async () => (await call(app, owner, 'GET', `/api/calendar?${wide}`)).json().items.filter((i: { title: string }) => i.title === 'Scope test');
    const second = (await list())[1];
    // This event only: the series skips that day and a one-off appears at the new time.
    const one = await call(app, owner, 'POST', '/api/calendar/move', { kind: 'event', id: created.id, start: at(10, 6), occurrence: second.start, scope: 'one' });
    expect(one.statusCode).toBe(200);
    expect((await list()).some((i: { start: string; repeats: boolean }) => i.start === at(10, 6) && !i.repeats)).toBe(true);
    // Undo puts the series back and removes the copy.
    expect((await call(app, owner, 'POST', '/api/calendar/undo-move', one.json().undo)).statusCode).toBe(200);
    expect((await list()).some((i: { start: string }) => i.start === at(10, 6))).toBe(false);
    expect((await list()).some((i: { start: string }) => i.start === second.start)).toBe(true);
    // All events: the whole series shifts by the same amount.
    await call(app, owner, 'POST', '/api/calendar/move', { kind: 'event', id: created.id, start: at(9, 5), occurrence: second.start, scope: 'all' });
    expect((await list())[0].start).toBe(at(2, 5));
    // A guest answers.
    expect((await call(app, sales, 'POST', `/api/calendar/events/${created.id}/rsvp`, { answer: 'maybe' })).statusCode).toBe(200);
    expect((await list())[0].responses[salesId]).toBe('maybe');
  });

  it('repeats on the fourth Saturday, every other week on chosen days, and stops after a count', async () => {
    const { occurrences } = await import('../src/routes/calendar.js');
    const base = { recurrenceUntil: null, exceptions: [] as string[] };
    // 26 Dec 2026 is the fourth Saturday; the next ones are 23 Jan and 27 Feb 2027.
    const nth = occurrences({ ...base, startAt: new Date('2026-12-26T05:00:00Z'), endAt: new Date('2026-12-26T06:00:00Z'), recurrence: 'monthly_nth' }, new Date('2026-12-01T00:00:00Z'), new Date('2027-03-01T00:00:00Z'));
    expect(nth.map((o) => o.start.toISOString().slice(0, 10))).toEqual(['2026-12-26', '2027-01-23', '2027-02-27']);
    // Every 2 weeks on Monday and Thursday, from Monday 4 Jan 2027.
    const fort = occurrences({ ...base, startAt: new Date('2027-01-04T05:00:00Z'), endAt: new Date('2027-01-04T06:00:00Z'), recurrence: 'weekly', recurrenceInterval: 2, recurrenceDays: [1, 4] }, new Date('2027-01-01T00:00:00Z'), new Date('2027-02-01T00:00:00Z'));
    expect(fort.map((o) => o.start.toISOString().slice(0, 10))).toEqual(['2027-01-04', '2027-01-07', '2027-01-18', '2027-01-21']);
    const counted = occurrences({ ...base, startAt: new Date('2027-01-04T05:00:00Z'), endAt: new Date('2027-01-04T06:00:00Z'), recurrence: 'daily', recurrenceCount: 3 }, new Date('2027-01-01T00:00:00Z'), new Date('2027-02-01T00:00:00Z'));
    expect(counted).toHaveLength(3);
  });

  it('lists contact guests and notifications on each meeting (the event card shows them)', async () => {
    const person = (await call(app, owner, 'POST', '/api/contacts', { name: 'Card Guest', phone: '9876500011', type: 'client' })).json().contact;
    const created = (await call(app, owner, 'POST', '/api/calendar/events', { title: 'Card check', type: 'client_meeting', startAt: at(3, 4), endAt: at(3, 5), guestContacts: [person.id], reminders: [30, 1440] })).json().event;
    const items = (await call(app, owner, 'GET', `/api/calendar?from=${encodeURIComponent(at(0, 0))}&to=${encodeURIComponent(at(7, 0))}`)).json().items;
    const it = items.find((i: { id: string }) => i.id === created.id);
    expect(it.guestContacts).toEqual([{ id: person.id, name: 'Card Guest' }]);
    expect(it.reminders).toEqual([30, 1440]);
  });

  it('opens a moved meeting at its new time (no stale copy after a drag)', async () => {
    const created = (await call(app, owner, 'POST', '/api/calendar/events', { title: 'Drag then edit', type: 'internal', startAt: at(4, 4), endAt: at(4, 5) })).json().event;
    await call(app, owner, 'POST', '/api/calendar/move', { kind: 'event', id: created.id, start: at(5, 7) });
    const fresh = (await call(app, owner, 'GET', `/api/calendar/events/${created.id}`)).json().event;
    expect(new Date(fresh.startAt).toISOString()).toBe(new Date(at(5, 7)).toISOString());
  });

  it('limits the range to a year (the Year view)', async () => {
    const year = await call(app, owner, 'GET', `/api/calendar?from=${encodeURIComponent(at(0, 0))}&to=${encodeURIComponent(at(365, 0))}`);
    expect(year.statusCode).toBe(200);
    const res = await call(app, owner, 'GET', `/api/calendar?from=${encodeURIComponent(at(0, 0))}&to=${encodeURIComponent(at(400, 0))}`);
    expect(res.statusCode).toBe(400);
  });
});

describe('a person\'s meetings', () => {
  it('lists meetings where the contact is a guest or that sit on their lead', async () => {
    const { owner: o } = await firmWithMember(app, 'site_supervisor');
    const person = (await call(app, o, 'POST', '/api/contacts', { name: 'Meeting Person', phone: '9877700001', type: 'client' })).json().contact;
    const asGuest = (await call(app, o, 'POST', '/api/calendar/events', { title: 'Guest meeting', type: 'client_meeting', startAt: at(2, 4), endAt: at(2, 5), guestContacts: [person.id] })).json().event;
    const other = (await call(app, o, 'POST', '/api/calendar/events', { title: 'Unrelated', type: 'internal', startAt: at(2, 6), endAt: at(2, 7) })).json().event;
    const items = (await call(app, o, 'GET', `/api/calendar?from=${encodeURIComponent(at(0, 0))}&to=${encodeURIComponent(at(7, 0))}&contactId=${person.id}&kinds=event,visit`)).json().items;
    const ids = items.map((x: { id: string }) => x.id);
    expect(ids).toContain(asGuest.id);
    expect(ids).not.toContain(other.id);
  });

  it('keeps the project a meeting is with, names it, and shows the meeting on its client', async () => {
    const { owner: o } = await firmWithMember(app, 'admin');
    const person = (await call(app, o, 'POST', '/api/contacts', { name: 'Project Person', phone: '9877700002', type: 'client' })).json().contact;
    const project = (await call(app, o, 'POST', '/api/projects', { name: 'Flat in Baner', clientName: 'Project Person' })).json().project;
    // A project started from a deal carries its client; this one is linked directly.
    await pool.query('update project set contact_id = $1 where id = $2', [person.id, project.id]);
    const res = await call(app, o, 'POST', '/api/calendar/events', { title: 'Sign-off', type: 'client_meeting', startAt: at(3, 4), endAt: at(3, 5), projectId: project.id });
    expect(res.body).toContain('"event"');
    const made = res.json().event;
    expect((await call(app, o, 'GET', `/api/calendar/events/${made.id}`)).json().projectName).toBe('Flat in Baner');
    const items = (await call(app, o, 'GET', `/api/calendar?from=${encodeURIComponent(at(0, 0))}&to=${encodeURIComponent(at(7, 0))}&contactId=${person.id}&kinds=event`)).json().items;
    expect(items.map((x: { id: string }) => x.id)).toContain(made.id);
  });
});
