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

describe('merging two leads', () => {
  it('finds the same person by name and moves calls, visits, tasks and missing details onto the one that stays', async () => {
    const { owner } = await firmWithMember(app, 'sales');
    const make = async (body: object) => {
      const r = (await call(app, owner, 'POST', '/api/leads', { source: 'walk_in', ...body })).json();
      return (r.lead?.id ?? r.id) as string;
    };
    const keep = await make({ name: 'Ritu Bansal', phone: '9811100011' });
    const other = await make({ name: 'ritu bansal ', phone: '9822200022', email: 'ritu@example.com' });
    await call(app, owner, 'POST', `/api/leads/${other}/activities`, { type: 'call', outcome: 'connected', body: 'Wants a kitchen' });
    const task = (await call(app, owner, 'POST', '/api/tasks', { title: 'Send samples', leadId: other })).json().task;
    expect((await call(app, owner, 'GET', `/api/leads/${keep}/duplicates`)).json().duplicates.map((d: { id: string }) => d.id)).toEqual([other]);

    const res = await call(app, owner, 'POST', `/api/leads/${keep}/merge`, { otherId: other });
    expect(res.statusCode, res.body).toBe(200);
    const read = (await call(app, owner, 'GET', `/api/leads/${keep}`)).json();
    expect(read.lead).toMatchObject({ email: 'ritu@example.com', altPhone: expect.stringContaining('9822200022') });
    expect(read.activities.some((a: { body: string }) => a.body.includes('Wants a kitchen'))).toBe(true);
    expect((await call(app, owner, 'GET', `/api/tasks/${task.id}`)).json().task.leadId).toBe(keep);
    expect((await call(app, owner, 'GET', `/api/leads/${keep}/duplicates`)).json().duplicates).toHaveLength(0);
  });

  it('will not merge two that are both in the pipeline', async () => {
    const { owner } = await firmWithMember(app, 'designer');
    const make = async (name: string, phone: string) => {
      const r = (await call(app, owner, 'POST', '/api/leads', { name, phone, source: 'walk_in' })).json();
      const id = (r.lead?.id ?? r.id) as string;
      await call(app, owner, 'POST', `/api/leads/${id}/convert`, {});
      return id;
    };
    const a = await make('Two Deals', '9811100033');
    const b = await make('Two Deals', '9811100044');
    expect((await call(app, owner, 'POST', `/api/leads/${a}/merge`, { otherId: b })).statusCode).toBe(400);
  });
});
