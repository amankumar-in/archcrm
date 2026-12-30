import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { quoteTotals } from '../src/modules/quote-math.js';
import { call, firmWithMember, freshApp, signUp } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

describe('quote math', () => {
  it('splits GST within a state and uses IGST across states, rounding to the rupee', () => {
    const items = [
      { quantity: 120.5, rate: 1450, discountPercent: 10, gstRate: 18 },
      { quantity: 1, rate: 35000, discountPercent: 0, gstRate: 18 },
    ];
    const intra = quoteTotals(items, 'MH', 'MH');
    expect(intra.taxable).toBe(192252.5);
    // Each half at 9%, rounded: the two are always the same figure.
    expect(intra.cgst).toBe(17302.72);
    expect(intra.sgst).toBe(17302.72);
    expect(intra.igst).toBe(0);
    expect(intra.total).toBe(226858);
    expect(intra.roundOff).toBe(0.06);
    const inter = quoteTotals(items, 'MH', 'KA');
    expect(inter.igst).toBe(34605.45);
    expect(inter.cgst).toBe(0);
  });

  it('gives a rate-wise tax table that adds up to the totals', () => {
    const t = quoteTotals(
      [
        { quantity: 10, rate: 1000, discountPercent: 0, gstRate: 18 },
        { quantity: 22, rate: 450, discountPercent: 0, gstRate: 5 },
      ],
      'MH',
      'MH',
    );
    expect(t.taxBreakup).toEqual([
      { rate: 5, taxable: 9900, cgst: 247.5, sgst: 247.5, igst: 0, tax: 495 },
      { rate: 18, taxable: 10000, cgst: 900, sgst: 900, igst: 0, tax: 1800 },
    ]);
    expect(t.cgst + t.sgst).toBe(2295);
    expect(t.total).toBe(22195);
  });
});

describe('quotations', () => {
  it('creates from a deal, saves items, sends, revises and keeps history', async () => {
    const { owner } = await firmWithMember(app, 'sales');
    await call(app, owner, 'PATCH', '/api/workspace', { state: 'MH' });
    const stages = (await call(app, owner, 'GET', '/api/pipelines')).json().pipelines[0].stages;
    const d = (await call(app, owner, 'POST', '/api/deals', { name: 'Mehta 3 BHK', stageId: stages[0].id, contact: { name: 'Rohan Mehta', phone: '9876500000', source: 'instagram' } })).json().deal;
    const created = await call(app, owner, 'POST', '/api/quotations', { dealId: d.id });
    expect(created.statusCode).toBe(201);
    const q = created.json().quotation;
    expect(q).toMatchObject({ version: 1, title: 'Mehta 3 BHK', clientName: 'Rohan Mehta', clientPhone: '+919876500000', placeOfSupply: null, status: 'draft' });
    expect((await call(app, owner, 'POST', `/api/quotations/${q.id}/status`, { status: 'sent' })).statusCode).toBe(400);

    const save = await call(app, owner, 'PUT', `/api/quotations/${q.id}`, {
      title: 'Mehta 3 BHK interiors',
      quoteDate: q.quoteDate,
      validUntil: q.validUntil,
      placeOfSupply: 'MH',
      clientName: 'Rohan Mehta',
      items: [
        { section: 'Kitchen', description: 'Modular kitchen, BWP ply with laminate', unit: 'rft', quantity: 18, rate: 9500, discountPercent: 5, gstRate: 18, hsnSac: '9403' },
        { section: 'Master bedroom', description: 'Wardrobe, sliding, 8 ft high', unit: 'sqft', quantity: 64, rate: 1650, gstRate: 18 },
      ],
    });
    expect(save.statusCode).toBe(200);
    expect(save.json().totals.total).toBe(Math.round((18 * 9500 * 0.95 + 64 * 1650) * 1.18));
    const bad = await call(app, owner, 'PUT', `/api/quotations/${q.id}`, { title: 'x', quoteDate: q.quoteDate, clientName: 'R', items: [{ description: 'x', unit: 'nos', quantity: 1, rate: 1, gstRate: 7 }] });
    expect(bad.statusCode).toBe(400);

    expect((await call(app, owner, 'POST', `/api/quotations/${q.id}/status`, { status: 'sent' })).statusCode).toBe(200);
    expect((await call(app, owner, 'PUT', `/api/quotations/${q.id}`, { title: 'x', quoteDate: q.quoteDate, clientName: 'R', items: [] })).statusCode).toBe(400);
    const v2 = (await call(app, owner, 'POST', `/api/quotations/${q.id}/revise`, {})).json().quotation;
    expect(v2).toMatchObject({ number: q.number, version: 2, status: 'draft' });
    const detail = (await call(app, owner, 'GET', `/api/quotations/${v2.id}`)).json();
    expect(detail.items).toHaveLength(2);
    expect(detail.versions.map((v: { status: string }) => v.status)).toEqual(['superseded', 'draft']);
    const list = (await call(app, owner, 'GET', '/api/quotations')).json().quotations;
    expect(list).toHaveLength(1);
    const dealDetail = (await call(app, owner, 'GET', `/api/deals/${d.id}`)).json();
    expect(dealDetail.activities.map((a: { body: string }) => a.body).join(' | ')).toMatch(/Q\/\d{4}\/[2-9A-HJ-NP-Z]{4}-01 sent to the client/);
    // Sending moved the deal forward to "Quotation sent".
    const stageName = stages.find((s: { id: string }) => s.id === dealDetail.deal.stageId)?.name;
    expect(stageName).toBe('Quotation sent');
    // A lead with no value is worth what it was just quoted, before GST as this firm counts it.
    expect(dealDetail.deal.value).toBe(Math.round(18 * 9500 * 0.95 + 64 * 1650));
  });

  it('uses the firm’s GST rates (GST 2.0 by default), shares a client link and sets the deal value on acceptance', async () => {
    const { owner } = await firmWithMember(app, 'designer');
    expect((await call(app, owner, 'GET', '/api/quotations/options')).json().gstRates).toEqual([0, 5, 18, 40]);
    const stages = (await call(app, owner, 'GET', '/api/pipelines')).json().pipelines[0].stages;
    const d = (await call(app, owner, 'POST', '/api/deals', { name: 'Kulkarni flat', stageId: stages[0].id, contact: { name: 'Asha Kulkarni', phone: '9876511111', source: 'referral' } })).json().deal;
    const q = (await call(app, owner, 'POST', '/api/quotations', { dealId: d.id })).json().quotation;
    const body = (gstRate: number) => ({
      title: 'Kitchen', quoteDate: q.quoteDate, clientName: 'Asha Kulkarni', clientPhone: q.clientPhone,
      items: [{ section: '', description: 'Design fee', unit: 'lumpsum', quantity: 1, rate: 50000, gstRate }],
    });
    const old = await call(app, owner, 'PUT', `/api/quotations/${q.id}`, body(12));
    expect(old.statusCode).toBe(400);
    expect(old.json().message).toMatch(/0, 5, 18, 40/);
    await call(app, owner, 'PATCH', '/api/workspace', { gstRates: [18, 12, 5, 0] });
    expect((await call(app, owner, 'PUT', `/api/quotations/${q.id}`, body(12))).statusCode).toBe(200);
    expect((await call(app, owner, 'PUT', `/api/quotations/${q.id}`, body(18))).statusCode).toBe(200);

    // Sharing a draft sends it.
    const share = (await call(app, owner, 'POST', `/api/quotations/${q.id}/share`, {})).json();
    expect((await call(app, owner, 'GET', `/api/quotations/${q.id}`)).json().quotation.status).toBe('sent');
    expect(share.phone).toBe('+919876511111');
    const again = (await call(app, owner, 'POST', `/api/quotations/${q.id}/share`, {})).json();
    expect(again.token).toBe(share.token);
    const pub = await app.inject({ method: 'GET', url: `/api/public/quotations/${share.token}` });
    expect(pub.statusCode).toBe(200);
    expect(pub.json().quotation.total).toBe(59000);
    expect(pub.json().quotation.shareToken).toBeUndefined();
    expect((await app.inject({ method: 'GET', url: '/api/public/quotations/not-a-real-token-123456789' })).statusCode).toBe(404);

    await call(app, owner, 'POST', `/api/quotations/${q.id}/status`, { status: 'accepted', updateDealValue: true });
    // Deal value is before GST unless the firm chooses otherwise.
    expect((await call(app, owner, 'GET', `/api/deals/${d.id}`)).json().deal.value).toBe(50000);

    // A second version accepted later supersedes the first, so only one price is the agreed one.
    const v2 = (await call(app, owner, 'POST', `/api/quotations/${q.id}/revise`, {})).json().quotation;
    await call(app, owner, 'PATCH', '/api/workspace', { dealValueIncludesGst: true });
    await call(app, owner, 'POST', `/api/quotations/${v2.id}/status`, { status: 'sent' });
    await call(app, owner, 'POST', `/api/quotations/${v2.id}/status`, { status: 'accepted', updateDealValue: true });
    const versions = (await call(app, owner, 'GET', `/api/quotations/${v2.id}`)).json().versions.map((v: { status: string }) => v.status);
    expect(versions).toEqual(['superseded', 'accepted']);
    expect((await call(app, owner, 'GET', `/api/deals/${d.id}`)).json().deal.value).toBe(59000);
    // The old link leads on to the new one, once that has a link of its own.
    const oldLink = async () => (await app.inject({ method: 'GET', url: `/api/public/quotations/${share.token}` })).json().newer;
    expect(await oldLink()).toBeNull();
    const next = (await call(app, owner, 'POST', `/api/quotations/${v2.id}/share`, {})).json().token;
    expect(await oldLink()).toBe(next);
  });

  it('puts the client of a quotation sent without a lead into Contacts, once', async () => {
    const owner = await signUp(app, 'Asha Rao', 'walk-in-owner@example.com');
    owner.workspaceId = (await call(app, owner, 'POST', '/api/workspaces', { name: 'Walk In Interiors', firmType: 'interior_design' })).json().workspace.id;
    const send = async () => {
      const q = (await call(app, owner, 'POST', '/api/quotations', { clientName: 'Walk In', clientPhone: '9876500077' })).json().quotation;
      await call(app, owner, 'PUT', `/api/quotations/${q.id}`, { title: 'Kitchen', quoteDate: q.quoteDate, clientName: 'Walk In', clientPhone: '9876500077', placeOfSupply: 'MH', items: [{ section: '', description: 'Units', unit: 'nos', quantity: 1, rate: 1000, gstRate: 18 }] });
      expect((await call(app, owner, 'POST', `/api/quotations/${q.id}/status`, { status: 'sent' })).statusCode).toBe(200);
      return (await call(app, owner, 'GET', `/api/quotations/${q.id}`)).json().quotation.contactId;
    };
    const first = await send();
    expect(first).toBeTruthy();
    expect(await send()).toBe(first);
    expect((await call(app, owner, 'GET', '/api/contacts?q=Walk In')).json().contacts).toHaveLength(1);
  });

  it('keeps an item library with starter items', async () => {
    const { owner } = await firmWithMember(app, 'accounts');
    expect((await call(app, owner, 'POST', '/api/quote-items/starter', {})).json().added).toBeGreaterThan(10);
    expect((await call(app, owner, 'POST', '/api/quote-items/starter', {})).statusCode).toBe(400);
    const created = await call(app, owner, 'POST', '/api/quote-items', { category: 'Furniture', description: 'Shoe rack', unit: 'nos', rate: 12000, gstRate: 18, hsnSac: '9403' });
    expect(created.statusCode).toBe(201);
    const found = (await call(app, owner, 'GET', '/api/quote-items?q=shoe')).json().items;
    expect(found).toHaveLength(1);
    expect((await call(app, owner, 'DELETE', `/api/quote-items/${found[0].id}`)).statusCode).toBe(204);
  });
});
