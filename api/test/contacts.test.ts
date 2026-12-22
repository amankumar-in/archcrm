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

  it('books a site visit from the contact, and lists the visits and calls of their deals', async () => {
    const { owner } = await firmWithMember(app, 'admin');
    const c = (await call(app, owner, 'POST', '/api/contacts', { name: 'Meera Shah', phone: '9844400000', address: '12 Lake Road', city: 'Pune' })).json().contact;
    const at = new Date(Date.now() + 86_400_000).toISOString();
    const own = await call(app, owner, 'POST', '/api/site-visits', { contactId: c.id, purpose: 'measurement', scheduledAt: at });
    expect(own.statusCode).toBe(201);
    expect(own.json().visit).toMatchObject({ contactName: 'Meera Shah', contactId: c.id });
    const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Meera Shah', phone: '9844400000', source: 'website', allowDuplicate: true })).json().lead;
    const d = (await call(app, owner, 'POST', `/api/leads/${l.id}/convert`, {})).json().deal;
    await call(app, owner, 'POST', '/api/site-visits', { dealId: d.id, purpose: 'measurement', scheduledAt: at });
    expect((await call(app, owner, 'GET', `/api/contacts/${c.id}`)).json().visits).toHaveLength(2);
    expect((await call(app, owner, 'GET', `/api/site-visits?contactId=${c.id}`)).json().visits).toHaveLength(2);
    // A call on the deal keeps its outcome; a call needs an outcome or words.
    expect((await call(app, owner, 'POST', `/api/deals/${d.id}/activities`, { type: 'call' })).statusCode).toBe(400);
    const logged = await call(app, owner, 'POST', `/api/deals/${d.id}/activities`, { type: 'call', outcome: 'connected', body: 'Wants two options' });
    expect(logged.json().activity).toMatchObject({ type: 'call', body: 'Connected: Wants two options' });
  });

  it('carries a corrected phone number to the leads that had the old one', async () => {
    const { owner } = await firmWithMember(app, 'accounts');
    const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Arun Das', phone: '9855500000', source: 'website' })).json().lead;
    const id = (await call(app, owner, 'GET', `/api/leads/${l.id}`)).json().client.id;
    await call(app, owner, 'PATCH', `/api/contacts/${id}`, { phone: '9855500001' });
    expect((await call(app, owner, 'GET', `/api/leads/${l.id}`)).json().lead.phone).toBe('+919855500001');
  });
});
