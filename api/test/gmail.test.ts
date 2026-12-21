import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { db, pool } from '../src/db/client.js';
import { googleCalendarLink } from '../src/db/schema/index.js';
import { addresses, syncGmail } from '../src/lib/gmail.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

describe('Gmail logging', () => {
  let owner: Client;

  it('reads addresses from mail headers', () => {
    expect(addresses('"Neha K" <Neha@Example.com>, ravi@studio.in')).toEqual(['neha@example.com', 'ravi@studio.in']);
    expect(addresses(undefined)).toEqual([]);
  });

  it('logs mail with the firm’s leads and contacts on their timelines once, and leaves other mail alone', async () => {
    ({ owner } = await firmWithMember(app, 'designer'));
    const me = (await call(app, owner, 'GET', '/api/me')).json().user;
    const lead = (await call(app, owner, 'POST', '/api/leads', { name: 'Neha K', phone: '9876593001', email: 'neha@example.com', source: 'referral' })).json().lead;
    const [link] = await db
      .insert(googleCalendarLink)
      .values({ workspaceId: owner.workspaceId!, userId: me.id, googleEmail: 'me@firm.in', accessToken: 't', refreshToken: 'r', expiresAt: new Date(Date.now() + 3600_000), gmail: true })
      .returning();
    const messages: Record<string, unknown> = {
      m1: { id: 'm1', threadId: 't1', snippet: 'Please find the revised kitchen layout', internalDate: String(Date.now()), payload: { headers: [{ name: 'From', value: 'Me <me@firm.in>' }, { name: 'To', value: 'Neha K <Neha@example.com>' }, { name: 'Subject', value: 'Kitchen layout v2' }] } },
      m2: { id: 'm2', threadId: 't2', snippet: 'Your bank statement', internalDate: String(Date.now()), payload: { headers: [{ name: 'From', value: 'bank@bank.in' }, { name: 'To', value: 'me@firm.in' }, { name: 'Subject', value: 'Statement' }] } },
    };
    const realFetch = globalThis.fetch;
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      const u = String(url);
      if (u.startsWith('https://gmail.googleapis.com/')) {
        if (u.includes('/messages?')) return new Response(JSON.stringify({ messages: [{ id: 'm1' }, { id: 'm2' }] }));
        if (u.includes('/profile')) return new Response(JSON.stringify({ historyId: '500' }));
        const id = u.split('/messages/')[1]?.split('?')[0] ?? '';
        return new Response(JSON.stringify(messages[id]));
      }
      return realFetch(url, init);
    });
    try {
      // On the lead and on its client contact.
      expect(await syncGmail(link!)).toBe(2);
      const d = (await call(app, owner, 'GET', `/api/leads/${lead.id}`)).json();
      const mail = (d.activities as Array<{ type: string; body: string }>).filter((a) => a.type === 'email');
      expect(mail).toHaveLength(1);
      expect(mail[0]!.body).toMatch(/^Sent: Kitchen layout v2/);
      // Pulling the same mail again logs nothing new.
      const [fresh] = await db.select().from(googleCalendarLink).where(eq(googleCalendarLink.id, link!.id));
      expect(fresh!.gmailHistoryId).toBe('500');
      await db.update(googleCalendarLink).set({ gmailHistoryId: null }).where(eq(googleCalendarLink.id, link!.id));
      expect(await syncGmail({ ...fresh!, gmailHistoryId: null })).toBe(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
