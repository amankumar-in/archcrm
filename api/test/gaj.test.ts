import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { units } from '../src/modules/quote-math.js';
import { call, firmWithMember, freshApp } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

describe('gaj as a unit', () => {
  it('offers gaj (square yards) and keeps it on invoice lines', async () => {
    expect(units.find((u) => u.key === 'sqyd')?.label).toBe('gaj (sq yd)');
    const { owner } = await firmWithMember(app, 'designer');
    const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
    const inv = (await call(app, owner, 'POST', '/api/invoices', {})).json().invoice;
    const res = await call(app, owner, 'PUT', `/api/invoices/${inv.id}`, { clientName: 'Mr. Gupta', invoiceDate: today, items: [{ description: 'Plot levelling', unit: 'sqyd', quantity: 200, rate: 50, gstRate: 0 }] });
    expect(res.statusCode).toBe(200);
    const d = (await call(app, owner, 'GET', `/api/invoices/${inv.id}`)).json();
    expect(d.items[0]).toMatchObject({ unit: 'sqyd', quantity: 200 });
  });
});
