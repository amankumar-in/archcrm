import { openBranch } from '../lib/branches.js';
import { sendSms } from '../lib/sms.js';
import { sendFromOrgNumber } from './whatsapp.js';
import { activeEnrollments, dueAt, runEnrollment } from '../lib/sequences.js';
import { emailLog, sendRecordEmail } from '../lib/messages.js';
import { LEAD_HISTORY_FIELDS, logPropertyChanges } from '../lib/property-history.js';
import { reasonLabel, reasonsFor } from '../lib/reasons.js';
import { linkLeadContact } from '../lib/spine.js';
import { OWNER_ROLE_KEY } from '../access/default-roles.js';
import { notify } from '../lib/notify.js';
import { now, sqlNow, sqlStartOfTodayIst } from '../lib/clock.js';
import { createReadStream } from 'node:fs';
import { filePath } from './media.js';
import { and, inArray, asc, count, desc, eq, gte, ilike, isNotNull, isNull, lt, or, sql, type SQL } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { cleanCustom, customBody } from '../lib/custom-fields.js';
import { assertRules } from '../lib/validation.js';
import { db } from '../db/client.js';
import { leadBase, openLead } from '../lib/counts.js';
import { contact, deal, lead, project, leadActivity, membership, pipelineStage, sequence, sequenceEnrollment, user } from '../db/schema/index.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, HttpError, notFound } from '../lib/errors.js';
import { normalizePhone } from '../lib/phone.js';
import { canSeeRecord, mayOpen, peopleFor, recordScope, sees } from '../lib/record-access.js';
import { convertLead, doneWithCall, loadPipelines, pipelineFor, plainMove, setDealAside } from './deals.js';
import { offeredTo } from '../modules/firm-kinds.js';
import { budgetBands, labelOf, leadOptionKeys, leadOptions, leadStatuses } from '../modules/lead-options.js';

const k = leadOptionKeys;
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v ? v : null));
/** Empty is allowed: a lead needs a phone number or an e-mail, checked on the whole record. */
const phoneField = z.string().trim().nullish().transform((value, ctx) => {
  if (!value) return null;
  const normalized = normalizePhone(value);
  if (!normalized) {
    ctx.addIssue({ code: 'custom', message: 'Enter a valid phone number, for example 98765 43210.' });
    return z.NEVER;
  }
  return normalized;
});

const NO_WAY_TO_REACH = 'Enter a phone number or an e-mail.';

const leadFields = {
  name: z.string().trim().min(1, 'Enter a name.').max(120),
  phone: phoneField,
  altPhone: z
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
    }),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .nullish()
    .transform((v) => (v ? v : null))
    .pipe(z.email('Enter a valid email address.').nullable()),
  city: optionalText(80),
  locality: optionalText(120),
  source: z.enum(k.source),
  sourceDetail: optionalText(200),
  service: z.enum(k.service).nullish(),
  propertyType: z.enum(k.propertyType).nullish(),
  propertyStatus: z.enum(k.propertyStatus).nullish(),
  configuration: z.enum(k.configuration).nullish(),
  carpetArea: z.number().int().positive().max(10_000_000).nullish(),
  budget: z.enum(k.budget).nullish(),
  possessionDate: z.iso.date().nullish(),
  status: z.enum(k.status),
  /** A key from the firm's own reason list (Settings). */
  unqualifiedReason: z.string().trim().max(60).nullish(),
  /** Not now: the day to get back in touch. */
  reengageOn: z.iso.date().nullish(),
  closeNote: z.string().trim().max(2000).nullish().transform((v) => v || null),
  priority: z.enum(k.priority),
  ownerId: z.string().nullish(),
  nextFollowUpAt: z.iso.datetime({ offset: true }).nullish(),
  requirements: optionalText(4000),
  referredById: z.uuid().nullish(),
  /** Left out, it is the owner's branch, or the one in the lead's city. */
  branchId: z.uuid().optional(),
};

const createBody = z
  .object({
    ...leadFields,
    status: leadFields.status.default('new'),
    priority: leadFields.priority.default('warm'),
    allowDuplicate: z.boolean().optional(),
  })
  .refine((v) => v.status !== 'unqualified' || v.unqualifiedReason, {
    path: ['unqualifiedReason'],
    message: 'Choose why the lead was lost.',
  })
  .refine((v) => v.phone || v.email, { path: ['phone'], message: NO_WAY_TO_REACH });
const updateBody = z.object(leadFields).partial();

const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  /** 'all' (or leaving it out) lists every status. */
  status: z.enum(['open', 'all', ...k.status]).optional(),
  priority: z.enum(k.priority).optional(),
  source: z.enum(k.source).optional(),
  owner: z.string().optional(), // 'me', 'unassigned' or a user id
  followUp: z.enum(['overdue', 'today', 'none']).optional(),
  city: z.string().trim().max(80).optional(),
  service: z.enum(k.service).optional(),
  created: z.enum(['today', '7d', '30d', '90d']).optional(),
  branch: z.uuid().optional(),
  sort: z.union([z.enum(['newest', 'oldest', 'follow_up', 'updated', 'name', 'name_desc']), z.string().regex(/^(source|city|budget|status|priority|owner|service|phone|follow_up|created)_(asc|desc)$/)]).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(2000).default(25),
});


/** Filters shared by the list, export and bulk actions. */
function leadWhere(ctx: WorkspaceContext, q: z.infer<typeof listQuery>) {
  const filters: (SQL | undefined)[] = [leadBase(ctx)];
  if (q.q) {
    const term = `%${q.q.replace(/[%_\\]/g, '\\$&')}%`;
    const digits = q.q.replace(/\D/g, '');
    filters.push(
      or(
        ilike(lead.name, term),
        ilike(lead.email, term),
        ilike(lead.locality, term),
        ilike(lead.city, term),
        digits.length >= 3 ? ilike(lead.phone, `%${digits}%`) : undefined,
        digits.length >= 3 ? ilike(lead.altPhone, `%${digits}%`) : undefined,
        /^\d{1,7}$/.test(q.q.replace(/^L-?/i, '')) ? eq(lead.number, Number(q.q.replace(/^L-?/i, ''))) : undefined,
      ),
    );
  }
  if (q.status === 'open') filters.push(openLead);
  else if (q.status && q.status !== 'all') filters.push(eq(lead.status, q.status as (typeof k.status)[number]));
  if (q.priority) filters.push(eq(lead.priority, q.priority));
  if (q.source) filters.push(eq(lead.source, q.source));
  if (q.owner === 'unassigned') filters.push(isNull(lead.ownerId));
  else if (q.owner) filters.push(inArray(lead.ownerId, peopleFor(ctx, q.owner)!));

  // "Today" and "overdue" use India time, where the firms work.
      if (q.followUp === 'overdue') filters.push(isNotNull(lead.nextFollowUpAt), lt(lead.nextFollowUpAt, sqlNow()));
  if (q.followUp === 'today')
    filters.push(gte(lead.nextFollowUpAt, sqlStartOfTodayIst()), lt(lead.nextFollowUpAt, sql`${sqlStartOfTodayIst()} + interval '1 day'`));
  if (q.followUp === 'none') filters.push(isNull(lead.nextFollowUpAt));

  if (q.branch) filters.push(eq(lead.branchId, q.branch));
  if (q.city) filters.push(or(ilike(lead.city, `%${q.city}%`), ilike(lead.locality, `%${q.city}%`)));
  if (q.service) filters.push(eq(lead.service, q.service));
  if (q.created) {
    const days = { today: 0, '7d': 6, '30d': 29, '90d': 89 }[q.created];
    filters.push(gte(lead.createdAt, sql`${sqlStartOfTodayIst()} - (${days} || ' days')::interval`));
  }
  return and(...filters);
}

async function assertActiveMember(ctx: WorkspaceContext, userId: string) {
  const [m] = await db
    .select({ id: membership.id })
    .from(membership)
    .where(and(eq(membership.workspaceId, ctx.workspace.id), eq(membership.userId, userId), eq(membership.status, 'active')));
  if (!m) throw badRequest('The owner must be an active user in your organization.');
}

async function assertContact(ctx: WorkspaceContext, contactId: string) {
  const [c] = await db.select({ id: contact.id }).from(contact).where(and(eq(contact.id, contactId), eq(contact.workspaceId, ctx.workspace.id)));
  if (!c) throw badRequest('That contact does not exist.');
}

/** Leads with one of these phone numbers. The e-mail counts too when there is no phone number to go by. */
async function findDuplicates(ctx: WorkspaceContext, who: { phones?: (string | null | undefined)[]; email?: string | null }, excludeId?: string) {
  const phones = (who.phones ?? []).filter((p): p is string => Boolean(p));
  if (!phones.length && !who.email) return [];
  const phoneMatch = phones.length ? or(...phones.flatMap((p) => [eq(lead.phone, p), eq(lead.altPhone, p)])) : sql`lower(${lead.email}) = ${who.email!.toLowerCase()}`;
  const rows = await db
    .select({ id: lead.id, number: lead.number, name: lead.name, status: lead.status, ownerId: lead.ownerId, createdBy: lead.createdBy, ownerName: user.name })
    .from(lead)
    .leftJoin(user, eq(user.id, lead.ownerId))
    .where(and(eq(lead.workspaceId, ctx.workspace.id), phoneMatch, excludeId ? sql`${lead.id} <> ${excludeId}` : undefined))
    .limit(5);
  // Report duplicates even if the user cannot open them, but only reveal the name if they can.
  return rows.map((r) => ({
    id: r.id,
    number: r.number,
    ownerName: r.ownerName,
    name: canSeeRecord(ctx, r) ? r.name : null,
    status: canSeeRecord(ctx, r) ? r.status : null,
    canOpen: canSeeRecord(ctx, r),
  }));
}

export async function loadLead(ctx: WorkspaceContext, id: string) {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) throw notFound('Lead');
  const [row] = await db
    .select()
    .from(lead)
    .where(and(eq(lead.id, parsed.data), eq(lead.workspaceId, ctx.workspace.id)));
  if (!row || !(await mayOpen(ctx, 'lead', row))) throw notFound('Lead');
  return row;
}

/**
 * Archives leads with the open deal each one is in, at the same moment, so restoring one brings both back. A booked or
 * lost deal stays: it is in the reports, and a booking has its project.
 */
async function archiveLeads(ctx: WorkspaceContext, ids: string[]) {
  const at = now();
  await db.update(lead).set({ archivedAt: at, archivedBy: ctx.user.id }).where(inArray(lead.id, ids));
  await db.update(deal).set({ archivedAt: at }).where(and(inArray(deal.leadId, ids), isNull(deal.archivedAt), isNull(deal.closedAt)));
}

/** "L-0012 Rohan Mehta" for notifications. */
const leadLabel = (x: { number: number; name: string }) => `L-${String(x.number).padStart(4, '0')} ${x.name}`;

export async function leadRoutes(app: FastifyInstance) {
  app.get('/api/leads/options', async (request) => {
    const ctx = await requireMember(request);
    const inUse = async (col: typeof lead.service | typeof lead.propertyType | typeof lead.propertyStatus | typeof lead.budget) =>
      (await db.selectDistinct({ v: col }).from(lead).where(and(eq(lead.workspaceId, ctx.workspace.id), isNotNull(col)))).map((r) => r.v!);
    const [service, propertyType, propertyStatus, budget] = await Promise.all([inUse(lead.service), inUse(lead.propertyType), inUse(lead.propertyStatus), inUse(lead.budget)]);
    // Every choice, to read what is on a lead, and the ones this kind of firm is offered.
    return { ...leadOptions, offered: offeredTo(ctx.workspace.firmType, { service, propertyType, propertyStatus, budget }), unqualifiedReasons: await reasonsFor(ctx.workspace.id, 'unqualified') };
  });

  app.get('/api/leads', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'leads.view');
    const q = listQuery.parse(request.query);

    const where = leadWhere(ctx, q);

    // Any column can be sorted either way (HubSpot index pages); the column and direction come as "city_desc".
    const byColumn: Record<string, SQL> = {
      source: sql`${lead.source}`,
      city: sql`${lead.city}`,
      // Bands sort by amount, not by their text (HubSpot and Zoho sort money by value); statuses in pipeline order.
      budget: sql`array_position(${sql.raw(`array[${budgetBands.map((b) => `'${b.key}'`).join(',')}]::text[]`)}, ${lead.budget})`,
      status: sql`array_position(${sql.raw(`array[${leadStatuses.map((x) => `'${x.key}'`).join(',')}]::text[]`)}, ${lead.status})`,
      priority: sql`case ${lead.priority} when 'hot' then 0 when 'warm' then 1 when 'cold' then 2 else 3 end`,
      owner: sql`(select name from "user" where id = ${lead.ownerId})`,
      service: sql`${lead.service}`,
      phone: sql`${lead.phone}`,
      follow_up: sql`${lead.nextFollowUpAt}`,
      created: sql`${lead.createdAt}`,
    };
    const m = /^(\w+)_(asc|desc)$/.exec(q.sort);
    const col = m && m[1] !== 'name' ? byColumn[m[1]!] : undefined;
    const order = col
      ? [sql`${col} ${sql.raw(m![2] === 'desc' ? 'desc' : 'asc')} nulls last`, desc(lead.createdAt)]
      : q.sort === 'oldest'
        ? [asc(lead.createdAt)]
        : q.sort === 'follow_up'
          ? [sql`${lead.nextFollowUpAt} asc nulls last`, desc(lead.createdAt)]
          : q.sort === 'updated'
            ? [desc(lead.updatedAt)]
            : q.sort === 'name'
              ? [asc(lead.name)]
              : q.sort === 'name_desc'
                ? [desc(lead.name)]
                : [desc(lead.createdAt)];

    const [rows, [total]] = await Promise.all([
      db
        .select({
          id: lead.id,
          number: lead.number,
          name: lead.name,
          custom: lead.custom,
          phone: lead.phone,
          email: lead.email,
          city: lead.city,
          locality: lead.locality,
          source: lead.source,
          service: lead.service,
          configuration: lead.configuration,
          budget: lead.budget,
          status: lead.status,
          priority: lead.priority,
          ownerId: lead.ownerId,
          branchId: lead.branchId,
          ownerName: user.name,
          nextFollowUpAt: lead.nextFollowUpAt,
          createdAt: lead.createdAt,
          // Past the firm's first-response time limit and still not contacted.
          responseLate: sql<boolean>`(${lead.responseLateAt} is not null and ${lead.status} = 'new')`,
        })
        .from(lead)
        .leftJoin(user, eq(user.id, lead.ownerId))
        .where(where)
        .orderBy(...order)
        .limit(q.pageSize)
        .offset((q.page - 1) * q.pageSize),
      db.select({ value: count() }).from(lead).where(where),
    ]);
    return { leads: rows, total: total?.value ?? 0, page: q.page, pageSize: q.pageSize };
  });

  /** CSV of the leads matching the current filters (up to 10,000). */
  app.get('/api/leads/export', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'leads.view');
    if (!ctx.permissions.has('data.export')) throw badRequest('Your role cannot export data. Ask the owner to allow "Export data".');
    const q = listQuery.parse({ ...(request.query as object), page: 1, pageSize: 100 });
    const rows = await db
      .select({
        number: lead.number, name: lead.name, phone: lead.phone, altPhone: lead.altPhone, email: lead.email, city: lead.city, locality: lead.locality,
        source: lead.source, service: lead.service, propertyType: lead.propertyType, configuration: lead.configuration, carpetArea: lead.carpetArea,
        budget: lead.budget, status: lead.status, priority: lead.priority, ownerName: user.name, nextFollowUpAt: lead.nextFollowUpAt, createdAt: lead.createdAt, requirements: lead.requirements,
      })
      .from(lead)
      .leftJoin(user, eq(user.id, lead.ownerId))
      .where(leadWhere(ctx, q))
      .orderBy(desc(lead.createdAt))
      .limit(10_000);
    const label = (list: ReadonlyArray<{ key: string; label: string }>, key: string | null) => list.find((x) => x.key === key)?.label ?? key ?? '';
    const ist = (d: Date | null) => (d ? new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 16).replace('T', ' ') : '');
    const head = ['Lead number', 'Name', 'Phone', 'Alternate phone', 'Email', 'City', 'Area', 'Source', 'Requirement', 'Property type', 'Configuration', 'Carpet area (sq ft)', 'Budget', 'Status', 'Priority', 'Owner', 'Next follow-up', 'Added', 'Notes'];
    const cell = (v: unknown) => {
      const text = String(v ?? '');
      // Excel treats cells starting with = + - @ as formulas: prefix them so data stays data.
      const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
      return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
    };
    const lines = rows.map((r) =>
      [
        `L-${String(r.number).padStart(4, '0')}`, r.name, r.phone, r.altPhone, r.email, r.city, r.locality, label(leadOptions.sources, r.source), label(leadOptions.services, r.service),
        label(leadOptions.propertyTypes, r.propertyType), label(leadOptions.configurations, r.configuration), r.carpetArea, label(leadOptions.budgets, r.budget),
        label(leadOptions.statuses, r.status), label(leadOptions.priorities, r.priority), r.ownerName, ist(r.nextFollowUpAt), ist(r.createdAt), r.requirements,
      ]
        .map(cell)
        .join(','),
    );
    reply.header('Content-Type', 'text/csv; charset=utf-8');
    reply.header('Content-Disposition', `attachment; filename="leads-${new Date().toISOString().slice(0, 10)}.csv"`);
    return `\uFEFF${[head.join(','), ...lines].join('\r\n')}`;
  });

  /** Change many leads at once: owner, status, priority, follow-up, or delete. */
  app.post('/api/leads/bulk', async (request) => {
    const ctx = await requireMember(request);
    const body = z
      .object({
        ids: z.array(z.uuid()).min(1, 'Select at least one lead.').max(500),
        action: z.enum(['owner', 'branch', 'status', 'priority', 'followUp', 'delete']),
        value: z.string().nullish(),
      })
      .parse(request.body);
    assertCan(ctx, body.action === 'delete' ? 'leads.delete' : 'leads.edit');
    const rows = await db.select().from(lead).where(and(eq(lead.workspaceId, ctx.workspace.id), inArray(lead.id, body.ids)));
    const allowed = rows.filter((r) => canSeeRecord(ctx, r));
    if (!allowed.length) throw badRequest('None of the selected leads can be changed.');
    const ids = allowed.map((r) => r.id);
    if (body.action === 'delete') {
      // Archived, never deleted: the person stays in Contacts with their history (spec step 8).
      await archiveLeads(ctx, ids);
      return { updated: ids.length };
    }
    let set: Partial<typeof lead.$inferInsert> = {};
    let note = '';
    if (body.action === 'owner') {
      if (body.value) await assertActiveMember(ctx, body.value);
      set = { ownerId: body.value || null };
      note = 'Owner changed (bulk)';
    } else if (body.action === 'branch') {
      const b = await openBranch(ctx, z.uuid().parse(body.value));
      set = { branchId: b.id };
      note = `Branch set to ${b.name} (bulk)`;
    } else if (body.action === 'status') {
      const v = z.enum(k.status).refine((x) => x !== 'unqualified' && x !== 'converted', 'Use the lead page to mark a lead lost or booked.').parse(body.value);
      set = { status: v };
      note = `Status set to ${leadOptions.statuses.find((x) => x.key === v)?.label ?? v} (bulk)`;
    } else if (body.action === 'priority') {
      set = { priority: z.enum(k.priority).parse(body.value) };
      note = `Priority set to ${body.value} (bulk)`;
    } else {
      set = { nextFollowUpAt: body.value ? new Date(z.iso.datetime({ offset: true }).parse(body.value)) : null };
      note = 'Follow-up changed (bulk)';
    }
    if (body.action === 'status' && allowed.some((x) => x.status === 'converted')) throw badRequest('Some of these are already in the pipeline. Change their stage instead.');
    for (const x of allowed) await assertRules(ctx.workspace.id, 'lead', x, set, x.name);
    await db.update(lead).set(set).where(inArray(lead.id, ids));
    // One lead, one owner and branch, whichever of its records is asked.
    if (body.action === 'owner' || body.action === 'branch') await db.update(deal).set(body.action === 'owner' ? { ownerId: set.ownerId } : { branchId: set.branchId }).where(inArray(deal.leadId, ids));
    if (body.action === 'owner' && body.value) {
      for (const x of allowed) await notify([body.value], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'assigned', action: `assigned you the lead ${x.name}`, recordType: 'lead', recordLabel: leadLabel(x), link: `/app/leads/${x.id}` });
    }
    await db.insert(leadActivity).values(ids.map((leadId) => ({ workspaceId: ctx.workspace.id, leadId, type: (body.action === 'owner' ? 'owner' : 'status') as 'owner' | 'status', body: note, createdBy: ctx.user.id })));
    return { updated: ids.length };
  });

  /** Import rows from a spreadsheet (already mapped to fields by the app). Duplicate phones are skipped and reported. */
  app.post('/api/leads/import', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'leads.create');
    if (!ctx.permissions.has('data.import')) throw badRequest('Your role cannot import data. Ask the owner to allow "Import data".');
    const body = z
      .object({
        rows: z.array(z.record(z.string(), z.string().nullish())).min(1, 'The file has no rows.').max(5000, 'Import up to 5,000 rows at a time.'),
        ownerId: z.string().nullish(),
        source: z.enum(k.source).default('other'),
      })
      .parse(request.body);
    const ownerId = body.ownerId || ctx.user.id;
    await assertActiveMember(ctx, ownerId);
    const pick = (list: ReadonlyArray<{ key: string; label: string }>, v: string | null | undefined) => {
      if (!v) return null;
      const t = v.trim().toLowerCase();
      return list.find((x) => x.key === t || x.label.toLowerCase() === t)?.key ?? null;
    };
    const results: { created: number; duplicates: number; errors: Array<{ row: number; message: string }> } = { created: 0, duplicates: 0, errors: [] };
    const seen = new Set<string>();
    for (const [i, r] of body.rows.entries()) {
      const name = (r.name ?? '').trim();
      const phone = normalizePhone(r.phone ?? '');
      const mail = r.email?.trim().toLowerCase() ?? '';
      const email = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail) ? mail.slice(0, 200) : null;
      if (!name) {
        results.errors.push({ row: i + 2, message: 'Name is missing.' });
        continue;
      }
      if (!phone && !email) {
        results.errors.push({ row: i + 2, message: 'Phone number or email is missing or not valid.' });
        continue;
      }
      const key = phone ?? email!;
      if (seen.has(key) || (await findDuplicates(ctx, { phones: [phone], email })).length) {
        results.duplicates++;
        continue;
      }
      seen.add(key);
      await db.transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${ctx.workspace.id}))`);
        const [max] = await tx.select({ value: sql<number>`coalesce(max(${lead.number}), 0)::int` }).from(lead).where(eq(lead.workspaceId, ctx.workspace.id));
        const [row] = await tx
          .insert(lead)
          .values({
            workspaceId: ctx.workspace.id,
            number: (max?.value ?? 0) + 1,
            name: name.slice(0, 160),
            phone,
            email,
            city: r.city?.trim().slice(0, 80) || null,
            locality: r.locality?.trim().slice(0, 120) || null,
            source: pick(leadOptions.sources, r.source) ?? body.source,
            service: pick(leadOptions.services, r.service),
            budget: pick(leadOptions.budgets, r.budget),
            requirements: r.requirements?.trim().slice(0, 4000) || null,
            ownerId,
            createdBy: ctx.user.id,
          })
          .returning();
        await tx.insert(leadActivity).values({ workspaceId: ctx.workspace.id, leadId: row!.id, type: 'created', body: 'Imported from a spreadsheet', createdBy: ctx.user.id });
      });
      results.created++;
    }
    // Imported people join Contacts too (matched by phone or email).
    const fresh = await db.select({ id: lead.id }).from(lead).where(and(eq(lead.workspaceId, ctx.workspace.id), isNull(lead.contactId), isNull(lead.archivedAt)));
    for (const f of fresh) await linkLeadContact(ctx.workspace.id, f.id);
    return results;
  });

  app.get('/api/leads/check-phone', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'leads.view');
    const { phone, exclude } = z.object({ phone: z.string(), exclude: z.uuid().optional() }).parse(request.query);
    const normalized = normalizePhone(phone);
    return { duplicates: normalized ? await findDuplicates(ctx, { phones: [normalized] }, exclude) : [] };
  });

  /**
   * Who has this phone number or e-mail already, and where their work stands: the person in Contacts, their leads, and
   * their projects, including one typed in by hand. The New lead form says so before a client is added twice.
   */
  app.get('/api/leads/known', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'leads.create');
    const q = z.object({ phone: z.string().max(40).optional(), email: z.string().max(200).optional() }).parse(request.query);
    const phone = q.phone ? normalizePhone(q.phone) : null;
    const email = q.email?.trim().toLowerCase() || null;
    if (!phone && !email) return { person: null, leads: [], projects: [] };
    const ws = ctx.workspace.id;
    const people = await db
      .select({ id: contact.id, name: contact.name, ownerId: contact.ownerId, createdBy: contact.createdBy })
      .from(contact)
      .where(and(eq(contact.workspaceId, ws), isNull(contact.archivedAt), or(phone ? or(eq(contact.phone, phone), eq(contact.altPhone, phone)) : undefined, email ? sql`lower(${contact.email}) = ${email}` : undefined)))
      .limit(5);
    const ids = people.map((c) => c.id);
    const [leads, projects] = await Promise.all([
      db
        .select({ id: lead.id, number: lead.number, name: lead.name, status: lead.status, ownerId: lead.ownerId, createdBy: lead.createdBy, ownerName: user.name, stage: pipelineStage.name, kind: pipelineStage.kind })
        .from(lead)
        .leftJoin(user, eq(user.id, lead.ownerId))
        .leftJoin(deal, and(eq(deal.leadId, lead.id), eq(lead.status, 'converted')))
        .leftJoin(pipelineStage, eq(pipelineStage.id, deal.stageId))
        .where(and(eq(lead.workspaceId, ws), isNull(lead.archivedAt), or(ids.length ? inArray(lead.contactId, ids) : undefined, phone ? or(eq(lead.phone, phone), eq(lead.altPhone, phone)) : undefined, email ? sql`lower(${lead.email}) = ${email}` : undefined)))
        .orderBy(desc(lead.createdAt))
        .limit(5),
      db
        .select({ id: project.id, number: project.number, name: project.name, clientName: project.clientName, status: project.status, managerId: project.managerId, supervisorId: project.supervisorId, createdBy: project.createdBy })
        .from(project)
        .where(and(eq(project.workspaceId, ws), isNull(project.archivedAt), sql`${project.status} <> 'cancelled'`, or(ids.length ? inArray(project.contactId, ids) : undefined, phone ? sql`right(regexp_replace(coalesce(${project.clientPhone}, ''), '\\D', '', 'g'), 10) = ${phone.slice(-10)}` : undefined)))
        .orderBy(desc(project.createdAt))
        .limit(5),
    ]);
    const seesProjects = ctx.permissions.has('projects.view');
    const opens = (p: (typeof projects)[number]) => seesProjects && sees(ctx, p.managerId, p.supervisorId, p.createdBy);
    const openPerson = people.find((c) => ctx.permissions.has('contacts.view') && canSeeRecord(ctx, c));
    // Someone else's client is named only to those who may see them; the rest learn who to ask.
    const name = openPerson?.name ?? leads.find((l) => canSeeRecord(ctx, l))?.name ?? projects.find(opens)?.clientName ?? null;
    return {
      person: people.length || leads.length || projects.length ? { name, contactId: openPerson?.id ?? null } : null,
      leads: leads.map((l) => {
        const canOpen = canSeeRecord(ctx, l);
        const kind = l.kind ?? (l.status === 'unqualified' ? 'lost' : l.status === 'not_now' ? 'not_now' : 'open');
        return { id: l.id, number: l.number, ownerName: l.ownerName, canOpen, kind, status: l.status, stage: canOpen ? (l.stage ?? labelOf(leadOptions.statuses, l.status)) : null };
      }),
      projects: projects.filter(opens).map((p) => ({ id: p.id, number: p.number, name: p.name, status: p.status })),
    };
  });

  app.post('/api/leads', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'leads.create');
    const { allowDuplicate, ...body } = createBody.parse(request.body);
    const custom = await cleanCustom(ctx.workspace.id, 'lead', customBody.parse((request.body as { custom?: unknown } | null)?.custom), null);

    const ownerId = body.ownerId === undefined ? ctx.user.id : body.ownerId;
    if (ownerId) await assertActiveMember(ctx, ownerId);
    if (body.branchId) await openBranch(ctx, body.branchId);
    if (body.referredById) await assertContact(ctx, body.referredById);
    if (body.status !== 'unqualified') body.unqualifiedReason = null;
    if (body.status !== 'not_now') body.reengageOn = null;

    if (!allowDuplicate) {
      const duplicates = await findDuplicates(ctx, { phones: [body.phone, body.altPhone], email: body.email });
      if (duplicates.length) {
        return reply.code(409).send({
          code: 'duplicate',
          message: body.phone ? 'A lead with this phone number already exists.' : 'A lead with this e-mail already exists.',
          duplicates,
        });
      }
    }

    const created = await db.transaction(async (tx) => {
      // Serialize numbering per firm so two people adding leads at once get different numbers.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${ctx.workspace.id}))`);
      const [max] = await tx
        .select({ value: sql<number>`coalesce(max(${lead.number}), 0)::int` })
        .from(lead)
        .where(eq(lead.workspaceId, ctx.workspace.id));
      const [row] = await tx
        .insert(lead)
        .values({
          ...body,
          custom,
          ownerId,
          nextFollowUpAt: body.nextFollowUpAt ? new Date(body.nextFollowUpAt) : null,
          number: (max?.value ?? 0) + 1,
          workspaceId: ctx.workspace.id,
          createdBy: ctx.user.id,
        })
        .returning();
      await tx.insert(leadActivity).values({
        workspaceId: ctx.workspace.id,
        leadId: row!.id,
        type: 'created',
        body: `Added from ${labelOf(leadOptions.sources, body.source)}`,
        createdBy: ctx.user.id,
      });
      return row!;
    });
    await notify([created.ownerId], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'assigned', action: `assigned you a new lead, ${created.name}`, recordType: 'lead', recordLabel: leadLabel(created), link: `/app/leads/${created.id}` });
    await linkLeadContact(ctx.workspace.id, created.id);
    return reply.code(201).send({ lead: created });
  });

  app.get<{ Params: { id: string } }>('/api/leads/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'leads.view');
    const row = await loadLead(ctx, request.params.id);
    const [owner, activities, duplicates, linkedDeal] = await Promise.all([
      row.ownerId ? db.select({ id: user.id, name: user.name }).from(user).where(eq(user.id, row.ownerId)) : Promise.resolve([]),
      db
        .select({
          id: leadActivity.id,
          type: leadActivity.type,
          body: leadActivity.body,
          outcome: leadActivity.outcome,
          createdAt: leadActivity.createdAt,
          authorName: user.name,
        })
        .from(leadActivity)
        .leftJoin(user, eq(user.id, leadActivity.createdBy))
        .where(eq(leadActivity.leadId, row.id))
        .orderBy(desc(leadActivity.createdAt))
        .limit(200),
      findDuplicates(ctx, { phones: [row.phone, row.altPhone], email: row.email }, row.id),
      db.select({ id: deal.id, number: deal.number }).from(deal).where(eq(deal.leadId, row.id)),
    ]);
    const [referredBy] = row.referredById ? await db.select({ id: contact.id, name: contact.name }).from(contact).where(eq(contact.id, row.referredById)) : [];
    const [client] = row.contactId ? await db.select({ id: contact.id, name: contact.name, number: contact.number }).from(contact).where(eq(contact.id, row.contactId)) : [];
    // What the record page shows around the lead: its site visits and photos, the deal's quotations and counts for the tabs.
    const dealId = linkedDeal[0]?.id ?? null;
    const [madeProject] = ctx.permissions.has('projects.view') ? await db.select({ id: project.id, number: project.number, name: project.name, status: project.status }).from(project).where(and(eq(project.workspaceId, ctx.workspace.id), dealId ? or(eq(project.leadId, row.id), eq(project.dealId, dealId)) : eq(project.leadId, row.id))).limit(1) : [];
    const [visits, photos, photoCount, quotes, counts, dealInfo, ownerImage] = await Promise.all([
      db.execute(sql`select id, number, purpose, status, scheduled_at as "scheduledAt", check_out_at as "completedAt", outcome, next_step as "nextStep",
        address, (select count(*)::int from site_media m where m.visit_id = site_visit.id and m.kind in ('photo', 'pano')) as "photoCount"
        from site_visit where lead_id = ${row.id} order by scheduled_at desc limit 20`),
      db.execute(sql`select m.id, m.visit_id as "visitId", m.caption, m.created_at as "createdAt" from site_media m join site_visit v on v.id = m.visit_id
        where v.lead_id = ${row.id} and m.kind in ('photo', 'pano') order by m.created_at desc limit 24`),
      db.execute(sql`select count(*)::int as n from site_media m join site_visit v on v.id = m.visit_id where v.lead_id = ${row.id} and m.kind in ('photo', 'pano')`),
      db.execute(sql`select id, number, version, title, status, total::float as total, sent_at as "sentAt", created_at as "createdAt" from quotation where workspace_id = ${ctx.workspace.id} and (lead_id = ${row.id} or deal_id = ${dealId}) order by created_at desc`),
      db.execute(sql`select (select count(*)::int from task where (lead_id = ${row.id} or deal_id = ${dealId}) and status = 'open') as tasks,
        (select count(*)::int from document where lead_id = ${row.id} or deal_id = ${dealId}) as documents`),
      dealId
        ? db.execute(sql`select d.value::float as value, s.name as "stageName", s.kind, d.pipeline_id as "pipelineId" from deal d left join pipeline_stage s on s.id = d.stage_id where d.id = ${dealId}`)
        : Promise.resolve({ rows: [] }),
      row.ownerId ? db.select({ image: user.image }).from(user).where(eq(user.id, row.ownerId)) : Promise.resolve([]),
    ]);
    const rowsOf = (r: unknown) => ((r as { rows?: unknown[] }).rows ?? (r as unknown[])) as Array<Record<string, unknown>>;
    // Set aside, the deal is out of sight until the lead moves forward again; without "See deals" its money is not sent.
    const { value, ...stageInfo } = (rowsOf(dealInfo)[0] ?? {}) as { value?: number | null; stageName?: string; pipelineId?: string };
    for (const a of activities) a.body = plainMove(a.body, stageInfo.stageName);
    return {
      lead: { ...row, ownerName: owner[0]?.name ?? null, ownerImage: ownerImage[0]?.image ?? null },
      // The pipeline this lead goes into when it moves past Contacted, until someone picks another.
      pipelineId: stageInfo.pipelineId ?? pipelineFor(row, await loadPipelines(ctx.workspace.id)).id,
      following: row.watchers.includes(ctx.user.id),
      activities,
      duplicates,
      deal: linkedDeal[0] && row.status === 'converted' ? { ...linkedDeal[0], ...stageInfo, value: ctx.permissions.has('deals.view') ? (value ?? null) : null } : null,
      project: madeProject ?? null,
      referredBy: referredBy ?? null,
      client: client ?? null,
      visits: rowsOf(visits),
      photos: rowsOf(photos),
      photoCount: Number(rowsOf(photoCount)[0]?.n ?? 0),
      quotations: rowsOf(quotes),
      counts: rowsOf(counts)[0] ?? { tasks: 0, documents: 0 },
    };
  });

  /** The picture of the ad this lead came from. */
  app.get<{ Params: { id: string } }>('/api/leads/:id/ad-image', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'leads.view');
    const row = await loadLead(ctx, request.params.id);
    if (!row.ad?.image) throw notFound('Picture');
    const ext = row.ad.image.split('.').pop();
    reply.header('Content-Type', ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg');
    reply.header('Cache-Control', 'private, max-age=86400');
    return reply.send(createReadStream(filePath(row.ad.image)));
  });

  app.patch<{ Params: { id: string } }>('/api/leads/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'leads.edit');
    const current = await loadLead(ctx, request.params.id);
    const body = updateBody.parse(request.body);
    const customIn = customBody.parse((request.body as { custom?: unknown } | null)?.custom);
    const customNext = customIn === undefined ? null : await cleanCustom(ctx.workspace.id, 'lead', customIn, current.custom);
    if (customNext) await db.update(lead).set({ custom: customNext }).where(eq(lead.id, current.id));

    const status = body.status ?? current.status;
    const reason = body.unqualifiedReason !== undefined ? body.unqualifiedReason : current.unqualifiedReason;
    if (status === 'unqualified' && !reason) {
      throw new HttpError(400, 'invalid_input', 'Choose why the lead was lost.');
    }
    if (status === 'unqualified' && body.unqualifiedReason && !(await reasonsFor(ctx.workspace.id, 'unqualified')).some((r) => r.key === body.unqualifiedReason)) {
      throw badRequest('Choose one of your organization’s reasons.');
    }
    if (status !== 'unqualified') body.unqualifiedReason = null;
    // Not now needs a day to get back in touch; the lead reopens then, with a call to make.
    const reengage = body.reengageOn !== undefined ? body.reengageOn : current.reengageOn;
    if (status === 'not_now' && !reengage) throw badRequest('Choose when to get back in touch.');
    if (status !== 'not_now') body.reengageOn = null;
    // Not now: the follow-up moves to the re-engage day at 10 am IST, so it shows in Calendar and the follow-up lists.
    if (body.status === 'not_now' && reengage) (body as { nextFollowUpAt?: string | null }).nextFollowUpAt = new Date(`${reengage}T10:00:00+05:30`).toISOString();
    if (body.status === 'converted' && current.status !== 'converted') throw badRequest('Choose the pipeline stage to move the lead to.');
    if (body.status === 'unqualified' && current.status === 'converted') throw badRequest('Mark it lost in its pipeline stage.');
    if (body.ownerId) await assertActiveMember(ctx, body.ownerId);
    if (body.branchId) await openBranch(ctx, body.branchId);
    if (body.referredById) await assertContact(ctx, body.referredById);
    if (!(body.phone !== undefined ? body.phone : current.phone) && !(body.email !== undefined ? body.email : current.email)) throw badRequest(NO_WAY_TO_REACH);

    const changes: Array<typeof leadActivity.$inferInsert> = [];
    const base = { workspaceId: ctx.workspace.id, leadId: current.id, createdBy: ctx.user.id };
    // Out of the pipeline, back to an earlier stage or Not now: its deal is set aside with its value and quotations.
    let left: string | null = null;
    // Not now ends for one that was in the pipeline: it goes back to the stage it left.
    const [paused] = current.status === 'not_now' && body.status === 'contacted' ? await db.select({ stage: pipelineStage.name }).from(deal).innerJoin(pipelineStage, eq(pipelineStage.id, deal.stageId)).where(and(eq(deal.leadId, current.id), isNotNull(deal.archivedAt), isNotNull(deal.revisitOn))) : [];
    // The day it was put off to is no longer its follow-up.
    if (current.status === 'not_now' && body.status && body.status !== 'not_now' && body.nextFollowUpAt === undefined) body.nextFollowUpAt = null;
    if (body.status && current.status === 'converted' && body.status !== 'converted') {
      const aside = await setDealAside(ctx, current.id, body.status === 'not_now' ? (reengage ?? null) : null);
      left = aside.from;
      if (body.status !== 'not_now' && aside.followUpAt && body.nextFollowUpAt === undefined) body.nextFollowUpAt = aside.followUpAt.toISOString();
    }
    if (body.status && body.status !== current.status) {
      const why =
        body.status === 'unqualified' && reason
          ? ` (${await reasonLabel(ctx.workspace.id, 'unqualified', reason)})`
          : body.status === 'not_now' && reengage
            ? ` until ${new Date(`${reengage}T12:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`
            : '';
      changes.push({
        ...base,
        type: 'status',
        body: `Moved from ${left ?? labelOf(leadOptions.statuses, current.status)} to ${paused?.stage ?? labelOf(leadOptions.statuses, body.status)}${why}`,
      });
    }
    if (body.ownerId !== undefined && body.ownerId !== current.ownerId) {
      const [owner] = body.ownerId ? await db.select({ name: user.name }).from(user).where(eq(user.id, body.ownerId)) : [];
      changes.push({ ...base, type: 'owner', body: owner ? `Assigned to ${owner.name}` : 'Unassigned' });
    }

    const updated = await db.transaction(async (tx) => {
      const { nextFollowUpAt, ...rest } = body;
      const [row] = await tx
        .update(lead)
        .set({
          ...rest,
          ...(nextFollowUpAt !== undefined ? { nextFollowUpAt: nextFollowUpAt ? new Date(nextFollowUpAt) : null } : {}),
        })
        .where(eq(lead.id, current.id))
        .returning();
      if (changes.length) await tx.insert(leadActivity).values(changes);
      if (body.ownerId !== undefined) await tx.update(deal).set({ ownerId: body.ownerId }).where(eq(deal.leadId, current.id));
      // The person in Contacts gets a phone number or e-mail they were missing.
      if (row!.contactId && (body.phone || body.email)) {
        // A corrected number or email replaces the old one there too; a different number the contact already had is kept.
        const next = (col: typeof contact.phone | typeof contact.email, old: string | null, value: string | null) => sql`case when ${col} is null or ${col} = ${old} then coalesce(${value}, ${col}) else ${col} end`;
        await tx.update(contact).set({ phone: next(contact.phone, current.phone, row!.phone), email: next(contact.email, current.email, row!.email) }).where(eq(contact.id, row!.contactId));
      }
      // Tasks lists the re-engage day as a call to make, from the lead's follow-up. Older ones had a task as well: it goes when they reopen.
      if (current.status === 'not_now' && body.status && body.status !== 'not_now') await tx.execute(sql`delete from task where lead_id = ${current.id} and status = 'open' and title = ${`Call back ${current.name}`}`);
      return row;
    });
    if (body.ownerId && body.ownerId !== current.ownerId) {
      await notify([body.ownerId], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'assigned', action: `assigned you the lead ${current.name}`, recordType: 'lead', recordLabel: leadLabel(current), link: `/app/leads/${current.id}` });
    }
    if (paused) await convertLead(ctx, updated!, { quiet: true });
    await logPropertyChanges({ workspaceId: ctx.workspace.id, recordType: 'lead', recordId: current.id, before: current, after: updated as Record<string, unknown>, fields: LEAD_HISTORY_FIELDS.filter((f) => f in body), userId: ctx.user.id });
    return { lead: updated };
  });

  app.delete<{ Params: { id: string } }>('/api/leads/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'leads.delete');
    const current = await loadLead(ctx, request.params.id);
    // Archive by default. Deleting for good is for the firm's owner only, and keeps the contact.
    const permanent = (request.query as { permanent?: string }).permanent === '1';
    if (permanent) {
      if (ctx.role.key !== OWNER_ROLE_KEY) throw new HttpError(403, 'forbidden', 'Only the organization owner can delete a lead for good. Archive it instead.');
      await db.delete(lead).where(eq(lead.id, current.id));
    } else {
      await archiveLeads(ctx, [current.id]);
    }
    return reply.code(204).send();
  });

  /** Follow or unfollow a lead (HubSpot's Follow): followers get its changes under Watching. */
  app.post<{ Params: { id: string } }>('/api/leads/:id/follow', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'leads.view');
    const current = await loadLead(ctx, request.params.id);
    const { follow } = z.object({ follow: z.boolean() }).parse(request.body);
    const watchers = follow ? [...new Set([...current.watchers, ctx.user.id])] : current.watchers.filter((w) => w !== ctx.user.id);
    await db.update(lead).set({ watchers }).where(eq(lead.id, current.id));
    return { following: follow };
  });

  const activityBody = z
    .object({
      type: z.enum(['note', 'call', 'email', 'whatsapp', 'meeting', 'sms']),
      body: z.string().trim().max(4000).default(''),
      outcome: z.enum(k.callOutcome).optional(),
      /** Set or clear the next follow-up while logging. Leave out to keep it. */
      nextFollowUpAt: z.iso.datetime({ offset: true }).nullable().optional(),
      /** An e-mail written here is sent to the lead (send) with this subject, then logged. */
      subject: z.string().trim().max(200).optional(),
      send: z.boolean().optional(),
      /** A WhatsApp sent from the organization's number as an approved template (outside the 24-hour window). */
      template: z.object({ name: z.string().min(1).max(512), language: z.string().min(2).max(15), params: z.array(z.string().max(1000)).max(20).default([]) }).optional(),
    })
    .refine((v) => v.type === 'call' ? Boolean(v.outcome) : v.body.length > 0, {
      message: 'Write a note, or choose how the call went.',
      path: ['body'],
    });

  // ---------- Sequences on a lead ----------
  app.get<{ Params: { id: string } }>('/api/leads/:id/sequences', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'leads.view');
    const current = await loadLead(ctx, request.params.id);
    return { enrollments: await activeEnrollments([current.id]) };
  });

  /** Put the lead in a sequence. Its e-mails go out as the person who enrolled it. One active sequence at a time. */
  app.post<{ Params: { id: string } }>('/api/leads/:id/sequences', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'leads.edit');
    const current = await loadLead(ctx, request.params.id);
    const { sequenceId } = z.object({ sequenceId: z.uuid() }).parse(request.body);
    const [s] = await db.select().from(sequence).where(and(eq(sequence.id, sequenceId), eq(sequence.workspaceId, ctx.workspace.id)));
    if (!s) throw notFound('Sequence');
    const [already] = await db.select({ id: sequenceEnrollment.id }).from(sequenceEnrollment).where(and(eq(sequenceEnrollment.leadId, current.id), eq(sequenceEnrollment.status, 'active')));
    if (already) throw badRequest('This lead is already in a sequence. Stop it first.');
    const startedAt = now();
    const [row] = await db.insert(sequenceEnrollment).values({ workspaceId: ctx.workspace.id, sequenceId: s.id, leadId: current.id, senderId: ctx.user.id, startedAt, nextAt: dueAt(startedAt, s.steps[0]) }).returning();
    await db.insert(leadActivity).values({ workspaceId: ctx.workspace.id, leadId: current.id, type: 'note', body: `Added to the sequence “${s.name}”`, createdBy: ctx.user.id });
    // A day-0 step runs straight away, as HubSpot sends the first e-mail on enrolling.
    if (row && s.steps[0]?.day === 0) await runEnrollment(row, request.log);
    return reply.code(201).send({ enrollments: await activeEnrollments([current.id]) });
  });

  app.delete<{ Params: { id: string; enrollmentId: string } }>('/api/leads/:id/sequences/:enrollmentId', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'leads.edit');
    const current = await loadLead(ctx, request.params.id);
    const eid = z.uuid().safeParse(request.params.enrollmentId);
    if (!eid.success) throw notFound('Sequence');
    await db.update(sequenceEnrollment).set({ status: 'stopped', stopReason: `Stopped by ${ctx.user.name}`, nextAt: null }).where(and(eq(sequenceEnrollment.id, eid.data), eq(sequenceEnrollment.leadId, current.id), eq(sequenceEnrollment.status, 'active')));
    return { enrollments: await activeEnrollments([current.id]) };
  });

  app.post<{ Params: { id: string } }>('/api/leads/:id/activities', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'leads.view');
    const current = await loadLead(ctx, request.params.id);
    const { nextFollowUpAt, subject, send, template, ...body } = activityBody.parse(request.body);
    if (body.type === 'email' && send) {
      await sendRecordEmail(ctx, current.email, subject || `${ctx.workspace.name}`, body.body);
      body.body = emailLog(subject || ctx.workspace.name, body.body);
    }
    if (body.type === 'sms' && send) await sendSms(current.phone, body.body);
    if (body.type === 'whatsapp' && send) {
      if (!current.phone) throw badRequest('Add a phone number first.');
      await sendFromOrgNumber(ctx.workspace.id, current.phone, body.body, template);
    }
    const outcomeLabel = body.outcome ? labelOf(leadOptions.callOutcomes, body.outcome) : '';

    // A logged call moves a new lead along: connected means Contacted, anything else Attempting contact.
    let nextStatus: string | null = null;
    if (body.type === 'call' && body.outcome) {
      const connected = body.outcome === 'connected' || body.outcome === 'call_back';
      if (current.status === 'new') nextStatus = connected ? 'contacted' : 'attempting';
      else if (current.status === 'attempting' && connected) nextStatus = 'contacted';
    }
    // HubSpot's lead progression, with WhatsApp counted as outreach (India): a WhatsApp or e-mail sent moves a new
    // lead to Attempting; a meeting held means the client was reached.
    if ((body.type === 'whatsapp' || body.type === 'email' || body.type === 'sms') && current.status === 'new') nextStatus = 'attempting';
    if (body.type === 'meeting' && (current.status === 'new' || current.status === 'attempting')) nextStatus = 'contacted';

    const created = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(leadActivity)
        .values({
          workspaceId: ctx.workspace.id,
          leadId: current.id,
          createdBy: ctx.user.id,
          type: body.type,
          outcome: body.outcome ?? null,
          body: body.type === 'call' ? [outcomeLabel, body.body].filter(Boolean).join(': ') : body.body,
        })
        .returning();
      if (nextStatus) {
        await tx.insert(leadActivity).values({
          workspaceId: ctx.workspace.id,
          leadId: current.id,
          createdBy: ctx.user.id,
          type: 'status',
          body: `Moved from ${labelOf(leadOptions.statuses, current.status)} to ${labelOf(leadOptions.statuses, nextStatus)}`,
        });
      }
      await tx
        .update(lead)
        .set({
          updatedAt: now(),
          ...(nextStatus ? { status: nextStatus } : {}),
          // A call logged without a new date was the one planned for today or earlier.
          ...(nextFollowUpAt !== undefined ? { nextFollowUpAt: nextFollowUpAt ? new Date(nextFollowUpAt) : null } : body.type === 'call' && doneWithCall(current.nextFollowUpAt) ? { nextFollowUpAt: null } : {}),
        })
        .where(eq(lead.id, current.id));
      return row;
    });
    const verb = { call: `logged a call with ${current.name}`, note: `added a note on ${current.name}`, email: `logged an email with ${current.name}`, whatsapp: `logged a WhatsApp message with ${current.name}`, meeting: `logged a meeting with ${current.name}`, sms: `sent a text to ${current.name}` }[body.type];
    await notify([...current.watchers, current.ownerId], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'activity', action: verb, recordType: 'lead', recordLabel: `L-${String(current.number).padStart(4, '0')} ${current.name}`, link: `/app/leads/${current.id}`, snippet: body.body || outcomeLabel || null });
    return reply.code(201).send({ activity: created, status: nextStatus ?? current.status });
  });
}
