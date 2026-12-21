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

describe('import wizard', () => {
  it('previews duplicate groups, then merges, skips or creates per decision', async () => {
    const existing = (await call(app, owner, 'POST', '/api/leads', { name: 'Meera Joshi', phone: '9811100001', source: 'website' })).json().lead;
    const rows = [
      { name: 'Meera J', phone: '+91 98111 00001', email: 'meera@example.com', city: 'Pune' },
      { name: 'Ravi Kulkarni', phone: '9811100002', city: 'Nashik' },
      { name: 'No phone here' },
    ];
    const preview = (await call(app, owner, 'POST', '/api/import/leads', { rows, preview: true })).json();
    expect(preview.toCreate).toBe(1);
    expect(preview.duplicates).toHaveLength(1);
    expect(preview.duplicates[0].existing.id).toBe(existing.id);
    expect(preview.duplicates[0].changes).toMatchObject({ email: 'meera@example.com', city: 'Pune' });
    expect(preview.errors).toHaveLength(1);

    const done = (await call(app, owner, 'POST', '/api/import/leads', { rows, decisions: { '0': 'merge' }, dontOverwrite: ['name'] })).json();
    expect(done).toMatchObject({ created: 1, updated: 1 });
    const after = (await call(app, owner, 'GET', `/api/leads/${existing.id}`)).json().lead;
    expect(after.name).toBe('Meera Joshi');
    expect(after.city).toBe('Pune');
  });

  it('Create only skips existing records; Update only creates nothing', async () => {
    const rows = [{ name: 'Meera Again', phone: '9811100001', city: 'Mumbai' }, { name: 'Brand New', phone: '9811100009' }];
    const createOnly = (await call(app, owner, 'POST', '/api/import/leads', { mode: 'create', rows })).json();
    expect(createOnly).toMatchObject({ created: 1, updated: 0, skipped: 1 });
    const updateOnly = (await call(app, owner, 'POST', '/api/import/leads', { mode: 'update', rows: [{ phone: '9811100001', city: 'Mumbai' }, { name: 'Ghost', phone: '9811100077' }], mergeRule: 'file' })).json();
    expect(updateOnly.created).toBe(0);
    expect(updateOnly.updated).toBe(1);
  });

  it('imports contacts and matches them by e-mail', async () => {
    const first = (await call(app, owner, 'POST', '/api/import/contacts', { rows: [{ name: 'Studio Vendor', email: 'sales@vendor.in', type: 'vendor' }] })).json();
    expect(first.created).toBe(1);
    const again = (await call(app, owner, 'POST', '/api/import/contacts', { rows: [{ name: 'Studio Vendor', email: 'SALES@vendor.in', city: 'Surat' }], preview: true })).json();
    expect(again.duplicates).toHaveLength(1);
  });

  it('needs the Import data permission', async () => {
    const { member } = await firmWithMember(app, 'site_supervisor');
    expect((await call(app, member, 'POST', '/api/import/leads', { rows: [{ name: 'x', phone: '9811100003' }] })).statusCode).toBeGreaterThanOrEqual(400);
  });
});
