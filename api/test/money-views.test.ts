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

describe('saved views on every list', () => {
  // Regression: the money lists (bills, payments, expenses, vendors) offered Save view but the server refused their list ids.
  it('saves and lists views for the money lists', async () => {
    const { owner } = await firmWithMember(app, 'designer');
    for (const module of ['purchase-bills', 'payments-received', 'payments-made', 'expenses', 'vendors']) {
      const res = await call(app, owner, 'POST', '/api/views', { module, name: `Overdue ${module}`, query: 'filters=x' });
      expect(res.statusCode, module).toBe(201);
      expect((await call(app, owner, 'GET', `/api/views?module=${module}`)).json().views.map((v: { name: string }) => v.name)).toEqual([`Overdue ${module}`]);
    }
    expect((await call(app, owner, 'GET', '/api/views?module=Bad%20List')).statusCode).toBe(400);
  });
});
