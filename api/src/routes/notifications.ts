import { and, count, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { membership, notification, pushSubscription, user } from '../db/schema/index.js';
import { channelOn, notifyCategories, pushConfigured } from '../lib/notify.js';
import { env } from '../env.js';
import { emailEnabled } from '../lib/mail.js';
import { requireMember } from '../lib/context.js';
import { now } from '../lib/clock.js';

export async function notificationRoutes(app: FastifyInstance) {
  /** The bell: newest first, with the unread count; Direct or Watching, and optionally only unread. */
  app.get('/api/notifications', async (request) => {
    const ctx = await requireMember(request);
    const q = z.object({ channel: z.enum(['direct', 'watching', 'all']).default('all'), unread: z.coerce.boolean().default(false), since: z.coerce.date().optional() }).parse(request.query);
    const mine = and(eq(notification.workspaceId, ctx.workspace.id), eq(notification.userId, ctx.user.id));
    const rows = await db
      .select({
        id: notification.id,
        kind: notification.kind,
        channel: notification.channel,
        action: notification.action,
        recordType: notification.recordType,
        recordLabel: notification.recordLabel,
        link: notification.link,
        snippet: notification.snippet,
        readAt: notification.readAt,
        createdAt: notification.createdAt,
        actorName: user.name,
      })
      .from(notification)
      .leftJoin(user, eq(user.id, notification.actorId))
      .where(and(mine, q.channel === 'all' ? undefined : eq(notification.channel, q.channel), q.unread ? isNull(notification.readAt) : undefined))
      .orderBy(desc(notification.createdAt))
      .limit(60);
    const counts = await db
      .select({ channel: notification.channel, n: count() })
      .from(notification)
      .where(and(mine, isNull(notification.readAt)))
      .groupBy(notification.channel);
    // New since the person last opened the bell: the badge, which clears on opening as Jira's does.
    const [fresh] = await db
      .select({ n: count() })
      .from(notification)
      .where(and(mine, isNull(notification.readAt), q.since ? sql`${notification.createdAt} > ${q.since.toISOString()}` : undefined));
    const unread = Object.fromEntries(counts.map((c) => [c.channel, c.n]));
    return { notifications: rows, unread: { direct: unread.direct ?? 0, watching: unread.watching ?? 0, total: counts.reduce((a, c) => a + c.n, 0), fresh: fresh?.n ?? 0 } };
  });

  /** Which notifications the person gets, by category. */
  app.get('/api/notifications/settings', async (request) => {
    const ctx = await requireMember(request);
    const [m] = await db.select({ prefs: membership.notifyPrefs }).from(membership).where(and(eq(membership.workspaceId, ctx.workspace.id), eq(membership.userId, ctx.user.id)));
    return { settings: settingsOf(m?.prefs), channels: { push: pushConfigured(), email: emailEnabled() }, vapidKey: env.VAPID_PUBLIC_KEY ?? null };
  });

  app.put('/api/notifications/settings', async (request) => {
    const ctx = await requireMember(request);
    const keys = notifyCategories.flatMap((c) => [c, `${c}:push`, `${c}:email`]);
    const body = z.object(Object.fromEntries(keys.map((k) => [k, z.boolean()])) as Record<string, z.ZodBoolean>).partial().parse(request.body);
    const [m] = await db.select({ prefs: membership.notifyPrefs }).from(membership).where(and(eq(membership.workspaceId, ctx.workspace.id), eq(membership.userId, ctx.user.id)));
    const prefs = { ...(m?.prefs ?? {}), ...body } as Record<string, boolean>;
    await db.update(membership).set({ notifyPrefs: prefs }).where(and(eq(membership.workspaceId, ctx.workspace.id), eq(membership.userId, ctx.user.id)));
    return { settings: settingsOf(prefs), channels: { push: pushConfigured(), email: emailEnabled() }, vapidKey: env.VAPID_PUBLIC_KEY ?? null };
  });

  /** This browser or phone wants push notifications. */
  app.post('/api/push/subscribe', async (request) => {
    const ctx = await requireMember(request);
    const b = z.object({ endpoint: z.string().url().max(1000), keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }) }).parse(request.body);
    await db
      .insert(pushSubscription)
      .values({ userId: ctx.user.id, endpoint: b.endpoint, p256dh: b.keys.p256dh, auth: b.keys.auth, userAgent: String(request.headers['user-agent'] ?? '').slice(0, 300) })
      .onConflictDoUpdate({ target: pushSubscription.endpoint, set: { userId: ctx.user.id, p256dh: b.keys.p256dh, auth: b.keys.auth } });
    return { ok: true };
  });
  app.post('/api/push/unsubscribe', async (request) => {
    const ctx = await requireMember(request);
    const b = z.object({ endpoint: z.string().max(1000) }).parse(request.body);
    await db.delete(pushSubscription).where(and(eq(pushSubscription.endpoint, b.endpoint), eq(pushSubscription.userId, ctx.user.id)));
    return { ok: true };
  });

  /** Mark some (ids) or all as read, or one back to unread. */
  app.post('/api/notifications/read', async (request) => {
    const ctx = await requireMember(request);
    const body = z.object({ ids: z.array(z.uuid()).max(200).optional(), all: z.boolean().optional(), unread: z.boolean().optional() }).parse(request.body);
    const mine = and(eq(notification.workspaceId, ctx.workspace.id), eq(notification.userId, ctx.user.id));
    const which = body.all ? mine : body.ids?.length ? and(mine, inArray(notification.id, body.ids)) : sql`false`;
    await db.update(notification).set({ readAt: body.unread ? null : now() }).where(which);
    return { ok: true };
  });
}

/** Every category with its three channels, defaults filled in. */
function settingsOf(prefs: Record<string, boolean> | null | undefined) {
  return Object.fromEntries(notifyCategories.map((c) => [c, { bell: channelOn(prefs, c, 'bell'), push: channelOn(prefs, c, 'push'), email: channelOn(prefs, c, 'email') }]));
}
