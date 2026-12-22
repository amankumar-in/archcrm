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

describe('automations', () => {
  it('a new Instagram lead is assigned round robin, gets a call task and a note; a deal entering a stage gets a task', async () => {
    const { owner, member } = await firmWithMember(app, 'sales');
    const ownerId = (await call(app, owner, 'GET', '/api/me')).json().user.id;
    const memberId = (await call(app, member, 'GET', '/api/me')).json().user.id;
    const made = await call(app, owner, 'POST', '/api/automations', {
      name: 'Instagram leads',
      object: 'lead',
      trigger: { type: 'created' },
      conditions: [{ field: 'source', op: 'is', value: 'instagram' }],
      actions: [
        { type: 'assign', userIds: [memberId, ownerId] },
        { type: 'create_task', title: 'Call {{name}} within the hour', dueInDays: 0, assignTo: 'owner' },
        { type: 'add_note', body: 'Came from Instagram' },
      ],
    });
    expect(made.statusCode).toBe(201);
    const a = (await call(app, owner, 'POST', '/api/leads', { name: 'Insta One', phone: '9877711101', source: 'instagram' })).json().lead;
    const b = (await call(app, owner, 'POST', '/api/leads', { name: 'Insta Two', phone: '9877711102', source: 'instagram' })).json().lead;
    const c = (await call(app, owner, 'POST', '/api/leads', { name: 'Walk In', phone: '9877711103', source: 'walk_in' })).json().lead;
    const get = async (id: string) => (await call(app, owner, 'GET', `/api/leads/${id}`)).json();
    expect((await get(a.id)).lead.ownerId).toBe(memberId);
    expect((await get(b.id)).lead.ownerId).toBe(ownerId);
    expect((await get(c.id)).lead.ownerId).toBe(ownerId);
    const tasks = (await call(app, owner, 'GET', `/api/tasks?leadId=${a.id}`)).json().tasks;
    expect(tasks.some((t: { title: string }) => t.title === 'Call Insta One within the hour')).toBe(true);
    expect((await get(a.id)).activities.some((x: { body: string }) => x.body === 'Came from Instagram')).toBe(true);
    const runs = (await call(app, owner, 'GET', `/api/automations/${made.json().automation.id}`)).json().runs;
    expect(runs.length).toBe(2);
    // The list counts them too.
    const listed = (await call(app, owner, 'GET', '/api/automations')).json().automations.find((x: { id: string }) => x.id === made.json().automation.id);
    expect(listed.runs).toBe(2);
    expect(listed.lastRun).toBeTruthy();

    // Webhooks may not point inside the network.
    expect((await call(app, owner, 'POST', '/api/automations', { name: 'x', object: 'lead', trigger: { type: 'created' }, actions: [{ type: 'webhook', url: 'https://127.0.0.1/hook' }] })).statusCode).toBe(400);

    // Stage entered.
    const p = (await call(app, owner, 'GET', '/api/pipelines')).json().pipelines[0];
    await call(app, owner, 'POST', '/api/automations', { name: 'Design brief tasks', object: 'deal', trigger: { type: 'stage_entered', stageId: p.stages[1].id }, actions: [{ type: 'create_task', title: 'Send the design brief form', dueInDays: 1 }] });
    const deal = (await call(app, owner, 'POST', '/api/deals', { name: 'Auto deal', stageId: p.stages[0].id, leadId: c.id })).json().deal;
    await call(app, owner, 'PATCH', `/api/deals/${deal.id}`, { stageId: p.stages[1].id });
    const dealTasks = (await call(app, owner, 'GET', `/api/tasks?dealId=${deal.id}`)).json().tasks;
    expect(dealTasks.some((t: { title: string }) => t.title === 'Send the design brief form')).toBe(true);
  });
});
