import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { call, firmWithMember, freshApp } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

describe('linking records', () => {
  it('lists recent records before anything is typed, finds one by id, and links a task to it later', async () => {
    const { owner } = await firmWithMember(app, 'sales');
    const made = (await call(app, owner, 'POST', '/api/leads', { name: 'Linkable Lead', phone: '9811100077', source: 'walk_in' })).json();
    const leadId = made.lead?.id ?? made.id;
    const blank = (await call(app, owner, 'GET', '/api/search?types=leads,contacts')).json();
    const leads = blank.groups.find((g: { type: string }) => g.type === 'leads');
    expect(leads.hits.map((h: { title: string }) => h.title)).toContain('Linkable Lead');
    const one = (await call(app, owner, 'GET', `/api/search?types=leads&id=${leadId}`)).json();
    expect(one.groups[0].hits).toHaveLength(1);
    expect(one.groups[0].hits[0].leadId).toBe(leadId);

    const task = (await call(app, owner, 'POST', '/api/tasks', { title: 'Send samples' })).json().task;
    expect((await call(app, owner, 'PATCH', `/api/tasks/${task.id}`, { leadId })).statusCode).toBe(200);
    const read = (await call(app, owner, 'GET', `/api/tasks/${task.id}`)).json();
    expect(read.leadName).toBe('Linkable Lead');
    expect(read.activity.map((a: { body: string }) => a.body)).toContain('changed what this is linked to');
    // Someone else's project id is not a link.
    expect((await call(app, owner, 'PATCH', `/api/tasks/${task.id}`, { projectId: '00000000-0000-4000-8000-000000000000' })).statusCode).toBe(400);
  });

  it('starts every organization with the kinds of task, and keeps tag names unique', async () => {
    const { owner } = await firmWithMember(app, 'designer');
    const list = (await call(app, owner, 'GET', '/api/task-labels')).json().labels as Array<{ id: string; name: string; icon: string | null; used: number }>;
    for (const name of ['Call', 'Meeting', 'Discussion', 'Site visit', 'Reminder']) expect(list.find((l) => l.name === name)?.icon).toBeTruthy();
    const dup = await call(app, owner, 'POST', '/api/task-labels', { name: 'call', color: 'red' });
    expect(dup.statusCode, dup.body).toBe(400);

    const callTag = list.find((l) => l.name === 'Call')!;
    await call(app, owner, 'POST', '/api/tasks', { title: 'Ring Kavya', labels: [callTag.id] });
    const after = (await call(app, owner, 'GET', '/api/task-labels')).json().labels;
    expect(after.find((l: { id: string }) => l.id === callTag.id).used).toBe(1);
  });
});
