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

  it('limits the range', async () => {
    const res = await call(app, owner, 'GET', `/api/calendar?from=${encodeURIComponent(at(0, 0))}&to=${encodeURIComponent(at(90, 0))}`);
    expect(res.statusCode).toBe(400);
  });
});
