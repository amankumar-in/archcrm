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

describe('one payment across several invoices', () => {
  let owner: Client;
  let designer: Client;

  it('settles the oldest invoices first, keeps the rest as an advance, and checks a split before recording', async () => {
    ({ owner, member: designer } = await firmWithMember(app, 'designer'));
    const c = (await call(app, owner, 'POST', '/api/contacts', { type: 'client', name: 'Multi Pay Client', phone: '9876594101' })).json().contact;
    const mk = async (date: string, rate: number) => {
      const inv = (await call(app, owner, 'POST', '/api/invoices', { contactId: c.id })).json().invoice;
      await call(app, owner, 'PUT', `/api/invoices/${inv.id}`, { contactId: c.id, clientName: 'Multi Pay Client', invoiceDate: date, dueDate: date, items: [{ description: 'Fee', quantity: 1, rate, gstRate: 0 }] });
      expect((await call(app, owner, 'POST', `/api/invoices/${inv.id}/issue`, {})).statusCode).toBe(200);
      return inv.id as string;
    };
    const older = await mk(day(-20), 6000);
    const newer = await mk(day(-5), 8000);
    const open = (await call(app, owner, 'GET', `/api/contacts/${c.id}/open-invoices`)).json().invoices;
    expect(open.map((o: { id: string; due: number }) => [o.id, o.due])).toEqual([[older, 6000], [newer, 8000]]);

    expect((await call(app, designer, 'POST', '/api/payments/receive', { contactId: c.id, amount: 100, receivedOn: day(0), mode: 'upi' })).statusCode).toBe(403);
    // A split above what is due is refused and nothing is recorded.
    const bad = await call(app, owner, 'POST', '/api/payments/receive', { contactId: c.id, amount: 9000, receivedOn: day(0), mode: 'upi', allocations: [{ invoiceId: older, amount: 1000 }, { invoiceId: newer, amount: 8500 }] });
    expect(bad.statusCode).toBe(400);
    expect((await call(app, owner, 'GET', `/api/contacts/${c.id}/open-invoices`)).json().invoices[0].due).toBe(6000);

    const ok = await call(app, owner, 'POST', '/api/payments/receive', { contactId: c.id, amount: 15000, receivedOn: day(0), mode: 'neft', reference: 'UTR99' });
    expect(ok.statusCode).toBe(201);
    expect(ok.json().applied).toEqual([{ invoiceId: older, amount: 6000 }, { invoiceId: newer, amount: 8000 }]);
    expect(ok.json().advance.amount).toBe(1000);
    expect((await call(app, owner, 'GET', `/api/contacts/${c.id}/open-invoices`)).json().invoices).toEqual([]);
    expect((await call(app, owner, 'GET', `/api/invoices/${older}`)).json().invoice.status).toBe('paid');
  });
});
