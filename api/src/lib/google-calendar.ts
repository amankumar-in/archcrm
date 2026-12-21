import { createHmac, timingSafeEqual } from 'node:crypto';
import { and, eq, isNotNull } from 'drizzle-orm';
import type { FastifyBaseLogger } from 'fastify';
import { db } from '../db/client.js';
import { calendarEvent, googleCalendarLink } from '../db/schema/calendar.js';
import { env } from '../env.js';
import { now } from './clock.js';

/**
 * Two-way Google Calendar sync, the way Pipedrive and HubSpot do it: each person connects their own Google
 * Calendar. Meetings they organise in ArchCRM go to Google; meetings they add, move or cancel in Google come back
 * (pulled every few minutes with Google's sync token, so only changes travel).
 */

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const API = 'https://www.googleapis.com/calendar/v3';
const SCOPES = ['openid', 'email', 'https://www.googleapis.com/auth/calendar.events'];

type Link = typeof googleCalendarLink.$inferSelect;
type Event = typeof calendarEvent.$inferSelect;

export function googleConfigured(): boolean {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

function apiBase(): string {
  return (env.PUBLIC_API_URL ?? env.BETTER_AUTH_URL).replace(/\/$/, '');
}

export function redirectUri(): string {
  return `${apiBase()}/api/calendar/google/callback`;
}

/** The state carries who is connecting, signed so nobody can connect a calendar to someone else's account. */
function sign(payload: string): string {
  return createHmac('sha256', env.BETTER_AUTH_SECRET).update(payload).digest('base64url');
}

export function makeState(workspaceId: string, userId: string, gmail = false): string {
  const payload = Buffer.from(JSON.stringify({ w: workspaceId, u: userId, t: Date.now(), g: gmail })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

export function readState(state: string): { workspaceId: string; userId: string; gmail: boolean } | null {
  const [payload, mac] = state.split('.');
  if (!payload || !mac) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  const body = JSON.parse(Buffer.from(payload, 'base64url').toString()) as { w: string; u: string; t: number; g?: boolean };
  if (Date.now() - body.t > 15 * 60 * 1000) return null;
  return { workspaceId: body.w, userId: body.u, gmail: Boolean(body.g) };
}

export const GMAIL_SCOPE = 'https://www.googleapis.com/auth/gmail.readonly';

export function connectUrl(workspaceId: string, userId: string, gmail = false): string {
  const q = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID ?? '',
    redirect_uri: redirectUri(),
    response_type: 'code',
    scope: [...SCOPES, ...(gmail ? [GMAIL_SCOPE] : [])].join(' '),
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    state: makeState(workspaceId, userId, gmail),
  });
  return `${AUTH_URL}?${q}`;
}

type TokenReply = { access_token: string; refresh_token?: string; expires_in: number; id_token?: string; scope?: string; error?: string };

async function tokenRequest(body: Record<string, string>): Promise<TokenReply> {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID ?? '', client_secret: env.GOOGLE_CLIENT_SECRET ?? '', ...body }),
  });
  const json = (await res.json()) as TokenReply & { error_description?: string };
  if (!res.ok) throw new Error(json.error_description ?? json.error ?? `Google answered ${res.status}`);
  return json;
}

function emailFromIdToken(idToken?: string): string | null {
  if (!idToken) return null;
  const part = idToken.split('.')[1];
  if (!part) return null;
  return (JSON.parse(Buffer.from(part, 'base64url').toString()) as { email?: string }).email ?? null;
}

/** Finish connecting: swap the code for tokens and remember the calendar. */
export async function finishConnect(code: string, workspaceId: string, userId: string): Promise<Link> {
  const t = await tokenRequest({ code, grant_type: 'authorization_code', redirect_uri: redirectUri() });
  // Gmail logging is on only if the person allowed reading their mail on Google's screen.
  const gmail = (t.scope ?? '').split(' ').includes(GMAIL_SCOPE);
  const values = {
    gmail,
    workspaceId,
    userId,
    googleEmail: emailFromIdToken(t.id_token),
    accessToken: t.access_token,
    refreshToken: t.refresh_token ?? null,
    expiresAt: new Date(Date.now() + (t.expires_in - 60) * 1000),
    syncToken: null,
    lastError: null,
  };
  const [row] = await db
    .insert(googleCalendarLink)
    .values(values)
    .onConflictDoUpdate({ target: [googleCalendarLink.workspaceId, googleCalendarLink.userId], set: { ...values, refreshToken: t.refresh_token ?? undefined } })
    .returning();
  return row!;
}

async function accessToken(link: Link): Promise<string> {
  if (link.expiresAt.getTime() > Date.now()) return link.accessToken;
  if (!link.refreshToken) throw new Error('Google sign-in expired. Connect Google Calendar again.');
  const t = await tokenRequest({ refresh_token: link.refreshToken, grant_type: 'refresh_token' });
  const expiresAt = new Date(Date.now() + (t.expires_in - 60) * 1000);
  await db.update(googleCalendarLink).set({ accessToken: t.access_token, expiresAt }).where(eq(googleCalendarLink.id, link.id));
  link.accessToken = t.access_token;
  link.expiresAt = expiresAt;
  return t.access_token;
}

export async function google<T>(link: Link, path: string, init: RequestInit = {}, base = API): Promise<T | null> {
  const token = await accessToken(link);
  const res = await fetch(`${base}${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...init.headers } });
  if (res.status === 404 || res.status === 410) return null;
  if (res.status === 204) return null;
  if (!res.ok) throw new Error(`Google Calendar answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return (await res.json()) as T;
}

export async function linkFor(workspaceId: string, userId: string | null): Promise<Link | null> {
  if (!userId || !googleConfigured()) return null;
  const [row] = await db
    .select()
    .from(googleCalendarLink)
    .where(and(eq(googleCalendarLink.workspaceId, workspaceId), eq(googleCalendarLink.userId, userId)));
  return row ?? null;
}

export async function disconnect(link: Link): Promise<void> {
  await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(link.refreshToken ?? link.accessToken)}`, { method: 'POST' }).catch(() => undefined);
  await db.delete(googleCalendarLink).where(eq(googleCalendarLink.id, link.id));
}

// ---------- ArchCRM meeting → Google event ----------

const RRULE: Record<NonNullable<Event['recurrence']>, string> = {
  daily: 'FREQ=DAILY',
  weekdays: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR',
  weekly: 'FREQ=WEEKLY',
  monthly: 'FREQ=MONTHLY',
  monthly_nth: 'FREQ=MONTHLY',
  yearly: 'FREQ=YEARLY',
};
const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

function rrule(e: Event): string[] | undefined {
  if (!e.recurrence) return undefined;
  let rule = RRULE[e.recurrence];
  if (e.recurrenceInterval > 1) rule += `;INTERVAL=${e.recurrenceInterval}`;
  if (e.recurrence === 'weekly' && e.recurrenceDays.length) rule += `;BYDAY=${e.recurrenceDays.map((d) => DAYS[d]).join(',')}`;
  if (e.recurrenceCount) rule += `;COUNT=${e.recurrenceCount}`;
  else if (e.recurrenceUntil) rule += `;UNTIL=${e.recurrenceUntil.replace(/-/g, '')}T235959Z`;
  const lines = [`RRULE:${rule}`];
  // Days skipped in the series (one meeting moved or deleted on its own).
  if (e.exceptions.length) {
    const clock = new Date(e.startAt.getTime() + 330 * 60 * 1000).toISOString().slice(11, 19).replace(/:/g, '');
    lines.push(
      e.allDay
        ? `EXDATE;VALUE=DATE:${e.exceptions.map((d) => d.replace(/-/g, '')).join(',')}`
        : `EXDATE;TZID=Asia/Kolkata:${e.exceptions.map((d) => `${d.replace(/-/g, '')}T${clock}`).join(',')}`,
    );
  }
  return lines;
}

function istDate(d: Date): string {
  return new Date(d.getTime() + 330 * 60 * 1000).toISOString().slice(0, 10);
}

export function toGoogle(e: Event) {
  const time = e.allDay
    ? { start: { date: istDate(e.startAt) }, end: { date: istDate(new Date(Math.max(e.endAt.getTime(), e.startAt.getTime()) + 86400000)) } } // Google's all-day end is the day after
    : { start: { dateTime: e.startAt.toISOString(), timeZone: e.timeZone }, end: { dateTime: e.endAt.toISOString(), timeZone: e.timeZone } };
  return {
    summary: e.title,
    location: e.location ?? undefined,
    description: e.notes ?? undefined,
    ...time,
    recurrence: rrule(e),
    transparency: e.showAs === 'free' ? 'transparent' : 'opaque',
    visibility: e.visibility,
    reminders: e.reminders.length ? { useDefault: false, overrides: e.reminders.slice(0, 5).map((m) => ({ method: 'popup', minutes: m })) } : { useDefault: true },
    extendedProperties: { private: { archcrmId: e.id } },
  };
}

/** After a meeting is saved or deleted in ArchCRM, send it to the organiser's Google Calendar. Never fails the save. */
export async function pushEvent(e: Event, log?: FastifyBaseLogger): Promise<void> {
  try {
    const link = await linkFor(e.workspaceId, e.ownerId);
    if (!link) return;
    if (e.googleEventId) {
      const done = await google<{ id: string }>(link, `/calendars/${encodeURIComponent(link.calendarId)}/events/${e.googleEventId}`, { method: 'PUT', body: JSON.stringify(toGoogle(e)) });
      if (done) return;
    }
    const made = await google<{ id: string }>(link, `/calendars/${encodeURIComponent(link.calendarId)}/events`, { method: 'POST', body: JSON.stringify(toGoogle(e)) });
    if (made) await db.update(calendarEvent).set({ googleEventId: made.id }).where(eq(calendarEvent.id, e.id));
  } catch (err) {
    log?.warn({ err }, 'Google Calendar push failed');
  }
}

export async function pushDelete(e: Event, log?: FastifyBaseLogger): Promise<void> {
  try {
    if (!e.googleEventId) return;
    const link = await linkFor(e.workspaceId, e.ownerId);
    if (!link) return;
    await google(link, `/calendars/${encodeURIComponent(link.calendarId)}/events/${e.googleEventId}`, { method: 'DELETE' });
  } catch (err) {
    log?.warn({ err }, 'Google Calendar delete failed');
  }
}

// ---------- Google event → ArchCRM meeting ----------

type GEvent = {
  id: string;
  status?: string;
  summary?: string;
  location?: string;
  description?: string;
  start?: { date?: string; dateTime?: string; timeZone?: string };
  end?: { date?: string; dateTime?: string; timeZone?: string };
  recurrence?: string[];
  recurringEventId?: string;
  transparency?: string;
  visibility?: string;
  extendedProperties?: { private?: { archcrmId?: string } };
};

function fromGoogleTime(t: GEvent['start']): Date | null {
  if (!t) return null;
  if (t.dateTime) return new Date(t.dateTime);
  if (t.date) return new Date(`${t.date}T00:00:00+05:30`);
  return null;
}

/** Google's RRULE back to ArchCRM's repeat options; anything ArchCRM can't show repeats as its first meeting only. */
export function fromRrule(lines: string[] | undefined): Pick<Event, 'recurrence' | 'recurrenceInterval' | 'recurrenceDays' | 'recurrenceCount' | 'recurrenceUntil'> {
  const none = { recurrence: null, recurrenceInterval: 1, recurrenceDays: [], recurrenceCount: null, recurrenceUntil: null };
  const line = lines?.find((l) => l.startsWith('RRULE:'));
  if (!line) return none;
  const parts = Object.fromEntries(line.slice(6).split(';').map((p) => p.split('=') as [string, string]));
  const byday = parts.BYDAY ? parts.BYDAY.split(',') : [];
  const map: Record<string, Event['recurrence']> = { DAILY: 'daily', WEEKLY: 'weekly', MONTHLY: 'monthly', YEARLY: 'yearly' };
  let recurrence = map[parts.FREQ ?? ''] ?? null;
  if (!recurrence) return none;
  const weekdays = ['MO', 'TU', 'WE', 'TH', 'FR'];
  if (recurrence === 'weekly' && byday.length === 5 && weekdays.every((d) => byday.includes(d)) && !parts.INTERVAL) recurrence = 'weekdays';
  const until = parts.UNTIL ? `${parts.UNTIL.slice(0, 4)}-${parts.UNTIL.slice(4, 6)}-${parts.UNTIL.slice(6, 8)}` : null;
  return {
    recurrence,
    recurrenceInterval: Number(parts.INTERVAL ?? 1),
    recurrenceDays: recurrence === 'weekly' ? byday.map((d) => DAYS.indexOf(d.slice(-2))).filter((d) => d >= 0) : [],
    recurrenceCount: parts.COUNT ? Number(parts.COUNT) : null,
    recurrenceUntil: until,
  };
}

/** Pull what changed in one person's Google Calendar since the last pull. */
export async function pullLink(link: Link): Promise<{ added: number; changed: number; removed: number }> {
  const counts = { added: 0, changed: 0, removed: 0 };
  let pageToken: string | undefined;
  let syncToken = link.syncToken;
  for (let page = 0; page < 20; page++) {
    const q = new URLSearchParams({ maxResults: '250', showDeleted: 'true' });
    if (syncToken) q.set('syncToken', syncToken);
    else q.set('timeMin', new Date(Date.now() - 30 * 86400000).toISOString());
    if (pageToken) q.set('pageToken', pageToken);
    let res: { items?: GEvent[]; nextPageToken?: string; nextSyncToken?: string } | null;
    try {
      res = await google(link, `/calendars/${encodeURIComponent(link.calendarId)}/events?${q}`);
    } catch (err) {
      // A sync token Google no longer accepts (410) starts a fresh pull.
      if (String(err).includes('410') && syncToken) {
        syncToken = null;
        continue;
      }
      throw err;
    }
    if (!res) {
      syncToken = null;
      continue;
    }
    for (const g of res.items ?? []) {
      if (g.recurringEventId) continue; // one changed meeting of a series: the series itself carries the meeting
      const ours = g.extendedProperties?.private?.archcrmId;
      const [existing] = await db
        .select()
        .from(calendarEvent)
        .where(and(eq(calendarEvent.workspaceId, link.workspaceId), ours ? eq(calendarEvent.id, ours) : eq(calendarEvent.googleEventId, g.id)));
      if (g.status === 'cancelled') {
        if (existing) {
          await db.delete(calendarEvent).where(eq(calendarEvent.id, existing.id));
          counts.removed++;
        }
        continue;
      }
      const startAt = fromGoogleTime(g.start);
      let endAt = fromGoogleTime(g.end);
      if (!startAt || !endAt) continue;
      const allDay = Boolean(g.start?.date);
      if (allDay) endAt = new Date(endAt.getTime() - 60 * 1000); // Google's all-day end is the next morning
      const values = {
        title: (g.summary ?? '(No title)').slice(0, 200),
        startAt,
        endAt,
        allDay,
        location: g.location ?? null,
        notes: g.description ?? null,
        showAs: g.transparency === 'transparent' ? ('free' as const) : ('busy' as const),
        visibility: (g.visibility === 'private' || g.visibility === 'public' ? g.visibility : 'default') as Event['visibility'],
        timeZone: g.start?.timeZone ?? 'Asia/Kolkata',
        googleEventId: g.id,
        ...fromRrule(g.recurrence),
      };
      if (existing) {
        await db.update(calendarEvent).set(values).where(eq(calendarEvent.id, existing.id));
        counts.changed++;
      } else {
        await db.insert(calendarEvent).values({ ...values, workspaceId: link.workspaceId, ownerId: link.userId, createdBy: link.userId, type: 'other', source: 'google' });
        counts.added++;
      }
    }
    if (res.nextPageToken) {
      pageToken = res.nextPageToken;
      continue;
    }
    await db.update(googleCalendarLink).set({ syncToken: res.nextSyncToken ?? syncToken, lastSyncAt: now(), lastError: null }).where(eq(googleCalendarLink.id, link.id));
    break;
  }
  return counts;
}

/** Send meetings this person organises in ArchCRM that Google doesn't have yet (first connection). */
export async function pushExisting(link: Link, log?: FastifyBaseLogger): Promise<number> {
  const rows = await db
    .select()
    .from(calendarEvent)
    .where(and(eq(calendarEvent.workspaceId, link.workspaceId), eq(calendarEvent.ownerId, link.userId), eq(calendarEvent.source, 'archcrm')));
  const upcoming = rows.filter((r) => !r.googleEventId && (r.recurrence || r.endAt.getTime() > Date.now() - 30 * 86400000));
  for (const r of upcoming) await pushEvent(r, log);
  return upcoming.length;
}

export async function syncLink(link: Link, log?: FastifyBaseLogger) {
  try {
    return await pullLink(link);
  } catch (err) {
    await db.update(googleCalendarLink).set({ lastError: String((err as Error).message ?? err).slice(0, 300) }).where(eq(googleCalendarLink.id, link.id));
    log?.warn({ err }, 'Google Calendar pull failed');
    return null;
  }
}

/** Every five minutes, pull changes for every connected calendar. */
export function startGoogleCalendarJob(log: FastifyBaseLogger): void {
  if (!googleConfigured()) return;
  const run = async () => {
    const links = await db.select().from(googleCalendarLink).where(isNotNull(googleCalendarLink.refreshToken));
    for (const link of links) await syncLink(link, log);
  };
  const timer = setInterval(() => void run().catch((err) => log.warn({ err }, 'Google Calendar job failed')), 5 * 60 * 1000);
  timer.unref();
}
