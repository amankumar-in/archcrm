import { nowMs, sqlNow, sqlStartOfTodayIst, sqlStartOfTomorrowIst } from '../lib/clock.js';
import { and, asc, count, eq, gte, isNotNull, lt, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { db } from '../db/client.js';
import { calendarEvent, deal, lead, pipeline, pipelineStage, quotation, siteVisit, task, user } from '../db/schema/index.js';
import { budgetBands, leadSources, serviceTypes } from '../modules/lead-options.js';
import { ensurePipelines } from './deals.js';
import { occurrences } from './calendar.js';
import { arrayOverlaps, desc, or } from 'drizzle-orm';
import { requireMember } from '../lib/context.js';
import { recordScope } from '../lib/record-access.js';

// "Today" is India time, where the firms work.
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
      db.select({ value: count() }).from(lead).where(and(base, gte(lead.createdAt, sql`${sqlStartOfTodayIst()} - interval '6 days'`))),
      db.select({ value: count() }).from(lead).where(and(base, openStatus, isNotNull(lead.nextFollowUpAt), lt(lead.nextFollowUpAt, sqlNow()))),
      db
        .select({ value: count() })
        .from(lead)
        .where(and(base, openStatus, gte(lead.nextFollowUpAt, sqlStartOfTodayIst()), lt(lead.nextFollowUpAt, sqlStartOfTomorrowIst()))),
      db.select({ status: lead.status, value: count() }).from(lead).where(base).groupBy(lead.status),
      db
        .select(followUpSelect)
        .from(lead)
        .leftJoin(user, eq(user.id, lead.ownerId))
        .where(and(base, openStatus, gte(lead.nextFollowUpAt, sqlNow()), lt(lead.nextFollowUpAt, sqlStartOfTomorrowIst())))
        .orderBy(asc(lead.nextFollowUpAt))
        .limit(10),
      db
        .select(followUpSelect)
        .from(lead)
        .leftJoin(user, eq(user.id, lead.ownerId))
        .where(and(base, openStatus, isNotNull(lead.nextFollowUpAt), lt(lead.nextFollowUpAt, sqlNow())))
        .orderBy(asc(lead.nextFollowUpAt))
        .limit(10),
    ]);

    const myTasks = ctx.permissions.has('tasks.view')
      ? await db
          .select({ id: task.id, title: task.title, dueAt: task.dueAt, priority: task.priority, leadId: task.leadId, leadName: lead.name })
          .from(task)
          .leftJoin(lead, eq(lead.id, task.leadId))
          .where(and(eq(task.workspaceId, ctx.workspace.id), eq(task.assignedTo, ctx.user.id), eq(task.status, 'open'), lt(task.dueAt, sqlStartOfTomorrowIst())))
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
              gte(siteVisit.scheduledAt, sqlStartOfTodayIst()),
              lt(siteVisit.scheduledAt, sql`${sqlStartOfTomorrowIst()} + interval '1 day'`),
              sql`${siteVisit.status} in ('scheduled','checked_in')`,
            ),
          )
          .orderBy(asc(siteVisit.scheduledAt))
          .limit(10)
      : null;

    // ---- Approved dashboard: rupee KPIs, pipeline value by stage, today's timeline and newest leads ----
    const seeAll = ctx.role.recordAccess === 'all';
    const dealScope = recordScope(ctx, deal);
    let kpis: Record<string, number> | null = null;
    let pipelineStages: Array<{ id: string; name: string; kind: string; count: number; value: number }> | null = null;
    if (ctx.permissions.has('deals.view')) {
      await ensurePipelines(ctx.workspace.id);
      const [first] = await db.select().from(pipeline).where(eq(pipeline.workspaceId, ctx.workspace.id)).orderBy(asc(pipeline.position)).limit(1);
      if (first) {
        const stages = await db.select().from(pipelineStage).where(eq(pipelineStage.pipelineId, first.id)).orderBy(asc(pipelineStage.position));
        const sums = await db
          .select({ stageId: deal.stageId, n: count(), value: sql<number>`coalesce(sum(${deal.value}), 0)::bigint` })
          .from(deal)
          .where(and(eq(deal.workspaceId, ctx.workspace.id), eq(deal.pipelineId, first.id), dealScope))
          .groupBy(deal.stageId);
        pipelineStages = stages
          .filter((st) => st.kind !== 'lost')
          .map((st) => {
            const x = sums.find((r) => r.stageId === st.id);
            return { id: st.id, name: st.name, kind: st.kind, count: x?.n ?? 0, value: Number(x?.value ?? 0) };
          });
      }
      const [won] = await db
        .select({ n: count(), value: sql<number>`coalesce(sum(${deal.value}), 0)::bigint` })
        .from(deal)
        .where(and(eq(deal.workspaceId, ctx.workspace.id), dealScope, sql`${deal.bookedOn} >= date_trunc('month', (now() at time zone 'Asia/Kolkata'))::date`));
      kpis = { wonValue: Number(won?.value ?? 0), wonCount: won?.n ?? 0 };
    }
    if (ctx.permissions.has('quotations.view')) {
      const [out] = await db
        .select({ n: count(), value: sql<number>`coalesce(sum(${quotation.total}), 0)` })
        .from(quotation)
        .where(and(eq(quotation.workspaceId, ctx.workspace.id), eq(quotation.status, 'sent'), seeAll ? undefined : eq(quotation.createdBy, ctx.user.id)));
      kpis = { ...(kpis ?? {}), quotesOutValue: Math.round(Number(out?.value ?? 0)), quotesOutCount: out?.n ?? 0 };
    }
    if (ctx.permissions.has('site_visits.view')) {
      const [week] = await db
        .select({ n: count(), today: sql<number>`count(*) filter (where ${siteVisit.scheduledAt} >= ${sqlStartOfTodayIst()} and ${siteVisit.scheduledAt} < ${sqlStartOfTomorrowIst()})::int` })
        .from(siteVisit)
        .where(
          and(
            eq(siteVisit.workspaceId, ctx.workspace.id),
            seeAll ? undefined : sql`(${siteVisit.assignedTo} = ${ctx.user.id} or ${siteVisit.createdBy} = ${ctx.user.id})`,
            sql`${siteVisit.status} <> 'cancelled'`,
            gte(siteVisit.scheduledAt, sql`date_trunc('week', ${sqlStartOfTodayIst()} at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata'`),
            lt(siteVisit.scheduledAt, sql`(date_trunc('week', ${sqlStartOfTodayIst()} at time zone 'Asia/Kolkata') + interval '7 days') at time zone 'Asia/Kolkata'`),
          ),
        );
      kpis = { ...(kpis ?? {}), visitsWeek: week?.n ?? 0, visitsToday: week?.today ?? 0 };
    }

    // Today, in time order: site visits, meetings, tasks due and follow-ups for the signed-in person.
    const todayItems: Array<{ kind: string; id: string; time: string | null; title: string; sub: string | null; to: string }> = [];
    const dayStart = new Date(`${new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10)}T00:00:00+05:30`);
    const dayEnd = new Date(dayStart.getTime() + 86_400_000);
    for (const v of visits ?? []) {
      if (v.scheduledAt >= dayStart && v.scheduledAt < dayEnd) todayItems.push({ kind: 'visit', id: v.id, time: v.scheduledAt.toISOString(), title: v.contactName, sub: v.address, to: `/app/site-visits/${v.id}` });
    }
    if (ctx.permissions.has('calendar.view')) {
      const events = await db
        .select()
        .from(calendarEvent)
        .where(and(eq(calendarEvent.workspaceId, ctx.workspace.id), or(eq(calendarEvent.ownerId, ctx.user.id), arrayOverlaps(calendarEvent.attendees, [ctx.user.id])), lt(calendarEvent.startAt, dayEnd)));
      for (const e of events) for (const o of occurrences(e, dayStart, dayEnd)) todayItems.push({ kind: 'meeting', id: e.id, time: e.allDay ? null : o.start.toISOString(), title: e.title, sub: e.location, to: `/app/calendar?event=${e.id}` });
    }
    for (const tk of myTasks ?? []) {
      if (tk.dueAt && tk.dueAt >= dayStart && tk.dueAt < dayEnd) todayItems.push({ kind: 'task', id: tk.id, time: tk.dueAt.toISOString(), title: tk.title, sub: tk.leadName, to: tk.leadId ? `/app/leads/${tk.leadId}` : '/app/tasks' });
    }
    for (const f of (canLeads ? today : []) as Array<{ id: string; name: string; nextFollowUpAt: Date | null }>) {
      if (f.nextFollowUpAt) todayItems.push({ kind: 'follow_up', id: f.id, time: f.nextFollowUpAt.toISOString(), title: f.name, sub: null, to: `/app/leads/${f.id}` });
    }
    todayItems.sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''));

    const newLeads = canLeads
      ? (
          await db
            .select({ id: lead.id, name: lead.name, phone: lead.phone, source: lead.source, service: lead.service, city: lead.city, locality: lead.locality, budget: lead.budget, status: lead.status, ownerName: user.name, createdAt: lead.createdAt })
            .from(lead)
            .leftJoin(user, eq(user.id, lead.ownerId))
            .where(base)
            .orderBy(desc(lead.createdAt))
            .limit(6)
        ).map((l) => ({
          ...l,
          source: leadSources.find((x) => x.key === l.source)?.label ?? l.source,
          service: serviceTypes.find((x) => x.key === l.service)?.label ?? null,
          budget: budgetBands.find((x) => x.key === l.budget)?.label ?? null,
        }))
      : null;

    // Report cards, HubSpot style: leads added per week for 8 weeks, and leads by source over 90 days.
    let leadsByWeek: Array<{ week: string; count: number }> | null = null;
    let leadsBySource: Array<{ source: string; count: number }> | null = null;
    if (canLeads) {
      const weekStart = sql`date_trunc('week', (${lead.createdAt} at time zone 'Asia/Kolkata'))::date`;
      const weeks = await db
        .select({ week: sql<string>`${weekStart}::text`, n: count() })
        .from(lead)
        .where(and(base, gte(lead.createdAt, sql`(date_trunc('week', (${sqlNow()} at time zone 'Asia/Kolkata')) - interval '7 weeks') at time zone 'Asia/Kolkata'`)))
        .groupBy(weekStart);
      const monday = new Date(nowMs() + 330 * 60_000);
      monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
      leadsByWeek = Array.from({ length: 8 }, (_, i) => {
        const d = new Date(monday);
        d.setUTCDate(d.getUTCDate() - (7 - i) * 7);
        const key = d.toISOString().slice(0, 10);
        return { week: key, count: weeks.find((w) => w.week === key)?.n ?? 0 };
      });
      const sources = await db
        .select({ source: lead.source, n: count() })
        .from(lead)
        .where(and(base, gte(lead.createdAt, sql`${sqlNow()} - interval '90 days'`)))
        .groupBy(lead.source)
        .orderBy(desc(count()))
        .limit(6);
      leadsBySource = sources.map((r) => ({ source: leadSources.find((x) => x.key === r.source)?.label ?? r.source ?? '', count: r.n }));
    }

    return {
      kpis,
      pipelineStages,
      leadsByWeek,
      leadsBySource,
      todayItems,
      newLeads,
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

  /** Counts for the bell in the top bar. */
  app.get('/api/dashboard/attention', async (request) => {
    const ctx = await requireMember(request);
    const seeAll = ctx.role.recordAccess === 'all';
    const [tasks] = ctx.permissions.has('tasks.view')
      ? await db
          .select({
            overdue: sql<number>`count(*) filter (where ${task.dueAt} < ${sqlNow()})::int`,
            today: sql<number>`count(*) filter (where ${task.dueAt} >= ${sqlNow()} and ${task.dueAt} < ${sqlStartOfTomorrowIst()})::int`,
          })
          .from(task)
          .where(and(eq(task.workspaceId, ctx.workspace.id), eq(task.assignedTo, ctx.user.id), eq(task.status, 'open')))
      : [{ overdue: 0, today: 0 }];
    const [follow] = ctx.permissions.has('leads.view')
      ? await db
          .select({
            overdue: sql<number>`count(*) filter (where ${lead.nextFollowUpAt} < ${sqlNow()})::int`,
            today: sql<number>`count(*) filter (where ${lead.nextFollowUpAt} >= ${sqlNow()} and ${lead.nextFollowUpAt} < ${sqlStartOfTomorrowIst()})::int`,
          })
          .from(lead)
          .where(and(eq(lead.workspaceId, ctx.workspace.id), eq(lead.ownerId, ctx.user.id), openStatus, isNotNull(lead.nextFollowUpAt)))
      : [{ overdue: 0, today: 0 }];
    const [visits] = ctx.permissions.has('site_visits.view')
      ? await db
          .select({ n: count() })
          .from(siteVisit)
          .where(
            and(
              eq(siteVisit.workspaceId, ctx.workspace.id),
              seeAll ? eq(siteVisit.assignedTo, ctx.user.id) : sql`(${siteVisit.assignedTo} = ${ctx.user.id} or ${siteVisit.createdBy} = ${ctx.user.id})`,
              sql`${siteVisit.status} in ('scheduled','checked_in')`,
              gte(siteVisit.scheduledAt, sqlStartOfTodayIst()),
              lt(siteVisit.scheduledAt, sqlStartOfTomorrowIst()),
            ),
          )
      : [{ n: 0 }];
    return { tasks: tasks ?? { overdue: 0, today: 0 }, followUps: follow ?? { overdue: 0, today: 0 }, visitsToday: visits?.n ?? 0 };
  });
}
