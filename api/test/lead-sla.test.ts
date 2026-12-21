import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db, pool } from '../src/db/client.js';
import { lead, notification, workspace } from '../src/db/schema/index.js';
import { flagLateLeads } from '../src/lib/lead-sla.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

describe('first-response time limit', () => {
  let owner: Client;

  it('does not flag leads that were already waiting when the limit was set', async () => {
    const { owner: o } = await firmWithMember(app, 'designer');
    const waiting = (await call(app, o, 'POST', '/api/leads', { name: 'Waiting Before', phone: '9876577009', source: 'website' })).json().lead;
    await db.update(lead).set({ createdAt: new Date(Date.now() - 50 * 60_000) }).where(eq(lead.id, waiting.id));
    await call(app, o, 'PATCH', '/api/workspace', { leadResponseMinutes: 30 });
    await flagLateLeads();
    const list = (await call(app, o, 'GET', '/api/leads?status=all&pageSize=50')).json().leads as Array<{ id: string; responseLate: boolean }>;
    expect(list.find((l) => l.id === waiting.id)?.responseLate).toBe(false);
  });

  it('flags a new lead nobody contacted in time, tells people once, and leaves answered leads alone', async () => {
    ({ owner } = await firmWithMember(app, 'sales'));
    expect((await call(app, owner, 'PATCH', '/api/workspace', { leadResponseMinutes: 2 })).statusCode).toBe(400);
    expect((await call(app, owner, 'PATCH', '/api/workspace', { leadResponseMinutes: 30 })).statusCode).toBe(200);
    const late = (await call(app, owner, 'POST', '/api/leads', { name: 'Late Lead', phone: '9876577001', source: 'website' })).json().lead;
    const called = (await call(app, owner, 'POST', '/api/leads', { name: 'Called Lead', phone: '9876577002', source: 'website' })).json().lead;
    const fresh = (await call(app, owner, 'POST', '/api/leads', { name: 'Fresh Lead', phone: '9876577003', source: 'website' })).json().lead;
    await call(app, owner, 'POST', `/api/leads/${called.id}/activities`, { type: 'whatsapp', body: 'Sent the brochure' });
    // The limit holds leads that came in after it was set: move the setting back too.
    const old = new Date(Date.now() - 45 * 60_000);
    await db.update(workspace).set({ leadResponseSince: new Date(Date.now() - 60 * 60_000) }).where(eq(workspace.id, owner.workspaceId!));
    await db.update(lead).set({ createdAt: old }).where(eq(lead.id, late.id));
    await db.update(lead).set({ createdAt: old }).where(eq(lead.id, called.id));

    expect(await flagLateLeads()).toBeGreaterThanOrEqual(1);
    const list = (await call(app, owner, 'GET', '/api/leads?status=all&pageSize=50')).json().leads as Array<{ id: string; responseLate: boolean }>;
    expect(list.find((l) => l.id === late.id)?.responseLate).toBe(true);
    expect(list.find((l) => l.id === called.id)?.responseLate).toBe(false);
    expect(list.find((l) => l.id === fresh.id)?.responseLate).toBe(false);
    const notes = await db.select().from(notification).where(eq(notification.workspaceId, owner.workspaceId!));
    expect(notes.filter((n) => JSON.stringify(n).includes('Late Lead'))).toHaveLength(1);
    // Once is enough.
    await flagLateLeads();
    expect((await db.select().from(notification).where(eq(notification.workspaceId, owner.workspaceId!))).filter((n) => JSON.stringify(n).includes('Late Lead'))).toHaveLength(1);
    // A call clears the flag on the list.
    await call(app, owner, 'POST', `/api/leads/${late.id}/activities`, { type: 'call', outcome: 'connected', body: 'Spoke' });
    const after = (await call(app, owner, 'GET', '/api/leads?status=all&pageSize=50')).json().leads as Array<{ id: string; responseLate: boolean }>;
    expect(after.find((l) => l.id === late.id)?.responseLate).toBe(false);
  });
});
