import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { sendDueDigest, sendTaskReminders } from '../src/lib/task-reminders.js';
import { nextDue } from '../src/routes/tasks.js';
import { call, firmWithMember, freshApp } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

// 6 PM India time on a date.
const ist = (d: string, h = 18) => new Date(`${d}T${String(h).padStart(2, '0')}:00:00+05:30`);

describe('repeating tasks and reminders', () => {
  it('works out the next due date like Asana', () => {
    expect(nextDue({ every: 'day', interval: 1 }, ist('2026-12-22'), ist('2026-12-22'))).toEqual(ist('2026-12-23'));
    // Weekly on Monday and Thursday: Tue 22 Dec → Thu 24 Dec → Mon 28 Dec.
    expect(nextDue({ every: 'week', interval: 1, weekdays: [1, 4] }, ist('2026-12-22'), ist('2026-12-22'))).toEqual(ist('2026-12-24'));
    expect(nextDue({ every: 'week', interval: 1, weekdays: [1, 4] }, ist('2026-12-24'), ist('2026-12-24'))).toEqual(ist('2026-12-28'));
    // Every 2 weeks on Monday.
    expect(nextDue({ every: 'week', interval: 2, weekdays: [1] }, ist('2026-12-21'), ist('2026-12-21'))).toEqual(ist('2027-01-04'));
    // Monthly on the 31st falls back to the month's last day.
    expect(nextDue({ every: 'month', interval: 1 }, ist('2027-01-31'), ist('2027-01-31'))).toEqual(ist('2027-02-28'));
    expect(nextDue({ every: 'year', interval: 1 }, ist('2026-12-22'), ist('2026-12-22'))).toEqual(ist('2027-12-22'));
    // 3 days after done, keeping the time of day.
    expect(nextDue({ every: 'after_done', interval: 3 }, ist('2026-12-20'), ist('2026-12-22', 11))).toEqual(ist('2026-12-25'));
  });

  it('makes the next task when a repeating one is done, with its checklist unticked, and stops the old one repeating', async () => {
    const { owner, member } = await firmWithMember(app, 'sales');
    const members = (await call(app, owner, 'GET', '/api/members')).json().members as Array<{ userId: string; roleKey: string }>;
    const sales = members.find((m) => m.roleKey === 'sales')!.userId;
    const t = (await call(app, owner, 'POST', '/api/tasks', { title: 'Weekly site safety walk', assignedTo: sales, dueAt: ist('2026-12-21').toISOString(), recurrence: { every: 'week', interval: 1, weekdays: [1] }, remindBefore: 60 })).json().task;
    expect(t.recurrence).toMatchObject({ every: 'week' });
    await call(app, owner, 'POST', `/api/tasks/${t.id}/checklist`, { text: 'Scaffolding checked' });
    const item = (await call(app, owner, 'GET', `/api/tasks/${t.id}`)).json().checklist[0];
    await call(app, owner, 'PATCH', `/api/tasks/${t.id}/checklist/${item.id}`, { done: true });
    await call(app, member, 'PATCH', `/api/tasks/${t.id}`, { status: 'done' });
    const open = (await call(app, owner, 'GET', '/api/task-board?scope=all')).json().tasks.filter((x: { title: string; status: string }) => x.title === 'Weekly site safety walk' && x.status === 'open');
    expect(open).toHaveLength(1);
    const next = (await call(app, owner, 'GET', `/api/tasks/${open[0].id}`)).json();
    expect(new Date(next.task.dueAt)).toEqual(ist('2026-12-28'));
    expect(next.task).toMatchObject({ assignedTo: sales, remindBefore: 60, recurrence: { every: 'week', weekdays: [1] } });
    expect(next.checklist).toEqual([expect.objectContaining({ text: 'Scaffolding checked', done: false })]);
    expect((await call(app, owner, 'GET', `/api/tasks/${t.id}`)).json().task.recurrence).toBeNull();
    // Reopening and finishing the old one again does not make another.
    await call(app, owner, 'PATCH', `/api/tasks/${t.id}`, { status: 'open' });
    await call(app, owner, 'PATCH', `/api/tasks/${t.id}`, { status: 'done' });
    expect((await call(app, owner, 'GET', '/api/task-board?scope=all')).json().tasks.filter((x: { title: string; status: string }) => x.title === 'Weekly site safety walk' && x.status === 'open')).toHaveLength(1);
  });

  it('reminds the assignee once at the chosen time, and sends one morning note of what is due', async () => {
    const { owner, member } = await firmWithMember(app, 'designer');
    const members = (await call(app, owner, 'GET', '/api/members')).json().members as Array<{ userId: string; roleKey: string }>;
    const designer = members.find((m) => m.roleKey === 'designer')!.userId;
    const due = new Date(Date.now() + 30 * 60_000);
    await call(app, owner, 'POST', '/api/tasks', { title: 'Send kitchen 3D to client', assignedTo: designer, dueAt: due.toISOString(), remindBefore: 60 });
    await call(app, owner, 'POST', '/api/tasks', { title: 'Order samples', assignedTo: designer, dueAt: new Date(Date.now() - 2 * 86_400_000).toISOString() });
    await sendTaskReminders();
    await sendTaskReminders();
    const notes = (await call(app, member, 'GET', '/api/notifications')).json();
    const text = JSON.stringify(notes);
    // The assignment is one notice; the reminder is one more, sent once.
    expect(text.match(/is due at/g)?.length).toBe(1);
    // The morning note at 9:30 AM India time today.
    const morning = new Date(`${new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10)}T09:30:00+05:30`);
    await sendDueDigest(morning);
    await sendDueDigest(morning);
    const after = JSON.stringify((await call(app, member, 'GET', '/api/notifications')).json());
    expect(after.match(/You have /g)?.length).toBe(1);
    expect(after).toContain('1 overdue');
  });

  it('reminds again when a task is moved on the calendar, and makes the next repeat when a document closes its task', async () => {
    const { owner } = await firmWithMember(app, 'accounts');
    const t = (await call(app, owner, 'POST', '/api/tasks', { title: 'Call the client', dueAt: new Date(Date.now() + 10 * 60_000).toISOString(), remindBefore: 60, recurrence: { every: 'day', interval: 1 } })).json().task;
    const { db } = await import('../src/db/client.js');
    const { task } = await import('../src/db/schema/index.js');
    const { eq } = await import('drizzle-orm');
    await sendTaskReminders();
    expect((await db.select().from(task).where(eq(task.id, t.id)))[0]!.reminderSentAt).not.toBeNull();
    const moved = await call(app, owner, 'POST', '/api/calendar/move', { kind: 'task', id: t.id, start: new Date(Date.now() + 2 * 86_400_000).toISOString() });
    expect(moved.statusCode).toBe(200);
    expect((await db.select().from(task).where(eq(task.id, t.id)))[0]!.reminderSentAt).toBeNull();
    // Closing it from elsewhere in the app (as a document answer does) still makes the next day's task.
    const { completeTasks } = await import('../src/routes/tasks.js');
    expect(await completeTasks(owner.workspaceId!, null, eq(task.id, t.id))).toBe(1);
    const open = (await call(app, owner, 'GET', '/api/task-board?scope=all')).json().tasks.filter((x: { title: string; status: string }) => x.title === 'Call the client' && x.status === 'open');
    expect(open).toHaveLength(1);
    expect((await call(app, owner, 'GET', `/api/tasks/${t.id}`)).json().task.statusId).not.toBe(open[0].statusId);
  });
});
