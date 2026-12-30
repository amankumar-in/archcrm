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

  it('opens a lead when a client with no open work books a first visit, and only then', async () => {
    const person = (await call(app, owner, 'POST', '/api/contacts', { name: 'Kavita Joshi', type: 'client', phone: '9812345001' })).json().contact;
    const book = (purpose: string, days: number, contactId = person.id) => call(app, owner, 'POST', '/api/site-visits', { contactId, purpose, scheduledAt: new Date(Date.now() + days * 86_400_000).toISOString() }).then((r) => r.json());
    expect((await book('warranty', 3)).newLead).toBeNull();
    const first = await book('measurement', 4);
    expect(first.visit.leadId).toBe(first.newLead.id);
    expect((await call(app, owner, 'GET', `/api/leads/${first.newLead.id}`)).json().lead).toMatchObject({ name: 'Kavita Joshi', contactId: person.id, status: 'converted' });
    expect((await book('design_presentation', 5)).newLead).toBeNull();
    const vendor = (await call(app, owner, 'POST', '/api/contacts', { name: 'Sai Plywood', type: 'vendor', phone: '9812345002' })).json().contact;
    expect((await book('measurement', 6, vendor.id)).newLead).toBeNull();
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

  it('finishes on the measurements alone, makes the next step someone\'s task, and shows the sizes on the lead', async () => {
    const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Sizes Lead', phone: '9812300088', source: 'referral', city: 'Pune' })).json().lead;
    const v = (await call(app, owner, 'POST', '/api/site-visits', { leadId: l.id, purpose: 'measurement', scheduledAt: new Date().toISOString(), bhk: '2bhk' })).json().visit;
    await call(app, owner, 'POST', `/api/site-visits/${v.id}/rooms`, { name: 'Kitchen', lengthFt: 10.5, widthFt: 8 });
    expect((await call(app, owner, 'POST', `/api/site-visits/${v.id}/complete`, { result: 'site_not_ready' })).statusCode).toBe(400);
    expect((await call(app, owner, 'POST', `/api/site-visits/${v.id}/complete`, { result: 'measured', nextStep: 'Send sizes to the designer' })).statusCode).toBe(200);
    const tasks = (await call(app, owner, 'GET', `/api/tasks?leadId=${l.id}`)).json().tasks;
    expect(tasks.map((x: { title: string }) => x.title)).toEqual(['Send sizes to the designer']);
    const sizes = (await call(app, owner, 'GET', `/api/site-visits/measurements?leadId=${l.id}`)).json().visits;
    expect(sizes).toHaveLength(1);
    expect(sizes[0].rooms[0]).toMatchObject({ name: 'Kitchen', lengthFt: 10.5, widthFt: 8 });
    expect((await call(app, owner, 'GET', `/api/leads/${l.id}`)).json().lead).toMatchObject({ carpetArea: null, configuration: '2bhk' });
  });

  it('will not complete a future visit before check-in, and one that went otherwise needs its reason', async () => {
    const later = new Date(Date.now() + 86_400_000).toISOString();
    const v = (await call(app, owner, 'POST', '/api/site-visits', { contactName: 'Tomorrow client', scheduledAt: later })).json().visit;
    expect((await call(app, owner, 'POST', `/api/site-visits/${v.id}/complete`, { outcome: 'x' })).statusCode).toBe(400);
    await call(app, owner, 'POST', `/api/site-visits/${v.id}/check-in`, {});
    expect((await call(app, owner, 'POST', `/api/site-visits/${v.id}/complete`, { result: 'partly_measured' })).statusCode).toBe(400);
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

describe('booking a visit, and visits left open', () => {
  let owner: Client;
  const at = (ms: number) => new Date(Date.now() + ms).toISOString();
  const list = async (range: string) => (await call(app, owner, 'GET', `/api/site-visits?range=${range}`)).json() as { visits: Array<{ contactName: string; late: boolean }>; overdue: number };

  it('makes a new person a contact and a lead, and finds them again with their work', async () => {
    ({ owner } = await firmWithMember(app, 'admin'));
    const made = (await call(app, owner, 'POST', '/api/site-visits', { contactName: 'Meera Kulkarni', contactPhone: '9812345111', purpose: 'first_meeting', scheduledAt: at(86_400_000) })).json();
    expect(made.visit.contactId).toBeTruthy();
    expect(made.visit.leadId).toBe(made.newLead.id);
    // The same phone is the same person, however the name is typed.
    const again = (await call(app, owner, 'POST', '/api/site-visits', { contactName: 'Meera K', contactPhone: '+91 98123 45111', scheduledAt: at(2 * 86_400_000) })).json();
    expect(again.visit.contactId).toBe(made.visit.contactId);
    const found = (await call(app, owner, 'GET', '/api/site-visits/clients?q=meera')).json().clients;
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ name: 'Meera Kulkarni', contactId: made.visit.contactId });
    // Booking moves the lead into the pipeline, so their work is the deal (or the lead where the firm has no such stage).
    expect(found[0].works[0].dealId ?? found[0].works[0].leadId).toBeTruthy();
    const byRecord = (await call(app, owner, 'GET', `/api/site-visits/clients?leadId=${made.newLead.id}`)).json().clients;
    expect(byRecord[0].name).toBe('Meera Kulkarni');
  });

  it('keeps a visit whose time has passed in the scheduled list, marked overdue, never under Past', async () => {
    await call(app, owner, 'POST', '/api/site-visits', { contactName: 'Left Open', scheduledAt: at(-3 * 86_400_000) });
    const open = await list('open');
    expect(open.overdue).toBe(1);
    expect(open.visits[0]).toMatchObject({ contactName: 'Left Open', late: true });
    expect((await list('overdue')).visits.map((v) => v.contactName)).toEqual(['Left Open']);
    expect((await list('past')).visits).toHaveLength(0);
    // The Scheduled tab holds only what is still to happen.
    expect((await list('scheduled')).visits.map((v) => v.contactName)).not.toContain('Left Open');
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

  it('records openings, beams and service points per room, voice notes, 360 photos, sketches and the check-out location', async () => {
    const { owner } = await firmWithMember(app, 'designer');
    const v = (await call(app, owner, 'POST', '/api/site-visits', { contactName: 'Survey client', scheduledAt: new Date(Date.now() + 600_000).toISOString() })).json().visit;
    await call(app, owner, 'POST', `/api/site-visits/${v.id}/check-in`, { lat: 18.5590, lng: 73.7868 });
    const room = (await call(app, owner, 'POST', `/api/site-visits/${v.id}/rooms`, { name: 'Living', lengthFt: 16, widthFt: 12, heightFt: 10 })).json().room;
    const add = (body: object) => call(app, owner, 'POST', `/api/site-visits/${v.id}/rooms/${room.id}/features`, body);
    expect((await add({ kind: 'window', wall: 2, widthFt: 6, heightFt: 4, levelFt: 3, offsetFt: 2 })).statusCode).toBe(201);
    expect((await add({ kind: 'beam', wall: 1, widthFt: 1, levelFt: 1.5 })).statusCode).toBe(201);
    expect((await add({ kind: 'switchboard', wall: 3, count: 2, notes: 'Next to the door' })).statusCode).toBe(201);
    expect((await add({ kind: 'staircase' })).statusCode).toBe(400);
    expect((await add({ kind: 'door', wall: 5 })).statusCode).toBe(400);
    const detail = (await call(app, owner, 'GET', `/api/site-visits/${v.id}`)).json();
    expect(detail.rooms[0].features.map((f: { kind: string }) => f.kind)).toEqual(['window', 'beam', 'switchboard']);
    expect(detail.rooms[0].features[0]).toMatchObject({ wall: 2, widthFt: 6, heightFt: 4, levelFt: 3, offsetFt: 2 });

    const boundary = '----archcrm';
    const up = (fields: Record<string, string>, name: string, type: string, data: Buffer) =>
      app.inject({
        method: 'POST',
        url: `/api/site-visits/${v.id}/media`,
        headers: { cookie: owner.cookie, 'x-workspace-id': owner.workspaceId!, 'content-type': `multipart/form-data; boundary=${boundary}` },
        payload: Buffer.concat([
          ...Object.entries(fields).map(([k, val]) => Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${val}\r\n`)),
          Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\nContent-Type: ${type}\r\n\r\n`),
          data,
          Buffer.from(`\r\n--${boundary}--\r\n`),
        ]),
      });
    const voice = await up({ roomId: room.id, caption: 'Client wants a TV wall here' }, 'note.webm', 'audio/webm', Buffer.from('webm voice note'));
    expect(voice.json().media).toMatchObject({ kind: 'audio', roomId: room.id });
    const photo = (await up({}, 'wall.jpg', 'image/jpeg', Buffer.from('jpeg'))).json().media;
    expect((await up({ pano: '1' }, 'living-360.jpg', 'image/jpeg', Buffer.from('jpeg 360'))).json().media.kind).toBe('pano');
    expect((await up({ sketchOf: photo.id }, 'wall-marked.png', 'image/png', Buffer.from('png'))).json().media).toMatchObject({ kind: 'photo', sketchOf: photo.id });
    expect((await up({ sketchOf: '00000000-0000-4000-8000-000000000000' }, 'x.png', 'image/png', Buffer.from('png'))).statusCode).toBe(400);

    // Checking out about 1.1 km away is recorded and the distance shown.
    await call(app, owner, 'POST', `/api/site-visits/${v.id}/complete`, { result: 'measured', outcome: 'Measured the living room', lat: 18.5690, lng: 73.7868 });
    const done = (await call(app, owner, 'GET', `/api/site-visits/${v.id}`)).json().visit;
    expect(done.checkOutLat).toBe(18.569);
    expect(done.checkMovedM).toBeGreaterThan(1050);
    expect(done.checkMovedM).toBeLessThan(1150);
  });
});
