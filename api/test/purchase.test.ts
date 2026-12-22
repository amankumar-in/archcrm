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

describe('purchase orders', () => {
  let owner: Client;
  let supervisor: Client;
  let poId: string;
  let projectId: string;

  it('drafts a PO for a project with the vendor and site filled in, and totals GST', async () => {
    ({ owner, member: supervisor } = await firmWithMember(app, 'site_supervisor'));
    await call(app, owner, 'PATCH', '/api/workspace', { state: 'MH' });
    const members = (await call(app, owner, 'GET', '/api/members')).json().members as Array<{ userId: string; roleKey: string }>;
    const supervisorId = members.find((m) => m.roleKey === 'site_supervisor')!.userId;
    projectId = (await call(app, owner, 'POST', '/api/projects', { name: 'Joshi villa', clientName: 'Mr. Joshi', siteAddress: 'Plot 12, Aundh, Pune', supervisorId })).json().project.id;
    const vendor = (await call(app, owner, 'POST', '/api/contacts', { type: 'vendor', name: 'Ramesh', company: 'Shree Plywood', phone: '9822012345', state: 'MH' })).json().contact;
    // Site staff see the project's progress, not the client's money.
    const seen = (await call(app, supervisor, 'GET', `/api/projects/${projectId}`)).json();
    expect(seen).toMatchObject({ canSeeMoney: false, payments: [], milestones: [], received: null });
    expect(seen.project.contractValue).toBeNull();
    expect((await call(app, supervisor, 'POST', `/api/projects/${projectId}/payments`, { amount: 1, receivedOn: '2026-12-01', mode: 'cash' })).statusCode).toBe(403);
    // A supervisor cannot see prices, so cannot raise a PO (and no empty draft is left behind).
    expect((await call(app, supervisor, 'POST', '/api/purchase-orders', { projectId })).statusCode).toBe(403);
    const created = await call(app, owner, 'POST', '/api/purchase-orders', { projectId, vendorId: vendor.id });
    expect(created.statusCode).toBe(201);
    const po = created.json().order;
    poId = po.id;
    expect(po).toMatchObject({ number: 1, vendorName: 'Shree Plywood', vendorPhone: '+919822012345', deliveryAddress: 'Plot 12, Aundh, Pune', status: 'draft' });
    const save = await call(app, owner, 'PUT', `/api/purchase-orders/${poId}`, {
      projectId,
      vendorId: vendor.id,
      vendorName: 'Shree Plywood',
      vendorState: 'MH',
      orderDate: po.orderDate,
      items: [
        { description: 'BWP plywood 18 mm, 8x4', unit: 'nos', quantity: 40, rate: 3200, gstRate: 18 },
        { description: 'Laminate 1 mm', unit: 'nos', quantity: 30, rate: 1450, gstRate: 18 },
      ],
    });
    expect(save.statusCode).toBe(200);
    expect(save.json().totals.total).toBe(Math.round((40 * 3200 + 30 * 1450) * 1.18));
  });

  it('stores and numbers a new order only when it is first saved, and lists what is on an order', async () => {
    const count = async () => (await call(app, owner, 'GET', '/api/purchase-orders')).json().orders.length;
    const before = await count();
    const typed = (await call(app, owner, 'GET', `/api/purchase-orders/new?projectId=${projectId}`)).json();
    expect(typed.order).toMatchObject({ id: '', number: 0, projectId, status: 'draft' });
    // A draft that is refused uses no number.
    const bad = await call(app, owner, 'POST', '/api/purchase-orders', { draft: { vendorName: 'Shree Plywood', orderDate: '2026-12-10', expectedDate: '2026-12-01', items: [] } });
    expect(bad.statusCode).toBe(400);
    expect(await count()).toBe(before);
    const draft = { vendorName: 'Shree Plywood', orderDate: '2026-12-10', items: [{ description: 'Fevicol', unit: 'nos', quantity: 1, rate: 400, gstRate: 18 }] };
    const saved = (await call(app, owner, 'POST', '/api/purchase-orders', { draft })).json().order;
    expect(saved.number).toBe(before + 1);
    const list = (await call(app, owner, 'GET', '/api/purchase-orders')).json().orders as Array<{ id: string; itemSummary: string | null }>;
    expect(list.find((o) => o.id === saved.id)!.itemSummary).toBe('Fevicol');
    expect(list.find((o) => o.id === poId)!.itemSummary).toBe('BWP plywood 18 mm, 8x4 +1');
    await call(app, owner, 'DELETE', `/api/purchase-orders/${saved.id}`);
  });

  it('records deliveries against lines and refuses more than ordered', async () => {
    expect((await call(app, owner, 'POST', `/api/purchase-orders/${poId}/receipts`, { receivedOn: '2026-12-01', lines: [] })).statusCode).toBe(400);
    await call(app, owner, 'POST', `/api/purchase-orders/${poId}/status`, { status: 'sent' });
    const detail = (await call(app, supervisor, 'GET', `/api/purchase-orders/${poId}`)).json();
    // The supervisor sees quantities but not cost prices.
    expect(detail.items[0].rate).toBeNull();
    expect(detail.order.total).toBeNull();
    const [ply, lam] = detail.items;
    const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
    // Site staff record deliveries but cannot cancel the vendor order.
    expect((await call(app, supervisor, 'POST', `/api/purchase-orders/${poId}/status`, { status: 'cancelled' })).statusCode).toBe(403);
    // 23 accepted and 2 damaged sheets sent back: the 2 stay due from the vendor.
    const first = await call(app, supervisor, 'POST', `/api/purchase-orders/${poId}/receipts`, { receivedOn: today, challanNumber: 'DC-881', lines: [{ itemId: ply.id, quantity: 23, rejected: 2 }] });
    expect(first.statusCode).toBe(201);
    const afterFirst = (await call(app, owner, 'GET', `/api/purchase-orders/${poId}`)).json();
    expect(afterFirst.items[0].receivedQty).toBe(23);
    expect(afterFirst.receipts[0].lines[0]).toMatchObject({ quantity: 23, rejected: 2 });
    const proj = (await call(app, supervisor, 'GET', `/api/projects/${projectId}`)).json();
    expect(proj.deliveries[0]).toMatchObject({ challanNumber: 'DC-881', lines: [{ quantity: 23, rejected: 2 }] });
    await call(app, supervisor, 'POST', `/api/purchase-orders/${poId}/receipts`, { receivedOn: today, lines: [{ itemId: ply.id, quantity: 2 }] });
    expect((await call(app, supervisor, 'GET', `/api/purchase-orders/${poId}`)).json().order.status).toBe('partly_received');
    const tooMany = await call(app, supervisor, 'POST', `/api/purchase-orders/${poId}/receipts`, { receivedOn: today, lines: [{ itemId: ply.id, quantity: 16 }] });
    expect(tooMany.statusCode).toBe(400);
    expect(tooMany.json().message).toMatch(/only 15 nos still due/);
    await call(app, supervisor, 'POST', `/api/purchase-orders/${poId}/receipts`, { receivedOn: today, lines: [{ itemId: ply.id, quantity: 15 }, { itemId: lam.id, quantity: 30 }] });
    const done = (await call(app, owner, 'GET', `/api/purchase-orders/${poId}`)).json();
    expect(done.order.status).toBe('received');
    expect(done.receipts).toHaveLength(3);
    const list = (await call(app, owner, 'GET', `/api/purchase-orders?projectId=${projectId}`)).json();
    expect(list.committed).toBe(40 * 3200 + 30 * 1450);
    expect((await call(app, owner, 'POST', `/api/purchase-orders/${poId}/status`, { status: 'cancelled' })).statusCode).toBe(400);
  });

  it('bills what was received, takes part payments with TDS and keeps the vendor link', async () => {
    const bill = await call(app, owner, 'POST', `/api/purchase-orders/${poId}/bill`);
    expect(bill.statusCode).toBe(201);
    const b = (await call(app, owner, 'GET', `/api/purchase-bills/${bill.json().bill.id}`)).json();
    // Everything was received, so the whole order is billed.
    expect(b.items.map((i: { quantity: number }) => i.quantity)).toEqual([40, 30]);
    expect(b.bill.total).toBe(Math.round((40 * 3200 + 30 * 1450) * 1.18));
    expect((await call(app, owner, 'POST', `/api/purchase-orders/${poId}/bill`)).statusCode).toBe(400);
    expect((await call(app, supervisor, 'GET', '/api/purchase-bills')).statusCode).toBe(403);
    const pay = await call(app, owner, 'POST', `/api/purchase-bills/${b.bill.id}/payments`, { amount: 50_000, tds: 800, paidOn: '2026-12-15', mode: 'neft', reference: 'UTR123' });
    expect(pay.statusCode).toBe(201);
    const after = (await call(app, owner, 'GET', `/api/purchase-bills/${b.bill.id}`)).json();
    expect(after.bill).toMatchObject({ status: 'partially_paid', paid: 50_800 });
    expect((await call(app, owner, 'POST', `/api/purchase-bills/${b.bill.id}/payments`, { amount: 10_000_000, paidOn: '2026-12-15', mode: 'neft' })).statusCode).toBe(409);
    const list = (await call(app, owner, 'GET', '/api/purchase-bills')).json();
    expect(list.owed).toBe(after.bill.total - 50_800);
    const share = await call(app, owner, 'POST', `/api/purchase-orders/${poId}/share`);
    expect(share.statusCode).toBe(200);
    const vendorView = await app.inject({ method: 'GET', url: `/api/public/purchase-orders/${share.json().token}` });
    expect(vendorView.statusCode).toBe(200);
    expect(vendorView.json().items).toHaveLength(2);
  });

  it('counts every cost on a job once: a chit with no order, cash hinges and the order, billed or not', async () => {
    const job = (await call(app, owner, 'POST', '/api/projects', { name: 'Rao flat', clientName: 'Mrs. Rao' })).json().project;
    const day = '2026-12-01';
    // The carpenter: no GSTIN, no bill number, no GST.
    const chit = await call(app, owner, 'POST', '/api/purchase-bills', { projectId: job.id, vendorName: 'Ramesh Mistry', billDate: day, items: [{ description: 'Carpentry labour', unit: 'lot', quantity: 1, rate: 28_000, gstRate: 0 }] });
    expect(chit.statusCode).toBe(201);
    expect(chit.json().bill.total).toBe(28_000);
    await call(app, owner, 'POST', '/api/expenses', { date: day, projectId: job.id, costCode: 'Other', description: 'Hinges', amount: 640, mode: 'cash', paidThrough: 'Petty cash' });
    const order = (await call(app, owner, 'POST', '/api/purchase-orders', { projectId: job.id })).json().order;
    await call(app, owner, 'PUT', `/api/purchase-orders/${order.id}`, { projectId: job.id, vendorName: 'Ply shop', orderDate: day, items: [{ description: 'Ply', unit: 'nos', quantity: 10, rate: 1000, gstRate: 0 }] });
    await call(app, owner, 'POST', `/api/purchase-orders/${order.id}/status`, { status: 'sent' });
    const list = async () => (await call(app, owner, 'GET', `/api/projects/${job.id}/costs`)).json() as { total: number; costs: Array<{ who: string; amount: number; kind: string }> };
    expect((await list()).total).toBe(38_640);
    await call(app, owner, 'POST', `/api/purchase-orders/${order.id}/bill`, {});
    const after = await list();
    expect(after.total).toBe(38_640);
    expect(after.costs.map((c) => c.kind).sort()).toEqual(['bill', 'expense', 'order']);
    const f = (await call(app, owner, 'GET', `/api/figures?projects=${job.id}`)).json().projects[job.id];
    expect(f.purchases + f.siteExpenses + f.labour + f.warehouseStock).toBe(38_640);
    expect((await call(app, supervisor, 'GET', `/api/projects/${job.id}/costs`)).statusCode).not.toBe(200);
    // GST nobody can claim back is part of the cost; with the vendor's GSTIN on the bill it is not.
    const gstBill = (vendorName: string, vendorGstin: string | null) => call(app, owner, 'POST', '/api/purchase-bills', { projectId: job.id, vendorName, vendorGstin, billDate: day, items: [{ description: 'Glass', unit: 'lot', quantity: 1, rate: 1000, gstRate: 18 }] });
    await gstBill('No GSTIN Glass', null);
    expect((await list()).total).toBe(38_640 + 1180);
    expect((await gstBill('Registered Glass', '27AAPFU0939F1ZV')).json().bill).toMatchObject({ total: 1180 });
    expect((await list()).total).toBe(38_640 + 1180 + 1000);
    // A contractor's labour already counted from attendance is said when their bill is typed.
    const mason = (await call(app, owner, 'POST', '/api/contacts', { name: 'Ramesh Mason', type: 'vendor' })).json().contact;
    expect((await call(app, owner, 'POST', `/api/projects/${job.id}/labour`, { date: '2026-01-05', trade: 'mason', workers: 2, dailyRate: 800, contractorId: mason.id })).statusCode).toBe(201);
    expect((await call(app, owner, 'GET', `/api/vendors/${mason.id}/labour?projectId=${job.id}`)).json()).toEqual({ amount: 1600, days: 1, from: '2026-01-05', to: '2026-01-05' });
  });
});

