import type { FastifyInstance } from 'fastify';
import { sql } from 'drizzle-orm';
import { db } from '../src/db/client.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, firmWithMember, freshApp } from './helpers.js';

// Opening something new shows it without storing it; the first save stores it under the same id.
describe('looking creates nothing', () => {
  let app: FastifyInstance;
  beforeAll(async () => {
    app = await freshApp();
  });
  afterAll(() => app.close());

  it('shows a new quotation, stores it only when it is really made, and leaves no gap in the numbers', async () => {
    const { owner } = await firmWithMember(app, 'sales');
    await call(app, owner, 'PATCH', '/api/workspace', { state: 'MH' });
    const lead = (await call(app, owner, 'POST', '/api/leads', { name: 'Asha Rao', phone: '9876500099', source: 'referral' })).json().lead;
    const quotes = async () => (await call(app, owner, 'GET', '/api/quotations')).json().quotations.length;
    let shown: number | undefined;
    for (let i = 0; i < 3; i += 1) {
      const id = crypto.randomUUID();
      const seen = await call(app, owner, 'POST', '/api/unsaved', { id, url: '/api/quotations', json: { leadId: lead.id }, get: `/api/quotations/${id}` });
      expect(seen.statusCode).toBe(200);
      expect(seen.json().quotation).toMatchObject({ id, clientName: 'Asha Rao', status: 'draft' });
      shown ??= seen.json().quotation.number as number;
      expect(seen.json().quotation.number).toBe(shown);
      expect((await call(app, owner, 'GET', `/api/quotations/${id}`)).statusCode).toBe(404);
    }
    expect(await quotes()).toBe(0);
    const id = crypto.randomUUID();
    expect((await call(app, owner, 'POST', `/api/quotations?newId=${id}`, { leadId: lead.id })).json().quotation).toMatchObject({ id, number: shown });
    expect(await quotes()).toBe(1);
  });

  it('shows a credit note without storing it, and opens the one already being drafted', async () => {
    const { owner } = await firmWithMember(app, 'accounts');
    await call(app, owner, 'PATCH', '/api/workspace', { state: 'MH', gstin: '27ABCDE1234F1Z0' });
    const inv = (await call(app, owner, 'POST', '/api/invoices', { clientName: 'Rohan Mehta' })).json().invoice;
    const saved = await call(app, owner, 'PUT', `/api/invoices/${inv.id}`, { clientName: 'Rohan Mehta', invoiceDate: inv.invoiceDate, placeOfSupply: 'MH', items: [{ description: 'Design fee', unit: 'lumpsum', quantity: 1, rate: 50000, gstRate: 18 }] });
    expect(saved.statusCode).toBe(200);
    expect((await call(app, owner, 'POST', `/api/invoices/${inv.id}/issue`, {})).statusCode).toBe(200);
    const url = `/api/invoices/${inv.id}/credit-note`;
    const id = crypto.randomUUID();
    const seen = await call(app, owner, 'POST', '/api/unsaved', { id, url, get: `/api/invoices/${id}` });
    expect(seen.json().invoice).toMatchObject({ id, kind: 'credit_note', status: 'draft' });
    expect((await call(app, owner, 'GET', '/api/invoices')).json().invoices.filter((x: { kind: string }) => x.kind === 'credit_note')).toHaveLength(0);
    expect((await call(app, owner, 'POST', `${url}?newId=${id}`, {})).statusCode).toBe(201);
    const again = crypto.randomUUID();
    expect((await call(app, owner, 'POST', '/api/unsaved', { id: again, url, get: `/api/invoices/${again}` })).json()).toEqual({ existing: id });
  });

  it('keeps a firm’s first catalogue, whose ids the open quotation uses', async () => {
    const { owner } = await firmWithMember(app, 'site_supervisor');
    // A firm from before the catalogue was made at sign-up, that has never opened a quotation.
    for (const t of ['quote_tier_rate', 'quote_library_item', 'quote_template', 'quote_work_type', 'quote_tier']) await db.execute(sql`delete from ${sql.identifier(t)} where workspace_id = ${owner.workspaceId}`);
    await db.execute(sql`update workspace set quote_catalogue_seeded_at = null where id = ${owner.workspaceId}`);
    const id = crypto.randomUUID();
    await call(app, owner, 'POST', '/api/unsaved', { id, url: '/api/quotations', json: {}, get: `/api/quotations/${id}` });
    const n = (await db.execute(sql`select count(*)::int as n from quote_work_type where workspace_id = ${owner.workspaceId}`)).rows[0] as { n: number };
    expect(n.n).toBeGreaterThan(0);
  });

  it('says what is wrong instead of opening', async () => {
    const { owner } = await firmWithMember(app, 'designer');
    const id = crypto.randomUUID();
    expect((await call(app, owner, 'POST', '/api/unsaved', { id, url: '/api/quotations', json: { leadId: crypto.randomUUID() }, get: `/api/quotations/${id}` })).statusCode).toBe(400);
    expect((await call(app, owner, 'POST', '/api/unsaved', { id, url: '/api/leads', json: {}, get: `/api/leads/${id}` })).statusCode).toBe(400);
  });
});
