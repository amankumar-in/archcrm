import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { db, pool } from '../src/db/client.js';
import { lead } from '../src/db/schema/index.js';
import { call, firmWithMember, freshApp, classicStages, type Client } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

describe('ad conversions', () => {
  let owner: Client;
  let designer: Client;

  it('sends each stage a Meta lead reaches back to Meta once, with its lead id and hashed contact', async () => {
    ({ owner, member: designer } = await firmWithMember(app, 'designer'));
    await classicStages(owner.workspaceId!);
    const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Riya Shah', phone: '9876512345', email: 'Riya@Example.com', source: 'facebook' })).json().lead;
    await db.update(lead).set({ externalId: '1234567890123456' }).where(eq(lead.id, l.id));
    expect((await call(app, designer, 'PUT', '/api/ad-conversions/meta', { datasetId: '987654321012', token: 'x'.repeat(40) })).statusCode).toBe(403);
    expect((await call(app, owner, 'PUT', '/api/ad-conversions/meta', { datasetId: '987654321012' })).statusCode).toBe(400);
    expect((await call(app, owner, 'PUT', '/api/ad-conversions/meta', { datasetId: '987654321012', token: 'EAAtoken'.padEnd(40, 'x') })).statusCode).toBe(200);
    // The token is never sent back.
    expect(JSON.stringify((await call(app, owner, 'GET', '/api/ad-conversions')).json())).not.toContain('EAAtoken');

    const posts: Array<{ url: string; body: { data: Array<{ event_name: string; action_source: string; user_data: { lead_id: number; em?: string[] }; custom_data: Record<string, string> }>; access_token: string } }> = [];
    const realFetch = globalThis.fetch;
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      if (String(url).startsWith('https://graph.facebook.com/')) {
        posts.push({ url: String(url), body: JSON.parse(String(init.body)) });
        return new Response('{"events_received":1}', { status: 200 });
      }
      return realFetch(url, init);
    });
    try {
      let r = (await call(app, owner, 'POST', '/api/ad-conversions/meta/send', {})).json();
      expect(r.sent).toBe(1);
      expect(posts[0]!.url).toContain('/987654321012/events');
      const ev = posts[0]!.body.data[0]!;
      expect(ev).toMatchObject({ event_name: 'Lead', action_source: 'system_generated', custom_data: { event_source: 'crm', lead_event_source: 'ArchCRM' } });
      expect(ev.user_data.lead_id).toBe(1234567890123456);
      expect(ev.user_data.em![0]).toMatch(/^[0-9a-f]{64}$/);
      expect(posts[0]!.body.access_token).toMatch(/^EAAtoken/);

      // A call and a deal: the new stages go, the ones already sent don't.
      await call(app, owner, 'POST', `/api/leads/${l.id}/activities`, { type: 'call', outcome: 'connected', body: 'Spoke' });
      await call(app, owner, 'POST', `/api/leads/${l.id}/convert`, { value: 900000 });
      r = (await call(app, owner, 'POST', '/api/ad-conversions/meta/send', {})).json();
      const names = posts[1]!.body.data.map((x) => x.event_name);
      expect(names).toEqual(expect.arrayContaining(['Site visit']));
      expect(names).not.toContain('Lead');
      expect((await call(app, owner, 'POST', '/api/ad-conversions/meta/send', {})).json().sent).toBe(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('exports Google Ads offline conversions for Google leads with a click id', async () => {
    const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Karan Mehta', phone: '9876512346', source: 'google_ads' })).json().lead;
    await db.update(lead).set({ clickId: 'Cj0KCQiA-test-gclid', status: 'qualified' }).where(eq(lead.id, l.id));
    const res = await call(app, owner, 'GET', `/api/ad-conversions/google.csv?from=${today}&to=${today}`);
    expect(res.statusCode).toBe(200);
    const lines = res.body.trim().split(/\r\n/);
    expect(lines[0]).toBe('Parameters:TimeZone=Asia/Kolkata');
    expect(lines[1]).toBe('Google Click ID,Conversion Name,Conversion Time,Conversion Value,Conversion Currency');
    expect(lines.some((x) => x.startsWith('Cj0KCQiA-test-gclid,ArchCRM qualified lead,'))).toBe(true);
  });
});
