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

describe('global search', () => {
  it('finds records by name, number, phone and note text, and hides other people\'s records from an own-records role', async () => {
    const { owner, member } = await firmWithMember(app, 'sales');
    const created = (await call(app, owner, 'POST', '/api/leads', { name: 'Zephyr Searchable', phone: '9811122233', source: 'walk_in' })).json();
    const leadId = created.lead?.id ?? created.id;
    await call(app, owner, 'POST', `/api/leads/${leadId}/activities`, { type: 'note', body: 'Client wants teak veneer for the wardrobe' });
    const byName = (await call(app, owner, 'GET', '/api/search?q=zephyr')).json();
    expect(byName.groups.find((g: { type: string }) => g.type === 'leads').hits[0].title).toBe('Zephyr Searchable');
    const byPhone = (await call(app, owner, 'GET', '/api/search?q=22233&types=leads')).json();
    expect(byPhone.groups[0].total).toBe(1);
    const byNote = (await call(app, owner, 'GET', '/api/search?q=teak%20veneer&types=notes')).json();
    expect(byNote.groups[0].hits[0].sub).toContain('teak veneer');
    const asSales = (await call(app, member, 'GET', '/api/search?q=zephyr')).json();
    expect(asSales.groups.length).toBe(0);
  });
});
