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
