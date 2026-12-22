import { smsEnabled } from '../lib/sms.js';
import { aiEnabled } from '../lib/ai.js';
import { env } from '../env.js';
import { featuresOf } from '../lib/features.js';
import { asc, desc, eq, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { permissionCatalog } from '../access/permissions.js';
import { db } from '../db/client.js';
import { membership, platformAnnouncement, role, workspace } from '../db/schema/index.js';
import { nowMs, sqlNow } from '../lib/clock.js';
import { exitSupport, supportOf } from '../lib/support.js';
import { requireMember, requireUser } from '../lib/context.js';
import { createWorkspace } from '../lib/workspaces.js';
import { firmTypeKeys, firmTypes } from '../modules/firm-kinds.js';
import { indianStates } from '../modules/india.js';
import { emailEnabled } from '../lib/mail.js';
import { normalizePhone } from '../lib/phone.js';

export async function accountRoutes(app: FastifyInstance) {
  /** Who am I, and which workspaces can I open. */
  app.get('/api/me', async (request) => {
    const user = await requireUser(request);
    const support = await supportOf(request);
    const workspaces = await db
      .select({ id: workspace.id, name: workspace.name, roleName: role.name, status: membership.status })
      .from(membership)
      .innerJoin(workspace, eq(workspace.id, membership.workspaceId))
      .innerJoin(role, eq(role.id, membership.roleId))
      .where(eq(membership.userId, user.id))
      .orderBy(asc(membership.createdAt));
    return {
      user: { id: user.id, name: user.name, email: user.email, image: user.image ?? null },
      workspaces: workspaces.filter((w) => w.status === 'active' && (!support || w.id === support.workspaceId)),
      support: support ? { secondsLeft: Math.max(0, Math.round((support.expiresAt.getTime() - nowMs()) / 1000)) } : null,
    };
  });

  /** Exit from a support session. */
  app.post('/api/support/end', async (request, reply) => {
    await exitSupport(request, reply);
    return { ok: true };
  });

  /** The active workspace with my role and permissions. */
  app.get('/api/workspace', async (request) => {
    const ctx = await requireMember(request);
    return {
      // The PayU salt stays on the server: the app only learns whether online payment is set up.
      workspace: { ...ctx.workspace, payuSalt: undefined, payuOn: Boolean(ctx.workspace.payuKey && ctx.workspace.payuSalt) },
      role: { id: ctx.role.id, key: ctx.role.key, name: ctx.role.name, recordAccess: ctx.role.recordAccess },
      permissions: [...ctx.permissions],
      // What the firm's plan and ArchCRM's switches allow, so the app hides what isn't included.
      features: featuresOf(ctx.workspace),
    };
  });

  /** Live notices from ArchCRM for this firm (maintenance, new features). */
  app.get('/api/announcements', async (request) => {
    const ctx = await requireMember(request);
    const rows = await db
      .select({ id: platformAnnouncement.id, title: platformAnnouncement.title, body: platformAnnouncement.body, tone: platformAnnouncement.tone })
      .from(platformAnnouncement)
      .where(sql`${platformAnnouncement.startsAt} <= ${sqlNow()} and (${platformAnnouncement.endsAt} is null or ${platformAnnouncement.endsAt} > ${sqlNow()}) and (cardinality(${platformAnnouncement.workspaceIds}) = 0 or ${ctx.workspace.id} = any(${platformAnnouncement.workspaceIds}))`)
      .orderBy(desc(platformAnnouncement.startsAt))
      .limit(5);
    return { announcements: rows };
  });

  app.get('/api/meta', async () => ({ firmTypes, permissions: permissionCatalog, states: indianStates, emailEnabled: emailEnabled(), googleEnabled: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET), smsEnabled: smsEnabled(), aiEnabled: aiEnabled() }));

  const createBody = z.object({
    name: z.string().trim().min(2).max(120),
    firmType: z.enum(firmTypeKeys),
    city: z.string().trim().max(80).optional().nullable(),
    phone: z
      .string()
      .trim()
      .nullish()
      .transform((v, ctx) => {
        if (!v) return null;
        const n = normalizePhone(v);
        if (!n) {
          ctx.addIssue({ code: 'custom', message: 'Enter a valid mobile number.' });
          return z.NEVER;
        }
        return n;
      }),
  });

  /** Create a new workspace (firm). The creator becomes its owner. The sign-up mobile number becomes the firm's phone. */
  app.post('/api/workspaces', async (request, reply) => {
    const user = await requireUser(request);
    const { phone, ...body } = createBody.parse(request.body);
    const created = await createWorkspace({ userId: user.id, ...body });
    if (phone) await db.update(workspace).set({ phone }).where(eq(workspace.id, created.id));
    return reply.code(201).send({ workspace: created });
  });
}
