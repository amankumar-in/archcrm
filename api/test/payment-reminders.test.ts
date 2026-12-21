import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { db, pool } from '../src/db/client.js';
import { invoice } from '../src/db/schema/index.js';
import { env } from '../src/env.js';
import { sendDueReminders } from '../src/lib/payment-reminders.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

const day = (n: number) => new Date(Date.now() + 330 * 60_000 + n * 86_400_000).toISOString().slice(0, 10);

describe('automatic payment reminders', () => {
  let owner: Client;

  it('e-mails the client on the chosen day around the due date, once, and not for paid invoices', async () => {
    ({ owner } = await firmWithMember(app, 'designer'));
    expect((await call(app, owner, 'PATCH', '/api/workspace', { reminderDays: [7, -3, 0, 0] })).json().workspace.reminderDays).toEqual([-3, 0, 7]);
    const mk = async (client: string, email: string) => {
      const inv = (await call(app, owner, 'POST', '/api/invoices', {})).json().invoice;
      await call(app, owner, 'PUT', `/api/invoices/${inv.id}`, { clientName: client, clientEmail: email, invoiceDate: day(-10), dueDate: day(-7), items: [{ description: 'Design fee', quantity: 1, rate: 10000, gstRate: 0 }] });
      expect((await call(app, owner, 'POST', `/api/invoices/${inv.id}/issue`, {})).statusCode).toBe(200);
      return inv.id as string;
    };
    const late = await mk('Rao Family', 'rao@example.com');
    const paid = await mk('Paid Client', 'paid@example.com');
    await call(app, owner, 'POST', `/api/invoices/${paid}/payments`, { amount: 10000, receivedOn: day(0), mode: 'upi' });
    // Due a week ago: the 7-days-after reminder is today's.
    await db.update(invoice).set({ dueDate: day(-7) }).where(eq(invoice.id, late));
    const saved = { token: env.ZEPTOMAIL_TOKEN, from: env.MAIL_FROM };
    Object.assign(env, { ZEPTOMAIL_TOKEN: 'tok', MAIL_FROM: 'ArchCRM <noreply@valy.in>' });
    const sent: Array<{ to: Array<{ email_address: { address: string } }>; subject: string; textbody: string }> = [];
    const realFetch = globalThis.fetch;
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      if (String(url).includes('/v1.1/email')) {
        sent.push(JSON.parse(String(init.body)));
        return new Response('{}');
      }
      return realFetch(url, init);
    });
    try {
      await sendDueReminders();
      const mine = sent.filter((m) => ['rao@example.com', 'paid@example.com'].includes(m.to[0]!.email_address.address));
      expect(mine).toHaveLength(1);
      expect(mine[0]!.to[0]!.email_address.address).toBe('rao@example.com');
      expect(mine[0]!.subject).toMatch(/^Payment overdue: invoice /);
      expect(mine[0]!.textbody).toMatch(/still to be paid/);
      // Once only.
      const before = sent.length;
      await sendDueReminders();
      expect(sent.filter((m) => m.to[0]!.email_address.address === 'rao@example.com').length).toBe(1);
      expect(sent.length).toBe(before);
      const d = (await call(app, owner, 'GET', `/api/invoices/${late}`)).json();
      expect(JSON.stringify(d)).toContain('Automatic payment reminder e-mailed to rao@example.com');
    } finally {
      vi.unstubAllGlobals();
      Object.assign(env, { ZEPTOMAIL_TOKEN: saved.token, MAIL_FROM: saved.from });
    }
  });
});
