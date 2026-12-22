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

const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

describe('site operations', () => {
  let owner: Client;
  let supervisor: Client;
  let projectId: string;
  let otherId: string;
  let vendorId: string;

  it('site asks for material, the office approves and orders it on a PO', async () => {
    ({ owner, member: supervisor } = await firmWithMember(app, 'site_supervisor'));
    await call(app, owner, 'PATCH', '/api/workspace', { state: 'MH' });
    const members = (await call(app, owner, 'GET', '/api/members')).json().members as Array<{ userId: string; roleKey: string }>;
    const supervisorId = members.find((m) => m.roleKey === 'site_supervisor')!.userId;
    projectId = (await call(app, owner, 'POST', '/api/projects', { name: 'Kulkarni flat', clientName: 'Mr. Kulkarni', contractValue: 1180000, supervisorId })).json().project.id;
    otherId = (await call(app, owner, 'POST', '/api/projects', { name: 'Desai villa', clientName: 'Ms. Desai', supervisorId })).json().project.id;
    vendorId = (await call(app, owner, 'POST', '/api/contacts', { type: 'vendor', name: 'Shree Plywood', phone: '9822012399', state: 'MH' })).json().contact.id;

    const made = await call(app, supervisor, 'POST', '/api/material-requests', { projectId, neededBy: today, items: [{ description: 'BWP plywood 18 mm', unit: 'sheet', quantity: 20 }] });
    expect(made.statusCode).toBe(201);
    const mr = made.json().request;
    expect(mr).toMatchObject({ number: 1, status: 'requested' });
    // Site staff can't approve. A rejected request can't be ordered; ordering a waiting one approves it.
    expect((await call(app, supervisor, 'PATCH', `/api/material-requests/${mr.id}`, { action: 'approve' })).statusCode).toBe(403);
    const no = (await call(app, supervisor, 'POST', '/api/material-requests', { projectId, items: [{ description: 'Teak veneer', unit: 'sheet', quantity: 2 }] })).json().request;
    await call(app, owner, 'PATCH', `/api/material-requests/${no.id}`, { action: 'reject', reason: 'In stock' });
    expect((await call(app, owner, 'POST', '/api/purchase-orders', { vendorId, fromRequest: no.id })).statusCode).toBe(400);
    expect((await call(app, owner, 'PATCH', `/api/material-requests/${mr.id}`, { action: 'reject' })).statusCode).toBe(400);
    expect((await call(app, owner, 'PATCH', `/api/material-requests/${mr.id}`, { action: 'approve' })).json().request.status).toBe('approved');

    const po = (await call(app, owner, 'POST', '/api/purchase-orders', { vendorId, fromRequest: mr.id })).json().order;
    const detail = (await call(app, owner, 'GET', `/api/purchase-orders/${po.id}`)).json();
    expect(detail.order.projectId).toBe(projectId);
    expect(detail.items).toHaveLength(1);
    expect(detail.items[0]).toMatchObject({ description: 'BWP plywood 18 mm', unit: 'sheet', quantity: 20, rateEstimated: true });
    const list = (await call(app, supervisor, 'GET', `/api/material-requests?projectId=${projectId}`)).json().requests;
    expect(list.find((r: { id: string }) => r.id === mr.id)).toMatchObject({ status: 'ordered', purchaseOrderId: po.id });
    expect((await call(app, owner, 'POST', '/api/purchase-orders', { vendorId, fromRequest: mr.id })).statusCode).toBe(400);

    // Price and send it, then the site receives 18 sheets: that is the stock on site.
    await call(app, owner, 'PUT', `/api/purchase-orders/${po.id}`, { projectId, vendorId, vendorName: 'Shree Plywood', vendorGstin: '27AAPFU0939F1ZV', vendorState: 'MH', orderDate: today, items: [{ description: 'BWP plywood 18 mm', unit: 'sheet', quantity: 20, rate: 3000, gstRate: 18 }] });
    await call(app, owner, 'POST', `/api/purchase-orders/${po.id}/status`, { status: 'sent' });
    const item = (await call(app, owner, 'GET', `/api/purchase-orders/${po.id}`)).json().items[0];
    expect((await call(app, supervisor, 'POST', `/api/purchase-orders/${po.id}/receipts`, { receivedOn: today, lines: [{ itemId: item.id, quantity: 18 }] })).statusCode).toBe(201);
  });

  it('keeps stock on site: delivered in, used and sent to another site out, never below zero', async () => {
    const s = (await call(app, supervisor, 'GET', `/api/projects/${projectId}/stock`)).json().stock;
    expect(s).toEqual([{ material: 'BWP plywood 18 mm', unit: 'sheet', received: 18, movedIn: 0, used: 0, movedOut: 0, inStock: 18 }]);
    expect((await call(app, supervisor, 'POST', `/api/projects/${projectId}/stock`, { kind: 'used', material: 'BWP plywood 18 mm', unit: 'sheet', quantity: 12 })).statusCode).toBe(201);
    expect((await call(app, supervisor, 'POST', `/api/projects/${projectId}/stock`, { kind: 'transfer_out', material: 'BWP plywood 18 mm', unit: 'sheet', quantity: 4, otherProjectId: otherId })).statusCode).toBe(201);
    const over = await call(app, supervisor, 'POST', `/api/projects/${projectId}/stock`, { kind: 'used', material: 'BWP plywood 18 mm', unit: 'sheet', quantity: 3 });
    expect(over.statusCode).toBe(400);
    expect(over.json().message).toMatch(/Only 2 sheet/);
    const after = (await call(app, supervisor, 'GET', `/api/projects/${projectId}/stock`)).json().stock[0];
    expect(after).toMatchObject({ used: 12, movedOut: 4, inStock: 2 });
    const other = (await call(app, supervisor, 'GET', `/api/projects/${otherId}/stock`)).json().stock[0];
    expect(other).toMatchObject({ material: 'BWP plywood 18 mm', movedIn: 4, inStock: 4 });
  });

  it('records daily labour, hides wages from site staff, and counts it in the project margin', async () => {
    const contractor = (await call(app, owner, 'POST', '/api/contacts', { type: 'vendor', name: 'Ramesh Carpentry', phone: '9822012398' })).json().contact.id;
    const add = await call(app, owner, 'POST', `/api/projects/${projectId}/labour`, { date: today, trade: 'carpenter', contractorId: contractor, workers: 4, halfDays: 1, overtimeHours: 4, dailyRate: 1000 });
    expect(add.statusCode).toBe(201);
    // 4 × 1000 + half a day 500 + 4 hours overtime at 1000/8 = 5,000
    expect(add.json().attendance.amount).toBe(5000);
    expect((await call(app, supervisor, 'POST', `/api/projects/${projectId}/labour`, { date: '2099-01-01', trade: 'helper', workers: 1, dailyRate: 600 })).statusCode).toBe(400);
    // Site staff mark attendance without seeing wages: the rate carries over from the last day for that trade and contractor.
    const site = await call(app, supervisor, 'POST', `/api/projects/${otherId}/labour`, { date: today, trade: 'carpenter', contractorId: contractor, workers: 2, dailyRate: 1 });
    expect(site.json().attendance.dailyRate).toBe(1000);
    const seen = (await call(app, supervisor, 'GET', `/api/projects/${projectId}/labour`)).json();
    expect(seen).toMatchObject({ manDays: 4.5, total: null });
    expect(seen.attendance[0].amount).toBeNull();
    const own = (await call(app, owner, 'GET', `/api/projects/${projectId}/labour`)).json();
    expect(own).toMatchObject({ total: 5000, contractors: [{ id: contractor, name: 'Ramesh Carpentry', manDays: 4.5, amount: 5000 }] });

    // Contract 11,80,000 with GST = 10,00,000 before GST; costs: PO 60,000 + labour 5,000.
    const f = (await call(app, owner, 'GET', `/api/figures?projects=${projectId}`)).json();
    const pf = (f.projects ?? f)[projectId] ?? (Array.isArray(f.projects) ? f.projects.find((x: { id: string }) => x.id === projectId) : undefined);
    expect(pf).toMatchObject({ labour: 5000, purchases: 60000, margin: 1000000 - 60000 - 5000 });
  });
});
