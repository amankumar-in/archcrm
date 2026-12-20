import { and, count, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { notification, user } from '../db/schema/index.js';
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
