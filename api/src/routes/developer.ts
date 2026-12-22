// Settings > API and webhooks (Pipedrive's API token, HubSpot's private apps and webhooks, Zapier REST hooks).
import { createHmac, randomBytes } from 'node:crypto';
import { and, desc, eq, isNull } from 'drizzle-orm';
import type { FastifyBaseLogger, FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { apiKey, user, webhookSubscription } from '../db/schema/index.js';
import { now } from '../lib/clock.js';
import { assertCan, requireMember } from '../lib/context.js';
import { badRequest, notFound } from '../lib/errors.js';
import { sha256 } from '../lib/secrets.js';
import { publicUrl } from '../lib/public-url.js';

export const webhookEvents = [
  'lead.created',
  'lead.updated',
  'deal.created',
  'deal.updated',
  'deal.stage_changed',
  'deal.won',
  'contact.created',
  'contact.updated',
  'project.created',
  'project.updated',
  'task.created',
  'task.updated',
] as const;

/** Post one event to every subscription that wants it. Never fails the change that caused it. */
export async function deliverWebhooks(workspaceId: string, events: string[], payload: Record<string, unknown>, log?: FastifyBaseLogger) {
  const subs = await db.select().from(webhookSubscription).where(and(eq(webhookSubscription.workspaceId, workspaceId), eq(webhookSubscription.enabled, true)));
  for (const s of subs) {
    for (const event of events.filter((e) => s.events.includes(e))) {
      const body = JSON.stringify({ event, at: now().toISOString(), data: payload });
      let status = 0;
      try {
        const res = await fetch(s.url, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'user-agent': 'ArchCRM-Webhooks/1', 'x-archcrm-event': event, 'x-archcrm-signature': `sha256=${createHmac('sha256', s.secret).update(body).digest('hex')}` },
          body,
          signal: AbortSignal.timeout(5000),
        });
        status = res.status;
      } catch (err) {
        log?.warn({ err, url: s.url }, 'Webhook delivery failed');
      }
      const ok = status >= 200 && status < 300;
      // A Zapier hook that answers 410 Gone was turned off there: stop sending. Twenty failures in a row pause it.
      const failures = ok ? 0 : s.failures + 1;
      await db
        .update(webhookSubscription)
        .set({ lastStatus: status, lastAt: now(), failures, ...(status === 410 || failures >= 20 ? { enabled: false } : {}) })
        .where(eq(webhookSubscription.id, s.id));
      s.failures = failures;
    }
  }
}

export async function developerRoutes(app: FastifyInstance) {
  // ---------- API keys ----------
  app.get('/api/api-keys', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const rows = await db
      .select({ id: apiKey.id, name: apiKey.name, prefix: apiKey.prefix, access: apiKey.access, lastUsedAt: apiKey.lastUsedAt, createdAt: apiKey.createdAt, byName: user.name })
      .from(apiKey)
      .leftJoin(user, eq(user.id, apiKey.userId))
      .where(and(eq(apiKey.workspaceId, ctx.workspace.id), isNull(apiKey.revokedAt)))
      .orderBy(desc(apiKey.createdAt));
    return { keys: rows };
  });

  app.post('/api/api-keys', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const b = z.object({ name: z.string().trim().min(1, 'Name the key after the system that uses it.').max(80), access: z.enum(['read', 'write']).default('read') }).parse(request.body);
    const token = `ak_${randomBytes(24).toString('base64url')}`;
    const [row] = await db.insert(apiKey).values({ workspaceId: ctx.workspace.id, userId: ctx.user.id, name: b.name, access: b.access, prefix: token.slice(0, 10), hash: sha256(token) }).returning();
    // The key is shown once; only its hash is kept.
    return reply.code(201).send({ key: { id: row!.id, name: row!.name, prefix: row!.prefix, access: row!.access }, token });
  });

  app.delete<{ Params: { id: string } }>('/api/api-keys/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const id = z.uuid().safeParse(request.params.id);
    if (!id.success) throw notFound('Key');
    await db.update(apiKey).set({ revokedAt: now() }).where(and(eq(apiKey.id, id.data), eq(apiKey.workspaceId, ctx.workspace.id)));
    return { ok: true };
  });

  // ---------- Webhooks ----------
  app.get('/api/webhooks', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const rows = await db.select().from(webhookSubscription).where(eq(webhookSubscription.workspaceId, ctx.workspace.id)).orderBy(desc(webhookSubscription.createdAt));
    return { webhooks: rows.map(({ secret: _s, ...r }) => r), events: webhookEvents };
  });

  /** Subscribe (from the settings page, or a Zapier/Make REST hook with an API key). The signing secret is shown once. */
  app.post('/api/webhooks', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const b = z.object({ url: publicUrl, events: z.array(z.enum(webhookEvents)).min(1, 'Choose at least one event.').max(webhookEvents.length) }).parse(request.body);
    const count = (await db.select({ id: webhookSubscription.id }).from(webhookSubscription).where(eq(webhookSubscription.workspaceId, ctx.workspace.id))).length;
    if (count >= 50) throw badRequest('An organization can have up to 50 webhooks.');
    const secret = randomBytes(24).toString('hex');
    const [row] = await db.insert(webhookSubscription).values({ workspaceId: ctx.workspace.id, url: b.url, events: b.events, secret, createdBy: ctx.user.id }).returning();
    const { secret: _s, ...rest } = row!;
    return reply.code(201).send({ webhook: rest, secret });
  });

  app.patch<{ Params: { id: string } }>('/api/webhooks/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const id = z.uuid().safeParse(request.params.id);
    if (!id.success) throw notFound('Webhook');
    const b = z.object({ enabled: z.boolean().optional(), events: z.array(z.enum(webhookEvents)).min(1).optional() }).parse(request.body);
    const [row] = await db.update(webhookSubscription).set({ ...b, ...(b.enabled ? { failures: 0 } : {}) }).where(and(eq(webhookSubscription.id, id.data), eq(webhookSubscription.workspaceId, ctx.workspace.id))).returning();
    if (!row) throw notFound('Webhook');
    const { secret: _s, ...rest } = row;
    return { webhook: rest };
  });

  app.delete<{ Params: { id: string } }>('/api/webhooks/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const id = z.uuid().safeParse(request.params.id);
    if (!id.success) throw notFound('Webhook');
    await db.delete(webhookSubscription).where(and(eq(webhookSubscription.id, id.data), eq(webhookSubscription.workspaceId, ctx.workspace.id)));
    return { ok: true };
  });

  /** Who the key belongs to: Zapier and Make call this to test a connection. */
  app.get('/api/me/key', async (request) => {
    const ctx = await requireMember(request);
    return { firm: ctx.workspace.name, user: ctx.user.name, role: ctx.role.name };
  });
}
