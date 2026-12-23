import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
let owner: Client;
beforeAll(async () => {
  app = await freshApp();
  ({ owner } = await firmWithMember(app, 'sales'));
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

describe('restore records and property history', () => {
  it('lists a deleted lead with who deleted it, and restores it', async () => {
    const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Restore Lead', phone: '9833300001', source: 'website' })).json().lead;
    await call(app, owner, 'DELETE', `/api/leads/${l.id}`);
    const deleted = (await call(app, owner, 'GET', '/api/records/leads/deleted')).json().records;
    const row = deleted.find((r: { id: string }) => r.id === l.id);
    expect(row.deletedBy).toBe('Asha Rao');
    expect((await call(app, owner, 'POST', '/api/records/leads/restore', { ids: [l.id] })).json().restored).toBe(1);
    const list = (await call(app, owner, 'GET', '/api/leads?status=all&q=Restore%20Lead')).json().leads;
    expect(list.map((x: { id: string }) => x.id)).toContain(l.id);
  });

  it('records each field change on a contact with old and new value, from the record and from an import', async () => {
    const c = (await call(app, owner, 'POST', '/api/contacts', { name: 'History Person', phone: '9833300002', type: 'client', city: 'Pune' })).json().contact;
    await call(app, owner, 'PATCH', `/api/contacts/${c.id}`, { city: 'Mumbai', company: 'Studio H' });
    await call(app, owner, 'POST', '/api/import/contacts', { cells: [['Name', 'Phone', 'Email'], ['History Person', '9833300002', 'h@example.com']], name: 'Contacts.xlsx' });
    const h = (await call(app, owner, 'GET', `/api/records/contacts/${c.id}/history`)).json().history;
    expect(h.find((x: { property: string }) => x.property === 'city')).toMatchObject({ oldValue: 'Pune', newValue: 'Mumbai', source: 'record' });
    expect(h.find((x: { property: string }) => x.property === 'email')).toMatchObject({ oldValue: null, newValue: 'h@example.com', source: 'import' });
  });
});
