// Support login: a platform admin opens the CRM as one member of one firm for a short time, to see what they see.
// docs/research/support-login.md has the rules (SUP-001 to SUP-011).
import { createHash, randomBytes } from 'node:crypto';
import { and, eq, gt, isNotNull, isNull, lte, sql } from 'drizzle-orm';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { db } from '../db/client.js';
import { firmAudit, membership, platformAudit, platformSession, supportSession, user, workspace } from '../db/schema/index.js';
import { env } from '../env.js';
import { now, nowMs } from './clock.js';
import { badRequest, conflict, HttpError, notFound } from './errors.js';

export const SUPPORT_COOKIE = 'archcrm_support';
const LINK_SECONDS = 60;
const SESSION_MINUTES = 30;
const secure = env.BETTER_AUTH_URL.startsWith('https://');
const hash = (value: string) => createHash('sha256').update(value).digest('hex');
const newToken = () => randomBytes(32).toString('base64url');

type Row = typeof supportSession.$inferSelect;
export interface Support {
  id: string;
  workspaceId: string;
  adminEmail: string;
  startedAt: Date;
  expiresAt: Date;
  user: { id: string; name: string; email: string; image: string | null };
}
type EndedBy = 'exit' | 'time' | 'admin_logout' | 'replaced';

function cookieOf(request: FastifyRequest): string | null {
  for (const part of (request.headers.cookie ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === SUPPORT_COOKIE) return v.join('=') || null;
  }
  return null;
}
export function setSupportCookie(reply: FastifyReply, token: string, maxAge: number) {
  reply.header('set-cookie', [`${SUPPORT_COOKIE}=${token}`, 'Path=/api', 'HttpOnly', 'SameSite=Lax', `Max-Age=${maxAge}`, ...(secure ? ['Secure'] : [])].join('; '));
}

/** The running support session behind a request, null when it is an ordinary one. Refuses one that has ended. */
export async function supportOf(request: FastifyRequest): Promise<Support | null> {
  const memo = request as FastifyRequest & { support?: Promise<Support | null> };
  memo.support ??= find(cookieOf(request));
  return memo.support;
}
const ended = () => new HttpError(401, 'support_ended', 'This support session has ended.');

async function find(token: string | null): Promise<Support | null> {
  if (!token) return null;
  const [row] = await db
    .select({ s: supportSession, user: { id: user.id, name: user.name, email: user.email, image: user.image } })
    .from(supportSession)
    .innerJoin(platformSession, eq(platformSession.id, supportSession.platformSessionId))
    .innerJoin(user, eq(user.id, supportSession.userId))
    .where(and(eq(supportSession.tokenHash, hash(token)), isNull(supportSession.endedAt), gt(supportSession.expiresAt, now()), gt(platformSession.expiresAt, now())));
  if (!row) throw ended();
  return { id: row.s.id, workspaceId: row.s.workspaceId, adminEmail: row.s.adminEmail, startedAt: row.s.startedAt!, expiresAt: row.s.expiresAt!, user: row.user };
}

/** A one-time link that opens the firm as this member. Only an active one. */
export async function createSupportLink(admin: { id: string; email: string }, platformSessionId: string, workspaceId: string, userId: string, reason: string): Promise<string> {
  const [m] = await db
    .select({ status: membership.status, suspendedAt: workspace.suspendedAt })
    .from(membership)
    .innerJoin(workspace, eq(workspace.id, membership.workspaceId))
    .where(and(eq(membership.workspaceId, workspaceId), eq(membership.userId, userId)));
  if (!m) throw notFound('Member');
  if (m.status !== 'active') throw badRequest('This person is deactivated, so there is nothing to log in to.');
  if (m.suspendedAt) throw conflict('This organization is paused. Restore access first.');
  const token = newToken();
  await db.insert(supportSession).values({ adminId: admin.id, adminEmail: admin.email, platformSessionId, workspaceId, userId, reason, linkHash: hash(token), linkExpiresAt: new Date(nowMs() + LINK_SECONDS * 1000) });
  // After the #, so it is never sent to a web server or kept in its logs.
  return `${env.WEB_ORIGINS[0]}/app/support#${token}`;
}

/** Uses the link: works once, within its minute, and only for the admin who made it, in the browser they made it in. */
export async function startSupport(link: string, platformSessionId: string, reply: FastifyReply, ip: string | null) {
  const token = newToken();
  const at = now();
  const expiresAt = new Date(at.getTime() + SESSION_MINUTES * 60_000);
  const [row] = await db
    .update(supportSession)
    .set({ tokenHash: hash(token), startedAt: at, expiresAt })
    .where(and(eq(supportSession.linkHash, hash(link)), eq(supportSession.platformSessionId, platformSessionId), isNull(supportSession.startedAt), gt(supportSession.linkExpiresAt, at)))
    .returning();
  if (!row) throw new HttpError(410, 'support_link', 'This link has expired or was already used.');
  // One at a time: starting another ends the one before.
  const others = await db.select().from(supportSession).where(and(eq(supportSession.platformSessionId, platformSessionId), isNotNull(supportSession.startedAt), isNull(supportSession.endedAt), sql`${supportSession.id} <> ${row.id}`));
  for (const o of others) await endSupport(o.id, 'replaced');
  await log(row, 'support.started', { reason: row.reason }, row.reason, ip);
  setSupportCookie(reply, token, SESSION_MINUTES * 60);
  return { workspaceId: row.workspaceId, userId: row.userId };
}

/** Ends a running session and writes it in both logs, once. */
async function endSupport(id: string, by: EndedBy): Promise<void> {
  const [row] = await db
    .update(supportSession)
    // One that ran out ended when its time was up, not when that was noticed.
    .set({ endedAt: sql`least(${supportSession.expiresAt}, ${now().toISOString()}::timestamptz)` })
    .where(and(eq(supportSession.id, id), isNotNull(supportSession.startedAt), isNull(supportSession.endedAt)))
    .returning();
  if (!row) return;
  const how = row.expiresAt! <= now() ? 'time' : by;
  await log(row, 'support.ended', { how, minutes: Math.round((row.endedAt!.getTime() - row.startedAt!.getTime()) / 60_000) }, null, null);
}

async function log(row: Row, action: 'support.started' | 'support.ended', detail: Record<string, unknown>, target: string | null, ip: string | null) {
  const [person] = await db.select({ id: user.id, name: user.name, email: user.email }).from(user).where(eq(user.id, row.userId));
  const at = action === 'support.started' ? row.startedAt! : row.endedAt!;
  await db.insert(platformAudit).values({ adminId: row.adminId, adminEmail: row.adminEmail, action, workspaceId: row.workspaceId, detail: { session: row.id, member: person, ...detail }, createdAt: at });
  await db.insert(firmAudit).values({ workspaceId: row.workspaceId, userId: row.userId, action, target, detail: { support: row.id }, ip, createdAt: at });
}

/** Exit in the bar. Works on a session that already ended too, so the browser is always left clean. */
export async function exitSupport(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const token = cookieOf(request);
  setSupportCookie(reply, '', 0);
  if (!token) return;
  const [row] = await db.select({ id: supportSession.id }).from(supportSession).where(eq(supportSession.tokenHash, hash(token)));
  if (row) await endSupport(row.id, 'exit');
}

/** The admin logged out of the admin app. */
export async function endSupportOf(platformSessionId: string): Promise<void> {
  const open = await db.select({ id: supportSession.id }).from(supportSession).where(and(eq(supportSession.platformSessionId, platformSessionId), isNotNull(supportSession.startedAt), isNull(supportSession.endedAt)));
  for (const s of open) await endSupport(s.id, 'admin_logout');
}

/** Writes the end of sessions that ran out while nobody was looking. */
export async function closeOldSupport(): Promise<void> {
  const old = await db.select({ id: supportSession.id }).from(supportSession).where(and(isNotNull(supportSession.startedAt), isNull(supportSession.endedAt), lte(supportSession.expiresAt, now())));
  for (const s of old) await endSupport(s.id, 'time');
}
export function startSupportJob(log: { warn: (o: object, m: string) => void }) {
  setInterval(() => void closeOldSupport().catch((err: unknown) => log.warn({ err: String(err) }, 'Support sessions not closed')), 60_000).unref();
}

/**
 * What a support session can't do: the person's own sign-in, and anything that would still give access after it ends
 * (other people's passwords, keys, webhooks, private links, connected accounts, this device's notifications).
 */
const refused: Array<[RegExp, RegExp]> = [
  [/./, /^\/api\/auth\//],
  [/POST/, /^\/api\/workspaces$/],
  [/POST/, /^\/api\/invitations\/by-token\//],
  [/POST/, /^\/api\/members\/[^/]+\/reset-password$/],
  [/POST|PUT|PATCH|DELETE/, /^\/api\/(api-keys|webhooks)(\/|$)/],
  [/POST/, /^\/api\/calendar\/feed$/],
  [/POST|DELETE/, /^\/api\/calendar\/google(\/|$)/],
  [/GET/, /^\/api\/calendar\/google\/callback$/],
  [/./, /^\/api\/push\//],
];
/** The path as the router reads it, so an odd spelling (%61pi, doubled or closing slashes) is judged the same. */
function pathOf(request: FastifyRequest): string {
  const raw = request.url.split('?')[0]!;
  try {
    return decodeURIComponent(raw).replace(/\/{2,}/g, '/').replace(/(.)\/$/, '$1');
  } catch {
    return raw;
  }
}

/** Register before the routes. */
export function supportHooks(app: FastifyInstance) {
  app.addHook('onRequest', async (request, reply) => {
    if (!cookieOf(request) || request.method === 'OPTIONS') return;
    const path = pathOf(request);
    if (/^\/api\/(platform|public|capture|support)\//.test(path) || !path.startsWith('/api/')) return;
    const session = path === '/api/auth/get-session';
    let support: Support | null;
    try {
      support = await supportOf(request);
    } catch (err) {
      // Over: whoever is really signed in on this browser is back.
      if (session) return setSupportCookie(reply, '', 0);
      throw err;
    }
    if (!support) return;
    if (session) {
      const { user: u, expiresAt, startedAt, id } = support;
      return reply.send({ session: { id, userId: u.id, expiresAt, createdAt: startedAt, updatedAt: startedAt, token: '' }, user: { ...u, emailVerified: true, createdAt: startedAt, updatedAt: startedAt } });
    }
    if (refused.some(([method, re]) => method.test(request.method) && re.test(path))) {
      throw new HttpError(403, 'support_refused', 'This can’t be done in a support session. Ask the person to do it themselves.');
    }
  });
}
