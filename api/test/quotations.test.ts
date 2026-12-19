import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { quoteTotals } from '../src/modules/quote-math.js';
import { call, firmWithMember, freshApp } from './helpers.js';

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
    expect(intra.cgst + intra.sgst).toBe(34605.45);
    expect(Math.abs(intra.cgst - intra.sgst)).toBeLessThanOrEqual(0.01);
    expect(intra.igst).toBe(0);
    expect(intra.total).toBe(226858);
    expect(intra.roundOff).toBe(0.05);
    const inter = quoteTotals(items, 'MH', 'KA');
    expect(inter.igst).toBe(34605.45);
    expect(inter.cgst).toBe(0);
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
    expect(q).toMatchObject({ number: 1, version: 1, title: 'Mehta 3 BHK', clientName: 'Rohan Mehta', placeOfSupply: 'MH', status: 'draft' });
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
    expect(v2).toMatchObject({ number: 1, version: 2, status: 'draft' });
    const detail = (await call(app, owner, 'GET', `/api/quotations/${v2.id}`)).json();
    expect(detail.items).toHaveLength(2);
    expect(detail.versions.map((v: { status: string }) => v.status)).toEqual(['superseded', 'draft']);
    const list = (await call(app, owner, 'GET', '/api/quotations')).json().quotations;
    expect(list).toHaveLength(1);
    const dealDetail = (await call(app, owner, 'GET', `/api/deals/${d.id}`)).json();
    expect(dealDetail.activities.map((a: { body: string }) => a.body).join(' | ')).toMatch(/Q-0001 sent to the client/);
  });
});
