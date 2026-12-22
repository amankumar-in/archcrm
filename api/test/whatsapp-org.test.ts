import { createHmac } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { env } from '../src/env.js';
import { setMetaFetch } from '../src/lib/meta.js';
import { call, firmWithMember, freshApp } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

describe('Each organization sends WhatsApp from its own number', () => {
  it('connects through Embedded Signup, sends a text and a template, and logs the client’s reply on the lead', async () => {
    const { owner } = await firmWithMember(app, 'designer');
    const other = (await firmWithMember(app, 'accounts')).owner;
    const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Ishaan Mehta', phone: '9876594522', source: 'website' })).json().lead;
    const saved = { ...env };
    Object.assign(env, { META_APP_ID: 'app1', META_APP_SECRET: 'secret1', META_VERIFY_TOKEN: 'vt', META_WA_CONFIG_ID: 'cfg1' });
    const seen: Array<{ url: string; body?: string; auth?: string }> = [];
    let outside = false;
    setMetaFetchIds();
    try {
      expect((await call(app, owner, 'GET', '/api/whatsapp')).json()).toMatchObject({ account: null, signup: { appId: 'app1', configId: 'cfg1' } });
      // Without a connected number, sending says so.
      expect((await call(app, owner, 'POST', `/api/leads/${l.id}/activities`, { type: 'whatsapp', body: 'Hello', send: true })).statusCode).toBe(400);

      expect((await call(app, owner, 'POST', '/api/whatsapp/connect', { code: 'c1', phoneNumberId: 'abc', wabaId: '222' })).statusCode).toBe(400);
      const ok = await call(app, owner, 'POST', '/api/whatsapp/connect', { code: 'c1', phoneNumberId: '111', wabaId: '222' });
      expect(ok.statusCode).toBe(200);
      expect(ok.json().account).toMatchObject({ displayPhone: '+91 98200 00001', verifiedName: 'Studio Ishaan' });
      expect(JSON.parse(String(seen.find((s) => s.url.includes('/register'))!.body))).toMatchObject({ messaging_product: 'whatsapp', pin: expect.stringMatching(/^\d{6}$/) });
      // Another organization cannot take the same number.
      expect((await call(app, other, 'POST', '/api/whatsapp/connect', { code: 'c2', phoneNumberId: '111', wabaId: '222' })).statusCode).toBe(400);

      const sent = await call(app, owner, 'POST', `/api/leads/${l.id}/activities`, { type: 'whatsapp', body: 'Hello Ishaan', send: true });
      expect(sent.statusCode).toBe(201);
      const msg = seen.filter((s) => s.url.includes('/111/messages')).at(-1)!;
      expect(msg.auth).toBe('Bearer biz-token');
      expect(JSON.parse(String(msg.body))).toMatchObject({ to: '919876594522', type: 'text', text: { body: 'Hello Ishaan' } });

      expect((await call(app, owner, 'GET', '/api/whatsapp/templates')).json().templates).toEqual([{ name: 'site_visit', language: 'en', category: 'UTILITY', body: 'Hi {{1}}, your site visit is on {{2}}.', params: 2 }]);
      outside = true;
      const late = await call(app, owner, 'POST', `/api/leads/${l.id}/activities`, { type: 'whatsapp', body: 'Hello again', send: true });
      expect(late.statusCode).toBe(400);
      expect(late.json().message).toContain('24 hours');
      const tpl = await call(app, owner, 'POST', `/api/leads/${l.id}/activities`, { type: 'whatsapp', body: 'Hi Ishaan, your site visit is on Friday.', send: true, template: { name: 'site_visit', language: 'en', params: ['Ishaan', 'Friday'] } });
      expect(tpl.statusCode).toBe(201);
      expect(JSON.parse(String(seen.filter((s) => s.url.includes('/111/messages')).at(-1)!.body)).template).toMatchObject({ name: 'site_visit', components: [{ type: 'body', parameters: [{ type: 'text', text: 'Ishaan' }, { type: 'text', text: 'Friday' }] }] });

      // The client replies: Meta posts to the app's webhook, and the reply lands on the lead.
      const payload = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ id: '222', changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', metadata: { phone_number_id: '111' }, messages: [{ from: '919876594522', id: 'wamid.in', type: 'text', text: { body: 'Friday works, thanks' } }] } }] }] });
      const sig = `sha256=${createHmac('sha256', 'secret1').update(payload).digest('hex')}`;
      const hook = await app.inject({ method: 'POST', url: '/api/capture/meta/webhook', payload, headers: { 'content-type': 'application/json', 'x-hub-signature-256': sig } });
      expect(hook.statusCode).toBe(200);
      const acts = (await call(app, owner, 'GET', `/api/leads/${l.id}`)).json().activities as Array<{ type: string; body: string; outcome: string | null }>;
      expect(acts.find((a) => a.body === 'Friday works, thanks')).toMatchObject({ type: 'whatsapp', outcome: 'received' });

      // A number the organization doesn't know becomes a new WhatsApp lead, and a photo is kept in its Files.
      const payload2 = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ id: '222', changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', metadata: { phone_number_id: '111' }, contacts: [{ wa_id: '919876594599', profile: { name: 'Neel Kapoor' } }], messages: [{ from: '919876594599', id: 'wamid.in2', type: 'image', image: { id: 'MEDIA1', mime_type: 'image/jpeg', caption: 'My living room' } }] } }] }] });
      const sig2 = `sha256=${createHmac('sha256', 'secret1').update(payload2).digest('hex')}`;
      expect((await app.inject({ method: 'POST', url: '/api/capture/meta/webhook', payload: payload2, headers: { 'content-type': 'application/json', 'x-hub-signature-256': sig2 } })).statusCode).toBe(200);
      const found = (await call(app, owner, 'GET', '/api/leads?q=9876594599')).json().leads;
      expect(found).toHaveLength(1);
      expect(found[0]).toMatchObject({ name: 'Neel Kapoor', source: 'whatsapp' });
      const newActs = (await call(app, owner, 'GET', `/api/leads/${found[0].id}`)).json().activities as Array<{ type: string; body: string }>;
      expect(newActs.find((a) => a.type === 'whatsapp')?.body).toContain('My living room');
      expect(newActs.find((a) => a.type === 'whatsapp')?.body).toContain('Photo saved in Files');
      const docs = (await call(app, owner, 'GET', `/api/documents?leadId=${found[0].id}`)).json();
      expect(JSON.stringify(docs)).toContain('Photo on WhatsApp');

      // The inbox: both conversations, newest first, unread for this person, with the reply window open.
      const inboxRes = await call(app, owner, 'GET', '/api/inbox');
      if (inboxRes.statusCode !== 200) throw new Error(inboxRes.body);
      const inbox = inboxRes.json();
      expect(inbox.conversations.map((c: { name: string }) => c.name)).toEqual(['Neel Kapoor', 'Ishaan Mehta']);
      const ishaan = inbox.conversations.find((c: { id: string }) => c.id === l.id);
      expect(ishaan).toMatchObject({ unread: 1, windowOpen: true, lastIn: true, lastBody: 'Friday works, thanks' });
      expect((await call(app, owner, 'GET', '/api/inbox/unread')).json().unread).toBe(2);
      const thread = (await call(app, owner, 'GET', `/api/inbox/lead/${l.id}`)).json();
      expect(thread.messages.map((m: { kind: string }) => m.kind)).toEqual(['out', 'out', 'in']);
      await call(app, owner, 'POST', `/api/inbox/lead/${l.id}/read`);
      expect((await call(app, owner, 'GET', '/api/inbox?view=unread')).json().conversations.map((c: { name: string }) => c.name)).toEqual(['Neel Kapoor']);
      expect((await call(app, owner, 'GET', '/api/inbox?q=friday')).json().conversations).toHaveLength(1);
      // The reply shows on Home under Needs your attention for the owner, until read.
      const home = (await call(app, owner, 'GET', '/api/dashboard/home')).json();
      expect(home.attention.filter((a: { kind: string }) => a.kind === 'reply').map((a: { title: string }) => a.title)).not.toContain('Ishaan Mehta');
    } finally {
      setMetaFetch((i, init) => fetch(i, init));
      Object.assign(env, saved);
    }

    function setMetaFetchIds() {
      setMetaFetch(async (input, init) => {
        const url = String(input).replace('/222/', '/WABA1/').replace('/111/', '/PN1/').replace('/111?', '/PN1?');
        seen.push({ url: String(input), body: init?.body as string | undefined, auth: (init?.headers as Record<string, string> | undefined)?.Authorization });
        const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status });
        if (url.includes('oauth/access_token')) return json({ access_token: 'biz-token', token_type: 'bearer' });
        if (url.includes('/WABA1/subscribed_apps') || url.includes('/PN1/register')) return json({ success: true });
        if (url.includes('/PN1?fields')) return json({ display_phone_number: '+91 98200 00001', verified_name: 'Studio Ishaan' });
        if (url.includes('/WABA1/message_templates')) return json({ data: [{ name: 'site_visit', language: 'en', status: 'APPROVED', category: 'UTILITY', components: [{ type: 'BODY', text: 'Hi {{1}}, your site visit is on {{2}}.' }] }, { name: 'draft_one', language: 'en', status: 'PENDING', category: 'MARKETING', components: [] }] });
        if (url.includes('/MEDIA1')) return json({ url: 'https://lookaside.example/m1', mime_type: 'image/jpeg' });
        if (url.startsWith('https://lookaside.example/m1')) return new Response(new Uint8Array([255, 216, 255, 0, 1, 2]), { status: 200 });
        if (url.includes('/PN1/messages')) return outside && JSON.parse(String(init?.body)).type === 'text' ? json({ error: { code: 131047, message: 'Re-engagement message' } }, 400) : json({ messages: [{ id: 'wamid.1' }] });
        return json({ error: { message: `unexpected ${url}` } }, 400);
      });
    }
  });
});
