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

describe('subtasks', () => {
  let owner: Client;
  let member: Client;

  it('gives a subtask its own person and due date, on the parent’s record, one level deep', async () => {
    ({ owner, member } = await firmWithMember(app, 'designer'));
    const members = (await call(app, owner, 'GET', '/api/members')).json().members as Array<{ userId: string; roleKey: string }>;
    const designerId = members.find((m) => m.roleKey === 'designer')!.userId;
    const project = (await call(app, owner, 'POST', '/api/projects', { name: 'Iyer flat', clientName: 'Mr. Iyer' })).json().project;
    const parent = (await call(app, owner, 'POST', '/api/tasks', { title: 'Kitchen drawings', projectId: project.id })).json().task;
    const due = new Date(Date.now() + 2 * 86400000).toISOString();
    const sub = await call(app, owner, 'POST', '/api/tasks', { title: 'Elevation for the sink wall', parentId: parent.id, assignedTo: designerId, dueAt: due });
    expect(sub.statusCode).toBe(201);
    expect(sub.json().task).toMatchObject({ parentId: parent.id, projectId: project.id, assignedTo: designerId });
    // No subtasks under a subtask.
    expect((await call(app, owner, 'POST', '/api/tasks', { title: 'Too deep', parentId: sub.json().task.id })).statusCode).toBe(400);
    // A task with subtasks can't become someone's subtask.
    const other = (await call(app, owner, 'POST', '/api/tasks', { title: 'Other' })).json().task;
    expect((await call(app, owner, 'PATCH', `/api/tasks/${parent.id}`, { parentId: other.id })).statusCode).toBe(400);

    const d = (await call(app, owner, 'GET', `/api/tasks/${parent.id}`)).json();
    expect(d.subtasks).toHaveLength(1);
    expect(d.subtasks[0]).toMatchObject({ title: 'Elevation for the sink wall', status: 'open' });
    expect(JSON.stringify(d.activity)).toContain('added subtask');
    const sd = (await call(app, member, 'GET', `/api/tasks/${sub.json().task.id}`)).json();
    expect(sd.parent).toMatchObject({ id: parent.id, title: 'Kitchen drawings' });
    // The designer sees it in their own work.
    const mine = (await call(app, member, 'GET', '/api/tasks?view=open&assigned=me')).json();
    expect(JSON.stringify(mine)).toContain('Elevation for the sink wall');
  });
});
