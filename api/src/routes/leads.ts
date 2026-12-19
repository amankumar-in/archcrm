import { now, sqlNow, sqlStartOfTodayIst } from '../lib/clock.js';
import { and, asc, count, desc, eq, gte, ilike, isNotNull, isNull, lt, or, sql, type SQL } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { contact, deal, lead, leadActivity, membership, user } from '../db/schema/index.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, HttpError, notFound } from '../lib/errors.js';
import { normalizePhone } from '../lib/phone.js';
import { canSeeRecord, recordScope } from '../lib/record-access.js';
import { labelOf, leadOptionKeys, leadOptions } from '../modules/lead-options.js';

const k = leadOptionKeys;
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v ? v : null));
const phoneField = z.string().trim().transform((value, ctx) => {
  const normalized = normalizePhone(value);
  if (!normalized) {
    ctx.addIssue({ code: 'custom', message: 'Enter a valid phone number, for example 98765 43210.' });
    return z.NEVER;
  }
  return normalized;
});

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
  unqualifiedReason: z.enum(k.unqualifiedReason).nullish(),
  priority: z.enum(k.priority),
  ownerId: z.string().nullish(),
  nextFollowUpAt: z.iso.datetime({ offset: true }).nullish(),
  requirements: optionalText(4000),
  referredById: z.uuid().nullish(),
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
    message: 'Choose why the lead is unqualified.',
  });
const updateBody = z.object(leadFields).partial();

const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.enum(['open', ...k.status]).optional(),
  priority: z.enum(k.priority).optional(),
  source: z.enum(k.source).optional(),
  owner: z.string().optional(), // 'me', 'unassigned' or a user id
  followUp: z.enum(['overdue', 'today', 'none']).optional(),
  sort: z.enum(['newest', 'oldest', 'follow_up', 'updated']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});


async function assertActiveMember(ctx: WorkspaceContext, userId: string) {
  const [m] = await db
    .select({ id: membership.id })
    .from(membership)
    .where(and(eq(membership.workspaceId, ctx.workspace.id), eq(membership.userId, userId), eq(membership.status, 'active')));
  if (!m) throw badRequest('The owner must be an active user in your firm.');
}

async function assertContact(ctx: WorkspaceContext, contactId: string) {
  const [c] = await db.select({ id: contact.id }).from(contact).where(and(eq(contact.id, contactId), eq(contact.workspaceId, ctx.workspace.id)));
  if (!c) throw badRequest('That contact does not exist.');
}

async function findDuplicates(ctx: WorkspaceContext, phones: string[], excludeId?: string) {
  if (!phones.length) return [];
  const phoneMatch = or(...phones.flatMap((p) => [eq(lead.phone, p), eq(lead.altPhone, p)]));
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
    canOpen: canSeeRecord(ctx, r),
  }));
}

async function loadLead(ctx: WorkspaceContext, id: string) {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) throw notFound('Lead');
  const [row] = await db
    .select()
    .from(lead)
    .where(and(eq(lead.id, parsed.data), eq(lead.workspaceId, ctx.workspace.id)));
  if (!row || !canSeeRecord(ctx, row)) throw notFound('Lead');
  return row;
}

export async function leadRoutes(app: FastifyInstance) {
  app.get('/api/leads/options', async (request) => {
    await requireMember(request);
    return leadOptions;
  });

  app.get('/api/leads', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'leads.view');
    const q = listQuery.parse(request.query);

    const filters: (SQL | undefined)[] = [eq(lead.workspaceId, ctx.workspace.id), recordScope(ctx, lead)];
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
    if (q.status === 'open') filters.push(sql`${lead.status} not in ('unqualified','converted')`);
    else if (q.status) filters.push(eq(lead.status, q.status));
    if (q.priority) filters.push(eq(lead.priority, q.priority));
    if (q.source) filters.push(eq(lead.source, q.source));
    if (q.owner === 'me') filters.push(eq(lead.ownerId, ctx.user.id));
    else if (q.owner === 'unassigned') filters.push(isNull(lead.ownerId));
    else if (q.owner) filters.push(eq(lead.ownerId, q.owner));

    // "Today" and "overdue" use India time, where the firms work.
        if (q.followUp === 'overdue') filters.push(isNotNull(lead.nextFollowUpAt), lt(lead.nextFollowUpAt, sqlNow()));
    if (q.followUp === 'today')
      filters.push(gte(lead.nextFollowUpAt, sqlStartOfTodayIst()), lt(lead.nextFollowUpAt, sql`${sqlStartOfTodayIst()} + interval '1 day'`));
    if (q.followUp === 'none') filters.push(isNull(lead.nextFollowUpAt));

    const where = and(...filters);
    const order =
      q.sort === 'oldest'
        ? [asc(lead.createdAt)]
        : q.sort === 'follow_up'
          ? [sql`${lead.nextFollowUpAt} asc nulls last`, desc(lead.createdAt)]
          : q.sort === 'updated'
            ? [desc(lead.updatedAt)]
            : [desc(lead.createdAt)];

    const [rows, [total]] = await Promise.all([
      db
        .select({
          id: lead.id,
          number: lead.number,
          name: lead.name,
          phone: lead.phone,
          city: lead.city,
          locality: lead.locality,
          source: lead.source,
          service: lead.service,
          configuration: lead.configuration,
          budget: lead.budget,
          status: lead.status,
          priority: lead.priority,
          ownerId: lead.ownerId,
          ownerName: user.name,
          nextFollowUpAt: lead.nextFollowUpAt,
          createdAt: lead.createdAt,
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

  app.get('/api/leads/check-phone', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'leads.view');
    const { phone, exclude } = z.object({ phone: z.string(), exclude: z.uuid().optional() }).parse(request.query);
    const normalized = normalizePhone(phone);
    return { duplicates: normalized ? await findDuplicates(ctx, [normalized], exclude) : [] };
  });

  app.post('/api/leads', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'leads.create');
    const { allowDuplicate, ...body } = createBody.parse(request.body);
    const ownerId = body.ownerId === undefined ? ctx.user.id : body.ownerId;
    if (ownerId) await assertActiveMember(ctx, ownerId);
    if (body.referredById) await assertContact(ctx, body.referredById);
    if (body.status !== 'unqualified') body.unqualifiedReason = null;

    if (!allowDuplicate) {
      const duplicates = await findDuplicates(ctx, [body.phone, body.altPhone].filter((p): p is string => Boolean(p)));
      if (duplicates.length) {
        return reply.code(409).send({
          code: 'duplicate',
          message: 'A lead with this phone number already exists.',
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
          createdAt: leadActivity.createdAt,
          authorName: user.name,
        })
        .from(leadActivity)
        .leftJoin(user, eq(user.id, leadActivity.createdBy))
        .where(eq(leadActivity.leadId, row.id))
        .orderBy(desc(leadActivity.createdAt))
        .limit(200),
      findDuplicates(ctx, [row.phone, row.altPhone].filter((p): p is string => Boolean(p)), row.id),
      db.select({ id: deal.id, number: deal.number }).from(deal).where(eq(deal.leadId, row.id)),
    ]);
    const [referredBy] = row.referredById ? await db.select({ id: contact.id, name: contact.name }).from(contact).where(eq(contact.id, row.referredById)) : [];
    const [client] = row.contactId ? await db.select({ id: contact.id, name: contact.name, number: contact.number }).from(contact).where(eq(contact.id, row.contactId)) : [];
    return { lead: { ...row, ownerName: owner[0]?.name ?? null }, activities, duplicates, deal: linkedDeal[0] ?? null, referredBy: referredBy ?? null, client: client ?? null };
  });

  app.patch<{ Params: { id: string } }>('/api/leads/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'leads.edit');
    const current = await loadLead(ctx, request.params.id);
    const body = updateBody.parse(request.body);

    const status = body.status ?? current.status;
    const reason = body.unqualifiedReason !== undefined ? body.unqualifiedReason : current.unqualifiedReason;
    if (status === 'unqualified' && !reason) {
      throw new HttpError(400, 'invalid_input', 'Choose why the lead is unqualified.');
    }
    if (status !== 'unqualified') body.unqualifiedReason = null;
    if (body.status === 'converted' && current.status !== 'converted') {
      throw badRequest('Use Convert to deal to convert a lead.');
    }
    if (body.ownerId) await assertActiveMember(ctx, body.ownerId);
    if (body.referredById) await assertContact(ctx, body.referredById);

    const changes: Array<typeof leadActivity.$inferInsert> = [];
    const base = { workspaceId: ctx.workspace.id, leadId: current.id, createdBy: ctx.user.id };
    if (body.status && body.status !== current.status) {
      const why = body.status === 'unqualified' && reason ? ` (${labelOf(leadOptions.unqualifiedReasons, reason)})` : '';
      changes.push({
        ...base,
        type: 'status',
        body: `Status changed from ${labelOf(leadOptions.statuses, current.status)} to ${labelOf(leadOptions.statuses, body.status)}${why}`,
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
      return row;
    });
    return { lead: updated };
  });

  app.delete<{ Params: { id: string } }>('/api/leads/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'leads.delete');
    const current = await loadLead(ctx, request.params.id);
    await db.delete(lead).where(eq(lead.id, current.id));
    return reply.code(204).send();
  });

  const activityBody = z
    .object({
      type: z.enum(['note', 'call']),
      body: z.string().trim().max(4000).default(''),
      outcome: z.enum(k.callOutcome).optional(),
      /** Set or clear the next follow-up while logging. Leave out to keep it. */
      nextFollowUpAt: z.iso.datetime({ offset: true }).nullable().optional(),
    })
    .refine((v) => v.type === 'call' ? Boolean(v.outcome) : v.body.length > 0, {
      message: 'Write a note, or choose how the call went.',
      path: ['body'],
    });

  app.post<{ Params: { id: string } }>('/api/leads/:id/activities', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'leads.view');
    const current = await loadLead(ctx, request.params.id);
    const { nextFollowUpAt, ...body } = activityBody.parse(request.body);
    const outcomeLabel = body.outcome ? labelOf(leadOptions.callOutcomes, body.outcome) : '';

    // A logged call moves a new lead along: connected means Contacted, anything else Attempting contact.
    let nextStatus: string | null = null;
    if (body.type === 'call' && body.outcome) {
      const connected = body.outcome === 'connected' || body.outcome === 'call_back';
      if (current.status === 'new') nextStatus = connected ? 'contacted' : 'attempting';
      else if (current.status === 'attempting' && connected) nextStatus = 'contacted';
    }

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
          body: `Status changed from ${labelOf(leadOptions.statuses, current.status)} to ${labelOf(leadOptions.statuses, nextStatus)}`,
        });
      }
      await tx
        .update(lead)
        .set({
          updatedAt: now(),
          ...(nextStatus ? { status: nextStatus } : {}),
          ...(nextFollowUpAt !== undefined ? { nextFollowUpAt: nextFollowUpAt ? new Date(nextFollowUpAt) : null } : {}),
        })
        .where(eq(lead.id, current.id));
      return row;
    });
    return reply.code(201).send({ activity: created, status: nextStatus ?? current.status });
  });
}
