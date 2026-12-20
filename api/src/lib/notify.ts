import { db } from '../db/client.js';
import { notification } from '../db/schema/index.js';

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
  const to = [...new Set(recipients.filter((r): r is string => Boolean(r) && r !== notice.actorId))];
  if (!to.length) return;
  try {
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
