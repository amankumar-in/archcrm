import { eq, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db, pool } from '../src/db/client.js';
import { siteVisit } from '../src/db/schema/index.js';
import { isGoogleMapsUrl, positionInLink, realLinkFetch, setLinkFetch } from '../src/lib/geo.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
let owner: Client;
let member: Client;
/** What each short link answers with, and every address that was asked. */
let links: Record<string, string | null>;
let asked: string[];

beforeAll(async () => {
  app = await freshApp();
  ({ owner, member } = await firmWithMember(app, 'sales'));
  links = {};
  asked = [];
  setLinkFetch(async (input) => {
    asked.push(String(input));
    if (!(String(input) in links)) throw new Error('offline');
    const to = links[String(input)];
    return new Response(null, to ? { status: 302, headers: { location: to } } : { status: 200 });
  });
});
afterAll(async () => {
  setLinkFetch(realLinkFetch);
  await app?.close();
  await pool.end();
});

const soon = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();
const lead = async (name: string, phone: string) => (await call(app, owner, 'POST', '/api/leads', { name, phone, source: 'website', city: 'Pune' })).json().lead as { id: string };
const visit = async (body: object) => {
  const r = await call(app, owner, 'POST', '/api/site-visits', { contactName: 'Asha', scheduledAt: soon(2), purpose: 'measurement', ...body });
  expect(r.statusCode, r.body).toBe(201);
  return r.json().visit as { id: string };
};
const map = async (query = '', as = owner) => (await call(app, as, 'GET', `/api/map${query}`)).json();
const placeOf = async (kind: string, id: string) => (await call(app, owner, 'GET', `/api/map/${kind}/${id}`)).json().position;
const placed = (id: string) => expect.poll(async () => (await db.select({ g: siteVisit.geoFrom }).from(siteVisit).where(eq(siteVisit.id, id)))[0]!.g);

describe('Reading a position from a Google Maps link', () => {
  it('prefers the place itself over the middle of the view', () => {
    expect(positionInLink('https://www.google.com/maps/place/Site/@18.5000,73.8000,17z/data=!3m1!4b1!4m6!3m5!8m2!3d18.5204!4d73.8567')).toEqual({ lat: 18.5204, lng: 73.8567 });
    expect(positionInLink('https://www.google.com/maps/@18.5,73.8,15z')).toEqual({ lat: 18.5, lng: 73.8 });
    expect(positionInLink('https://maps.google.com/?q=18.5204,73.8567')).toEqual({ lat: 18.5204, lng: 73.8567 });
    expect(positionInLink('https://www.google.com/maps/search/18.5204,+73.8567?entry=tts')).toEqual({ lat: 18.5204, lng: 73.8567 });
    expect(positionInLink('https://www.google.com/maps/search/?api=1&query=18.5204%2C73.8567')).toEqual({ lat: 18.5204, lng: 73.8567 });
    expect(positionInLink('https://maps.google.com/?q=Kothrud,Pune')).toBeNull();
    expect(positionInLink('https://maps.google.com/?q=0,0')).toBeNull();
    expect(positionInLink('https://www.google.com/maps/%E0%A4%A')).toBeNull();
  });
  it('knows Google’s own addresses from look-alikes', () => {
    expect(isGoogleMapsUrl('https://www.google.co.in/maps/place/x')).toBe(true);
    expect(isGoogleMapsUrl('https://maps.app.goo.gl/abc')).toBe(true);
    expect(isGoogleMapsUrl('https://google.evil.com/maps')).toBe(false);
    expect(isGoogleMapsUrl('http://www.google.com/maps')).toBe(false);
  });
});

describe('The map', () => {
  it('takes a link pasted as the address for what it is, and never keeps an old address beside it', async () => {
    links['https://maps.app.goo.gl/shop'] = 'https://www.google.com/maps/place/Asha+Tiles,+Baner/data=!3d18.56!4d73.78';
    const l = await lead('Link Lead', '9812300077');
    const v = await visit({ leadId: l.id, address: 'https://maps.app.goo.gl/shop' });
    await placed(v.id).toBe('link');
    const row = () => call(app, owner, 'GET', `/api/site-visits/${v.id}`).then((r) => r.json().visit);
    expect(await row()).toMatchObject({ address: 'Asha Tiles, Baner', mapsUrl: 'https://maps.app.goo.gl/shop' });
    const read = await call(app, owner, 'POST', '/api/map/read-link', { mapsUrl: 'https://maps.app.goo.gl/shop' });
    expect(read.json()).toEqual({ position: { lat: 18.56, lng: 73.78 }, name: 'Asha Tiles, Baner' });
    // What Share gives: the place's name, then the link.
    await call(app, owner, 'PATCH', `/api/site-visits/${v.id}`, { address: 'Gate 2, Asha Tiles\nhttps://maps.app.goo.gl/shop' });
    expect((await row()).address).toBe('Gate 2, Asha Tiles');
  });
  it('reads short links, follows them only to Google, and remembers a link without a position', async () => {
    links['https://maps.app.goo.gl/good'] = 'https://www.google.com/maps/place/Site/data=!3d18.52!4d73.85';
    links['https://maps.app.goo.gl/name'] = 'https://www.google.com/maps?q=Kothrud,Pune';
    links['https://maps.app.goo.gl/away'] = 'http://169.254.169.254/latest?q=1.5,2.5';
    links['https://www.google.com/maps?q=Kothrud,Pune'] = null;
    const good = await visit({ mapsUrl: 'https://maps.app.goo.gl/good' });
    const name = await visit({ mapsUrl: 'https://maps.app.goo.gl/name' });
    const away = await visit({ mapsUrl: 'https://maps.app.goo.gl/away' });
    await placed(good.id).toBe('link');
    await placed(name.id).toBe('none');
    await placed(away.id).toBe('none');
    expect(asked.some((u) => u.includes('169.254'))).toBe(false);
    expect(await placeOf('visit', good.id)).toEqual({ lat: 18.52, lng: 73.85, from: 'link' });
    expect(await placeOf('visit', name.id)).toBeNull();
    // Reading a link is not a change to the visit.
    const [v] = await db.select().from(siteVisit).where(eq(siteVisit.id, good.id));
    expect(Math.abs(v!.updatedAt.getTime() - v!.createdAt.getTime())).toBeLessThan(50);
  });

  it('tries again when Google did not answer', async () => {
    const v = await visit({ mapsUrl: 'https://maps.app.goo.gl/later' });
    expect((await map()).reading).toBe(true);
    links['https://maps.app.goo.gl/later'] = 'https://www.google.com/maps/@19.07,72.87,15z';
    await map();
    await placed(v.id).toBe('link');
    expect((await map()).reading).toBe(false);
  });

  it('places a lead and a project from their site visit, and a pin wins over both', async () => {
    const l = await lead('Rohan', '9820020001');
    const none = await lead('Sana', '9820020002');
    const v = await visit({ leadId: l.id });
    await call(app, owner, 'POST', `/api/site-visits/${v.id}/check-in`, { lat: 18.6, lng: 73.7 });
    const p = (await call(app, owner, 'POST', '/api/projects', { name: 'Rohan flat', clientName: 'Rohan', jobType: 'custom', startDate: '2026-12-01', contractValue: 0 })).json().project;
    // A project made from a deal carries the deal's lead.
    await db.execute(sql`update project set lead_id = ${l.id} where id = ${p.id}`);
    expect(await placeOf('visit', v.id)).toEqual({ lat: 18.6, lng: 73.7, from: 'checkin' });
    expect(await placeOf('lead', l.id)).toEqual({ lat: 18.6, lng: 73.7, from: 'visit' });
    expect(await placeOf('project', p.id)).toEqual({ lat: 18.6, lng: 73.7, from: 'visit' });
    // A city is not a position.
    expect(await placeOf('lead', none.id)).toBeNull();
    const put = await call(app, owner, 'PUT', `/api/map/project/${p.id}`, { position: { lat: 18.61, lng: 73.71 } });
    expect(put.json().position).toEqual({ lat: 18.61, lng: 73.71, from: 'pin' });
    expect((await call(app, owner, 'PUT', `/api/map/project/${p.id}`, { position: null })).json().position.from).toBe('visit');
    const items = (await map()).items as Array<{ kind: string; id: string; position: unknown }>;
    expect(items.filter((x) => [l.id, v.id, p.id].includes(x.id)).map((x) => x.kind).sort()).toEqual(['lead', 'project', 'visit']);
  });

  it('sets a position from a pasted link, and says when the link has none', async () => {
    const l = await lead('Tara', '9820020003');
    const put = (mapsUrl: string) => call(app, owner, 'PUT', `/api/map/lead/${l.id}`, { mapsUrl });
    expect((await put('https://maps.app.goo.gl/good')).json().position).toMatchObject({ lat: 18.52, from: 'pin' });
    expect((await put('https://maps.app.goo.gl/name')).json().message).toContain('Press the site on the map');
    expect((await put('https://example.com')).statusCode).toBe(400);
    expect((await call(app, owner, 'PUT', `/api/map/lead/${l.id}`, { position: { lat: 95, lng: 0 } })).statusCode).toBe(400);
  });

  it('forgets the old position when a visit gets a new link', async () => {
    const v = await visit({ mapsUrl: 'https://maps.app.goo.gl/good' });
    await placed(v.id).toBe('link');
    await call(app, owner, 'PUT', `/api/map/visit/${v.id}`, { position: { lat: 1, lng: 2 } });
    // A pin goes back to the link's own position when it is removed.
    expect((await call(app, owner, 'PUT', `/api/map/visit/${v.id}`, { position: null })).json().position).toEqual({ lat: 18.52, lng: 73.85, from: 'link' });
    await call(app, owner, 'PATCH', `/api/site-visits/${v.id}`, { mapsUrl: 'https://www.google.com/maps/@12.9,77.5,15z' });
    await expect.poll(async () => placeOf('visit', v.id)).toMatchObject({ lat: 12.9, lng: 77.5 });
  });

  it('shows people only what their role lets them see, and filters', async () => {
    expect((await map('', member)).items).toEqual([]);
    const l = await lead('Hidden', '9820020004');
    expect((await call(app, member, 'GET', `/api/map/lead/${l.id}`)).statusCode).toBe(404);
    expect((await call(app, member, 'PUT', `/api/map/lead/${l.id}`, { position: { lat: 1, lng: 1 } })).statusCode).toBe(404);
    expect(new Set((await map('?kinds=lead')).items.map((x: { kind: string }) => x.kind))).toEqual(new Set(['lead']));
    await db.execute(sql`update lead set status = 'unqualified' where id = ${l.id}`);
    const has = async (q: string) => (await map(q)).items.some((x: { id: string }) => x.id === l.id);
    expect(await has('?kinds=lead')).toBe(false);
    expect(await has('?kinds=lead&show=all')).toBe(true);
    const v = await visit({ scheduledAt: soon(24 * 12) });
    const hasVisit = async (q: string) => (await map(q)).items.some((x: { id: string }) => x.id === v.id);
    expect(await hasVisit('?visits=week')).toBe(false);
    expect(await hasVisit('?visits=all')).toBe(true);
  });
});
