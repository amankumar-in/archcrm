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
    // Half of a printed number finds it too.
    expect((await call(app, owner, 'GET', '/api/search?q=L-00&types=leads')).json().groups[0].total).toBe(1);
    // A record number is not a piece of a phone number.
    expect((await call(app, owner, 'GET', '/api/search?q=Q-22233')).json().groups.length).toBe(0);
    const byNote = (await call(app, owner, 'GET', '/api/search?q=teak%20veneer&types=notes')).json();
    expect(byNote.groups[0].hits[0].sub).toContain('teak veneer');
    const asSales = (await call(app, member, 'GET', '/api/search?q=zephyr')).json();
    expect(asSales.groups.length).toBe(0);
  });

  it('finds snags, RFIs and warranty claims by words and number, and only on projects a person works on', async () => {
    const { owner, member } = await firmWithMember(app, 'designer');
    const p = (await call(app, owner, 'POST', '/api/projects', { name: 'Search villa', clientName: 'Asha', jobType: 'custom', startDate: '2026-03-01', contractValue: 0 })).json().project;
    expect((await call(app, owner, 'POST', `/api/projects/${p.id}/punch`, { title: 'Quillwork panel scratched' })).statusCode).toBe(201);
    expect((await call(app, owner, 'POST', `/api/projects/${p.id}/rfis`, { subject: 'Quillwork height', question: 'What height?' })).statusCode).toBe(201);
    expect((await call(app, owner, 'POST', `/api/projects/${p.id}/claims`, { title: 'Quillwork hinge loose' })).statusCode).toBe(201);
    const g = (await call(app, owner, 'GET', '/api/search?q=quillwork&types=work')).json().groups[0];
    expect(g.total).toBe(3);
    expect(g.hits.map((h: { to: string }) => h.to.split('/').pop()).sort()).toEqual(['punch', 'rfis', 'warranty']);
    expect((await call(app, owner, 'GET', '/api/search?q=RFI-1&types=work')).json().groups[0].hits[0].title).toBe('RFI-1 · Quillwork height');
    const as = (await call(app, member, 'GET', '/api/search?q=quillwork&types=work')).json().groups;
    const role = (await call(app, member, 'GET', '/api/search?q=search%20villa&types=projects')).json().groups;
    expect(as.length).toBe(role.length);
  });
});
