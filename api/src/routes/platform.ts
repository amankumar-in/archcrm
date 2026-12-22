import { clientIp } from '../lib/ip.js';
import { now, nowMs, sqlNow } from '../lib/clock.js';
// Platform admin API for ArchCRM staff. Separate login and session from CRM users.
import { createHash, randomBytes } from 'node:crypto';
import { and, count, desc, eq, gt, ilike, or, sql } from 'drizzle-orm';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { lead, membership, platformAdmin, platformAnnouncement, platformAudit, platformSession, role, siteEnquiry, user, workspace } from '../db/schema/index.js';
import { featureKeys, featuresOf, plans } from '../lib/features.js';

import { env } from '../env.js';
import { HttpError, notFound } from '../lib/errors.js';
import { createSupportLink, endSupportOf, startSupport } from '../lib/support.js';
import { verifyPassword } from '../lib/password.js';

const COOKIE = 'archcrm_platform';
const SESSION_HOURS = 12;
const secure = env.BETTER_AUTH_URL.startsWith('https://');

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

function readCookie(request: FastifyRequest, name: string) {
  const header = request.headers.cookie ?? '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

function setSessionCookie(reply: FastifyReply, token: string, maxAge: number) {
  const attrs = [`${COOKIE}=${token}`, 'Path=/api/platform', 'HttpOnly', 'SameSite=Lax', `Max-Age=${maxAge}`];
  if (secure) attrs.push('Secure');
  reply.header('set-cookie', attrs.join('; '));
}

async function requireAdmin(request: FastifyRequest) {
  const token = readCookie(request, COOKIE);
  if (!token) throw new HttpError(401, 'unauthenticated', 'Log in to continue.');
  const [row] = await db
    .select({ admin: platformAdmin, session: platformSession })
    .from(platformSession)
    .innerJoin(platformAdmin, eq(platformAdmin.id, platformSession.adminId))
    .where(and(eq(platformSession.tokenHash, sha256(token)), gt(platformSession.expiresAt, now())));
  if (!row) throw new HttpError(401, 'unauthenticated', 'Log in to continue.');
  return row;
}

// Failed-login limit per IP and per email, in memory (one API instance).
const failures = new Map<string, number[]>();
function checkLimit(key: string) {
  const now = nowMs();
  const recent = (failures.get(key) ?? []).filter((t) => now - t < 15 * 60 * 1000);
  failures.set(key, recent);
  if (recent.length >= 5) throw new HttpError(429, 'too_many', 'Too many failed attempts. Try again in 15 minutes.');
}
const recordFailure = (key: string) => failures.set(key, [...(failures.get(key) ?? []), nowMs()]);

export async function platformRoutes(app: FastifyInstance) {
  app.post('/api/platform/login', async (request, reply) => {
    const body = z.object({ email: z.string().trim().toLowerCase(), password: z.string() }).parse(request.body);
    const keys = [`ip:${clientIp(request)}`, `email:${body.email}`];
    keys.forEach(checkLimit);
    const [admin] = await db.select().from(platformAdmin).where(eq(platformAdmin.email, body.email));
    const ok = admin ? await verifyPassword(body.password, admin.passwordHash) : false;
    if (!admin || !ok) {
      keys.forEach(recordFailure);
      throw new HttpError(401, 'invalid_login', 'Email or password is wrong.');
    }
    const token = randomBytes(32).toString('base64url');
    await db.insert(platformSession).values({
      adminId: admin.id,
      tokenHash: sha256(token),
      expiresAt: new Date(nowMs() + SESSION_HOURS * 3600 * 1000),
      ipAddress: clientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
    await db.update(platformAdmin).set({ lastLoginAt: now() }).where(eq(platformAdmin.id, admin.id));
    setSessionCookie(reply, token, SESSION_HOURS * 3600);
    return { admin: { id: admin.id, name: admin.name, email: admin.email } };
  });

  app.post('/api/platform/logout', async (request, reply) => {
    const token = readCookie(request, COOKIE);
    if (token) {
      const [s] = await db.delete(platformSession).where(eq(platformSession.tokenHash, sha256(token))).returning();
      if (s) await endSupportOf(s.id);
    }
    setSessionCookie(reply, '', 0);
    return { ok: true };
  });

  app.get('/api/platform/me', async (request) => {
    const { admin } = await requireAdmin(request);
    return { admin: { id: admin.id, name: admin.name, email: admin.email } };
  });

  app.get('/api/platform/overview', async (request) => {
    await requireAdmin(request);
    const weekAgo = sql`${sqlNow()} - interval '7 days'`;
    const [[firms], [users], [leads], [newEnquiries], [firmsWeek], [usersWeek]] = await Promise.all([
      db.select({ value: count() }).from(workspace),
      db.select({ value: count() }).from(user),
      db.select({ value: count() }).from(lead),
      db.select({ value: count() }).from(siteEnquiry).where(and(eq(siteEnquiry.type, 'demo'), eq(siteEnquiry.status, 'new'))),
      db.select({ value: count() }).from(workspace).where(gt(workspace.createdAt, weekAgo)),
      db.select({ value: count() }).from(user).where(gt(user.createdAt, weekAgo)),
    ]);
    return {
      firms: firms?.value ?? 0,
      users: users?.value ?? 0,
      leads: leads?.value ?? 0,
      newDemoRequests: newEnquiries?.value ?? 0,
      firmsThisWeek: firmsWeek?.value ?? 0,
      usersThisWeek: usersWeek?.value ?? 0,
    };
  });

  app.get('/api/platform/firms', async (request) => {
    await requireAdmin(request);
    const { q } = z.object({ q: z.string().trim().max(100).optional() }).parse(request.query);
    const firms = await db
      .select({
        id: workspace.id,
        name: workspace.name,
        firmType: workspace.firmType,
        city: workspace.city,
        createdAt: workspace.createdAt,
        // Correlated subqueries refer to the outer row as "workspace"."id" explicitly;
        // an interpolated column would render unqualified and bind to the inner table.
        users: sql<number>`(select count(*)::int from membership m where m.workspace_id = "workspace"."id" and m.status = 'active')`,
        leads: sql<number>`(select count(*)::int from lead l where l.workspace_id = "workspace"."id")`,
        owner: sql<string | null>`(select u.email from membership m join role r on r.id = m.role_id join "user" u on u.id = m.user_id where m.workspace_id = "workspace"."id" and r.key = 'owner' order by m.created_at limit 1)`,
      })
      .from(workspace)
      .where(q ? or(ilike(workspace.name, `%${q}%`), ilike(workspace.city, `%${q}%`)) : undefined)
      .orderBy(desc(workspace.createdAt))
      .limit(200);
    return { firms };
  });

  app.get<{ Params: { id: string } }>('/api/platform/firms/:id', async (request) => {
    await requireAdmin(request);
    const id = z.uuid().safeParse(request.params.id);
    if (!id.success) throw notFound('Firm');
    const [firm] = await db.select().from(workspace).where(eq(workspace.id, id.data));
    if (!firm) throw notFound('Firm');
    const [members, [leads]] = await Promise.all([
      db
        .select({ userId: user.id, name: user.name, email: user.email, role: role.name, status: membership.status, joinedAt: membership.createdAt })
        .from(membership)
        .innerJoin(user, eq(user.id, membership.userId))
        .innerJoin(role, eq(role.id, membership.roleId))
        .where(eq(membership.workspaceId, firm.id))
        .orderBy(membership.createdAt),
      db.select({ value: count() }).from(lead).where(eq(lead.workspaceId, firm.id)),
    ]);
    return { firm: { ...firm, payuSalt: undefined }, members, leads: leads?.value ?? 0, features: featuresOf(firm) };
  });

  app.get('/api/platform/users', async (request) => {
    await requireAdmin(request);
    const { q } = z.object({ q: z.string().trim().max(100).optional() }).parse(request.query);
    const users = await db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
        firms: sql<string | null>`(select string_agg(w.name, ', ' order by w.name) from membership m join workspace w on w.id = m.workspace_id where m.user_id = "user"."id")`,
        lastActiveAt: sql<string | null>`(select max(s.updated_at) from session s where s.user_id = "user"."id")`,
      })
      .from(user)
      .where(q ? or(ilike(user.name, `%${q}%`), ilike(user.email, `%${q}%`)) : undefined)
      .orderBy(desc(user.createdAt))
      .limit(200);
    return { users };
  });

  app.get('/api/platform/enquiries', async (request) => {
    await requireAdmin(request);
    const { type, status } = z
      .object({ type: z.enum(['demo', 'newsletter']).optional(), status: z.enum(['new', 'contacted', 'closed']).optional() })
      .parse(request.query);
    const filters = [type ? eq(siteEnquiry.type, type) : undefined, status ? eq(siteEnquiry.status, status) : undefined];
    const enquiries = await db
      .select()
      .from(siteEnquiry)
      .where(and(...filters))
      .orderBy(desc(siteEnquiry.createdAt))
      .limit(300);
    return { enquiries };
  });

  app.patch<{ Params: { id: string } }>('/api/platform/enquiries/:id', async (request) => {
    await requireAdmin(request);
    const id = z.uuid().parse(request.params.id);
    const { status } = z.object({ status: z.enum(['new', 'contacted', 'closed']) }).parse(request.body);
    const [updated] = await db.update(siteEnquiry).set({ status }).where(eq(siteEnquiry.id, id)).returning();
    if (!updated) throw notFound('Enquiry');
    return { enquiry: updated };
  });

  app.get('/api/platform/admins', async (request) => {
    await requireAdmin(request);
    const admins = await db
      .select({ id: platformAdmin.id, name: platformAdmin.name, email: platformAdmin.email, lastLoginAt: platformAdmin.lastLoginAt, createdAt: platformAdmin.createdAt })
      .from(platformAdmin)
      .orderBy(platformAdmin.createdAt);
    return { admins };
  });

  // ---- Actions on a firm (plan section 5: super-admin). Every change is written to the platform audit log. ----
  const audit = (admin: { id: string; email: string }, action: string, workspaceId: string | null, detail: Record<string, unknown> = {}) =>
    db.insert(platformAudit).values({ adminId: admin.id, adminEmail: admin.email, action, workspaceId, detail });
  const firmId = (id: string) => {
    const r = z.uuid().safeParse(id);
    if (!r.success) throw notFound('Firm');
    return r.data;
  };

  /** Plan, seats, trial end and feature switches for one firm. */
  app.patch<{ Params: { id: string } }>('/api/platform/firms/:id', async (request) => {
    const { admin } = await requireAdmin(request);
    const id = firmId(request.params.id);
    const b = z
      .object({
        plan: z.enum(plans).optional(),
        seats: z.number().int().min(1).max(10_000).nullish(),
        trialEndsAt: z.iso.datetime().nullish(),
        features: z.partialRecord(z.enum(featureKeys), z.boolean().nullable()).optional(),
      })
      .parse(request.body);
    const [firm] = await db.select().from(workspace).where(eq(workspace.id, id));
    if (!firm) throw notFound('Firm');
    const features = b.features ? Object.fromEntries(Object.entries({ ...firm.features, ...b.features }).filter(([, v]) => v !== null)) as Record<string, boolean> : undefined;
    const [row] = await db
      .update(workspace)
      .set({
        ...(b.plan ? { plan: b.plan } : {}),
        ...(b.seats !== undefined ? { seats: b.seats ?? null } : {}),
        ...(b.trialEndsAt !== undefined ? { trialEndsAt: b.trialEndsAt ? new Date(b.trialEndsAt) : null } : {}),
        ...(features ? { features } : {}),
      })
      .where(eq(workspace.id, id))
      .returning();
    await audit(admin, 'firm.updated', id, b as Record<string, unknown>);
    return { firm: { ...row, payuSalt: undefined }, features: featuresOf(row!) };
  });

  app.post<{ Params: { id: string } }>('/api/platform/firms/:id/suspend', async (request) => {
    const { admin } = await requireAdmin(request);
    const id = firmId(request.params.id);
    const b = z.object({ reason: z.string().trim().min(3, 'Say why the firm is paused.').max(500) }).parse(request.body);
    const [row] = await db.update(workspace).set({ suspendedAt: now(), suspendReason: b.reason }).where(eq(workspace.id, id)).returning();
    if (!row) throw notFound('Firm');
    await audit(admin, 'firm.suspended', id, { reason: b.reason });
    return { firm: { ...row, payuSalt: undefined } };
  });

  app.post<{ Params: { id: string } }>('/api/platform/firms/:id/reinstate', async (request) => {
    const { admin } = await requireAdmin(request);
    const id = firmId(request.params.id);
    const [row] = await db.update(workspace).set({ suspendedAt: null, suspendReason: null }).where(eq(workspace.id, id)).returning();
    if (!row) throw notFound('Firm');
    await audit(admin, 'firm.reinstated', id);
    return { firm: { ...row, payuSalt: undefined } };
  });

  /** "Log in as": a one-time link that opens the CRM as this member. */
  app.post<{ Params: { id: string } }>('/api/platform/firms/:id/login-as', async (request, reply) => {
    const { admin, session } = await requireAdmin(request);
    const b = z.object({ userId: z.string().min(1).max(64), reason: z.string().trim().min(3, 'Say why you need to log in as them.').max(300) }).parse(request.body);
    return reply.code(201).send({ url: await createSupportLink(admin, session.id, firmId(request.params.id), b.userId, b.reason) });
  });
  /** The CRM page behind that link. It is on this path so the admin's own login comes with the request. */
  app.post('/api/platform/support/start', async (request, reply) => {
    const { session } = await requireAdmin(request);
    const { token } = z.object({ token: z.string().min(20).max(100) }).parse(request.body);
    const started = await startSupport(token, session.id, reply, clientIp(request));
    return { ...started, adminUrl: env.ADMIN_ORIGIN ? `${env.ADMIN_ORIGIN}/firms/${started.workspaceId}` : null };
  });

  app.get('/api/platform/audit', async (request) => {
    await requireAdmin(request);
    const { workspaceId } = z.object({ workspaceId: z.uuid().optional() }).parse(request.query);
    const rows = await db.select().from(platformAudit).where(workspaceId ? eq(platformAudit.workspaceId, workspaceId) : undefined).orderBy(desc(platformAudit.createdAt)).limit(300);
    return { audit: rows };
  });

  // ---- Announcements to firms ----
  app.get('/api/platform/announcements', async (request) => {
    await requireAdmin(request);
    return { announcements: await db.select().from(platformAnnouncement).orderBy(desc(platformAnnouncement.createdAt)).limit(200) };
  });
  const announcementBody = z.object({
    title: z.string().trim().min(3, 'Write a title.').max(140),
    body: z.string().trim().max(1000).nullish(),
    tone: z.enum(['info', 'warning', 'success']).default('info'),
    workspaceIds: z.array(z.uuid()).max(500).default([]),
    startsAt: z.iso.datetime().nullish(),
    endsAt: z.iso.datetime().nullish(),
  });
  app.post('/api/platform/announcements', async (request, reply) => {
    const { admin } = await requireAdmin(request);
    const b = announcementBody.parse(request.body);
    const [row] = await db
      .insert(platformAnnouncement)
      .values({ title: b.title, body: b.body ?? null, tone: b.tone, workspaceIds: b.workspaceIds, startsAt: b.startsAt ? new Date(b.startsAt) : now(), endsAt: b.endsAt ? new Date(b.endsAt) : null, createdBy: admin.id })
      .returning();
    await audit(admin, 'announcement.created', null, { id: row!.id, title: b.title });
    return reply.code(201).send({ announcement: row });
  });
  app.post<{ Params: { id: string } }>('/api/platform/announcements/:id/end', async (request) => {
    const { admin } = await requireAdmin(request);
    const id = z.uuid().parse(request.params.id);
    const [row] = await db.update(platformAnnouncement).set({ endsAt: now() }).where(eq(platformAnnouncement.id, id)).returning();
    if (!row) throw notFound('Announcement');
    await audit(admin, 'announcement.ended', null, { id });
    return { announcement: row };
  });
}
