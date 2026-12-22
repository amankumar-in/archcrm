import { nowMs, sqlNow, sqlStartOfTodayIst, sqlStartOfTomorrowIst } from '../lib/clock.js';
import { isNull, and, asc, count, eq, gte, isNotNull, lt, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { approvalsFor } from './approvals.js';
import { db } from '../db/client.js';
import { moneyOwed, payables, receivables } from '../lib/figures.js';
import { dealBase, leadBase, openLead, overdueTask, overdueTaskSql } from '../lib/counts.js';
import { calendarEvent, deal, dealActivity, lead, leadActivity, pipeline, pipelineStage, project, projectStage, quotation, siteVisit, task, user } from '../db/schema/index.js';
import { summarise } from './projects.js';
import { z } from 'zod';
import { budgetBands, leadSources, serviceTypes } from '../modules/lead-options.js';
import { ensurePipelines } from './deals.js';
import { openLeadCount } from './lead-path.js';
import { occurrences } from './calendar.js';
import { arrayOverlaps, desc, or, type SQL } from 'drizzle-orm';
import { requireMember } from '../lib/context.js';
import { among, andAmong, recordScope } from '../lib/record-access.js';

// "Today" is India time, where the firms work.
const openStatus = openLead;

/** The day a deal was booked: the booking date, or the day it was marked won when the booking flow set no date. */
const bookedDay = sql`coalesce(${deal.bookedOn}, (${deal.closedAt} at time zone 'Asia/Kolkata')::date)`;

export async function dashboardRoutes(app: FastifyInstance) {
  /** The setup checklist a new firm sees on Home (spec step 5): each step ticks itself when done. */
  app.get('/api/setup', async (request) => {
    const ctx = await requireMember(request);
    const w = ctx.workspace;
    const r = (await db.execute(sql`select
        (select count(*)::int from membership where workspace_id = ${w.id} and status = 'active') as members,
        (select count(*)::int from invitation where workspace_id = ${w.id}) as invites,
        (select count(*)::int from lead where workspace_id = ${w.id} and archived_at is null) as leads,
        (select count(*)::int from quotation where workspace_id = ${w.id}) as quotes`)) as unknown as { rows: Array<Record<string, number>> };
    const c = r.rows[0] ?? {};
    // The path to getting paid: who you are, a first lead, a teammate, a first quotation, and where clients pay you.
    return {
      steps: {
        company: Boolean(w.name?.trim()),
        lead: (c.leads ?? 0) > 0,
        team: (c.members ?? 0) > 1 || (c.invites ?? 0) > 0,
        quotation: (c.quotes ?? 0) > 0,
        bank: Boolean((w.bankAccountNumber && w.bankIfsc) || w.upiId),
      },
    };
  });

  /**
   * The report cards on the dashboard (HubSpot sales dashboard): KPIs against the previous period with weekly
   * sparklines, collections due, leads by source and by week (this year and last), the pipeline funnel, team
   * performance, overdue follow-ups, project progress and recent activity.
   */
  app.get('/api/dashboard/overview', async (request) => {
    const ctx = await requireMember(request);
    const { range } = z.object({ range: z.enum(['week', 'month', 'quarter']).default('month') }).parse(request.query);
    const ws = ctx.workspace.id;
    const can = (p: Parameters<typeof ctx.permissions.has>[0]) => ctx.permissions.has(p);
    const leadScope = leadBase(ctx);
    const unit = sql.raw(`'${range}'`);
    // Postgres has no "1 quarter" interval (date_trunc does know quarters), so a quarter back is three months.
    const back = sql.raw(`interval '${range === 'quarter' ? '3 months' : `1 ${range}`}'`);
    const ist = sql`(${sqlNow()} at time zone 'Asia/Kolkata')`;
    const startCur = sql`(date_trunc(${unit}, ${ist}) at time zone 'Asia/Kolkata')`;
    const startPrev = sql`((date_trunc(${unit}, ${ist}) - ${back}) at time zone 'Asia/Kolkata')`;
    const prevSameAt = sql`(${sqlNow()} - ${back})`;
    // Added on the IST calendar: a month added to the UTC instant of an IST midnight drops the month's last day.
    const endCur = sql`((date_trunc(${unit}, ${ist}) + ${back}) at time zone 'Asia/Kolkata')`;
    const out: Record<string, unknown> = { range };

    // Weekly sparkline: counts for the last 8 weeks (IST), oldest first.
    const weeks = (rows: Array<{ w: string; n: number }>) => {
      const monday = new Date(nowMs() + 330 * 60_000);
      monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
      return Array.from({ length: 8 }, (_, i) => {
        const d = new Date(monday);
        d.setUTCDate(d.getUTCDate() - (7 - i) * 7);
        const k = d.toISOString().slice(0, 10);
        return Number(rows.find((r) => r.w === k)?.n ?? 0);
      });
    };
    const wk = (col: unknown) => sql<string>`(date_trunc('week', (${col} at time zone 'Asia/Kolkata'))::date)::text`;
    const since8 = sql`((date_trunc('week', ${ist}) - interval '7 weeks') at time zone 'Asia/Kolkata')`;

    if (can('leads.view')) {
      const [cur] = await db.select({ n: count() }).from(lead).where(and(leadScope, gte(lead.createdAt, startCur)));
      const [prev] = await db.select({ n: count() }).from(lead).where(and(leadScope, gte(lead.createdAt, startPrev), lt(lead.createdAt, prevSameAt)));
      const spark = await db.select({ w: wk(lead.createdAt), n: count() }).from(lead).where(and(leadScope, gte(lead.createdAt, since8))).groupBy(wk(lead.createdAt));
      // The Leads list also shows jobs in the pipeline that have no lead of their own: the figure is what it opens.
      const bare = async (from: SQL, to?: SQL) =>
        can('deals.view')
          ? (await db.select({ n: count() }).from(deal).leftJoin(lead, eq(lead.id, deal.leadId)).where(and(dealBase(ctx), or(isNull(lead.id), isNotNull(lead.archivedAt)), gte(deal.createdAt, from), to ? lt(deal.createdAt, to) : undefined)))[0]?.n ?? 0
          : 0;
      out.leads = { open: await openLeadCount(ctx), added: (cur?.n ?? 0) + (await bare(startCur)), addedPrev: (prev?.n ?? 0) + (await bare(startPrev, prevSameAt)), spark: weeks(spark) };
      // Leads by week, this year and the same weeks last year.
      const lastYear = await db
        .select({ w: sql<string>`(date_trunc('week', ((${lead.createdAt} + interval '1 year') at time zone 'Asia/Kolkata'))::date)::text`, n: count() })
        .from(lead)
        .where(and(leadScope, gte(lead.createdAt, sql`${since8} - interval '1 year'`), lt(lead.createdAt, sql`${sqlNow()} - interval '1 year' + interval '7 days'`)))
        .groupBy(sql`1`);
      out.leadWeeks = { thisYear: weeks(spark), lastYear: weeks(lastYear) };
      const sources = await db.select({ source: lead.source, n: count() }).from(lead).where(and(leadScope, gte(lead.createdAt, startCur))).groupBy(lead.source).orderBy(desc(count()));
      out.sources = sources.map((r) => ({ source: leadSources.find((x) => x.key === r.source)?.label ?? r.source ?? '', count: r.n }));
      const overdue = await db
        .select({ id: lead.id, number: lead.number, name: lead.name, due: lead.nextFollowUpAt, ownerName: user.name })
        .from(lead)
        .leftJoin(user, eq(user.id, lead.ownerId))
        .where(and(leadScope, openStatus, isNotNull(lead.nextFollowUpAt), lt(lead.nextFollowUpAt, sqlNow())))
        .orderBy(asc(lead.nextFollowUpAt))
        .limit(6);
      out.overdue = overdue;
    }
    if (can('site_visits.view')) {
      const mine = among(ctx, siteVisit.assignedTo, siteVisit.createdBy);
      const base = and(eq(siteVisit.workspaceId, ws), mine, sql`${siteVisit.status} <> 'cancelled'`);
      const [cur] = await db.select({ n: count() }).from(siteVisit).where(and(base, gte(siteVisit.scheduledAt, startCur), lt(siteVisit.scheduledAt, endCur)));
      const [prev] = await db.select({ n: count() }).from(siteVisit).where(and(base, gte(siteVisit.scheduledAt, startPrev), lt(siteVisit.scheduledAt, startCur)));
      const spark = await db.select({ w: wk(siteVisit.scheduledAt), n: count() }).from(siteVisit).where(and(base, gte(siteVisit.scheduledAt, since8))).groupBy(wk(siteVisit.scheduledAt));
      out.visits = { count: cur?.n ?? 0, prev: prev?.n ?? 0, spark: weeks(spark) };
    }
    if (can('quotations.view')) {
      const mine = among(ctx, quotation.createdBy);
      // Quotations sent in the period (by sent date, whatever their status now), against the same part of the previous period.
      const [cur] = await db.select({ v: sql<number>`coalesce(sum(${quotation.total}),0)::float`, n: count() }).from(quotation).where(and(eq(quotation.workspaceId, ws), mine, gte(quotation.sentAt, startCur)));
      const [prev] = await db.select({ v: sql<number>`coalesce(sum(${quotation.total}),0)::float`, n: count() }).from(quotation).where(and(eq(quotation.workspaceId, ws), mine, gte(quotation.sentAt, startPrev), lt(quotation.sentAt, prevSameAt)));
      const spark = await db.select({ w: wk(quotation.sentAt), n: sql<number>`coalesce(sum(${quotation.total}),0)::float` }).from(quotation).where(and(eq(quotation.workspaceId, ws), mine, gte(quotation.sentAt, since8))).groupBy(wk(quotation.sentAt));
      out.quotes = { value: Number(cur?.v ?? 0), count: cur?.n ?? 0, prevValue: Number(prev?.v ?? 0), prevCount: prev?.n ?? 0, spark: weeks(spark) };
    }
    if (can('deals.view')) {
      const scope = dealBase(ctx);
      const booked = (from: unknown, to?: unknown) =>
        db.select({ v: sql<number>`coalesce(sum(${deal.value}),0)::float`, n: count() }).from(deal).where(and(scope, sql`${deal.stageId} in (select id from pipeline_stage where kind = 'won')`, sql`${bookedDay} >= (${from})::date`, to ? sql`${bookedDay} < (${to})::date` : undefined));
      const [cur] = await booked(sql`date_trunc(${unit}, ${ist})`);
      const [prev] = await booked(sql`date_trunc(${unit}, ${ist}) - ${back}`, sql`date_trunc(${unit}, ${ist})`);
      const spark = await db
        .select({ w: sql<string>`(date_trunc('week', ${bookedDay}::timestamp)::date)::text`, n: sql<number>`coalesce(sum(${deal.value}),0)::float` })
        .from(deal)
        .where(and(scope, sql`${deal.stageId} in (select id from pipeline_stage where kind = 'won')`, sql`${bookedDay} >= (date_trunc('week', ${ist}) - interval '7 weeks')::date`))
        .groupBy(sql`1`);
      out.booked = { value: Number(cur?.v ?? 0), count: cur?.n ?? 0, prevValue: Number(prev?.v ?? 0), spark: weeks(spark) };
      // Funnel: deals that reached each stage or a later one, in the first pipeline.
      await ensurePipelines(ws);
      const [first] = await db.select().from(pipeline).where(eq(pipeline.workspaceId, ws)).orderBy(asc(pipeline.position)).limit(1);
      if (first) {
        const stages = (await db.select().from(pipelineStage).where(eq(pipelineStage.pipelineId, first.id)).orderBy(asc(pipelineStage.position))).filter((st) => st.kind !== 'lost');
        const rows = await db.select({ stageId: deal.stageId, n: count(), v: sql<number>`coalesce(sum(${deal.value}),0)::float` }).from(deal).where(and(scope, eq(deal.pipelineId, first.id))).groupBy(deal.stageId);
        const at = (i: number) => stages.slice(i).reduce((a, st) => ({ n: a.n + (rows.find((r) => r.stageId === st.id)?.n ?? 0), v: a.v + Number(rows.find((r) => r.stageId === st.id)?.v ?? 0) }), { n: 0, v: 0 });
        out.funnel = stages.map((st, i) => ({ id: st.id, name: st.name, kind: st.kind, reached: at(i).n, value: Number(rows.find((r) => r.stageId === st.id)?.v ?? 0) }));
      }
      // Team: booked value and deals per owner this period, plus open pipeline.
      const team = await db
        .select({
          userId: deal.ownerId,
          name: user.name,
          booked: sql<number>`coalesce(sum(${deal.value}) filter (where ${bookedDay} >= (date_trunc(${unit}, ${ist}))::date and ${deal.stageId} in (select id from pipeline_stage where kind = 'won')), 0)::float`,
          won: sql<number>`count(*) filter (where ${bookedDay} >= (date_trunc(${unit}, ${ist}))::date and ${deal.stageId} in (select id from pipeline_stage where kind = 'won'))::int`,
          open: sql<number>`coalesce(sum(${deal.value}) filter (where ${deal.closedAt} is null), 0)::float`,
        })
        .from(deal)
        .leftJoin(user, eq(user.id, deal.ownerId))
        .where(and(scope, isNotNull(deal.ownerId)))
        .groupBy(deal.ownerId, user.name)
        .orderBy(desc(sql`3`))
        .limit(6);
      out.team = team.map((r) => ({ ...r, booked: Number(r.booked), open: Number(r.open) }));
    }
    if (can('invoices.view')) {
      const today = new Date(nowMs() + 330 * 60_000).toISOString().slice(0, 10);
      const sum = await receivables(ws);
      out.collections = { due: sum.due, overdue: sum.overdueDue, overdueCount: sum.overdue };
      // "Money owed to you": invoices, and what has fallen due by payment schedule but is not invoiced yet.
      out.owed = await moneyOwed(ctx.workspace.id);
    }
    // For whoever handles money: a site supervisor orders material but does not run what the firm owes.
    if (can('purchase.view') && can('invoices.view')) {
      // What the organization owes its vendors, from the same figures as Purchase > Bills.
      out.payable = await payables(ctx.workspace.id);
    }
    if (can('projects.view')) {
      const today = new Date(nowMs() + 330 * 60_000).toISOString().slice(0, 10);
      const list = await db.select().from(project).where(and(eq(project.workspaceId, ws), sql`${project.status} in ('planning','in_progress','on_hold')`)).orderBy(desc(project.updatedAt)).limit(5);
      const stages = list.length ? await db.select().from(projectStage).where(sql`${projectStage.projectId} in (${sql.join(list.map((p) => sql`${p.id}`), sql`, `)})`).orderBy(asc(projectStage.position)) : [];
      const [active] = await db.select({ n: count() }).from(project).where(and(eq(project.workspaceId, ws), sql`${project.status} in ('planning','in_progress','on_hold')`));
      out.projects = {
        active: active?.n ?? 0,
        list: list.map((p) => ({ id: p.id, number: p.number, name: p.name, ...summarise(stages.filter((st) => st.projectId === p.id), p, today) })),
      };
    }
    // Recent activity across leads and deals, newest first.
    if (can('leads.view')) {
      const la = await db
        .select({ id: leadActivity.id, at: leadActivity.createdAt, type: leadActivity.type, body: leadActivity.body, who: user.name, recordId: lead.id, record: lead.name, kind: sql<string>`'lead'` })
        .from(leadActivity)
        .innerJoin(lead, eq(lead.id, leadActivity.leadId))
        .leftJoin(user, eq(user.id, leadActivity.createdBy))
        .where(leadScope)
        .orderBy(desc(leadActivity.createdAt))
        .limit(8);
      const da = can('deals.view')
        ? await db
            .select({ id: dealActivity.id, at: dealActivity.createdAt, type: dealActivity.type, body: dealActivity.body, who: user.name, recordId: deal.id, record: deal.name, kind: sql<string>`'deal'` })
            .from(dealActivity)
            .innerJoin(deal, eq(deal.id, dealActivity.dealId))
            .leftJoin(user, eq(user.id, dealActivity.createdBy))
            .where(and(eq(deal.workspaceId, ws), recordScope(ctx, deal)))
            .orderBy(desc(dealActivity.createdAt))
            .limit(8)
        : [];
      out.activity = [...la, ...da].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()).slice(0, 8);
    }
    return out;
  });

  app.get('/api/dashboard', async (request) => {
    const ctx = await requireMember(request);
    const canLeads = ctx.permissions.has('leads.view');
    // Deleted (archived) leads are left out, so every count matches the Leads list it opens.
    const base = leadBase(ctx);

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
      openLeadCount(ctx).then((value) => [{ value }]),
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
          .select({
            id: task.id,
            title: task.title,
            dueAt: task.dueAt,
            priority: task.priority,
            leadId: task.leadId,
            leadName: lead.name,
            // A task on a deal or project names it too, so the dashboard reads the same as Tasks.
            dealId: task.dealId,
            dealName: sql<string | null>`(select name from deal where id = ${task.dealId})`,
            projectId: task.projectId,
            projectName: sql<string | null>`(select name from project where id = ${task.projectId})`,
          })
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
              among(ctx, siteVisit.assignedTo, siteVisit.createdBy),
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
    const dealScope = dealBase(ctx);
    let kpis: Record<string, number> | null = null;
    let pipelineStages: Array<{ id: string; name: string; kind: string; count: number; value: number }> | null = null;
    // The first pipeline is shown stage by stage; each other one as a single line, so the total is all open deals.
    let otherPipelines: Array<{ id: string; name: string; count: number; value: number }> = [];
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
        const rest = await db
          .select({ id: pipeline.id, name: pipeline.name, n: count(), value: sql<number>`coalesce(sum(${deal.value}), 0)::bigint` })
          .from(deal)
          .innerJoin(pipeline, eq(pipeline.id, deal.pipelineId))
          .innerJoin(pipelineStage, eq(pipelineStage.id, deal.stageId))
          .where(and(eq(deal.workspaceId, ctx.workspace.id), dealScope, eq(pipelineStage.kind, 'open'), sql`${pipeline.id} <> ${first.id}`))
          .groupBy(pipeline.id, pipeline.name, pipeline.position)
          .orderBy(asc(pipeline.position));
        otherPipelines = rest.map((r) => ({ id: r.id, name: r.name, count: r.n, value: Number(r.value) }));
      }
      const [won] = await db
        .select({ n: count(), value: sql<number>`coalesce(sum(${deal.value}), 0)::bigint` })
        .from(deal)
        .where(and(eq(deal.workspaceId, ctx.workspace.id), dealScope, sql`${bookedDay} >= date_trunc('month', (${sqlNow()} at time zone 'Asia/Kolkata'))::date`, sql`${deal.stageId} in (select id from pipeline_stage where kind = 'won')`));
      kpis = { wonValue: Number(won?.value ?? 0), wonCount: won?.n ?? 0 };
    }
    if (ctx.permissions.has('quotations.view')) {
      const [out] = await db
        .select({ n: count(), value: sql<number>`coalesce(sum(${quotation.total}), 0)` })
        .from(quotation)
        .where(and(eq(quotation.workspaceId, ctx.workspace.id), eq(quotation.status, 'sent'), among(ctx, quotation.createdBy)));
      kpis = { ...(kpis ?? {}), quotesOutValue: Math.round(Number(out?.value ?? 0)), quotesOutCount: out?.n ?? 0 };
    }
    if (ctx.permissions.has('site_visits.view')) {
      const [week] = await db
        .select({ n: count(), today: sql<number>`count(*) filter (where ${siteVisit.scheduledAt} >= ${sqlStartOfTodayIst()} and ${siteVisit.scheduledAt} < ${sqlStartOfTomorrowIst()})::int` })
        .from(siteVisit)
        .where(
          and(
            eq(siteVisit.workspaceId, ctx.workspace.id),
            among(ctx, siteVisit.assignedTo, siteVisit.createdBy),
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
            .select({ id: lead.id, name: lead.name, phone: lead.phone, source: lead.source, service: lead.service, city: lead.city, locality: lead.locality, budget: lead.budget, status: lead.status, ownerName: user.name, createdAt: lead.createdAt, stageName: pipelineStage.name })
            .from(lead)
            .leftJoin(user, eq(user.id, lead.ownerId))
            // One in the pipeline says its stage, as the Leads list does.
            .leftJoin(deal, and(eq(deal.leadId, lead.id), eq(lead.status, 'converted'), isNull(deal.archivedAt)))
            .leftJoin(pipelineStage, eq(pipelineStage.id, deal.stageId))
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
      otherPipelines,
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

  /**
   * HubSpot's homepage lists, built from the same records as every other screen:
   * - attention: what needs acting on now (overdue follow-ups, overdue tasks, quotations waiting a week, overdue invoices),
   *   each with the action and the record it opens;
   * - recent: records I worked on lately (notes, calls, stage changes), newest first, one row per record.
   */
  app.get('/api/dashboard/home', async (request) => {
    const ctx = await requireMember(request);
    const ws = ctx.workspace.id;
    const seeAll = ctx.role.recordAccess === 'all';
    const q = async <T,>(query: ReturnType<typeof sql>) => ((await db.execute(query)) as unknown as { rows: T[] }).rows;
    type Item = { kind: string; id: string; title: string; sub: string | null; href: string; at: string | null; amount?: number; who?: string | null; ref?: string | null; phone?: string | null };
    const attention: Item[] = [];
    // Someone else is held up until I answer, so approvals come first.
    for (const a of (await approvalsFor(ctx)).slice(0, 5)) attention.push({ kind: 'approval', id: a.id, title: a.title, sub: [a.detail ? (a.kind === 'automation' ? a.detail : `Move to ${a.detail}`) : null, a.amount ? `₹${Math.round(a.amount).toLocaleString('en-IN')}` : null, a.byName].filter(Boolean).join(' · ') || null, href: a.link, at: new Date(a.at).toISOString() });
    // A client who replied on WhatsApp and nobody has read it yet (Interakt's unread chats), on records I own.
    {
      const rows = await q<{ kind: string; id: string; name: string; body: string; at: string }>(sql`
        select 'lead' as kind, l.id, l.name, a.body, a.created_at as at from lead l
          join lateral (select body, created_at from lead_activity where lead_id = l.id and type in ('whatsapp', 'instagram', 'messenger') and outcome = 'received' order by created_at desc limit 1) a on true
          where l.workspace_id = ${ws} and l.archived_at is null and l.owner_id = ${ctx.user.id}
            and a.created_at > coalesce((select read_at from inbox_read r where r.user_id = ${ctx.user.id} and r.record_kind = 'lead' and r.record_id = l.id), 'epoch')
        union all
        select 'contact', c.id, c.name, a.body, a.created_at from contact c
          join lateral (select body, created_at from contact_activity where contact_id = c.id and type in ('whatsapp', 'instagram', 'messenger') and outcome = 'received' order by created_at desc limit 1) a on true
          where c.workspace_id = ${ws} and c.archived_at is null and c.owner_id = ${ctx.user.id}
            and a.created_at > coalesce((select read_at from inbox_read r where r.user_id = ${ctx.user.id} and r.record_kind = 'contact' and r.record_id = c.id), 'epoch')
        order by at desc limit 8`);
      for (const r of rows) attention.push({ kind: 'reply', id: r.id, title: r.name, sub: r.body.slice(0, 120), href: `/app/inbox?c=${r.kind}:${r.id}`, at: r.at });
    }
    if (ctx.permissions.has('leads.view')) {
      const rows = await q<{ id: string; name: string; phone: string; at: string }>(sql`select id, name, phone, next_follow_up_at as at from lead
        where workspace_id = ${ws} and archived_at is null and status not in ('converted','unqualified') and next_follow_up_at < ${sqlNow()}
        ${andAmong(ctx, sql`owner_id`)} order by next_follow_up_at limit 100`);
      for (const r of rows) attention.push({ kind: 'follow_up', id: r.id, title: r.name, sub: r.phone, phone: r.phone, href: `/app/leads/${r.id}?log=call`, at: r.at });
    }
    if (ctx.permissions.has('tasks.view')) {
      const rows = await q<{ id: string; title: string; at: string; number: number | null; on_name: string | null }>(sql`select t.id, t.title, t.due_at as at, t.number,
          coalesce((select name from project where id = t.project_id), (select name from deal where id = t.deal_id), (select name from lead where id = t.lead_id)) as on_name
        from task t
        where t.workspace_id = ${ws} and t.assigned_to = ${ctx.user.id} and ${overdueTaskSql('t')} order by t.due_at limit 100`);
      for (const r of rows) attention.push({ kind: 'task', id: r.id, title: r.title, sub: null, ref: r.number ? `T-${r.number}` : null, who: r.on_name, href: `/app/tasks?task=${r.id}`, at: r.at });
    }
    if (ctx.permissions.has('quotations.view')) {
      const rows = await q<{ id: string; title: string; client: string; at: string }>(sql`select id, title, client_name as client, sent_at as at from quotation
        where workspace_id = ${ws} and status = 'sent' and sent_at < ${sqlNow()} - interval '7 days'
        ${andAmong(ctx, sql`created_by`)} order by sent_at limit 100`);
      for (const r of rows) attention.push({ kind: 'quote', id: r.id, title: r.title, sub: r.client, href: `/app/quotations/${r.id}`, at: r.at });
    }
    if (ctx.permissions.has('invoices.view')) {
      const rows = await q<{ id: string; number: string | null; client: string; at: string; due: number }>(sql`select i.id, i.number, i.client_name as client, i.due_date as at,
          f.due::float as due
        from invoice i join figures_invoice f on f.id = i.id where i.workspace_id = ${ws} and f.overdue
        order by i.due_date limit 100`);
      for (const r of rows) if (r.due > 0) attention.push({ kind: 'invoice', id: r.id, title: r.number ?? r.client, sub: `${r.client} · ₹${Math.round(r.due).toLocaleString('en-IN')}`, ref: r.number, who: r.client, amount: r.due, href: `/app/invoices/${r.id}`, at: r.at });
    }
    const recent = await q<{ kind: string; id: string; title: string; status: string | null; at: string }>(sql`
      select distinct on (kind, id) kind, id, title, status, at from (
        select 'lead' as kind, l.id, l.name as title, l.status, a.created_at as at from lead_activity a join lead l on l.id = a.lead_id where a.workspace_id = ${ws} and a.created_by = ${ctx.user.id}
        union all
        select 'deal', d.id, d.name, null, a.created_at from deal_activity a join deal d on d.id = a.deal_id where a.workspace_id = ${ws} and a.created_by = ${ctx.user.id}
        union all
        select 'contact', c.id, c.name, c.type, a.created_at from contact_activity a join contact c on c.id = a.contact_id where a.workspace_id = ${ws} and a.created_by = ${ctx.user.id}
        union all
        select 'task', t.id, t.title, t.status, t.updated_at from task t where t.workspace_id = ${ws} and t.created_by = ${ctx.user.id}
      ) x order by kind, id, at desc`);
    recent.sort((a, b) => +new Date(b.at) - +new Date(a.at));
    const hrefOf = (k: string, id: string) => (k === 'lead' ? `/app/leads/${id}` : k === 'deal' ? `/app/pipeline/${id}` : k === 'contact' ? `/app/contacts/${id}` : `/app/tasks?task=${id}`);
    return { attention, recent: recent.slice(0, 8).map((r) => ({ ...r, href: hrefOf(r.kind, r.id) })) };
  });

  /** Counts for the bell in the top bar. */
  app.get('/api/dashboard/attention', async (request) => {
    const ctx = await requireMember(request);
    const seeAll = ctx.role.recordAccess === 'all';
    const [tasks] = ctx.permissions.has('tasks.view')
      ? await db
          .select({
            overdue: sql<number>`count(*) filter (where ${overdueTask()})::int`,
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
