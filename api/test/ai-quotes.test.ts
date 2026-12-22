import type { FastifyInstance } from 'fastify';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { pool } from '../src/db/client.js';
import { env } from '../src/env.js';
import { quantityOf } from '../src/modules/room-measures.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
let owner: Client;
let member: Client;
const saved = { ...env };
let asked: Array<{ system: string; user: string }> = [];
let reply: (user: string) => unknown;

beforeAll(async () => {
  app = await freshApp();
  ({ owner, member } = (await firmWithMember(app, 'accounts')) as { owner: Client; member: Client });
});
beforeEach(() => {
  asked = [];
  Object.assign(env, { DEEPSEEK_API_KEY: 'k' });
  const real = globalThis.fetch;
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    if (!String(url).includes('api.deepseek.com')) return real(url, init);
    const [s, u] = JSON.parse(String(init.body)).messages;
    asked.push({ system: s.content, user: u.content });
    const r = reply(u.content);
    return new Response(JSON.stringify({ choices: [{ message: { content: typeof r === 'string' ? r : JSON.stringify(r) } }] }));
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  Object.assign(env, saved);
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

/** The number the catalogue line starting with this description was given. */
const no = (user: string, text: string) => Number(new RegExp(`^(\\d+)\\. .*${text}`, 'm').exec(user.split('Catalogue:\n')[1]!)![1]);
const quotes = async () => (await call(app, owner, 'GET', '/api/quotations')).json().quotations.length as number;

async function visit() {
  const v = (await call(app, owner, 'POST', '/api/site-visits', { contactName: 'Neha Gupta', contactPhone: '9820011111', scheduledAt: new Date().toISOString() })).json().visit as { id: string };
  const kitchen = (await call(app, owner, 'POST', `/api/site-visits/${v.id}/rooms`, { name: 'Kitchen', lengthFt: 12, widthFt: 8, heightFt: 10, notes: 'Wants white shutters' })).json().room;
  await call(app, owner, 'POST', `/api/site-visits/${v.id}/rooms/${kitchen.id}/features`, { kind: 'window', widthFt: 4, heightFt: 3 });
  await call(app, owner, 'POST', `/api/site-visits/${v.id}/rooms`, { name: 'Bedroom', lengthFt: 14, widthFt: 11 });
  await call(app, owner, 'POST', `/api/site-visits/${v.id}/rooms`, { name: 'Utility' });
  return v;
}

describe('AI draft quotation from a site visit', () => {
  it('works quantities out from the room, in the item’s own unit', () => {
    const room = { lengthFt: 12, widthFt: 8, heightFt: 10, features: [{ kind: 'window', widthFt: 4, heightFt: 3, count: 1 }, { kind: 'door', widthFt: 3, heightFt: 8, count: 1 }, { kind: 'electrical', widthFt: null, heightFt: null, count: 6 }] };
    expect(quantityOf(room, 'floor', 'sqft', null)).toBe(96);
    expect(quantityOf(room, 'floor', 'sqm', null)).toBe(8.92);
    expect(quantityOf(room, 'walls', 'sqft', null)).toBe(400 - 12 - 24);
    expect(quantityOf(room, 'walls_7ft', 'sqft', null)).toBe(280 - 12 - 21);
    expect(quantityOf(room, 'two_walls', 'rft', null)).toBe(20);
    expect(quantityOf(room, 'round', 'rmt', null)).toBe(12.19);
    expect(quantityOf(room, 'points', 'point', null)).toBe(6);
    // A measure that does not suit the unit, or was not taken, gives nothing rather than a guess.
    expect(quantityOf(room, 'floor', 'rft', null)).toBeNull();
    expect(quantityOf({ ...room, heightFt: null }, 'walls', 'sqft', null)).toBeNull();
    expect(quantityOf(null, 'floor', 'sqft', null)).toBeNull();
  });

  it('drafts an ordinary quotation with the catalogue’s rates, and never one from the AI', async () => {
    const v = await visit();
    reply = (u) => ({
      rooms: [
        { room: 2, items: [{ item: no(u, 'Wardrobe with lofts'), measure: 'front' }, { item: no(u, 'Interior painting'), measure: 'walls' }] },
        { room: 1, items: [{ item: no(u, 'Modular kitchen base units'), measure: 'two_walls', rate: 1, quantity: 9999 }, { item: no(u, 'Modular kitchen base units'), measure: 'one_wall' }, { item: no(u, 'Interior painting'), measure: 'walls' }, { item: 99999, measure: 'floor' }, { item: 'x' }] },
      ],
      whole: [],
      notInList: [{ room: 1, what: 'Water purifier' }],
    });
    const tiers = (await call(app, owner, 'GET', '/api/quote-catalogue')).json();
    const tier = tiers.tiers[1] as { id: string };
    const res = await call(app, owner, 'POST', '/api/ai/quotation', { visitId: v.id, tierId: tier.id, wants: 'White modular kitchen and one wardrobe. Call 98200 11111.' });
    expect(res.statusCode).toBe(201);
    const id = res.json().quotation.id as string;
    const { quotation: q, items } = (await call(app, owner, 'GET', `/api/quotations/${id}`)).json();
    expect(q).toMatchObject({ status: 'draft', clientName: 'Neha Gupta' });
    expect(items.map((i: { section: string; quantity: number }) => [i.section, i.quantity])).toEqual([['Kitchen', 20], ['Kitchen', 388], ['Bedroom', 77]]);
    for (const i of items) {
      const lib = tiers.items.find((x: { id: string }) => x.id === i.libraryItemId);
      expect([i.rate, i.unit, i.hsnSac, Number(i.gstRate)]).toEqual([lib.rate, lib.unit, lib.hsnSac, Number(lib.gstRate)]);
      expect([null, tier.id]).toContain(lib.tierId);
    }
    expect(q.total).toBeGreaterThan(0);

    // Rates and phone numbers are not sent out.
    expect(asked[0]!.user).toContain('Kitchen, 12 x 8 ft, height 10 ft. Wants white shutters');
    expect(asked[0]!.user).toContain('[phone]');
    expect(asked[0]!.user).not.toContain('98200');
    expect(asked[0]!.user).not.toMatch(/₹|rate/i);

    const note = (await call(app, owner, 'GET', `/api/ai/quotation/${id}`)).json().note;
    expect(note.notPriced).toEqual([{ room: 'Kitchen', what: 'Water purifier' }]);
    expect(note.toCheck).toContain('Bedroom: Paint, interior emulsion left out, height not measured.');
    expect(note.toCheck).toContain('Utility was not measured.');
    // It is for the team: nothing of it is in what the client sees.
    const { token } = (await call(app, owner, 'POST', `/api/quotations/${id}/share`)).json();
    const seen = (await app.inject({ url: `/api/public/quotations/${token}` })).body;
    expect(seen).toContain('Kitchen');
    expect(seen).not.toContain('Water purifier');
    expect((await call(app, owner, 'DELETE', `/api/ai/quotation/${id}`)).statusCode).toBe(204);
    expect((await call(app, owner, 'GET', `/api/ai/quotation/${id}`)).json().note).toBeNull();
  });

  it('makes no quotation when the AI fails or nothing matches, or no room is measured', async () => {
    const v = await visit();
    const before = await quotes();
    reply = () => 'I cannot help with that.';
    expect((await call(app, owner, 'POST', '/api/ai/quotation', { visitId: v.id })).statusCode).toBe(502);
    reply = () => ({ rooms: [], whole: [], notInList: [{ room: null, what: 'Swimming pool' }] });
    expect((await call(app, owner, 'POST', '/api/ai/quotation', { visitId: v.id })).statusCode).toBe(422);
    const bare = (await call(app, owner, 'POST', '/api/site-visits', { contactName: 'No rooms', scheduledAt: new Date().toISOString() })).json().visit;
    asked = [];
    expect((await call(app, owner, 'POST', '/api/ai/quotation', { visitId: bare.id })).statusCode).toBe(400);
    expect(asked).toHaveLength(0);
    expect(await quotes()).toBe(before);
  });

  it('needs permission to make quotations and to open the visit', async () => {
    const v = await visit();
    const roles = (await call(app, owner, 'GET', '/api/roles')).json().roles as Array<{ id: string; key: string }>;
    await call(app, owner, 'PATCH', `/api/roles/${roles.find((r) => r.key === 'accounts')!.id}`, { permissions: ['quotations.view', 'site_visits.view'] });
    expect((await call(app, member, 'POST', '/api/ai/quotation', { visitId: v.id })).statusCode).toBe(403);
  });
});
