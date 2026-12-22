import { and, count, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { membership, notification, pushSubscription, user } from '../db/schema/index.js';
import { channelOn, notifyCategories, pushConfigured } from '../lib/notify.js';
import { env } from '../env.js';
import { emailEnabled } from '../lib/mail.js';
import { clientUpdates } from '../lib/client-updates.js';
import { requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, HttpError } from '../lib/errors.js';
import { normalizePhone } from '../lib/phone.js';
import { sendTeamMessage, teamTemplate } from '../lib/team-whatsapp.js';
import { waAccount } from '../lib/whatsapp.js';
import { rateLimit } from './public.js';
import { now } from '../lib/clock.js';

export async function notificationRoutes(app: FastifyInstance) {
  /**
   * The bell: newest first, one list. What came from a client carries `fromClient`, and while its next step is still
   * to be done, `step` says which one, so it can be pressed from the list.
   */
  app.get('/api/notifications', async (request) => {
    const ctx = await requireMember(request);
    const q = z.object({ unread: z.coerce.boolean().default(false), since: z.coerce.date().optional() }).parse(request.query);
    const mine = and(eq(notification.workspaceId, ctx.workspace.id), eq(notification.userId, ctx.user.id));
    const rows = await db
      .select({
        id: notification.id,
        kind: notification.kind,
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
      .where(and(mine, q.unread ? isNull(notification.readAt) : undefined))
      .orderBy(desc(notification.createdAt))
      .limit(60);
    const steps = new Map((await clientUpdates(ctx)).filter((u) => u.kind !== 'news').map((u) => [u.href, u]));
    const list = rows.map((n) => {
      const fromClient = !n.actorName && ['accepted', 'rejected', 'comment', 'mention', 'payment', 'whatsapp', 'social'].includes(n.kind) && n.recordType !== 'purchase order';
      const u = fromClient && ['accepted', 'rejected', 'comment'].includes(n.kind) ? steps.get(n.link) : undefined;
      return { ...n, fromClient, step: u ? { kind: u.kind, quotationId: u.quotationId, leadId: u.leadId } : null };
    });
    const [unread] = await db.select({ n: count() }).from(notification).where(and(mine, isNull(notification.readAt)));
    // New since the person last opened the bell: the badge, which clears on opening as Jira's does.
    const [fresh] = await db
      .select({ n: count() })
      .from(notification)
      .where(and(mine, isNull(notification.readAt), q.since ? sql`${notification.createdAt} > ${q.since.toISOString()}` : undefined));
    return { notifications: list, unread: { total: unread?.n ?? 0, fresh: fresh?.n ?? 0 } };
  });

  /** Which notifications the person gets, by category, and their WhatsApp number for them. */
  const settingsFor = async (ctx: WorkspaceContext) => {
    const [m] = await db.select({ prefs: membership.notifyPrefs, phone: membership.alertPhone }).from(membership).where(and(eq(membership.workspaceId, ctx.workspace.id), eq(membership.userId, ctx.user.id)));
    const firmOn = ctx.workspace.teamWhatsapp.on && Boolean(await waAccount(ctx.workspace.id));
    return {
      settings: settingsOf(m?.prefs),
      channels: { push: pushConfigured(), email: emailEnabled(), whatsapp: firmOn },
      whatsapp: { on: m?.prefs?.whatsapp === true, phone: m?.phone ?? null },
      vapidKey: env.VAPID_PUBLIC_KEY ?? null,
    };
  };
  app.get('/api/notifications/settings', async (request) => settingsFor(await requireMember(request)));

  app.put('/api/notifications/settings', async (request) => {
    const ctx = await requireMember(request);
    const keys = ['whatsapp', ...notifyCategories.flatMap((c) => [c, `${c}:push`, `${c}:email`, `${c}:whatsapp`])];
    const body = z.object(Object.fromEntries(keys.map((k) => [k, z.boolean()])) as Record<string, z.ZodBoolean>).partial().parse(request.body);
    const { alertPhone } = z.object({ alertPhone: z.string().trim().max(20).nullish() }).parse(request.body);
    // The firm's notifications must not go on to a support person's phone after the session ends.
    if (ctx.support && (alertPhone !== undefined || body.whatsapp)) throw new HttpError(403, 'support_refused', 'This can’t be done in a support session. Ask the person to do it themselves.');
    const mine = and(eq(membership.workspaceId, ctx.workspace.id), eq(membership.userId, ctx.user.id));
    const phone = alertPhone ? normalizePhone(alertPhone) : null;
    if (alertPhone && !phone) throw badRequest('Enter a valid mobile number, for example 98765 43210.');
    const [m] = await db.select({ prefs: membership.notifyPrefs, phone: membership.alertPhone }).from(membership).where(mine);
    const nextPhone = alertPhone === undefined ? m?.phone : phone;
    if (body.whatsapp && !nextPhone) throw badRequest('Enter your WhatsApp number first.');
    const prefs = { ...(m?.prefs ?? {}), ...body } as Record<string, boolean>;
    if (!nextPhone) prefs.whatsapp = false;
    await db.update(membership).set({ notifyPrefs: prefs, alertPhone: nextPhone ?? null }).where(mine);
    return settingsFor(ctx);
  });

  /** A real notification to the person's own WhatsApp, to see that it arrives. */
  app.post('/api/notifications/whatsapp-test', async (request) => {
    const ctx = await requireMember(request);
    rateLimit(`wa-test:${ctx.user.id}`, 5);
    const [m] = await db.select({ phone: membership.alertPhone }).from(membership).where(and(eq(membership.workspaceId, ctx.workspace.id), eq(membership.userId, ctx.user.id)));
    const acc = await waAccount(ctx.workspace.id);
    if (!acc || !ctx.workspace.teamWhatsapp.on) throw badRequest('WhatsApp notifications are not on for your organization.');
    if (!m?.phone) throw badRequest('Enter your WhatsApp number first.');
    if ((await teamTemplate(acc, true)).state !== 'approved') throw badRequest('WhatsApp has not approved the message yet.');
    await sendTeamMessage(acc, { name: ctx.user.name, phone: m.phone }, { recordLabel: 'Test notification', action: 'WhatsApp notifications are working', link: '/app/settings/notifications' });
    return { ok: true, phone: m.phone };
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

/** Every category with its four channels, defaults filled in. */
function settingsOf(prefs: Record<string, boolean> | null | undefined) {
  return Object.fromEntries(notifyCategories.map((c) => [c, { bell: channelOn(prefs, c, 'bell'), push: channelOn(prefs, c, 'push'), email: channelOn(prefs, c, 'email'), whatsapp: channelOn(prefs, c, 'whatsapp') }]));
}
