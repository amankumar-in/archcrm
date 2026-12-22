import { sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db, pool } from '../src/db/client.js';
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
const span = `from=2020-01-01&to=${today}`;

/** The data fixes of migration 0149, as they run on a live database. */
const migrationFixes = () =>
  readFileSync(new URL('../drizzle/0149_receipts_counted_once.sql', import.meta.url), 'utf8')
    .split('--> statement-breakpoint')
    .filter((x) => /^\s*(--.*\n\s*)*UPDATE/.test(x));

describe('a retainer payment is counted once', () => {
  let owner: Client;
  let contactId: string;
  let projectId: string;
  let retainerId: string;
  let advanceId: string;
  const get = async (url: string) => (await call(app, owner, 'GET', url)).json();

  it('reaches the project, the client, the statement, the lists and the reports with one amount', async () => {
    ({ owner } = await firmWithMember(app, 'designer'));
    const lead = (await call(app, owner, 'POST', '/api/leads', { name: 'Retainer Client', phone: '9822211155', source: 'walk_in' })).json();
    const dealId = (await call(app, owner, 'POST', `/api/leads/${lead.lead?.id ?? lead.id}/convert`, { value: 531000 })).json().deal.id;
    contactId = (await get(`/api/deals/${dealId}`)).deal.contactId;
    const quote = (await call(app, owner, 'POST', '/api/quotations', { dealId })).json().quotation;
    const made = await call(app, owner, 'POST', '/api/invoices', { kind: 'retainer', quotationId: quote.id });
    expect(made.statusCode).toBe(201);
    retainerId = made.json().invoice.id;
    await call(app, owner, 'PUT', `/api/invoices/${retainerId}`, { contactId, clientName: 'Retainer Client', invoiceDate: today, items: [{ description: 'Booking advance', quantity: 1, rate: 265500, gstRate: 0 }] });
    expect((await call(app, owner, 'POST', `/api/invoices/${retainerId}/issue`, {})).statusCode).toBe(200);

    // Unpaid, it is owed like any invoice.
    let c = (await get(`/api/contacts/${contactId}`)).money;
    expect(c).toMatchObject({ invoiced: 265500, received: 0, due: 265500 });
    expect((await get(`/api/contacts/${contactId}/statement?${span}`)).closing).toBe(265500);

    expect((await call(app, owner, 'POST', `/api/invoices/${retainerId}/payments`, { amount: 265500, receivedOn: today, mode: 'upi', reference: 'UTR-ONCE-0001' })).statusCode).toBe(201);
    projectId = (await call(app, owner, 'POST', '/api/projects', { dealId, withStages: true })).json().project.id;
    await call(app, owner, 'PATCH', `/api/projects/${projectId}`, { contractValue: 531000 });

    c = (await get(`/api/contacts/${contactId}`)).money;
    expect(c).toMatchObject({ received: 265500, due: 0, advanceUnused: 265500 });
    // What the client is billed less what they paid is what they owe less what is held for them.
    expect(c.invoiced - c.credited - c.received).toBe(c.due - c.advanceUnused);
    const st = await get(`/api/contacts/${contactId}/statement?${span}`);
    expect(st).toMatchObject({ received: 265500, closing: -265500 });
    const page = await get(`/api/projects/${projectId}`);
    expect(page.received).toBe(265500);
    expect(page.figures.balance).toBe(265500);
    expect(page.payments).toHaveLength(1);
    expect(page.payments[0]).toMatchObject({ src: 'a', amount: 265500, reference: 'UTR-ONCE-0001' });
    expect(page.milestones.reduce((s: number, m: { received: number }) => s + m.received, 0)).toBe(265500);
    expect((await get('/api/payments-received')).total).toBe(265500);
    expect((await get('/api/invoices')).summary.receivedThisMonth).toBe(265500);
    expect((await get(`/api/reports/collections?${span}`)).kpis.find((k: { key: string }) => k.key === 'received').value).toBe(265500);
    const advance = (await get(`/api/invoices/${retainerId}`)).payments;
    expect(advance).toHaveLength(1);
    advanceId = (await get('/api/payments-received')).payments[0].id;
  });

  it('warns that a reference is already recorded, and does not stop a second payment', async () => {
    const same = await get('/api/receipts/same-reference?reference=utr-once-0001');
    expect(same.payments).toHaveLength(1);
    expect(same.payments[0]).toMatchObject({ amount: 265500, receivedOn: today });
    expect((await get('/api/receipts/same-reference?reference=UTR-NEW-1')).payments).toHaveLength(0);
    // A person who goes on has it counted as a payment of its own.
    expect((await call(app, owner, 'POST', `/api/projects/${projectId}/payments`, { amount: 265500, receivedOn: today, mode: 'upi', reference: 'UTR-ONCE-0001' })).statusCode).toBe(201);
    expect((await get(`/api/projects/${projectId}`)).received).toBe(531000);
  });

  it('the migration joins the transfer typed twice before, keeps both rows and counts one', async () => {
    for (const q of migrationFixes()) await db.execute(sql.raw(q));
    const rows = (await db.execute(sql`select advance_id from project_payment where project_id = ${projectId}`)).rows as Array<{ advance_id: string | null }>;
    expect(rows).toEqual([{ advance_id: advanceId }]);
    expect((await get(`/api/projects/${projectId}`)).received).toBe(265500);
    const c = (await get(`/api/contacts/${contactId}`)).money;
    expect(c).toMatchObject({ received: 265500, advanceUnused: 265500 });
    expect((await get(`/api/contacts/${contactId}/statement?${span}`)).closing).toBe(-265500);
    expect((await get(`/api/customer-advances/${advanceId}`)).sameAs).toHaveLength(1);
  });

  it('the advance used on the project tax invoice settles it without counting again', async () => {
    const inv = (await call(app, owner, 'POST', '/api/invoices', { projectId })).json().invoice;
    await call(app, owner, 'PUT', `/api/invoices/${inv.id}`, { contactId, projectId, clientName: 'Retainer Client', invoiceDate: today, items: [{ description: 'Kitchen', quantity: 1, rate: 531000, gstRate: 0 }] });
    expect((await call(app, owner, 'POST', `/api/invoices/${inv.id}/issue`, {})).statusCode).toBe(200);
    expect((await call(app, owner, 'POST', `/api/invoices/${inv.id}/apply-advances`, { lines: [{ advanceId, amount: 265500 }] })).statusCode).toBe(200);
    const c = (await get(`/api/contacts/${contactId}`)).money;
    expect(c).toMatchObject({ invoiced: 531000, received: 265500, due: 265500, advanceUnused: 0 });
    expect((await get(`/api/contacts/${contactId}/statement?${span}`)).closing).toBe(265500);
    expect((await get(`/api/projects/${projectId}`)).received).toBe(265500);
    // The retainer's payment can't be removed while its money is on another invoice.
    const pay = (await get(`/api/invoices/${retainerId}`)).payments[0];
    const no = await call(app, owner, 'DELETE', `/api/invoices/${retainerId}/payments/${pay.id}`);
    expect(no.statusCode).toBe(400);
    const used = (await get(`/api/invoices/${inv.id}`)).payments[0];
    expect((await call(app, owner, 'DELETE', `/api/invoices/${inv.id}/payments/${used.id}`)).statusCode).toBe(204);
    // Editing or removing it changes the advance too.
    expect((await call(app, owner, 'PUT', `/api/receipts/i/${pay.id}`, { amount: 200000, tds: 0, bankCharges: 0, receivedOn: today, mode: 'upi', reference: 'UTR-ONCE-0001' })).statusCode).toBe(200);
    expect((await get(`/api/customer-advances/${advanceId}`)).balance).toBe(200000);
    expect((await call(app, owner, 'DELETE', `/api/invoices/${retainerId}/payments/${pay.id}`)).statusCode).toBe(204);
    expect((await call(app, owner, 'GET', `/api/customer-advances/${advanceId}`)).statusCode).toBe(404);
  });
});
