import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { pool } from '../src/db/client.js';
import { env } from '../src/env.js';
import { sendClientReminders } from '../src/lib/client-reminders.js';
import { call, firmWithMember, freshApp } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

describe('client reminders by WhatsApp and SMS', () => {
  it('needs a template for WhatsApp, then texts the client once per visit and lead time, and logs it on the lead', async () => {
    const { owner } = await firmWithMember(app, 'sales');
    expect((await call(app, owner, 'PUT', '/api/client-reminders', { on: true, channel: 'whatsapp', hours: [24] })).statusCode).toBe(400);
    Object.assign(env, { SMS_ON: '1', TWILIO_ACCOUNT_SID: 'AC1', TWILIO_API_KEY_SID: 'SK1', TWILIO_API_KEY_SECRET: 's', TWILIO_FROM: '+15005550006' });
    const texts: Array<{ To: string; Body: string }> = [];
    const real = globalThis.fetch;
    vi.stubGlobal('fetch', async (url: string | URL, init?: RequestInit) => {
      if (String(url).includes('api.twilio.com')) {
        texts.push(Object.fromEntries(new URLSearchParams(String(init?.body))) as { To: string; Body: string });
        return new Response(JSON.stringify({ sid: 'SM1' }), { status: 201 });
      }
      return real(url, init);
    });
    try {
      expect((await call(app, owner, 'PUT', '/api/client-reminders', { on: true, channel: 'sms', hours: [24, 2] })).statusCode).toBe(200);
      const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Kavya Iyer', phone: '9822012345', source: 'website' })).json().lead;
      const soon = new Date(Date.now() + 90 * 60_000).toISOString();
      const v = (await call(app, owner, 'POST', '/api/site-visits', { leadId: l.id, scheduledAt: soon })).json().visit;
      // A visit the team chose not to remind about.
      await call(app, owner, 'POST', '/api/site-visits', { leadId: l.id, scheduledAt: soon, noClientReminder: true });
      await sendClientReminders();
      await sendClientReminders();
      expect(texts).toHaveLength(1);
      expect(texts[0]!.To).toBe('+919822012345');
      expect(texts[0]!.Body).toMatch(/^Hi Kavya, a reminder of your site visit with /);
      // A weekly meeting that began last week is reminded for this week's date, once.
      const first = new Date(Date.now() + 100 * 60_000 - 7 * 86_400_000);
      const made = await call(app, owner, 'POST', '/api/calendar/events', { title: 'Weekly review', type: 'client_meeting', leadId: l.id, startAt: first.toISOString(), endAt: new Date(first.getTime() + 3600_000).toISOString(), recurrence: 'weekly' });
      expect(made.statusCode).toBe(201);
      await sendClientReminders();
      await sendClientReminders();
      expect(texts).toHaveLength(2);
      expect(texts[1]!.Body).toMatch(/your meeting with /);
      const lead = (await call(app, owner, 'GET', `/api/leads/${l.id}`)).json();
      expect(JSON.stringify(lead.activities)).toContain('Reminder sent: Site visit');
      expect(v.id).toBeTruthy();
    } finally {
      vi.unstubAllGlobals();
      Object.assign(env, { SMS_ON: '0', TWILIO_ACCOUNT_SID: undefined, TWILIO_API_KEY_SID: undefined, TWILIO_API_KEY_SECRET: undefined, TWILIO_FROM: undefined });
    }
  });
});
