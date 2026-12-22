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

  it('ties a typed bill to its order, applies the advance, refuses the vendor’s number twice and tells the office of a short delivery', async () => {
    const { owner, member: supervisor } = await firmWithMember(app, 'site_supervisor');
    const supervisorId = (await call(app, owner, 'GET', '/api/members')).json().members.find((m: { roleKey: string }) => m.roleKey === 'site_supervisor').userId;
    const projectId = (await call(app, owner, 'POST', '/api/projects', { name: 'Rao flat', clientName: 'Anita Rao', supervisorId })).json().project.id;
    const vendorId = (await call(app, owner, 'POST', '/api/contacts', { type: 'vendor', name: 'Short Ply', phone: '9822066102', state: 'MH' })).json().contact.id;
    const draft = { projectId, vendorId, vendorName: 'Short Ply', vendorState: 'MH', orderDate: today, items: [{ description: 'Plywood', unit: 'nos', quantity: 12, rate: 2000, gstRate: 18 }] };
    const po = (await call(app, owner, 'POST', '/api/purchase-orders', { draft })).json().order;
    await call(app, owner, 'POST', `/api/purchase-orders/${po.id}/status`, { status: 'sent' });
    expect((await call(app, owner, 'POST', '/api/vendor-credits', { kind: 'advance', vendorId, orderId: po.id, date: today, amount: 5000, mode: 'neft', paidThrough: 'Bank account' })).statusCode).toBe(201);
    const item = (await call(app, owner, 'GET', `/api/purchase-orders/${po.id}`)).json().items[0];
    await call(app, supervisor, 'POST', `/api/purchase-orders/${po.id}/receipts`, { receivedOn: today, lines: [{ itemId: item.id, quantity: 9 }], notes: '3 not sent' });
    const told = (await call(app, owner, 'GET', '/api/notifications')).json().notifications as Array<{ action: string; snippet: string | null }>;
    expect(told.find((n) => n.action.startsWith('recorded a short delivery'))?.snippet).toBe('Still to come: 3 nos Plywood. 3 not sent');

    const bill = { orderId: po.id, vendorName: 'Short Ply', vendorState: 'MH', vendorBillNumber: 'SP/1', billDate: today, items: [{ orderItemId: item.id, description: 'Plywood', unit: 'nos', quantity: 9, rate: 2100, gstRate: 18 }] };
    const made = await call(app, owner, 'POST', '/api/purchase-bills', bill);
    expect(made.statusCode).toBe(201);
    const seen = (await call(app, owner, 'GET', `/api/purchase-bills/${made.json().bill.id}`)).json();
    expect(seen.bill).toMatchObject({ orderId: po.id, vendorId, projectId, paid: 5000 });
    expect(seen.orderLines).toMatchObject([{ id: item.id, rate: 2000, billedQty: 9, receivedQty: 9 }]);
    const again = await call(app, owner, 'POST', '/api/purchase-bills', { ...bill, items: [{ description: 'Plywood', unit: 'nos', quantity: 1, rate: 1, gstRate: 0 }] });
    expect(again.statusCode).toBe(400);
    expect(again.json().message).toMatch(/already has this vendor's bill SP\/1/);
  });
});
