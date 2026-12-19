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

describe('contacts', () => {
  it('creates contacts, flags duplicate phones, and records referrals', async () => {
    const { owner } = await firmWithMember(app, 'sales');
    const partner = await call(app, owner, 'POST', '/api/contacts', { type: 'channel_partner', name: 'Skyline Builders', phone: '9811100000', commissionPercent: 5 });
    expect(partner.statusCode).toBe(201);
    expect(partner.json().contact.number).toBe(1);
    expect((await call(app, owner, 'POST', '/api/contacts', { name: 'Dup', phone: '+91 98111 00000' })).statusCode).toBe(409);
    const pid = partner.json().contact.id;
    const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Neha Joshi', phone: '9822200000', source: 'referral', referredById: pid })).json().lead;
    const detail = (await call(app, owner, 'GET', `/api/contacts/${pid}`)).json();
    expect(detail.referred.map((x: { id: string }) => x.id)).toContain(l.id);
    expect((await call(app, owner, 'GET', `/api/leads/${l.id}`)).json().referredBy.name).toBe('Skyline Builders');
  });

  it('turns the client into a contact when a lead converts, matching by phone', async () => {
    const { owner } = await firmWithMember(app, 'designer');
    const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Ravi Kulkarni', phone: '9833300000', source: 'website' })).json().lead;
    const d = (await call(app, owner, 'POST', `/api/leads/${l.id}/convert`, {})).json().deal;
    const lead = (await call(app, owner, 'GET', `/api/leads/${l.id}`)).json();
    expect(lead.client.name).toBe('Ravi Kulkarni');
    const contactDetail = (await call(app, owner, 'GET', `/api/contacts/${lead.client.id}`)).json();
    expect(contactDetail.deals.map((x: { id: string }) => x.id)).toContain(d.id);
    // Second project for the same client reuses the contact.
    const l2 = (await call(app, owner, 'POST', '/api/leads', { name: 'Ravi K (office)', phone: '9833300000', source: 'existing_client', allowDuplicate: true })).json().lead;
    await call(app, owner, 'POST', `/api/leads/${l2.id}/convert`, {});
    expect((await call(app, owner, 'GET', `/api/leads/${l2.id}`)).json().client.id).toBe(lead.client.id);
  });
});
