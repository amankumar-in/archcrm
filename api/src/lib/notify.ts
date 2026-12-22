import { and, eq, inArray } from 'drizzle-orm';
import webpush from 'web-push';
import { db } from '../db/client.js';
import { membership, notification, pushSubscription, user, workspace } from '../db/schema/index.js';
import { env } from '../env.js';
import { emailEnabled, sendMail, simpleEmail } from './mail.js';
import { teamWhatsApp } from './team-whatsapp.js';

/** Settings categories people can turn off, and the notice kinds in each. */
export const notifyCategories = ['assignments', 'mentions', 'comments', 'moves', 'quotations', 'payments', 'enquiries', 'following'] as const;
/** Where each kind of notice goes (HubSpot's channels): the bell always; push, e-mail and WhatsApp per person and category. */
export type Channel = 'bell' | 'push' | 'email' | 'whatsapp';
/** E-mail is on by default only for what needs a person's action. */
const emailByDefault = new Set(['assignments', 'mentions', 'payments', 'enquiries']);
/** WhatsApp is off until the person turns it on (the "whatsapp" key); then these kinds start on. */
const whatsappByDefault = new Set(['assignments', 'payments', 'enquiries']);
export const channelOn = (prefs: Record<string, boolean> | null | undefined, category: string, channel: Channel) => {
  const v = prefs?.[channel === 'bell' ? category : `${category}:${channel}`];
  return v ?? (channel === 'email' ? emailByDefault.has(category) : channel === 'whatsapp' ? whatsappByDefault.has(category) : true);
};
export const pushConfigured = () => Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY);
if (pushConfigured()) webpush.setVapidDetails(env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY!, env.VAPID_PRIVATE_KEY!);

export function categoryOf(kind: string): (typeof notifyCategories)[number] {
  if (kind === 'assigned' || kind === 'due' || kind === 'due_digest') return 'assignments';
  if (kind === 'mentioned') return 'mentions';
  if (kind === 'comment' || kind === 'commented') return 'comments';
  if (kind === 'accepted' || kind === 'rejected') return 'quotations';
  if (kind === 'payment') return 'payments';
  if (kind === 'new_lead' || kind === 'whatsapp' || kind === 'social') return 'enquiries';
  if (kind === 'activity') return 'following';
  return 'moves';
}

export interface Notice {
  workspaceId: string;
  actorId: string | null;
  kind: string;
  action: string;
  recordType: string;
  recordLabel: string;
  link: string;
  snippet?: string | null;
  channel?: 'direct' | 'watching';
}

/**
 * Tell people about something that happened (Jira and HubSpot notifications). The person who did it is never told,
 * and each person is told once. Failures never block the action itself.
 */
export async function notify(recipients: Array<string | null | undefined>, notice: Notice) {
  let to = [...new Set(recipients.filter((r): r is string => Boolean(r) && r !== notice.actorId))];
  if (!to.length) return;
  try {
    // Leave out people who turned this kind of notification off.
    const category = categoryOf(notice.kind);
    const prefs = await db.select({ userId: membership.userId, prefs: membership.notifyPrefs }).from(membership).where(and(eq(membership.workspaceId, notice.workspaceId), inArray(membership.userId, to)));
    const prefsOf = (u: string) => prefs.find((p) => p.userId === u)?.prefs;
    // Push and e-mail go out on their own; the bell list is written below.
    void deliver(to, notice, category, prefsOf);
    to = to.filter((u) => channelOn(prefsOf(u), category, 'bell'));
    if (!to.length) return;
    await db.insert(notification).values(
      to.map((userId) => ({
        workspaceId: notice.workspaceId,
        userId,
        actorId: notice.actorId,
        channel: notice.channel ?? 'direct',
        kind: notice.kind,
        action: notice.action,
        recordType: notice.recordType,
        recordLabel: notice.recordLabel.slice(0, 200),
        link: notice.link,
        snippet: notice.snippet ? notice.snippet.slice(0, 280) : null,
      })),
    );
  } catch {
    // A notification is a courtesy; the change it reports has already been saved.
  }
}

const appUrl = () => (env.WEB_ORIGINS[0] ?? env.BETTER_AUTH_URL).replace(/\/$/, '');

/** Push to the person's phones and browsers, and e-mail, as each person chose for this category. */
async function deliver(to: string[], notice: Notice, category: string, prefsOf: (u: string) => Record<string, boolean> | undefined) {
  try {
    const title = notice.recordLabel;
    const body = `${notice.action}${notice.snippet ? `: ${notice.snippet}` : ''}`.slice(0, 200);
    const pushTo = pushConfigured() ? to.filter((u) => channelOn(prefsOf(u), category, 'push')) : [];
    if (pushTo.length) {
      const subs = await db.select().from(pushSubscription).where(inArray(pushSubscription.userId, pushTo));
      await Promise.all(
        subs.map((sub) =>
          webpush
            .sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify({ title, body, url: notice.link }), { TTL: 24 * 3600 })
            .catch(async (e: { statusCode?: number }) => {
              // The browser dropped the subscription: forget it.
              if (e.statusCode === 404 || e.statusCode === 410) await db.delete(pushSubscription).where(eq(pushSubscription.id, sub.id));
            }),
        ),
      );
    }
    const mailTo = emailEnabled() ? to.filter((u) => channelOn(prefsOf(u), category, 'email')) : [];
    if (mailTo.length) {
      const [firm] = await db.select({ name: workspace.name }).from(workspace).where(eq(workspace.id, notice.workspaceId));
      const people = await db.select({ email: user.email, name: user.name }).from(user).where(inArray(user.id, mailTo));
      for (const p of people) {
        const { text, html } = simpleEmail({ greeting: `Hello ${p.name},`, body: `${title}: ${body}`, action: 'Open in ArchCRM', url: `${appUrl()}${notice.link}`, footer: `${firm?.name ?? 'ArchCRM'} · Change what you get in Settings > Notifications` });
        await sendMail({ to: p.email, subject: `${title}: ${notice.action}`.slice(0, 140), text, html }).catch(() => undefined);
      }
    }
    const waTo = to.filter((u) => prefsOf(u)?.whatsapp === true && channelOn(prefsOf(u), category, 'whatsapp'));
    if (waTo.length) await teamWhatsApp(waTo, notice);
  } catch {
    // Push, e-mail and WhatsApp are extras; the bell already has the notice.
  }
}
