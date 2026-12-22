import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { pool } from '../src/db/client.js';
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

  it('texts a lead through Twilio and logs it, and drafts a message from the lead’s details without sending it', async () => {
    const { owner } = await firmWithMember(app, 'designer');
    const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Neha Gupta', phone: '9876594301', source: 'facebook', city: 'Pune' })).json().lead;
    const saved = { ...env };
    Object.assign(env, { TWILIO_ACCOUNT_SID: 'AC1', TWILIO_API_KEY_SID: 'SK1', TWILIO_API_KEY_SECRET: 's', TWILIO_FROM: '+15005550006', DEEPSEEK_API_KEY: 'k' });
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
