import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { pool } from '../src/db/client.js';
import { env } from '../src/env.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

describe('messages from records', () => {
  let owner: Client;
  let member: Client;

  it('lists starter messages, and owners save the firm’s own', async () => {
    ({ owner, member } = await firmWithMember(app, 'sales'));
    const list = (await call(app, member, 'GET', '/api/message-templates')).json().templates;
    expect(list.some((t: { starter: boolean; channel: string }) => t.starter && t.channel === 'whatsapp')).toBe(true);
    expect((await call(app, member, 'POST', '/api/message-templates', { name: 'x', channel: 'whatsapp', body: 'y' })).statusCode).toBe(403);
    const made = await call(app, owner, 'POST', '/api/message-templates', { name: 'Thank you', channel: 'email', subject: 'Thanks from {{firm}}', body: 'Hi {{first_name}}' });
    expect(made.statusCode).toBe(201);
    const id = made.json().template.id;
    expect((await call(app, owner, 'PATCH', `/api/message-templates/${id}`, { name: 'Thank you', channel: 'whatsapp', subject: 'dropped', body: 'Hi' })).json().template.subject).toBeNull();
    expect((await call(app, owner, 'DELETE', `/api/message-templates/${id}`)).statusCode).toBe(204);
  });

  it('says when the next site visit is, for a confirmation to name', async () => {
    const lead = (await call(app, owner, 'POST', '/api/leads', { name: 'Ira Sen', phone: '9876599044', source: 'referral' })).json().lead;
    const due = async () => (await call(app, owner, 'GET', `/api/amount-due?lead=${lead.id}`)).json();
    expect((await due()).visitAt).toBeUndefined();
    const at = new Date(Date.now() + 3 * 86_400_000).toISOString();
    expect((await call(app, owner, 'POST', '/api/site-visits', { leadId: lead.id, scheduledAt: at })).statusCode).toBe(201);
    expect(new Date((await due()).visitAt).toISOString()).toBe(at);
  });

  it('sends an e-mail written on a lead from the firm under the person’s name, replies to them, and logs it', async () => {
    const lead = (await call(app, owner, 'POST', '/api/leads', { name: 'Neha Shah', phone: '9876500011', email: 'neha@example.com', source: 'referral' })).json().lead;
    const saved = { token: env.ZEPTOMAIL_TOKEN, from: env.MAIL_FROM };
    Object.assign(env, { ZEPTOMAIL_TOKEN: 'tok', MAIL_FROM: 'ArchCRM <noreply@valy.in>' });
    const sent: Array<Record<string, unknown>> = [];
    const realFetch = globalThis.fetch;
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      if (String(url).includes('/v1.1/email')) {
        sent.push(JSON.parse(String(init.body)));
        return new Response('{}', { status: 200 });
      }
      return realFetch(url, init);
    });
    try {
      const res = await call(app, owner, 'POST', `/api/leads/${lead.id}/activities`, { type: 'email', subject: 'Your home', body: 'Hi Neha,\n\nWhen can we visit?', send: true });
      expect(res.statusCode).toBe(201);
      expect(sent).toHaveLength(1);
      const m = sent[0] as { to: Array<{ email_address: { address: string } }>; from: { name: string; address: string }; reply_to: Array<{ address: string }>; subject: string };
      expect(m.to[0]!.email_address.address).toBe('neha@example.com');
      expect(m.from.address).toBe('noreply@valy.in');
      expect(m.from.name).toContain(',');
      expect(m.reply_to[0]!.address).toMatch(/@/);
      expect(m.subject).toBe('Your home');
      const detail = (await call(app, owner, 'GET', `/api/leads/${lead.id}`)).json();
      const logged = (detail.activities as Array<{ type: string; body: string }>).find((a) => a.type === 'email');
      expect(logged?.body).toBe('Your home\n\nHi Neha,\n\nWhen can we visit?');
      expect(detail.lead.status).toBe('attempting');
    } finally {
      vi.unstubAllGlobals();
      Object.assign(env, { ZEPTOMAIL_TOKEN: saved.token, MAIL_FROM: saved.from });
    }
  });

  it('refuses to send to a lead without an e-mail, and logs a WhatsApp on a deal', async () => {
    const lead = (await call(app, owner, 'POST', '/api/leads', { name: 'No Mail', phone: '9876500012', source: 'referral' })).json().lead;
    const res = await call(app, owner, 'POST', `/api/leads/${lead.id}/activities`, { type: 'email', subject: 's', body: 'b', send: true });
    expect(res.statusCode).toBe(400);
    const dealId = (await call(app, owner, 'POST', `/api/leads/${lead.id}/convert`, {})).json().deal.id;
    const wa = await call(app, owner, 'POST', `/api/deals/${dealId}/activities`, { type: 'whatsapp', body: 'Sent the quotation' });
    expect(wa.statusCode).toBe(201);
    expect(wa.json().activity.type).toBe('whatsapp');
  });
});
