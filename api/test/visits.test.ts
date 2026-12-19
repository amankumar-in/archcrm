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

describe('site visits', () => {
  let owner: Client;
  let supervisor: Client;
  let visitId: string;
  let leadId: string;

  it('schedules a visit from a lead, filling contact and address, and logs it on the lead', async () => {
    ({ owner, member: supervisor } = await firmWithMember(app, 'site_supervisor'));
    const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Rohan Mehta', phone: '9876543210', source: 'instagram', locality: 'Baner', city: 'Pune' })).json().lead;
    leadId = l.id;
    const when = new Date(Date.now() + 3600_000).toISOString();
    const res = await call(app, owner, 'POST', '/api/site-visits', { leadId, scheduledAt: when, purpose: 'measurement' });
    expect(res.statusCode).toBe(201);
    expect(res.json().visit).toMatchObject({ number: 1, contactName: 'Rohan Mehta', contactPhone: '+919876543210', address: 'Baner, Pune', status: 'scheduled' });
    visitId = res.json().visit.id;
    const lead = (await call(app, owner, 'GET', `/api/leads/${leadId}`)).json();
    expect(lead.activities[0].body).toMatch(/^Site visit SV-0001 scheduled for/);
  });

  it('checks in, records rooms and completes', async () => {
    expect((await call(app, owner, 'POST', `/api/site-visits/${visitId}/check-in`, { lat: 18.56, lng: 73.78 })).json().visit.status).toBe('checked_in');
    expect((await call(app, owner, 'POST', `/api/site-visits/${visitId}/check-in`, {})).statusCode).toBe(400);
    const room = await call(app, owner, 'POST', `/api/site-visits/${visitId}/rooms`, { name: 'Living room', lengthFt: 18.5, widthFt: 12, heightFt: 10 });
    expect(room.json().room).toMatchObject({ name: 'Living room', lengthFt: 18.5 });
    const done = await call(app, owner, 'POST', `/api/site-visits/${visitId}/complete`, { outcome: 'Client wants modular kitchen first' });
    expect(done.json().visit.status).toBe('completed');
    const lead = (await call(app, owner, 'GET', `/api/leads/${leadId}`)).json();
    expect(lead.activities[0].body).toBe('Site visit SV-0001 completed. 1 rooms measured. Client wants modular kitchen first');
  });

  it('shows site supervisors only visits assigned to them', async () => {
    expect((await call(app, supervisor, 'GET', '/api/site-visits?range=all')).json().visits).toHaveLength(0);
    expect((await call(app, supervisor, 'GET', `/api/site-visits/${visitId}`)).statusCode).toBe(404);
    const when = new Date(Date.now() + 7200_000).toISOString();
    const members = (await call(app, owner, 'GET', '/api/members')).json().members as Array<{ userId: string; roleKey: string }>;
    const sup = members.find((m) => m.roleKey === 'site_supervisor')!;
    await call(app, owner, 'POST', '/api/site-visits', { contactName: 'Walk-in client', scheduledAt: when, assignedTo: sup.userId });
    expect((await call(app, supervisor, 'GET', '/api/site-visits?range=all')).json().visits).toHaveLength(1);
  });

  it('rejects bad input', async () => {
    expect((await call(app, owner, 'POST', '/api/site-visits', { scheduledAt: new Date().toISOString() })).statusCode).toBe(400);
    expect((await call(app, owner, 'POST', '/api/site-visits', { contactName: 'X', scheduledAt: new Date().toISOString(), mapsUrl: 'javascript:alert(1)' })).statusCode).toBe(400);
  });
});
