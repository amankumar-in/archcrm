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

  it('will not complete a future visit before check-in, and needs an outcome', async () => {
    const later = new Date(Date.now() + 86_400_000).toISOString();
    const v = (await call(app, owner, 'POST', '/api/site-visits', { contactName: 'Tomorrow client', scheduledAt: later })).json().visit;
    expect((await call(app, owner, 'POST', `/api/site-visits/${v.id}/complete`, { outcome: 'x' })).statusCode).toBe(400);
    await call(app, owner, 'POST', `/api/site-visits/${v.id}/check-in`, {});
    expect((await call(app, owner, 'POST', `/api/site-visits/${v.id}/complete`, {})).statusCode).toBe(400);
    expect((await call(app, owner, 'POST', `/api/site-visits/${v.id}/complete`, { outcome: 'Measured' })).statusCode).toBe(200);
  });

  it('only accepts Google Maps links', async () => {
    const when = new Date(Date.now() + 3600_000).toISOString();
    const bad = await call(app, owner, 'POST', '/api/site-visits', { contactName: 'X', scheduledAt: when, mapsUrl: 'https://example.com/maps' });
    expect(bad.statusCode).toBe(400);
    for (const url of ['https://maps.app.goo.gl/AbC123', 'https://www.google.com/maps/place/Baner', 'https://www.google.co.in/maps/@18.5,73.7,15z']) {
      expect((await call(app, owner, 'POST', '/api/site-visits', { contactName: 'X', scheduledAt: when, mapsUrl: url })).statusCode).toBe(201);
    }
  });

  it('rejects bad input', async () => {
    expect((await call(app, owner, 'POST', '/api/site-visits', { scheduledAt: new Date().toISOString() })).statusCode).toBe(400);
    expect((await call(app, owner, 'POST', '/api/site-visits', { contactName: 'X', scheduledAt: new Date().toISOString(), mapsUrl: 'javascript:alert(1)' })).statusCode).toBe(400);
  });
});

describe('site visit photos', () => {
  it('uploads, lists, serves with range and deletes a photo', async () => {
    const { owner } = await firmWithMember(app, 'accounts');
    const when = new Date(Date.now() + 3600_000).toISOString();
    const v = (await call(app, owner, 'POST', '/api/site-visits', { contactName: 'Photo client', scheduledAt: when })).json().visit;
    const boundary = '----archcrm';
    const png = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a4ab0000000049454e44ae426082', 'hex');
    const body = Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="caption"\r\n\r\nKitchen wall\r\n`),
      Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="wall.png"\r\nContent-Type: image/png\r\n\r\n`),
      png,
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ]);
    const up = await app.inject({
      method: 'POST',
      url: `/api/site-visits/${v.id}/media`,
      headers: { cookie: owner.cookie, 'x-workspace-id': owner.workspaceId!, 'content-type': `multipart/form-data; boundary=${boundary}` },
      payload: body,
    });
    expect(up.statusCode).toBe(201);
    expect(up.json().media).toMatchObject({ kind: 'photo', caption: 'Kitchen wall', sizeBytes: png.length });
    const id = up.json().media.id;
    const list = (await call(app, owner, 'GET', `/api/site-visits/${v.id}/media`)).json();
    expect(list.media).toHaveLength(1);
    const file = await app.inject({ method: 'GET', url: `/api/media/${id}`, headers: { cookie: owner.cookie, 'x-workspace-id': owner.workspaceId!, range: 'bytes=0-7' } });
    expect(file.statusCode).toBe(206);
    expect(file.rawPayload.equals(png.subarray(0, 8))).toBe(true);
    expect((await app.inject({ method: 'GET', url: `/api/media/${id}` })).statusCode).toBe(401);
    expect((await call(app, owner, 'DELETE', `/api/media/${id}`)).statusCode).toBe(204);
  });
});

describe('visit results and carpet area', () => {
  it('books the next visit when one is rescheduled, and counts only carpet rooms in carpet area', async () => {
    const { owner: o } = await firmWithMember(app, 'sales');
    const start = new Date(Date.now() - 60 * 60_000).toISOString();
    const visit = (await call(app, o, 'POST', '/api/site-visits', { contactName: 'Mrs. Rao', contactPhone: '9822088888', purpose: 'measurement', scheduledAt: start, durationMinutes: 60, address: 'Baner, Pune 411045', landmark: 'Opposite the petrol pump', bhk: '2bhk' })).json().visit;
    expect(visit).toMatchObject({ landmark: 'Opposite the petrol pump', bhk: '2bhk' });
    await call(app, o, 'POST', `/api/site-visits/${visit.id}/rooms`, { name: 'Living room', lengthFt: 15, widthFt: 12 });
    await call(app, o, 'POST', `/api/site-visits/${visit.id}/rooms`, { name: 'Balcony', lengthFt: 10, widthFt: 4, inCarpet: false });
    const d = (await call(app, o, 'GET', `/api/site-visits/${visit.id}`)).json();
    expect(d.areas).toEqual({ carpetSqft: 180, floorSqft: 220 });
    expect((await call(app, o, 'POST', `/api/site-visits/${visit.id}/complete`, { result: 'rescheduled', outcome: 'Society lift under repair' })).statusCode).toBe(400);
    const later = new Date(Date.now() + 2 * 86_400_000).toISOString();
    const res = (await call(app, o, 'POST', `/api/site-visits/${visit.id}/complete`, { result: 'rescheduled', outcome: 'Society lift under repair', rescheduleAt: later })).json();
    expect(res.visit).toMatchObject({ status: 'completed', result: 'rescheduled' });
    expect(res.next).toMatchObject({ status: 'scheduled', contactName: 'Mrs. Rao', landmark: 'Opposite the petrol pump' });
    expect(new Date(res.next.scheduledAt).toISOString()).toBe(later);
  });
});
