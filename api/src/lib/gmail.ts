import { and, eq, sql } from 'drizzle-orm';
import type { FastifyBaseLogger } from 'fastify';
import { db } from '../db/client.js';
import { gmailLog, googleCalendarLink } from '../db/schema/index.js';
import { now } from './clock.js';
import { google } from './google-calendar.js';

/**
 * Gmail logging (HubSpot's and Pipedrive's inbox sync): e-mails a person sends to or gets from the firm's leads and
 * contacts are logged on those records' timelines (subject and the first lines), each once. Mail with anyone else stays
 * private. Pulled every few minutes with Gmail's history, so only new mail is read.
 */

const GMAIL = 'https://gmail.googleapis.com/gmail/v1/users/me';
type Link = typeof googleCalendarLink.$inferSelect;
type Header = { name: string; value: string };
type Message = { id: string; threadId: string; historyId?: string; snippet?: string; internalDate?: string; payload?: { headers?: Header[] } };

/** Every e-mail address in a header like `"Neha" <neha@x.com>, ravi@y.in`. */
export function addresses(value: string | undefined): string[] {
  if (!value) return [];
  return [...value.matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g)].map((m) => m[0].toLowerCase());
}

const header = (m: Message, name: string) => m.payload?.headers?.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value;

/** Log one message on the leads and contacts it was with. Returns how many records it went on. */
export async function logMessage(link: Link, m: Message): Promise<number> {
  const mine = (link.googleEmail ?? '').toLowerCase();
  const from = addresses(header(m, 'From'));
  const to = [...addresses(header(m, 'To')), ...addresses(header(m, 'Cc'))];
  const outgoing = from.includes(mine);
  const others = [...new Set((outgoing ? to : from).filter((a) => a !== mine))];
  if (!others.length) return 0;
  const [claimed] = await db.insert(gmailLog).values({ workspaceId: link.workspaceId, userId: link.userId, messageId: m.id }).onConflictDoNothing().returning({ id: gmailLog.id });
  if (!claimed) return 0;
  const list = sql.join(others.map((a) => sql`${a}`), sql`, `);
  const leads = (await db.execute(sql`select id from lead where workspace_id = ${link.workspaceId} and archived_at is null and lower(email) in (${list})`)).rows as Array<{ id: string }>;
  const contacts = (await db.execute(sql`select id from contact where workspace_id = ${link.workspaceId} and archived_at is null and lower(email) in (${list})`)).rows as Array<{ id: string }>;
  if (!leads.length && !contacts.length) return 0;
  const subject = (header(m, 'Subject') ?? '(No subject)').slice(0, 200);
  const body = `${outgoing ? 'Sent' : 'Received'}: ${subject}\n\n${(m.snippet ?? '').replace(/&#39;/g, '’').replace(/&quot;/g, '"').replace(/&amp;/g, '&').slice(0, 500)}`;
  const at = m.internalDate ? new Date(Number(m.internalDate)) : now();
  for (const l of leads) await db.execute(sql`insert into lead_activity (workspace_id, lead_id, type, body, created_by, created_at) values (${link.workspaceId}, ${l.id}, 'email', ${body}, ${link.userId}, ${at})`);
  for (const c of contacts) await db.execute(sql`insert into contact_activity (workspace_id, contact_id, type, body, created_by, created_at) values (${link.workspaceId}, ${c.id}, 'email', ${body}, ${link.userId}, ${at})`);
  return leads.length + contacts.length;
}

/** Pull new mail for one person and log what was with the firm's leads and contacts. */
export async function syncGmail(link: Link, log?: FastifyBaseLogger) {
  if (!link.gmail) return 0;
  let logged = 0;
  const fetchOne = (id: string) => google<Message>(link, `/messages/${id}?format=metadata&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Cc&metadataHeaders=Subject`, {}, GMAIL);
  try {
    let ids: string[] = [];
    let latest: string | null = null;
    if (!link.gmailHistoryId) {
      // First pull: the last week's mail.
      const res = await google<{ messages?: Array<{ id: string }> }>(link, '/messages?maxResults=200&q=newer_than:7d', {}, GMAIL);
      ids = (res?.messages ?? []).map((x) => x.id);
      latest = (await google<{ historyId: string }>(link, '/profile', {}, GMAIL))?.historyId ?? null;
    } else {
      let page: string | undefined;
      for (let i = 0; i < 10; i++) {
        const q = new URLSearchParams({ startHistoryId: link.gmailHistoryId, historyTypes: 'messageAdded', maxResults: '500' });
        if (page) q.set('pageToken', page);
        const res = await google<{ history?: Array<{ messagesAdded?: Array<{ message: { id: string } }> }>; historyId?: string; nextPageToken?: string }>(link, `/history?${q}`, {}, GMAIL);
        if (!res) {
          // History too old: start again from the last week.
          await db.update(googleCalendarLink).set({ gmailHistoryId: null }).where(eq(googleCalendarLink.id, link.id));
          return 0;
        }
        for (const h of res.history ?? []) for (const a of h.messagesAdded ?? []) ids.push(a.message.id);
        latest = res.historyId ?? latest;
        if (!res.nextPageToken) break;
        page = res.nextPageToken;
      }
    }
    for (const id of [...new Set(ids)]) {
      const m = await fetchOne(id);
      if (m) logged += await logMessage(link, m);
    }
    await db.update(googleCalendarLink).set({ gmailHistoryId: latest ?? link.gmailHistoryId, gmailSyncedAt: now(), lastError: null }).where(eq(googleCalendarLink.id, link.id));
  } catch (err) {
    await db.update(googleCalendarLink).set({ lastError: `Gmail: ${String((err as Error).message ?? err).slice(0, 280)}` }).where(eq(googleCalendarLink.id, link.id));
    log?.warn({ err }, 'Gmail sync failed');
  }
  return logged;
}

export async function syncAllGmail(log?: FastifyBaseLogger) {
  const links = await db.select().from(googleCalendarLink).where(and(eq(googleCalendarLink.gmail, true)));
  for (const l of links) await syncGmail(l, log);
}

export function startGmailJob(log: FastifyBaseLogger) {
  const timer = setInterval(() => void syncAllGmail(log).catch((err) => log.warn({ err }, 'Gmail job failed')), 5 * 60 * 1000);
  timer.unref();
}
