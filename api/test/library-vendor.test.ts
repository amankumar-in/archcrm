import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
let owner: Client;
let member: Client;
let vendorId: string;
beforeAll(async () => {
  app = await freshApp();
  ({ owner, member } = (await firmWithMember(app, 'accounts')) as { owner: Client; member: Client });
  vendorId = (await call(app, owner, 'POST', '/api/contacts', { type: 'vendor', name: 'Suresh Pawar', company: 'Pawar Laminates', phone: '9822055555' })).json().contact.id;
  const roles = (await call(app, owner, 'GET', '/api/roles')).json().roles as Array<{ id: string; key: string }>;
  await call(app, owner, 'PATCH', `/api/roles/${roles.find((r) => r.key === 'accounts')!.id}`, { permissions: ['quotations.view', 'quotations.create', 'quotations.edit'] });
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

const item = { description: 'Laminate 1 mm, oak', unit: 'sqft', rate: 120, gstRate: 18 };
const add = (json: object) => call(app, owner, 'POST', '/api/quote-items', { ...item, ...json });
const inCatalogue = async (c: Client, id: string) => (await call(app, c, 'GET', '/api/quote-catalogue')).json().items.find((i: { id: string }) => i.id === id);

describe('vendor on a library item', () => {
  it('keeps who it is bought from, their product page and the delivery time', async () => {
    const made = await add({ vendorId, productUrl: 'https://example.com/oak', leadDays: 12 });
    expect(made.statusCode).toBe(201);
    const id = made.json().item.id;
    expect(await inCatalogue(owner, id)).toMatchObject({ vendorId, vendorName: 'Pawar Laminates', productUrl: 'https://example.com/oak', leadDays: 12 });
    await call(app, owner, 'PATCH', `/api/quote-items/${id}`, { ...item, vendorId: null, productUrl: '', leadDays: null });
    expect(await inCatalogue(owner, id)).toMatchObject({ vendorId: null, vendorName: null, productUrl: null, leadDays: null });
  });

  it('refuses a vendor of another firm, a link that is not a web page and odd days', async () => {
    const other = (await firmWithMember(app, 'sales')).owner;
    const theirs = (await call(app, other, 'POST', '/api/contacts', { type: 'vendor', name: 'Someone else', phone: '9822066666' })).json().contact.id;
    expect((await add({ vendorId: theirs })).statusCode).toBe(400);
    expect((await add({ productUrl: 'javascript:alert(1)' })).statusCode).toBe(400);
    expect((await add({ leadDays: 2.5 })).statusCode).toBe(400);
  });

  it('hides the vendor from people who cannot see cost prices, and their edits leave it alone', async () => {
    const id = (await add({ vendorId, productUrl: 'https://example.com/oak', leadDays: 5 })).json().item.id;
    expect(await inCatalogue(member, id)).toMatchObject({ vendorId: null, vendorName: null, productUrl: null, leadDays: 5 });
    expect((await call(app, member, 'GET', '/api/quote-items?q=oak')).body).not.toContain(vendorId);
    const edited = await call(app, member, 'PATCH', `/api/quote-items/${id}`, { ...item, rate: 130, vendorId: null, productUrl: null, leadDays: 6 });
    expect(edited.statusCode).toBe(200);
    expect(edited.body).not.toContain(vendorId);
    expect(await inCatalogue(owner, id)).toMatchObject({ rate: 130, vendorId, productUrl: 'https://example.com/oak', leadDays: 6 });
  });
});
