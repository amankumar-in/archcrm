import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { call, firmWithMember, freshApp } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

describe('the designer’s material list', () => {
  it('is written without prices, cannot be handed over incomplete, and is priced only for those who quote', async () => {
    const { owner, member: designer } = await firmWithMember(app, 'designer');
    const lead = (await call(app, owner, 'POST', '/api/leads', { name: 'Iyer flat', phone: '9876500011', source: 'website' })).json().lead;
    const members = (await call(app, owner, 'GET', '/api/members')).json().members;
    await call(app, owner, 'PATCH', `/api/leads/${lead.id}`, { ownerId: members.find((m: { roleKey: string }) => m.roleKey === 'designer').userId });
    const on = `?leadId=${lead.id}`;

    expect((await call(app, designer, 'GET', '/api/quotations')).statusCode).toBe(403);
    expect((await call(app, designer, 'GET', '/api/quote-catalogue')).json().items.every((i: { rate: number; purchaseRate: number | null }) => i.rate === 0 && i.purchaseRate === null)).toBe(true);
    const items = (await call(app, designer, 'GET', `/api/design-list/catalogue`)).json().items;
    expect(items.length).toBeGreaterThan(0);
    expect(Object.keys(items[0])).not.toContain('rate');

    const picked = { id: 'a', room: 'Kitchen', item: 'Shutters', material: items[0].material ?? items[0].description, unit: items[0].unit, quantity: 10, catalogItemId: items[0].id };
    const typed = { id: 'b', room: 'Kitchen', item: 'Handles' };
    const saved = await call(app, designer, 'PUT', `/api/design-list${on}`, { lines: [picked, typed], version: 0 });
    expect(saved.statusCode).toBe(200);
    expect(saved.json().missing).toEqual([{ id: 'b', room: 'Kitchen', item: 'Handles', what: ['material', 'size'] }]);
    expect((await call(app, designer, 'PUT', `/api/design-list${on}`, { lines: [], version: 0 })).statusCode).toBe(409);
    expect((await call(app, designer, 'POST', `/api/design-list/handover${on}`)).statusCode).toBe(400);
    await call(app, designer, 'PUT', `/api/design-list${on}`, { lines: [picked, { ...typed, material: 'Brass handles', quantity: 8 }], version: 1 });
    expect((await call(app, designer, 'POST', `/api/design-list/handover${on}`)).statusCode).toBe(200);

    expect((await call(app, designer, 'GET', `/api/design-list${on}`)).json().rates).toBeUndefined();
    const forSales = (await call(app, owner, 'GET', `/api/design-list${on}`)).json();
    expect(Object.keys(forSales.rates)).toEqual(['a']);
    expect(forSales.handedOverAt).toBeTruthy();

    // A quotation pre-filled from a visit remembers which measured item a line came from.
    const measuredLead = (await call(app, owner, 'POST', '/api/leads', { name: 'Rao flat', phone: '9876500012', source: 'website' })).json().lead;
    const v = (await call(app, owner, 'POST', '/api/site-visits', { leadId: measuredLead.id, scheduledAt: new Date().toISOString() })).json().visit;
    const room = (await call(app, owner, 'POST', `/api/site-visits/${v.id}/rooms`, { name: 'Bedroom', lengthFt: 14, widthFt: 11 })).json().room;
    expect((await call(app, owner, 'POST', `/api/site-visits/${v.id}/rooms/${room.id}/items`, { name: 'Wardrobe', heightFt: 7, widthFt: 6 })).statusCode).toBeLessThan(300);

    const [seeded] = (await call(app, owner, 'GET', `/api/design-list?leadId=${measuredLead.id}`)).json().lines;
    const made = (await call(app, owner, 'POST', '/api/quotations', { leadId: measuredLead.id })).json().quotation;
    const quoted = (await call(app, owner, 'GET', `/api/quotations/${made.id}`)).json().items;
    const wardrobe = quoted.find((i: { visitItemId: string | null }) => i.visitItemId);
    expect(wardrobe.visitItemId).toBe(seeded.visitItemId);
    expect(wardrobe.visitSeed).toBeTruthy();

    // A line from the design with no rate would be given away: it cannot be sent until priced.
    const unpriced = { description: 'Sliding closet', unit: 'sqft', quantity: 42, rate: 0, gstRate: 18, designLineId: 'd1' };
    const priced = { description: 'Painting', unit: 'sqft', quantity: 10, rate: 20, gstRate: 18 };
    const put = await call(app, owner, 'PUT', `/api/quotations/${made.id}`, { title: 'Home', clientName: 'Rao', quoteDate: made.quoteDate, placeOfSupply: 'MH', items: [priced, unpriced] });
    expect(put.statusCode).toBe(200);
    for (const [path, body] of [['share', undefined], ['status', { status: 'sent' }]] as const) {
      const refused = await call(app, owner, 'POST', `/api/quotations/${made.id}/${path}`, body);
      expect(refused.statusCode).toBe(400);
      expect(refused.json().message).toContain('Sliding closet');
    }
    await call(app, owner, 'PUT', `/api/quotations/${made.id}`, { title: 'Home', clientName: 'Rao', quoteDate: made.quoteDate, placeOfSupply: 'MH', items: [priced, { ...unpriced, rate: 1200 }] });
    expect((await call(app, owner, 'POST', `/api/quotations/${made.id}/share`)).statusCode).toBe(200);
  });
});
