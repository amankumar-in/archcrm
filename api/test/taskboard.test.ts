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

describe('task board', () => {
  let owner: Client;
  let designer: Client;
  let designerId: string;
  let statuses: Array<{ id: string; name: string; category: string }>;
  let a: string;
  let b: string;
  let c: string;

  it('starts every firm with five columns (Blocked last) and trade labels, and numbers cards', async () => {
    ({ owner, member: designer } = await firmWithMember(app, 'designer'));
    const members = (await call(app, owner, 'GET', '/api/members')).json().members as Array<{ userId: string; roleKey: string }>;
    designerId = members.find((m) => m.roleKey === 'designer')!.userId;
    const board = (await call(app, owner, 'GET', '/api/task-board?scope=all')).json();
    statuses = board.statuses;
    expect(statuses.map((s) => s.name)).toEqual(['To do', 'In progress', 'Client review', 'Done', 'Blocked']);
    expect(board.labels.map((l: { name: string }) => l.name)).toContain('Carpentry');
    a = (await call(app, owner, 'POST', '/api/tasks', { title: 'Order laminates', assignedTo: designerId, labels: [board.labels[0].id] })).json().task.id;
    b = (await call(app, owner, 'POST', '/api/tasks', { title: 'Finalise ceiling layout', assignedTo: designerId })).json().task.id;
    c = (await call(app, owner, 'POST', '/api/tasks', { title: 'Book plumber', assignedTo: designerId, statusId: statuses[1]!.id })).json().task;
    expect((c as unknown as { number: number }).number).toBe(3);
    c = (c as unknown as { id: string }).id;
    const mine = (await call(app, designer, 'GET', '/api/task-board?scope=mine')).json().tasks;
    expect(mine).toHaveLength(3);
  });

  it('moves cards between columns and reorders them, keeping done in step', async () => {
    // Put "Book plumber" between a and b in To do.
    await call(app, owner, 'POST', `/api/tasks/${c}/move`, { statusId: statuses[0]!.id, beforeId: a, afterId: b });
    let board = (await call(app, owner, 'GET', '/api/task-board?scope=all')).json();
    const todo = board.tasks.filter((t: { statusId: string }) => t.statusId === statuses[0]!.id).map((t: { title: string }) => t.title);
    expect(todo).toEqual(['Order laminates', 'Book plumber', 'Finalise ceiling layout']);
    await call(app, owner, 'POST', `/api/tasks/${a}/move`, { statusId: statuses[3]!.id });
    board = (await call(app, owner, 'GET', '/api/task-board?scope=all')).json();
    expect(board.tasks.find((t: { id: string }) => t.id === a)).toMatchObject({ status: 'done' });
    // Ticking open again moves it back to To do.
    await call(app, owner, 'PATCH', `/api/tasks/${a}`, { status: 'open' });
    board = (await call(app, owner, 'GET', '/api/task-board?scope=all')).json();
    expect(board.tasks.find((t: { id: string }) => t.id === a).statusId).toBe(statuses[0]!.id);
  });

  it('has a checklist, comments with mentions, attachments and history', async () => {
    await call(app, owner, 'POST', `/api/tasks/${b}/checklist`, { text: 'Living room' });
    const item = (await call(app, owner, 'POST', `/api/tasks/${b}/checklist`, { text: 'Bedroom' })).json().item;
    await call(app, owner, 'PATCH', `/api/tasks/${b}/checklist/${item.id}`, { done: true });
    await call(app, owner, 'POST', `/api/tasks/${b}/comments`, { body: '@Member please check the cove light', mentions: [designerId, 'nobody'] });
    const boundary = '----t';
    const payload = Buffer.concat([Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="ceiling.pdf"\r\nContent-Type: application/pdf\r\n\r\n%PDF x\r\n--${boundary}--\r\n`)]);
    const up = await app.inject({ method: 'POST', url: `/api/tasks/${b}/attachments`, payload, headers: { cookie: owner.cookie, 'x-workspace-id': owner.workspaceId!, 'content-type': `multipart/form-data; boundary=${boundary}` } });
    expect(up.statusCode).toBe(201);
    const detail = (await call(app, owner, 'GET', `/api/tasks/${b}`)).json();
    expect(detail.checklist.map((i: { done: boolean }) => i.done)).toEqual([false, true]);
    expect(detail.comments[0].mentions).toEqual([designerId]);
    expect(detail.attachments[0].fileName).toBe('ceiling.pdf');
    expect(detail.activity.map((x: { body: string }) => x.body)).toContain('attached ceiling.pdf');
    const card = (await call(app, owner, 'GET', '/api/task-board?scope=all')).json().tasks.find((t: { id: string }) => t.id === b);
    expect(card).toMatchObject({ checkTotal: 2, checkDone: 1, comments: 1, attachments: 1 });
  });

  it('lets the owner change columns; removed columns keep their cards', async () => {
    const res = await call(app, owner, 'PUT', '/api/task-statuses', {
      statuses: [
        { id: statuses[0]!.id, name: 'Backlog', category: 'todo' },
        { id: statuses[1]!.id, name: 'Doing', category: 'doing' },
        { name: 'Waiting for material', category: 'doing' },
        { id: statuses[3]!.id, name: 'Done', category: 'done' },
      ],
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().statuses.map((s: { name: string }) => s.name)).toEqual(['Backlog', 'Doing', 'Waiting for material', 'Done']);
    const board = (await call(app, owner, 'GET', '/api/task-board?scope=all')).json();
    expect(board.tasks).toHaveLength(3);
    expect((await call(app, designer, 'PUT', '/api/task-statuses', { statuses: [] })).statusCode).toBe(403);
  });
});
