import { and, eq, inArray } from 'drizzle-orm';
import { db } from '../db/client.js';
import { membership, notification } from '../db/schema/index.js';

/** Settings categories people can turn off, and the notice kinds in each. */
export const notifyCategories = ['assignments', 'mentions', 'comments', 'moves', 'quotations', 'payments', 'enquiries', 'following'] as const;
export function categoryOf(kind: string): (typeof notifyCategories)[number] {
  if (kind === 'assigned') return 'assignments';
  if (kind === 'mentioned') return 'mentions';
  if (kind === 'comment' || kind === 'commented') return 'comments';
  if (kind === 'accepted' || kind === 'rejected') return 'quotations';
  if (kind === 'payment') return 'payments';
  if (kind === 'new_lead') return 'enquiries';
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
    to = to.filter((u) => prefs.find((p) => p.userId === u)?.prefs?.[category] !== false);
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
