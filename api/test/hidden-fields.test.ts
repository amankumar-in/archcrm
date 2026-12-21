import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

describe('field-level access', () => {
  let owner: Client;
  let sales: Client;

  it('hides a field and its values from a role, everywhere, and refuses writes to it', async () => {
    ({ owner, member: sales } = await firmWithMember(app, 'sales'));
    const f = (await call(app, owner, 'POST', '/api/custom-fields', { object: 'lead', label: 'Commission', type: 'currency', hiddenFromRoles: ['sales', 'owner'] })).json().field;
    expect(f.hiddenFromRoles).toEqual(['sales']);
    await call(app, owner, 'POST', '/api/custom-fields', { object: 'lead', label: 'Floor', type: 'number' });
    const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Hidden Lead', phone: '9876592001', source: 'referral', custom: { commission: 25000, floor: 7 } })).json().lead;
    await call(app, owner, 'PATCH', `/api/leads/${l.id}`, { ownerId: (await call(app, owner, 'GET', '/api/members')).json().members.find((m: { roleKey: string }) => m.roleKey === 'sales').userId });
    // The owner sees it; sales doesn't, in the field list, the record or the list.
    expect((await call(app, owner, 'GET', `/api/leads/${l.id}`)).json().lead.custom).toMatchObject({ commission: 25000, floor: 7 });
    expect((await call(app, sales, 'GET', '/api/custom-fields?object=lead')).json().fields.map((x: { key: string }) => x.key)).toEqual(['floor']);
    const seen = (await call(app, sales, 'GET', `/api/leads/${l.id}`)).json().lead.custom;
    expect(seen).toEqual({ floor: 7 });
    const list = (await call(app, sales, 'GET', '/api/leads?status=all')).json().leads.find((x: { id: string }) => x.id === l.id);
    expect(list.custom.commission).toBeUndefined();
    // Writing to it is refused; other fields still save, and the hidden value stays.
    expect((await call(app, sales, 'PATCH', `/api/leads/${l.id}`, { custom: { commission: 1 } })).statusCode).toBe(403);
    expect((await call(app, sales, 'PATCH', `/api/leads/${l.id}`, { custom: { floor: 8 } })).statusCode).toBe(200);
    expect((await call(app, owner, 'GET', `/api/leads/${l.id}`)).json().lead.custom).toMatchObject({ commission: 25000, floor: 8 });
  });
});
