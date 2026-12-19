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

describe('tasks', () => {
  let owner: Client;
  let sales: Client;
  let salesUserId: string;

  it('creates tasks for yourself or a teammate, linked to a lead', async () => {
    ({ owner, member: sales } = await firmWithMember(app, 'sales'));
    const members = (await call(app, owner, 'GET', '/api/members')).json().members as Array<{ userId: string; roleKey: string }>;
    salesUserId = members.find((m) => m.roleKey === 'sales')!.userId;
    const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Sneha Patil', phone: '9822334455', source: 'facebook' })).json().lead;
    const overdue = new Date(Date.now() - 3600_000).toISOString();
    const res = await call(app, owner, 'POST', '/api/tasks', { title: 'Send revised quotation', dueAt: overdue, leadId: l.id, assignedTo: salesUserId, priority: 'high' });
    expect(res.statusCode).toBe(201);
    await call(app, owner, 'POST', '/api/tasks', { title: 'Order samples' });
    const salesView = (await call(app, sales, 'GET', '/api/tasks?view=open')).json();
    expect(salesView.tasks).toHaveLength(1);
    expect(salesView.tasks[0]).toMatchObject({ title: 'Send revised quotation', leadName: 'Sneha Patil', priority: 'high' });
    expect(salesView.counts.overdue).toBe(1);
    expect((await call(app, owner, 'GET', `/api/tasks?leadId=${l.id}`)).json().tasks).toHaveLength(1);
  });

  it('marks done and reopens', async () => {
    const t = (await call(app, sales, 'GET', '/api/tasks?view=overdue')).json().tasks[0];
    const done = await call(app, sales, 'PATCH', `/api/tasks/${t.id}`, { status: 'done' });
    expect(done.json().task.completedAt).not.toBeNull();
    expect((await call(app, sales, 'GET', '/api/tasks?view=done')).json().tasks).toHaveLength(1);
    const reopened = await call(app, sales, 'PATCH', `/api/tasks/${t.id}`, { status: 'open' });
    expect(reopened.json().task.completedAt).toBeNull();
  });

  it('keeps other people’s tasks private for own-records roles', async () => {
    const mine = (await call(app, owner, 'GET', '/api/tasks?view=open&assigned=me')).json().tasks;
    const ownerTask = mine.find((t: { title: string }) => t.title === 'Order samples');
    expect((await call(app, sales, 'PATCH', `/api/tasks/${ownerTask.id}`, { title: 'x' })).statusCode).toBe(404);
    expect((await call(app, owner, 'POST', '/api/tasks', { title: 'Bad link', leadId: '00000000-0000-4000-8000-000000000000' })).statusCode).toBe(400);
  });
});
