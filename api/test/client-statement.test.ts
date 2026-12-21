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

const day = (n: number) => new Date(Date.now() + 330 * 60_000 + n * 86_400_000).toISOString().slice(0, 10);

describe('client statement', () => {
  let owner: Client;
  let designer: Client;

  it('lists invoices, payments and advances with the running balance, and an opening balance before the period', async () => {
    ({ owner, member: designer } = await firmWithMember(app, 'designer'));
    const c = (await call(app, owner, 'POST', '/api/contacts', { type: 'client', name: 'Statement Client', phone: '9876594001' })).json().contact;
    const inv = (await call(app, owner, 'POST', '/api/invoices', { contactId: c.id })).json().invoice;
    await call(app, owner, 'PUT', `/api/invoices/${inv.id}`, { contactId: c.id, clientName: 'Statement Client', invoiceDate: day(-20), items: [{ description: 'Design fee', quantity: 1, rate: 10000, gstRate: 0 }] });
    expect((await call(app, owner, 'POST', `/api/invoices/${inv.id}/issue`, {})).statusCode).toBe(200);
    await call(app, owner, 'POST', `/api/invoices/${inv.id}/payments`, { amount: 4000, receivedOn: day(-5), mode: 'upi' });
    expect((await call(app, owner, 'POST', '/api/customer-advances', { contactId: c.id, receivedOn: day(-2), amount: 2000, mode: 'cash' })).statusCode).toBe(201);

    expect((await call(app, designer, 'GET', `/api/contacts/${c.id}/statement`)).statusCode).toBe(403);
    const all = (await call(app, owner, 'GET', `/api/contacts/${c.id}/statement?from=${day(-30)}&to=${day(0)}`)).json();
    expect(all).toMatchObject({ opening: 0, invoiced: 10000, received: 6000, closing: 4000 });
    expect(all.rows.map((r: { kind: string; balance: number }) => [r.kind, r.balance])).toEqual([['invoice', 10000], ['payment', 6000], ['advance', 4000]]);
    // From after the invoice: the invoice is in the opening balance.
    const later = (await call(app, owner, 'GET', `/api/contacts/${c.id}/statement?from=${day(-10)}&to=${day(0)}`)).json();
    expect(later).toMatchObject({ opening: 10000, closing: 4000 });
    expect(later.rows).toHaveLength(2);
  });
});
