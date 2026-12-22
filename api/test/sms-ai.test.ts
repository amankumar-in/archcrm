import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { sql } from 'drizzle-orm';
import { db, pool } from '../src/db/client.js';
import { leadActivity } from '../src/db/schema/index.js';
import { sendClientReminders } from '../src/lib/client-reminders.js';
import { env } from '../src/env.js';
import { e164 } from '../src/lib/sms.js';
import { call, firmWithMember, freshApp } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

describe('SMS and AI assist', () => {
  it('writes Indian numbers as Twilio wants them', () => {
    expect(e164('98200 11111')).toBe('+919820011111');
    expect(e164('+91 98200 11111')).toBe('+919820011111');
    expect(e164('919820011111')).toBe('+919820011111');
    expect(e164('09820011111')).toBe('+919820011111');
  });

  it('sends no text while SMS is switched off, even with the Twilio keys in place', async () => {
    const { owner } = await firmWithMember(app, 'sales');
    const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Neha Gupta', phone: '9876594300', source: 'facebook' })).json().lead;
    const c = (await call(app, owner, 'POST', '/api/contacts', { name: 'Arun Nair', phone: '9876594309' })).json().contact;
    // A firm that chose SMS reminders before the switch, with a visit coming up and an old text on the timeline.
    await db.execute(sql`update workspace set client_reminders = '{"on":true,"channel":"sms","hours":[24],"template":null}' where id = ${owner.workspaceId}`);
    await call(app, owner, 'POST', '/api/site-visits', { leadId: l.id, scheduledAt: new Date(Date.now() + 23.8 * 3_600_000).toISOString() });
    await db.insert(leadActivity).values({ workspaceId: owner.workspaceId!, leadId: l.id, type: 'sms', body: 'An old text' });
    const saved = { ...env };
    Object.assign(env, { TWILIO_ACCOUNT_SID: 'AC1', TWILIO_API_KEY_SID: 'SK1', TWILIO_API_KEY_SECRET: 's', TWILIO_FROM: '+15005550006' });
    let texts = 0;
    const real = globalThis.fetch;
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      if (!String(url).includes('api.twilio.com')) return real(url, init);
      texts++;
      return new Response(JSON.stringify({ sid: 'SM1' }), { status: 201 });
    });
    try {
      expect((await call(app, owner, 'GET', '/api/meta')).json().smsEnabled).toBe(false);
      expect((await call(app, owner, 'POST', `/api/leads/${l.id}/activities`, { type: 'sms', body: 'Hello', send: true })).statusCode).toBe(400);
      expect((await call(app, owner, 'POST', `/api/contacts/${c.id}/activities`, { type: 'sms', body: 'Hello', send: true })).statusCode).toBe(400);
      expect((await call(app, owner, 'PUT', '/api/client-reminders', { on: true, channel: 'sms', hours: [24] })).statusCode).toBe(400);
      expect((await call(app, owner, 'PUT', `/api/marketing-choices/lead/${l.id}`, { channel: 'sms', optedOut: true })).statusCode).toBe(400);
      await sendClientReminders();
      expect(texts).toBe(0);
      expect((await call(app, owner, 'GET', `/api/leads/${l.id}`)).json().activities.map((a: { body: string }) => a.body)).toContain('An old text');
    } finally {
      vi.unstubAllGlobals();
      Object.assign(env, saved);
    }
  });

  it('texts a lead through Twilio and logs it, and drafts a message from the lead’s details without sending it', async () => {
    const { owner } = await firmWithMember(app, 'designer');
    const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Neha Gupta', phone: '9876594301', source: 'facebook', city: 'Pune' })).json().lead;
    const saved = { ...env };
    Object.assign(env, { SMS_ON: '1', TWILIO_ACCOUNT_SID: 'AC1', TWILIO_API_KEY_SID: 'SK1', TWILIO_API_KEY_SECRET: 's', TWILIO_FROM: '+15005550006', DEEPSEEK_API_KEY: 'k' });
    const calls: Array<{ url: string; body: string }> = [];
    const realFetch = globalThis.fetch;
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      if (String(url).includes('api.twilio.com')) {
        calls.push({ url: String(url), body: String(init.body) });
        return new Response(JSON.stringify({ sid: 'SM1' }), { status: 201 });
      }
      if (String(url).includes('api.deepseek.com')) {
        calls.push({ url: String(url), body: String(init.body) });
        return new Response(JSON.stringify({ choices: [{ message: { content: 'Subject: Your home in Pune\n\nHello Neha, ...' } }] }));
      }
      return realFetch(url, init);
    });
    try {
      const sms = await call(app, owner, 'POST', `/api/leads/${l.id}/activities`, { type: 'sms', body: 'Hello Neha, this is about your home.', send: true });
      expect(sms.statusCode).toBe(201);
      const tw = calls.find((c) => c.url.includes('twilio'))!;
      expect(new URLSearchParams(tw.body).get('To')).toBe('+919876594301');
      expect(sms.json().status).toBe('attempting');

      const draft = await call(app, owner, 'POST', '/api/ai/draft', { recordType: 'lead', recordId: l.id, channel: 'email', instruction: 'Ask for a site visit' });
      expect(draft.json()).toEqual({ subject: 'Your home in Pune', body: 'Hello Neha, ...' });
      const ds = JSON.parse(calls.find((c) => c.url.includes('deepseek'))!.body);
      expect(ds.messages[1].content).toContain('Name: Neha Gupta');
      expect(ds.messages[1].content).toContain('Ask for a site visit');
      expect((await call(app, owner, 'GET', '/api/meta')).json()).toMatchObject({ smsEnabled: true, aiEnabled: true });
    } finally {
      vi.unstubAllGlobals();
      Object.assign(env, saved);
    }
  });
});
