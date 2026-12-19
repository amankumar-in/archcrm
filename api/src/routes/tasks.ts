import { now, sqlNow, sqlStartOfTodayIst } from '../lib/clock.js';
import { and, asc, desc, eq, gte, isNotNull, isNull, lt, sql, type SQL } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { deal, lead, membership, siteVisit, task, user } from '../db/schema/index.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, notFound } from '../lib/errors.js';

const canSee = (ctx: WorkspaceContext, t: { assignedTo: string | null; createdBy: string | null }) =>
  ctx.role.recordAccess === 'all' || t.assignedTo === ctx.user.id || t.createdBy === ctx.user.id;
const scope = (ctx: WorkspaceContext) =>
  ctx.role.recordAccess === 'all' ? undefined : sql`(${task.assignedTo} = ${ctx.user.id} or ${task.createdBy} = ${ctx.user.id})`;

async function assertActiveMember(ctx: WorkspaceContext, userId: string) {
  const [m] = await db
    .select({ id: membership.id })
    .from(membership)
    .where(and(eq(membership.workspaceId, ctx.workspace.id), eq(membership.userId, userId), eq(membership.status, 'active')));
  if (!m) throw badRequest('Assign the task to an active user in your firm.');
}

async function assertLinks(ctx: WorkspaceContext, body: { leadId?: string | null; dealId?: string | null; visitId?: string | null }) {
  const checks: Array<Promise<unknown[]>> = [];
  if (body.leadId) checks.push(db.select({ id: lead.id }).from(lead).where(and(eq(lead.id, body.leadId), eq(lead.workspaceId, ctx.workspace.id))));
  if (body.dealId) checks.push(db.select({ id: deal.id }).from(deal).where(and(eq(deal.id, body.dealId), eq(deal.workspaceId, ctx.workspace.id))));
  if (body.visitId) checks.push(db.select({ id: siteVisit.id }).from(siteVisit).where(and(eq(siteVisit.id, body.visitId), eq(siteVisit.workspaceId, ctx.workspace.id))));
  for (const rows of await Promise.all(checks)) if (!rows.length) throw badRequest('The linked record does not exist.');
}

async function loadTask(ctx: WorkspaceContext, id: string) {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) throw notFound('Task');
  const [row] = await db.select().from(task).where(and(eq(task.id, parsed.data), eq(task.workspaceId, ctx.workspace.id)));
  if (!row || !canSee(ctx, row)) throw notFound('Task');
  return row;
}

const fields = {
  title: z.string().trim().min(1, 'Write what needs to be done.').max(200),
  notes: z.string().trim().max(4000).nullish().transform((v) => v || null),
  dueAt: z.iso.datetime({ offset: true }).nullish(),
  priority: z.enum(['high', 'normal', 'low']),
  assignedTo: z.string().nullish(),
  leadId: z.uuid().nullish(),
  dealId: z.uuid().nullish(),
  visitId: z.uuid().nullish(),
};

export async function taskRoutes(app: FastifyInstance) {
  app.get('/api/tasks', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'tasks.view');
    const q = z
      .object({
        view: z.enum(['open', 'overdue', 'today', 'upcoming', 'no_date', 'done']).default('open'),
        assigned: z.enum(['me', 'all', 'created_by_me']).default('me'),
        leadId: z.uuid().optional(),
        dealId: z.uuid().optional(),
        visitId: z.uuid().optional(),
      })
      .parse(request.query);
    const filters: (SQL | undefined)[] = [eq(task.workspaceId, ctx.workspace.id), scope(ctx)];
    if (q.leadId || q.dealId || q.visitId) {
      if (q.leadId) filters.push(eq(task.leadId, q.leadId));
      if (q.dealId) filters.push(eq(task.dealId, q.dealId));
      if (q.visitId) filters.push(eq(task.visitId, q.visitId));
    } else {
      if (q.assigned === 'me') filters.push(eq(task.assignedTo, ctx.user.id));
      if (q.assigned === 'created_by_me') filters.push(eq(task.createdBy, ctx.user.id));
      if (q.view === 'done') filters.push(eq(task.status, 'done'));
      else filters.push(eq(task.status, 'open'));
      if (q.view === 'overdue') filters.push(isNotNull(task.dueAt), lt(task.dueAt, sqlNow()));
      if (q.view === 'today') filters.push(gte(task.dueAt, sqlStartOfTodayIst()), lt(task.dueAt, sql`${sqlStartOfTodayIst()} + interval '1 day'`));
      if (q.view === 'upcoming') filters.push(gte(task.dueAt, sql`${sqlStartOfTodayIst()} + interval '1 day'`));
      if (q.view === 'no_date') filters.push(isNull(task.dueAt));
    }
    const tasks = await db
      .select({
        id: task.id,
        title: task.title,
        notes: task.notes,
        dueAt: task.dueAt,
        priority: task.priority,
        status: task.status,
        assignedTo: task.assignedTo,
        assignedName: user.name,
        leadId: task.leadId,
        leadName: lead.name,
        dealId: task.dealId,
        dealName: deal.name,
        visitId: task.visitId,
        completedAt: task.completedAt,
      })
      .from(task)
      .leftJoin(user, eq(user.id, task.assignedTo))
      .leftJoin(lead, eq(lead.id, task.leadId))
      .leftJoin(deal, eq(deal.id, task.dealId))
      .where(and(...filters))
      .orderBy(...(q.view === 'done' ? [desc(task.completedAt)] : [sql`${task.dueAt} asc nulls last`, asc(task.createdAt)]))
      .limit(300);

    // Counts for the tabs (open tasks for the same assignee filter).
    const countBase = [eq(task.workspaceId, ctx.workspace.id), scope(ctx), eq(task.status, 'open'), q.assigned === 'me' ? eq(task.assignedTo, ctx.user.id) : q.assigned === 'created_by_me' ? eq(task.createdBy, ctx.user.id) : undefined];
    const [[overdue], [today]] = await Promise.all([
      db.select({ value: sql<number>`count(*)::int` }).from(task).where(and(...countBase, isNotNull(task.dueAt), lt(task.dueAt, sqlNow()))),
      db.select({ value: sql<number>`count(*)::int` }).from(task).where(and(...countBase, gte(task.dueAt, sqlStartOfTodayIst()), lt(task.dueAt, sql`${sqlStartOfTodayIst()} + interval '1 day'`))),
    ]);
    return { tasks, counts: { overdue: overdue?.value ?? 0, today: today?.value ?? 0 } };
  });

  app.post('/api/tasks', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'tasks.create');
    const body = z.object({ ...fields, priority: fields.priority.default('normal') }).parse(request.body);
    const assignedTo = body.assignedTo === undefined ? ctx.user.id : body.assignedTo;
    if (assignedTo) await assertActiveMember(ctx, assignedTo);
    await assertLinks(ctx, body);
    const [created] = await db
      .insert(task)
      .values({ ...body, assignedTo, dueAt: body.dueAt ? new Date(body.dueAt) : null, workspaceId: ctx.workspace.id, createdBy: ctx.user.id })
      .returning();
    return reply.code(201).send({ task: created });
  });

  app.patch<{ Params: { id: string } }>('/api/tasks/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'tasks.edit');
    const current = await loadTask(ctx, request.params.id);
    const body = z.object({ ...fields, status: z.enum(['open', 'done']) }).partial().parse(request.body);
    if (body.assignedTo) await assertActiveMember(ctx, body.assignedTo);
    await assertLinks(ctx, body);
    const { dueAt, ...rest } = body;
    const [updated] = await db
      .update(task)
      .set({
        ...rest,
        ...(dueAt !== undefined ? { dueAt: dueAt ? new Date(dueAt) : null } : {}),
        ...(body.status ? { completedAt: body.status === 'done' ? (current.completedAt ?? now()) : null } : {}),
      })
      .where(eq(task.id, current.id))
      .returning();
    return { task: updated };
  });

  app.delete<{ Params: { id: string } }>('/api/tasks/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'tasks.delete');
    const current = await loadTask(ctx, request.params.id);
    await db.delete(task).where(eq(task.id, current.id));
    return reply.code(204).send();
  });
}
