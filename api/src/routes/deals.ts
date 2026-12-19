import { and, asc, desc, eq, ilike, or, sql, type SQL } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { deal, dealActivity, lead, leadActivity, membership, pipeline, pipelineStage, user } from '../db/schema/index.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, notFound } from '../lib/errors.js';
import { canSeeRecord, recordScope } from '../lib/record-access.js';
import { defaultPipelines, defaultStages, lostReasonKeys, lostReasons } from '../modules/deal-options.js';

const inr = (n: number | null) => (n == null ? 'no value' : `₹${n.toLocaleString('en-IN')}`);

/** Firms created before the pipeline existed get the default pipelines on first use. */
export async function ensurePipelines(workspaceId: string) {
  const existing = await db.select({ id: pipeline.id }).from(pipeline).where(eq(pipeline.workspaceId, workspaceId)).limit(1);
  if (existing.length) return;
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`pipelines:${workspaceId}`}))`);
    const again = await tx.select({ id: pipeline.id }).from(pipeline).where(eq(pipeline.workspaceId, workspaceId)).limit(1);
    if (again.length) return;
    for (const [i, name] of defaultPipelines.entries()) {
      const [p] = await tx.insert(pipeline).values({ workspaceId, name, position: i }).returning();
      await tx.insert(pipelineStage).values(defaultStages.map((s, position) => ({ ...s, pipelineId: p!.id, position })));
    }
  });
}

async function loadPipelines(workspaceId: string) {
  await ensurePipelines(workspaceId);
  const pipelines = await db.select().from(pipeline).where(eq(pipeline.workspaceId, workspaceId)).orderBy(asc(pipeline.position));
  const stages = await db
    .select()
    .from(pipelineStage)
    .where(sql`${pipelineStage.pipelineId} in (select id from pipeline where workspace_id = ${workspaceId})`)
    .orderBy(asc(pipelineStage.position));
  return pipelines.map((p) => ({ ...p, stages: stages.filter((s) => s.pipelineId === p.id) }));
}

async function assertActiveMember(ctx: WorkspaceContext, userId: string) {
  const [m] = await db
    .select({ id: membership.id })
    .from(membership)
    .where(and(eq(membership.workspaceId, ctx.workspace.id), eq(membership.userId, userId), eq(membership.status, 'active')));
  if (!m) throw badRequest('The owner must be an active user in your firm.');
}

async function loadDeal(ctx: WorkspaceContext, id: string) {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) throw notFound('Deal');
  const [row] = await db.select().from(deal).where(and(eq(deal.id, parsed.data), eq(deal.workspaceId, ctx.workspace.id)));
  if (!row || !canSeeRecord(ctx, row)) throw notFound('Deal');
  return row;
}

async function stageIn(ctx: WorkspaceContext, stageId: string) {
  const [row] = await db
    .select({ stage: pipelineStage, pipelineId: pipeline.id })
    .from(pipelineStage)
    .innerJoin(pipeline, eq(pipeline.id, pipelineStage.pipelineId))
    .where(and(eq(pipelineStage.id, stageId), eq(pipeline.workspaceId, ctx.workspace.id)));
  if (!row) throw badRequest('That stage does not exist.');
  return row.stage;
}

const dealFields = {
  name: z.string().trim().min(1, 'Enter a deal name.').max(160),
  value: z.number().int().min(0).max(1_000_000_000_000).nullish(),
  expectedCloseDate: z.iso.date().nullish(),
  ownerId: z.string().nullish(),
  notes: z.string().trim().max(4000).nullish().transform((v) => v || null),
  stageId: z.uuid(),
  lostReason: z.enum(lostReasonKeys).nullish(),
};

async function createDeal(
  ctx: WorkspaceContext,
  input: { name: string; stageId: string; value?: number | null; expectedCloseDate?: string | null; ownerId?: string | null; notes?: string | null; leadId?: string | null },
  note: string,
) {
  const stage = await stageIn(ctx, input.stageId);
  if (stage.kind !== 'open') throw badRequest('New deals start in an open stage.');
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`deals:${ctx.workspace.id}`}))`);
    const [max] = await tx
      .select({ value: sql<number>`coalesce(max(${deal.number}), 0)::int` })
      .from(deal)
      .where(eq(deal.workspaceId, ctx.workspace.id));
    const [row] = await tx
      .insert(deal)
      .values({
        workspaceId: ctx.workspace.id,
        number: (max?.value ?? 0) + 1,
        name: input.name,
        leadId: input.leadId ?? null,
        pipelineId: stage.pipelineId,
        stageId: stage.id,
        value: input.value ?? null,
        expectedCloseDate: input.expectedCloseDate ?? null,
        ownerId: input.ownerId === undefined ? ctx.user.id : input.ownerId,
        notes: input.notes ?? null,
        createdBy: ctx.user.id,
      })
      .returning();
    await tx.insert(dealActivity).values({ workspaceId: ctx.workspace.id, dealId: row!.id, type: 'created', body: note, createdBy: ctx.user.id });
    return row!;
  });
}

export async function dealRoutes(app: FastifyInstance) {
  app.get('/api/pipelines', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'deals.view');
    return { pipelines: await loadPipelines(ctx.workspace.id), lostReasons };
  });

  /** All deals of one pipeline for the board, with totals per stage. */
  app.get('/api/deals', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'deals.view');
    const q = z
      .object({ pipelineId: z.uuid().optional(), q: z.string().trim().max(100).optional(), owner: z.string().optional() })
      .parse(request.query);
    const pipelines = await loadPipelines(ctx.workspace.id);
    const current = pipelines.find((p) => p.id === q.pipelineId) ?? pipelines[0];
    if (!current) return { pipeline: null, deals: [] };

    const filters: (SQL | undefined)[] = [eq(deal.workspaceId, ctx.workspace.id), eq(deal.pipelineId, current.id), recordScope(ctx, deal)];
    if (q.q) filters.push(or(ilike(deal.name, `%${q.q}%`), ilike(lead.phone, `%${q.q.replace(/\D/g, '') || q.q}%`)));
    if (q.owner === 'me') filters.push(eq(deal.ownerId, ctx.user.id));
    // Closed deals only show for 30 days on the board.
    filters.push(sql`(${deal.closedAt} is null or ${deal.closedAt} > now() - interval '30 days')`);

    const deals = await db
      .select({
        id: deal.id,
        number: deal.number,
        name: deal.name,
        stageId: deal.stageId,
        value: deal.value,
        expectedCloseDate: deal.expectedCloseDate,
        stageChangedAt: deal.stageChangedAt,
        ownerId: deal.ownerId,
        ownerName: user.name,
        phone: lead.phone,
        leadId: deal.leadId,
      })
      .from(deal)
      .leftJoin(user, eq(user.id, deal.ownerId))
      .leftJoin(lead, eq(lead.id, deal.leadId))
      .where(and(...filters))
      .orderBy(desc(deal.stageChangedAt));
    return { pipeline: current, pipelines: pipelines.map((p) => ({ id: p.id, name: p.name })), deals };
  });

  app.post('/api/deals', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'deals.create');
    const body = z.object(dealFields).omit({ lostReason: true }).parse(request.body);
    if (body.ownerId) await assertActiveMember(ctx, body.ownerId);
    const created = await createDeal(ctx, body, 'Deal created');
    return reply.code(201).send({ deal: created });
  });

  /** Turn a lead into a deal. A lead converts once; later calls return the same deal. */
  app.post<{ Params: { id: string } }>('/api/leads/:id/convert', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'deals.create');
    assertCan(ctx, 'leads.edit');
    const leadId = z.uuid().safeParse(request.params.id);
    if (!leadId.success) throw notFound('Lead');
    const [source] = await db.select().from(lead).where(and(eq(lead.id, leadId.data), eq(lead.workspaceId, ctx.workspace.id)));
    if (!source || !canSeeRecord(ctx, source)) throw notFound('Lead');

    const [existing] = await db.select().from(deal).where(eq(deal.leadId, source.id));
    if (existing) return { deal: existing, existing: true };

    const body = z
      .object({ stageId: z.uuid().optional(), value: dealFields.value, expectedCloseDate: dealFields.expectedCloseDate, name: dealFields.name.optional() })
      .parse(request.body ?? {});
    const pipelines = await loadPipelines(ctx.workspace.id);
    const stageId = body.stageId ?? pipelines[0]!.stages[0]!.id;

    const created = await createDeal(
      ctx,
      { name: body.name ?? source.name, stageId, value: body.value, expectedCloseDate: body.expectedCloseDate, ownerId: source.ownerId ?? ctx.user.id, leadId: source.id },
      `Converted from lead L-${String(source.number).padStart(4, '0')}`,
    );
    const statusChanged = source.status !== 'qualified';
    await db.update(lead).set({ status: 'qualified', unqualifiedReason: null }).where(eq(lead.id, source.id));
    await db.insert(leadActivity).values([
      ...(statusChanged
        ? [{ workspaceId: ctx.workspace.id, leadId: source.id, type: 'status' as const, body: 'Status changed to Qualified', createdBy: ctx.user.id }]
        : []),
      { workspaceId: ctx.workspace.id, leadId: source.id, type: 'note' as const, body: `Converted to deal D-${String(created.number).padStart(4, '0')}`, createdBy: ctx.user.id },
    ]);
    return reply.code(201).send({ deal: created, existing: false });
  });

  app.get<{ Params: { id: string } }>('/api/deals/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'deals.view');
    const row = await loadDeal(ctx, request.params.id);
    const [[owner], [linked], activities, pipelines] = await Promise.all([
      row.ownerId ? db.select({ name: user.name }).from(user).where(eq(user.id, row.ownerId)) : Promise.resolve([]),
      row.leadId
        ? db.select({ id: lead.id, number: lead.number, name: lead.name, phone: lead.phone, email: lead.email }).from(lead).where(eq(lead.id, row.leadId))
        : Promise.resolve([]),
      db
        .select({ id: dealActivity.id, type: dealActivity.type, body: dealActivity.body, createdAt: dealActivity.createdAt, authorName: user.name })
        .from(dealActivity)
        .leftJoin(user, eq(user.id, dealActivity.createdBy))
        .where(eq(dealActivity.dealId, row.id))
        .orderBy(desc(dealActivity.createdAt))
        .limit(200),
      loadPipelines(ctx.workspace.id),
    ]);
    return { deal: { ...row, ownerName: owner?.name ?? null }, lead: linked ?? null, activities, pipeline: pipelines.find((p) => p.id === row.pipelineId) };
  });

  app.patch<{ Params: { id: string } }>('/api/deals/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'deals.edit');
    const current = await loadDeal(ctx, request.params.id);
    const body = z.object(dealFields).partial().parse(request.body);
    if (body.ownerId) await assertActiveMember(ctx, body.ownerId);

    const changes: Array<typeof dealActivity.$inferInsert> = [];
    const base = { workspaceId: ctx.workspace.id, dealId: current.id, createdBy: ctx.user.id };
    const patch: Partial<typeof deal.$inferInsert> = { ...body };

    if (body.stageId && body.stageId !== current.stageId) {
      const [to, from] = await Promise.all([stageIn(ctx, body.stageId), stageIn(ctx, current.stageId)]);
      if (to.kind === 'lost' && !(body.lostReason ?? current.lostReason)) throw badRequest('Choose why the deal was lost.');
      patch.pipelineId = to.pipelineId;
      patch.stageChangedAt = new Date();
      patch.closedAt = to.kind === 'open' ? null : new Date();
      if (to.kind !== 'lost') patch.lostReason = null;
      const reason = to.kind === 'lost' ? lostReasons.find((r) => r.key === (body.lostReason ?? current.lostReason))?.label : null;
      changes.push({ ...base, type: 'stage', body: `Moved from ${from.name} to ${to.name}${reason ? ` (${reason})` : ''}` });
    }
    if (body.value !== undefined && body.value !== current.value) {
      changes.push({ ...base, type: 'value', body: `Value changed from ${inr(current.value)} to ${inr(body.value ?? null)}` });
    }
    if (body.ownerId !== undefined && body.ownerId !== current.ownerId) {
      const [o] = body.ownerId ? await db.select({ name: user.name }).from(user).where(eq(user.id, body.ownerId)) : [];
      changes.push({ ...base, type: 'owner', body: o ? `Assigned to ${o.name}` : 'Unassigned' });
    }
    const updated = await db.transaction(async (tx) => {
      const [row] = await tx.update(deal).set(patch).where(eq(deal.id, current.id)).returning();
      if (changes.length) await tx.insert(dealActivity).values(changes);
      return row;
    });
    return { deal: updated };
  });

  app.delete<{ Params: { id: string } }>('/api/deals/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'deals.delete');
    const current = await loadDeal(ctx, request.params.id);
    await db.delete(deal).where(eq(deal.id, current.id));
    return reply.code(204).send();
  });

  app.post<{ Params: { id: string } }>('/api/deals/:id/activities', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'deals.view');
    const current = await loadDeal(ctx, request.params.id);
    const { body } = z.object({ body: z.string().trim().min(1, 'Write something first.').max(4000) }).parse(request.body);
    const [created] = await db
      .insert(dealActivity)
      .values({ workspaceId: ctx.workspace.id, dealId: current.id, type: 'note', body, createdBy: ctx.user.id })
      .returning();
    await db.update(deal).set({ updatedAt: new Date() }).where(eq(deal.id, current.id));
    return reply.code(201).send({ activity: created });
  });
}
