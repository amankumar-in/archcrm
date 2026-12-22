import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { sendWarrantyEnding, warrantyEnd } from '../src/routes/warranty.js';
import { call, firmWithMember, freshApp } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

describe('warranties and claims', () => {
  it('works out the last day covered', () => {
    expect(warrantyEnd('2026-01-01', 12)).toBe('2026-12-31');
    expect(warrantyEnd('2026-08-31', 6)).toBe('2027-02-27');
    expect(warrantyEnd('2024-02-29', 12)).toBe('2025-02-27');
  });

  it('takes a client’s claim after handover, shows it as work, and follows its service visit', async () => {
    const { owner } = await firmWithMember(app, 'admin');
    const me = (await call(app, owner, 'GET', '/api/me')).json().user.id;
    const p = (await call(app, owner, 'POST', '/api/projects', { name: 'Kulkarni flat', clientName: 'Mrs. Kulkarni', clientPhone: '9822011111', managerId: me })).json().project;
    const { token } = (await call(app, owner, 'POST', `/api/projects/${p.id}/client-link`)).json();
    const raise = (payload: object) => app.inject({ method: 'POST', url: `/api/public/projects/${token}/claims`, payload });
    expect((await raise({ title: 'Drawer stuck', name: 'Mrs. Kulkarni' })).statusCode).toBe(400);
    expect((await app.inject({ method: 'GET', url: `/api/public/projects/${token}` })).json().warranty).toBeNull();

    const soon = new Date(Date.now() + 330 * 60_000 - 340 * 86_400_000).toISOString().slice(0, 10);
    expect((await call(app, owner, 'POST', `/api/projects/${p.id}/warranties`, [{ item: 'Modular woodwork', months: 12, startsOn: soon }, { item: 'Waterproofing', months: 60, startsOn: soon }])).statusCode).toBe(201);
    await call(app, owner, 'POST', `/api/projects/${p.id}/complete`, { checklist: [], finishStages: true });
    expect((await raise({ title: 'Drawer stuck' })).statusCode).toBe(400);
    expect((await raise({ title: 'Drawer stuck', name: 'Mrs. Kulkarni', location: 'Kitchen' })).statusCode).toBe(201);

    const claim = (await call(app, owner, 'GET', `/api/projects/${p.id}/warranty`)).json().claims[0];
    expect(claim).toMatchObject({ number: 1, title: 'Drawer stuck', reportedBy: 'Mrs. Kulkarni', status: 'open', assigneeId: me });
    const board = async () => (await call(app, owner, 'GET', '/api/task-board')).json().tasks.filter((t: { kind: string }) => t.kind === 'claim');
    expect(await board()).toEqual([expect.objectContaining({ title: 'Drawer stuck', status: 'open', projectName: 'Kulkarni flat' })]);
    expect(JSON.stringify((await call(app, owner, 'GET', '/api/notifications')).json())).toContain('has a new warranty claim');

    const visit = async () => (await call(app, owner, 'POST', '/api/site-visits', { projectId: p.id, warrantyClaimId: claim.id, purpose: 'warranty', scheduledAt: new Date(Date.now() + 86_400_000).toISOString() })).json().visit;
    const v = await visit();
    expect(v).toMatchObject({ contactName: 'Mrs. Kulkarni', contactPhone: '+919822011111' });
    const status = async () => (await call(app, owner, 'GET', `/api/projects/${p.id}/warranty`)).json().claims[0].status;
    expect(await status()).toBe('scheduled');
    expect((await app.inject({ method: 'GET', url: `/api/public/projects/${token}` })).json().warranty.claims[0].visitAt).toBeTruthy();
    // The visit falls through: the claim needs a new date.
    await call(app, owner, 'PATCH', `/api/site-visits/${v.id}`, { status: 'cancelled' });
    expect(await status()).toBe('open');

    expect((await call(app, owner, 'PATCH', `/api/projects/${p.id}/claims/${claim.id}`, { status: 'closed' })).statusCode).toBe(400);
    await call(app, owner, 'PATCH', `/api/projects/${p.id}/claims/${claim.id}`, { status: 'closed', resolution: 'fixed' });
    expect((await board())[0].status).toBe('done');

    // Only the cover ending within 30 days is announced, once.
    expect(await sendWarrantyEnding()).toBe(1);
    expect(await sendWarrantyEnding()).toBe(0);
  });
});
