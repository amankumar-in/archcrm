import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, expect, it } from 'vitest';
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

it('puts a project on hold and takes it up where it was, changing nothing else', async () => {
  const { owner } = await firmWithMember(app, 'sales');
  const made = await call(app, owner, 'POST', '/api/projects', { name: 'Rao flat', clientName: 'Anita Rao', contractValue: 500000, startDate: '2027-01-04', stages: [] });
  expect(made.statusCode, made.body).toBe(201);
  const id = made.json().project.id as string;
  const read = async () => (await call(app, owner, 'GET', `/api/projects/${id}`)).json();
  const hold = (h: boolean) => call(app, owner, 'POST', `/api/projects/${id}/hold`, { hold: h });
  const before = (await read()).project;

  expect((await hold(true)).json().status).toBe('on_hold');
  expect((await hold(true)).json().status).toBe('on_hold');
  expect((await hold(false)).json().status).toBe('planning');
  const after = (await read()).project;
  expect({ ...after, updatedAt: null }).toEqual({ ...before, updatedAt: null });

  const stage = (await call(app, owner, 'POST', `/api/projects/${id}/stages`, { name: 'Carpentry' })).json().stage;
  await call(app, owner, 'PATCH', `/api/projects/${id}/stages/${stage.id}`, { name: 'Carpentry', status: 'in_progress' });
  await hold(true);
  expect((await hold(false)).json().status).toBe('in_progress');

  await pool.query(`update project set status = 'cancelled' where id = $1`, [id]);
  expect((await hold(true)).statusCode).toBe(400);
  expect((await hold(false)).statusCode).toBe(400);
});

it('shows a project as finished only when it is completed', async () => {
  const { owner } = await firmWithMember(app, 'designer');
  const id = (await call(app, owner, 'POST', '/api/projects', { name: 'Iyer flat', clientName: 'Lakshmi Iyer', contractValue: 500000, startDate: '2027-01-04', stages: [] })).json().project.id as string;
  const step = async () => ((await call(app, owner, 'GET', `/api/journey?project=${id}`)).json().steps as Array<{ key: string; state: string }>).find((x) => x.key === 'project')!.state;
  expect(await step()).toBe('now');
  await pool.query(`update project set status = 'completed' where id = $1`, [id]);
  expect(await step()).toBe('done');
  await pool.query(`update project set status = 'cancelled' where id = $1`, [id]);
  expect(await step()).toBe('todo');
});
