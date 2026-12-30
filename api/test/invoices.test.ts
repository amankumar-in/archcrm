import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { financialYear } from '../src/routes/invoices.js';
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

const short = financialYear(new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10)).slice(2).replace('-', '');

describe('invoices', () => {
  let owner: Client;
  let designer: Client;
  let invId: string;
  let projectId: string;

  it('works out the Indian financial year', () => {
    expect(financialYear('2026-03-31')).toBe('2025-26');
    expect(financialYear('2026-04-01')).toBe('2026-27');
  });

  it('drafts without a number, totals GST, and numbers it per financial year when issued', async () => {
    ({ owner, member: designer } = await firmWithMember(app, 'designer'));
    await call(app, owner, 'PATCH', '/api/workspace', { state: 'MH', gstin: '27AAPFU0939F1ZV' });
    const draft = (await call(app, owner, 'POST', '/api/invoices', { kind: 'tax' })).json().invoice;
    expect(draft.number).toBeNull();
    invId = draft.id;
    const save = await call(app, owner, 'PUT', `/api/invoices/${invId}`, {
      clientName: 'Rohan Mehta',
      placeOfSupply: 'MH',
      invoiceDate: today,
      dueDate: today,
      items: [
        { description: 'Interior design fee', hsnSac: '998391', unit: 'lumpsum', quantity: 1, rate: 100000, gstRate: 18 },
        { description: 'Hinges', unit: 'pair', quantity: 10, rate: 250, gstRate: 5 },
      ],
    });
    expect(save.statusCode).toBe(200);
    expect(save.json().totals).toMatchObject({ taxable: 102500, cgst: 9062.5, sgst: 9062.5, igst: 0, total: 120625 });
    const issued = await call(app, owner, 'POST', `/api/invoices/${invId}/issue`, {});
    const first = /^INV\/\d{4}\/(\d{5})$/.exec(issued.json().invoice.number);
    expect(first, issued.json().invoice.number).toBeTruthy();
    expect((await call(app, owner, 'PUT', `/api/invoices/${invId}`, { clientName: 'x', invoiceDate: today, items: [] })).statusCode).toBe(400);
    // The next one is one more; proformas have their own series.
    const second = (await call(app, owner, 'POST', '/api/invoices', {})).json().invoice;
    await call(app, owner, 'PUT', `/api/invoices/${second.id}`, { clientName: 'B', placeOfSupply: 'MH', invoiceDate: today, items: [{ description: 'Fee', quantity: 1, rate: 1000, gstRate: 18 }] });
    expect((await call(app, owner, 'POST', `/api/invoices/${second.id}/issue`, {})).json().invoice.number).toBe(`INV/${short}/${Number(first![1]) + 1}`);
    const pi = (await call(app, owner, 'POST', '/api/invoices', { kind: 'proforma' })).json().invoice;
    await call(app, owner, 'PUT', `/api/invoices/${pi.id}`, { clientName: 'C', placeOfSupply: 'MH', invoiceDate: today, items: [{ description: 'Advance', quantity: 1, rate: 5000, gstRate: 18 }] });
    expect((await call(app, owner, 'POST', `/api/invoices/${pi.id}/issue`, {})).json().invoice.number).toMatch(/^PI\/\d{4}\/\d{5}$/);
    const tax = await call(app, owner, 'POST', `/api/invoices/${pi.id}/convert`, {});
    expect(tax.statusCode).toBe(201);
    expect(tax.json().invoice).toMatchObject({ kind: 'tax', number: null, proformaId: pi.id });
  });

  it('records part and full payments, refuses overpayment, and lists overdue money', async () => {
    expect((await call(app, owner, 'POST', `/api/invoices/${invId}/payments`, { amount: 20625, receivedOn: today, mode: 'upi', reference: 'UTR1' })).statusCode).toBe(201);
    let d = (await call(app, owner, 'GET', `/api/invoices/${invId}`)).json();
    expect(d).toMatchObject({ paid: 20625, balance: 100000 });
    expect(d.invoice.status).toBe('partly_paid');
    const over = await call(app, owner, 'POST', `/api/invoices/${invId}/payments`, { amount: 100001, receivedOn: today, mode: 'neft' });
    expect(over.json().message).toMatch(/Only ₹1,00,000 is still due/);
    await call(app, owner, 'POST', `/api/invoices/${invId}/payments`, { amount: 100000, receivedOn: today, mode: 'neft' });
    d = (await call(app, owner, 'GET', `/api/invoices/${invId}`)).json();
    expect(d.invoice.status).toBe('paid');
    expect((await call(app, owner, 'POST', `/api/invoices/${invId}/void`, { reason: 'Wrong client' })).statusCode).toBe(400);
    const list = (await call(app, owner, 'GET', '/api/invoices?tab=unpaid')).json();
    expect(list.invoices).toHaveLength(1);
    expect(list.summary.outstanding).toBe(1180);
    // Undo a payment: status goes back.
    await call(app, owner, 'DELETE', `/api/invoices/${invId}/payments/${d.payments[0].id}`);
    expect((await call(app, owner, 'GET', `/api/invoices/${invId}`)).json().invoice.status).toBe('partly_paid');
  });

  it('bills a project milestone and records the payment on the project', async () => {
    projectId = (await call(app, owner, 'POST', '/api/projects', { name: 'Mehta 3BHK', clientName: 'Rohan Mehta', siteAddress: 'Baner, Pune', contractValue: 1180000 })).json().project.id;
    const detail = (await call(app, owner, 'GET', `/api/projects/${projectId}`)).json();
    const advance = detail.milestones[0];
    const draft = (await call(app, owner, 'POST', '/api/invoices', { milestoneId: advance.id })).json().invoice;
    const d = (await call(app, owner, 'GET', `/api/invoices/${draft.id}`)).json();
    expect(d.items).toHaveLength(1);
    expect(Number(d.invoice.total)).toBeCloseTo(advance.due, -1);
    await call(app, owner, 'POST', `/api/invoices/${draft.id}/issue`, {});
    await call(app, owner, 'POST', `/api/invoices/${draft.id}/payments`, { amount: 50000, receivedOn: today, mode: 'upi' });
    const after = (await call(app, owner, 'GET', `/api/projects/${projectId}`)).json();
    expect(after.received).toBe(50000);
    expect(after.payments[0].invoiceId).toBe(draft.id);
  });

  it('takes TDS with a payment, and reduces an invoice with a credit note', async () => {
    const inv = (await call(app, owner, 'POST', '/api/invoices', {})).json().invoice;
    await call(app, owner, 'PUT', `/api/invoices/${inv.id}`, { clientName: 'Acme Builders', placeOfSupply: 'MH', clientGstin: '27AAPFU0939F1ZV', invoiceDate: today, items: [{ description: 'Design fee', quantity: 1, rate: 100000, gstRate: 18 }] });
    await call(app, owner, 'POST', `/api/invoices/${inv.id}/issue`, {});
    // ₹1,18,000: the client pays ₹1,06,000 and deducts ₹10,000 TDS, leaving ₹2,000.
    expect((await call(app, owner, 'POST', `/api/invoices/${inv.id}/payments`, { amount: 106000, tds: 10000, receivedOn: today, mode: 'neft' })).statusCode).toBe(201);
    let d = (await call(app, owner, 'GET', `/api/invoices/${inv.id}`)).json();
    expect(d).toMatchObject({ paid: 116000, balance: 2000 });
    // A credit note for the ₹2,000 (₹1,694.92 + 18%) closes it.
    const cn = (await call(app, owner, 'POST', `/api/invoices/${inv.id}/credit-note`, {})).json().invoice;
    expect(cn.kind).toBe('credit_note');
    const big = await call(app, owner, 'PUT', `/api/invoices/${cn.id}`, { clientName: 'Acme Builders', placeOfSupply: 'MH', invoiceDate: today, items: [{ description: 'Discount agreed', quantity: 1, rate: 5000, gstRate: 18 }], creditReason: 'discount' });
    expect(big.statusCode).toBe(200);
    expect((await call(app, owner, 'POST', `/api/invoices/${cn.id}/issue`, {})).json().message).toMatch(/more than the ₹2,000 still open/);
    await call(app, owner, 'PUT', `/api/invoices/${cn.id}`, { clientName: 'Acme Builders', placeOfSupply: 'MH', invoiceDate: today, items: [{ description: 'Discount agreed', quantity: 1, rate: 1694.92, gstRate: 18 }], creditReason: 'discount' });
    const issued = (await call(app, owner, 'POST', `/api/invoices/${cn.id}/issue`, {})).json().invoice;
    expect(issued.number).toMatch(/^CN\/\d{4}\/\d{5}$/);
    d = (await call(app, owner, 'GET', `/api/invoices/${inv.id}`)).json();
    expect(d.invoice.status).toBe('paid');
    expect(d).toMatchObject({ paid: 116000, credited: 2000, balance: 0 });
    expect(d.credits).toHaveLength(1);
  });

  it('adds to an issued invoice with a debit note, collected like an invoice', async () => {
    const inv = (await call(app, owner, 'POST', '/api/invoices', {})).json().invoice;
    await call(app, owner, 'PUT', `/api/invoices/${inv.id}`, { clientName: 'Kaya Homes', placeOfSupply: 'MH', clientGstin: '27AAPFU0939F1ZV', invoiceDate: today, items: [{ description: 'Kitchen carpentry', quantity: 1, rate: 200000, gstRate: 18 }] });
    await call(app, owner, 'POST', `/api/invoices/${inv.id}/issue`, {});
    // A proforma or draft cannot take one.
    const pi = (await call(app, owner, 'POST', '/api/invoices', { kind: 'proforma' })).json().invoice;
    expect((await call(app, owner, 'POST', `/api/invoices/${pi.id}/debit-note`, {})).statusCode).toBe(400);
    const dn = (await call(app, owner, 'POST', `/api/invoices/${inv.id}/debit-note`, {})).json().invoice;
    expect(dn).toMatchObject({ kind: 'debit_note', creditForId: inv.id, clientName: 'Kaya Homes' });
    expect(Number(dn.total)).toBe(0);
    await call(app, owner, 'PUT', `/api/invoices/${dn.id}`, { clientName: 'Kaya Homes', placeOfSupply: 'MH', clientGstin: '27AAPFU0939F1ZV', invoiceDate: today, items: [{ description: 'Extra loft shutters', quantity: 2, rate: 5000, gstRate: 18 }] });
    expect((await call(app, owner, 'POST', `/api/invoices/${dn.id}/issue`, {})).json().message).toMatch(/reason for the debit note/);
    await call(app, owner, 'PUT', `/api/invoices/${dn.id}`, { clientName: 'Kaya Homes', placeOfSupply: 'MH', clientGstin: '27AAPFU0939F1ZV', invoiceDate: today, items: [{ description: 'Extra loft shutters', quantity: 2, rate: 5000, gstRate: 18 }], creditReason: 'extra_work' });
    const issued = (await call(app, owner, 'POST', `/api/invoices/${dn.id}/issue`, {})).json().invoice;
    expect(issued.number).toMatch(/^DN\/\d{4}\/\d{5}$/);
    // It is owed like an invoice: unpaid tab, payment, paid.
    const unpaid = (await call(app, owner, 'GET', '/api/invoices?tab=unpaid')).json().invoices.map((x: { id: string }) => x.id);
    expect(unpaid).toContain(dn.id);
    expect((await call(app, owner, 'GET', '/api/invoices?tab=credit')).json().invoices.map((x: { id: string }) => x.id)).toContain(dn.id);
    expect((await call(app, owner, 'POST', `/api/invoices/${dn.id}/payments`, { amount: 11800, receivedOn: today, mode: 'upi' })).statusCode).toBe(201);
    expect((await call(app, owner, 'GET', `/api/invoices/${dn.id}`)).json().invoice.status).toBe('paid');
    // GSTR-1 style register lists it as a debit note.
    const reg = await call(app, owner, 'GET', `/api/invoices/export?from=${today}&to=${today}`);
    expect(reg.body).toContain('Debit note B2B');
    // The original invoice lists it.
    expect(JSON.stringify((await call(app, owner, 'GET', `/api/invoices/${inv.id}`)).json().debits)).toContain('DN/');
  });

  it('refuses a project invoice payment beyond the contract', async () => {
    const p = (await call(app, owner, 'POST', '/api/projects', { name: 'Small job', clientName: 'Mr. Rao', contractValue: 10000 })).json().project;
    await call(app, owner, 'POST', `/api/projects/${p.id}/payments`, { amount: 10000, receivedOn: today, mode: 'cash' });
    const inv = (await call(app, owner, 'POST', '/api/invoices', { projectId: p.id })).json().invoice;
    expect(inv.clientName).toBe('Mr. Rao');
    await call(app, owner, 'PUT', `/api/invoices/${inv.id}`, { projectId: p.id, clientName: 'Mr. Rao', invoiceDate: today, items: [{ description: 'Balance', quantity: 1, rate: 1000, gstRate: 0 }] });
    await call(app, owner, 'POST', `/api/invoices/${inv.id}/issue`, {});
    // The project is already paid in full, so the invoice's payment is refused, as on the project page.
    const res = await call(app, owner, 'POST', `/api/invoices/${inv.id}/payments`, { amount: 1000, receivedOn: today, mode: 'cash' });
    expect(res.statusCode).toBe(400);
    expect(res.json().message).toMatch(/already paid in full/);
    const d = (await call(app, owner, 'GET', `/api/invoices/${inv.id}`)).json();
    expect(d.projectBilling).toMatchObject({ contract: 10000, received: 10000 });
  });

  it('applies money already received on the project to an invoice, splitting a payment', async () => {
    const p = (await call(app, owner, 'POST', '/api/projects', { name: 'Advance job', clientName: 'Ms. Iyer', contractValue: 100000 })).json().project;
    await call(app, owner, 'POST', `/api/projects/${p.id}/payments`, { amount: 30000, receivedOn: today, mode: 'upi' });
    const inv = (await call(app, owner, 'POST', '/api/invoices', { projectId: p.id })).json().invoice;
    await call(app, owner, 'PUT', `/api/invoices/${inv.id}`, { projectId: p.id, clientName: 'Ms. Iyer', invoiceDate: today, items: [{ description: 'Design stage', quantity: 1, rate: 20000, gstRate: 0 }] });
    await call(app, owner, 'POST', `/api/invoices/${inv.id}/issue`, {});
    // Issuing applies the money already received, splitting the payment (Zoho applies a customer's credits).
    expect((await call(app, owner, 'POST', `/api/invoices/${inv.id}/apply-payments`, {})).statusCode).toBe(400);
    const after = (await call(app, owner, 'GET', `/api/invoices/${inv.id}`)).json();
    expect(after).toMatchObject({ paid: 20000, balance: 0 });
    expect(after.invoice.status).toBe('paid');
    expect(after.projectBilling.unapplied).toBe(10000);
    expect((await call(app, owner, 'GET', `/api/projects/${p.id}`)).json().received).toBe(30000);
  });

  it('keeps invoices away from roles without access and shares a public link', async () => {
    expect((await call(app, designer, 'GET', '/api/invoices')).statusCode).toBe(403);
    const share = (await call(app, owner, 'POST', `/api/invoices/${invId}/share`, {})).json();
    const pub = await app.inject({ method: 'GET', url: `/api/public/invoices/${share.token}` });
    expect(pub.statusCode).toBe(200);
    expect(pub.json().invoice.number).toMatch(/^INV\//);
    expect(pub.json().invoice.createdBy).toBeUndefined();
  });
});

describe('invoice follow-ups', () => {
  it('reminds, writes off and reopens, copies, bills project expenses, and ages what clients owe', async () => {
    const { owner } = await firmWithMember(app, 'accounts');
    await call(app, owner, 'PATCH', '/api/workspace', { state: 'MH', gstin: '27AAPFU0939F1ZV' });
    const past = new Date(Date.parse(`${today}T00:00:00Z`) - 40 * 86_400_000).toISOString().slice(0, 10);
    const inv = (await call(app, owner, 'POST', '/api/invoices', { kind: 'tax' })).json().invoice;
    await call(app, owner, 'PUT', `/api/invoices/${inv.id}`, { clientName: 'Neha Shah', clientPhone: '9822011111', placeOfSupply: 'MH', invoiceDate: past, dueDate: past, items: [{ description: 'Design fee', unit: 'lumpsum', quantity: 1, rate: 50000, gstRate: 18 }] });
    await call(app, owner, 'POST', `/api/invoices/${inv.id}/issue`, {});
    // Part paid with bank charges: the charges settle the invoice too.
    expect((await call(app, owner, 'POST', `/api/invoices/${inv.id}/payments`, { amount: 9900, bankCharges: 100, receivedOn: today, mode: 'neft', depositTo: 'HDFC current' })).statusCode).toBe(201);
    const list = (await call(app, owner, 'GET', '/api/invoices?tab=overdue')).json();
    expect(list.invoices[0]).toMatchObject({ balance: 49000, overdueDays: 40 });
    const rem = (await call(app, owner, 'POST', `/api/invoices/${inv.id}/reminder`)).json();
    expect(rem).toMatchObject({ balance: 49000, daysLate: 40 });
    const ageing = (await call(app, owner, 'GET', '/api/invoices/ageing')).json().rows;
    expect(ageing[0]).toMatchObject({ clientName: 'Neha Shah', d45: 49000, total: 49000 });
    // The client opens the link: the invoice shows as viewed.
    await app.inject({ method: 'GET', url: `/api/public/invoices/${rem.token}` });
    expect((await call(app, owner, 'GET', '/api/invoices?tab=viewed')).json().invoices).toHaveLength(1);
    expect((await call(app, owner, 'POST', `/api/invoices/${inv.id}/write-off`, { date: today })).statusCode).toBe(400);
    expect((await call(app, owner, 'POST', `/api/invoices/${inv.id}/write-off`, { date: today, reason: 'Client disputes the last visit' })).json()).toMatchObject({ amount: 49000 });
    expect((await call(app, owner, 'GET', `/api/invoices/${inv.id}`)).json().invoice.status).toBe('written_off');
    await call(app, owner, 'POST', `/api/invoices/${inv.id}/write-off`, { cancel: true });
    const back = (await call(app, owner, 'GET', `/api/invoices/${inv.id}`)).json();
    expect(back.invoice.status).toBe('partly_paid');
    expect(back.history.map((h: { text: string }) => h.text).join(' ')).toContain('written off');
    const copy = (await call(app, owner, 'POST', `/api/invoices/${inv.id}/clone`)).json().invoice;
    expect(copy).toMatchObject({ status: 'draft', clientName: 'Neha Shah', total: 59000 });
    // A billable site expense on a project goes onto the project's draft invoice once.
    const pid = (await call(app, owner, 'POST', '/api/projects', { name: 'Shah flat', clientName: 'Neha Shah' })).json().project.id;
    const ex = (await call(app, owner, 'POST', '/api/expenses', { date: today, projectId: pid, costCode: 'Labour', description: 'Extra loading', amount: 1180, gstRate: 18, mode: 'cash', paidThrough: 'Petty cash', billable: true })).json().expense;
    const pinv = (await call(app, owner, 'POST', '/api/invoices', { kind: 'tax', projectId: pid })).json().invoice;
    const d = (await call(app, owner, 'GET', `/api/invoices/${pinv.id}`)).json();
    expect(d.unbilledExpenses.map((e: { id: string }) => e.id)).toEqual([ex.id]);
    expect((await call(app, owner, 'POST', `/api/invoices/${pinv.id}/add-expenses`, { ids: [ex.id] })).json().added).toBe(1);
    expect((await call(app, owner, 'GET', `/api/invoices/${pinv.id}`)).json().unbilledExpenses).toHaveLength(0);
    expect((await call(app, owner, 'GET', '/api/expenses?view=invoiced')).json().expenses).toHaveLength(1);
  });
});
