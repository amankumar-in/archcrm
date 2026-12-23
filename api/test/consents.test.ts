import { eq, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db, pool } from '../src/db/client.js';
import { consentRecord, marketingChoice, sequence, sequenceEnrollment, whatsappAccount } from '../src/db/schema/index.js';
import { resolveAudience } from '../src/lib/campaign-audience.js';
import { setMarketingChoice } from '../src/lib/marketing-choice.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
let owner: Client;
let member: Client;
let token: string;
let sourceId: string;
const NOTICE = 'We use your number only to reply about your project.';
const OFFERS = 'Send me offers on WhatsApp.';

beforeAll(async () => {
  app = await freshApp();
  ({ owner, member } = await firmWithMember(app, 'sales'));
  const s = (await call(app, owner, 'POST', '/api/lead-sources', { kind: 'website_form', name: 'Home page form' })).json().source;
  sourceId = s.id;
  token = s.links.formUrl.split('/f/')[1];
  await call(app, owner, 'PATCH', `/api/lead-sources/${sourceId}`, { form: { consent: NOTICE, offers: OFFERS } });
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

const send = (body: object) => app.inject({ method: 'POST', url: `/api/capture/forms/${token}`, payload: body });
const leadBy = async (phone: string) => ((await db.execute(sql`select id, contact_id from lead where phone = ${phone}`)).rows[0] as { id: string; contact_id: string });
const consentsOf = async (id: string, as = owner, kind = 'lead') => (await call(app, as, 'GET', `/api/consents/${kind}/${id}`)).json();
const today = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

describe('Consent records', () => {
  it('keeps the words a form showed and the offers tick, and nothing for an empty box', async () => {
    const form = (await app.inject({ url: `/api/capture/forms/${token}` })).json().form;
    expect(form).toMatchObject({ consent: NOTICE, offers: OFFERS });
    expect((await send({ name: 'Nisha', phone: '9820010001', consent_text: NOTICE, offers_consent: 'yes', offers_text: OFFERS, landing_page: 'https://rao.example/home' })).statusCode).toBe(201);
    expect((await send({ name: 'Omkar', phone: '9820010002', consent_text: NOTICE })).statusCode).toBe(201);
    const a = await consentsOf((await leadBy('+919820010001')).id);
    expect(a).toMatchObject({ contact: 'agreed', offers: 'agreed', offersOn: true });
    expect(a.lines.map((l: { purpose: string; told: string; place: string; way: string }) => [l.purpose, l.told, l.place, l.way]).sort()).toEqual([['contact', NOTICE, 'Home page form', 'form'], ['offers', OFFERS, 'Home page form', 'form']]);
    const b = await consentsOf((await leadBy('+919820010002')).id);
    expect(b).toMatchObject({ contact: 'agreed', offers: 'none' });
    // The answers don't end up in the lead's requirements.
    expect((await db.execute(sql`select requirements from lead where phone = '+919820010001'`)).rows[0]).toEqual({ requirements: null });
  });

  it('shows the same consent on the contact the lead became', async () => {
    const l = await leadBy('+919820010001');
    expect(l.contact_id).toBeTruthy();
    expect(await consentsOf(l.contact_id, owner, 'contact')).toMatchObject({ contact: 'agreed', offers: 'agreed' });
  });

  it('a form does not undo an opt-out, but START does, and each is written down', async () => {
    const phone = '+919820010001';
    const l = await leadBy(phone);
    await setMarketingChoice({ workspaceId: owner.workspaceId!, channel: 'whatsapp', address: phone, optedOut: true, source: 'reply' });
    await send({ name: 'Nisha', phone: '9820010001', offers_consent: true });
    let c = await consentsOf(l.id);
    expect(c).toMatchObject({ offers: 'stopped', offersOn: false });
    expect(c.lines[0]).toMatchObject({ purpose: 'offers', agreed: true, told: OFFERS });
    expect(c.lines[1]).toMatchObject({ way: 'whatsapp_reply', agreed: false });
    await setMarketingChoice({ workspaceId: owner.workspaceId!, channel: 'whatsapp', address: phone, optedOut: false, source: 'reply' });
    c = await consentsOf(l.id);
    expect(c).toMatchObject({ offers: 'agreed', offersOn: true });
    // A repeated START adds nothing.
    const n = c.lines.length;
    await setMarketingChoice({ workspaceId: owner.workspaceId!, channel: 'whatsapp', address: phone, optedOut: false, source: 'reply' });
    expect((await consentsOf(l.id)).lines).toHaveLength(n);
  });

  it('is written down by hand, with a date that is not in the future and words when they agreed', async () => {
    const l = await leadBy('+919820010002');
    const post = (body: object, as = owner) => call(app, as, 'POST', `/api/consents/lead/${l.id}`, { purpose: 'offers', agreed: true, way: 'call', on: today(), told: 'Festival offers on WhatsApp', ...body });
    expect((await post({ told: '' })).statusCode).toBe(400);
    expect((await post({ on: '2099-01-01' })).statusCode).toBe(400);
    expect((await post({ way: 'form' })).statusCode).toBe(400);
    // Someone who can't open the lead can't see or add its consent.
    expect((await post({}, member)).statusCode).toBe(404);
    expect((await call(app, member, 'GET', `/api/consents/lead/${l.id}`)).statusCode).toBe(404);
    const res = await post({});
    expect(res.statusCode, res.body).toBe(201);
    expect(res.json()).toMatchObject({ offers: 'agreed' });
    expect(res.json().lines[0]).toMatchObject({ way: 'call', by: 'Asha Rao', told: 'Festival offers on WhatsApp' });
    // An older yes does not undo a later no.
    await post({ agreed: false, told: null });
    expect((await post({ on: '2026-01-05' })).json()).toMatchObject({ offers: 'stopped', offersOn: false });
  });

  it('asking not to be contacted stops offers and follow-up sequences', async () => {
    await send({ name: 'Pia', phone: '9820010003', consent_text: NOTICE, offers_consent: 'on' });
    const l = await leadBy('+919820010003');
    const [s] = await db.insert(sequence).values({ workspaceId: owner.workspaceId!, name: 'Follow up', steps: [{ day: 3, kind: 'call' }] } as typeof sequence.$inferInsert).returning();
    await db.insert(sequenceEnrollment).values({ workspaceId: owner.workspaceId!, sequenceId: s!.id, leadId: l.id });
    const res = await call(app, owner, 'POST', `/api/consents/lead/${l.id}`, { purpose: 'contact', agreed: false, way: 'call', on: today() });
    expect(res.json()).toMatchObject({ contact: 'stopped', offers: 'stopped', offersOn: false });
    const [e] = await db.select().from(sequenceEnrollment).where(eq(sequenceEnrollment.leadId, l.id));
    expect(e).toMatchObject({ status: 'stopped', stopReason: 'Asked not to be contacted' });
    const detail = (await call(app, owner, 'GET', `/api/leads/${l.id}`)).body;
    expect(detail).toContain('Asked not to be contacted');
  });

  it('limits a campaign to people who agreed', async () => {
    await call(app, owner, 'POST', '/api/leads', { name: 'Walk-in', phone: '9820010004', source: 'walk_in' });
    await db.insert(whatsappAccount).values({ workspaceId: owner.workspaceId!, phoneNumberId: '1', wabaId: '2', tokenEnc: 'x' } as typeof whatsappAccount.$inferInsert);
    const ctx = { workspace: { id: owner.workspaceId!, name: 'Rao' }, permissions: new Set(['leads.view']), role: { recordAccess: 'all' } } as never;
    const all = await resolveAudience(ctx, 'whatsapp', { who: 'leads' });
    const some = await resolveAudience(ctx, 'whatsapp', { who: 'leads', agreedOnly: true });
    expect(all.people.map((p) => p.name).sort()).toEqual(['Nisha', 'Walk-in']);
    expect(some.people.map((p) => p.name)).toEqual(['Nisha']);
    expect(some.leftOut).toMatchObject({ no_consent: 1, opted_out: 2 });
  });

  it('uses the firm’s wording where a form has none, and on booking pages', async () => {
    expect((await call(app, member, 'PUT', '/api/consents/wording', { notice: 'x' })).statusCode).toBe(403);
    await call(app, owner, 'PUT', '/api/consents/wording', { notice: 'Firm note', offers: 'Firm offers' });
    await call(app, owner, 'PATCH', `/api/lead-sources/${sourceId}`, { form: { consent: null, offers: null } });
    expect((await app.inject({ url: `/api/capture/forms/${token}` })).json().form).toMatchObject({ consent: 'Firm note', offers: 'Firm offers' });
    const page = (await call(app, owner, 'POST', '/api/booking-pages', { name: 'Design call', days: [0, 1, 2, 3, 4, 5, 6], startTime: '08:00', endTime: '20:00', noticeHours: 0 })).json().page;
    const pub = (await app.inject({ url: `/api/public/book/${page.token}` })).json();
    expect(pub.page).toMatchObject({ consent: 'Firm note', offers: 'Firm offers' });
    const booked = await app.inject({ method: 'POST', url: `/api/public/book/${page.token}`, payload: { start: pub.days[1].slots[0], name: 'Qadir', phone: '9820010005', consent_text: 'Firm note', offers_consent: true, offers_text: 'Firm offers' } });
    expect(booked.statusCode, booked.body).toBe(201);
    const c = await consentsOf((await leadBy('+919820010005')).id);
    expect(c).toMatchObject({ contact: 'agreed', offers: 'agreed' });
    expect(c.lines[0]).toMatchObject({ way: 'booking', place: 'Design call' });
  });

  it('lists and downloads the whole log for people who may export', async () => {
    expect((await call(app, member, 'GET', '/api/consents')).statusCode).toBe(403);
    const all = (await call(app, owner, 'GET', '/api/consents')).json();
    expect(all.total).toBeGreaterThan(8);
    const stops = (await call(app, owner, 'GET', '/api/consents?purpose=offers&agreed=no&q=Pia')).json();
    expect(stops.rows.map((r: { name: string; agreed: boolean }) => [r.name, r.agreed])).toEqual([['Pia', false]]);
    const file = (await call(app, owner, 'GET', '/api/consents/export')).body;
    expect(file).toContain('Firm offers');
    // A phone number starts with +, which Excel would read as a formula.
    expect(file).toContain(`"'+919820010005"`);
  });

  it('gives a person their consent history, and erasing keeps the proof without saying who', async () => {
    const l = await leadBy('+919820010001');
    const mine = (await call(app, owner, 'GET', `/api/privacy/contacts/${l.contact_id}/export`)).json();
    expect(mine.consent.length).toBeGreaterThan(3);
    const res = await call(app, owner, 'POST', `/api/privacy/contacts/${l.contact_id}/erase`, { confirmName: 'Nisha' });
    expect(res.statusCode, res.body).toBe(200);
    const rows = await db.select().from(consentRecord).where(eq(consentRecord.contactId, l.contact_id));
    expect(rows).toHaveLength(mine.consent.length);
    expect(rows.every((r) => r.phone === null && r.email === null && r.note === null && r.pageUrl === null)).toBe(true);
    expect(rows.some((r) => r.told === NOTICE)).toBe(true);
    expect((await call(app, owner, 'GET', '/api/privacy/export')).json().consent_record.length).toBeGreaterThan(8);
    expect(await db.select().from(marketingChoice).where(eq(marketingChoice.address, '+919820010001'))).toHaveLength(1);
  });

  it('takes a plain Yes or No on the record; campaigns reach Yes and Not recorded, never No', async () => {
    const { owner } = await firmWithMember(app, 'designer');
    const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Switch Rao', phone: '9876501299', source: 'referral' })).json().lead;
    const see = async () => (await call(app, owner, 'GET', `/api/consents/lead/${l.id}`)).json();
    const on = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
    const say = (purpose: string, agreed: boolean) => call(app, owner, 'POST', `/api/consents/lead/${l.id}`, { purpose, agreed, way: 'switch', on });
    expect(await see()).toMatchObject({ contact: 'none', offers: 'none', offersOn: true });
    expect((await say('offers', false)).statusCode).toBe(201);
    expect(await see()).toMatchObject({ contact: 'none', offers: 'stopped', offersOn: false });
    expect((await say('offers', true)).statusCode).toBe(201);
    expect(await see()).toMatchObject({ offers: 'agreed', offersOn: true });
    expect((await say('contact', true)).json()).toMatchObject({ contact: 'agreed' });
    // The full form still asks what the client was told.
    expect((await call(app, owner, 'POST', `/api/consents/lead/${l.id}`, { purpose: 'offers', agreed: true, way: 'call', on })).statusCode).toBe(400);
  });
});
