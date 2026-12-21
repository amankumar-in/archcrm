import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
let owner: Client;
let accounts: Client;
let supervisor: Client;
let vendorId: string;
let projectId: string;
beforeAll(async () => {
  app = await freshApp();
  ({ owner, member: accounts } = await firmWithMember(app, 'accounts'));
  await call(app, owner, 'PATCH', '/api/workspace', { state: 'MH' });
  projectId = (await call(app, owner, 'POST', '/api/projects', { name: 'Kulkarni flat', clientName: 'Mrs. Kulkarni', siteAddress: 'Baner, Pune' })).json().project.id;
  vendorId = (await call(app, owner, 'POST', '/api/contacts', { type: 'vendor', name: 'Suresh Pawar', company: 'Pawar Carpentry Works', phone: '9822055555', state: 'MH' })).json().contact.id;
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
const daysAgo = (n: number) => new Date(Date.parse(`${today}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);

describe('vendors, bills and payments', () => {
  it('keeps the vendor’s terms, TDS and MSME status, and applies them to a new bill', async () => {
    const bad = await call(app, owner, 'PUT', `/api/vendors/${vendorId}/profile`, { pan: 'BAD', msme: true });
    expect(bad.statusCode).toBe(400);
    const saved = await call(app, owner, 'PUT', `/api/vendors/${vendorId}/profile`, { gstTreatment: 'registered', pan: 'abcpp1234k', msme: true, paymentTermsDays: 30, tdsSection: '194C', tdsRate: 1, bankIfsc: 'hdfc0001234', bankAccountNumber: '50100123456789' });
    expect(saved.statusCode).toBe(200);
    expect(saved.json().profile).toMatchObject({ pan: 'ABCPP1234K', bankIfsc: 'HDFC0001234' });
    const res = await call(app, owner, 'POST', '/api/purchase-bills', {
      vendorId,
      projectId,
      vendorName: 'Pawar Carpentry Works',
      vendorState: 'MH',
      vendorBillNumber: 'PCW/112',
      billDate: daysAgo(40),
      items: [
        { description: 'Wardrobe carcass labour', unit: 'sqft', quantity: 100, rate: 450, gstRate: 18, costCode: 'Carpentry' },
        { description: 'Site cleaning', unit: 'lot', quantity: 1, rate: 2000, gstRate: 18, itcEligible: false },
      ],
    });
    expect(res.statusCode).toBe(201);
    const bill = res.json().bill;
    // Net 30 from the vendor, TDS 1% of the value before GST.
    expect(bill).toMatchObject({ paymentTermsDays: 30, dueDate: daysAgo(10), tdsSection: '194C', taxable: 47_000, tdsAmount: 470, total: 55_460 });
    const detail = (await call(app, owner, 'GET', `/api/purchase-bills/${bill.id}`)).json();
    expect(detail).toMatchObject({ balance: 54_990, overdueDays: 10, msmeDaysLeft: 5 });
    expect(detail.itc.blocked).toBe(360);
    expect(detail.history[0].text).toContain('Bill created');
    const overdue = (await call(app, accounts, 'GET', '/api/purchase-bills?view=overdue')).json();
    expect(overdue.bills.map((b: { id: string }) => b.id)).toContain(bill.id);
    expect(overdue.overdue).toBe(54_990);
    expect((await call(app, owner, 'GET', '/api/purchase-bills?view=paid')).json().bills).toHaveLength(0);
  });

  it('keeps an overpayment as an advance only when asked, and uses it on the next bill', async () => {
    const [bill] = (await call(app, owner, 'GET', '/api/purchase-bills')).json().bills;
    const over = await call(app, owner, 'POST', `/api/purchase-bills/${bill.id}/payments`, { amount: 60_000, paidOn: today, mode: 'neft', paidThrough: 'HDFC current', reference: 'UTR1' });
    expect(over.statusCode).toBe(409);
    const kept = await call(app, owner, 'POST', `/api/purchase-bills/${bill.id}/payments`, { amount: 60_000, paidOn: today, mode: 'neft', paidThrough: 'HDFC current', reference: 'UTR1', keepExcess: true });
    expect(kept.statusCode).toBe(201);
    expect(kept.json().excess).toBe(5010);
    const after = (await call(app, owner, 'GET', `/api/purchase-bills/${bill.id}`)).json();
    expect(after.bill.status).toBe('paid');
    expect(after.paidThrough).toContain('HDFC current');
    const second = (await call(app, owner, 'POST', '/api/purchase-bills', { vendorId, vendorName: 'Pawar Carpentry Works', vendorState: 'MH', billDate: today, items: [{ description: 'Shutter fixing', unit: 'nos', quantity: 10, rate: 800, gstRate: 18 }] })).json().bill;
    const d2 = (await call(app, owner, 'GET', `/api/purchase-bills/${second.id}`)).json();
    expect(d2.credits).toHaveLength(1);
    const use = await call(app, owner, 'POST', `/api/purchase-bills/${second.id}/apply-credits`, { lines: [{ creditId: d2.credits[0].id, amount: 5010 }] });
    expect(use.statusCode).toBe(200);
    const vendor = (await call(app, owner, 'GET', `/api/vendors/${vendorId}`)).json();
    expect(vendor.summary.credits).toBe(0);
    expect(vendor.summary.payables).toBe(9440 - 80 - 5010);
    const statement = (await call(app, owner, 'GET', `/api/vendors/${vendorId}/statement?from=${daysAgo(60)}`)).json();
    expect(statement.closing).toBe(vendor.summary.payables);
  });

  it('pays several bills at once and needs a reason to void', async () => {
    const open = (await call(app, owner, 'GET', '/api/purchase-bills?view=open')).json().bills;
    expect(open).toHaveLength(1);
    const bulk = await call(app, accounts, 'POST', '/api/purchase-bills/bulk-payment', { paidOn: today, mode: 'upi', paidThrough: 'Bank account', lines: [{ billId: open[0].id, amount: open[0].balance }] });
    expect(bulk.statusCode).toBe(201);
    expect((await call(app, owner, 'GET', '/api/purchase-bills?view=open')).json().bills).toHaveLength(0);
    const draft = (await call(app, owner, 'POST', '/api/purchase-bills', { vendorName: 'Walk-in hardware', billDate: today, items: [{ description: 'Screws', unit: 'nos', quantity: 1, rate: 500, gstRate: 18 }] })).json().bill;
    expect((await call(app, owner, 'POST', `/api/purchase-bills/${draft.id}/void`, {})).statusCode).toBe(400);
    expect((await call(app, owner, 'POST', `/api/purchase-bills/${draft.id}/void`, { reason: 'Entered twice' })).json().bill).toMatchObject({ status: 'void', voidReason: 'Entered twice' });
    const copy = await call(app, owner, 'POST', `/api/purchase-bills/${draft.id}/clone`);
    expect(copy.json().bill).toMatchObject({ status: 'open', vendorName: 'Walk-in hardware', total: 590 });
  });

  it('uses an advance paid on an order when the order is billed', async () => {
    const po = (await call(app, owner, 'POST', '/api/purchase-orders', { projectId, vendorId })).json().order;
    await call(app, owner, 'PUT', `/api/purchase-orders/${po.id}`, { vendorId, vendorName: 'Pawar Carpentry Works', vendorState: 'MH', orderDate: today, items: [{ description: 'Kitchen shutters', unit: 'sqft', quantity: 50, rate: 1000, gstRate: 18 }] });
    expect((await call(app, owner, 'POST', '/api/vendor-credits', { kind: 'advance', orderId: po.id, date: today, amount: 20_000, mode: 'neft' })).statusCode).toBe(400);
    await call(app, owner, 'POST', `/api/purchase-orders/${po.id}/status`, { status: 'sent' });
    const adv = await call(app, owner, 'POST', '/api/vendor-credits', { kind: 'advance', orderId: po.id, date: today, amount: 20_000, mode: 'neft', reference: 'UTR9' });
    expect(adv.statusCode).toBe(201);
    const billed = (await call(app, owner, 'POST', `/api/purchase-orders/${po.id}/bill`)).json().bill;
    const d = (await call(app, owner, 'GET', `/api/purchase-bills/${billed.id}`)).json();
    expect(d.payments[0]).toMatchObject({ amount: 20_000, mode: 'advance' });
    expect(d.bill.status).toBe('partially_paid');
    const order = (await call(app, owner, 'GET', `/api/purchase-orders/${po.id}`)).json();
    expect(order.advances[0].used).toBe(20_000);
    expect(order.history.map((h: { text: string }) => h.text).join(' ')).toContain('Converted to BILL-');
  });
});

describe('purchase order approval and changes', () => {
  it('holds an order above the limit for an owner, and lets the owner approve it', async () => {
    expect((await call(app, accounts, 'PUT', '/api/purchase-settings', { poApprovalLimit: 100_000 })).statusCode).toBe(403);
    await call(app, owner, 'PUT', '/api/purchase-settings', { poApprovalLimit: 100_000 });
    const po = (await call(app, accounts, 'POST', '/api/purchase-orders', { projectId, vendorId })).json().order;
    await call(app, accounts, 'PUT', `/api/purchase-orders/${po.id}`, { vendorId, vendorName: 'Pawar Carpentry Works', vendorState: 'MH', orderDate: today, items: [{ description: 'Italian marble', unit: 'sqft', quantity: 400, rate: 450, gstRate: 18 }] });
    const sent = await call(app, accounts, 'POST', `/api/purchase-orders/${po.id}/status`, { status: 'sent' });
    expect(sent.json().order.status).toBe('pending_approval');
    expect((await call(app, accounts, 'POST', `/api/purchase-orders/${po.id}/approval`, { decision: 'approve' })).statusCode).toBe(403);
    expect((await call(app, owner, 'POST', `/api/purchase-orders/${po.id}/approval`, { decision: 'reject' })).statusCode).toBe(400);
    const ok = await call(app, owner, 'POST', `/api/purchase-orders/${po.id}/approval`, { decision: 'approve' });
    expect(ok.json().order.status).toBe('sent');
    const d = (await call(app, accounts, 'GET', `/api/purchase-orders/${po.id}`)).json();
    expect(d.approval.approvedByName).toBeTruthy();
    // Cancel part of what is still due; the expected date moves with a note.
    const item = d.items[0];
    expect((await call(app, accounts, 'POST', `/api/purchase-orders/${po.id}/cancel-items`, { lines: [{ itemId: item.id, quantity: 500 }] })).statusCode).toBe(400);
    expect((await call(app, accounts, 'POST', `/api/purchase-orders/${po.id}/cancel-items`, { lines: [{ itemId: item.id, quantity: 100 }], reason: 'Client reduced the area' })).statusCode).toBe(200);
    expect((await call(app, accounts, 'POST', `/api/purchase-orders/${po.id}/expected-date`, { date: today, note: '' })).statusCode).toBe(400);
    await call(app, accounts, 'POST', `/api/purchase-orders/${po.id}/expected-date`, { date: today, note: 'Quarry delay' });
    const rec = await call(app, accounts, 'POST', `/api/purchase-orders/${po.id}/receipts`, { receivedOn: today, challanNumber: 'DC-77', vehicleNumber: 'mh12 ab 1234', ewayBillNumber: '123456789012', lines: [{ itemId: item.id, quantity: 300 }] });
    expect(rec.statusCode).toBe(201);
    expect(rec.json().receipt.vehicleNumber).toBe('MH12 AB 1234');
    const after = (await call(app, accounts, 'GET', `/api/purchase-orders/${po.id}`)).json();
    expect(after.order.status).toBe('received');
    const list = (await call(app, accounts, 'GET', '/api/purchase-orders')).json().orders;
    expect(list.find((o: { id: string }) => o.id === po.id).billedStatus).toBe('unbilled');
    const copy = await call(app, accounts, 'POST', `/api/purchase-orders/${po.id}/clone`);
    expect(copy.json().order).toMatchObject({ status: 'draft' });
  });
});

describe('site expenses', () => {
  it('records petty cash with a receipt, and site staff see only their own', async () => {
    ({ member: supervisor } = await firmWithMember(app, 'site_supervisor'));
    const e = await call(app, owner, 'POST', '/api/expenses', { date: today, projectId, costCode: 'Labour', description: 'Unloading tiles', amount: 1180, gstRate: 18, mode: 'cash', paidThrough: 'Petty cash', billable: true });
    expect(e.statusCode).toBe(201);
    expect(e.json().expense).toMatchObject({ taxable: 1000, gst: 180, number: 1 });
    expect((await call(app, owner, 'POST', '/api/expenses', { date: today, costCode: 'Labour', description: 'x', amount: 10, mode: 'cash', paidThrough: 'Cash', reverseCharge: true })).statusCode).toBe(400);
    const list = (await call(app, accounts, 'GET', '/api/expenses?view=unbilled')).json();
    expect(list.total).toBe(1180);
    expect(list.expenses[0].status).toBe('unbilled');
    // A supervisor in another firm sees none of this firm's expenses.
    expect((await call(app, supervisor, 'GET', `/api/expenses/${e.json().expense.id}`)).statusCode).toBe(404);
    const boundary = '----r';
    const payload = Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="receipt.jpg"\r\nContent-Type: image/jpeg\r\n\r\nJPEGDATA\r\n--${boundary}--\r\n`);
    const up = await app.inject({ method: 'POST', url: `/api/expenses/${e.json().expense.id}/receipt`, payload, headers: { cookie: owner.cookie, 'x-workspace-id': owner.workspaceId!, 'content-type': `multipart/form-data; boundary=${boundary}` } });
    expect(up.statusCode).toBe(200);
    expect((await call(app, owner, 'GET', `/api/expenses/${e.json().expense.id}`)).json().expense.hasReceipt).toBe(true);
  });
});
