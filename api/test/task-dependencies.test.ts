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

describe('task dependencies (blocked by)', () => {
  it('links blockers, refuses loops, shows Blocked on the board and tells the assignee when the blocker is done', async () => {
    const { owner, member } = await firmWithMember(app, 'sales');
    const members = (await call(app, owner, 'GET', '/api/members')).json().members as Array<{ userId: string; roleKey: string }>;
    const carpenter = members.find((m) => m.roleKey === 'sales')!.userId;
    const civil = (await call(app, owner, 'POST', '/api/tasks', { title: 'Finish false ceiling' })).json().task;
    const paint = (await call(app, owner, 'POST', '/api/tasks', { title: 'Paint living room', assignedTo: carpenter })).json().task;

    expect((await call(app, owner, 'PATCH', `/api/tasks/${paint.id}`, { blockedBy: [paint.id] })).statusCode).toBe(400);
    expect((await call(app, owner, 'PATCH', `/api/tasks/${paint.id}`, { blockedBy: [civil.id] })).statusCode).toBe(200);
    // Civil waiting for painting would make a loop.
    const loop = await call(app, owner, 'PATCH', `/api/tasks/${civil.id}`, { blockedBy: [paint.id] });
    expect(loop.statusCode).toBe(400);

    const detail = (await call(app, owner, 'GET', `/api/tasks/${paint.id}`)).json();
    expect(detail.blockers.map((b: { title: string }) => b.title)).toEqual(['Finish false ceiling']);
    expect((await call(app, owner, 'GET', `/api/tasks/${civil.id}`)).json().blocks.map((b: { title: string }) => b.title)).toEqual(['Paint living room']);

    const card = (b: { columns?: unknown; tasks?: unknown }) => JSON.stringify(b);
    const board = (await call(app, owner, 'GET', '/api/task-board?scope=all')).json();
    const cards = board.tasks as Array<{ id: string; blocked: boolean }>;
    expect(cards.find((c: { id: string }) => c.id === paint.id)?.blocked, card(board).slice(0, 200)).toBe(true);
    expect(cards.find((c: { id: string }) => c.id === civil.id)?.blocked).toBe(false);

    await call(app, owner, 'PATCH', `/api/tasks/${civil.id}`, { status: 'done' });
    const after = (await call(app, owner, 'GET', '/api/task-board?scope=all')).json();
    const freed = (after.tasks as Array<{ id: string; blocked: boolean }>).find((c) => c.id === paint.id);
    expect(freed?.blocked).toBe(false);
    const notes = (await call(app, member, 'GET', '/api/notifications')).json();
    expect(JSON.stringify(notes)).toContain('finished the task blocking yours');
  });
});
