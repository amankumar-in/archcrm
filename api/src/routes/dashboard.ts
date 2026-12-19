import { and, asc, count, eq, gte, isNotNull, lt, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { db } from '../db/client.js';
import { lead, siteVisit, task, user } from '../db/schema/index.js';
import { requireMember } from '../lib/context.js';
import { recordScope } from '../lib/record-access.js';

// "Today" is India time, where the firms work.
const startOfTodayIst = sql`(date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata')`;
const startOfTomorrowIst = sql`(${startOfTodayIst} + interval '1 day')`;
const openStatus = sql`${lead.status} not in ('unqualified','converted')`;

export async function dashboardRoutes(app: FastifyInstance) {
  app.get('/api/dashboard', async (request) => {
    const ctx = await requireMember(request);
    const canLeads = ctx.permissions.has('leads.view');
    const base = and(eq(lead.workspaceId, ctx.workspace.id), recordScope(ctx, lead));

    const followUpSelect = {
      id: lead.id,
      number: lead.number,
      name: lead.name,
      phone: lead.phone,
      status: lead.status,
      priority: lead.priority,
      nextFollowUpAt: lead.nextFollowUpAt,
      ownerName: user.name,
    };

    const [[open], [fresh], [thisWeek], [overdueCount], [todayCount], byStatus, today, overdue] = !canLeads ? [[], [], [], [], [], [], [], []] as never : await Promise.all([
      db.select({ value: count() }).from(lead).where(and(base, openStatus)),
      db.select({ value: count() }).from(lead).where(and(base, eq(lead.status, 'new'))),
      db.select({ value: count() }).from(lead).where(and(base, gte(lead.createdAt, sql`${startOfTodayIst} - interval '6 days'`))),
      db.select({ value: count() }).from(lead).where(and(base, openStatus, isNotNull(lead.nextFollowUpAt), lt(lead.nextFollowUpAt, sql`now()`))),
      db
        .select({ value: count() })
        .from(lead)
        .where(and(base, openStatus, gte(lead.nextFollowUpAt, startOfTodayIst), lt(lead.nextFollowUpAt, startOfTomorrowIst))),
      db.select({ status: lead.status, value: count() }).from(lead).where(base).groupBy(lead.status),
      db
        .select(followUpSelect)
        .from(lead)
        .leftJoin(user, eq(user.id, lead.ownerId))
        .where(and(base, openStatus, gte(lead.nextFollowUpAt, sql`now()`), lt(lead.nextFollowUpAt, startOfTomorrowIst)))
        .orderBy(asc(lead.nextFollowUpAt))
        .limit(10),
      db
        .select(followUpSelect)
        .from(lead)
        .leftJoin(user, eq(user.id, lead.ownerId))
        .where(and(base, openStatus, isNotNull(lead.nextFollowUpAt), lt(lead.nextFollowUpAt, sql`now()`)))
        .orderBy(asc(lead.nextFollowUpAt))
        .limit(10),
    ]);

    const myTasks = ctx.permissions.has('tasks.view')
      ? await db
          .select({ id: task.id, title: task.title, dueAt: task.dueAt, priority: task.priority, leadId: task.leadId, leadName: lead.name })
          .from(task)
          .leftJoin(lead, eq(lead.id, task.leadId))
          .where(and(eq(task.workspaceId, ctx.workspace.id), eq(task.assignedTo, ctx.user.id), eq(task.status, 'open'), lt(task.dueAt, startOfTomorrowIst)))
          .orderBy(asc(task.dueAt))
          .limit(10)
      : null;
    const visits = ctx.permissions.has('site_visits.view')
      ? await db
          .select({ id: siteVisit.id, contactName: siteVisit.contactName, scheduledAt: siteVisit.scheduledAt, address: siteVisit.address, status: siteVisit.status, assignedName: user.name })
          .from(siteVisit)
          .leftJoin(user, eq(user.id, siteVisit.assignedTo))
          .where(
            and(
              eq(siteVisit.workspaceId, ctx.workspace.id),
              ctx.role.recordAccess === 'all' ? undefined : sql`(${siteVisit.assignedTo} = ${ctx.user.id} or ${siteVisit.createdBy} = ${ctx.user.id})`,
              gte(siteVisit.scheduledAt, startOfTodayIst),
              lt(siteVisit.scheduledAt, sql`${startOfTomorrowIst} + interval '1 day'`),
              sql`${siteVisit.status} in ('scheduled','checked_in')`,
            ),
          )
          .orderBy(asc(siteVisit.scheduledAt))
          .limit(10)
      : null;

    return {
      tasks: myTasks,
      visits,
      leads: !canLeads ? null : {
        open: open?.value ?? 0,
        new: fresh?.value ?? 0,
        last7Days: thisWeek?.value ?? 0,
        overdue: overdueCount?.value ?? 0,
        dueToday: todayCount?.value ?? 0,
        byStatus: Object.fromEntries(byStatus.map((r) => [r.status, r.value])),
        today,
        overdueList: overdue,
      },
    };
  });
}
