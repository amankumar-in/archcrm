// Booking links (Calendly, HubSpot meetings): the host's free slots from their calendar and site visits, and a public
// page where a client books one. The booking finds or adds the lead and puts the meeting or site visit on the calendar.
import { randomBytes } from 'node:crypto';
import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { leadArrived } from '../lib/automation.js';
import { db } from '../db/client.js';
import { bookingPage, calendarEvent, lead, leadActivity, membership, siteVisit, user, workspace } from '../db/schema/index.js';
import { now } from '../lib/clock.js';
import { addFormConsent, readFormConsent } from '../lib/consent.js';
import { assertCan, requireMember } from '../lib/context.js';
import { badRequest, notFound } from '../lib/errors.js';
import { notify } from '../lib/notify.js';
import { normalizePhone } from '../lib/phone.js';
import { rateLimit } from './public.js';

type Page = typeof bookingPage.$inferSelect;
const IST = 330 * 60_000;
const hm = (s: string) => {
  const [h, m] = s.split(':').map(Number) as [number, number];
  return h * 60 + m;
};

/** Busy times of the host between two moments: meetings they organise or attend (not "free"), and their site visits. */
async function busy(page: Page, from: Date, to: Date) {
  const rows = (
    await db.execute(sql`
      select start_at as s, end_at as e from calendar_event
      where workspace_id = ${page.workspaceId} and show_as <> 'free' and recurrence is null and start_at < ${to} and end_at > ${from}
        and (owner_id = ${page.hostId} or ${page.hostId} = any(attendees))
      union all
      select scheduled_at, scheduled_at + make_interval(mins => duration_minutes) from site_visit
      where workspace_id = ${page.workspaceId} and assigned_to = ${page.hostId} and status in ('scheduled', 'checked_in')
        and scheduled_at < ${to} and scheduled_at + make_interval(mins => duration_minutes) > ${from}`)
  ).rows as Array<{ s: string | Date; e: string | Date }>;
  return rows.map((r) => ({ s: new Date(r.s).getTime(), e: new Date(r.e).getTime() }));
}

/** Free slots for each day the page offers, in India time, each slot as an ISO start. */
export async function freeSlots(page: Page, at = now()) {
  const days = Math.min(Math.max(page.daysAhead, 1), 60);
  const step = page.durationMinutes;
  const earliest = at.getTime() + page.noticeHours * 3_600_000;
  const todayIst = new Date(at.getTime() + IST);
  const first = Date.UTC(todayIst.getUTCFullYear(), todayIst.getUTCMonth(), todayIst.getUTCDate()) - IST;
  const taken = await busy(page, new Date(first), new Date(first + (days + 1) * 86_400_000));
  const buffer = page.bufferMinutes * 60_000;
  const out: Array<{ date: string; slots: string[] }> = [];
  for (let d = 0; d <= days; d++) {
    const dayStart = first + d * 86_400_000;
    const weekday = new Date(dayStart + IST).getUTCDay();
    if (!page.days.includes(weekday)) continue;
    const slots: string[] = [];
    for (let m = hm(page.startTime); m + page.durationMinutes <= hm(page.endTime); m += step) {
      const s = dayStart + m * 60_000;
      const e = s + page.durationMinutes * 60_000;
      if (s < earliest) continue;
      if (taken.some((b) => s < b.e + buffer && e > b.s - buffer)) continue;
      slots.push(new Date(s).toISOString());
    }
    if (slots.length) out.push({ date: new Date(dayStart + IST).toISOString().slice(0, 10), slots });
  }
  return out;
}

const pageFields = z.object({
  name: z.string().trim().min(1, 'Name the booking link.').max(80),
  kind: z.enum(['meeting', 'site_visit']).default('meeting'),
  durationMinutes: z.number().int().min(15).max(480).default(60),
  bufferMinutes: z.number().int().min(0).max(240).default(15),
  days: z.array(z.number().int().min(0).max(6)).min(1, 'Choose at least one day.').max(7),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  noticeHours: z.number().int().min(0).max(240).default(4),
  daysAhead: z.number().int().min(1).max(60).default(14),
  location: z.string().trim().max(300).nullish(),
  intro: z.string().trim().max(500).nullish(),
  enabled: z.boolean().default(true),
  hostId: z.string().optional(),
});

export async function bookingRoutes(app: FastifyInstance) {
  app.get('/api/booking-pages', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'calendar.view');
    const rows = await db
      .select({ p: bookingPage, hostName: user.name })
      .from(bookingPage)
      .leftJoin(user, eq(user.id, bookingPage.hostId))
      .where(eq(bookingPage.workspaceId, ctx.workspace.id))
      .orderBy(desc(bookingPage.createdAt));
    return { pages: rows.map((r) => ({ ...r.p, hostName: r.hostName })) };
  });

  const save = async (request: Parameters<typeof requireMember>[0], id: string | null) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'calendar.create');
    const b = pageFields.parse(request.body);
    if (hm(b.endTime) - hm(b.startTime) < b.durationMinutes) throw badRequest('The hours must fit at least one booking.');
    // Booking links for someone else are for people who manage the firm's calendar settings.
    const hostId = b.hostId && b.hostId !== ctx.user.id ? (ctx.permissions.has('settings.workspace') ? b.hostId : ctx.user.id) : ctx.user.id;
    const [m] = await db.select({ id: membership.id }).from(membership).where(and(eq(membership.workspaceId, ctx.workspace.id), eq(membership.userId, hostId), eq(membership.status, 'active')));
    if (!m) throw badRequest('Choose someone in the organization.');
    const values = { ...b, hostId, location: b.location ?? null, intro: b.intro ?? null };
    if (id) {
      const [row] = await db.update(bookingPage).set(values).where(and(eq(bookingPage.id, id), eq(bookingPage.workspaceId, ctx.workspace.id))).returning();
      if (!row) throw notFound('Booking link');
      return row;
    }
    const [row] = await db.insert(bookingPage).values({ ...values, workspaceId: ctx.workspace.id, token: randomBytes(9).toString('base64url') }).returning();
    return row!;
  };
  app.post('/api/booking-pages', async (request, reply) => reply.code(201).send({ page: await save(request, null) }));
  app.put<{ Params: { id: string } }>('/api/booking-pages/:id', async (request) => {
    const id = z.uuid().safeParse(request.params.id);
    if (!id.success) throw notFound('Booking link');
    return { page: await save(request, id.data) };
  });
  app.delete<{ Params: { id: string } }>('/api/booking-pages/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'calendar.create');
    const id = z.uuid().safeParse(request.params.id);
    if (!id.success) throw notFound('Booking link');
    await db.delete(bookingPage).where(and(eq(bookingPage.id, id.data), eq(bookingPage.workspaceId, ctx.workspace.id)));
    return { ok: true };
  });

  // ---------- Public ----------
  const pageByToken = async (token: string) => {
    if (!/^[A-Za-z0-9_-]{8,40}$/.test(token)) return null;
    const [row] = await db
      .select({ p: bookingPage, hostName: user.name, firm: workspace.name, firmPhone: workspace.phone, wording: workspace.consentWording })
      .from(bookingPage)
      .innerJoin(user, eq(user.id, bookingPage.hostId))
      .innerJoin(workspace, eq(workspace.id, bookingPage.workspaceId))
      .where(and(eq(bookingPage.token, token), eq(bookingPage.enabled, true), isNull(workspace.suspendedAt)));
    return row ?? null;
  };

  app.get<{ Params: { token: string } }>('/api/public/book/:token', async (request, reply) => {
    const row = await pageByToken(request.params.token);
    if (!row) return reply.code(404).send({ message: 'This booking link is not available.' });
    reply.header('Cache-Control', 'no-store');
    reply.header('X-Robots-Tag', 'noindex');
    const p = row.p;
    return { page: { name: p.name, kind: p.kind, durationMinutes: p.durationMinutes, location: p.location, intro: p.intro, host: row.hostName, firm: row.firm, phone: row.firmPhone, consent: row.wording?.notice || null, offers: row.wording?.offers || null }, days: await freeSlots(p) };
  });

  app.post<{ Params: { token: string } }>('/api/public/book/:token', async (request, reply) => {
    rateLimit(`book:${request.ip}`, 10);
    const row = await pageByToken(request.params.token);
    if (!row) return reply.code(404).send({ message: 'This booking link is not available.' });
    const p = row.p;
    const b = z
      .object({
        start: z.iso.datetime({ offset: true }),
        name: z.string().trim().min(1, 'Enter your name.').max(120),
        phone: z.string().trim().min(6, 'Enter a valid mobile number.').max(20),
        email: z.email('Enter a valid email.').max(200).nullish().or(z.literal('')),
        address: z.string().trim().max(400).nullish(),
        note: z.string().trim().max(1000).nullish(),
        consent_text: z.string().max(1000).nullish(),
        offers_consent: z.boolean().optional(),
        offers_text: z.string().max(1000).nullish(),
      })
      .parse(request.body);
    const phone = normalizePhone(b.phone);
    if (!phone) throw badRequest('Enter a valid mobile number.');
    if (p.kind === 'site_visit' && !b.address?.trim()) throw badRequest('Enter the site address.');
    const start = new Date(b.start);
    const free = (await freeSlots(p)).some((d) => d.slots.includes(start.toISOString()));
    if (!free) return reply.code(409).send({ code: 'taken', message: 'That time was just taken. Please pick another.' });
    const end = new Date(start.getTime() + p.durationMinutes * 60_000);
    const result = await db.transaction(async (tx) => {
      // The client's lead: an open one with this phone, else a new one owned by the host.
      const [existing] = await tx.select().from(lead).where(and(eq(lead.workspaceId, p.workspaceId), eq(lead.phone, phone), isNull(lead.archivedAt))).orderBy(desc(lead.createdAt)).limit(1);
      let leadId = existing?.id;
      if (!leadId) {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${p.workspaceId}))`);
        const [max] = await tx.select({ value: sql<number>`coalesce(max(${lead.number}), 0)::int` }).from(lead).where(eq(lead.workspaceId, p.workspaceId));
        const [made] = await tx
          .insert(lead)
          .values({ workspaceId: p.workspaceId, number: (max?.value ?? 0) + 1, name: b.name, phone, email: b.email || null, source: 'website', ownerId: p.hostId, requirements: b.note ?? null, landingPage: `booking:${p.name}` })
          .returning();
        leadId = made!.id;
        await tx.insert(leadActivity).values({ workspaceId: p.workspaceId, leadId, type: 'created', body: `Booked “${p.name}” online` });
      } else {
        await tx.insert(leadActivity).values({ workspaceId: p.workspaceId, leadId, type: 'note', body: `Booked “${p.name}” online${b.note ? `: ${b.note}` : ''}` });
      }
      const given = readFormConsent(b, row.wording ?? {});
      await addFormConsent(tx, { workspaceId: p.workspaceId, leadId, phone, email: b.email || null, way: 'booking', place: p.name }, given);
      if (given.offers) await tx.insert(leadActivity).values({ workspaceId: p.workspaceId, leadId, type: 'note', body: `Agreed to offers on the booking page “${p.name}”.` });
      if (p.kind === 'site_visit') {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`visits:${p.workspaceId}`}))`);
        const [max] = await tx.select({ value: sql<number>`coalesce(max(${siteVisit.number}), 0)::int` }).from(siteVisit).where(eq(siteVisit.workspaceId, p.workspaceId));
        const [v] = await tx
          .insert(siteVisit)
          .values({ workspaceId: p.workspaceId, number: (max?.value ?? 0) + 1, leadId, contactName: b.name, contactPhone: phone, purpose: 'measurement', scheduledAt: start, durationMinutes: p.durationMinutes, address: b.address ?? null, assignedTo: p.hostId })
          .returning();
        return { leadId, isNew: !existing, link: `/app/site-visits/${v!.id}` };
      }
      const [ev] = await tx
        .insert(calendarEvent)
        .values({ workspaceId: p.workspaceId, title: `${p.name}: ${b.name}`, type: 'client_meeting', startAt: start, endAt: end, location: p.location ?? null, notes: [b.note, b.email ? `E-mail: ${b.email}` : null, `Phone: ${phone}`].filter(Boolean).join('\n'), leadId, ownerId: p.hostId, createdBy: p.hostId })
        .returning();
      return { leadId, isNew: !existing, link: `/app/calendar?event=${ev!.id}` };
    });
    if (result.isNew) leadArrived(p.workspaceId, result.leadId, { created: true });
    await db.update(bookingPage).set({ bookings: sql`${bookingPage.bookings} + 1` }).where(eq(bookingPage.id, p.id));
    await notify([p.hostId], { workspaceId: p.workspaceId, actorId: null, kind: 'assigned', action: `${b.name} booked a ${p.kind === 'site_visit' ? 'site visit' : 'meeting'}, ${start.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}`, recordType: p.kind === 'site_visit' ? 'site visit' : 'meeting', recordLabel: `${b.name}, ${start.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })}`, link: result.link }).catch(() => undefined);
    return reply.code(201).send({ ok: true, start: start.toISOString(), end: end.toISOString(), host: row.hostName, firm: row.firm });
  });
}
