// Calendar: meetings stored here, merged with site visits, task due dates and lead follow-ups.
import { among, andAmong, sees, visiblePeople } from '../lib/record-access.js';
import { cleanAddress } from '../lib/address.js';
import { notify } from '../lib/notify.js';
import { and, arrayOverlaps, asc, eq, gte, inArray, isNotNull, isNull, lt, ne, notInArray, or, sql, type SQL } from 'drizzle-orm';
import type { FastifyBaseLogger, FastifyInstance } from 'fastify';
import { syncGmail } from '../lib/gmail.js';
import { connectUrl, disconnect, finishConnect, googleConfigured, linkFor, pushDelete, pushEvent, pushExisting, readState, syncLink } from '../lib/google-calendar.js';
import { z } from 'zod';
import { db } from '../db/client.js';
import { workItems } from '../lib/work-items.js';
import { project, calendarEvent, calendarFeed, contact, deal, lead, membership, siteVisit, task, user } from '../db/schema/index.js';
import { randomBytes } from 'node:crypto';
import { env } from '../env.js';
import { loadVisit } from './visits.js';
import { nowMs } from '../lib/clock.js';
import { assertCan, memberContext, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, forbidden, notFound } from '../lib/errors.js';

/** Addresses are stored with line breaks; calendars show them on one line. */
const oneLine = cleanAddress;

export const eventTypes = ['client_meeting', 'showroom_visit', 'vendor_meeting', 'internal', 'call', 'leave', 'other'] as const;
export const reminderChoices = [0, 10, 30, 60, 120, 1440] as const;
// Google Calendar's repeat menu: daily, every weekday (Monday to Friday), weekly, monthly on the date, annually.
export const recurrences = ['daily', 'weekdays', 'weekly', 'monthly', 'monthly_nth', 'yearly'] as const;
export const eventColors = ['tomato', 'flamingo', 'tangerine', 'banana', 'sage', 'basil', 'peacock', 'blueberry', 'graphite'] as const;

/** Each occurrence of an event that overlaps [from, to). Repeating events step by day, week or month. */
/** The day in India (YYYY-MM-DD) of an instant. */
export const istDay = (d: Date) => new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 10);
const dayBefore = (day: string) => new Date(new Date(`${day}T00:00:00Z`).getTime() - DAY).toISOString().slice(0, 10);

type Repeating = Pick<Event, 'startAt' | 'endAt' | 'recurrence' | 'recurrenceUntil'> & { exceptions?: string[]; recurrenceInterval?: number; recurrenceDays?: number[]; recurrenceCount?: number | null };
/** Weekday (0 Sunday) and day of month of an instant, in India. */
const istParts = (d: Date) => {
  const x = new Date(d.getTime() + 330 * 60_000);
  return { dow: x.getUTCDay(), dom: x.getUTCDate() };
};
/** Which week of the month a date falls in: 1 to 4, or 5 for the last (Google's "fourth Saturday", "last Monday"). */
export const nthOfMonth = (d: Date) => Math.ceil(istParts(d).dom / 7);

export function occurrences(e: Repeating, from: Date, to: Date) {
  const length = e.endAt.getTime() - e.startAt.getTime();
  const out: Array<{ start: Date; end: Date }> = [];
  if (!e.recurrence) {
    if (e.startAt < to && e.endAt > from) out.push({ start: e.startAt, end: e.endAt });
    return out;
  }
  // "Until" is a date in India: the whole of that day counts.
  const limit = e.recurrenceUntil ? new Date(`${e.recurrenceUntil}T23:59:59+05:30`) : to;
  const every = Math.max(1, e.recurrenceInterval ?? 1);
  const first = istParts(e.startAt);
  const days = e.recurrenceDays?.length ? e.recurrenceDays : [first.dow];
  const nth = nthOfMonth(e.startAt);
  let made = 0;
  for (let i = 0; i < 4000; i++) {
    let start = new Date(e.startAt);
    if (e.recurrence === 'daily' || e.recurrence === 'weekdays') start.setUTCDate(start.getUTCDate() + i * (e.recurrence === 'daily' ? every : 1));
    else if (e.recurrence === 'weekly') {
      // Step one day at a time and keep the chosen weekdays of every N-th week.
      start.setUTCDate(start.getUTCDate() + i);
      const week = Math.floor(i / 7 + (first.dow === 0 ? 6 : first.dow - 1) / 7);
      if (!days.includes(istParts(start).dow) || week % every !== 0) {
        if (start >= to || start > limit) break;
        continue;
      }
    } else if (e.recurrence === 'yearly') {
      start.setUTCFullYear(start.getUTCFullYear() + i * every);
      if (start.getUTCDate() !== e.startAt.getUTCDate()) continue;
    } else if (e.recurrence === 'monthly_nth') {
      // The same weekday in the same week of every N-th month (the 5th week means the last), at the same time in India.
      const ist = new Date(e.startAt.getTime() + 330 * 60_000);
      const y = ist.getUTCFullYear();
      const m = ist.getUTCMonth() + i * every;
      const cand: Date[] = [];
      for (let dd = 1; dd <= 31; dd++) {
        const local = new Date(Date.UTC(y, m, dd, ist.getUTCHours(), ist.getUTCMinutes()));
        if (local.getUTCMonth() !== ((m % 12) + 12) % 12) break;
        if (local.getUTCDay() === first.dow) cand.push(new Date(local.getTime() - 330 * 60_000));
      }
      const pick = nth >= 5 ? cand[cand.length - 1] : cand[nth - 1];
      if (!pick) continue;
      start = pick;
    } else {
      start.setUTCMonth(start.getUTCMonth() + i * every);
      // Skip months without that day (31st), instead of rolling into the next month.
      if (start.getUTCDate() !== e.startAt.getUTCDate()) continue;
    }
    if (start < e.startAt) continue;
    if (start >= to || start > limit) break;
    // Every weekday: skip Saturday and Sunday as seen in India.
    if (e.recurrence === 'weekdays' && [0, 6].includes(istParts(start).dow)) continue;
    made++;
    if (e.recurrenceCount && made > e.recurrenceCount) break;
    const end = new Date(start.getTime() + length);
    if (end > from && !e.exceptions?.includes(istDay(start))) out.push({ start, end });
  }
  return out;
}

type Event = typeof calendarEvent.$inferSelect;
const DAY = 86_400_000;
// A year, for the Year view (Google Calendar shows twelve months at once).
const MAX_RANGE_DAYS = 367;


/** Own-records roles see events they organise, created or attend. */
const canSee = (ctx: WorkspaceContext, e: Pick<Event, 'ownerId' | 'createdBy' | 'attendees'>) =>
  sees(ctx, e.ownerId, e.createdBy, ...e.attendees);
/** Only the organiser or creator can change an event, unless the role sees all records. */
const canChange = (ctx: WorkspaceContext, e: Pick<Event, 'ownerId' | 'createdBy'>) =>
  sees(ctx, e.ownerId, e.createdBy);

const eventScope = (ctx: WorkspaceContext): SQL | undefined => {
  const people = visiblePeople(ctx);
  return people ? or(among(ctx, calendarEvent.ownerId, calendarEvent.createdBy), arrayOverlaps(calendarEvent.attendees, people)) : undefined;
};

async function loadEvent(ctx: WorkspaceContext, id: string) {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) throw notFound('Event');
  const [row] = await db
    .select()
    .from(calendarEvent)
    .where(and(eq(calendarEvent.id, parsed.data), eq(calendarEvent.workspaceId, ctx.workspace.id)));
  if (!row || !canSee(ctx, row)) throw notFound('Event');
  return row;
}

async function activeMemberIds(ctx: WorkspaceContext) {
  const rows = await db
    .select({ userId: membership.userId })
    .from(membership)
    .where(and(eq(membership.workspaceId, ctx.workspace.id), eq(membership.status, 'active')));
  return new Set(rows.map((r) => r.userId));
}

const eventFields = z
  .object({
    title: z.string().trim().min(1, 'Write what the meeting is about.').max(200),
    type: z.enum(eventTypes),
    startAt: z.iso.datetime({ offset: true }),
    endAt: z.iso.datetime({ offset: true }),
    allDay: z.boolean().default(false),
    location: z.string().trim().max(500).nullish().transform((v) => v || null),
    notes: z.string().trim().max(4000).nullish().transform((v) => v || null),
    leadId: z.uuid().nullish(),
    dealId: z.uuid().nullish(),
    projectId: z.uuid().nullish(),
    ownerId: z.string().nullish(),
    attendees: z.array(z.string()).max(30).default([]),
    reminderMinutes: z
      .number()
      .int()
      .min(0)
      .max(40320)
      .nullish(),
    recurrence: z.enum(recurrences).nullish(),
    recurrenceUntil: z.iso.date().nullish(),
    recurrenceInterval: z.number().int().min(1).max(99).default(1),
    recurrenceDays: z.array(z.number().int().min(0).max(6)).max(7).default([]),
    recurrenceCount: z.number().int().min(1).max(730).nullish(),
    color: z.enum(eventColors).nullish(),
    showAs: z.enum(['busy', 'free']).default('busy'),
    visibility: z.enum(['default', 'public', 'private']).default('default'),
    timeZone: z.string().max(60).refine((v) => { try { new Intl.DateTimeFormat('en', { timeZone: v }); return true; } catch { return false; } }, 'Choose a time zone.').default('Asia/Kolkata'),
    reminders: z.array(z.number().int().min(0).max(40320)).max(5).default([]),
    guestContacts: z.array(z.uuid()).max(30).default([]),
    noClientReminder: z.boolean().default(false),
  })
  .superRefine((v, c) => {
    if (new Date(v.endAt) <= new Date(v.startAt)) c.addIssue({ code: 'custom', path: ['endAt'], message: 'End must be after the start.' });
    if (new Date(v.endAt).getTime() - new Date(v.startAt).getTime() > 31 * DAY)
      c.addIssue({ code: 'custom', path: ['endAt'], message: 'An event can last at most 31 days.' });
    if (v.recurrence && v.recurrenceUntil && new Date(`${v.recurrenceUntil}T23:59:59+05:30`) < new Date(v.startAt))
      c.addIssue({ code: 'custom', path: ['recurrenceUntil'], message: 'Repeat until must be on or after the first meeting.' });
  });

async function checkEvent(ctx: WorkspaceContext, body: z.infer<typeof eventFields>) {
  const members = await activeMemberIds(ctx);
  const ownerId = body.ownerId || ctx.user.id;
  if (!members.has(ownerId)) throw badRequest('Choose an organiser who is an active user in your organization.');
  const attendees = [...new Set(body.attendees)].filter((id) => id !== ownerId);
  if (attendees.some((id) => !members.has(id))) throw badRequest('Everyone invited must be an active user in your organization.');
  if (body.guestContacts.length) {
    const found = await db.select({ id: contact.id }).from(contact).where(and(inArray(contact.id, body.guestContacts), eq(contact.workspaceId, ctx.workspace.id)));
    if (found.length !== new Set(body.guestContacts).size) throw badRequest('A guest from Contacts was not found.');
  }
  if (body.leadId) {
    const [l] = await db.select({ id: lead.id }).from(lead).where(and(eq(lead.id, body.leadId), eq(lead.workspaceId, ctx.workspace.id)));
    if (!l) throw badRequest('The linked lead does not exist.');
  }
  if (body.dealId) {
    const [d] = await db.select({ id: deal.id }).from(deal).where(and(eq(deal.id, body.dealId), eq(deal.workspaceId, ctx.workspace.id)));
    if (!d) throw badRequest('The linked lead does not exist.');
  }
  if (body.projectId) {
    const [p] = await db.select({ id: project.id }).from(project).where(and(eq(project.id, body.projectId), eq(project.workspaceId, ctx.workspace.id)));
    if (!p) throw badRequest('The linked project does not exist.');
  }
  return {
    title: body.title,
    type: body.type,
    startAt: new Date(body.startAt),
    endAt: new Date(body.endAt),
    allDay: body.allDay,
    location: body.location,
    notes: body.notes,
    leadId: body.leadId ?? null,
    dealId: body.dealId ?? null,
    ...(body.projectId === undefined ? {} : { projectId: body.projectId }),
    ownerId,
    attendees,
    // Several notifications are allowed; the earliest one drives the reminder banner.
    reminderMinutes: body.reminders.length ? Math.max(...body.reminders) : body.reminderMinutes || null,
    reminders: body.reminders.length ? [...new Set(body.reminders)].sort((x, y) => x - y) : body.reminderMinutes ? [body.reminderMinutes] : [],
    recurrence: body.recurrence ?? null,
    recurrenceUntil: body.recurrence ? (body.recurrenceUntil ?? null) : null,
    recurrenceInterval: body.recurrence ? body.recurrenceInterval : 1,
    recurrenceDays: body.recurrence === 'weekly' ? [...new Set(body.recurrenceDays)].sort() : [],
    recurrenceCount: body.recurrence ? (body.recurrenceCount ?? null) : null,
    color: body.color ?? null,
    showAs: body.showAs,
    visibility: body.visibility,
    timeZone: body.timeZone,
    guestContacts: [...new Set(body.guestContacts)],
    noClientReminder: body.noClientReminder,
  };
}

/** Events that may overlap [from, to): one-off events in range, and repeating events started before the end. */
const inRange = (from: Date, to: Date) =>
  or(
    and(sql`${calendarEvent.recurrence} is null`, lt(calendarEvent.startAt, to), sql`${calendarEvent.endAt} > ${from.toISOString()}`),
    and(sql`${calendarEvent.recurrence} is not null`, lt(calendarEvent.startAt, to), sql`(${calendarEvent.recurrenceUntil} is null or ${calendarEvent.recurrenceUntil} >= (${from.toISOString()}::timestamptz at time zone 'Asia/Kolkata')::date)`),
  );

/** The client asked to tell the guests (?notify=1), after Google's "Send invitation emails?". */
const notifyWanted = (request: { query: unknown }) => (request.query as { notify?: string } | undefined)?.notify === '1';

const scopeQuery = z.object({ scope: z.enum(['one', 'following', 'all']).default('all'), occurrence: z.iso.datetime({ offset: true }).optional() });

export type CalendarItem = {
  kind: 'event' | 'visit' | 'task' | 'follow_up' | 'stage' | 'delivery';
  id: string;
  /** Repeating meetings: true when this is one occurrence of a series. */
  repeats?: boolean;
  recurrence?: string | null;
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  type: string;
  status: string | null;
  people: string[];
  ownerId?: string | null;
  color?: string | null;
  showAs?: string;
  reminders?: number[];
  guestContacts?: Array<{ id: string; name: string }>;
  responses?: Record<string, "yes" | "no" | "maybe">;
  location: string | null;
  leadId: string | null;
  dealId: string | null;
  /** The client's name, for meetings linked to a lead or deal. */
  client?: string | null;
  /** The client's phone and the notes or instructions, shown in the event popover. */
  phone?: string | null;
  notes?: string | null;
  /** Snags and RFIs on the calendar: which kind, and the project to open. */
  workKind?: 'snag' | 'rfi' | 'claim';
  projectId?: string;
};

/** Everything on the calendar for a time range, from every source the role may see. */
async function calendarItems(
  ctx: WorkspaceContext,
  range: { from: Date; to: Date },
  filter: { person: string | null; leadId?: string; dealId?: string; projectId?: string; contactId?: string; kinds: Set<string> },
): Promise<CalendarItem[]> {
  const { from, to } = range;
  const items: CalendarItem[] = [];
  const person = filter.person;

  if (filter.kinds.has('event')) {
    const rows = await db
      .select({ e: calendarEvent, leadName: lead.name, dealName: deal.name, leadPhone: lead.phone })
      .from(calendarEvent)
      .leftJoin(lead, eq(lead.id, calendarEvent.leadId))
      .leftJoin(deal, eq(deal.id, calendarEvent.dealId))
      .where(
        and(
          eq(calendarEvent.workspaceId, ctx.workspace.id),
          inRange(from, to),
          eventScope(ctx),
          person ? or(eq(calendarEvent.ownerId, person), arrayOverlaps(calendarEvent.attendees, [person])) : undefined,
          filter.leadId ? eq(calendarEvent.leadId, filter.leadId) : undefined,
          filter.projectId ? eq(calendarEvent.projectId, filter.projectId) : undefined,
          filter.dealId
            ? or(eq(calendarEvent.dealId, filter.dealId), sql`${calendarEvent.leadId} = (select ${deal.leadId} from ${deal} where ${deal.id} = ${filter.dealId})`)
            : undefined,
          // A person's meetings: they are a guest, or the meeting is on one of their leads or deals.
          filter.contactId
            ? or(
                arrayOverlaps(calendarEvent.guestContacts, [filter.contactId]),
                sql`${calendarEvent.leadId} in (select id from lead where contact_id = ${filter.contactId})`,
                sql`${calendarEvent.dealId} in (select id from deal where contact_id = ${filter.contactId})`,
                sql`${calendarEvent.projectId} in (select id from project where contact_id = ${filter.contactId})`,
              )
            : undefined,
        ),
      )
      .orderBy(asc(calendarEvent.startAt));
    // Guests from Contacts, by name, for the event card.
    const contactIds = [...new Set(rows.flatMap(({ e }) => e.guestContacts))];
    const contactNames = new Map(
      contactIds.length ? (await db.select({ id: contact.id, name: contact.name }).from(contact).where(and(inArray(contact.id, contactIds), eq(contact.workspaceId, ctx.workspace.id)))).map((c) => [c.id, c.name]) : [],
    );
    for (const { e, leadName, dealName, leadPhone } of rows)
      for (const o of occurrences(e, from, to))
      items.push({
        kind: 'event',
        id: e.id,
        repeats: Boolean(e.recurrence),
        recurrence: e.recurrence ?? null,
        // A private meeting shows only "Busy" to people who are not on it (Google's visibility).
        title: e.visibility === 'private' && e.ownerId !== ctx.user.id && !e.attendees.includes(ctx.user.id) ? 'Busy' : e.title,
        start: o.start.toISOString(),
        end: o.end.toISOString(),
        allDay: e.allDay,
        type: e.type,
        status: null,
        color: e.color,
        showAs: e.showAs,
        reminders: e.reminders.length ? e.reminders : e.reminderMinutes ? [e.reminderMinutes] : [],
        guestContacts: e.guestContacts.map((id) => ({ id, name: contactNames.get(id) ?? '' })).filter((g) => g.name),
        people: [e.ownerId, ...e.attendees].filter((x): x is string => Boolean(x)),
        ownerId: e.ownerId,
        responses: e.responses,
        location: oneLine(e.location),
        leadId: e.leadId,
        dealId: e.dealId,
        client: leadName ?? dealName,
        phone: leadPhone,
        notes: e.notes,
      });
  }

  if (filter.kinds.has('visit') && ctx.permissions.has('site_visits.view')) {
    const rows = await db
      .select()
      .from(siteVisit)
      .where(
        and(
          eq(siteVisit.workspaceId, ctx.workspace.id),
          gte(siteVisit.scheduledAt, new Date(from.getTime() - DAY)),
          lt(siteVisit.scheduledAt, to),
          ne(siteVisit.status, 'cancelled'),
          among(ctx, siteVisit.assignedTo, siteVisit.createdBy),
          person ? eq(siteVisit.assignedTo, person) : undefined,
          filter.leadId ? eq(siteVisit.leadId, filter.leadId) : undefined,
          filter.dealId ? eq(siteVisit.dealId, filter.dealId) : undefined,
          filter.projectId ? eq(siteVisit.projectId, filter.projectId) : undefined,
          filter.contactId ? sql`(${siteVisit.contactId} = ${filter.contactId} or ${siteVisit.projectId} in (select id from project where contact_id = ${filter.contactId}) or ${siteVisit.leadId} in (select id from lead where contact_id = ${filter.contactId}) or ${siteVisit.dealId} in (select id from deal where contact_id = ${filter.contactId}))` : undefined,
        ),
      );
    for (const v of rows) {
      const end = new Date(v.scheduledAt.getTime() + v.durationMinutes * 60_000);
      if (end <= from) continue;
      items.push({
        kind: 'visit',
        id: v.id,
        title: v.contactName,
        start: v.scheduledAt.toISOString(),
        end: end.toISOString(),
        allDay: false,
        type: v.purpose,
        status: v.status,
        people: v.assignedTo ? [v.assignedTo] : [],
        location: oneLine(v.address),
        leadId: v.leadId,
        dealId: v.dealId,
        client: v.contactName,
        phone: v.contactPhone,
        notes: v.instructions,
      });
    }
  }

  if (filter.kinds.has('task') && ctx.permissions.has('tasks.view') && !filter.contactId) {
    const rows = await db
      .select()
      .from(task)
      .where(
        and(
          eq(task.workspaceId, ctx.workspace.id),
          isNotNull(task.dueAt),
          // Done tasks leave the calendar; it shows what is still to do.
          eq(task.status, 'open'),
          gte(task.dueAt, from),
          lt(task.dueAt, to),
          among(ctx, task.assignedTo, task.createdBy),
          person ? eq(task.assignedTo, person) : undefined,
          filter.leadId ? eq(task.leadId, filter.leadId) : undefined,
          filter.dealId ? eq(task.dealId, filter.dealId) : undefined,
          filter.projectId ? eq(task.projectId, filter.projectId) : undefined,
        ),
      );
    for (const t of rows) {
      const due = t.dueAt as Date;
      // A due date picked without a time (midnight or 23:59 India time), or one stamped by the system
      // (seconds and milliseconds set), shows in the all-day row instead of at an odd hour.
      const ist = new Date(due.getTime() + 330 * 60_000);
      const hm = ist.getUTCHours() * 60 + ist.getUTCMinutes();
      const dateOnly = hm === 0 || hm === 23 * 60 + 59 || due.getUTCSeconds() !== 0 || due.getUTCMilliseconds() !== 0;
      items.push({
        kind: 'task',
        id: t.id,
        title: t.title,
        start: due.toISOString(),
        end: due.toISOString(),
        allDay: dateOnly,
        type: t.priority,
        status: t.status,
        people: t.assignedTo ? [t.assignedTo] : [],
        location: null,
        leadId: t.leadId,
        dealId: t.dealId,
      });
    }
  }

  // Snags and RFIs due in the range show with the tasks, all day on their due date, opening on the project.
  if (filter.kinds.has('task') && ctx.permissions.has('tasks.view') && !filter.leadId && !filter.dealId) {
    const work = await workItems(ctx, { assignee: person ?? visiblePeople(ctx) ?? undefined, projectId: filter.projectId, dueFrom: from, dueTo: to, openOnly: true });
    for (const w of work) {
      const day = new Date(`${w.dueDate}T00:00:00+05:30`).toISOString();
      items.push({
        kind: 'task',
        id: w.id,
        title: `${w.kind === 'snag' ? 'Snag' : w.kind === 'claim' ? 'Warranty claim' : 'RFI'}: ${w.title}`,
        start: day,
        end: day,
        allDay: true,
        type: w.kind,
        status: 'open',
        people: w.assigneeId ? [w.assigneeId] : [],
        location: w.location,
        leadId: null,
        dealId: null,
        projectId: w.projectId,
        workKind: w.kind,
      });
    }
  }

  if (filter.kinds.has('follow_up') && ctx.permissions.has('leads.view') && !filter.dealId && !filter.contactId) {
    const rows = await db
      .select({ id: lead.id, name: lead.name, at: lead.nextFollowUpAt, ownerId: lead.ownerId, status: lead.status })
      .from(lead)
      .where(
        and(
          eq(lead.workspaceId, ctx.workspace.id),
          isNull(lead.archivedAt),
          isNotNull(lead.nextFollowUpAt),
          gte(lead.nextFollowUpAt, from),
          lt(lead.nextFollowUpAt, to),
          // A lead set aside has its re-engage date here: that is a call to make too. So is one whose lead is already in the
          // pipeline (booking a site visit moves it there) while its deal is still open.
          or(
            notInArray(lead.status, ['converted', 'unqualified']),
            sql`(${lead.status} = 'converted' and exists (select 1 from deal d join pipeline_stage ps on ps.id = d.stage_id where d.lead_id = ${lead.id} and ps.kind = 'open' and d.archived_at is null))`,
          ),
          among(ctx, lead.ownerId, lead.createdBy),
          person ? eq(lead.ownerId, person) : undefined,
          filter.leadId ? eq(lead.id, filter.leadId) : undefined,
          filter.projectId ? sql`false` : undefined,
        ),
      );
    for (const l of rows) {
      const at = l.at as Date;
      items.push({
        kind: 'follow_up',
        id: l.id,
        title: l.name,
        start: at.toISOString(),
        end: at.toISOString(),
        allDay: false,
        type: 'follow_up',
        status: l.status,
        people: l.ownerId ? [l.ownerId] : [],
        location: null,
        leadId: l.id,
        dealId: null,
      });
    }
  }

  // Project stages that are planned or under way, as all-day bars, for the people running the project.
  if (filter.kinds.has('stage') && ctx.permissions.has('projects.view') && !filter.leadId && !filter.dealId) {
    const rows = (
      await db.execute(sql`
        select st.id, st.name, st.status, st.planned_start::text as ps, st.planned_end::text as pe, p.id as project_id, p.name as project_name, p.site_address
        from project_stage st join project p on p.id = st.project_id
        where p.workspace_id = ${ctx.workspace.id} and p.status in ('planning', 'in_progress') and st.status <> 'done'
          and st.planned_start is not null and st.planned_start < ${istDay(to)}::date and coalesce(st.planned_end, st.planned_start) >= ${istDay(from)}::date
          ${andAmong(ctx, sql`p.manager_id`, sql`p.supervisor_id`, sql`p.created_by`)}
          ${person ? sql`and (p.manager_id = ${person} or p.supervisor_id = ${person})` : sql``}
          ${filter.projectId ? sql`and p.id = ${filter.projectId}` : sql``}`)
    ).rows as Array<{ id: string; name: string; status: string; ps: string; pe: string | null; project_id: string; project_name: string; site_address: string | null }>;
    for (const r of rows) {
      const start = new Date(`${r.ps}T00:00:00+05:30`);
      const end = new Date(`${r.pe ?? r.ps}T00:00:00+05:30`);
      items.push({
        kind: 'stage',
        id: r.project_id,
        title: `${r.name} · ${r.project_name}`,
        start: start.toISOString(),
        end: new Date(end.getTime() + DAY).toISOString(),
        allDay: true,
        type: r.status,
        status: r.status,
        people: [],
        location: oneLine(r.site_address),
        leadId: null,
        dealId: null,
      });
    }
  }

  // Material expected on site: purchase orders sent to vendors and not fully received.
  if (filter.kinds.has('delivery') && ctx.permissions.has('purchase.view') && !filter.leadId && !filter.dealId) {
    const rows = (
      await db.execute(sql`
        select o.id, o.number, o.vendor_name, o.expected_date::text as d, p.name as project_name, o.delivery_address
        from purchase_order o left join project p on p.id = o.project_id
        where o.workspace_id = ${ctx.workspace.id} and o.status in ('sent', 'partly_received') and o.expected_date is not null
          and o.expected_date >= ${istDay(from)}::date and o.expected_date < ${istDay(to)}::date
          ${andAmong(ctx, sql`o.created_by`, sql`p.manager_id`, sql`p.supervisor_id`)}
          ${person ? sql`and (o.created_by = ${person} or p.manager_id = ${person} or p.supervisor_id = ${person})` : sql``}`)
    ).rows as Array<{ id: string; number: number; vendor_name: string; d: string; project_name: string | null; delivery_address: string | null }>;
    for (const r of rows) {
      const start = new Date(`${r.d}T00:00:00+05:30`);
      items.push({
        kind: 'delivery',
        id: r.id,
        title: `PO-${String(r.number).padStart(4, '0')} ${r.vendor_name}${r.project_name ? ` · ${r.project_name}` : ''}`,
        start: start.toISOString(),
        end: new Date(start.getTime() + DAY).toISOString(),
        allDay: true,
        type: 'delivery',
        status: null,
        people: [],
        location: oneLine(r.delivery_address),
        leadId: null,
        dealId: null,
      });
    }
  }

  return items.sort((a, b) => a.start.localeCompare(b.start) || Number(b.allDay) - Number(a.allDay));
}

const icsEscape = (v: string) => v.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
const icsTime = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const icsDate = (d: Date) => new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 10).replace(/-/g, '');
/** Fold lines over 75 octets, as the iCalendar format requires. */
const icsFold = (line: string) => line.match(/.{1,73}/g)?.join('\r\n ') ?? line;

export async function calendarRoutes(app: FastifyInstance) {
  /** Drag and drop: move a meeting, visit, task or follow-up to a new time. A repeating meeting moves just that day. */
  app.post('/api/calendar/move', async (request) => {
    const ctx = await requireMember(request);
    const body = z
      .object({
        kind: z.enum(['event', 'visit', 'task', 'follow_up']),
        id: z.uuid(),
        start: z.iso.datetime({ offset: true }),
        end: z.iso.datetime({ offset: true }).optional(),
        occurrence: z.iso.datetime({ offset: true }).optional(),
        // For a repeating meeting: this one, this and the following ones, or the whole series (Google Calendar).
        scope: z.enum(['one', 'following', 'all']).default('one'),
      })
      .parse(request.body);
    const start = new Date(body.start);
    const end = body.end ? new Date(body.end) : null;
    if (end && end <= start) throw badRequest('The end must be after the start.');
    if (body.kind === 'event') {
      assertCan(ctx, 'calendar.edit');
      const current = await loadEvent(ctx, body.id);
      if (!canChange(ctx, current)) throw forbidden();
      const length = current.endAt.getTime() - current.startAt.getTime();
      const startAt = start;
      const endAt = end ?? new Date(start.getTime() + length);
      // What Undo needs to put things back exactly as they were.
      const undo = { seriesId: current.id, startAt: current.startAt.toISOString(), endAt: current.endAt.toISOString(), exceptions: current.exceptions, recurrenceUntil: current.recurrenceUntil, createdId: null as string | null };
      if (current.recurrence && body.occurrence && body.scope !== 'all') {
        const day = istDay(new Date(body.occurrence));
        const { id: _i, createdAt: _c, updatedAt: _u, exceptions: _e, recurrence: _r, recurrenceUntil: _ru, ...rest } = current;
        await db.transaction(async (tx) => {
          if (body.scope === 'one' || istDay(current.startAt) >= day) {
            if (body.scope === 'one') {
              // This meeting only: skip it in the series and save it on its own.
              await tx.update(calendarEvent).set({ exceptions: [...new Set([...current.exceptions, day])] }).where(eq(calendarEvent.id, current.id));
              const [row] = await tx.insert(calendarEvent).values({ ...rest, startAt, endAt, recurrence: null, recurrenceUntil: null, exceptions: [], createdBy: ctx.user.id }).returning({ id: calendarEvent.id });
              undo.createdId = row?.id ?? null;
            } else {
              // "This and following" from the first meeting is the whole series.
              await tx.update(calendarEvent).set({ startAt, endAt }).where(eq(calendarEvent.id, current.id));
            }
            return;
          }
          // This and following: end the series the day before and start a new one at the new time.
          await tx.update(calendarEvent).set({ recurrenceUntil: dayBefore(day) }).where(eq(calendarEvent.id, current.id));
          const [row] = await tx
            .insert(calendarEvent)
            .values({ ...rest, startAt, endAt, recurrence: current.recurrence, recurrenceUntil: current.recurrenceUntil, exceptions: current.exceptions.filter((x) => x > day), createdBy: ctx.user.id })
            .returning({ id: calendarEvent.id });
          undo.createdId = row?.id ?? null;
        });
      } else if (current.recurrence && body.occurrence) {
        // All meetings: shift the series by the same amount, keeping each meeting's length.
        const shift = startAt.getTime() - new Date(body.occurrence).getTime();
        const length = endAt.getTime() - startAt.getTime();
        const newStart = new Date(current.startAt.getTime() + shift);
        await db.update(calendarEvent).set({ startAt: newStart, endAt: new Date(newStart.getTime() + length) }).where(eq(calendarEvent.id, current.id));
      } else {
        await db.update(calendarEvent).set({ startAt, endAt }).where(eq(calendarEvent.id, current.id));
      }
      if (notifyWanted(request)) await notify([current.ownerId, ...current.attendees], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'moved', action: `moved the meeting “${current.title}”`, recordType: 'meeting', recordLabel: current.title, link: `/app/calendar?event=${undo.createdId ?? current.id}` });
      return { ok: true, undo };
    }
    if (body.kind === 'visit') {
      assertCan(ctx, 'site_visits.edit');
      const v = await loadVisit(ctx, body.id);
      if (v.status !== 'scheduled') throw badRequest('Only a visit that has not started can be moved.');
      const durationMinutes = end ? Math.round((end.getTime() - start.getTime()) / 60_000) : v.durationMinutes;
      if (durationMinutes < 15 || durationMinutes > 12 * 60) throw badRequest('A visit lasts between 15 minutes and 12 hours.');
      await db.update(siteVisit).set({ scheduledAt: start, durationMinutes }).where(eq(siteVisit.id, v.id));
      return { ok: true };
    }
    if (body.kind === 'task') {
      assertCan(ctx, 'tasks.edit');
      const [t] = await db.select().from(task).where(and(eq(task.id, body.id), eq(task.workspaceId, ctx.workspace.id)));
      if (!t || !sees(ctx, t.assignedTo, t.createdBy)) throw notFound('Task');
      // A task moved on the calendar is reminded again at its new time.
      await db.update(task).set({ dueAt: start, reminderSentAt: null }).where(eq(task.id, t.id));
      return { ok: true };
    }
    assertCan(ctx, 'leads.edit');
    const [l] = await db.select().from(lead).where(and(eq(lead.id, body.id), eq(lead.workspaceId, ctx.workspace.id)));
    if (!l || !sees(ctx, l.ownerId, l.createdBy)) throw notFound('Lead');
    await db.update(lead).set({ nextFollowUpAt: start }).where(eq(lead.id, l.id));
    return { ok: true };
  });

  /** The person's private feed link (created on first ask). rotate=1 makes a new one and stops the old. */
  app.post('/api/calendar/feed', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'calendar.view');
    const { rotate } = z.object({ rotate: z.boolean().default(false) }).parse(request.body ?? {});
    const [existing] = await db.select().from(calendarFeed).where(and(eq(calendarFeed.workspaceId, ctx.workspace.id), eq(calendarFeed.userId, ctx.user.id)));
    if (existing && !rotate) return { token: existing.token };
    const token = randomBytes(24).toString('base64url');
    if (existing) await db.update(calendarFeed).set({ token }).where(eq(calendarFeed.id, existing.id));
    else await db.insert(calendarFeed).values({ workspaceId: ctx.workspace.id, userId: ctx.user.id, token });
    return { token };
  });

  /** iCalendar feed: the person's meetings, visits, tasks and follow-ups, 30 days back and 180 ahead. */
  app.get<{ Params: { token: string } }>('/api/public/calendar/:token', async (request, reply) => {
    const token = request.params.token.replace(/\.ics$/, '');
    if (!/^[A-Za-z0-9_-]{30,40}$/.test(token)) throw notFound('Calendar');
    const [feed] = await db.select().from(calendarFeed).where(eq(calendarFeed.token, token));
    if (!feed) throw notFound('Calendar');
    const ctx = await memberContext(feed.userId, feed.workspaceId);
    if (!ctx || !ctx.permissions.has('calendar.view')) throw notFound('Calendar');
    const from = new Date(nowMs() - 30 * DAY);
    const to = new Date(nowMs() + 180 * DAY);
    const items = await calendarItems(ctx, { from, to }, { person: ctx.user.id, kinds: new Set(['event', 'visit', 'task', 'follow_up', 'stage', 'delivery']) });
    const web = env.WEB_ORIGINS[0]!.replace(/\/$/, '');
    const link = (i: (typeof items)[number]) =>
      i.kind === 'visit' ? `${web}/app/site-visits/${i.id}` : i.kind === 'follow_up' ? `${web}/app/leads/${i.id}` : i.kind === 'task' ? `${web}/app/tasks` : `${web}/app/calendar?event=${i.id}`;
    const label: Record<string, string> = { event: '', visit: 'Site visit: ', task: 'Task: ', follow_up: 'Follow up: ' };
    const stamp = icsTime(new Date(nowMs()));
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ArchCRM//Calendar//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${icsEscape(`ArchCRM · ${ctx.workspace.name}`)}`, 'X-WR-TIMEZONE:Asia/Kolkata'];
    for (const i of items) {
      const s0 = new Date(i.start);
      let e0 = new Date(i.end);
      if (e0 <= s0) e0 = new Date(s0.getTime() + 30 * 60_000);
      lines.push('BEGIN:VEVENT', `UID:${i.kind}-${i.id}-${icsTime(s0)}@archcrm`, `DTSTAMP:${stamp}`);
      if (i.allDay) lines.push(`DTSTART;VALUE=DATE:${icsDate(s0)}`, `DTEND;VALUE=DATE:${icsDate(new Date(Math.max(e0.getTime(), s0.getTime() + DAY)))}`);
      else lines.push(`DTSTART:${icsTime(s0)}`, `DTEND:${icsTime(e0)}`);
      lines.push(icsFold(`SUMMARY:${icsEscape(`${label[i.kind] ?? ''}${i.title}${i.client ? ` (${i.client})` : ''}`)}`));
      if (i.location) lines.push(icsFold(`LOCATION:${icsEscape(i.location)}`));
      lines.push(icsFold(`URL:${link(i)}`), 'END:VEVENT');
    }
    lines.push('END:VCALENDAR');
    reply.header('Content-Type', 'text/calendar; charset=utf-8');
    reply.header('Cache-Control', 'private, max-age=300');
    return lines.join('\r\n') + '\r\n';
  });

  app.get('/api/calendar', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'calendar.view');
    const q = z
      .object({
        from: z.iso.datetime({ offset: true }),
        to: z.iso.datetime({ offset: true }),
        who: z.string().default('me'),
        kinds: z.string().optional(),
        leadId: z.uuid().optional(),
        dealId: z.uuid().optional(),
        projectId: z.uuid().optional(),
        contactId: z.uuid().optional(),
      })
      .parse(request.query);
    const from = new Date(q.from);
    const to = new Date(q.to);
    if (to <= from) throw badRequest('The end of the range must be after the start.');
    if (to.getTime() - from.getTime() > MAX_RANGE_DAYS * DAY) throw badRequest(`Show at most ${MAX_RANGE_DAYS} days at a time.`);
    let person: string | null;
    if (q.who === 'me') person = ctx.user.id;
    else if (q.who === 'all') person = null;
    else {
      // Someone else's calendar opens to people who see their records: a manager, a teammate or a role that sees everything.
      if (q.who !== ctx.user.id && !sees(ctx, q.who)) throw forbidden();
      person = q.who;
    }
    // A record's own calendar (lead or deal page) shows everyone's items for it.
    if (q.leadId || q.dealId || q.projectId || q.contactId) person = null;
    const allKinds = ['event', 'visit', 'task', 'follow_up', 'stage', 'delivery'];
    const kinds = new Set(q.kinds ? q.kinds.split(',').filter((k) => allKinds.includes(k)) : allKinds);
    return { items: await calendarItems(ctx, { from, to }, { person, leadId: q.leadId, dealId: q.dealId, projectId: q.projectId, contactId: q.contactId, kinds }) };
  });

  /** Other meetings and site visits that overlap a time, for each person, so double bookings can be caught. */
  app.get('/api/calendar/busy', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'calendar.view');
    const q = z
      .object({
        start: z.iso.datetime({ offset: true }),
        end: z.iso.datetime({ offset: true }),
        people: z.string().min(1),
        exclude: z.uuid().optional(),
      })
      .parse(request.query);
    const start = new Date(q.start);
    const end = new Date(q.end);
    if (end <= start || end.getTime() - start.getTime() > 31 * DAY) return { busy: [] };
    const people = [...new Set(q.people.split(','))].slice(0, 30);
    const members = await activeMemberIds(ctx);
    const ids = people.filter((p) => members.has(p));
    if (!ids.length) return { busy: [] };
    const names = new Map((await db.select({ id: user.id, name: user.name }).from(user).where(inArray(user.id, ids))).map((u) => [u.id, u.name]));

    const events = await db
      .select({ id: calendarEvent.id, title: calendarEvent.title, startAt: calendarEvent.startAt, endAt: calendarEvent.endAt, ownerId: calendarEvent.ownerId, attendees: calendarEvent.attendees, allDay: calendarEvent.allDay, type: calendarEvent.type, recurrence: calendarEvent.recurrence, recurrenceUntil: calendarEvent.recurrenceUntil, exceptions: calendarEvent.exceptions, recurrenceInterval: calendarEvent.recurrenceInterval, recurrenceDays: calendarEvent.recurrenceDays, recurrenceCount: calendarEvent.recurrenceCount })
      .from(calendarEvent)
      .where(
        and(
          eq(calendarEvent.workspaceId, ctx.workspace.id),
          inRange(start, end),
          // Free time never counts as a clash.
          eq(calendarEvent.showAs, 'busy'),
          or(inArray(calendarEvent.ownerId, ids), arrayOverlaps(calendarEvent.attendees, ids)),
          q.exclude ? ne(calendarEvent.id, q.exclude) : undefined,
        ),
      );
    const visits = await db
      .select({ id: siteVisit.id, contactName: siteVisit.contactName, scheduledAt: siteVisit.scheduledAt, durationMinutes: siteVisit.durationMinutes, assignedTo: siteVisit.assignedTo })
      .from(siteVisit)
      .where(
        and(
          eq(siteVisit.workspaceId, ctx.workspace.id),
          inArray(siteVisit.assignedTo, ids),
          inArray(siteVisit.status, ['scheduled', 'checked_in']),
          gte(siteVisit.scheduledAt, new Date(start.getTime() - DAY)),
          lt(siteVisit.scheduledAt, end),
        ),
      );

    // Details of other people's meetings are private to roles that only see their own records.
    const busy: Array<{ userId: string; name: string; kind: 'event' | 'visit' | 'leave'; title: string | null; start: string; end: string }> = [];
    for (const e of events) {
      const who = [e.ownerId, ...e.attendees].filter((x): x is string => Boolean(x) && ids.includes(x as string));
      const visible = canSee(ctx, { ownerId: e.ownerId, createdBy: null, attendees: e.attendees });
      for (const o of occurrences(e, start, end))
        for (const u of new Set(who))
          busy.push({ userId: u, name: names.get(u) ?? '', kind: e.type === 'leave' ? 'leave' : 'event', title: visible ? e.title : null, start: o.start.toISOString(), end: o.end.toISOString() });
    }
    for (const v of visits) {
      const vEnd = new Date(v.scheduledAt.getTime() + v.durationMinutes * 60_000);
      if (vEnd <= start || !v.assignedTo) continue;
      const visible = sees(ctx, v.assignedTo);
      busy.push({ userId: v.assignedTo, name: names.get(v.assignedTo) ?? '', kind: 'visit', title: visible ? v.contactName : null, start: v.scheduledAt.toISOString(), end: vEnd.toISOString() });
    }
    return { busy: busy.sort((a, b) => a.start.localeCompare(b.start)) };
  });

  /** Meetings starting soon whose reminder time has come, for the signed-in person (organiser or invited). */
  app.get('/api/calendar/reminders', async (request) => {
    const ctx = await requireMember(request);
    if (!ctx.permissions.has('calendar.view')) return { reminders: [] };
    const nowAt = new Date(nowMs());
    const horizon = new Date(nowAt.getTime() + DAY + 60_000);
    const rows = await db
      .select()
      .from(calendarEvent)
      .where(
        and(
          eq(calendarEvent.workspaceId, ctx.workspace.id),
          isNotNull(calendarEvent.reminderMinutes),
          inRange(nowAt, horizon),
          or(eq(calendarEvent.ownerId, ctx.user.id), arrayOverlaps(calendarEvent.attendees, [ctx.user.id])),
        ),
      );
    const reminders = rows.flatMap((e) =>
      occurrences(e, nowAt, horizon)
        .filter((o) => o.start > nowAt && o.start.getTime() - (e.reminderMinutes ?? 0) * 60_000 <= nowAt.getTime())
        .map((o) => ({ id: e.id, title: e.title, start: o.start.toISOString(), location: e.location, allDay: e.allDay })),
    );
    return { reminders };
  });

  app.get('/api/calendar/events/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'calendar.view');
    const e = await loadEvent(ctx, (request.params as { id: string }).id);
    const [links] = await db
      .select({ leadName: lead.name, leadPhone: lead.phone, dealName: deal.name })
      .from(calendarEvent)
      .leftJoin(lead, eq(lead.id, calendarEvent.leadId))
      .leftJoin(deal, eq(deal.id, calendarEvent.dealId))
      .where(eq(calendarEvent.id, e.id));
    // The client's phone, for a WhatsApp invite: from the lead, or the deal's lead or contact.
    let clientPhone = links?.leadPhone ?? null;
    let clientName = links?.leadName ?? null;
    if (!clientPhone && e.dealId) {
      const [d] = await db
        .select({ leadPhone: lead.phone, contactPhone: contact.phone, leadName: lead.name, contactName: contact.name })
        .from(deal)
        .leftJoin(lead, eq(lead.id, deal.leadId))
        .leftJoin(contact, eq(contact.id, deal.contactId))
        .where(eq(deal.id, e.dealId));
      clientPhone = d?.contactPhone ?? d?.leadPhone ?? null;
      clientName = d?.contactName ?? d?.leadName ?? null;
    }
    const guests = e.guestContacts.length ? await db.select({ id: contact.id, name: contact.name, phone: contact.phone, email: contact.email }).from(contact).where(and(inArray(contact.id, e.guestContacts), eq(contact.workspaceId, ctx.workspace.id))) : [];
    const [onProject] = e.projectId ? await db.select({ name: project.name }).from(project).where(eq(project.id, e.projectId)) : [];
    return { event: e, projectName: onProject?.name ?? null, leadName: links?.leadName ?? null, dealName: links?.dealName ?? null, clientPhone, clientName, canChange: canChange(ctx, e), guestContacts: guests };
  });

  app.post('/api/calendar/events', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'calendar.create');
    const values = await checkEvent(ctx, eventFields.parse(request.body));
    const [row] = await db
      .insert(calendarEvent)
      .values({ ...values, workspaceId: ctx.workspace.id, createdBy: ctx.user.id })
      .returning();
    // "Send invitations?" answered yes: tell the guests.
    if (row) void pushEvent(row, request.log);
    if (row && notifyWanted(request)) await notify([row.ownerId, ...row.attendees], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'assigned', action: `invited you to “${row.title}”, ${row.startAt.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}`, recordType: 'meeting', recordLabel: row.title, link: `/app/calendar?event=${row.id}` });
    reply.code(201);
    return { event: row };
  });

  /**
   * Change a meeting. For a repeating meeting, scope says which meetings change:
   * one (only this occurrence), following (this and later ones) or all (the whole series).
   */
  app.patch('/api/calendar/events/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'calendar.edit');
    const current = await loadEvent(ctx, (request.params as { id: string }).id);
    if (!canChange(ctx, current)) throw forbidden();
    const { scope, occurrence } = scopeQuery.parse(request.query);
    const values = await checkEvent(ctx, eventFields.parse(request.body));
    if (!current.recurrence || scope === 'all' || !occurrence) {
      // Editing the whole series from one occurrence keeps the series' first day and moves the time.
      if (current.recurrence && occurrence) {
        const shift = values.startAt.getTime() - new Date(occurrence).getTime();
        const length = values.endAt.getTime() - values.startAt.getTime();
        values.startAt = new Date(current.startAt.getTime() + shift);
        values.endAt = new Date(values.startAt.getTime() + length);
      }
      const [row] = await db.update(calendarEvent).set(values).where(eq(calendarEvent.id, current.id)).returning();
      if (row) void pushEvent(row, request.log);
      if (row && notifyWanted(request)) await notify([row.ownerId, ...row.attendees], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'moved', action: `changed the meeting “${row.title}”`, recordType: 'meeting', recordLabel: row.title, link: `/app/calendar?event=${row.id}` });
      return { event: row };
    }
    const day = istDay(new Date(occurrence));
    const created = await db.transaction(async (tx) => {
      if (scope === 'one') {
        // Skip that day in the series and save the changed meeting on its own.
        await tx.update(calendarEvent).set({ exceptions: [...new Set([...current.exceptions, day])] }).where(eq(calendarEvent.id, current.id));
        const [row] = await tx
          .insert(calendarEvent)
          .values({ ...values, recurrence: null, recurrenceUntil: null, workspaceId: ctx.workspace.id, createdBy: ctx.user.id })
          .returning();
        return row;
      }
      // This and following: end the old series the day before, and start a new series here.
      if (istDay(current.startAt) >= day) {
        const [row] = await tx.update(calendarEvent).set(values).where(eq(calendarEvent.id, current.id)).returning();
        return row;
      }
      await tx.update(calendarEvent).set({ recurrenceUntil: dayBefore(day) }).where(eq(calendarEvent.id, current.id));
      const [row] = await tx
        .insert(calendarEvent)
        .values({
          ...values,
          recurrence: values.recurrence ?? current.recurrence,
          recurrenceUntil: values.recurrence ? values.recurrenceUntil : current.recurrenceUntil,
          exceptions: current.exceptions.filter((x) => x > day),
          workspaceId: ctx.workspace.id,
          createdBy: ctx.user.id,
        })
        .returning();
      return row;
    });
    void pushIds([current.id, created?.id], request.log);
    if (created && notifyWanted(request)) await notify([created.ownerId, ...created.attendees], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'moved', action: `changed the meeting “${created.title}”`, recordType: 'meeting', recordLabel: created.title, link: `/app/calendar?event=${created.id}` });
    return { event: created };
  });

  /** Undo a move: put the meeting (or series) back and remove the copy the move made. */
  app.post('/api/calendar/undo-move', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'calendar.edit');
    const b = z
      .object({ seriesId: z.uuid(), startAt: z.iso.datetime({ offset: true }), endAt: z.iso.datetime({ offset: true }), exceptions: z.array(z.iso.date()).max(500), recurrenceUntil: z.iso.date().nullable(), createdId: z.uuid().nullable() })
      .parse(request.body);
    const current = await loadEvent(ctx, b.seriesId);
    if (!canChange(ctx, current)) throw forbidden();
    await db.transaction(async (tx) => {
      await tx.update(calendarEvent).set({ startAt: new Date(b.startAt), endAt: new Date(b.endAt), exceptions: b.exceptions, recurrenceUntil: b.recurrenceUntil }).where(eq(calendarEvent.id, current.id));
      if (b.createdId) {
        const [gone] = await tx.delete(calendarEvent).where(and(eq(calendarEvent.id, b.createdId), eq(calendarEvent.workspaceId, ctx.workspace.id))).returning();
        if (gone) void pushDelete(gone, request.log);
      }
    });
    void pushIds([current.id], request.log);
    return { ok: true };
  });

  /** Put a skipped day back into a repeating meeting (undoes a one-off move or delete). */
  app.post('/api/calendar/events/:id/restore-day', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'calendar.edit');
    const { day } = z.object({ day: z.iso.date() }).parse(request.body);
    const current = await loadEvent(ctx, (request.params as { id: string }).id);
    if (!canChange(ctx, current)) throw forbidden();
    await db.update(calendarEvent).set({ exceptions: current.exceptions.filter((x) => x !== day) }).where(eq(calendarEvent.id, current.id));
    void pushIds([current.id], request.log);
    return { ok: true };
  });

  /** A guest answers: going, not going or maybe (Google Calendar's "Going?"). */
  app.post('/api/calendar/events/:id/rsvp', async (request) => {
    const ctx = await requireMember(request);
    const { answer } = z.object({ answer: z.enum(['yes', 'no', 'maybe']) }).parse(request.body);
    const current = await loadEvent(ctx, (request.params as { id: string }).id);
    if (current.ownerId !== ctx.user.id && !current.attendees.includes(ctx.user.id)) throw forbidden();
    await db.update(calendarEvent).set({ responses: { ...current.responses, [ctx.user.id]: answer } }).where(eq(calendarEvent.id, current.id));
    return { ok: true };
  });

  app.delete('/api/calendar/events/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'calendar.delete');
    const current = await loadEvent(ctx, (request.params as { id: string }).id);
    if (!canChange(ctx, current)) throw forbidden();
    const { scope, occurrence } = scopeQuery.parse(request.query);
    if (current.recurrence && occurrence && scope !== 'all') {
      const day = istDay(new Date(occurrence));
      if (scope === 'one') {
        await db.update(calendarEvent).set({ exceptions: [...new Set([...current.exceptions, day])] }).where(eq(calendarEvent.id, current.id));
        void pushIds([current.id], request.log);
        return { ok: true };
      }
      if (istDay(current.startAt) < day) {
        await db.update(calendarEvent).set({ recurrenceUntil: dayBefore(day) }).where(eq(calendarEvent.id, current.id));
        void pushIds([current.id], request.log);
        return { ok: true };
      }
    }
    await db.delete(calendarEvent).where(eq(calendarEvent.id, current.id));
    void pushDelete(current, request.log);
    return { ok: true };
  });

  // ---------- Google Calendar (two-way sync, one per person) ----------

  app.get('/api/calendar/google', async (request) => {
    const ctx = await requireMember(request);
    const link = await linkFor(ctx.workspace.id, ctx.user.id);
    return {
      available: googleConfigured(),
      connected: Boolean(link),
      email: link?.googleEmail ?? null,
      lastSyncAt: link?.lastSyncAt ?? null,
      lastError: link?.lastError ?? null,
      gmail: link?.gmail ?? false,
      gmailSyncedAt: link?.gmailSyncedAt ?? null,
    };
  });

  app.post('/api/calendar/google/connect', async (request) => {
    const ctx = await requireMember(request);
    if (!googleConfigured()) throw badRequest('Google Calendar is not set up on this server.');
    const { gmail } = z.object({ gmail: z.boolean().default(false) }).parse(request.body ?? {});
    return { url: connectUrl(ctx.workspace.id, ctx.user.id, gmail) };
  });

  /** Google sends the person back here after they allow access. */
  app.get('/api/calendar/google/callback', async (request, reply) => {
    const q = z.object({ code: z.string().optional(), state: z.string().optional(), error: z.string().optional() }).parse(request.query);
    const web = env.WEB_ORIGINS[0] ?? '';
    const who = q.state ? readState(q.state) : null;
    if (!q.code || !who) return reply.redirect(`${web}/app/calendar?google=failed`);
    try {
      const link = await finishConnect(q.code, who.workspaceId, who.userId);
      await pushExisting(link, request.log);
      await syncLink(link, request.log);
      if (link.gmail) await syncGmail(link, request.log);
      return reply.redirect(`${web}/app/calendar?google=connected`);
    } catch (err) {
      request.log.warn({ err }, 'Google Calendar connect failed');
      return reply.redirect(`${web}/app/calendar?google=failed`);
    }
  });

  app.post('/api/calendar/google/sync', async (request) => {
    const ctx = await requireMember(request);
    const link = await linkFor(ctx.workspace.id, ctx.user.id);
    if (!link) throw badRequest('Connect Google Calendar first.');
    const pushed = await pushExisting(link, request.log);
    const pulled = await syncLink(link, request.log);
    const emails = await syncGmail(link, request.log);
    return { pushed, pulled, emails };
  });

  app.delete('/api/calendar/google', async (request) => {
    const ctx = await requireMember(request);
    const link = await linkFor(ctx.workspace.id, ctx.user.id);
    if (link) await disconnect(link);
    return { ok: true };
  });
}

/** Send these meetings (as they are now) to their organisers' Google Calendars. */
async function pushIds(ids: Array<string | undefined>, log: FastifyBaseLogger): Promise<void> {
  const list = ids.filter((x): x is string => Boolean(x));
  if (!list.length) return;
  const rows = await db.select().from(calendarEvent).where(inArray(calendarEvent.id, list));
  for (const r of rows) await pushEvent(r, log);
}
