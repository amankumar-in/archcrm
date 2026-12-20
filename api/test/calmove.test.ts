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

describe('calendar drag and drop, and feed', () => {
  let owner: Client;
  let designer: Client;

  it('moves a meeting, one day of a repeating meeting, a task and a follow-up', async () => {
    ({ owner, member: designer } = await firmWithMember(app, 'designer'));
    const ev = (await call(app, owner, 'POST', '/api/calendar/events', { title: 'Design review', type: 'client_meeting', startAt: '2027-01-11T05:00:00.000Z', endAt: '2027-01-11T06:00:00.000Z' })).json().event;
    expect((await call(app, owner, 'POST', '/api/calendar/move', { kind: 'event', id: ev.id, start: '2027-01-12T08:30:00.000Z' })).statusCode).toBe(200);
    const moved = (await call(app, owner, 'GET', `/api/calendar/events/${ev.id}`)).json().event;
    expect(moved.startAt).toBe('2027-01-12T08:30:00.000Z');
    expect(moved.endAt).toBe('2027-01-12T09:30:00.000Z');
    // Resize: give an end.
    await call(app, owner, 'POST', '/api/calendar/move', { kind: 'event', id: ev.id, start: '2027-01-12T08:30:00.000Z', end: '2027-01-12T10:00:00.000Z' });
    expect((await call(app, owner, 'GET', `/api/calendar/events/${ev.id}`)).json().event.endAt).toBe('2027-01-12T10:00:00.000Z');

    const weekly = (await call(app, owner, 'POST', '/api/calendar/events', { title: 'Site sync', type: 'client_meeting', startAt: '2027-01-04T04:30:00.000Z', endAt: '2027-01-04T05:00:00.000Z', recurrence: 'weekly' })).json().event;
    await call(app, owner, 'POST', '/api/calendar/move', { kind: 'event', id: weekly.id, start: '2027-01-12T04:30:00.000Z', occurrence: '2027-01-11T04:30:00.000Z' });
    const items = (await call(app, owner, 'GET', `/api/calendar?from=2027-01-10T00:00:00.000Z&to=2027-01-20T00:00:00.000Z&kinds=event`)).json().items.filter((i: { title: string }) => i.title === 'Site sync');
    expect(items.map((i: { start: string }) => i.start).sort()).toEqual(['2027-01-12T04:30:00.000Z', '2027-01-18T04:30:00.000Z']);

    const task = (await call(app, owner, 'POST', '/api/tasks', { title: 'Send BOQ', dueAt: '2027-01-05T05:00:00.000Z' })).json().task;
    await call(app, owner, 'POST', '/api/calendar/move', { kind: 'task', id: task.id, start: '2027-01-06T05:00:00.000Z' });
    expect((await call(app, owner, 'GET', `/api/tasks/${task.id}`)).json().task.dueAt).toBe('2027-01-06T05:00:00.000Z');

    const lead = (await call(app, owner, 'POST', '/api/leads', { name: 'Kavya', phone: '9812345000', source: 'walk_in' })).json().lead;
    await call(app, owner, 'POST', '/api/calendar/move', { kind: 'follow_up', id: lead.id, start: '2027-01-07T06:00:00.000Z' });
    expect((await call(app, owner, 'GET', `/api/leads/${lead.id}`)).json().lead.nextFollowUpAt).toBe('2027-01-07T06:00:00.000Z');
    // Someone else's meeting cannot be dragged.
    expect((await call(app, designer, 'POST', '/api/calendar/move', { kind: 'event', id: ev.id, start: '2027-01-13T08:30:00.000Z' })).statusCode).toBeGreaterThanOrEqual(403);
  });

  it('shows project stages and expected deliveries, and puts date-only tasks in the all-day row', async () => {
    const p = (await call(app, owner, 'POST', '/api/projects', { name: 'Joshi villa', clientName: 'Mr. Joshi', startDate: '2027-02-01' })).json().project;
    const items = (await call(app, owner, 'GET', `/api/calendar?from=2027-02-01T00:00:00.000Z&to=2027-02-28T00:00:00.000Z&who=all&kinds=stage,delivery`)).json().items;
    expect(items.some((i: { kind: string; id: string }) => i.kind === 'stage' && i.id === p.id)).toBe(true);
    const task = (await call(app, owner, 'POST', '/api/tasks', { title: 'Order tiles', dueAt: '2027-01-08T18:29:00.000Z' })).json().task;
    const t = (await call(app, owner, 'GET', `/api/calendar?from=2027-01-08T00:00:00.000Z&to=2027-01-09T00:00:00.000Z&kinds=task`)).json().items.find((i: { id: string }) => i.id === task.id);
    expect(t.allDay).toBe(true);
  });

  it('serves a private iCalendar feed', async () => {
    const { token } = (await call(app, owner, 'POST', '/api/calendar/feed', {})).json();
    const ics = await app.inject({ method: 'GET', url: `/api/public/calendar/${token}.ics` });
    expect(ics.statusCode).toBe(200);
    expect(ics.headers['content-type']).toContain('text/calendar');
    expect(ics.body).toContain('BEGIN:VCALENDAR');
    expect(ics.body).toContain('SUMMARY:Design review');
    const again = (await call(app, owner, 'POST', '/api/calendar/feed', { rotate: true })).json().token;
    expect(again).not.toBe(token);
    expect((await app.inject({ method: 'GET', url: `/api/public/calendar/${token}.ics` })).statusCode).toBe(404);
  });
});
