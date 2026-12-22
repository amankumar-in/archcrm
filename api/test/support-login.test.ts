import type { FastifyInstance } from 'fastify';
import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { db, pool } from '../src/db/client.js';
import { firmAudit, membership, platformAdmin, platformAudit, session, supportSession, user } from '../src/db/schema/index.js';
import { setClockOffset } from '../src/lib/clock.js';
import { hashPassword } from '../src/lib/password.js';
import { noChange } from '../src/routes/audit.js';
import { closeOldSupport } from '../src/lib/support.js';
import { call, firmWithMember, freshApp, ORIGIN, signUp, type Client } from './helpers.js';

let app: FastifyInstance;
let owner: Client;
let member: Client;
let ws: string;
let memberId: string;
let ownerId: string;
let adminCookie: string;
const MIN = 60_000;

const adminLogin = async (email = 'staff@archcrm.test') => {
  const res = await app.inject({ method: 'POST', url: '/api/platform/login', payload: { email, password: 'correct horse battery' } });
  expect(res.statusCode).toBe(200);
  return String(res.headers['set-cookie']).split(';')[0]!;
};
beforeAll(async () => {
  app = await freshApp();
  const passwordHash = await hashPassword('correct horse battery');
  await db.insert(platformAdmin).values([{ email: 'staff@archcrm.test', name: 'Staff', passwordHash }, { email: 'second@archcrm.test', name: 'Second', passwordHash }]);
  ({ owner, member } = await firmWithMember(app, 'sales'));
  ws = owner.workspaceId!;
  memberId = (await call(app, member, 'GET', '/api/me')).json().user.id;
  ownerId = (await call(app, owner, 'GET', '/api/me')).json().user.id;
  adminCookie = await adminLogin();
});
afterEach(() => setClockOffset(0));
afterAll(async () => {
  await app?.close();
  await pool.end();
});

const admin = (method: 'GET' | 'POST', url: string, payload?: object, cookie = adminCookie) => app.inject({ method, url, headers: { cookie }, ...(payload ? { payload } : {}) });
const ask = (userId: string, cookie = adminCookie, reason = 'Checking why a quotation will not open') => admin('POST', `/api/platform/firms/${ws}/login-as`, { userId, reason }, cookie);
const link = async (userId: string, cookie = adminCookie) => {
  const res = await ask(userId, cookie);
  expect(res.statusCode, res.body).toBe(201);
  const url = new URL(res.json().url);
  expect(url.pathname).toBe('/app/support');
  expect(url.search).toBe('');
  return url.hash.slice(1);
};
const start = (token: string, cookie = adminCookie) => admin('POST', '/api/platform/support/start', { token }, cookie);
const cookiesOf = (res: { headers: Record<string, unknown> }) => [res.headers['set-cookie']].flat().map(String);
/** Logs in as someone and returns what the browser would then send. */
const as = async (userId: string, cookie = adminCookie): Promise<Client> => {
  const res = await start(await link(userId, cookie), cookie);
  expect(res.statusCode, res.body).toBe(200);
  return { cookie: cookiesOf(res).find((c) => c.startsWith('archcrm_support='))!.split(';')[0]!, workspaceId: ws };
};
const firmLog = async (query = 'kind=support') => (await call(app, owner, 'GET', `/api/audit?${query}`)).json().entries as Array<{ action: string; target: string | null; who: string; support: boolean }>;

describe('Log in as, for support', () => {
  it('is only for signed-in platform admins, with a reason, and only for active members of that firm', async () => {
    const members = (await admin('GET', `/api/platform/firms/${ws}`)).json().members;
    expect(members.map((m: { userId: string }) => m.userId).sort()).toEqual([memberId, ownerId].sort());
    expect((await ask(memberId, '')).statusCode).toBe(401);
    expect((await ask(memberId, owner.cookie)).statusCode).toBe(401);
    expect((await ask(memberId, adminCookie, ' ')).statusCode).toBe(400);
    const outsider = await signUp(app, 'Outsider', 'outsider@example.com');
    const outsiderId = (await call(app, outsider, 'GET', '/api/me')).json().user.id;
    expect((await ask(outsiderId)).statusCode).toBe(404);
    await db.update(membership).set({ status: 'deactivated' }).where(eq(membership.userId, memberId));
    expect((await ask(memberId)).statusCode).toBe(400);
    await db.update(membership).set({ status: 'active' }).where(eq(membership.userId, memberId));
  });

  it('gives a link that works once, for a minute, and only for the admin who made it', async () => {
    const other = await adminLogin('second@archcrm.test');
    const token = await link(memberId);
    expect((await start(token, '')).statusCode).toBe(401);
    expect((await start(token, owner.cookie)).statusCode).toBe(401);
    expect((await start(token, other)).statusCode).toBe(410);
    const both = await Promise.all([start(token), start(token)]);
    expect(both.map((r) => r.statusCode).sort()).toEqual([200, 410]);
    const late = await link(memberId);
    setClockOffset(61_000);
    expect((await start(late)).statusCode).toBe(410);
    // Neither token is kept as it is.
    const rows = JSON.stringify(await db.select().from(supportSession));
    expect(rows).not.toContain(token);
  });

  it('opens that firm only, as that person, with exactly their role', async () => {
    // The member also has a firm of their own, which support must not reach.
    const own = (await call(app, member, 'POST', '/api/workspaces', { name: 'Side Studio', firmType: 'architecture' })).json().workspace.id;
    const s = await as(memberId);
    const me = (await call(app, s, 'GET', '/api/me')).json();
    expect(me.user.id).toBe(memberId);
    expect(me.workspaces.map((w: { id: string }) => w.id)).toEqual([ws]);
    expect(me.support.secondsLeft).toBeGreaterThan(29 * 60);
    expect(me.support.secondsLeft).toBeLessThanOrEqual(30 * 60);
    expect((await call(app, { ...s, workspaceId: own }, 'GET', '/api/workspace')).statusCode).toBe(403);
    expect((await call(app, { cookie: s.cookie }, 'GET', '/api/workspace')).json().workspace.id).toBe(ws);
    const real = (await call(app, { ...member, workspaceId: ws }, 'GET', '/api/workspace')).json();
    expect((await call(app, s, 'GET', '/api/workspace')).json().permissions).toEqual(real.permissions);
    expect((await call(app, s, 'PATCH', '/api/workspace', { name: 'Changed' })).statusCode).toBe(403);
    expect((await call(app, member, 'GET', '/api/me')).json().support).toBeNull();
  });

  it('ends after 30 minutes however much it is used', async () => {
    const s = await as(memberId);
    for (const m of [10, 20, 29]) {
      setClockOffset(m * MIN);
      expect((await call(app, s, 'GET', '/api/workspace')).statusCode).toBe(200);
      const got = await app.inject({ method: 'GET', url: '/api/auth/get-session', headers: { cookie: s.cookie } });
      expect(got.json().user.id).toBe(memberId);
      expect(got.json().session.token).toBe('');
    }
    setClockOffset(30 * MIN + 1000);
    const over = await call(app, s, 'GET', '/api/workspace');
    expect([over.statusCode, over.json().code]).toEqual([401, 'support_ended']);
    // The browser is given back to whoever is really signed in there.
    const back = await app.inject({ method: 'GET', url: '/api/auth/get-session', headers: { cookie: `${s.cookie}; ${owner.cookie}` } });
    expect(back.json().user.id).toBe(ownerId);
    expect(cookiesOf(back).some((c) => c.startsWith('archcrm_support=;'))).toBe(true);
    await closeOldSupport();
    await closeOldSupport();
    const [last] = (await admin('GET', `/api/platform/audit?workspaceId=${ws}`)).json().audit;
    expect(last).toMatchObject({ action: 'support.ended', adminEmail: 'staff@archcrm.test', detail: { how: 'time', minutes: 30, member: { id: memberId } } });
  });

  it('cannot change how anyone signs in, or leave a way back in', async () => {
    const s = await as(ownerId);
    const [before] = await db.select().from(user).where(eq(user.id, ownerId));
    const { id: membershipId } = (await db.select().from(membership).where(eq(membership.userId, memberId))).find((m) => m.workspaceId === ws)!;
    const tries: Array<['GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE', string, object?]> = [
      ['POST', '/api/auth/change-password', { currentPassword: 'password123', newPassword: 'another-password' }],
      ['POST', '/api/auth/change-email', { newEmail: 'x@example.com' }],
      ['POST', '/api/auth/update-user', { name: 'Someone' }],
      ['POST', '/api/auth/two-factor/enable', { password: 'password123' }],
      ['POST', '/api/auth/revoke-sessions'],
      ['GET', '/api/auth/list-sessions'],
      ['POST', '/api//auth/update-user', { name: 'Someone' }],
      ['POST', '/api/%61uth/update-user', { name: 'Someone' }],
      ['POST', `/api/members/${membershipId}/reset-password`],
      ['POST', '/api/api-keys', { name: 'Key', access: 'write' }],
      ['POST', '/api/webhooks', { url: 'https://example.com', events: ['lead.created'] }],
      ['POST', '/api/calendar/feed'],
      ['POST', '/api/calendar/google/connect'],
      ['POST', '/api/push/subscribe', {}],
      ['PUT', '/api/notifications/settings', { whatsapp: true, alertPhone: '9876543210' }],
      ['POST', '/api/workspaces', { name: 'New firm', firmType: 'architecture' }],
      ['POST', '/api/invitations/by-token/abc/accept'],
    ];
    for (const [method, url, body] of tries) {
      const res = await app.inject({ method, url, headers: { cookie: s.cookie, origin: ORIGIN, 'x-workspace-id': ws }, ...(body ? { payload: body } : {}) });
      expect(res.statusCode, `${method} ${url}`).toBe(403);
      expect(res.json().code, `${method} ${url}`).toBe('support_refused');
    }
    const [after] = await db.select().from(user).where(eq(user.id, ownerId));
    expect(after).toEqual(before);
    // It is not one of the person's own logins, and they are still signed in after Exit.
    const mine = await db.select().from(session).where(eq(session.userId, ownerId));
    expect(mine).toHaveLength(1);
    const exit = await call(app, s, 'POST', '/api/support/end');
    expect(cookiesOf(exit)[0]).toMatch(/^archcrm_support=;.*Max-Age=0/);
    expect((await call(app, s, 'GET', '/api/workspace')).json().code).toBe('support_ended');
    expect((await call(app, owner, 'GET', '/api/workspace')).statusCode).toBe(200);
  });

  it('writes who, whom, which firm, when and why, and shows the firm everything that was changed', async () => {
    await db.delete(firmAudit);
    await db.delete(platformAudit);
    const s = await as(ownerId);
    const l = (await call(app, s, 'POST', '/api/leads', { name: 'Neha Gupta', phone: '9876500001', source: 'website' })).json().lead;
    expect((await call(app, s, 'POST', `/api/leads/${l.id}/activities`, { type: 'note', body: 'Checked by support' })).statusCode).toBe(201);
    expect((await call(app, s, 'POST', '/api/roles', { name: '', permissions: [] })).statusCode).toBe(400);
    await call(app, s, 'POST', '/api/notifications/read', {});
    expect((await call(app, s, 'GET', '/api/privacy/export')).statusCode).toBe(200);
    expect((await call(app, s, 'DELETE', `/api/leads/${l.id}`)).statusCode).toBeLessThan(300);
    await call(app, s, 'POST', '/api/support/end');
    await call(app, s, 'POST', '/api/support/end');
    // The same change by the person is not support's.
    await call(app, owner, 'PATCH', '/api/workspace', { city: 'Pune' });
    const log = await firmLog();
    expect(log.map((e) => [e.action, e.target]).reverse()).toEqual([
      ['support.started', 'Checking why a quotation will not open'],
      ['leads.post', 'Neha Gupta'],
      ['leads.patch', 'Neha Gupta'],
      ['privacy.export', 'Rao Interiors'],
      ['leads.delete', 'Neha Gupta'],
      ['support.ended', null],
    ]);
    expect(log.every((e) => e.support)).toBe(true);
    expect((await firmLog('kind=all')).filter((e) => e.action === 'firm.patch').map((e) => e.support)).toEqual([false]);
    const staff = (await admin('GET', `/api/platform/audit?workspaceId=${ws}`)).json().audit;
    expect(staff.map((a: { action: string }) => a.action)).toEqual(['support.ended', 'support.started']);
    expect(staff[0]).toMatchObject({ adminEmail: 'staff@archcrm.test', workspaceId: ws, detail: { how: 'exit', member: { id: ownerId, email: 'owner-sales@example.com' } } });
    expect(staff[1].detail.reason).toBe('Checking why a quotation will not open');
  });

  it('ends when the admin starts another one or logs out, and when the person is deactivated', async () => {
    const cookie = await adminLogin('second@archcrm.test');
    const first = await as(ownerId, cookie);
    const second = await as(memberId, cookie);
    expect((await call(app, first, 'GET', '/api/workspace')).statusCode).toBe(401);
    expect((await call(app, second, 'GET', '/api/workspace')).statusCode).toBe(200);
    await db.update(membership).set({ status: 'deactivated' }).where(eq(membership.userId, memberId));
    expect((await call(app, second, 'GET', '/api/workspace')).statusCode).toBe(403);
    await db.update(membership).set({ status: 'active' }).where(eq(membership.userId, memberId));
    await admin('POST', '/api/platform/logout', undefined, cookie);
    expect((await call(app, second, 'GET', '/api/workspace')).statusCode).toBe(401);
    const rows = await db.select().from(platformAudit).where(eq(platformAudit.adminEmail, 'second@archcrm.test'));
    expect(rows.filter((r) => r.action === 'support.ended').map((r) => r.detail.how).sort()).toEqual(['admin_logout', 'replaced']);
  });

  it('leaves out of the log only requests that save nothing', () => {
    for (const p of ['/api/ai/draft', '/api/notifications/read', '/api/campaigns/audience']) expect(noChange.test(p), p).toBe(true);
    // These save something, however they are named.
    for (const p of ['/api/ai/quotation', '/api/ai/summary/1/steps/2', '/api/campaigns', '/api/notifications/settings']) expect(noChange.test(p), p).toBe(false);
  });

  it('does not open a paused firm', async () => {
    await admin('POST', `/api/platform/firms/${ws}/suspend`, { reason: 'Unpaid' });
    expect((await ask(ownerId)).statusCode).toBe(409);
    await admin('POST', `/api/platform/firms/${ws}/reinstate`);
  });
});
