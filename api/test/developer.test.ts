import { createHmac } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { pool } from '../src/db/client.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

const withKey = (token: string, method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, payload?: unknown) =>
  app.inject({ method, url, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, payload: payload ? JSON.stringify(payload) : undefined });

describe('API keys and webhooks', () => {
  let owner: Client;
  let sales: Client;

  it('lets another system read and write as the person who made the key, within the key’s access', async () => {
    ({ owner, member: sales } = await firmWithMember(app, 'sales'));
    expect((await call(app, sales, 'POST', '/api/api-keys', { name: 'Zapier' })).statusCode).toBe(403);
    const made = (await call(app, owner, 'POST', '/api/api-keys', { name: 'Website', access: 'read' })).json();
    expect(made.token).toMatch(/^ak_/);
    // The list shows the prefix, never the key.
    const list = JSON.stringify((await call(app, owner, 'GET', '/api/api-keys')).json());
    expect(list).toContain(made.key.prefix);
    expect(list).not.toContain(made.token);

    expect((await withKey(made.token, 'GET', '/api/leads')).statusCode).toBe(200);
    expect((await withKey(made.token, 'POST', '/api/leads', { name: 'From API', phone: '9876599001', source: 'website' })).statusCode).toBe(403);
    expect((await withKey(made.token, 'GET', '/api/api-keys')).statusCode).toBe(403);
    expect((await withKey('ak_wrong', 'GET', '/api/leads')).statusCode).toBe(401);
    expect((await withKey(made.token, 'GET', '/api/me/key')).json()).toMatchObject({ role: expect.any(String) });

    const rw = (await call(app, owner, 'POST', '/api/api-keys', { name: 'Zapier', access: 'write' })).json();
    const created = await withKey(rw.token, 'POST', '/api/leads', { name: 'From API', phone: '9876599001', source: 'website' });
    expect(created.statusCode).toBe(201);
    // Revoked keys stop working at once.
    await call(app, owner, 'DELETE', `/api/api-keys/${rw.key.id}`);
    expect((await withKey(rw.token, 'GET', '/api/leads')).statusCode).toBe(401);
  });

  it('posts signed events to webhook subscribers, refuses private addresses, and stops on 410', async () => {
    expect((await call(app, owner, 'POST', '/api/webhooks', { url: 'http://localhost:9000/hook', events: ['lead.created'] })).statusCode).toBe(400);
    const sub = (await call(app, owner, 'POST', '/api/webhooks', { url: 'https://hooks.zapier.com/hooks/catch/1/abc', events: ['lead.created', 'deal.stage_changed', 'deal.won'] })).json();
    expect(sub.secret).toHaveLength(48);
    expect(JSON.stringify((await call(app, owner, 'GET', '/api/webhooks')).json())).not.toContain(sub.secret);

    const got: Array<{ event: string; sig: string; body: string }> = [];
    let answer = 200;
    const realFetch = globalThis.fetch;
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      if (String(url).startsWith('https://hooks.zapier.com/')) {
        const h = init.headers as Record<string, string>;
        got.push({ event: h['x-archcrm-event']!, sig: h['x-archcrm-signature']!, body: String(init.body) });
        return new Response('', { status: answer });
      }
      return realFetch(url, init);
    });
    try {
      const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Hook Lead', phone: '9876599002', source: 'referral' })).json().lead;
      await new Promise((r) => setTimeout(r, 100));
      expect(got.map((g) => g.event)).toEqual(['lead.created']);
      expect(got[0]!.sig).toBe(`sha256=${createHmac('sha256', sub.secret).update(got[0]!.body).digest('hex')}`);
      expect(JSON.parse(got[0]!.body).data).toMatchObject({ id: l.id, name: 'Hook Lead' });

      const stages = (await call(app, owner, 'GET', '/api/pipelines')).json().pipelines[0].stages as Array<{ id: string; kind: string }>;
      const deal = (await call(app, owner, 'POST', `/api/leads/${l.id}/convert`, { value: 500000 })).json().deal;
      const won = await call(app, owner, 'PATCH', `/api/deals/${deal.id}`, { stageId: stages.find((s) => s.kind === 'won')!.id, value: 500000, advanceAmount: 50000, advanceMode: 'upi', advanceDate: new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10) });
      expect(won.json().message ?? 'ok').toBe('ok');
      await new Promise((r) => setTimeout(r, 100));
      expect(got.map((g) => g.event)).toEqual(expect.arrayContaining(['deal.stage_changed', 'deal.won']));

      // Zapier answers 410 when the Zap is off: the subscription turns itself off.
      answer = 410;
      await call(app, owner, 'POST', '/api/leads', { name: 'Hook Two', phone: '9876599003', source: 'referral' });
      await new Promise((r) => setTimeout(r, 100));
      const w = (await call(app, owner, 'GET', '/api/webhooks')).json().webhooks[0];
      expect(w).toMatchObject({ enabled: false, lastStatus: 410 });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
