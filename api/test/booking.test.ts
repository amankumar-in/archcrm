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

const allDays = [0, 1, 2, 3, 4, 5, 6];

describe('booking links', () => {
  let owner: Client;
  let token: string;
  let visitToken: string;

  it('offers the host’s free slots and hides times already taken', async () => {
    ({ owner } = await firmWithMember(app, 'designer'));
    const made = await call(app, owner, 'POST', '/api/booking-pages', { name: 'Design consultation', kind: 'meeting', durationMinutes: 60, bufferMinutes: 0, days: allDays, startTime: '10:00', endTime: '13:00', noticeHours: 0, daysAhead: 7 });
    expect(made.statusCode).toBe(201);
    token = made.json().page.token;
    const pub = (await app.inject({ method: 'GET', url: `/api/public/book/${token}` })).json();
    expect(pub.page).toMatchObject({ name: 'Design consultation', durationMinutes: 60 });
    // Tomorrow has all three hours free.
    const tomorrow = pub.days.find((d: { slots: string[] }) => d.slots.length === 3);
    expect(tomorrow).toBeTruthy();
    // A meeting on the host's calendar at 11 takes that slot away.
    const eleven = tomorrow.slots[1];
    await call(app, owner, 'POST', '/api/calendar/events', { title: 'Supplier', type: 'vendor_meeting', startAt: eleven, endAt: new Date(new Date(eleven).getTime() + 3600_000).toISOString() });
    const again = (await app.inject({ method: 'GET', url: `/api/public/book/${token}` })).json().days.find((d: { date: string }) => d.date === tomorrow.date);
    expect(again.slots).not.toContain(eleven);
    expect(again.slots).toHaveLength(2);
  });

  it('books a slot: adds the lead, puts the meeting on the host’s calendar, and refuses the same slot twice', async () => {
    const day = (await app.inject({ method: 'GET', url: `/api/public/book/${token}` })).json().days[1];
    const start = day.slots[0];
    const res = await app.inject({ method: 'POST', url: `/api/public/book/${token}`, payload: { start, name: 'Pooja Iyer', phone: '98765 44001', email: 'pooja@example.com', note: '3 BHK in Baner' } });
    expect(res.statusCode).toBe(201);
    const leads = (await call(app, owner, 'GET', '/api/leads?q=Pooja')).json();
    const l = (leads.leads ?? leads.items ?? []).find((x: { name: string }) => x.name === 'Pooja Iyer');
    expect(l).toBeTruthy();
    const cal = (await call(app, owner, 'GET', `/api/calendar?from=${encodeURIComponent(new Date(new Date(start).getTime() - 3600_000).toISOString())}&to=${encodeURIComponent(new Date(new Date(start).getTime() + 7200_000).toISOString())}`)).json();
    expect(JSON.stringify(cal)).toContain('Design consultation: Pooja Iyer');
    const twice = await app.inject({ method: 'POST', url: `/api/public/book/${token}`, payload: { start, name: 'Someone Else', phone: '98765 44002' } });
    expect(twice.statusCode).toBe(409);
  });

  it('books a site visit with the site address, on an existing lead with the same phone', async () => {
    visitToken = (await call(app, owner, 'POST', '/api/booking-pages', { name: 'Site measurement', kind: 'site_visit', durationMinutes: 90, bufferMinutes: 30, days: allDays, startTime: '10:00', endTime: '18:00', noticeHours: 0, daysAhead: 7 })).json().page.token;
    const day = (await app.inject({ method: 'GET', url: `/api/public/book/${visitToken}` })).json().days[2];
    expect((await app.inject({ method: 'POST', url: `/api/public/book/${visitToken}`, payload: { start: day.slots[0], name: 'Pooja Iyer', phone: '9876544001' } })).statusCode).toBe(400);
    const ok = await app.inject({ method: 'POST', url: `/api/public/book/${visitToken}`, payload: { start: day.slots[0], name: 'Pooja Iyer', phone: '9876544001', address: 'Flat 802, Baner, Pune' } });
    expect(ok.statusCode).toBe(201);
    const visits = (await call(app, owner, 'GET', '/api/site-visits')).json();
    const v = (visits.visits ?? visits.items ?? []).find((x: { contactName: string }) => x.contactName === 'Pooja Iyer');
    expect(v).toMatchObject({ address: 'Flat 802, Baner, Pune' });
    const leads = (await call(app, owner, 'GET', '/api/leads?q=Pooja')).json();
    expect((leads.leads ?? leads.items).filter((x: { name: string }) => x.name === 'Pooja Iyer')).toHaveLength(1);
    // A turned-off link is gone.
    const pages = (await call(app, owner, 'GET', '/api/booking-pages')).json().pages;
    const vp = pages.find((x: { token: string }) => x.token === visitToken);
    await call(app, owner, 'PUT', `/api/booking-pages/${vp.id}`, { ...vp, enabled: false, location: vp.location ?? undefined, intro: vp.intro ?? undefined });
    expect((await app.inject({ method: 'GET', url: `/api/public/book/${visitToken}` })).statusCode).toBe(404);
  });
});
