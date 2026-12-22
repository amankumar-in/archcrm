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

const day = (n = 0) => new Date(Date.now() + 330 * 60_000 + n * 86_400_000).toISOString().slice(0, 10);
const get = async (c: Client, url: string) => (await call(app, c, 'GET', url)).json();

describe('warehouses, petty cash and rate cards', () => {
  let owner: Client;
  let sup: Client;
  let supId: string;
  let projectId: string;
  let vendorId: string;
  let wh: string;
  const ply = { description: 'BWP plywood 18 mm', unit: 'sheet', gstRate: 18 };

  const order = async (body: object, items: object[], extra: object = {}) => {
    const o = (await call(app, owner, 'POST', '/api/purchase-orders', { vendorId, ...body })).json().order;
    const put = await call(app, owner, 'PUT', `/api/purchase-orders/${o.id}`, { ...body, vendorId, vendorName: 'Shree Plywood', vendorState: 'MH', orderDate: day(), items, ...extra });
    expect(put.statusCode).toBe(200);
    await call(app, owner, 'POST', `/api/purchase-orders/${o.id}/status`, { status: 'sent' });
    const d = await get(owner, `/api/purchase-orders/${o.id}`);
    return { id: o.id as string, d };
  };
  const receive = (id: string, itemId: string, quantity: number) => call(app, sup, 'POST', `/api/purchase-orders/${id}/receipts`, { receivedOn: day(), lines: [{ itemId, quantity }] });

  it('an order delivered to a warehouse becomes its stock, not the site’s', async () => {
    ({ owner, member: sup } = await firmWithMember(app, 'site_supervisor'));
    await call(app, owner, 'PATCH', '/api/workspace', { state: 'MH' });
    supId = (await get(owner, '/api/members')).members.find((m: { roleKey: string }) => m.roleKey === 'site_supervisor').userId;
    projectId = (await call(app, owner, 'POST', '/api/projects', { name: 'Kulkarni flat', clientName: 'Mr. Kulkarni', contractValue: 1180000, supervisorId: supId })).json().project.id;
    vendorId = (await call(app, owner, 'POST', '/api/contacts', { type: 'vendor', name: 'Shree Plywood', phone: '9822012399', state: 'MH' })).json().contact.id;
    expect((await call(app, sup, 'POST', '/api/stock/locations', { name: 'Mine' })).statusCode).toBe(403);
    wh = (await call(app, owner, 'POST', '/api/stock/locations', { name: 'Bhiwandi godown', address: 'Gala 4, Bhiwandi', keeperId: supId })).json().location.id;
    const po = await order({ locationId: wh }, [{ ...ply, quantity: 50, rate: 3000 }]);
    expect(po.d.location.name).toBe('Bhiwandi godown');
    expect(po.d.order.deliveryAddress).toBeNull();
    expect((await receive(po.id, po.d.items[0].id, 40)).statusCode).toBe(201);
    const l = await get(owner, `/api/stock/locations/${wh}`);
    expect(l.stock[0]).toMatchObject({ material: ply.description, received: 40, inStock: 40, rate: 3000, value: 120000 });
    expect(l.incoming).toHaveLength(1);
    // No prices for site staff.
    expect((await get(sup, `/api/stock/locations/${wh}`)).stock[0]).toMatchObject({ inStock: 40, rate: null, value: null });
    // Once some of it has come, the order cannot be pointed somewhere else.
    const move = await call(app, owner, 'PUT', `/api/purchase-orders/${po.id}`, { projectId, locationId: null, vendorId, vendorName: 'Shree Plywood', vendorState: 'MH', orderDate: day(), items: [{ id: po.d.items[0].id, ...ply, quantity: 50, rate: 3000 }] });
    expect(move.statusCode).toBe(400);
  });

  it('sending stock to a site charges the project once, and taking it back credits it', async () => {
    const send = await call(app, sup, 'POST', `/api/stock/locations/${wh}/moves`, { kind: 'transfer_out', material: ply.description, unit: 'sheet', quantity: 10, otherProjectId: projectId, charge: 1 });
    expect(send.statusCode).toBe(201);
    expect((await get(owner, `/api/projects/${projectId}/stock`)).stock[0]).toMatchObject({ movedIn: 10, inStock: 10 });
    // Site staff cannot set the charge: it is the last order's rate, 10 × ₹3,000.
    const f = async () => (await pool.query('select warehouse_stock::float as s, margin::float as m from figures_project where id = $1', [projectId])).rows[0];
    expect(await f()).toMatchObject({ s: 30000, m: 970000 });
    const tools = await get(owner, `/api/projects/${projectId}/tools`);
    expect(tools.budget.find((b: { costCode: string }) => b.costCode === 'Carpentry')).toMatchObject({ committed: 30000, spent: 30000 });
    expect((await call(app, sup, 'POST', `/api/projects/${projectId}/stock`, { kind: 'transfer_out', material: ply.description, unit: 'sheet', quantity: 4, otherLocationId: wh })).statusCode).toBe(201);
    expect(await f()).toMatchObject({ s: 18000 });
    expect((await get(owner, `/api/stock/locations/${wh}`)).stock[0].inStock).toBe(34);
    // Stock bought on a project's own order is already in its costs.
    const po = await order({ projectId, locationId: wh }, [{ ...ply, description: 'Teak veneer', quantity: 5, rate: 1000 }]);
    await receive(po.id, po.d.items[0].id, 5);
    await call(app, owner, 'POST', `/api/stock/locations/${wh}/moves`, { kind: 'transfer_out', material: 'Teak veneer', unit: 'sheet', quantity: 5, otherProjectId: projectId });
    expect(await f()).toMatchObject({ s: 18000 });
    expect((await call(app, owner, 'POST', `/api/stock/locations/${wh}/moves`, { kind: 'used', material: 'Teak veneer', unit: 'sheet', quantity: 1 })).json().message).toMatch(/Only 0 sheet of Teak veneer is in Bhiwandi godown/);
  });

  it('meets a material request from the warehouse and orders only the rest', async () => {
    const mr = (await call(app, sup, 'POST', '/api/material-requests', { projectId, items: [{ description: 'Plywood 18mm', unit: 'sheet', quantity: 12 }, { description: 'Fevicol', unit: 'kg', quantity: 5 }] })).json().request;
    expect((await call(app, owner, 'POST', `/api/material-requests/${mr.id}/issue`, { locationId: wh, items: [{ index: 0, material: ply.description, quantity: 5 }] })).statusCode).toBe(400);
    await call(app, owner, 'PATCH', `/api/material-requests/${mr.id}`, { action: 'approve' });
    expect((await call(app, owner, 'POST', `/api/material-requests/${mr.id}/issue`, { locationId: wh, items: [{ index: 0, material: ply.description, quantity: 13 }] })).json().message).toMatch(/only 12 sheet is still asked for/);
    const sent = (await call(app, owner, 'POST', `/api/material-requests/${mr.id}/issue`, { locationId: wh, items: [{ index: 0, material: ply.description, quantity: 12 }] })).json().request;
    expect(sent.status).toBe('approved');
    const po = (await call(app, owner, 'POST', '/api/purchase-orders', { vendorId, fromRequest: mr.id })).json().order;
    expect((await get(owner, `/api/purchase-orders/${po.id}`)).items.map((i: { description: string; quantity: number }) => [i.description, i.quantity])).toEqual([['Fevicol', 5]]);
  });

  it('warns once when a material falls below its minimum, and a warehouse with stock cannot close', async () => {
    await call(app, owner, 'PUT', `/api/stock/locations/${wh}/minimum`, { material: ply.description, unit: 'sheet', minimum: 20 });
    const low = async () => (await pool.query(`select count(*)::int as n from notification where action like '% is running low:%' and user_id = $1`, [supId])).rows[0].n;
    await call(app, owner, 'POST', `/api/stock/locations/${wh}/moves`, { kind: 'used', material: ply.description, unit: 'sheet', quantity: 4 });
    expect(await low()).toBe(1);
    await call(app, owner, 'POST', `/api/stock/locations/${wh}/moves`, { kind: 'used', material: ply.description, unit: 'sheet', quantity: 1 });
    expect(await low()).toBe(1);
    expect((await get(owner, '/api/stock/locations')).locations[0]).toMatchObject({ low: 1, value: 51000 });
    expect((await call(app, owner, 'PATCH', `/api/stock/locations/${wh}`, { closed: true })).statusCode).toBe(400);
  });

  it('holds an expense above the limit until it is approved, and counts it only then', async () => {
    expect((await call(app, owner, 'PUT', '/api/purchase-settings', { expenseApprovalLimit: 500 })).json()).toMatchObject({ poApprovalLimit: null, expenseApprovalLimit: 500 });
    await call(app, owner, 'POST', '/api/cash-advances', { userId: supId, kind: 'given', date: day(), amount: 5000, mode: 'cash', paidThrough: 'Petty cash' });
    expect((await call(app, sup, 'POST', '/api/cash-advances', { userId: supId, kind: 'given', date: day(), amount: 5000, mode: 'cash', paidThrough: 'Petty cash' })).statusCode).toBe(403);
    const spend = (amount: number, more: object = {}) => call(app, sup, 'POST', '/api/expenses', { date: day(), projectId, costCode: 'Labour', description: 'Unloading', amount, mode: 'cash', paidThrough: 'Petty cash', holderId: supId, ...more });
    const small = (await spend(300)).json().expense;
    const big = (await spend(2000)).json().expense;
    expect([small.approval, big.approval]).toEqual(['approved', 'pending']);
    const mine = (await get(sup, '/api/cash-advances')).people;
    expect(mine).toEqual([expect.objectContaining({ id: supId, given: 5000, spent: 300, pending: 2000, balance: 2700 })]);
    const costs = async () => (await pool.query('select site_expenses::float as s from figures_project where id = $1', [projectId])).rows[0].s;
    expect(await costs()).toBe(300);
    expect((await call(app, sup, 'POST', `/api/expenses/${big.id}/approval`, { decision: 'approve' })).statusCode).toBe(403);
    expect((await call(app, owner, 'POST', `/api/expenses/${big.id}/approval`, { decision: 'reject' })).statusCode).toBe(400);
    await call(app, owner, 'POST', `/api/expenses/${big.id}/approval`, { decision: 'reject', reason: 'No receipt' });
    expect((await get(sup, '/api/cash-advances')).people[0].balance).toBe(4700);
    // Corrected and sent again, then approved.
    await call(app, sup, 'PUT', `/api/expenses/${big.id}`, { date: day(), projectId, costCode: 'Labour', description: 'Unloading, 2 trucks', amount: 1800, mode: 'cash', paidThrough: 'Petty cash' });
    const waiting = (await get(owner, '/api/expenses?view=pending')).expenses;
    expect(waiting).toEqual([expect.objectContaining({ id: big.id, holderId: supId, rejectReason: null })]);
    expect((await call(app, owner, 'POST', `/api/expenses/${big.id}/approval`, { decision: 'approve' })).statusCode).toBe(200);
    expect(await costs()).toBe(2100);
    expect((await get(owner, `/api/projects/${projectId}/tools`)).budget.find((b: { costCode: string }) => b.costCode === 'Labour')).toMatchObject({ committed: 2100 });
    // Raising an approved amount asks again; lowering it does not.
    const put = (amount: number) => call(app, sup, 'PUT', `/api/expenses/${big.id}`, { date: day(), projectId, costCode: 'Labour', description: 'Unloading, 2 trucks', amount, mode: 'cash', paidThrough: 'Petty cash' });
    expect((await put(1500)).json().expense.approval).toBe('approved');
    expect((await put(4000)).json().expense.approval).toBe('pending');
    // Someone else's cash is not theirs to spend.
    expect((await spend(100, { holderId: (await get(owner, '/api/me')).user.id })).statusCode).toBe(403);
    const xml = (await call(app, owner, 'GET', `/api/reports/tally?from=${day(-5)}&to=${day()}`)).body;
    if (xml.includes('<ENVELOPE>')) expect(xml).toContain('Cash with ');
  });

  it('keeps a vendor’s rate card: a new rate ends the old one, and orders see the agreed rate', async () => {
    const add = (rates: object[]) => call(app, owner, 'POST', `/api/vendors/${vendorId}/rates`, { rates });
    expect((await call(app, sup, 'GET', `/api/vendors/${vendorId}/rates`)).statusCode).toBe(403);
    expect((await add([{ description: ply.description, unit: 'sheet', rate: 2900, validFrom: day(-30) }, { description: ply.description, unit: 'sheet', rate: 2800, minQty: 100, validFrom: day(-30) }])).statusCode).toBe(201);
    await add([{ description: 'bwp  plywood 18 MM', unit: 'sheet', rate: 2950, validFrom: day() }]);
    const rates = (await get(owner, `/api/vendors/${vendorId}/rates`)).rates.map((r: { rate: number; state: string; validTo: string | null }) => [r.rate, r.state, r.validTo]);
    expect(rates).toContainEqual([2900, 'ended', day(-1)]);
    expect(rates).toContainEqual([2950, 'current', null]);
    expect(rates).toContainEqual([2800, 'current', null]);
    const look = (await call(app, owner, 'POST', '/api/purchase/rates/lookup', { items: [{ description: ply.description, unit: 'sheet' }] })).json().items['bwp plywood 18 mm|sheet'];
    expect(look.agreed.map((a: { rate: number }) => a.rate)).toEqual([2800, 2950]);
    await add([{ description: 'Hettich hinge', unit: 'nos', rate: 180, gstRate: 18 }]);
    const list = (await get(owner, '/api/purchase/rates')).items;
    expect(list.find((x: { description: string }) => x.description === 'Hettich hinge')).toMatchObject({ orders: 0, best: null });
  });
});
