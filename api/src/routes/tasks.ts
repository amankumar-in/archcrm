import { likeTerm, recordNumber } from '../lib/search.js';
import { notify } from '../lib/notify.js';
import { now, nowMs, sqlNow, sqlStartOfTodayIst } from '../lib/clock.js';
import { and, asc, desc, eq, gte, isNotNull, isNull, lt, sql, type SQL } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { cleanCustom, customBody } from '../lib/custom-fields.js';
import { db } from '../db/client.js';
import { overdueTask } from '../lib/counts.js';
import { workItems } from '../lib/work-items.js';
import { followUps } from '../lib/follow-ups.js';
import { contact, deal, lead, membership, project, siteVisit, task, taskActivity, taskAttachment, taskCheckItem, taskComment, taskIcons, taskLabel, taskStatus, user } from '../db/schema/index.js';
import { randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { pipeline as streamPipeline } from 'node:stream/promises';
import multipart from '@fastify/multipart';
import { arrayOverlaps, inArray, ilike, or } from 'drizzle-orm';
import { filePath } from './media.js';
import { HttpError } from '../lib/errors.js';
import { peopleFor, visiblePeople } from '../lib/record-access.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, notFound } from '../lib/errors.js';

/** Own-records roles see tasks assigned to them, created by them, or that they watch. */
// Team access also sees tasks assigned to or created by teammates.
const canSee = (ctx: WorkspaceContext, t: { assignedTo: string | null; createdBy: string | null; watchers?: string[] }) => {
  const people = visiblePeople(ctx);
  return people === null || (t.assignedTo !== null && people.includes(t.assignedTo)) || (t.createdBy !== null && people.includes(t.createdBy)) || Boolean(t.watchers?.includes(ctx.user.id));
};
const scope = (ctx: WorkspaceContext) => {
  const people = visiblePeople(ctx);
  if (people === null) return undefined;
  const list = sql.join(people.map((p) => sql`${p}`), sql`, `);
  return sql`(${task.assignedTo} in (${list}) or ${task.createdBy} in (${list}) or ${ctx.user.id} = any(${task.watchers}))`;
};

async function assertActiveMember(ctx: WorkspaceContext, userId: string) {
  const [m] = await db
    .select({ id: membership.id })
    .from(membership)
    .where(and(eq(membership.workspaceId, ctx.workspace.id), eq(membership.userId, userId), eq(membership.status, 'active')));
  if (!m) throw badRequest('Assign the task to an active user in your organization.');
}

async function assertLinks(ctx: WorkspaceContext, body: { projectId?: string | null; leadId?: string | null; dealId?: string | null; visitId?: string | null; contactId?: string | null }) {
  const checks: Array<Promise<unknown[]>> = [];
  if (body.projectId) checks.push(db.select({ id: project.id }).from(project).where(and(eq(project.id, body.projectId), eq(project.workspaceId, ctx.workspace.id))));
  if (body.contactId) checks.push(db.select({ id: contact.id }).from(contact).where(and(eq(contact.id, body.contactId), eq(contact.workspaceId, ctx.workspace.id))));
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
  priority: z.enum(['urgent', 'high', 'normal', 'low']),
  assignedTo: z.string().nullish(),
  leadId: z.uuid().nullish(),
  dealId: z.uuid().nullish(),
  contactId: z.uuid().nullish(),
  visitId: z.uuid().nullish(),
  projectId: z.uuid().nullish(),
  statusId: z.uuid().nullish(),
  labels: z.array(z.uuid()).max(20).optional(),
  flagged: z.boolean().optional(),
  location: z.string().trim().max(120).nullish().transform((v) => v || null),
  parentId: z.uuid().nullish(),
  recurrence: z
    .object({ every: z.enum(['day', 'week', 'month', 'year', 'after_done']), interval: z.number().int().min(1).max(365), weekdays: z.array(z.number().int().min(0).max(6)).max(7).optional() })
    .nullish(),
  remindBefore: z.number().int().min(0).max(10080).nullish(),
};

const DAY = 86_400_000;
const IST = 330 * 60_000;
/** The next due time for a repeating task (Asana's rules), keeping the time of day. */
export function nextDue(rule: NonNullable<typeof task.$inferSelect.recurrence>, due: Date | null, doneAt: Date): Date {
  const base = due ?? doneAt;
  const n = rule.interval;
  if (rule.every === 'after_done') {
    // n days after it was done, at the same time of day as before.
    const d = new Date(doneAt.getTime() + n * DAY);
    const t = new Date(base.getTime() + IST);
    const out = new Date(d.getTime() + IST);
    out.setUTCHours(t.getUTCHours(), t.getUTCMinutes(), 0, 0);
    return new Date(out.getTime() - IST);
  }
  if (rule.every === 'day') return new Date(base.getTime() + n * DAY);
  if (rule.every === 'week') {
    const days = rule.weekdays?.length ? rule.weekdays : [new Date(base.getTime() + IST).getUTCDay()];
    const local = new Date(base.getTime() + IST);
    const weekStart = (x: Date) => Math.floor((x.getTime() - x.getUTCDay() * DAY) / (7 * DAY));
    for (let i = 1; i <= 7 * n + 7; i++) {
      const c = new Date(local.getTime() + i * DAY);
      if (days.includes(c.getUTCDay()) && (weekStart(c) - weekStart(local)) % n === 0) return new Date(c.getTime() - IST);
    }
    return new Date(base.getTime() + 7 * n * DAY);
  }
  // Months and years keep the day of the month, or the month's last day when it is shorter (31 Jan → 28 Feb).
  const local = new Date(base.getTime() + IST);
  const months = rule.every === 'month' ? n : 12 * n;
  const y = local.getUTCFullYear();
  const m = local.getUTCMonth() + months;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const out = new Date(Date.UTC(y, m, Math.min(local.getUTCDate(), last), local.getUTCHours(), local.getUTCMinutes()));
  return new Date(out.getTime() - IST);
}

const ATTACH_MAX = 25 * 1024 * 1024;

/** The firm's board columns, created with the defaults if missing. */
export async function boardStatuses(workspaceId: string) {
  let rows = await db.select().from(taskStatus).where(eq(taskStatus.workspaceId, workspaceId)).orderBy(asc(taskStatus.position));
  if (!rows.length) {
    const { defaultTaskStatuses } = await import('../lib/workspaces.js');
    rows = await db.insert(taskStatus).values(defaultTaskStatuses.map((st, position) => ({ ...st, position, workspaceId }))).returning();
  }
  return rows;
}

/** "T-12 Order laminates" for notifications. */
const taskLabelOf = (x: { number: number | null; title: string }) => (x.number ? `T-${x.number} ${x.title}` : x.title);

async function logTask(taskId: string, body: string, userId: string | null) {
  await db.insert(taskActivity).values({ taskId, body, createdBy: userId });
}

/** Position at the end of a column. */
async function endOfColumn(workspaceId: string, statusId: string) {
  const [row] = await db
    .select({ max: sql<number>`coalesce(max(${task.position}), 0)` })
    .from(task)
    .where(and(eq(task.workspaceId, workspaceId), eq(task.statusId, statusId)));
  return Number(row?.max ?? 0) + 1;
}

/** A project's tasks: its own, and those still on the lead or deal it came from (a drawing's, a client's call). */
const onProject = (id: string) =>
  or(eq(task.projectId, id), and(isNull(task.projectId), sql`exists (select 1 from ${project} where ${project.id} = ${id} and (${project.leadId} = ${task.leadId} or ${project.dealId} = ${task.dealId}))`));

/**
 * A task the app adds for someone (a follow-up carried from a lead to its deal): numbered and placed like any other.
 */
export async function addTaskFor(workspaceId: string, by: string, input: { title: string; dueAt: Date | null; assignedTo: string | null; dealId?: string | null; leadId?: string | null; contactId?: string | null; projectId?: string | null; notes?: string | null; priority?: 'high' | 'normal'; documentId?: string | null }) {
  const statuses = await boardStatuses(workspaceId);
  const column = statuses.find((st) => st.category === 'todo') ?? statuses[0]!;
  const position = await endOfColumn(workspaceId, column.id);
  const created = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`tasks:${workspaceId}`}))`);
    const [max] = await tx.select({ n: sql<number>`coalesce(max(${task.number}), 0)::int` }).from(task).where(eq(task.workspaceId, workspaceId));
    const [row] = await tx
      .insert(task)
      .values({ title: input.title, notes: input.notes ?? null, documentId: input.documentId ?? null, priority: input.priority ?? 'normal', labels: [], assignedTo: input.assignedTo, dealId: input.dealId ?? null, leadId: input.leadId ?? null, contactId: input.contactId ?? null, projectId: input.projectId ?? null, statusId: column.id, status: 'open', position, number: (max?.n ?? 0) + 1, dueAt: input.dueAt, workspaceId, createdBy: by })
      .returning();
    return row!;
  });
  await logTask(created.id, 'created this task', by);
  return created;
}

/**
 * Clean a task's blockers: tasks of this firm, not itself, and no loop (A waits for B, B waits for A), as Jira refuses.
 */
async function checkBlockers(ctx: WorkspaceContext, id: string, ids: string[]): Promise<string[]> {
  const list = [...new Set(ids)];
  if (list.includes(id)) throw badRequest('A task cannot be blocked by itself.');
  if (!list.length) return list;
  const found = await db.select({ id: task.id }).from(task).where(and(eq(task.workspaceId, ctx.workspace.id), inArray(task.id, list)));
  if (found.length !== list.length) throw badRequest('One of those tasks no longer exists.');
  // Walk what the chosen blockers wait for; meeting this task means a loop.
  const loop = (await db.execute(sql`with recursive up(id) as (
      select unnest(array[${sql.join(list.map((x) => sql`${x}::uuid`), sql`, `)}])
      union select unnest(t.blocked_by) from task t join up on t.id = up.id
    ) select 1 from up where id = ${id}::uuid limit 1`)) as unknown as { rows: unknown[] };
  if (loop.rows.length) throw badRequest('That would make the tasks wait for each other. Remove one of the links first.');
  return list;
}

/**
 * Mark tasks done from elsewhere in the app (a document answer, an automation): the same as ticking them, so the board
 * column follows, blocked tasks are told and a repeating task makes its next one.
 */
export async function completeTasks(workspaceId: string, userId: string | null, where: SQL) {
  const statuses = await boardStatuses(workspaceId);
  const doneCol = statuses.find((st) => st.category === 'done');
  const rows = await db
    .update(task)
    .set({ status: 'done', completedAt: now(), ...(doneCol ? { statusId: doneCol.id } : {}) })
    .where(and(eq(task.workspaceId, workspaceId), eq(task.status, 'open'), where))
    .returning();
  for (const t of rows) await onCompleted({ workspace: { id: workspaceId }, user: { id: userId } }, t, taskLabelOf(t));
  return rows.length;
}

/** The words of a task that asks for the quotation: it is done once the quotation goes to the client. */
export const asksForQuotation = sql`${task.title} ~* '\\m(make|prepare|send|share|draft)\\M.*\\m(quotation|quote|estimate)\\M'`;

/**
 * A finished stage: its trade tasks are done with it. Only the app ties a task to a stage (one per trade, from the
 * quotation), so tasks a person wrote are never closed here.
 */
export async function finishStageTasks(workspaceId: string, userId: string | null, stageIds: string[]) {
  if (!stageIds.length) return;
  const theirs = inArray(task.stageId, stageIds);
  // Marked first, so reopening the stage brings back exactly these and not ones ticked off by hand.
  await db.update(task).set({ custom: sql`${task.custom} || '{"_closedWithStage": true}'::jsonb` }).where(and(eq(task.workspaceId, workspaceId), theirs, eq(task.status, 'open')));
  await completeTasks(workspaceId, userId, theirs);
}

/** A stage opened again: the tasks its finishing closed are open again. */
export async function reopenStageTasks(workspaceId: string, stageId: string) {
  const statuses = await boardStatuses(workspaceId);
  const column = statuses.find((st) => st.category === 'todo') ?? statuses[0]!;
  await db
    .update(task)
    .set({ status: 'open', completedAt: null, statusId: column.id, custom: sql`${task.custom} - '_closedWithStage'` })
    .where(and(eq(task.workspaceId, workspaceId), eq(task.stageId, stageId), eq(task.status, 'done'), sql`${task.custom}->>'_closedWithStage' = 'true'`));
}

/**
 * After a task is done: tasks it was blocking are told when nothing else holds them (Asana), and a repeating task
 * makes its next one (Asana's Set to repeat), keeping its details, links, watchers and checklist (unticked).
 */
type Actor = { workspace: { id: string }; user: { id: string | null } };
async function onCompleted(ctx: Actor, t: typeof task.$inferSelect, label: string) {
  const freed = (await db.execute(sql`select t.id, t.number, t.title, t.assigned_to from task t
    where t.workspace_id = ${ctx.workspace.id} and t.status = 'open' and ${t.id}::uuid = any(t.blocked_by)
      and not exists (select 1 from task b where b.id = any(t.blocked_by) and b.status = 'open')`)) as unknown as { rows: Array<{ id: string; number: number | null; title: string; assigned_to: string | null }> };
  for (const f of freed.rows) {
    await logTask(f.id, `can start: ${label} is done`, ctx.user.id);
    await notify([f.assigned_to], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'status', action: `finished “${f.title}”; your task can start`, recordType: 'task', recordLabel: taskLabelOf({ number: f.number, title: f.title } as typeof task.$inferSelect), link: `/app/tasks?task=${f.id}` });
  }
  if (!t.recurrence) return null;
  const statuses = await boardStatuses(ctx.workspace.id);
  const col = statuses.find((st) => st.category === 'todo') ?? statuses[0]!;
  const due = nextDue(t.recurrence, t.dueAt, t.completedAt ?? now());
  const [n] = (await db.execute(sql`select coalesce(max(number), 0)::int + 1 as n from task where workspace_id = ${ctx.workspace.id}`)).rows as Array<{ n: number }>;
  const [next] = await db
    .insert(task)
    .values({
      workspaceId: t.workspaceId,
      number: n!.n,
      title: t.title,
      notes: t.notes,
      statusId: col.id,
      position: await endOfColumn(ctx.workspace.id, col.id),
      labels: t.labels,
      location: t.location,
      projectId: t.projectId,
      custom: t.custom,
      watchers: t.watchers,
      dueAt: due,
      priority: t.priority,
      status: 'open',
      parentId: t.parentId,
      assignedTo: t.assignedTo,
      leadId: t.leadId,
      dealId: t.dealId,
      contactId: t.contactId,
      stageId: t.stageId,
      recurrence: t.recurrence,
      remindBefore: t.remindBefore,
      createdBy: t.createdBy,
    })
    .returning();
  const items = await db.select().from(taskCheckItem).where(eq(taskCheckItem.taskId, t.id)).orderBy(asc(taskCheckItem.position));
  if (items.length) await db.insert(taskCheckItem).values(items.map(({ id: _i, taskId: _t, done: _d, ...rest }) => ({ ...rest, taskId: next!.id, done: false })));
  // The finished one stops repeating, so it is never copied twice.
  await db.update(task).set({ recurrence: null }).where(eq(task.id, t.id));
  await logTask(t.id, `repeats: the next one is ${taskLabelOf(next!)}`, ctx.user.id);
  await logTask(next!.id, `made from ${label}, which repeats`, ctx.user.id);
  return next!;
}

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
        contactId: z.uuid().optional(),
        visitId: z.uuid().optional(),
        projectId: z.uuid().optional(),
        q: z.string().trim().max(100).optional(),
      })
      .parse(request.query);
    const filters: (SQL | undefined)[] = [eq(task.workspaceId, ctx.workspace.id), scope(ctx)];
    // A project's tasks (the project page's My tasks), combined with the assigned/view filters below.
    if (q.projectId) filters.push(onProject(q.projectId));
    // Search (the top bar): by title, notes or number, across everyone's open and done tasks the person can see.
    if (q.q) {
      const n = recordNumber(q.q, 'T');
      filters.push(or(ilike(task.title, likeTerm(q.q)), ilike(task.notes, likeTerm(q.q)), n ? eq(task.number, n) : undefined));
    } else if (q.leadId || q.dealId || q.visitId || q.contactId) {
      if (q.leadId) filters.push(eq(task.leadId, q.leadId));
      // A person's tasks include those on their leads and deals, so the contact page shows all of them.
      if (q.contactId)
        filters.push(
          or(
            eq(task.contactId, q.contactId),
            sql`${task.leadId} in (select id from lead where contact_id = ${q.contactId})`,
            sql`${task.dealId} in (select id from deal where contact_id = ${q.contactId})`,
          ),
        );
      if (q.dealId) filters.push(eq(task.dealId, q.dealId));
      if (q.visitId) filters.push(eq(task.visitId, q.visitId));
    } else {
      if (q.assigned === 'me') filters.push(eq(task.assignedTo, ctx.user.id));
      if (q.assigned === 'created_by_me') filters.push(eq(task.createdBy, ctx.user.id));
      if (q.view === 'done') filters.push(eq(task.status, 'done'));
      else filters.push(eq(task.status, 'open'));
      if (q.view === 'overdue') filters.push(overdueTask());
      if (q.view === 'today') filters.push(gte(task.dueAt, sqlStartOfTodayIst()), lt(task.dueAt, sql`${sqlStartOfTodayIst()} + interval '1 day'`));
      if (q.view === 'upcoming') filters.push(gte(task.dueAt, sql`${sqlStartOfTodayIst()} + interval '1 day'`));
      if (q.view === 'no_date') filters.push(isNull(task.dueAt));
    }
    const tasks = await db
      .select({
        id: task.id,
        number: task.number,
        title: task.title,
        notes: task.notes,
        dueAt: task.dueAt,
        priority: task.priority,
        status: task.status,
        assignedTo: task.assignedTo,
        assignedName: user.name,
        leadId: task.leadId,
        leadName: lead.name,
        // The planned follow-up of a lead in the pipeline: ticking it asks how the call went.
        call: sql<boolean>`${task.title} like 'Follow up with %' or ${task.title} = 'Call ' || coalesce((select l.name from deal d join lead l on l.id = d.lead_id where d.id = "task"."deal_id"), (select d.name from deal d where d.id = "task"."deal_id"))`,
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
      db.select({ value: sql<number>`count(*)::int` }).from(task).where(and(...countBase, overdueTask())),
      db.select({ value: sql<number>`count(*)::int` }).from(task).where(and(...countBase, gte(task.dueAt, sqlStartOfTodayIst()), lt(task.dueAt, sql`${sqlStartOfTodayIst()} + interval '1 day'`))),
    ]);
    return { tasks, counts: { overdue: overdue?.value ?? 0, today: today?.value ?? 0 } };
  });

  app.post('/api/tasks', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'tasks.create');
    const custom = await cleanCustom(ctx.workspace.id, 'task', customBody.parse((request.body as { custom?: unknown } | null)?.custom), null);
    const body = z.object({ ...fields, priority: fields.priority.default('normal') }).parse(request.body);
    const assignedTo = body.assignedTo === undefined ? ctx.user.id : body.assignedTo;
    if (assignedTo) await assertActiveMember(ctx, assignedTo);
    await assertLinks(ctx, body);
    // A subtask belongs to the same record as its parent, and a subtask can't have subtasks of its own.
    if (body.parentId) {
      const parent = await loadTask(ctx, body.parentId);
      if (parent.parentId) throw badRequest('A subtask cannot have subtasks of its own.');
      Object.assign(body, { leadId: body.leadId ?? parent.leadId, dealId: body.dealId ?? parent.dealId, contactId: body.contactId ?? parent.contactId, projectId: body.projectId ?? parent.projectId });
    }
    const statuses = await boardStatuses(ctx.workspace.id);
    const column = statuses.find((st) => st.id === body.statusId) ?? statuses.find((st) => st.category === 'todo') ?? statuses[0]!;
    const position = await endOfColumn(ctx.workspace.id, column.id);
    const created = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`tasks:${ctx.workspace.id}`}))`);
      const [max] = await tx.select({ n: sql<number>`coalesce(max(${task.number}), 0)::int` }).from(task).where(eq(task.workspaceId, ctx.workspace.id));
      const [row] = await tx
        .insert(task)
        .values({
          ...body,
          custom,
          labels: body.labels ?? [],
          assignedTo,
          statusId: column.id,
          status: column.category === 'done' ? 'done' : 'open',
          completedAt: column.category === 'done' ? now() : null,
          position,
          number: (max?.n ?? 0) + 1,
          dueAt: body.dueAt ? new Date(body.dueAt) : null,
          workspaceId: ctx.workspace.id,
          createdBy: ctx.user.id,
        })
        .returning();
      return row!;
    });
    await logTask(created.id, 'created this task', ctx.user.id);
    if (created.parentId) await logTask(created.parentId, `added subtask "${created.title}"`, ctx.user.id);
    await notify([created.assignedTo], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'assigned', action: `assigned you “${created.title}”`, recordType: 'task', recordLabel: taskLabelOf(created), link: `/app/tasks?task=${created.id}` });
    return reply.code(201).send({ task: created });
  });

  // Bulk "Create tasks" from a table's selection (HubSpot's bulk action): one task per lead or contact,
  // same title, due date, priority and owner. Each gets its own number and its own history line.
  app.post('/api/tasks/bulk', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'tasks.create');
    const body = z
      .object({
        title: fields.title,
        notes: fields.notes,
        dueAt: fields.dueAt,
        priority: fields.priority.default('normal'),
        assignedTo: fields.assignedTo,
        targets: z
          .array(z.union([z.object({ leadId: z.uuid() }), z.object({ contactId: z.uuid() }), z.object({ dealId: z.uuid() })]))
          .min(1)
          .max(500),
      })
      .parse(request.body);
    const assignedTo = body.assignedTo === undefined ? ctx.user.id : body.assignedTo;
    if (assignedTo) await assertActiveMember(ctx, assignedTo);
    const leadIds = body.targets.flatMap((x) => ('leadId' in x ? [x.leadId] : []));
    const contactIds = body.targets.flatMap((x) => ('contactId' in x ? [x.contactId] : []));
    const dealIds = body.targets.flatMap((x) => ('dealId' in x ? [x.dealId] : []));
    const okDeals = dealIds.length ? await db.select({ id: deal.id }).from(deal).where(and(inArray(deal.id, dealIds), eq(deal.workspaceId, ctx.workspace.id))) : [];
    if (okDeals.length !== new Set(dealIds).size) throw badRequest('The linked record does not exist.');
    const [okLeads, okContacts] = await Promise.all([
      leadIds.length ? db.select({ id: lead.id }).from(lead).where(and(inArray(lead.id, leadIds), eq(lead.workspaceId, ctx.workspace.id))) : [],
      contactIds.length ? db.select({ id: contact.id }).from(contact).where(and(inArray(contact.id, contactIds), eq(contact.workspaceId, ctx.workspace.id))) : [],
    ]);
    if (okLeads.length !== new Set(leadIds).size || okContacts.length !== new Set(contactIds).size) throw badRequest('The linked record does not exist.');
    const statuses = await boardStatuses(ctx.workspace.id);
    const column = statuses.find((st) => st.category === 'todo') ?? statuses[0]!;
    const start = await endOfColumn(ctx.workspace.id, column.id);
    const created = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`tasks:${ctx.workspace.id}`}))`);
      const [max] = await tx.select({ n: sql<number>`coalesce(max(${task.number}), 0)::int` }).from(task).where(eq(task.workspaceId, ctx.workspace.id));
      return tx
        .insert(task)
        .values(
          body.targets.map((x, i) => ({
            title: body.title,
            notes: body.notes,
            priority: body.priority,
            assignedTo,
            leadId: 'leadId' in x ? x.leadId : null,
            contactId: 'contactId' in x ? x.contactId : null,
            dealId: 'dealId' in x ? x.dealId : null,
            statusId: column.id,
            status: 'open' as const,
            position: start + i,
            number: (max?.n ?? 0) + 1 + i,
            dueAt: body.dueAt ? new Date(body.dueAt) : null,
            labels: [],
            workspaceId: ctx.workspace.id,
            createdBy: ctx.user.id,
          })),
        )
        .returning({ id: task.id });
    });
    for (const c of created) await logTask(c.id, 'created this task', ctx.user.id);
    if (assignedTo && assignedTo !== ctx.user.id)
      await notify([assignedTo], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'assigned', action: `assigned you ${created.length} tasks, ${body.title}`, recordType: 'task', recordLabel: body.title, link: '/app/tasks' });
    return reply.code(201).send({ created: created.length });
  });

  app.patch<{ Params: { id: string } }>('/api/tasks/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'tasks.edit');
    const current = await loadTask(ctx, request.params.id);
    const body = z.object({ ...fields, status: z.enum(['open', 'done']), watchers: z.array(z.string()).max(30), blockedBy: z.array(z.uuid()).max(20) }).partial().parse(request.body);
    if (body.blockedBy) body.blockedBy = await checkBlockers(ctx, current.id, body.blockedBy);
    const customIn = customBody.parse((request.body as { custom?: unknown } | null)?.custom);
    const customNext = customIn === undefined ? null : await cleanCustom(ctx.workspace.id, 'task', customIn, current.custom);
    if (customNext) await db.update(task).set({ custom: customNext }).where(eq(task.id, current.id));
    if (body.assignedTo) await assertActiveMember(ctx, body.assignedTo);
    await assertLinks(ctx, body);
    if (body.parentId) {
      const parent = await loadTask(ctx, body.parentId);
      if (parent.id === current.id || parent.parentId) throw badRequest('Choose a task that is not a subtask.');
      const [child] = await db.select({ id: task.id }).from(task).where(eq(task.parentId, current.id)).limit(1);
      if (child) throw badRequest('This task has subtasks, so it cannot become a subtask.');
    }
    const { dueAt, ...rest } = body;
    const statuses = await boardStatuses(ctx.workspace.id);
    // Status and board column stay in step: ticking done moves the card to the Done column, and the other way round.
    let statusPatch: Partial<typeof task.$inferInsert> = {};
    if (body.statusId && body.statusId !== current.statusId) {
      const col = statuses.find((st) => st.id === body.statusId);
      if (!col) throw badRequest('That column does not exist.');
      statusPatch = { statusId: col.id, status: col.category === 'done' ? 'done' : 'open', position: await endOfColumn(ctx.workspace.id, col.id) };
    } else if (body.status && body.status !== current.status) {
      const col = statuses.find((st) => st.category === (body.status === 'done' ? 'done' : 'todo')) ?? statuses[0]!;
      statusPatch = { statusId: col.id, status: body.status, position: await endOfColumn(ctx.workspace.id, col.id) };
    }
    const done = (statusPatch.status ?? current.status) === 'done';
    const { statusId: _s, status: _st, ...others } = rest;
    const [updated] = await db
      .update(task)
      .set({
        ...others,
        ...statusPatch,
        ...(dueAt !== undefined ? { dueAt: dueAt ? new Date(dueAt) : null } : {}),
        ...(dueAt !== undefined || body.remindBefore !== undefined ? { reminderSentAt: null } : {}),
        completedAt: done ? (current.completedAt ?? now()) : null,
      })
      .where(eq(task.id, current.id))
      .returning();
    // History, in plain words.
    const changes: string[] = [];
    if (statusPatch.statusId) changes.push(`moved this to ${statuses.find((st) => st.id === statusPatch.statusId)?.name ?? 'another column'}`);
    if (body.assignedTo !== undefined && body.assignedTo !== current.assignedTo) changes.push(body.assignedTo ? 'changed the assignee' : 'removed the assignee');
    if (dueAt !== undefined && (dueAt ? new Date(dueAt).getTime() : null) !== (current.dueAt?.getTime() ?? null)) changes.push(dueAt ? 'changed the due date' : 'removed the due date');
    if (body.priority && body.priority !== current.priority) changes.push(`set priority to ${body.priority}`);
    if (body.title && body.title !== current.title) changes.push('renamed this task');
    if ((['projectId', 'leadId', 'dealId', 'contactId'] as const).some((k) => body[k] !== undefined && body[k] !== current[k])) changes.push('changed what this is linked to');
    if (body.blockedBy) {
      const added = body.blockedBy.filter((x) => !current.blockedBy.includes(x)).length;
      const removed = current.blockedBy.filter((x) => !body.blockedBy!.includes(x)).length;
      if (added) changes.push(added === 1 ? 'added a task this is blocked by' : `added ${added} tasks this is blocked by`);
      if (removed) changes.push(removed === 1 ? 'removed a blocker' : `removed ${removed} blockers`);
    }
    for (const c of changes) await logTask(current.id, c, ctx.user.id);
    const label = taskLabelOf(updated ?? current);
    if (body.assignedTo && body.assignedTo !== current.assignedTo) {
      await notify([body.assignedTo], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'assigned', action: `assigned you “${current.title}”`, recordType: 'task', recordLabel: label, link: `/app/tasks?task=${current.id}` });
    }
    if (statusPatch.status === 'done' && current.status !== 'done') await onCompleted(ctx, updated ?? current, label);
    if (statusPatch.statusId) {
      const col = statuses.find((st) => st.id === statusPatch.statusId)?.name ?? '';
      await notify([current.assignedTo, current.createdBy, ...current.watchers], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'status', action: `moved “${current.title}” to ${col}`, recordType: 'task', recordLabel: label, link: `/app/tasks?task=${current.id}` });
    }
    return { task: updated };
  });

  app.delete<{ Params: { id: string } }>('/api/tasks/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'tasks.delete');
    const current = await loadTask(ctx, request.params.id);
    await db.delete(task).where(eq(task.id, current.id));
    return reply.code(204).send();
  });

  // ---------- Board ----------
  /**
   * Everything a board needs: columns, labels and cards with their counts.
   * scope: mine (assigned to me), all (the firm, as far as the role sees), project (one project's board).
   */
  app.get('/api/task-board', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'tasks.view');
    const q = z
      .object({
        scope: z.enum(['mine', 'created', 'watching', 'all', 'project']).default('mine'),
        projectId: z.uuid().optional(),
        assignee: z.string().optional(),
        /** One label id, or several separated by commas (cards with any of them). */
        label: z.string().regex(/^[0-9a-f-]{36}(,[0-9a-f-]{36})*$/i).optional(),
        priority: z.enum(['urgent', 'high', 'normal', 'low']).optional(),
        due: z.enum(['overdue', 'today', 'week', 'none']).optional(),
        q: z.string().trim().max(100).optional(),
        doneDays: z.coerce.number().int().min(0).max(365).default(14),
      })
      .parse(request.query);
    const statuses = await boardStatuses(ctx.workspace.id);
    const labels = await db.select().from(taskLabel).where(eq(taskLabel.workspaceId, ctx.workspace.id)).orderBy(asc(taskLabel.name));
    const filters: (SQL | undefined)[] = [eq(task.workspaceId, ctx.workspace.id), scope(ctx)];
    // Tasks: whose (Jira's For you): assigned to me, created by me, watching.
    if (q.scope === 'mine') filters.push(eq(task.assignedTo, ctx.user.id));
    if (q.scope === 'created') filters.push(eq(task.createdBy, ctx.user.id));
    if (q.scope === 'watching') filters.push(sql`${ctx.user.id} = any(${task.watchers})`);
    if (q.scope === 'project') {
      if (!q.projectId) throw badRequest('Choose a project.');
      filters.push(onProject(q.projectId));
    }
    if (q.assignee === 'none') filters.push(isNull(task.assignedTo));
    else if (q.assignee) filters.push(inArray(task.assignedTo, peopleFor(ctx, q.assignee)!));
    if (q.label) filters.push(arrayOverlaps(task.labels, q.label.split(',')));
    if (q.priority) filters.push(eq(task.priority, q.priority));
    if (q.due === 'overdue') filters.push(overdueTask());
    if (q.due === 'today') filters.push(gte(task.dueAt, sqlStartOfTodayIst()), lt(task.dueAt, sql`${sqlStartOfTodayIst()} + interval '1 day'`));
    if (q.due === 'week') filters.push(gte(task.dueAt, sqlStartOfTodayIst()), lt(task.dueAt, sql`${sqlStartOfTodayIst()} + interval '7 days'`));
    if (q.due === 'none') filters.push(isNull(task.dueAt));
    if (q.q) {
      const n = Number(q.q.replace(/^T-?/i, ''));
      filters.push(or(ilike(task.title, `%${q.q}%`), ilike(task.notes, `%${q.q}%`), Number.isInteger(n) && n > 0 ? eq(task.number, n) : undefined));
    }
    // Done cards older than doneDays drop off the board, like Jira's "done" filter.
    filters.push(sql`(${task.status} = 'open' or ${task.completedAt} >= now() - (${q.doneDays} || ' days')::interval)`);
    const rows = await db
      .select({
        id: task.id,
        number: task.number,
        title: task.title,
        statusId: task.statusId,
        status: task.status,
        position: task.position,
        priority: task.priority,
        dueAt: task.dueAt,
        labels: task.labels,
        assignedTo: task.assignedTo,
        assignedName: user.name,
        projectId: task.projectId,
        projectName: project.name,
        projectStatus: project.status,
        leadId: task.leadId,
        leadName: lead.name,
        dealId: task.dealId,
        dealName: deal.name,
        contactId: task.contactId,
        contactName: contact.name,
        documentId: task.documentId,
        completedAt: task.completedAt,
        checkTotal: sql<number>`(select count(*)::int from ${taskCheckItem} where ${taskCheckItem.taskId} = ${task.id})`,
        checkDone: sql<number>`(select count(*)::int from ${taskCheckItem} where ${taskCheckItem.taskId} = ${task.id} and ${taskCheckItem.done})`,
        comments: sql<number>`(select count(*)::int from ${taskComment} where ${taskComment.taskId} = ${task.id})`,
        attachments: sql<number>`(select count(*)::int from ${taskAttachment} where ${taskAttachment.taskId} = ${task.id})`,
        flagged: task.flagged,
        blocked: sql<boolean>`exists (select 1 from task b where b.id = any("task"."blocked_by") and b.status = 'open')`,
        recurring: sql<boolean>`"task"."recurrence" is not null`,
        location: task.location,
        assignedImage: user.image,
        createdAt: task.createdAt,
        updatedAt: task.updatedAt,
        // The first image attached is the card cover, as on Trello.
        coverId: sql<string | null>`(select a.id from ${taskAttachment} a where a.task_id = ${task.id} and a.mime_type like 'image/%' order by a.created_at asc limit 1)`,
      })
      .from(task)
      .leftJoin(user, eq(user.id, task.assignedTo))
      .leftJoin(project, eq(project.id, task.projectId))
      .leftJoin(lead, eq(lead.id, task.leadId))
      .leftJoin(deal, eq(deal.id, task.dealId))
      .leftJoin(contact, eq(contact.id, task.contactId))
      .where(and(...filters))
      .orderBy(asc(task.position), asc(task.createdAt))
      .limit(1000);
    // Cards from before the board existed go to the first column of their kind.
    const fallback = (status: string) => statuses.find((st) => st.category === (status === 'done' ? 'done' : 'todo'))?.id ?? statuses[0]!.id;
    // Snags and RFIs are work too: the same cards, in the column matching their stage (open, in review, done).
    // Labels are task-only, so a label filter leaves them out; scope, assignee, project, due and search apply.
    const reviewCol = statuses.find((st) => /review/i.test(st.name)) ?? statuses.find((st) => st.category === 'doing');
    const colFor = (stage: 'open' | 'review' | 'done') => (stage === 'done' ? fallback('done') : stage === 'review' ? (reviewCol?.id ?? fallback('open')) : fallback('open'));
    const today = new Date(new Date().toISOString().slice(0, 10));
    const work = q.label || q.scope === 'watching'
      ? []
      : (
          await workItems(ctx, {
            assignee: q.scope === 'mine' ? ctx.user.id : q.assignee === 'none' ? 'none' : peopleFor(ctx, q.assignee),
            createdBy: q.scope === 'created' ? ctx.user.id : undefined,
            projectId: q.scope === 'project' ? q.projectId : undefined,
            doneDays: q.doneDays,
            q: q.q,
          })
        )
          .filter((w) => !q.priority || w.priority === q.priority)
          .filter((w) => {
            if (!q.due) return true;
            if (q.due === 'none') return !w.dueDate;
            if (!w.dueDate) return false;
            const d = new Date(w.dueDate);
            const days = (d.getTime() - today.getTime()) / 86_400_000;
            return q.due === 'overdue' ? days < 0 && w.stage !== 'done' : q.due === 'today' ? days === 0 : days >= 0 && days < 7;
          })
          .map((w) => ({
            id: w.id,
            kind: w.kind,
            number: w.number,
            title: w.title,
            statusId: colFor(w.stage),
            status: w.stage === 'done' ? 'done' : 'open',
            position: 1e9,
            priority: w.priority,
            dueAt: w.dueDate ? new Date(`${w.dueDate}T18:29:00Z`) : null,
            labels: [] as string[],
            assignedTo: w.assigneeId,
            assignedName: w.assignedName,
            projectId: w.projectId,
            projectName: w.projectName,
            projectStatus: null,
            leadId: null,
            leadName: null,
            dealId: null,
            dealName: null,
            contactId: null,
            contactName: null,
            completedAt: w.closedAt,
            checkTotal: 0,
            checkDone: 0,
            comments: 0,
            attachments: 0,
            flagged: false,
            blocked: false,
            recurring: false,
            location: w.location,
            assignedImage: w.assignedImage,
            createdAt: w.createdAt,
            updatedAt: w.updatedAt,
            coverId: null,
          }));
    // Calls promised to leads: nothing to label, watch or file under a project, and never "done", only logged.
    const dayStart = new Date(`${new Date(nowMs() + 330 * 60_000).toISOString().slice(0, 10)}T00:00:00+05:30`).getTime();
    const calls = q.label || q.scope === 'watching' || q.scope === 'project' || q.due === 'none' || (q.priority && q.priority !== 'normal')
      ? []
      : (await followUps(ctx, { assignee: q.scope === 'mine' ? ctx.user.id : q.assignee === 'none' ? 'none' : peopleFor(ctx, q.assignee), createdBy: q.scope === 'created' ? ctx.user.id : undefined, q: q.q }))
          .filter((c) => {
            if (!q.due) return true;
            const at = c.at!.getTime();
            if (q.due === 'overdue') return at < nowMs();
            return at >= dayStart && at < dayStart + (q.due === 'today' ? 1 : 7) * 86_400_000;
          })
          .map((c) => ({
            id: c.id,
            kind: 'followup' as const,
            number: c.number,
            title: `Call ${c.name}`,
            phone: c.phone,
            statusId: fallback('open'),
            status: 'open',
            position: 1e9,
            priority: 'normal' as const,
            dueAt: c.at,
            labels: [] as string[],
            assignedTo: c.ownerId,
            assignedName: c.ownerName,
            assignedImage: c.ownerImage,
            projectId: null,
            projectName: null,
            leadId: c.id,
            leadName: c.name,
            dealId: null,
            dealName: null,
            contactId: null,
            contactName: null,
            completedAt: null,
            checkTotal: 0,
            checkDone: 0,
            comments: 0,
            attachments: 0,
            createdAt: c.createdAt,
            updatedAt: c.updatedAt,
            coverId: null,
          }));
    return { statuses, labels, tasks: [...rows.map((r) => ({ ...r, kind: 'task' as const, statusId: r.statusId ?? fallback(r.status) })), ...work, ...calls] };
  });

  /** Drop a card in a column, between two cards (or at the top or bottom). */
  app.post<{ Params: { id: string } }>('/api/tasks/:id/move', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'tasks.edit');
    const current = await loadTask(ctx, request.params.id);
    const body = z.object({ statusId: z.uuid(), beforeId: z.uuid().nullish(), afterId: z.uuid().nullish() }).parse(request.body);
    const statuses = await boardStatuses(ctx.workspace.id);
    const col = statuses.find((st) => st.id === body.statusId);
    if (!col) throw badRequest('That column does not exist.');
    const neighbour = async (id: string | null | undefined) => {
      if (!id) return null;
      const [n] = await db.select({ position: task.position }).from(task).where(and(eq(task.id, id), eq(task.workspaceId, ctx.workspace.id)));
      return n ? Number(n.position) : null;
    };
    // beforeId: the card that ends up just above; afterId: the card just below.
    const above = await neighbour(body.beforeId);
    const below = await neighbour(body.afterId);
    const position = above !== null && below !== null ? (above + below) / 2 : above !== null ? above + 1 : below !== null ? below - 1 : await endOfColumn(ctx.workspace.id, col.id);
    const done = col.category === 'done';
    const [updated] = await db
      .update(task)
      .set({ statusId: col.id, position, status: done ? 'done' : 'open', completedAt: done ? (current.completedAt ?? now()) : null })
      .where(eq(task.id, current.id))
      .returning();
    if (current.statusId !== col.id) await logTask(current.id, `moved this to ${col.name}`, ctx.user.id);
    if (done && current.status !== 'done' && updated) await onCompleted(ctx, updated, taskLabelOf(updated));
    return { task: updated };
  });

  app.get<{ Params: { id: string } }>('/api/tasks/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'tasks.view');
    const t = await loadTask(ctx, request.params.id);
    const [checklist, comments, attachments, activity, [links], subtasks, [parent]] = await Promise.all([
      db.select().from(taskCheckItem).where(eq(taskCheckItem.taskId, t.id)).orderBy(asc(taskCheckItem.position)),
      db
        .select({ id: taskComment.id, body: taskComment.body, mentions: taskComment.mentions, createdAt: taskComment.createdAt, editedAt: taskComment.editedAt, createdBy: taskComment.createdBy, authorName: user.name })
        .from(taskComment)
        .leftJoin(user, eq(user.id, taskComment.createdBy))
        .where(eq(taskComment.taskId, t.id))
        .orderBy(asc(taskComment.createdAt)),
      db.select({ id: taskAttachment.id, fileName: taskAttachment.fileName, mimeType: taskAttachment.mimeType, sizeBytes: taskAttachment.sizeBytes, createdAt: taskAttachment.createdAt }).from(taskAttachment).where(eq(taskAttachment.taskId, t.id)).orderBy(desc(taskAttachment.createdAt)),
      db
        .select({ id: taskActivity.id, body: taskActivity.body, createdAt: taskActivity.createdAt, byName: user.name })
        .from(taskActivity)
        .leftJoin(user, eq(user.id, taskActivity.createdBy))
        .where(eq(taskActivity.taskId, t.id))
        .orderBy(desc(taskActivity.createdAt))
        .limit(50),
      db
        .select({ leadName: lead.name, dealName: deal.name, projectName: project.name, contactName: contact.name, reporterName: user.name })
        .from(task)
        .leftJoin(contact, eq(contact.id, task.contactId))
        .leftJoin(lead, eq(lead.id, task.leadId))
        .leftJoin(deal, eq(deal.id, task.dealId))
        .leftJoin(project, eq(project.id, task.projectId))
        .leftJoin(user, eq(user.id, task.createdBy))
        .where(eq(task.id, t.id)),
      db
        .select({ id: task.id, number: task.number, title: task.title, status: task.status, dueAt: task.dueAt, assignedTo: task.assignedTo, assigneeName: user.name })
        .from(task)
        .leftJoin(user, eq(user.id, task.assignedTo))
        .where(eq(task.parentId, t.id))
        .orderBy(asc(task.number)),
      t.parentId ? db.select({ id: task.id, number: task.number, title: task.title }).from(task).where(eq(task.id, t.parentId)) : Promise.resolve([]),
    ]);
    const dep = { id: task.id, number: task.number, title: task.title, status: task.status, dueAt: task.dueAt, assigneeName: user.name };
    const [blockers, blocks] = await Promise.all([
      t.blockedBy.length ? db.select(dep).from(task).leftJoin(user, eq(user.id, task.assignedTo)).where(and(eq(task.workspaceId, ctx.workspace.id), inArray(task.id, t.blockedBy))).orderBy(asc(task.number)) : Promise.resolve([]),
      db.select(dep).from(task).leftJoin(user, eq(user.id, task.assignedTo)).where(and(eq(task.workspaceId, ctx.workspace.id), sql`${t.id}::uuid = any(${task.blockedBy})`)).orderBy(asc(task.number)),
    ]);
    return { task: t, checklist, comments, attachments, activity, ...links, subtasks, parent: parent ?? null, blockers, blocks };
  });

  // ---------- Checklist ----------
  app.post<{ Params: { id: string } }>('/api/tasks/:id/checklist', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'tasks.edit');
    const t = await loadTask(ctx, request.params.id);
    const { text } = z.object({ text: z.string().trim().min(1, 'Write the item.').max(300) }).parse(request.body);
    const [max] = await db.select({ n: sql<number>`coalesce(max(${taskCheckItem.position}), -1)::int` }).from(taskCheckItem).where(eq(taskCheckItem.taskId, t.id));
    const [row] = await db.insert(taskCheckItem).values({ taskId: t.id, text, position: (max?.n ?? -1) + 1 }).returning();
    await logTask(t.id, `added checklist item "${text}"`, ctx.user.id);
    return reply.code(201).send({ item: row });
  });

  app.patch<{ Params: { id: string; itemId: string } }>('/api/tasks/:id/checklist/:itemId', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'tasks.edit');
    const t = await loadTask(ctx, request.params.id);
    const body = z.object({ text: z.string().trim().min(1).max(300).optional(), done: z.boolean().optional() }).parse(request.body);
    const [row] = await db.update(taskCheckItem).set(body).where(and(eq(taskCheckItem.id, request.params.itemId), eq(taskCheckItem.taskId, t.id))).returning();
    if (!row) throw notFound('Item');
    // Every change shows in History, as in Jira.
    if (body.done !== undefined) await logTask(t.id, `${body.done ? 'checked' : 'unchecked'} "${row.text}"`, ctx.user.id);
    else if (body.text !== undefined) await logTask(t.id, `renamed a checklist item to "${row.text}"`, ctx.user.id);
    return { item: row };
  });

  app.delete<{ Params: { id: string; itemId: string } }>('/api/tasks/:id/checklist/:itemId', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'tasks.edit');
    const t = await loadTask(ctx, request.params.id);
    const [gone] = await db.delete(taskCheckItem).where(and(eq(taskCheckItem.id, request.params.itemId), eq(taskCheckItem.taskId, t.id))).returning();
    if (gone) await logTask(t.id, `removed checklist item "${gone.text}"`, ctx.user.id);
    return reply.code(204).send();
  });

  // ---------- Comments with @mentions ----------
  app.post<{ Params: { id: string } }>('/api/tasks/:id/comments', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'tasks.view');
    const t = await loadTask(ctx, request.params.id);
    const body = z.object({ body: z.string().trim().min(1, 'Write a comment.').max(4000), mentions: z.array(z.string()).max(20).default([]) }).parse(request.body);
    const members = new Set((await db.select({ id: membership.userId }).from(membership).where(and(eq(membership.workspaceId, ctx.workspace.id), eq(membership.status, 'active')))).map((m) => m.id));
    const mentions = [...new Set(body.mentions)].filter((m) => members.has(m));
    const [row] = await db.insert(taskComment).values({ taskId: t.id, body: body.body, mentions, createdBy: ctx.user.id }).returning();
    // Mentioned people follow the task, so they can see it and its updates.
    const watchers = [...new Set([...t.watchers, ...mentions, ctx.user.id])];
    if (watchers.length !== t.watchers.length) await db.update(task).set({ watchers }).where(eq(task.id, t.id));
    await logTask(t.id, 'added a comment', ctx.user.id);
    await notify(mentions, { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'mentioned', action: `mentioned you on “${t.title}”`, recordType: 'task', recordLabel: taskLabelOf(t), link: `/app/tasks?task=${t.id}`, snippet: body.body });
    await notify(
      [t.assignedTo, t.createdBy, ...t.watchers].filter((u) => u && !mentions.includes(u)),
      { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'commented', action: `commented on “${t.title}”`, recordType: 'task', recordLabel: taskLabelOf(t), link: `/app/tasks?task=${t.id}`, snippet: body.body },
    );
    return reply.code(201).send({ comment: row });
  });

  app.delete<{ Params: { id: string; commentId: string } }>('/api/tasks/:id/comments/:commentId', async (request, reply) => {
    const ctx = await requireMember(request);
    const t = await loadTask(ctx, request.params.id);
    const [c] = await db.select().from(taskComment).where(and(eq(taskComment.id, request.params.commentId), eq(taskComment.taskId, t.id)));
    if (!c) throw notFound('Comment');
    if (c.createdBy !== ctx.user.id && ctx.role.recordAccess !== 'all') throw badRequest('You can delete only your own comments.');
    await db.delete(taskComment).where(eq(taskComment.id, c.id));
    await logTask(t.id, 'deleted a comment', ctx.user.id);
    return reply.code(204).send();
  });

  // ---------- Attachments ----------
  await app.register(multipart, { limits: { fileSize: ATTACH_MAX, files: 1, fields: 2 } });
  app.post<{ Params: { id: string } }>('/api/tasks/:id/attachments', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'tasks.edit');
    const t = await loadTask(ctx, request.params.id);
    const file = await request.file();
    if (!file) throw badRequest('Choose a file.');
    const ext = (path.extname(file.filename).slice(1) || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8);
    if (['exe', 'bat', 'cmd', 'sh', 'js', 'msi', 'apk', 'html', 'htm', 'svg'].includes(ext)) {
      file.file.resume();
      throw badRequest('This file type cannot be attached.');
    }
    const key = path.join(ctx.workspace.id, 'tasks', `${randomUUID()}.${ext}`);
    const target = filePath(key);
    await mkdir(path.dirname(target), { recursive: true });
    await streamPipeline(file.file, createWriteStream(target));
    const { size } = await stat(target);
    if (file.file.truncated || size > ATTACH_MAX) {
      await rm(target, { force: true });
      throw new HttpError(413, 'too_large', 'Attachments can be up to 25 MB.');
    }
    const [row] = await db.insert(taskAttachment).values({ taskId: t.id, fileName: file.filename.slice(0, 200), mimeType: file.mimetype || 'application/octet-stream', sizeBytes: size, storageKey: key, createdBy: ctx.user.id }).returning();
    await logTask(t.id, `attached ${row!.fileName}`, ctx.user.id);
    return reply.code(201).send({ attachment: row });
  });

  app.get<{ Params: { id: string; attachmentId: string } }>('/api/tasks/:id/attachments/:attachmentId', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'tasks.view');
    const t = await loadTask(ctx, request.params.id);
    const [a] = await db.select().from(taskAttachment).where(and(eq(taskAttachment.id, request.params.attachmentId), eq(taskAttachment.taskId, t.id)));
    if (!a) throw notFound('Attachment');
    const inline = a.mimeType.startsWith('image/') || a.mimeType === 'application/pdf';
    reply.header('Content-Type', a.mimeType);
    reply.header('Content-Disposition', `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(a.fileName)}`);
    reply.header('X-Content-Type-Options', 'nosniff');
    return reply.send(createReadStream(filePath(a.storageKey)));
  });

  app.delete<{ Params: { id: string; attachmentId: string } }>('/api/tasks/:id/attachments/:attachmentId', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'tasks.edit');
    const t = await loadTask(ctx, request.params.id);
    const [a] = await db.delete(taskAttachment).where(and(eq(taskAttachment.id, request.params.attachmentId), eq(taskAttachment.taskId, t.id))).returning();
    if (a) {
      await rm(filePath(a.storageKey), { force: true });
      await logTask(t.id, `removed attachment ${a.fileName}`, ctx.user.id);
    }
    return reply.code(204).send();
  });

  // ---------- Columns and labels ----------
  app.get('/api/task-statuses', async (request) => {
    const ctx = await requireMember(request);
    return { statuses: await boardStatuses(ctx.workspace.id) };
  });

  /** Replace the board columns. Cards in a removed column move to the first column of the same kind. */
  app.put('/api/task-statuses', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const body = z
      .object({
        statuses: z
          .array(z.object({ id: z.uuid().optional(), name: z.string().trim().min(1, 'Name the column.').max(40), category: z.enum(['todo', 'doing', 'done']), wipLimit: z.number().int().min(1).max(999).nullish() }))
          .min(2, 'Keep at least two columns.')
          .max(12),
      })
      .parse(request.body);
    if (!body.statuses.some((st) => st.category === 'todo') || !body.statuses.some((st) => st.category === 'done')) {
      throw badRequest('Keep at least one "to do" column and one "done" column.');
    }
    const existing = await boardStatuses(ctx.workspace.id);
    await db.transaction(async (tx) => {
      const saved: Array<{ id: string; category: string }> = [];
      for (const [position, st] of body.statuses.entries()) {
        if (st.id && existing.some((e) => e.id === st.id)) {
          await tx.update(taskStatus).set({ name: st.name, category: st.category, position, wipLimit: st.wipLimit ?? null }).where(eq(taskStatus.id, st.id));
          saved.push({ id: st.id, category: st.category });
        } else {
          const [row] = await tx.insert(taskStatus).values({ workspaceId: ctx.workspace.id, name: st.name, category: st.category, position, wipLimit: st.wipLimit ?? null }).returning();
          saved.push({ id: row!.id, category: st.category });
        }
      }
      for (const e of existing.filter((x) => !saved.some((s2) => s2.id === x.id))) {
        const target = saved.find((s2) => s2.category === e.category) ?? saved[0]!;
        await tx.update(task).set({ statusId: target.id }).where(eq(task.statusId, e.id));
        await tx.delete(taskStatus).where(eq(taskStatus.id, e.id));
      }
    });
    return { statuses: await boardStatuses(ctx.workspace.id) };
  });

  const labelBody = z.object({
    name: z.string().trim().min(1, 'Name the label.').max(30),
    color: z.enum(['blue', 'green', 'orange', 'red', 'teal', 'lime', 'magenta', 'yellow', 'gray']),
    icon: z.enum(taskIcons).nullish(),
  });
  // "call" and "Call" are one tag.
  const freeName = async (workspaceId: string, name: string, but?: string) => {
    const rows = await db.select({ id: taskLabel.id }).from(taskLabel).where(and(eq(taskLabel.workspaceId, workspaceId), sql`lower(${taskLabel.name}) = lower(${name})`));
    if (rows.some((r) => r.id !== but)) throw badRequest(`There is already a tag called ${name}.`);
  };
  /** The tags with how many open tasks carry each, for the page where they are managed. */
  app.get('/api/task-labels', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'tasks.view');
    const labels = await db
      .select({ id: taskLabel.id, name: taskLabel.name, color: taskLabel.color, icon: taskLabel.icon, used: sql<number>`(select count(*)::int from "task" t where t.workspace_id = "task_label"."workspace_id" and "task_label"."id" = any(t.labels))` })
      .from(taskLabel)
      .where(eq(taskLabel.workspaceId, ctx.workspace.id))
      .orderBy(asc(taskLabel.name));
    return { labels };
  });
  app.post('/api/task-labels', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'tasks.edit');
    const body = labelBody.parse(request.body);
    await freeName(ctx.workspace.id, body.name);
    const [row] = await db.insert(taskLabel).values({ ...body, workspaceId: ctx.workspace.id }).returning();
    return reply.code(201).send({ label: row });
  });
  app.patch<{ Params: { id: string } }>('/api/task-labels/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'tasks.edit');
    const body = labelBody.partial().parse(request.body);
    if (body.name) await freeName(ctx.workspace.id, body.name, request.params.id);
    const [row] = await db.update(taskLabel).set(body).where(and(eq(taskLabel.id, request.params.id), eq(taskLabel.workspaceId, ctx.workspace.id))).returning();
    if (!row) throw notFound('Label');
    return { label: row };
  });
  app.delete<{ Params: { id: string } }>('/api/task-labels/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'tasks.edit');
    await db.delete(taskLabel).where(and(eq(taskLabel.id, request.params.id), eq(taskLabel.workspaceId, ctx.workspace.id)));
    await db.execute(sql`update ${task} set labels = array_remove(labels, ${request.params.id}::uuid) where ${task.workspaceId} = ${ctx.workspace.id}`);
    return reply.code(204).send();
  });
}
