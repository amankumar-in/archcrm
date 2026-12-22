import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { runRecurringInvoices } from '../src/routes/invoices-more.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
let owner: Client;
let accounts: Client;
let contactId: string;
beforeAll(async () => {
  app = await freshApp();
  ({ owner, member: accounts } = await firmWithMember(app, 'accounts'));
  await call(app, owner, 'PATCH', '/api/workspace', { state: 'MH', gstin: '27AAPFU0939F1ZV', pincode: '411045', city: 'Pune', addressLine: 'Baner Road' });
  contactId = (await call(app, owner, 'POST', '/api/contacts', { type: 'client', name: 'Kavita Joshi', phone: '9822033333', state: 'MH' })).json().contact.id;
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

async function taxInvoice(c: Client, rate: number) {
  const inv = (await call(app, c, 'POST', '/api/invoices', { kind: 'tax', contactId })).json().invoice;
  await call(app, c, 'PUT', `/api/invoices/${inv.id}`, { contactId, clientName: 'Kavita Joshi', placeOfSupply: 'MH', invoiceDate: today, dueDate: today, items: [{ description: 'Interior design fee', hsnSac: '998391', unit: 'lumpsum', quantity: 1, rate, gstRate: 18 }] });
  return inv.id as string;
}

describe('payments received, advances and retainers', () => {
  it('takes an advance, uses it on an invoice, refunds the rest and lists it all', async () => {
    const adv = await call(app, accounts, 'POST', '/api/customer-advances', { contactId, receivedOn: today, amount: 30000, mode: 'upi', reference: 'UPI1', description: 'Booking advance for the 2BHK' });
    expect(adv.statusCode).toBe(201);
    const id = await taxInvoice(accounts, 20000);
    await call(app, accounts, 'POST', `/api/invoices/${id}/issue`, {});
    const open = (await call(app, accounts, 'GET', `/api/invoices/${id}/advances`)).json().advances;
    expect(open[0]).toMatchObject({ balance: 30000 });
    expect((await call(app, accounts, 'POST', `/api/invoices/${id}/apply-advances`, { lines: [{ advanceId: open[0].id, amount: 30000 }] })).statusCode).toBe(400);
    expect((await call(app, accounts, 'POST', `/api/invoices/${id}/apply-advances`, { lines: [{ advanceId: open[0].id, amount: 23600 }] })).statusCode).toBe(200);
    expect((await call(app, accounts, 'GET', `/api/invoices/${id}`)).json().invoice.status).toBe('paid');
    expect((await call(app, accounts, 'POST', `/api/customer-advances/${adv.json().advance.id}/refund`, { amount: 7000, refundedOn: today, mode: 'neft' })).statusCode).toBe(400);
    expect((await call(app, accounts, 'POST', `/api/customer-advances/${adv.json().advance.id}/refund`, { amount: 6400, refundedOn: today, mode: 'neft' })).json().left).toBe(0);
    const list = (await call(app, accounts, 'GET', '/api/payments-received?view=advance')).json().payments;
    expect(list[0]).toMatchObject({ type: 'advance', amount: 30000, unused: 0 });
  });

  it('bills a retainer, and its payment becomes an advance for the tax invoice', async () => {
    const ret = (await call(app, accounts, 'POST', '/api/invoices', { kind: 'retainer', contactId })).json().invoice;
    await call(app, accounts, 'PUT', `/api/invoices/${ret.id}`, { contactId, clientName: 'Kavita Joshi', placeOfSupply: 'MH', invoiceDate: today, items: [{ description: 'Retainer for design work', unit: 'lumpsum', quantity: 1, rate: 50000, gstRate: 0 }] });
    expect((await call(app, accounts, 'POST', `/api/invoices/${ret.id}/issue`, {})).json().invoice.number).toMatch(/^RET\//);
    await call(app, accounts, 'POST', `/api/invoices/${ret.id}/payments`, { amount: 50000, receivedOn: today, mode: 'neft' });
    expect((await call(app, accounts, 'GET', `/api/invoices/${ret.id}`)).json().invoice.status).toBe('paid');
    const id = await taxInvoice(accounts, 10000);
    await call(app, accounts, 'POST', `/api/invoices/${id}/issue`, {});
    const open = (await call(app, accounts, 'GET', `/api/invoices/${id}/advances`)).json().advances;
    expect(open.find((a: { retainer: boolean }) => a.retainer).balance).toBe(50000);
    expect((await call(app, accounts, 'GET', '/api/payments-received?view=retainer')).json().payments).toHaveLength(1);
  });
});

describe('recurring invoices', () => {
  it('makes an invoice on the next date and moves the date on', async () => {
    const res = await call(app, owner, 'POST', '/api/recurring-invoices', { profileName: 'AMC for Joshi villa', contactId, clientName: 'Kavita Joshi', placeOfSupply: 'MH', every: 1, unit: 'month', startOn: today, autoIssue: true, items: [{ description: 'Annual maintenance, monthly', hsnSac: '998719', unit: 'month', quantity: 1, rate: 5000, gstRate: 18 }] });
    expect(res.statusCode).toBe(201);
    const p = res.json().profile;
    expect(await runRecurringInvoices()).toBeGreaterThanOrEqual(1);
    const d = (await call(app, owner, 'GET', `/api/recurring-invoices/${p.id}`)).json();
    expect(d.invoices).toHaveLength(1);
    expect(d.invoices[0]).toMatchObject({ status: 'issued', total: 5900 });
    expect(d.profile.nextOn > today).toBe(true);
    await call(app, owner, 'POST', `/api/recurring-invoices/${p.id}/action`, { action: 'create' });
    await call(app, owner, 'POST', `/api/recurring-invoices/${p.id}/action`, { action: 'stop' });
    const after = (await call(app, owner, 'GET', '/api/recurring-invoices')).json().profiles[0];
    expect(after).toMatchObject({ status: 'stopped', made: 2, amount: 5900 });
  });
});

describe('approvals, e-invoice and the client portal', () => {
  it('holds a large invoice for an owner, then exports its e-invoice JSON and records the IRN', async () => {
    expect((await call(app, accounts, 'PUT', '/api/invoice-settings', { invoiceApprovalLimit: 100000, invoiceTemplate: 'detailed' })).statusCode).toBe(403);
    await call(app, owner, 'PUT', '/api/invoice-settings', { invoiceApprovalLimit: 100000, invoiceTemplate: 'detailed' });
    const id = await taxInvoice(accounts, 200000);
    const held = (await call(app, accounts, 'POST', `/api/invoices/${id}/issue`, {})).json();
    expect(held).toMatchObject({ pendingApproval: true, invoice: { status: 'pending_approval', number: null } });
    expect((await call(app, accounts, 'POST', `/api/invoices/${id}/approval`, { decision: 'approve' })).statusCode).toBe(403);
    const ok = (await call(app, owner, 'POST', `/api/invoices/${id}/approval`, { decision: 'approve' })).json();
    expect(ok.invoice.number).toMatch(/^INV\//);
    const json = (await call(app, owner, 'GET', `/api/invoices/einvoice.json?ids=${id}`)).json();
    expect(json[0]).toMatchObject({ Version: '1.1', DocDtls: { Typ: 'INV', No: ok.invoice.number }, SellerDtls: { Gstin: '27AAPFU0939F1ZV', Stcd: '27' }, ValDtls: { AssVal: 200000, CgstVal: 18000, SgstVal: 18000, TotInvVal: 236000 } });
    expect(json[0].ItemList[0]).toMatchObject({ IsServc: 'Y', HsnCd: '998391', GstRt: 18 });
    expect((await call(app, owner, 'PUT', `/api/invoices/${id}/irn`, { irn: 'abc' })).statusCode).toBe(400);
    const irn = 'a'.repeat(64);
    expect((await call(app, owner, 'PUT', `/api/invoices/${id}/irn`, { irn, ackNo: '112010036563310', signedQr: 'eyJhbGciOiJSUzI1NiIsImtpZCI6IkVEQz' })).statusCode).toBe(200);
    expect((await call(app, owner, 'GET', `/api/invoices/${id}`)).json().invoice).toMatchObject({ irn, irnAckNo: '112010036563310' });
  });

  it('gives the client one page with their invoices and what they owe', async () => {
    const p = (await call(app, owner, 'POST', `/api/contacts/${contactId}/portal`, {})).json();
    const page = (await app.inject({ method: 'GET', url: `/api/public/portal/${p.token}` })).json();
    expect(page.client.name).toBe('Kavita Joshi');
    expect(page.invoices.length).toBeGreaterThanOrEqual(3);
    // The paid retainer (₹50,000) is money in hand, so it comes off the oldest invoice, and is not shown again as an advance.
    expect(page.credit).toBe(0);
    expect(page.payable).toBe(236000 + 11800 + 5900 * 2 - 50000);
    expect(page.invoices.every((i: { token: string }) => Boolean(i.token))).toBe(true);
    await call(app, owner, 'POST', `/api/contacts/${contactId}/portal`, { enabled: false });
    expect((await app.inject({ method: 'GET', url: `/api/public/portal/${p.token}` })).statusCode).toBe(404);
    // Without Razorpay keys the client is told to pay by UPI or bank transfer.
    const inv = page.invoices.find((i: { balance: number }) => i.balance > 0);
    expect((await app.inject({ method: 'POST', url: `/api/public/invoices/${inv.token}/pay` })).statusCode).toBe(503);
  });
});
