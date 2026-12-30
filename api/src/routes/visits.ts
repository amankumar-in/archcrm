import { among, peopleFor, sees, projectScope } from '../lib/record-access.js';
import { cleanAddress } from '../lib/address.js';
import { resolveLinks } from '../lib/spine.js';
import { likeTerm, recordNumber } from '../lib/search.js';
import { notify } from '../lib/notify.js';
import { now, nowMs, sqlStartOfTodayIst } from '../lib/clock.js';
import { ilike, inArray, isNull, or, and, asc, desc, eq, gte, lt, sql, type SQL } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { configurations } from '../modules/lead-options.js';
import { cleanCustom, customBody } from '../lib/custom-fields.js';
import { db } from '../db/client.js';
import { contactBase, dealBase, earlyLead, leadBase } from '../lib/counts.js';
import { contact, pipelineStage, project, deal, lead, leadActivity, membership, siteRoom, siteRoomFeature, siteItem, siteVisit, siteVisitNote, user, warrantyClaim } from '../db/schema/index.js';
import { isGoogleMapsUrl, metres, placeVisit, splitMapsLink } from '../lib/geo.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, notFound } from '../lib/errors.js';
import { loadDeal, moveAlong, setDealAside } from './deals.js';
import { loadLead } from './leads.js';
import { loadProject } from './projects.js';
import { addTaskFor } from './tasks.js';
import { findOrCreateClient, loadContact } from './contacts.js';
import { normalizePhone } from '../lib/phone.js';
import { changedElsewhere, mergeEdit, sameValue, type FieldClash } from '../lib/merge-edit.js';
import { capturedAt, hasChangeId } from '../lib/sent-changes.js';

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

const visitNumber = (n: number) => `SV-${String(n).padStart(4, '0')}`;
const istDateTime = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** Assigned person or creator can see a visit when the role only sees own records. */
const canSee = (ctx: WorkspaceContext, v: { assignedTo: string | null; createdBy: string | null }) =>
  sees(ctx, v.assignedTo, v.createdBy);
const scope = (ctx: WorkspaceContext) =>
  among(ctx, siteVisit.assignedTo, siteVisit.createdBy);

/** A person's visits: booked on them, or on any of their leads, deals and projects. */
export const visitOfContact = (contactId: string) =>
  sql`(${siteVisit.contactId} = ${contactId} or ${siteVisit.leadId} in (select id from lead where contact_id = ${contactId}) or ${siteVisit.dealId} in (select id from deal where contact_id = ${contactId}) or ${siteVisit.projectId} in (select id from project where contact_id = ${contactId}))`;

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

/** A Google Maps link pasted as the address is the map link; what is left is the address. */
function linkOutOfAddress(v: { address?: string | null; mapsUrl?: string | null }) {
  const { text: words, mapsUrl } = splitMapsLink(v.address ?? '');
  if (!mapsUrl) return;
  v.address = words || null;
  v.mapsUrl = mapsUrl;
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
  contactId: z.uuid().nullish(),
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
  if (!leadId) return null;
  const [row] = await db.insert(leadActivity).values({ workspaceId: ctx.workspace.id, leadId, type: 'note', body, createdBy: ctx.user.id }).returning({ id: leadActivity.id });
  return row?.id ?? null;
}

/** Visits made to win work, not to run or finish it. */
const salesPurposes = new Set(['first_meeting', 'measurement', 'design_presentation']);

/** A client with nothing open who books one of these is a new enquiry, so it is put in Leads. Null when they already have open work. */
async function leadForVisit(ctx: WorkspaceContext, contactId: string) {
  const person = await loadContact(ctx, contactId);
  if (person.type !== 'client') return null;
  const row = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${ctx.workspace.id}))`);
    const res = await tx.execute(sql`select
      (exists (select 1 from lead where contact_id = ${contactId} and archived_at is null and status not in ('converted','unqualified'))
        or exists (select 1 from deal d join pipeline_stage s on s.id = d.stage_id where d.contact_id = ${contactId} and d.archived_at is null and s.kind = 'open')
        or exists (select 1 from project where contact_id = ${contactId} and status in ('planning','in_progress','on_hold'))) as busy,
      exists (select 1 from project where contact_id = ${contactId}) as past,
      (select coalesce(max(number), 0)::int + 1 from lead where workspace_id = ${ctx.workspace.id}) as next`);
    const at = res.rows[0] as { busy: boolean; past: boolean; next: number };
    if (at.busy) return null;
    const [made] = await tx
      .insert(lead)
      .values({ workspaceId: ctx.workspace.id, number: at.next, name: person.name, phone: person.phone, email: person.email, city: person.city, contactId, source: at.past ? 'existing_client' : 'other', status: 'contacted', ownerId: person.ownerId ?? ctx.user.id, createdBy: ctx.user.id })
      .returning({ id: lead.id, number: lead.number });
    await tx.insert(leadActivity).values({ workspaceId: ctx.workspace.id, leadId: made!.id, type: 'created', body: 'Added from a site visit', createdBy: ctx.user.id });
    return made!;
  });
  return row;
}

/**
 * Booking the first visit moved the lead into Site visit. When that visit is cancelled and nothing else has happened there,
 * the lead was never visited, so it goes back to Contacted.
 */
async function visitFellThrough(ctx: WorkspaceContext, v: typeof siteVisit.$inferSelect) {
  if (!v.leadId) return;
  const r = await db.execute(sql`select 1 from deal d join pipeline_stage s on s.id = d.stage_id join lead l on l.id = d.lead_id
    where d.lead_id = ${v.leadId} and l.status = 'converted' and d.archived_at is null and s.kind = 'open' and lower(s.name) = 'site visit' and d.value is null
      and not exists (select 1 from site_visit o where o.id <> ${v.id} and o.status <> 'cancelled' and (o.lead_id = d.lead_id or o.deal_id = d.id))
      and not exists (select 1 from quotation q where q.deal_id = d.id or q.lead_id = d.lead_id)
      and not exists (select 1 from deal_activity a where a.deal_id = d.id and a.type = 'stage')`);
  if (!r.rows.length || !ctx.permissions.has('deals.edit')) return;
  const { followUpAt } = await setDealAside(ctx, v.leadId, null);
  await db.update(lead).set({ status: 'contacted', nextFollowUpAt: followUpAt }).where(eq(lead.id, v.leadId));
}

/** Booked for a time that has passed and never closed. A visit under way is late only from the next day. */
const overdueVisit = () =>
  sql`(${siteVisit.status} = 'scheduled' and ${siteVisit.scheduledAt} + ${siteVisit.durationMinutes} * interval '1 minute' < ${now().toISOString()}::timestamptz or ${siteVisit.status} = 'checked_in' and ${siteVisit.scheduledAt} < ${sqlStartOfTodayIst()})`;
const openVisit = sql`${siteVisit.status} in ('scheduled','checked_in')`;

const placeOf = (l: { locality: string | null; city: string | null }) => [l.locality, l.city].filter(Boolean).join(', ') || undefined;

/**
 * Who a visit or meeting can be for, one row per person with their running work (project, deal, lead), so the
 * same person is never listed four times. A project, deal or lead with no person on it is listed on its own.
 */
async function clientChoices(ctx: WorkspaceContext, q: string) {
  const like = likeTerm(q);
  const digits = q.replace(/\D/g, '');
  const phoneLike = digits.length >= 4 ? `%${digits}%` : null;
  const ws = ctx.workspace.id;
  const see = (p: 'contacts.view' | 'leads.view' | 'deals.view' | 'projects.view') => ctx.permissions.has(p);
  const liveProject = and(eq(project.workspaceId, ws), projectScope(ctx), inArray(project.status, ['planning', 'in_progress', 'on_hold']))!;
  const openDeal = and(dealBase(ctx), eq(pipelineStage.kind, 'open'))!;
  const people = see('contacts.view')
    ? await db
        .select({ id: contact.id, name: contact.name, phone: contact.phone, address: contact.address, city: contact.city })
        .from(contact)
        .where(
          and(
            contactBase(ctx),
            sql`${contact.type} <> 'vendor'`,
            q
              ? or(
                  ilike(contact.name, like),
                  phoneLike ? ilike(contact.phone, phoneLike) : undefined,
                  sql`${contact.id} in (select contact_id from project where workspace_id = ${ws} and name ilike ${like})`,
                  sql`${contact.id} in (select contact_id from deal where workspace_id = ${ws} and name ilike ${like})`,
                )
              : undefined,
          ),
        )
        .orderBy(desc(contact.updatedAt))
        .limit(8)
    : [];
  const ids = people.map((p) => p.id);
  const mine = <T extends { contactId: unknown }>(column: T['contactId'], name: Parameters<typeof ilike>[0]) =>
    or(ids.length ? inArray(column as never, ids) : sql`false`, and(sql`${column} is null`, q ? ilike(name, like) : sql`false`))!;
  const [projects, deals, leads] = await Promise.all([
    see('projects.view')
      ? db.select({ id: project.id, name: project.name, contactId: project.contactId, client: project.clientName, phone: project.clientPhone, address: project.siteAddress }).from(project).where(and(liveProject, mine(project.contactId, project.name))).orderBy(desc(project.number))
      : Promise.resolve([]),
    see('deals.view')
      ? db.select({ id: deal.id, name: deal.name, contactId: deal.contactId, leadId: deal.leadId, locality: lead.locality, city: lead.city, phone: lead.phone }).from(deal).innerJoin(pipelineStage, eq(pipelineStage.id, deal.stageId)).leftJoin(lead, eq(lead.id, deal.leadId)).where(and(openDeal, mine(deal.contactId, deal.name))).orderBy(desc(deal.number))
      : Promise.resolve([]),
    see('leads.view')
      ? db.select({ id: lead.id, number: lead.number, name: lead.name, contactId: lead.contactId, phone: lead.phone, locality: lead.locality, city: lead.city, configuration: lead.configuration }).from(lead).where(and(leadBase(ctx), earlyLead, mine(lead.contactId, lead.name))).orderBy(desc(lead.number))
      : Promise.resolve([]),
  ]);
  const jobs = [
    ...projects.map((p) => ({ contactId: p.contactId, projectId: p.id, name: p.name, address: p.address ?? undefined, client: p.client, phone: p.phone })),
    ...deals.map((d) => ({ contactId: d.contactId, dealId: d.id, name: d.name, address: placeOf(d), client: d.name, phone: d.phone })),
    ...leads.map((l) => ({ contactId: l.contactId, leadId: l.id, name: `Lead L-${String(l.number).padStart(4, '0')}`, address: placeOf(l), client: l.name, phone: l.phone })),
  ];
  const work = ({ contactId: _c, client: _n, phone: _p, ...w }: (typeof jobs)[number]) => w;
  return [
    ...people.map((p) => {
      const works = jobs.filter((j) => j.contactId === p.id);
      return { contactId: p.id, name: p.name, phone: p.phone, area: [p.address, p.city].filter(Boolean).join(', ') || undefined, works: works.map(work) };
    }),
    ...jobs.filter((j) => !j.contactId).slice(0, 6).map((j) => ({ name: j.client, phone: j.phone, area: j.address, works: [work(j)] })),
  ];
}

/** The same shape for one record, when the window is opened from it. */
async function clientOfRecord(ctx: WorkspaceContext, of: { leadId?: string; dealId?: string; projectId?: string; contactId?: string }) {
  const ws = ctx.workspace.id;
  if (of.contactId) {
    const p = await loadContact(ctx, of.contactId);
    const all = await clientChoices(ctx, p.name);
    return all.find((c) => 'contactId' in c && c.contactId === p.id) ?? { contactId: p.id, name: p.name, phone: p.phone, area: [p.address, p.city].filter(Boolean).join(', ') || undefined, works: [] };
  }
  if (of.projectId) {
    const [p] = await db.select().from(project).where(and(eq(project.id, of.projectId), eq(project.workspaceId, ws), projectScope(ctx)));
    if (!p) throw notFound('Project');
    return { projectId: p.id, contactId: p.contactId ?? undefined, name: p.clientName, ref: `P-${String(p.number).padStart(4, '0')}`, phone: p.clientPhone, area: p.siteAddress ?? undefined };
  }
  if (of.dealId) {
    const [d] = await db.select({ id: deal.id, number: deal.number, name: deal.name, contactId: deal.contactId, phone: lead.phone, locality: lead.locality, city: lead.city, configuration: lead.configuration }).from(deal).leftJoin(lead, eq(lead.id, deal.leadId)).where(and(eq(deal.id, of.dealId), dealBase(ctx)));
    if (!d) throw notFound('Lead');
    return { dealId: d.id, contactId: d.contactId ?? undefined, name: d.name, ref: `D-${String(d.number).padStart(4, '0')}`, phone: d.phone, area: placeOf(d), configuration: d.configuration };
  }
  const [l] = await db.select().from(lead).where(and(eq(lead.id, of.leadId!), leadBase(ctx)));
  if (!l) throw notFound('Lead');
  return { leadId: l.id, contactId: l.contactId ?? undefined, name: l.name, ref: `L-${String(l.number).padStart(4, '0')}`, phone: l.phone, area: placeOf(l), configuration: l.configuration };
}

export async function visitRoutes(app: FastifyInstance) {
  app.get('/api/site-visits/clients', async (request) => {
    const ctx = await requireMember(request);
    if (!ctx.permissions.has('calendar.create')) assertCan(ctx, 'site_visits.create');
    const q = z.object({ q: z.string().trim().max(100).default(''), leadId: z.uuid().optional(), dealId: z.uuid().optional(), projectId: z.uuid().optional(), contactId: z.uuid().optional() }).parse(request.query);
    if (q.leadId || q.dealId || q.projectId || q.contactId) return { clients: [await clientOfRecord(ctx, q)] };
    return { clients: await clientChoices(ctx, q.q) };
  });

  app.get('/api/site-visits/options', async (request) => {
    await requireMember(request);
    return { purposes: visitPurposes };
  });

  app.get('/api/site-visits', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'site_visits.view');
    const q = z
      .object({
        range: z.enum(['today', 'overdue', 'upcoming', 'scheduled', 'open', 'past', 'all']).default('upcoming'),
        assigned: z.enum(['me', 'all']).default('all'),
        leadId: z.uuid().optional(),
        dealId: z.uuid().optional(),
        projectId: z.uuid().optional(),
        contactId: z.uuid().optional(),
        q: z.string().trim().max(100).optional(),
        /** One day's visits (India date), for the day route. */
        day: z.iso.date().optional(),
        person: z.string().max(60).optional(),
      })
      .parse(request.query);
    const filters: (SQL | undefined)[] = [eq(siteVisit.workspaceId, ctx.workspace.id), scope(ctx)];
    if (q.day) filters.push(sql`(${siteVisit.scheduledAt} at time zone 'Asia/Kolkata')::date = ${q.day}::date`);
    if (q.person) filters.push(inArray(siteVisit.assignedTo, peopleFor(ctx, q.person)!));
    if (q.q) {
      const n = recordNumber(q.q, 'SV|V');
      filters.push(or(ilike(siteVisit.contactName, likeTerm(q.q)), ilike(siteVisit.address, likeTerm(q.q)), n ? eq(siteVisit.number, n) : undefined));
    }
    if (q.assigned === 'me') filters.push(eq(siteVisit.assignedTo, ctx.user.id));
    if (q.leadId) filters.push(eq(siteVisit.leadId, q.leadId));
    if (q.dealId) filters.push(eq(siteVisit.dealId, q.dealId));
    if (q.projectId) filters.push(eq(siteVisit.projectId, q.projectId));
    if (q.contactId) filters.push(visitOfContact(q.contactId));
    // How many are overdue for the same person, whichever view is open, for the tab.
    const [late] = await db.select({ n: sql<number>`count(*)::int` }).from(siteVisit).where(and(...filters, overdueVisit()));
    if (q.day) q.range = 'all';
    if (q.range === 'today') filters.push(gte(siteVisit.scheduledAt, sqlStartOfTodayIst()), lt(siteVisit.scheduledAt, sql`${sqlStartOfTodayIst()} + interval '1 day'`));
    if (q.range === 'overdue') filters.push(overdueVisit());
    // Open: everything still to be done, so what is overdue heads the list (earliest first).
    if (q.range === 'open') filters.push(openVisit);
    // Scheduled: still to happen. A visit is here or under Overdue, never both.
    if (q.range === 'scheduled') filters.push(openVisit, sql`not coalesce(${overdueVisit()}, false)`);
    // Upcoming: still to happen (scheduled or in progress) from today on.
    if (q.range === 'upcoming') filters.push(gte(siteVisit.scheduledAt, sqlStartOfTodayIst()), openVisit);
    // Past: finished, cancelled or not available. A visit nobody closed is overdue, not past.
    if (q.range === 'past') filters.push(sql`${siteVisit.status} in ('completed','cancelled','no_show')`);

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
        late: sql<boolean>`coalesce(${overdueVisit()}, false)`,
      })
      .from(siteVisit)
      .leftJoin(user, eq(user.id, siteVisit.assignedTo))
      .where(and(...filters))
      .orderBy(q.range === 'past' ? desc(siteVisit.scheduledAt) : asc(siteVisit.scheduledAt))
      .limit(200);
    return { visits: visits.map((v) => ({ ...v, address: cleanAddress(v.address) })), overdue: late!.n };
  });

  /** Rooms measured for one job or person, by visit, newest first. */
  app.get('/api/site-visits/measurements', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'site_visits.view');
    const id = z.uuid().optional();
    const q = z.object({ leadId: id, dealId: id, projectId: id, contactId: id }).refine((x) => Object.values(x).some(Boolean)).parse(request.query);
    // Whoever may open the job may read its sizes, whoever measured them: the designer was rarely at the visit.
    if (q.projectId) await loadProject(ctx, q.projectId);
    else if (q.dealId) await loadDeal(ctx, q.dealId);
    else if (q.leadId) await loadLead(ctx, q.leadId);
    const of = q.projectId
      ? sql`(${siteVisit.projectId} = ${q.projectId} or ${siteVisit.dealId} = (select deal_id from project where id = ${q.projectId}) or ${siteVisit.leadId} = (select coalesce(p.lead_id, d.lead_id) from project p left join deal d on d.id = p.deal_id where p.id = ${q.projectId}))`
      : q.dealId
        ? sql`(${siteVisit.dealId} = ${q.dealId} or ${siteVisit.leadId} = (select lead_id from deal where id = ${q.dealId}))`
        : q.leadId
          ? sql`(${siteVisit.leadId} = ${q.leadId} or ${siteVisit.dealId} in (select id from deal where lead_id = ${q.leadId}))`
          : visitOfContact(q.contactId!);
    const visits = await db
      .select({ id: siteVisit.id, number: siteVisit.number, scheduledAt: siteVisit.scheduledAt, by: user.name })
      .from(siteVisit)
      .leftJoin(user, eq(user.id, siteVisit.assignedTo))
      .where(and(eq(siteVisit.workspaceId, ctx.workspace.id), q.contactId ? scope(ctx) : undefined, of, sql`exists (select 1 from site_room r where r.visit_id = ${siteVisit.id})`))
      .orderBy(desc(siteVisit.scheduledAt))
      .limit(20);
    if (!visits.length) return { visits: [] };
    const rooms = await db.select().from(siteRoom).where(inArray(siteRoom.visitId, visits.map((v) => v.id))).orderBy(asc(siteRoom.position), asc(siteRoom.createdAt));
    const features = rooms.length ? await db.select().from(siteRoomFeature).where(inArray(siteRoomFeature.roomId, rooms.map((r) => r.id))) : [];
    const items = rooms.length ? await db.select().from(siteItem).where(inArray(siteItem.roomId, rooms.map((r) => r.id))).orderBy(asc(siteItem.position), asc(siteItem.createdAt)) : [];
    return { visits: visits.map((v) => ({ ...v, rooms: rooms.filter((r) => r.visitId === v.id).map((r) => ({ ...r, features: features.filter((f) => f.roomId === r.id), items: items.filter((f) => f.roomId === r.id) })) })) };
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
    linkOutOfAddress(body);

    let contactName = body.contactName ?? '';
    let contactPhone = body.contactPhone ?? null;
    let leadId = body.leadId ?? null;
    let address = body.address;
    // A visit booked from a project (inspection, walkthrough, snag check) carries the project's deal and lead.
    const spine = await resolveLinks(ctx.workspace.id, { leadId, dealId: body.dealId, projectId: body.projectId });
    if (spine.project) {
      contactName = contactName || spine.project.clientName;
      address = address ?? (body.mapsUrl ? null : spine.project.siteAddress);
      contactPhone = contactPhone ?? spine.project.clientPhone;
    }
    leadId = spine.leadId;
    body.dealId = spine.dealId;
    if (body.dealId) {
      const [d] = await db.select().from(deal).where(and(eq(deal.id, body.dealId), eq(deal.workspaceId, ctx.workspace.id)));
      if (!d) throw badRequest('That lead does not exist.');
      leadId = leadId ?? d.leadId;
      contactName = contactName || d.name;
    }
    if (leadId) {
      const [l] = await db.select().from(lead).where(and(eq(lead.id, leadId), eq(lead.workspaceId, ctx.workspace.id)));
      if (!l) throw badRequest('That lead does not exist.');
      contactName = contactName || l.name;
      contactPhone = contactPhone ?? l.phone;
      address = address ?? (body.mapsUrl ? null : [l.locality, l.city].filter(Boolean).join(', ') || null);
      // The enquiry's flat type carries onto the visit.
      if (!body.bhk && l.configuration) body.bhk = l.configuration;
    }
    // Booked straight from the person in Contacts: their name, phone and address fill in what the visit does not say.
    if (body.contactId) {
      const person = await loadContact(ctx, body.contactId);
      contactName = contactName || person.name;
      contactPhone = contactPhone ?? person.phone;
      address = address ?? (body.mapsUrl ? null : [person.address, person.city].filter(Boolean).join(', ') || null);
    } else {
      // Otherwise the visit still belongs to the person behind the project, deal or lead.
      const r = await db.execute(sql`select coalesce((select contact_id from project where id = ${body.projectId ?? null}::uuid), (select contact_id from deal where id = ${body.dealId ?? null}::uuid), (select contact_id from lead where id = ${leadId}::uuid)) as id`);
      body.contactId = (r.rows[0] as { id: string | null } | undefined)?.id ?? null;
    }
    if (!contactName) throw badRequest('Enter who you are visiting.');
    // Someone new, given by name and phone: they go into Contacts, so the visit is linked to a person.
    if (!body.contactId && !leadId && !body.dealId && !body.projectId) {
      body.contactId = await findOrCreateClient(ctx, { name: contactName, phone: contactPhone, email: null, city: null, ownerId: ctx.user.id });
    }
    const newLead = body.contactId && !leadId && !body.dealId && !body.projectId && salesPurposes.has(body.purpose) ? await leadForVisit(ctx, body.contactId) : null;
    if (newLead) leadId = newLead.id;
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
    if (created.mapsUrl) void placeVisit(created.id, created.mapsUrl);
    // Someone who books a visit is past the first calls: the lead moves to the firm's Site visit stage.
    if (leadId && !body.dealId && !body.projectId && salesPurposes.has(body.purpose)) await moveAlong(ctx, leadId, 'site visit');
    await logOnLead(ctx, leadId, `Site visit ${visitNumber(created.number)} scheduled for ${istDateTime.format(created.scheduledAt)} (${purposeLabel(created.purpose)})`);
    await notify([created.assignedTo], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'assigned', action: `assigned you the site visit to ${created.contactName}, ${istDateTime.format(created.scheduledAt)}`, recordType: 'visit', recordLabel: `${visitNumber(created.number)} ${created.contactName}`, link: `/app/site-visits/${created.id}`, snippet: [purposeLabel(created.purpose), created.instructions].filter(Boolean).join(' · ').slice(0, 300) });
    return reply.code(201).send({ visit: created, newLead });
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
    const items = rooms.length ? await db.select().from(siteItem).where(inArray(siteItem.roomId, rooms.map((r) => r.id))).orderBy(asc(siteItem.position), asc(siteItem.createdAt)) : [];
    const notes = await db
      .select({ id: siteVisitNote.id, body: siteVisitNote.body, createdBy: siteVisitNote.createdBy, authorName: user.name, createdAt: siteVisitNote.createdAt, updatedAt: siteVisitNote.updatedAt })
      .from(siteVisitNote)
      .leftJoin(user, eq(user.id, siteVisitNote.createdBy))
      .where(eq(siteVisitNote.visitId, visit.id))
      .orderBy(desc(siteVisitNote.createdAt));
    // How far apart check-in and check-out were, in metres (Buildertrend's time clock with GPS).
    const moved = visit.checkInLat != null && visit.checkInLng != null && visit.checkOutLat != null && visit.checkOutLng != null ? Math.round(metres(visit.checkInLat, visit.checkInLng, visit.checkOutLat, visit.checkOutLng)) : null;
    return {
      visit: { ...visit, address: cleanAddress(visit.address), assignedName: assigned?.name ?? null, checkMovedM: moved },
      rooms: rooms.map((r) => ({ ...r, features: features.filter((f) => f.roomId === r.id), items: items.filter((f) => f.roomId === r.id) })),
      areas,
      notes,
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
    const { base, force } = editOf(request.body);
    const merged = mergeEdit(current, body, base, force);
    if (merged.clashes.length) throw clash(merged.clashes);
    const { scheduledAt, ...rest } = merged.set as typeof body;
    if (!Object.values(merged.set).some((x) => x !== undefined)) return { visit: customNext ? { ...current, custom: customNext } : current };
    // A new link says where the site is, so the old position goes.
    if (rest.address) linkOutOfAddress(rest);
    const newLink = rest.mapsUrl !== undefined && rest.mapsUrl !== current.mapsUrl;
    const [updated] = await db
      .update(siteVisit)
      .set({ ...rest, ...(newLink ? { lat: null, lng: null, geoFrom: null } : {}), ...(scheduledAt ? { scheduledAt: new Date(scheduledAt) } : {}) })
      .where(eq(siteVisit.id, current.id))
      .returning();
    if (newLink && rest.mapsUrl) await placeVisit(current.id, rest.mapsUrl);
    if (scheduledAt && new Date(scheduledAt).getTime() !== current.scheduledAt.getTime()) {
      await logOnLead(ctx, current.leadId, `Site visit ${visitNumber(current.number)} moved to ${istDateTime.format(new Date(scheduledAt))}`);
    }
    if (rest.status && rest.status !== current.status && rest.status !== 'scheduled') {
      await reopenClaim(current.id);
      await logOnLead(ctx, current.leadId, `Site visit ${visitNumber(current.number)} ${rest.status === 'cancelled' ? 'cancelled' : 'marked as client not available'}`);
      if (rest.status === 'cancelled') await visitFellThrough(ctx, current);
    }
    return { visit: updated };
  });

  /** Check in at the site. The phone's location is optional (people may refuse it). */
  app.post<{ Params: { id: string } }>('/api/site-visits/:id/check-in', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'site_visits.edit');
    const current = await loadVisit(ctx, request.params.id);
    const body = z.object({ lat: z.number().min(-90).max(90).optional(), lng: z.number().min(-180).max(180).optional(), force: z.boolean().optional() }).parse(request.body ?? {});
    const at = capturedAt(request);
    if (current.status !== 'scheduled') {
      if (!hasChangeId(request)) throw badRequest('This visit is not waiting for a check-in.');
      // The same check-in again after a lost answer.
      if (closeTo(current.checkInAt, at)) return { visit: current };
      if (!body.force) throw changedElsewhere(statusNow(current), { kind: 'closed', canForce: true, current: visitState(current) });
    }
    const [updated] = await db
      .update(siteVisit)
      .set({ status: current.status === 'completed' ? 'completed' : 'checked_in', checkInAt: at, checkInLat: body.lat ?? null, checkInLng: body.lng ?? null })
      .where(eq(siteVisit.id, current.id))
      .returning();
    return { visit: updated };
  });

  app.post<{ Params: { id: string } }>('/api/site-visits/:id/complete', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'site_visits.edit');
    const current = await loadVisit(ctx, request.params.id);
    const at = capturedAt(request);
    const { force } = editOf(request.body);
    if (current.status === 'completed' || current.status === 'cancelled') {
      if (!hasChangeId(request)) throw badRequest('This visit is already closed.');
      if (closeTo(current.checkOutAt, at)) return { visit: current, next: null };
      if (!force) throw changedElsewhere(statusNow(current), { kind: 'closed', canForce: true, current: visitState(current) });
    }
    // A visit can only be completed once it has started: checked in, or its time has come.
    if (current.status !== 'checked_in' && current.scheduledAt.getTime() > at.getTime() + 30 * 60 * 1000) {
      throw badRequest('This visit is in the future. Check in when you reach the site, or reschedule it.');
    }
    const body = z
      .object({
        result: z.enum(['measured', 'partly_measured', 'client_absent', 'rescheduled', 'site_not_ready', 'cancelled']).default('measured'),
        outcome: text(4000),
        nextStep: text(1000),
        /** Who does the next step: it becomes their task. */
        nextFor: z.string().max(80).nullish(),
        rescheduleAt: z.iso.datetime({ offset: true }).nullish(),
        lat: z.number().min(-90).max(90).optional(),
        lng: z.number().min(-180).max(180).optional(),
      })
      .parse(request.body ?? {});
    // A measured visit speaks for itself; one that went otherwise needs its reason.
    if (body.result !== 'measured' && !body.outcome) throw badRequest('Write what happened at the visit.');
    if (body.nextFor) await assertActiveMember(ctx, body.nextFor);
    if (body.result === 'rescheduled' && !body.rescheduleAt) throw badRequest('Pick the new date and time for the visit.');
    const [updated] = await db
      .update(siteVisit)
      .set({ status: body.result === 'cancelled' ? 'cancelled' : body.result === 'client_absent' ? 'no_show' : 'completed', result: body.result, checkOutAt: at, checkOutLat: body.lat ?? null, checkOutLng: body.lng ?? null, checkInAt: current.checkInAt ?? at, outcome: body.outcome ?? current.outcome, nextStep: body.nextStep ?? current.nextStep })
      .where(eq(siteVisit.id, current.id))
      .returning();
    const rooms = await db.select({ id: siteRoom.id }).from(siteRoom).where(eq(siteRoom.visitId, current.id));
    await logOnLead(
      ctx,
      current.leadId,
      [body.result === 'measured' ? `Site visit ${visitNumber(current.number)} completed` : `Site visit ${visitNumber(current.number)}: ${resultText[body.result]}`, rooms.length ? `${rooms.length} rooms measured` : null, body.outcome].filter(Boolean).join('. '),
    );
    // The flat type goes to the lead where it has none. The rooms measured are not its carpet area: they may be three of nine.
    if ((body.result === 'measured' || body.result === 'partly_measured') && current.leadId && current.bhk) {
      await db.update(lead).set({ configuration: current.bhk }).where(and(eq(lead.id, current.leadId), isNull(lead.configuration)));
    }
    // Someone who has been visited is past the first calls: the lead is in Site visit, or at least contacted.
    if (updated!.status === 'completed' && current.leadId && !current.projectId && !(await moveAlong(ctx, current.leadId, 'site visit'))) {
      await db.update(lead).set({ status: 'contacted' }).where(and(eq(lead.id, current.leadId), inArray(lead.status, ['new', 'attempting'])));
    }
    // What has to happen next is someone's task, not a line in the history.
    if (body.nextStep) {
      const to = body.nextFor ?? ctx.user.id;
      const made = await addTaskFor(ctx.workspace.id, ctx.user.id, { title: body.nextStep.slice(0, 200), dueAt: null, assignedTo: to, leadId: current.leadId, dealId: current.dealId, projectId: current.projectId, contactId: current.contactId });
      await notify([to], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'assigned', action: `assigned you “${made.title}” for ${current.contactName}`, recordType: 'task', recordLabel: `T-${made.number} ${made.title}`, link: `/app/tasks?task=${made.id}`, snippet: 'After the site visit' });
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
    if (body.result === 'cancelled') await visitFellThrough(ctx, current);
    // Whoever is selling the job hears that the sizes are in.
    if (updated!.status === 'completed' && current.leadId && !current.projectId) {
      const [l] = await db.select({ ownerId: lead.ownerId, name: lead.name, number: lead.number }).from(lead).where(eq(lead.id, current.leadId));
      if (l) await notify([l.ownerId], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'status', action: `finished the site visit to ${l.name}`, recordType: 'visit', recordLabel: `${visitNumber(current.number)} ${l.name}`, link: `/app/leads/${current.leadId}`, snippet: body.outcome ?? null });
    }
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
    const id = clientId(request.body);
    if (id) {
      const [have] = await db.select().from(siteRoom).where(eq(siteRoom.id, id));
      if (have) return sameParent(have.visitId === visit.id) && { room: have };
    }
    const [max] = await db.select({ value: sql<number>`coalesce(max(${siteRoom.position}), -1)::int` }).from(siteRoom).where(eq(siteRoom.visitId, visit.id));
    const [room] = await db.insert(siteRoom).values({ ...body, ...(id ? { id } : {}), visitId: visit.id, position: (max?.value ?? -1) + 1 }).returning();
    return reply.code(201).send({ room });
  });

  app.patch<{ Params: { id: string; roomId: string } }>('/api/site-visits/:id/rooms/:roomId', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'site_visits.edit');
    const visit = await loadVisit(ctx, request.params.id);
    const roomId = z.uuid().parse(request.params.roomId);
    const body = roomBody.partial().parse(request.body);
    const { base, force } = editOf(request.body);
    return db.transaction(async (tx) => {
      const [current] = await tx.select().from(siteRoom).where(and(eq(siteRoom.id, roomId), eq(siteRoom.visitId, visit.id))).for('update');
      if (!current) {
        if (!base) throw notFound('Room');
        const whole = roomBody.safeParse(request.body);
        if (!force || !whole.success) throw changedElsewhere('Someone else deleted this room.', { kind: 'deleted', canForce: whole.success });
        // Keep mine: the room comes back with these sizes.
        const [max] = await tx.select({ value: sql<number>`coalesce(max(${siteRoom.position}), -1)::int` }).from(siteRoom).where(eq(siteRoom.visitId, visit.id));
        const [back] = await tx.insert(siteRoom).values({ ...whole.data, id: roomId, visitId: visit.id, position: (max?.value ?? -1) + 1 }).onConflictDoNothing().returning();
        if (!back) throw notFound('Room');
        return { room: back };
      }
      const { set, clashes } = mergeEdit(current, body, base, force);
      if (clashes.length) throw clash(clashes);
      if (!Object.keys(set).length) return { room: current };
      const [room] = await tx.update(siteRoom).set(set).where(eq(siteRoom.id, current.id)).returning();
      return { room };
    });
  });

  app.delete<{ Params: { id: string; roomId: string } }>('/api/site-visits/:id/rooms/:roomId', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'site_visits.edit');
    const visit = await loadVisit(ctx, request.params.id);
    const roomId = z.uuid().parse(request.params.roomId);
    const { base, force } = editOf(request.body);
    if (base && !force) {
      const [current] = await db.select().from(siteRoom).where(and(eq(siteRoom.id, roomId), eq(siteRoom.visitId, visit.id)));
      const clashes = changedSince(current, base);
      if (clashes.length) throw changedElsewhere('Someone else changed this room after you saw it.', { kind: 'edited', canForce: true, clashes });
    }
    await db.delete(siteRoom).where(and(eq(siteRoom.id, roomId), eq(siteRoom.visitId, visit.id)));
    return reply.code(204).send();
  });

  const loadRoom = async (visitId: string, roomId: string) => {
    const [room] = await db.select().from(siteRoom).where(and(eq(siteRoom.id, z.uuid().parse(roomId)), eq(siteRoom.visitId, visitId)));
    if (!room) throw notFound('Room');
    return room;
  };

  // ---------- What is to be made in a room ----------
  const itemBody = z.object({
    name: z.string().trim().min(1, 'Choose the item.').max(120),
    material: z.string().trim().max(600).nullish().transform((v) => v || null),
    brand: z.string().trim().max(120).nullish().transform((v) => v || null),
    heightFt: z.number().positive().max(500).nullish(),
    widthFt: z.number().positive().max(500).nullish(),
    count: z.number().int().min(1).max(500).default(1),
    quantity: z.number().positive().max(1_000_000).nullish(),
    unit: z.string().trim().max(20).nullish().transform((v) => v || null),
    notes: z.string().trim().max(500).nullish().transform((v) => v || null),
  });
  app.post<{ Params: { id: string; roomId: string } }>('/api/site-visits/:id/rooms/:roomId/items', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'site_visits.edit');
    const visit = await loadVisit(ctx, request.params.id);
    const room = await loadRoom(visit.id, request.params.roomId);
    const body = itemBody.parse(request.body);
    const id = clientId(request.body);
    if (id) {
      const [have] = await db.select().from(siteItem).where(eq(siteItem.id, id));
      if (have) return sameParent(have.roomId === room.id) && { item: have };
    }
    const [max] = await db.select({ value: sql<number>`coalesce(max(${siteItem.position}), -1)::int` }).from(siteItem).where(eq(siteItem.roomId, room.id));
    const [item] = await db.insert(siteItem).values({ ...body, ...(id ? { id } : {}), roomId: room.id, position: (max?.value ?? -1) + 1 }).returning();
    return reply.code(201).send({ item });
  });

  app.patch<{ Params: { id: string; roomId: string; itemId: string } }>('/api/site-visits/:id/rooms/:roomId/items/:itemId', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'site_visits.edit');
    const visit = await loadVisit(ctx, request.params.id);
    const room = await loadRoom(visit.id, request.params.roomId);
    const body = itemBody.partial().parse(request.body);
    const { base, force } = editOf(request.body);
    const itemId = z.uuid().parse(request.params.itemId);
    return db.transaction(async (tx) => {
      const [current] = await tx.select().from(siteItem).where(and(eq(siteItem.id, itemId), eq(siteItem.roomId, room.id))).for('update');
      if (!current) {
        if (!base) throw notFound('Item');
        const whole = itemBody.safeParse(request.body);
        if (!force || !whole.success) throw changedElsewhere('Someone else deleted this item.', { kind: 'deleted', canForce: whole.success });
        const [back] = await tx.insert(siteItem).values({ ...whole.data, id: itemId, roomId: room.id }).onConflictDoNothing().returning();
        if (!back) throw notFound('Item');
        return { item: back };
      }
      const { set, clashes } = mergeEdit(current, body, base, force);
      if (clashes.length) throw clash(clashes);
      if (!Object.keys(set).length) return { item: current };
      const [item] = await tx.update(siteItem).set(set).where(eq(siteItem.id, current.id)).returning();
      return { item };
    });
  });

  app.delete<{ Params: { id: string; roomId: string; itemId: string } }>('/api/site-visits/:id/rooms/:roomId/items/:itemId', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'site_visits.edit');
    const visit = await loadVisit(ctx, request.params.id);
    const room = await loadRoom(visit.id, request.params.roomId);
    const itemId = z.uuid().parse(request.params.itemId);
    const { base, force } = editOf(request.body);
    if (base && !force) {
      const [current] = await db.select().from(siteItem).where(and(eq(siteItem.id, itemId), eq(siteItem.roomId, room.id)));
      const clashes = changedSince(current, base);
      if (clashes.length) throw changedElsewhere('Someone else changed this item after you saw it.', { kind: 'edited', canForce: true, clashes });
    }
    await db.delete(siteItem).where(and(eq(siteItem.id, itemId), eq(siteItem.roomId, room.id)));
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

  app.post<{ Params: { id: string; roomId: string } }>('/api/site-visits/:id/rooms/:roomId/features', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'site_visits.edit');
    const visit = await loadVisit(ctx, request.params.id);
    const room = await loadRoom(visit.id, request.params.roomId);
    const body = featureBody.parse(request.body);
    const id = clientId(request.body);
    if (id) {
      const [have] = await db.select().from(siteRoomFeature).where(eq(siteRoomFeature.id, id));
      if (have) return sameParent(have.roomId === room.id) && { feature: have };
    }
    const [max] = await db.select({ value: sql<number>`coalesce(max(${siteRoomFeature.position}), -1)::int` }).from(siteRoomFeature).where(eq(siteRoomFeature.roomId, room.id));
    const [feature] = await db.insert(siteRoomFeature).values({ ...body, ...(id ? { id } : {}), roomId: room.id, position: (max?.value ?? -1) + 1 }).returning();
    return reply.code(201).send({ feature });
  });

  app.patch<{ Params: { id: string; roomId: string; featureId: string } }>('/api/site-visits/:id/rooms/:roomId/features/:featureId', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'site_visits.edit');
    const visit = await loadVisit(ctx, request.params.id);
    const room = await loadRoom(visit.id, request.params.roomId);
    const body = featureBody.partial().parse(request.body);
    const { base, force } = editOf(request.body);
    const featureId = z.uuid().parse(request.params.featureId);
    return db.transaction(async (tx) => {
      const [current] = await tx.select().from(siteRoomFeature).where(and(eq(siteRoomFeature.id, featureId), eq(siteRoomFeature.roomId, room.id))).for('update');
      if (!current) {
        if (!base) throw notFound('Opening');
        const whole = featureBody.safeParse(request.body);
        if (!force || !whole.success) throw changedElsewhere('Someone else deleted this opening or fitting.', { kind: 'deleted', canForce: whole.success });
        const [max] = await tx.select({ value: sql<number>`coalesce(max(${siteRoomFeature.position}), -1)::int` }).from(siteRoomFeature).where(eq(siteRoomFeature.roomId, room.id));
        const [back] = await tx.insert(siteRoomFeature).values({ ...whole.data, id: featureId, roomId: room.id, position: (max?.value ?? -1) + 1 }).onConflictDoNothing().returning();
        if (!back) throw notFound('Opening');
        return { feature: back };
      }
      const { set, clashes } = mergeEdit(current, body, base, force);
      if (clashes.length) throw clash(clashes);
      if (!Object.keys(set).length) return { feature: current };
      const [feature] = await tx.update(siteRoomFeature).set(set).where(eq(siteRoomFeature.id, current.id)).returning();
      return { feature };
    });
  });

  app.delete<{ Params: { id: string; roomId: string; featureId: string } }>('/api/site-visits/:id/rooms/:roomId/features/:featureId', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'site_visits.edit');
    const visit = await loadVisit(ctx, request.params.id);
    const room = await loadRoom(visit.id, request.params.roomId);
    const featureId = z.uuid().parse(request.params.featureId);
    const { base, force } = editOf(request.body);
    if (base && !force) {
      const [current] = await db.select().from(siteRoomFeature).where(and(eq(siteRoomFeature.id, featureId), eq(siteRoomFeature.roomId, room.id)));
      const clashes = changedSince(current, base);
      if (clashes.length) throw changedElsewhere('Someone else changed this opening or fitting after you saw it.', { kind: 'edited', canForce: true, clashes });
    }
    await db.delete(siteRoomFeature).where(and(eq(siteRoomFeature.id, featureId), eq(siteRoomFeature.roomId, room.id)));
    return reply.code(204).send();
  });

  // ---------- Notes written at the site ----------
  const noteBody = z.object({ body: z.string().trim().min(1, 'Write the note.').max(4000) });
  const onTimeline = (n: number, body: string) => `Note from site visit ${visitNumber(n)}: ${body}`;

  app.post<{ Params: { id: string } }>('/api/site-visits/:id/notes', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'site_visits.edit');
    const visit = await loadVisit(ctx, request.params.id);
    const { body } = noteBody.parse(request.body);
    const id = clientId(request.body);
    if (id) {
      const [have] = await db.select().from(siteVisitNote).where(eq(siteVisitNote.id, id));
      if (have) return sameParent(have.visitId === visit.id) && { note: have };
    }
    const [note] = await db.insert(siteVisitNote).values({ ...(id ? { id } : {}), visitId: visit.id, body, createdBy: ctx.user.id, createdAt: capturedAt(request) }).returning();
    const activityId = await logOnLead(ctx, visit.leadId, onTimeline(visit.number, body));
    if (activityId) await db.update(siteVisitNote).set({ activityId }).where(eq(siteVisitNote.id, note!.id));
    return reply.code(201).send({ note });
  });

  app.patch<{ Params: { id: string; noteId: string } }>('/api/site-visits/:id/notes/:noteId', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'site_visits.edit');
    const visit = await loadVisit(ctx, request.params.id);
    const mine = noteBody.parse(request.body);
    const { base, force } = editOf(request.body);
    const noteId = z.uuid().parse(request.params.noteId);
    return db.transaction(async (tx) => {
      const [current] = await tx.select().from(siteVisitNote).where(and(eq(siteVisitNote.id, noteId), eq(siteVisitNote.visitId, visit.id))).for('update');
      if (!current) {
        if (!base) throw notFound('Note');
        if (!force) throw changedElsewhere('Someone else deleted this note.', { kind: 'deleted', canForce: true });
        const [back] = await tx.insert(siteVisitNote).values({ id: noteId, visitId: visit.id, body: mine.body, createdBy: ctx.user.id, createdAt: capturedAt(request) }).onConflictDoNothing().returning();
        if (!back) throw notFound('Note');
        return { note: back };
      }
      const { set, clashes } = mergeEdit(current, mine, base, force);
      if (clashes.length) throw clash(clashes);
      if (!set.body) return { note: current };
      const [note] = await tx.update(siteVisitNote).set({ body: set.body }).where(eq(siteVisitNote.id, current.id)).returning();
      if (current.activityId) await tx.update(leadActivity).set({ body: onTimeline(visit.number, set.body) }).where(eq(leadActivity.id, current.activityId));
      return { note };
    });
  });

  app.delete<{ Params: { id: string; noteId: string } }>('/api/site-visits/:id/notes/:noteId', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'site_visits.edit');
    const visit = await loadVisit(ctx, request.params.id);
    const [current] = await db.select().from(siteVisitNote).where(and(eq(siteVisitNote.id, z.uuid().parse(request.params.noteId)), eq(siteVisitNote.visitId, visit.id)));
    if (current) {
      const { base, force } = editOf(request.body);
      const clashes = base && !force ? changedSince(current, base) : [];
      if (clashes.length) throw changedElsewhere('Someone else changed this note after you saw it.', { kind: 'edited', canForce: true, clashes });
      await db.delete(siteVisitNote).where(eq(siteVisitNote.id, current.id));
      if (current.activityId) await db.delete(leadActivity).where(eq(leadActivity.id, current.activityId));
    }
    return reply.code(204).send();
  });
}

/** What the person saw when they made the edit, and whether they chose Keep mine. */
const editOf = (body: unknown) => {
  const b = (body ?? {}) as { base?: unknown; force?: unknown };
  return { base: b.base && typeof b.base === 'object' ? (b.base as Record<string, unknown>) : undefined, force: b.force === true };
};
/** The number the phone gave a new room, opening or note, so it can be worked on before it is sent. */
const clientId = (body: unknown) => z.uuid().safeParse((body as { id?: unknown } | null)?.id).data;
const sameParent = (ok: boolean) => {
  if (!ok) throw badRequest('This number was already used.');
  return true as const;
};
const clash = (clashes: FieldClash[]) => changedElsewhere('Someone else changed this while you were working on it.', { kind: 'fields', canForce: true, clashes });
const changedSince = (current: Record<string, unknown> | undefined, base: Record<string, unknown>): FieldClash[] =>
  current ? Object.keys(base).filter((k) => k in current && !sameValue(current[k], base[k])).map((field) => ({ field, was: base[field] ?? null, yours: null, theirs: current[field] ?? null })) : [];
const closeTo = (a: Date | null, b: Date) => Boolean(a && Math.abs(a.getTime() - b.getTime()) < 5000);
type VisitRow = typeof siteVisit.$inferSelect;
const visitState = (v: VisitRow) => ({ status: v.status, checkInAt: v.checkInAt, checkOutAt: v.checkOutAt, outcome: v.outcome, result: v.result });
/** Says what happened to the visit while the phone had no signal. */
const statusNow = (v: VisitRow) =>
  v.status === 'completed'
    ? 'Someone else already completed this visit.'
    : v.status === 'cancelled'
      ? 'This visit was cancelled while you were working on it.'
      : v.status === 'no_show'
        ? 'Someone else marked the client as not available.'
        : 'Someone else already checked in to this visit.';

/** What can sit on a room's walls: openings, structure and service points. */
export const featureKinds = ['door', 'window', 'opening', 'niche', 'beam', 'column', 'electrical', 'switchboard', 'plumbing', 'ac', 'gas'] as const;
