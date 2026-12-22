import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
let owner: Client;
beforeAll(async () => {
  app = await freshApp();
  ({ owner } = await firmWithMember(app, 'accounts'));
  await call(app, owner, 'PATCH', '/api/workspace', { state: 'MH', gstin: '27AAPFU0939F1ZV' });
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

const quote = async (extra: Record<string, unknown>, from: Record<string, unknown> = {}) => {
  const q = (await call(app, owner, 'POST', '/api/quotations', { title: 'Kitchen', ...from })).json().quotation;
  const put = await call(app, owner, 'PUT', `/api/quotations/${q.id}`, {
    title: 'Kitchen',
    quoteDate: today,
    clientName: 'Rhea Kapoor',
    placeOfSupply: 'MH',
    paymentTerms: '40% booking advance\n60% on handover',
    retainerPercent: null,
    items: [
      { section: 'Kitchen', description: 'Cabinets', unit: 'sqft', quantity: 77.5, rate: 1433.33, discountPercent: 7.5, gstRate: 18 },
      { section: 'Kitchen', description: 'Hob', unit: 'nos', quantity: 1, rate: 18999.99, gstRate: 5 },
      { section: 'Kitchen', description: 'Loft', unit: 'nos', quantity: 1, rate: 40000, discountAmount: 1500, gstRate: 18 },
    ],
    ...extra,
  });
  expect(put.statusCode).toBe(200);
  await call(app, owner, 'POST', `/api/quotations/${q.id}/status`, { status: 'sent' });
  return (await call(app, owner, 'GET', `/api/quotations/${q.id}`)).json().quotation;
};

describe('a quotation becoming invoices', () => {
  it('invoices the figure the client agreed, with its discount, transport and adjustment', async () => {
    for (const extra of [
      {},
      { discountType: 'percent', discountValue: 5 },
      { discountType: 'amount', discountValue: 12345.67, shipping: 4500, shippingGstRate: 18 },
      { discountType: 'percent', discountValue: 3, adjustment: -999 },
      { adjustment: 750, shipping: 1200, shippingGstRate: 5 },
    ]) {
      const q = await quote(extra);
      const inv = (await call(app, owner, 'POST', `/api/quotations/${q.id}/invoice`)).json().invoice;
      expect(Number(inv.total)).toBe(q.total);
      const other = (await call(app, owner, 'POST', '/api/invoices', { quotationId: q.id })).json().invoice;
      expect(Number((await call(app, owner, 'GET', `/api/invoices/${other.id}`)).json().invoice.total)).toBe(q.total);
      // A copy keeps the discount too.
      const copy = (await call(app, owner, 'POST', `/api/invoices/${inv.id}/clone`)).json().invoice;
      expect(Number((await call(app, owner, 'GET', `/api/invoices/${copy.id}`)).json().invoice.total)).toBe(q.total);
    }
  });

  it('bills a step of the payment schedule on the discounted figure', async () => {
    const stages = (await call(app, owner, 'GET', '/api/pipelines')).json().pipelines[0].stages;
    const d = (await call(app, owner, 'POST', '/api/deals', { name: 'Rhea home', stageId: stages[0].id, contact: { name: 'Rhea Kapoor', phone: '9855500099', source: 'walk_in' } })).json().deal;
    const q = await quote({ discountType: 'percent', discountValue: 10 }, { dealId: d.id });
    await call(app, owner, 'POST', `/api/quotations/${q.id}/status`, { status: 'accepted' });
    const p = (await call(app, owner, 'POST', '/api/projects', { name: 'Rhea home', clientName: 'Rhea Kapoor', dealId: d.id, contractValue: Math.round(q.total) })).json().project;
    const steps = (await call(app, owner, 'GET', `/api/projects/${p.id}`)).json().milestones as Array<{ id: string; percent: number }>;
    let sum = 0;
    for (const m of steps) sum += Number((await call(app, owner, 'GET', `/api/invoices/${(await call(app, owner, 'POST', '/api/invoices', { milestoneId: m.id })).json().invoice.id}`)).json().invoice.total);
    expect(Math.abs(sum - q.total)).toBeLessThanOrEqual(steps.length);
  });
});

describe('a new quotation left untouched', () => {
  it('uses up no number, and is kept once something is typed', async () => {
    const make = async () => (await call(app, owner, 'POST', '/api/quotations', {})).json().quotation;
    const a = await make();
    // Pressed twice: the same empty draft opens.
    expect((await make()).id).toBe(a.id);
    expect((await call(app, owner, 'DELETE', `/api/quotations/${a.id}?untouched=1`)).json()).toEqual({ removed: true });
    const b = await make();
    expect(b.number).toBe(a.number);
    await call(app, owner, 'PUT', `/api/quotations/${b.id}`, { title: 'Study', quoteDate: today, clientName: 'Meera', items: [{ section: '', description: 'Desk', unit: 'nos', quantity: 1, rate: 100, gstRate: 18 }] });
    expect((await call(app, owner, 'DELETE', `/api/quotations/${b.id}?untouched=1`)).json()).toEqual({ removed: false });
    expect((await make()).number).toBe(b.number + 1);
  });
});

describe('money owed', () => {
  it('is the same in the tiles, the list and the ageing, retainers included', async () => {
    const c = (await call(app, owner, 'POST', '/api/contacts', { type: 'client', name: 'Owing Client', phone: '9812345777' })).json().contact;
    const make = async (kind: string, rate: number) => {
      const inv = (await call(app, owner, 'POST', '/api/invoices', { kind, contactId: c.id })).json().invoice;
      await call(app, owner, 'PUT', `/api/invoices/${inv.id}`, { contactId: c.id, clientName: 'Owing Client', invoiceDate: today, dueDate: today, items: [{ description: 'Work', unit: 'nos', quantity: 1, rate, gstRate: 0 }] });
      expect((await call(app, owner, 'POST', `/api/invoices/${inv.id}/issue`, {})).statusCode).toBeLessThan(300);
      return inv.id as string;
    };
    const tax = await make('tax', 5000);
    const ret = await make('retainer', 3000);
    const list = (await call(app, owner, 'GET', '/api/invoices?tab=unpaid')).json();
    const ageing = (await call(app, owner, 'GET', '/api/invoices/ageing')).json().rows as Array<{ contactId: string; total: number }>;
    expect(list.invoices.reduce((s: number, i: { balance: number }) => s + i.balance, 0)).toBe(list.summary.outstanding);
    expect(ageing.reduce((s, r) => s + r.total, 0)).toBe(list.summary.outstanding);
    expect(ageing.find((r) => r.contactId === c.id)?.total).toBe(8000);
    // One payment settles both; what the retainer took is held as an advance, and nothing is due.
    const got = await call(app, owner, 'POST', '/api/payments/receive', { contactId: c.id, amount: 8000, receivedOn: today, mode: 'neft', reference: 'OWING-0001' });
    expect(got.statusCode).toBe(201);
    const after = (await call(app, owner, 'GET', '/api/invoices')).json().invoices as Array<{ id: string; status: string; balance: number }>;
    for (const id of [tax, ret]) expect(after.find((i) => i.id === id)).toMatchObject({ status: 'paid', balance: 0 });
  });
});

describe('a booking retainer nobody paid', () => {
  it('is named on the tax invoice for the same quotation until it is voided, and never on the client page', async () => {
    const q = await quote({ retainerPercent: 50 });
    await call(app, owner, 'POST', `/api/quotations/${q.id}/status`, { status: 'accepted' });
    const all = (await call(app, owner, 'GET', '/api/invoices')).json().invoices as Array<{ id: string; kind: string; status: string; clientName: string }>;
    const ret = all.find((i) => i.kind === 'retainer' && i.clientName === 'Rhea Kapoor' && i.status === 'issued');
    expect(ret).toBeTruthy();
    const inv = (await call(app, owner, 'POST', '/api/invoices', { quotationId: q.id })).json().invoice;
    const seen = async () => (await call(app, owner, 'GET', `/api/invoices/${inv.id}`)).json().unpaidRetainers as Array<{ id: string }>;
    expect((await seen()).map((r) => r.id)).toEqual([ret!.id]);
    const issued = await call(app, owner, 'POST', `/api/invoices/${inv.id}/issue`, {});
    expect(issued.statusCode, issued.body).toBeLessThan(300);
    const { token } = (await call(app, owner, 'POST', `/api/invoices/${inv.id}/share`, {})).json();
    const page = await call(app, owner, 'GET', `/api/public/invoices/${token}`);
    expect(page.statusCode, page.body).toBe(200);
    const open = page.json();
    expect(open.unpaidRetainers).toEqual([]);
    expect(open.projectBilling).toBeNull();
    expect((await call(app, owner, 'POST', `/api/invoices/${ret!.id}/void`, { reason: 'Billed on a tax invoice' })).statusCode).toBe(200);
    expect(await seen()).toEqual([]);
  });
});
