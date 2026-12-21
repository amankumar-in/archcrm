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

const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

describe('orders still to bill', () => {
  it('lists a vendor’s sent orders that are not fully billed, and drops them once billed', async () => {
    const { owner } = await firmWithMember(app, 'designer');
    const vendorId = (await call(app, owner, 'POST', '/api/contacts', { type: 'vendor', name: 'Bill Me Hardware', phone: '9822066101', state: 'MH' })).json().contact.id;
    const po = (await call(app, owner, 'POST', '/api/purchase-orders', { vendorId })).json().order;
    await call(app, owner, 'PUT', `/api/purchase-orders/${po.id}`, { vendorId, vendorName: 'Bill Me Hardware', vendorState: 'MH', orderDate: today, items: [{ description: 'Hinges', unit: 'nos', quantity: 10, rate: 100, gstRate: 18 }] });
    const toBill = async () => (await call(app, owner, 'GET', `/api/purchase-orders?status=to_bill&vendorId=${vendorId}`)).json().orders.map((o: { id: string }) => o.id);
    expect(await toBill()).toEqual([]);
    await call(app, owner, 'POST', `/api/purchase-orders/${po.id}/status`, { status: 'sent' });
    expect(await toBill()).toEqual([po.id]);
    expect((await call(app, owner, 'POST', `/api/purchase-orders/${po.id}/bill`)).statusCode).toBe(201);
    expect(await toBill()).toEqual([]);
  });
});
