import { cleanAddress } from '../lib/address.js';
import { resolveLinks } from '../lib/spine.js';
import { likeTerm, recordNumber } from '../lib/search.js';
import { notify } from '../lib/notify.js';
import { now, nowMs, sqlStartOfTodayIst } from '../lib/clock.js';
import { ilike, inArray, or, and, asc, desc, eq, gte, lt, sql, type SQL } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { configurations } from '../modules/lead-options.js';
import { cleanCustom, customBody } from '../lib/custom-fields.js';
import { db } from '../db/client.js';
import { deal, lead, leadActivity, membership, siteRoom, siteRoomFeature, siteVisit, user, warrantyClaim } from '../db/schema/index.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, notFound } from '../lib/errors.js';
import { normalizePhone } from '../lib/phone.js';

export const visitPurposes = [
  { key: 'measurement', label: 'Measurement and survey' },
  { key: 'first_meeting', label: 'First meeting' },
  { key: 'design_presentation', label: 'Design presentation' },
  { key: 'material_selection', label: 'Material selection' },
  { key: 'progress_check', label: 'Progress check' },
  { key: 'execution', label: 'Site execution and supervision' },
  { key: 'material_check', label: 'Material delivery check' },
  { key: 'quality_check', label: 'Quality and stage inspection' },
  { key: 'handover', label: 'Handover or snag inspection' },
  { key: 'warranty', label: 'Warranty service' },
  { key: 'other', label: 'Other' },
] as const;
const purposeKeys = visitPurposes.map((p) => p.key) as [string, ...string[]];
const purposeLabel = (k: string) => visitPurposes.find((p) => p.key === k)?.label ?? k;

function isGoogleMapsUrl(value: string) {
  try {
    const u = new URL(value);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    if (host === 'maps.app.goo.gl' || host === 'maps.google.com') return true;
    if (host === 'goo.gl') return u.pathname.startsWith('/maps');
    return /^(www\.)?google\.[a-z.]+$/.test(host) && u.pathname.startsWith('/maps');
  } catch {
    return false;
  }
}

const visitNumber = (n: number) => `SV-${String(n).padStart(4, '0')}`;
const istDateTime = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** Assigned person or creator can see a visit when the role only sees own records. */
const canSee = (ctx: WorkspaceContext, v: { assignedTo: string | null; createdBy: string | null }) =>
  ctx.role.recordAccess === 'all' || v.assignedTo === ctx.user.id || v.createdBy === ctx.user.id;
const scope = (ctx: WorkspaceContext) =>
  ctx.role.recordAccess === 'all' ? undefined : sql`(${siteVisit.assignedTo} = ${ctx.user.id} or ${siteVisit.createdBy} = ${ctx.user.id})`;

async function assertActiveMember(ctx: WorkspaceContext, userId: string) {
  const [m] = await db
    .select({ id: membership.id })
    .from(membership)
    .where(and(eq(membership.workspaceId, ctx.workspace.id), eq(membership.userId, userId), eq(membership.status, 'active')));
  if (!m) throw badRequest('Assign the visit to an active user in your organization.');
}

export async function loadVisit(ctx: WorkspaceContext, id: string) {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) throw notFound('Site visit');
  const [row] = await db.select().from(siteVisit).where(and(eq(siteVisit.id, parsed.data), eq(siteVisit.workspaceId, ctx.workspace.id)));
  if (!row || !canSee(ctx, row)) throw notFound('Site visit');
  return row;
}

const text = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null);
const phone = z
  .string()
  .trim()
  .nullish()
  .transform((v, ctx) => {
    if (!v) return null;
    const n = normalizePhone(v);
    if (!n) {
      ctx.addIssue({ code: 'custom', message: 'Enter a valid phone number.' });
      return z.NEVER;
    }
    return n;
  });

const visitFields = {
  noClientReminder: z.boolean().optional(),
  leadId: z.uuid().nullish(),
  dealId: z.uuid().nullish(),
  projectId: z.uuid().nullish(),
  contactName: z.string().trim().max(120).optional(),
  contactPhone: phone,
  purpose: z.enum(purposeKeys),
  scheduledAt: z.iso.datetime({ offset: true }),
  durationMinutes: z.number().int().min(15).max(12 * 60),
  address: text(500),
  mapsUrl: z
    .string()
    .trim()
    .max(1000)
    .nullish()
    .transform((v) => v || null)
    // Only Google Maps links, so "Directions" never opens an unrelated site.
    .refine((v) => !v || isGoogleMapsUrl(v), 'Paste a Google Maps link (Share, then Copy link in Google Maps).'),
  assignedTo: z.string().nullish(),
  instructions: text(2000),
  outcome: text(4000),
  landmark: text(200),
  gateNote: text(300),
  // Same flat-type list as the enquiry (lead configuration), so the two never disagree.
  bhk: z.enum(configurations.map((c) => c.key) as [string, ...string[]]).nullish(),
  superBuiltUpSqft: z.number().positive().max(1_000_000).nullish(),
  nextStep: text(1000),
  status: z.enum(['scheduled', 'cancelled', 'no_show']),
};

const roomBody = z.object({
  name: z.string().trim().min(1, 'Enter the room name.').max(80),
  lengthFt: z.number().positive().max(1000).nullish(),
  widthFt: z.number().positive().max(1000).nullish(),
  heightFt: z.number().positive().max(100).nullish(),
  notes: text(1000),
  inCarpet: z.boolean().optional(),
});

/** A warranty claim whose service visit fell through needs a new date. */
const reopenClaim = (visitId: string) => db.update(warrantyClaim).set({ status: 'open', visitId: null }).where(and(eq(warrantyClaim.visitId, visitId), eq(warrantyClaim.status, 'scheduled')));

const resultText: Record<string, string> = { measured: 'measured', partly_measured: 'partly measured', client_absent: 'client not available', rescheduled: 'rescheduled', site_not_ready: 'site not ready', cancelled: 'cancelled' };

async function logOnLead(ctx: WorkspaceContext, leadId: string | null, body: string) {
  if (!leadId) return;
  await db.insert(leadActivity).values({ workspaceId: ctx.workspace.id, leadId, type: 'note', body, createdBy: ctx.user.id });
}

export async function visitRoutes(app: FastifyInstance) {
  app.get('/api/site-visits/options', async (request) => {
    await requireMember(request);
    return { purposes: visitPurposes };
  });

  app.get('/api/site-visits', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'site_visits.view');
    const q = z
      .object({
        range: z.enum(['today', 'overdue', 'upcoming', 'past', 'all']).default('upcoming'),
        assigned: z.enum(['me', 'all']).default('all'),
        leadId: z.uuid().optional(),
        dealId: z.uuid().optional(),
        projectId: z.uuid().optional(),
        q: z.string().trim().max(100).optional(),
        /** One day's visits (India date), for the day route. */
        day: z.iso.date().optional(),
        person: z.string().max(60).optional(),
      })
      .parse(request.query);
    const filters: (SQL | undefined)[] = [eq(siteVisit.workspaceId, ctx.workspace.id), scope(ctx)];
    if (q.day) filters.push(sql`(${siteVisit.scheduledAt} at time zone 'Asia/Kolkata')::date = ${q.day}::date`);
    if (q.person) filters.push(eq(siteVisit.assignedTo, q.person));
    if (q.q) {
      const n = recordNumber(q.q, 'SV|V');
      filters.push(or(ilike(siteVisit.contactName, likeTerm(q.q)), ilike(siteVisit.address, likeTerm(q.q)), n ? eq(siteVisit.number, n) : undefined));
    }
    if (q.assigned === 'me') filters.push(eq(siteVisit.assignedTo, ctx.user.id));
    if (q.leadId) filters.push(eq(siteVisit.leadId, q.leadId));
    if (q.dealId) filters.push(eq(siteVisit.dealId, q.dealId));
    if (q.projectId) filters.push(eq(siteVisit.projectId, q.projectId));
    // Today is today only; visits from earlier days still not done are their own Overdue view (Salesforce, HubSpot).
    if (q.day) q.range = 'all';
    if (q.range === 'today') filters.push(gte(siteVisit.scheduledAt, sqlStartOfTodayIst()), lt(siteVisit.scheduledAt, sql`${sqlStartOfTodayIst()} + interval '1 day'`));
    if (q.range === 'overdue') filters.push(lt(siteVisit.scheduledAt, sqlStartOfTodayIst()), sql`${siteVisit.status} in ('scheduled','checked_in')`);
    // Upcoming: still to happen (scheduled or in progress) from today on.
    // Past: anything before today, plus visits already finished today (completed, cancelled, not available).
    if (q.range === 'upcoming') filters.push(gte(siteVisit.scheduledAt, sqlStartOfTodayIst()), sql`${siteVisit.status} in ('scheduled','checked_in')`);
    if (q.range === 'past') filters.push(sql`(${siteVisit.scheduledAt} < ${sqlStartOfTodayIst()} or ${siteVisit.status} in ('completed','cancelled','no_show'))`);

    const visits = await db
      .select({
        id: siteVisit.id,
        number: siteVisit.number,
        contactName: siteVisit.contactName,
        contactPhone: siteVisit.contactPhone,
        purpose: siteVisit.purpose,
        scheduledAt: siteVisit.scheduledAt,
        durationMinutes: siteVisit.durationMinutes,
        address: siteVisit.address,
        mapsUrl: siteVisit.mapsUrl,
        status: siteVisit.status,
        assignedTo: siteVisit.assignedTo,
        assignedName: user.name,
        leadId: siteVisit.leadId,
        dealId: siteVisit.dealId,
        projectId: siteVisit.projectId,
        // What the visit belongs to, for the list's Linked to column (spec step 4).
        projectName: sql<string | null>`(select name from project where id = ${siteVisit.projectId})`,
        dealName: sql<string | null>`(select name from deal where id = ${siteVisit.dealId})`,
        leadName: sql<string | null>`(select name from lead where id = ${siteVisit.leadId})`,
      })
      .from(siteVisit)
      .leftJoin(user, eq(user.id, siteVisit.assignedTo))
      .where(and(...filters))
      .orderBy(q.range === 'past' ? desc(siteVisit.scheduledAt) : asc(siteVisit.scheduledAt))
      .limit(200);
    return { visits: visits.map((v) => ({ ...v, address: cleanAddress(v.address) })) };
  });

  app.post('/api/site-visits', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'site_visits.create');
    const custom = await cleanCustom(ctx.workspace.id, 'site_visit', customBody.parse((request.body as { custom?: unknown } | null)?.custom), null);
    const parsed = z
      .object(visitFields)
      .omit({ outcome: true, nextStep: true, status: true })
      .extend({ durationMinutes: visitFields.durationMinutes.default(60), purpose: visitFields.purpose.default('measurement'), warrantyClaimId: z.uuid().nullish() })
      .parse(request.body);
    const { warrantyClaimId, ...body } = parsed;

    let contactName = body.contactName ?? '';
    let contactPhone = body.contactPhone ?? null;
    let leadId = body.leadId ?? null;
    let address = body.address;
    // A visit booked from a project (inspection, walkthrough, snag check) carries the project's deal and lead.
    const spine = await resolveLinks(ctx.workspace.id, { leadId, dealId: body.dealId, projectId: body.projectId });
    if (spine.project) {
      contactName = contactName || spine.project.clientName;
      address = address ?? spine.project.siteAddress;
      contactPhone = contactPhone ?? spine.project.clientPhone;
    }
    leadId = spine.leadId;
    body.dealId = spine.dealId;
    if (body.dealId) {
      const [d] = await db.select().from(deal).where(and(eq(deal.id, body.dealId), eq(deal.workspaceId, ctx.workspace.id)));
      if (!d) throw badRequest('That deal does not exist.');
      leadId = leadId ?? d.leadId;
      contactName = contactName || d.name;
    }
    if (leadId) {
      const [l] = await db.select().from(lead).where(and(eq(lead.id, leadId), eq(lead.workspaceId, ctx.workspace.id)));
      if (!l) throw badRequest('That lead does not exist.');
      contactName = contactName || l.name;
      contactPhone = contactPhone ?? l.phone;
      address = address ?? ([l.locality, l.city].filter(Boolean).join(', ') || null);
      // The enquiry's flat type carries onto the visit.
      if (!body.bhk && l.configuration) body.bhk = l.configuration;
    }
    if (!contactName) throw badRequest('Enter who you are visiting.');
    const assignedTo = body.assignedTo === undefined ? ctx.user.id : body.assignedTo;
    if (assignedTo) await assertActiveMember(ctx, assignedTo);
    // A service visit for a warranty claim: booking it marks the claim scheduled.
    if (warrantyClaimId) {
      const [claim] = await db.select({ id: warrantyClaim.id }).from(warrantyClaim).where(and(eq(warrantyClaim.id, warrantyClaimId), eq(warrantyClaim.workspaceId, ctx.workspace.id), eq(warrantyClaim.projectId, body.projectId ?? sql`null`)));
      if (!claim) throw badRequest('That warranty claim is not on this project.');
    }

    const created = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`visits:${ctx.workspace.id}`}))`);
      const [max] = await tx
        .select({ value: sql<number>`coalesce(max(${siteVisit.number}), 0)::int` })
        .from(siteVisit)
        .where(eq(siteVisit.workspaceId, ctx.workspace.id));
      const [row] = await tx
        .insert(siteVisit)
        .values({
          ...body,
          custom,
          contactName,
          contactPhone,
          leadId,
          address,
          assignedTo,
          scheduledAt: new Date(body.scheduledAt),
          number: (max?.value ?? 0) + 1,
          workspaceId: ctx.workspace.id,
          createdBy: ctx.user.id,
        })
        .returning();
      if (warrantyClaimId) await tx.update(warrantyClaim).set({ visitId: row!.id, status: 'scheduled' }).where(eq(warrantyClaim.id, warrantyClaimId));
      return row!;
    });
    await logOnLead(ctx, leadId, `Site visit ${visitNumber(created.number)} scheduled for ${istDateTime.format(created.scheduledAt)} (${purposeLabel(created.purpose)})`);
    await notify([created.assignedTo], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'assigned', action: 'assigned you a site visit', recordType: 'visit', recordLabel: `${visitNumber(created.number)} ${created.contactName}`, link: `/app/site-visits/${created.id}`, snippet: `${istDateTime.format(created.scheduledAt)} · ${purposeLabel(created.purpose)}` });
    return reply.code(201).send({ visit: created });
  });

  app.get<{ Params: { id: string } }>('/api/site-visits/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'site_visits.view');
    const visit = await loadVisit(ctx, request.params.id);
    const [rooms, [assigned], [linkedLead], [linkedDeal]] = await Promise.all([
      db.select().from(siteRoom).where(eq(siteRoom.visitId, visit.id)).orderBy(asc(siteRoom.position), asc(siteRoom.createdAt)),
      visit.assignedTo ? db.select({ name: user.name }).from(user).where(eq(user.id, visit.assignedTo)) : Promise.resolve([]),
      visit.leadId ? db.select({ id: lead.id, number: lead.number, name: lead.name }).from(lead).where(eq(lead.id, visit.leadId)) : Promise.resolve([]),
      visit.dealId ? db.select({ id: deal.id, number: deal.number, name: deal.name }).from(deal).where(eq(deal.id, visit.dealId)) : Promise.resolve([]),
    ]);
    // Areas from the measured rooms: carpet area (rooms that count under RERA) and the total measured floor.
    const area = (r: typeof siteRoom.$inferSelect) => (r.lengthFt && r.widthFt ? r.lengthFt * r.widthFt : 0);
    const areas = { carpetSqft: Math.round(rooms.filter((r) => r.inCarpet).reduce((x, r) => x + area(r), 0)), floorSqft: Math.round(rooms.reduce((x, r) => x + area(r), 0)) };
    const features = rooms.length ? await db.select().from(siteRoomFeature).where(inArray(siteRoomFeature.roomId, rooms.map((r) => r.id))).orderBy(asc(siteRoomFeature.position), asc(siteRoomFeature.createdAt)) : [];
    // How far apart check-in and check-out were, in metres (Buildertrend's time clock with GPS).
    const moved = visit.checkInLat != null && visit.checkInLng != null && visit.checkOutLat != null && visit.checkOutLng != null ? Math.round(metres(visit.checkInLat, visit.checkInLng, visit.checkOutLat, visit.checkOutLng)) : null;
    return {
      visit: { ...visit, address: cleanAddress(visit.address), assignedName: assigned?.name ?? null, checkMovedM: moved },
      rooms: rooms.map((r) => ({ ...r, features: features.filter((f) => f.roomId === r.id) })),
      areas,
      lead: linkedLead ?? null,
      deal: linkedDeal ?? null,
    };
  });

  app.patch<{ Params: { id: string } }>('/api/site-visits/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'site_visits.edit');
    const current = await loadVisit(ctx, request.params.id);
    const body = z.object(visitFields).omit({ leadId: true, dealId: true }).partial().parse(request.body);
    const customIn = customBody.parse((request.body as { custom?: unknown } | null)?.custom);
    const customNext = customIn === undefined ? null : await cleanCustom(ctx.workspace.id, 'site_visit', customIn, current.custom);
    if (customNext) await db.update(siteVisit).set({ custom: customNext }).where(eq(siteVisit.id, current.id));
    if (body.assignedTo) await assertActiveMember(ctx, body.assignedTo);
    const { scheduledAt, ...rest } = body;
    const [updated] = await db
      .update(siteVisit)
      .set({ ...rest, ...(scheduledAt ? { scheduledAt: new Date(scheduledAt) } : {}) })
      .where(eq(siteVisit.id, current.id))
      .returning();
    if (scheduledAt && new Date(scheduledAt).getTime() !== current.scheduledAt.getTime()) {
      await logOnLead(ctx, current.leadId, `Site visit ${visitNumber(current.number)} moved to ${istDateTime.format(new Date(scheduledAt))}`);
    }
    if (body.status && body.status !== current.status && body.status !== 'scheduled') {
      await reopenClaim(current.id);
      await logOnLead(ctx, current.leadId, `Site visit ${visitNumber(current.number)} ${body.status === 'cancelled' ? 'cancelled' : 'marked as client not available'}`);
    }
    return { visit: updated };
  });

  /** Check in at the site. The phone's location is optional (people may refuse it). */
  app.post<{ Params: { id: string } }>('/api/site-visits/:id/check-in', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'site_visits.edit');
    const current = await loadVisit(ctx, request.params.id);
    if (current.status !== 'scheduled') throw badRequest('This visit is not waiting for a check-in.');
    const body = z.object({ lat: z.number().min(-90).max(90).optional(), lng: z.number().min(-180).max(180).optional() }).parse(request.body ?? {});
    const [updated] = await db
      .update(siteVisit)
      .set({ status: 'checked_in', checkInAt: now(), checkInLat: body.lat ?? null, checkInLng: body.lng ?? null })
      .where(eq(siteVisit.id, current.id))
      .returning();
    return { visit: updated };
  });

  app.post<{ Params: { id: string } }>('/api/site-visits/:id/complete', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'site_visits.edit');
    const current = await loadVisit(ctx, request.params.id);
    if (current.status === 'completed' || current.status === 'cancelled') throw badRequest('This visit is already closed.');
    // A visit can only be completed once it has started: checked in, or its time has come.
    if (current.status !== 'checked_in' && current.scheduledAt.getTime() > nowMs() + 30 * 60 * 1000) {
      throw badRequest('This visit is in the future. Check in when you reach the site, or reschedule it.');
    }
    const body = z
      .object({
        result: z.enum(['measured', 'partly_measured', 'client_absent', 'rescheduled', 'site_not_ready', 'cancelled']).default('measured'),
        outcome: z.string().trim().min(1, 'Write what happened at the visit.').max(4000),
        nextStep: text(1000),
        rescheduleAt: z.iso.datetime({ offset: true }).nullish(),
        lat: z.number().min(-90).max(90).optional(),
        lng: z.number().min(-180).max(180).optional(),
      })
      .parse(request.body ?? {});
    if (body.result === 'rescheduled' && !body.rescheduleAt) throw badRequest('Pick the new date and time for the visit.');
    const [updated] = await db
      .update(siteVisit)
      .set({ status: body.result === 'cancelled' ? 'cancelled' : body.result === 'client_absent' ? 'no_show' : 'completed', result: body.result, checkOutAt: now(), checkOutLat: body.lat ?? null, checkOutLng: body.lng ?? null, checkInAt: current.checkInAt ?? now(), outcome: body.outcome ?? current.outcome, nextStep: body.nextStep ?? current.nextStep })
      .where(eq(siteVisit.id, current.id))
      .returning();
    const rooms = await db.select({ id: siteRoom.id }).from(siteRoom).where(eq(siteRoom.visitId, current.id));
    await logOnLead(
      ctx,
      current.leadId,
      [body.result === 'measured' ? `Site visit ${visitNumber(current.number)} completed` : `Site visit ${visitNumber(current.number)}: ${resultText[body.result]}`, rooms.length ? `${rooms.length} rooms measured` : null, body.outcome].filter(Boolean).join('. '),
    );
    // Measuring fills the enquiry: carpet area and flat type, where the lead has none yet, so quotes and the deal use them.
    if ((body.result === 'measured' || body.result === 'partly_measured') && current.leadId) {
      const all = await db.select().from(siteRoom).where(eq(siteRoom.visitId, current.id));
      const carpet = Math.round(all.filter((r) => r.inCarpet).reduce((x, r) => x + (r.lengthFt && r.widthFt ? r.lengthFt * r.widthFt : 0), 0));
      const [l] = await db.select({ carpetArea: lead.carpetArea, configuration: lead.configuration }).from(lead).where(eq(lead.id, current.leadId));
      const patch = { ...(l?.carpetArea == null && carpet ? { carpetArea: carpet } : {}), ...(l && !l.configuration && current.bhk ? { configuration: current.bhk } : {}) };
      if (l && Object.keys(patch).length) await db.update(lead).set(patch).where(eq(lead.id, current.leadId));
    }
    // A rescheduled visit books the next one at once, with the same people, site and notes, so it shows on the calendar.
    let next: typeof siteVisit.$inferSelect | null = null;
    if (body.result === 'rescheduled' && body.rescheduleAt) {
      const [max] = await db.select({ n: sql<number>`coalesce(max(${siteVisit.number}), 0)::int` }).from(siteVisit).where(eq(siteVisit.workspaceId, ctx.workspace.id));
      const { id: _i, number: _n, createdAt: _c, updatedAt: _u, checkInAt: _ci, checkOutAt: _co, checkInLat: _la, checkInLng: _lo, checkOutLat: _xa, checkOutLng: _xo, outcome: _o, result: _r, status: _s, ...copy } = current;
      const [row] = await db.insert(siteVisit).values({ ...copy, number: (max?.n ?? 0) + 1, scheduledAt: new Date(body.rescheduleAt), status: 'scheduled', createdBy: ctx.user.id }).returning();
      next = row ?? null;
    }
    // A warranty claim follows its service visit: the new date when rescheduled, open again when it did not happen.
    if (next) await db.update(warrantyClaim).set({ visitId: next.id }).where(eq(warrantyClaim.visitId, current.id));
    else if (body.result === 'cancelled' || body.result === 'client_absent') await reopenClaim(current.id);
    return { visit: updated, next };
  });

  app.delete<{ Params: { id: string } }>('/api/site-visits/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'site_visits.delete');
    const current = await loadVisit(ctx, request.params.id);
    await reopenClaim(current.id);
    await db.delete(siteVisit).where(eq(siteVisit.id, current.id));
    return reply.code(204).send();
  });

  app.post<{ Params: { id: string } }>('/api/site-visits/:id/rooms', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'site_visits.edit');
    const visit = await loadVisit(ctx, request.params.id);
    const body = roomBody.parse(request.body);
    const [max] = await db.select({ value: sql<number>`coalesce(max(${siteRoom.position}), -1)::int` }).from(siteRoom).where(eq(siteRoom.visitId, visit.id));
    const [room] = await db.insert(siteRoom).values({ ...body, visitId: visit.id, position: (max?.value ?? -1) + 1 }).returning();
    return reply.code(201).send({ room });
  });

  app.patch<{ Params: { id: string; roomId: string } }>('/api/site-visits/:id/rooms/:roomId', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'site_visits.edit');
    const visit = await loadVisit(ctx, request.params.id);
    const roomId = z.uuid().parse(request.params.roomId);
    const body = roomBody.partial().parse(request.body);
    const [room] = await db.update(siteRoom).set(body).where(and(eq(siteRoom.id, roomId), eq(siteRoom.visitId, visit.id))).returning();
    if (!room) throw notFound('Room');
    return { room };
  });

  app.delete<{ Params: { id: string; roomId: string } }>('/api/site-visits/:id/rooms/:roomId', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'site_visits.edit');
    const visit = await loadVisit(ctx, request.params.id);
    const roomId = z.uuid().parse(request.params.roomId);
    await db.delete(siteRoom).where(and(eq(siteRoom.id, roomId), eq(siteRoom.visitId, visit.id)));
    return reply.code(204).send();
  });

  // ---------- Openings, structure and service points on a room's walls (magicplan) ----------
  const featureBody = z.object({
    kind: z.enum(featureKinds),
    wall: z.number().int().min(1).max(4).nullish(),
    widthFt: z.number().min(0).max(500).nullish(),
    heightFt: z.number().min(0).max(500).nullish(),
    levelFt: z.number().min(0).max(500).nullish(),
    offsetFt: z.number().min(0).max(500).nullish(),
    count: z.number().int().min(1).max(500).default(1),
    notes: z.string().trim().max(500).nullish().transform((v) => v || null),
  });
  const loadRoom = async (visitId: string, roomId: string) => {
    const [room] = await db.select().from(siteRoom).where(and(eq(siteRoom.id, z.uuid().parse(roomId)), eq(siteRoom.visitId, visitId)));
    if (!room) throw notFound('Room');
    return room;
  };

  app.post<{ Params: { id: string; roomId: string } }>('/api/site-visits/:id/rooms/:roomId/features', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'site_visits.edit');
    const visit = await loadVisit(ctx, request.params.id);
    const room = await loadRoom(visit.id, request.params.roomId);
    const body = featureBody.parse(request.body);
    const [max] = await db.select({ value: sql<number>`coalesce(max(${siteRoomFeature.position}), -1)::int` }).from(siteRoomFeature).where(eq(siteRoomFeature.roomId, room.id));
    const [feature] = await db.insert(siteRoomFeature).values({ ...body, roomId: room.id, position: (max?.value ?? -1) + 1 }).returning();
    return reply.code(201).send({ feature });
  });

  app.patch<{ Params: { id: string; roomId: string; featureId: string } }>('/api/site-visits/:id/rooms/:roomId/features/:featureId', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'site_visits.edit');
    const visit = await loadVisit(ctx, request.params.id);
    const room = await loadRoom(visit.id, request.params.roomId);
    const body = featureBody.partial().parse(request.body);
    const [feature] = await db.update(siteRoomFeature).set(body).where(and(eq(siteRoomFeature.id, z.uuid().parse(request.params.featureId)), eq(siteRoomFeature.roomId, room.id))).returning();
    if (!feature) throw notFound('Opening');
    return { feature };
  });

  app.delete<{ Params: { id: string; roomId: string; featureId: string } }>('/api/site-visits/:id/rooms/:roomId/features/:featureId', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'site_visits.edit');
    const visit = await loadVisit(ctx, request.params.id);
    const room = await loadRoom(visit.id, request.params.roomId);
    await db.delete(siteRoomFeature).where(and(eq(siteRoomFeature.id, z.uuid().parse(request.params.featureId)), eq(siteRoomFeature.roomId, room.id)));
    return reply.code(204).send();
  });
}

/** What can sit on a room's walls: openings, structure and service points. */
export const featureKinds = ['door', 'window', 'opening', 'niche', 'beam', 'column', 'electrical', 'switchboard', 'plumbing', 'ac', 'gas'] as const;

/** Distance between two points on the earth, in metres (haversine). */
export function metres(lat1: number, lng1: number, lat2: number, lng2: number) {
  const r = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(a));
}
