import { createHmac } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db, pool } from '../src/db/client.js';
import { whatsappAccount } from '../src/db/schema/index.js';
import { env } from '../src/env.js';
import { metaFetch, setMetaFetch, fetchAd } from '../src/lib/meta.js';
import { encrypt } from '../src/lib/secrets.js';
import { call, firmWithMember, freshApp } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

describe('The ad behind a lead', () => {
  it('keeps the ad from a click-to-WhatsApp message, picture included, and names and services can be set on it', async () => {
    const { owner, member } = await firmWithMember(app, 'sales');
    const ws = owner.workspaceId!;
    await db.insert(whatsappAccount).values({ workspaceId: ws, phoneNumberId: '777', wabaId: '888', displayPhone: '+91 98200 00077', tokenEnc: encrypt('t') } as typeof whatsappAccount.$inferInsert);
    const saved = { ...env };
    const real = metaFetch;
    Object.assign(env, { META_APP_ID: 'app1', META_APP_SECRET: 'secret1', META_VERIFY_TOKEN: 'vt' });
    const asked: string[] = [];
    setMetaFetch((async (u: string) => {
      asked.push(String(u));
      return new Response(png, { headers: { 'content-type': 'image/png' } });
    }) as unknown as typeof fetch);
    const receive = async (from: string, id: string, image: string) => {
      const payload = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ changes: [{ field: 'messages', value: { metadata: { phone_number_id: '777' }, contacts: [{ wa_id: from, profile: { name: `Client ${id}` } }], messages: [{ from, id, type: 'text', text: { body: 'Hi, more details please' }, referral: { source_url: 'https://fb.me/x', source_id: `ad${id}`, source_type: 'ad', headline: `Festive offer ${id}`, body: 'Free design visit this month', image_url: image, ctwa_clid: 'clid1' } }] } }] }] });
      const sig = `sha256=${createHmac('sha256', 'secret1').update(payload).digest('hex')}`;
      expect((await app.inject({ method: 'POST', url: '/api/capture/meta/webhook', payload, headers: { 'content-type': 'application/json', 'x-hub-signature-256': sig } })).statusCode).toBe(200);
      const [row] = (await call(app, owner, 'GET', `/api/leads?q=${from.slice(2)}`)).json().leads;
      return (await call(app, owner, 'GET', `/api/leads/${row.id}`)).json();
    };
    try {
      const { lead: first, activities } = await receive('919876500001', '1', 'https://scontent.fbcdn.net/a.png');
      expect(first).toMatchObject({ source: 'whatsapp', adName: 'Festive offer 1', clickId: 'clid1', utmMedium: 'paid_social', service: null, ad: { headline: 'Festive offer 1', body: 'Free design visit this month', url: 'https://fb.me/x' } });
      expect(JSON.stringify(activities)).toContain('Wrote in from your ad “Festive offer 1”');
      const pic = await call(app, owner, 'GET', `/api/leads/${first.id}/ad-image`);
      expect(pic.statusCode).toBe(200);
      expect(pic.headers['content-type']).toBe('image/png');

      // A picture address outside Meta is never fetched.
      asked.length = 0;
      const { lead: second } = await receive('919876500002', '2', 'https://192.168.0.1/a.png');
      expect(second.ad).toMatchObject({ headline: 'Festive offer 2', image: null });
      expect(asked).toEqual([]);

      // Naming the ad and choosing its service changes the lead already here, and the next one.
      expect((await call(app, member, 'GET', '/api/ad-labels')).statusCode).toBe(403);
      expect((await call(app, owner, 'GET', '/api/ad-labels')).json().items).toContainEqual(expect.objectContaining({ kind: 'ad', name: 'Festive offer 1', leads: 1, service: null }));
      expect((await call(app, owner, 'PUT', '/api/ad-labels', { kind: 'ad', current: 'Festive offer 1', name: 'Kitchen Diwali', service: 'nope' })).statusCode).toBe(400);
      expect((await call(app, owner, 'PUT', '/api/ad-labels', { kind: 'ad', current: 'Festive offer 1', name: 'Kitchen Diwali', service: 'modular_kitchen' })).json()).toMatchObject({ filled: 1 });
      expect((await call(app, owner, 'GET', `/api/leads/${first.id}`)).json().lead).toMatchObject({ adName: 'Kitchen Diwali', service: 'modular_kitchen' });
      const { lead: third } = await receive('919876500003', '1', 'https://scontent.fbcdn.net/a.png');
      expect(third).toMatchObject({ adName: 'Kitchen Diwali', service: 'modular_kitchen', ad: { image: first.ad.image } });
    } finally {
      Object.assign(env, saved);
      setMetaFetch(real);
    }
  });

  it('turns Google’s id numbers into the names the organization gave them', async () => {
    const { owner } = await firmWithMember(app, 'accounts');
    const { source } = (await call(app, owner, 'POST', '/api/lead-sources', { kind: 'google_ads' })).json();
    const detail = (await call(app, owner, 'GET', `/api/lead-sources/${source.id}`)).json();
    const text = JSON.stringify(detail);
    const token = /capture\/google\/([\w-]+)/.exec(text)![1];
    const key = detail.source.secret ?? detail.source.googleKey ?? detail.googleKey ?? detail.key;
    const send = (n: number) => app.inject({ method: 'POST', url: `/api/capture/google/${token}`, payload: { google_key: key, lead_id: `g${n}`, campaign_id: 555, form_id: 9, user_column_data: [{ column_id: 'FULL_NAME', string_value: `Google ${n}` }, { column_id: 'PHONE_NUMBER', string_value: `987650010${n}` }] } });
    expect((await send(1)).statusCode).toBe(200);
    await call(app, owner, 'PUT', '/api/ad-labels', { kind: 'campaign', current: 'Campaign 555', name: 'Villas in Pune', service: 'full_home' });
    await call(app, owner, 'PUT', '/api/ad-labels', { kind: 'campaign', current: 'Villas in Pune', name: 'Villas Pune 2027', service: 'full_home' });
    await send(2);
    const leads = (await call(app, owner, 'GET', '/api/leads?q=Google')).json().leads as Array<{ id: string }>;
    expect(leads).toHaveLength(2);
    for (const x of leads) expect((await call(app, owner, 'GET', `/api/leads/${x.id}`)).json().lead).toMatchObject({ campaign: 'Villas Pune 2027', service: 'full_home', sourceDetail: 'Lead form 9 · Villas Pune 2027' });
  });

  it('reads the words and picture of a Meta ad, and carries on when Meta refuses', async () => {
    const real = metaFetch;
    try {
      setMetaFetch((async () => new Response(JSON.stringify({ creative: { object_story_spec: { link_data: { name: 'Modular kitchens', message: 'From 2.5 lakh', picture: 'https://scontent.fbcdn.net/k.jpg' } } } }))) as unknown as typeof fetch);
      expect(await fetchAd('1', 't')).toMatchObject({ headline: 'Modular kitchens', body: 'From 2.5 lakh', imageUrl: 'https://scontent.fbcdn.net/k.jpg' });
      setMetaFetch((async () => new Response(JSON.stringify({ error: { message: 'no', code: 200 } }), { status: 403 })) as unknown as typeof fetch);
      expect(await fetchAd('1', 't')).toBeNull();
    } finally {
      setMetaFetch(real);
    }
  });
});
