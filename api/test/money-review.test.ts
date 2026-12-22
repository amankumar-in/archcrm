// The money fixes from the Purchase and Invoices review: payments settle invoices, payment pages, edits after issue,
// vendor links and the data migration for records made before these fixes.
import { readFileSync } from 'node:fs';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
let owner: Client;
let accounts: Client;
let contactId: string;
beforeAll(async () => {
  app = await freshApp();
  ({ owner, member: accounts } = await firmWithMember(app, 'accounts'));
  await call(app, owner, 'PATCH', '/api/workspace', { state: 'MH', gstin: '27AAPFU0939F1ZV', pincode: '411045', city: 'Pune', addressLine: 'Baner Road' });
  contactId = (await call(app, owner, 'POST', '/api/contacts', { type: 'client', name: 'Asha Kulkarni', phone: '9822044444', state: 'MH' })).json().contact.id;
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

async function projectInvoice(c: Client, projectId: string, rate: number) {
  const inv = (await call(app, c, 'POST', '/api/invoices', { kind: 'tax', projectId })).json().invoice;
  const put = await call(app, c, 'PUT', `/api/invoices/${inv.id}`, { projectId, contactId, clientName: 'Asha Kulkarni', placeOfSupply: 'MH', invoiceDate: today, dueDate: today, items: [{ description: 'Modular kitchen, first stage', hsnSac: '998391', unit: 'lumpsum', quantity: 1, rate, gstRate: 18 }] });
  expect(put.statusCode).toBe(200);
  return inv.id as string;
}

describe('payments settle invoices', () => {
  it('applies money already received on the project when the invoice is issued (the INV-0002 case)', async () => {
    // The client paid ₹3.2 lakh on a ₹2.87 lakh contract before any invoice existed.
    const p = (await call(app, owner, 'POST', '/api/projects', { name: 'Kulkarni 2BHK', clientName: 'Asha Kulkarni', contractValue: 287149 })).json().project;
    expect((await call(app, owner, 'POST', `/api/projects/${p.id}/payments`, { amount: 20000, receivedOn: today, mode: 'upi' })).statusCode).toBe(201);
    expect((await call(app, owner, 'POST', `/api/projects/${p.id}/payments`, { amount: 267149, receivedOn: today, mode: 'neft', reference: 'UTR9' })).statusCode).toBe(201);
    const id = await projectInvoice(accounts, p.id, 180000);
    const issued = await call(app, accounts, 'POST', `/api/invoices/${id}/issue`, {});
    expect(issued.statusCode).toBe(200);
    const d = (await call(app, accounts, 'GET', `/api/invoices/${id}`)).json();
    expect(d.invoice.status).toBe('paid');
    expect(d.balance).toBe(0);
    expect(d.paid).toBe(212400);
    // The rest stays as money not yet on an invoice, listed with its unused amount and netted in ageing.
    const list = (await call(app, accounts, 'GET', '/api/payments-received')).json().payments;
    const unused = list.filter((x: { unused: number }) => x.unused > 0);
    expect(unused.reduce((s: number, x: { unused: number }) => s + x.unused, 0)).toBe(287149 - 212400);
    expect(list.every((x: { number: string | null }) => /^PR-\d{4}$/.test(x.number ?? ''))).toBe(true);
    const history = d.history.map((h: { text: string }) => h.text).join(' | ');
    expect(history).toContain('applied to this invoice');
  });

  it('settles an open invoice as soon as the project payment is recorded', async () => {
    const p = (await call(app, owner, 'POST', '/api/projects', { name: 'Kulkarni office', clientName: 'Asha Kulkarni', contractValue: 500000 })).json().project;
    const id = await projectInvoice(accounts, p.id, 100000);
    await call(app, accounts, 'POST', `/api/invoices/${id}/issue`, {});
    await call(app, owner, 'POST', `/api/projects/${p.id}/payments`, { amount: 50000, tds: 2000, receivedOn: today, mode: 'neft' });
    const d = (await call(app, accounts, 'GET', `/api/invoices/${id}`)).json();
    expect(d.invoice.status).toBe('partly_paid');
    expect(d.paid).toBe(52000);
    expect(d.balance).toBe(118000 - 52000);
    // Recording on the invoice itself is not refused by the project's earlier money.
    expect((await call(app, accounts, 'POST', `/api/invoices/${id}/payments`, { amount: 60000, tds: 6000, receivedOn: today, mode: 'upi' })).statusCode).toBe(201);
    expect((await call(app, accounts, 'GET', `/api/invoices/${id}`)).json().invoice.status).toBe('paid');
  });
});

describe('payment pages', () => {
  it('opens a receipt, edits it within what is due, refunds unused money and deletes', async () => {
    const p = (await call(app, owner, 'POST', '/api/projects', { name: 'Kulkarni villa', clientName: 'Asha Kulkarni', contractValue: 900000 })).json().project;
    const id = await projectInvoice(accounts, p.id, 50000);
    await call(app, accounts, 'POST', `/api/invoices/${id}/issue`, {});
    await call(app, accounts, 'POST', `/api/invoices/${id}/payments`, { amount: 20000, receivedOn: today, mode: 'upi' });
    const inv = (await call(app, accounts, 'GET', `/api/invoices/${id}`)).json();
    const pay = inv.payments[0];
    expect(pay.number).toBeGreaterThan(0);
    const r = await call(app, accounts, 'GET', `/api/receipts/${pay.src}/${pay.id}`);
    expect(r.statusCode).toBe(200);
    expect(r.json().receipt).toMatchObject({ amount: 20000, invoiceId: id, number: `PR-${String(pay.number).padStart(4, '0')}` });
    // 59,000 is due in all: an edit above that is refused, a correct one settles the invoice.
    expect((await call(app, accounts, 'PUT', `/api/receipts/${pay.src}/${pay.id}`, { amount: 60000, receivedOn: today, mode: 'upi' })).statusCode).toBe(400);
    expect((await call(app, accounts, 'PUT', `/api/receipts/${pay.src}/${pay.id}`, { amount: 59000, receivedOn: today, mode: 'neft', reference: 'UTR77' })).statusCode).toBe(200);
    expect((await call(app, accounts, 'GET', `/api/invoices/${id}`)).json().invoice.status).toBe('paid');
    expect((await call(app, accounts, 'DELETE', `/api/receipts/${pay.src}/${pay.id}`)).statusCode).toBe(204);
    expect((await call(app, accounts, 'GET', `/api/invoices/${id}`)).json()).toMatchObject({ paid: 0, balance: 59000 });

    // Money not on any invoice can be refunded; money on an invoice cannot.
    const other = (await call(app, owner, 'POST', '/api/projects', { name: 'Kulkarni farmhouse', clientName: 'Asha Kulkarni', contractValue: 100000 })).json().project;
    const free = (await call(app, owner, 'POST', `/api/projects/${other.id}/payments`, { amount: 30000, receivedOn: today, mode: 'upi' })).json().payment;
    expect((await call(app, accounts, 'POST', `/api/receipts/p/${free.id}/refund`, { amount: 40000, refundedOn: today, mode: 'neft' })).statusCode).toBe(400);
    expect((await call(app, accounts, 'POST', `/api/receipts/p/${free.id}/refund`, { amount: 10000, refundedOn: today, mode: 'neft' })).statusCode).toBe(200);
    // The receipt keeps what was received; the refund is recorded beside it.
    expect((await call(app, accounts, 'GET', `/api/receipts/p/${free.id}`)).json()).toMatchObject({ receipt: { amount: 30000, refunded: 10000 }, refunds: [{ amount: 10000, mode: 'neft' }] });
  });

  it('numbers receipts in one series for project and invoice payments', async () => {
    const list = (await call(app, accounts, 'GET', '/api/payments-received')).json().payments as Array<{ number: string | null; src: string }>;
    const numbers = list.filter((x) => x.src !== 'a').map((x) => x.number);
    expect(numbers.every((n) => n && /^PR-\d{4}$/.test(n))).toBe(true);
  });
});

describe('editing issued invoices', () => {
  it('edits an issued invoice with history, but not below what was paid', async () => {
    const p = (await call(app, owner, 'POST', '/api/projects', { name: 'Kulkarni shop', clientName: 'Asha Kulkarni', contractValue: 300000 })).json().project;
    const id = await projectInvoice(accounts, p.id, 100000);
    await call(app, accounts, 'POST', `/api/invoices/${id}/issue`, {});
    await call(app, accounts, 'POST', `/api/invoices/${id}/payments`, { amount: 80000, receivedOn: today, mode: 'neft' });
    const body = (rate: number) => ({ projectId: p.id, contactId, clientName: 'Asha Kulkarni', placeOfSupply: 'MH', invoiceDate: today, dueDate: today, items: [{ description: 'Modular kitchen, first stage', hsnSac: '998391', unit: 'lumpsum', quantity: 1, rate, gstRate: 18 }] });
    const low = await call(app, accounts, 'PUT', `/api/invoices/${id}`, body(50000));
    expect(low.statusCode).toBe(400);
    expect(low.json().message).toMatch(/already received/);
    expect((await call(app, accounts, 'PUT', `/api/invoices/${id}`, body(110000))).statusCode).toBe(200);
    const d = (await call(app, accounts, 'GET', `/api/invoices/${id}`)).json();
    expect(d.invoice).toMatchObject({ status: 'partly_paid', total: 129800 });
    expect(d.invoice.number).toMatch(/^INV\//);
    expect(d.history.map((h: { text: string }) => h.text).join(' | ')).toMatch(/Edited after issue: total/);
  });
});

describe('review round 3 money bugs', () => {
  it('keeps one payment as one row when an edit takes more of it, and the repair recomputes old records', async () => {
    const p = (await call(app, owner, 'POST', '/api/projects', { name: 'Kulkarni bungalow', clientName: 'Asha Kulkarni', contractValue: 500000, siteAddress: 'Baner, Pune 411045' })).json().project;
    await call(app, owner, 'POST', `/api/projects/${p.id}/payments`, { amount: 200000, receivedOn: today, mode: 'neft' });
    const id = await projectInvoice(accounts, p.id, 50000);
    await call(app, accounts, 'POST', `/api/invoices/${id}/issue`, {});
    const body = (rate: number) => ({ projectId: p.id, contactId, clientName: 'Asha Kulkarni', placeOfSupply: 'MH', invoiceDate: today, dueDate: today, items: [{ description: 'Kitchen', unit: 'lumpsum', quantity: 1, rate, gstRate: 18 }] });
    expect((await call(app, accounts, 'PUT', `/api/invoices/${id}`, body(60000))).statusCode).toBe(200);
    const d = (await call(app, accounts, 'GET', `/api/invoices/${id}`)).json();
    expect(d.invoice.status).toBe('paid');
    expect(d.payments).toHaveLength(1);
    expect(d.payments[0].amount).toBe(70800);
    // A record left wrong by older code is put right by the repair.
    await pool.query(`update invoice set status = 'paid' where id = $1`, [id]);
    await pool.query(`update invoice_item set rate = 70000, amount = 70000 where invoice_id = $1`, [id]);
    await pool.query(`update invoice set total = 82600 where id = $1`, [id]);
    const { recomputeMoney } = await import('../src/lib/recompute.js');
    await recomputeMoney();
    const after = (await call(app, accounts, 'GET', `/api/invoices/${id}`)).json();
    expect(after.invoice.status).toBe('partly_paid');
    expect(after.balance).toBe(82600 - 70800);
  });
});

describe('review round 2 money bugs', () => {
  it('raising the amount on a paid invoice makes it part paid again, everywhere', async () => {
    const id = (await call(app, accounts, 'POST', '/api/invoices', { kind: 'tax', contactId })).json().invoice.id;
    const body = (rate: number) => ({ contactId, clientName: 'Asha Kulkarni', placeOfSupply: 'MH', invoiceDate: today, dueDate: today, items: [{ description: 'Wardrobes', unit: 'lumpsum', quantity: 1, rate, gstRate: 18 }] });
    await call(app, accounts, 'PUT', `/api/invoices/${id}`, body(100000));
    await call(app, accounts, 'POST', `/api/invoices/${id}/issue`, {});
    await call(app, accounts, 'POST', `/api/invoices/${id}/payments`, { amount: 118000, receivedOn: today, mode: 'neft' });
    expect((await call(app, accounts, 'GET', `/api/invoices/${id}`)).json().invoice.status).toBe('paid');
    expect((await call(app, accounts, 'PUT', `/api/invoices/${id}`, body(105000))).statusCode).toBe(200);
    const d = (await call(app, accounts, 'GET', `/api/invoices/${id}`)).json();
    expect(d.invoice.status).toBe('partly_paid');
    expect(d.balance).toBe(5900);
    const row = (await call(app, accounts, 'GET', '/api/invoices?tab=unpaid')).json().invoices.find((r: { id: string }) => r.id === id);
    expect(row?.balance).toBe(5900);
    const ageing = (await call(app, accounts, 'GET', '/api/invoices/ageing')).json().rows.find((r: { clientName: string }) => r.clientName === 'Asha Kulkarni');
    expect(ageing?.total).toBeGreaterThanOrEqual(5900);
  });

  it('defaults the place of supply to the site’s state, not the client’s contact state', async () => {
    const far = (await call(app, owner, 'POST', '/api/contacts', { type: 'client', name: 'Ravi Rao', phone: '9845011111', state: 'KA' })).json().contact.id;
    const p = (await call(app, owner, 'POST', '/api/projects', { name: 'Rao flat, Baner', clientName: 'Ravi Rao', contactId: far, siteAddress: 'Flat 4B, Baner, Pune 411045' })).json().project;
    const c = (await call(app, accounts, 'GET', `/api/invoices/client-details?projectId=${p.id}`)).json().client;
    expect(c.placeOfSupply).toBe('MH');
    const inv = (await call(app, accounts, 'POST', '/api/invoices', { kind: 'tax', projectId: p.id })).json().invoice;
    expect(inv.placeOfSupply).toBe('MH');
  });
});

describe('purchase: vendor records, bills and orders', () => {
  it('uses an advance paid on an order on that order’s open bill (review 2)', async () => {
    const vendorId = (await call(app, owner, 'POST', '/api/contacts', { type: 'vendor', name: 'Pune Glass Works', phone: '9822077777', state: 'MH' })).json().contact.id;
    const po = (await call(app, owner, 'POST', '/api/purchase-orders', { vendorId })).json().order;
    await call(app, owner, 'PUT', `/api/purchase-orders/${po.id}`, { vendorId, vendorName: 'Pune Glass Works', vendorState: 'MH', orderDate: today, items: [{ description: 'Toughened glass', unit: 'sqft', quantity: 100, rate: 100, gstRate: 18 }] });
    await call(app, owner, 'POST', `/api/purchase-orders/${po.id}/status`, { status: 'sent' });
    const bill = (await call(app, owner, 'POST', `/api/purchase-orders/${po.id}/bill`)).json().bill;
    expect((await call(app, owner, 'POST', '/api/vendor-credits', { kind: 'advance', orderId: po.id, date: today, amount: 5000, mode: 'neft' })).statusCode).toBe(201);
    const b = (await call(app, owner, 'GET', `/api/purchase-bills/${bill.id}`)).json();
    expect(b.bill.paid).toBe(5000);
    expect(b.bill.status).toBe('partially_paid');
  });

  it('turns a typed vendor name into a vendor record, edits a paid bill, numbers payments made and deletes only unpaid bills', async () => {
    const res = await call(app, owner, 'POST', '/api/purchase-bills', { vendorName: 'Sai Plywood House', vendorState: 'MH', billDate: today, items: [{ description: 'Plywood 18 mm', unit: 'nos', quantity: 10, rate: 3000, gstRate: 18 }] });
    expect(res.statusCode).toBe(201);
    const bill = res.json().bill;
    expect(bill.vendorId).toBeTruthy();
    const vendors = (await call(app, owner, 'GET', '/api/vendors')).json().vendors as Array<{ id: string; payables: number }>;
    expect(vendors.find((v) => v.id === bill.vendorId)?.payables).toBe(35400);

    const pay = await call(app, owner, 'POST', `/api/purchase-bills/${bill.id}/payments`, { amount: 20000, tds: 300, paidOn: today, mode: 'neft' });
    expect(pay.statusCode).toBe(201);
    const made = (await call(app, owner, 'GET', '/api/payments-made')).json().payments;
    expect(made[0]).toMatchObject({ number: 'PM-0001', amount: 20000, tds: 300, billId: bill.id });
    const detail = (await call(app, owner, 'GET', `/api/payments-made/${made[0].id}`)).json();
    expect(detail.bill.balance).toBe(35400 - 20300);
    expect((await call(app, owner, 'PUT', `/api/payments-made/${made[0].id}`, { amount: 40000, tds: 0, paidOn: today, mode: 'neft' })).statusCode).toBe(400);
    expect((await call(app, owner, 'PUT', `/api/payments-made/${made[0].id}`, { amount: 25000, tds: 300, paidOn: today, mode: 'upi' })).statusCode).toBe(200);
    expect((await call(app, owner, 'GET', `/api/purchase-bills/${bill.id}`)).json().bill.paid).toBe(25300);

    // A bill with payments can be corrected, not below what was paid, and cannot be deleted.
    const edit = (rate: number) => ({ vendorId: bill.vendorId, vendorName: 'Sai Plywood House', vendorState: 'MH', billDate: today, items: [{ description: 'Plywood 18 mm', unit: 'nos', quantity: 10, rate, gstRate: 18 }] });
    expect((await call(app, owner, 'PUT', `/api/purchase-bills/${bill.id}`, edit(2000))).statusCode).toBe(400);
    expect((await call(app, owner, 'PUT', `/api/purchase-bills/${bill.id}`, edit(3100))).statusCode).toBe(200);
    expect((await call(app, owner, 'GET', `/api/purchase-bills/${bill.id}`)).json().history.map((h: { text: string }) => h.text).join(' | ')).toMatch(/Bill edited: total/);
    expect((await call(app, owner, 'DELETE', `/api/purchase-bills/${bill.id}`)).statusCode).toBe(400);
    expect((await call(app, owner, 'DELETE', `/api/payments-made/${made[0].id}`)).statusCode).toBe(204);
    expect((await call(app, owner, 'DELETE', `/api/purchase-bills/${bill.id}`)).statusCode).toBe(204);
  });

  it('edits a sent order without dropping delivered lines, and keeps drafts out of Open', async () => {
    const vendorId = (await call(app, owner, 'POST', '/api/contacts', { type: 'vendor', name: 'Shree Hardware', phone: '9822066666', state: 'MH' })).json().contact.id;
    const po = (await call(app, owner, 'POST', '/api/purchase-orders', { vendorId })).json().order;
    const lines = [
      { description: 'Hinges, soft close', unit: 'nos', quantity: 40, rate: 120, gstRate: 18 },
      { description: 'Drawer channels', unit: 'nos', quantity: 20, rate: 450, gstRate: 18 },
    ];
    await call(app, owner, 'PUT', `/api/purchase-orders/${po.id}`, { vendorId, vendorName: 'Shree Hardware', vendorState: 'MH', orderDate: today, items: lines });
    const open = (await call(app, owner, 'GET', '/api/purchase-orders?status=open')).json().orders.map((o: { id: string }) => o.id);
    expect(open).not.toContain(po.id);
    await call(app, owner, 'POST', `/api/purchase-orders/${po.id}/status`, { status: 'sent' });
    const items = (await call(app, owner, 'GET', `/api/purchase-orders/${po.id}`)).json().items as Array<{ id: string; description: string }>;
    await call(app, owner, 'POST', `/api/purchase-orders/${po.id}/receipts`, { receivedOn: today, lines: [{ itemId: items[0]!.id, quantity: 30 }] });
    const base = { vendorId, vendorName: 'Shree Hardware', vendorState: 'MH', orderDate: today };
    // Below what arrived, or dropping a delivered line, is refused.
    expect((await call(app, owner, 'PUT', `/api/purchase-orders/${po.id}`, { ...base, items: [{ ...lines[0], id: items[0]!.id, quantity: 20 }, { ...lines[1], id: items[1]!.id }] })).statusCode).toBe(400);
    expect((await call(app, owner, 'PUT', `/api/purchase-orders/${po.id}`, { ...base, items: [{ ...lines[1], id: items[1]!.id }] })).statusCode).toBe(400);
    const ok = await call(app, owner, 'PUT', `/api/purchase-orders/${po.id}`, { ...base, items: [{ ...lines[0], id: items[0]!.id, quantity: 30 }, { ...lines[1], id: items[1]!.id, rate: 400 }, { description: 'Handles', unit: 'nos', quantity: 10, rate: 200, gstRate: 18 }] });
    expect(ok.statusCode).toBe(200);
    const after = (await call(app, owner, 'GET', `/api/purchase-orders/${po.id}`)).json();
    expect(after.items).toHaveLength(3);
    expect(after.items.find((i: { id: string }) => i.id === items[0]!.id).receivedQty).toBe(30);
    expect(after.order.status).toBe('partly_received');
    expect(after.history.map((h: { text: string }) => h.text).join(' | ')).toMatch(/Order edited after sending/);
  });
});

describe('the data migration for records made before the fixes', () => {
  it('numbers old payments, links typed vendors and backfills history', async () => {
    const ws = (await pool.query<{ id: string }>(`select workspace_id as id from contact where id = $1`, [contactId])).rows[0]!.id;
    const p = (await call(app, owner, 'POST', '/api/projects', { name: 'Old records', clientName: 'Asha Kulkarni' })).json().project;
    await pool.query(`insert into project_payment (project_id, amount, received_on, mode) values ($1, 5000, $2, 'cash')`, [p.id, today]);
    await pool.query(`insert into purchase_order (workspace_id, number, vendor_name, order_date, status) values ($1, 901, 'Old Timber Mart', $2, 'sent')`, [ws, today]);
    await pool.query(`update project_payment set number = null where project_id = $1`, [p.id]);
    // Run the data part of the migration again on these rows (it is written to be safe to repeat).
    const sqlText = readFileSync(new URL('../drizzle/0068_quote_prefs_payment_numbers.sql', import.meta.url), 'utf8');
    const data = sqlText.slice(sqlText.indexOf('-- Number the payments')).split('--> statement-breakpoint');
    // Numbering restarts from the oldest, so give every payment back its number from scratch.
    await pool.query('update project_payment set number = null');
    await pool.query('update invoice_payment set number = null');
    for (const stmt of data) if (stmt.trim()) await pool.query(stmt);
    const nums = (await pool.query<{ n: number }>(`select pp.number as n from project_payment pp join project p on p.id = pp.project_id where p.workspace_id = $1 union all select ip.number from invoice_payment ip join invoice i on i.id = ip.invoice_id where i.workspace_id = $1`, [ws])).rows.map((r) => r.n);
    expect(nums.every((n) => n > 0)).toBe(true);
    expect(new Set(nums).size).toBe(nums.length);
    const [po] = (await pool.query<{ vendor_id: string | null; id: string }>(`select id, vendor_id from purchase_order where workspace_id = $1 and number = 901`, [ws])).rows;
    expect(po?.vendor_id).toBeTruthy();
    const [vendor] = (await pool.query<{ type: string; name: string }>(`select type, name from contact where id = $1`, [po!.vendor_id])).rows;
    expect(vendor).toMatchObject({ type: 'vendor', name: 'Old Timber Mart' });
    const [ev] = (await pool.query<{ n: number }>(`select count(*)::int as n from purchase_event where entity = 'order' and entity_id = $1`, [po!.id])).rows;
    expect(ev?.n).toBe(1);
  });
});
