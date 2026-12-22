import { peopleFor, visiblePeople } from '../lib/record-access.js';
import { builderCatalogue, builderConfig, runBuilt } from '../lib/report-builder.js';
// Reports: lead funnel, sources, team performance, response time, won and lost, site visits,
// collections with ageing, and project margin. Every report takes a date range (India dates),
// an owner and, for sales reports, a pipeline, and compares its headline numbers with the
// period just before.
import { inArray, and, asc, eq, sql, type SQL } from 'drizzle-orm';
import { savedReport } from '../db/schema/index.js';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { now } from '../lib/clock.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, forbidden, notFound } from '../lib/errors.js';
import { labelOf, leadOptions } from '../modules/lead-options.js';
import { firstResponseAtSql, overdueTaskSql } from '../lib/counts.js';
import { lostReasons } from '../modules/deal-options.js';
import { allocate } from '../lib/milestones.js';

export const reportKeys = ['funnel', 'sources', 'acquisition', 'forecast', 'team', 'response', 'winloss', 'visits', 'collections', 'margin'] as const;
export type ReportKey = (typeof reportKeys)[number];

type Format = 'number' | 'inr' | 'pct' | 'minutes' | 'days' | 'text' | 'date';
interface Kpi {
  key: string;
  value: number | null;
  prev?: number | null;
  format: Format;
  /** For numbers where lower is better (response time, overdue). */
  lowerIsBetter?: boolean;
}
interface Report {
  kpis: Kpi[];
  chart?: { type: 'bar' | 'funnel'; format: Format; items: Array<{ label: string; value: number; secondary?: number }> };
  columns: Array<{ key: string; format: Format }>;
  rows: Array<Record<string, string | number | null>>;
}

const query = z.object({
  from: z.iso.date(),
  to: z.iso.date(),
  owner: z.string().optional(),
  pipelineId: z.uuid().optional(),
});
type Q = z.infer<typeof query> & { ws: string; owners?: string[] };

const istToday = () => new Date(now().getTime() + 330 * 60_000).toISOString().slice(0, 10);
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const start = (q: Q) => sql`((${q.from})::date)::timestamp at time zone 'Asia/Kolkata'`;
const end = (q: Q) => sql`((${q.to})::date + 1)::timestamp at time zone 'Asia/Kolkata'`;
const inRange = (col: SQL, q: Q) => sql`${col} >= ${start(q)} and ${col} < ${end(q)}`;
const ownerIs = (col: SQL, q: Q) => (q.owners ? sql`and ${inArray(col, q.owners)}` : sql``);
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : null);
const rows = async <T>(s: SQL) => (await db.execute(s)).rows as T[];
const n = (v: unknown) => Number(v ?? 0);
const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : Math.round((s[m - 1]! + s[m]!) / 2);
};

/** Leads created in the period, and how far each got. */
async function leadCohort(q: Q) {
  return rows<{ source: string; total: number; contacted: number; visited: number; deals: number; booked: number; booked_value: number }>(sql`
    with l as (
      select id, source, status from lead
      where workspace_id = ${q.ws} and archived_at is null and ${inRange(sql`created_at`, q)} ${ownerIs(sql`owner_id`, q)}
    ), f as (
      select l.id, l.source,
        (l.status <> 'new' or exists (select 1 from lead_activity a where a.lead_id = l.id and a.type in ('call', 'note'))) as contacted,
        exists (select 1 from site_visit v where v.lead_id = l.id and v.status <> 'cancelled') as visited,
        exists (select 1 from deal d where d.lead_id = l.id) as dealt,
        (select sum(d.value) from deal d join pipeline_stage s on s.id = d.stage_id where d.lead_id = l.id and s.kind = 'won') as won_value,
        exists (select 1 from deal d join pipeline_stage s on s.id = d.stage_id where d.lead_id = l.id and s.kind = 'won') as booked
      from l
    )
    -- Each step counts leads that reached it or any later step, so the funnel only narrows.
    select source,
      count(*)::int as total,
      count(*) filter (where contacted or visited or dealt or booked)::int as contacted,
      count(*) filter (where visited or dealt or booked)::int as visited,
      count(*) filter (where dealt or booked)::int as deals,
      count(*) filter (where booked)::int as booked,
      coalesce(sum(won_value), 0)::bigint as booked_value
    from f group by source`);
}

function sumCohort(list: Awaited<ReturnType<typeof leadCohort>>) {
  return list.reduce(
    (a, r) => ({ total: a.total + n(r.total), contacted: a.contacted + n(r.contacted), visited: a.visited + n(r.visited), deals: a.deals + n(r.deals), booked: a.booked + n(r.booked), value: a.value + n(r.booked_value) }),
    { total: 0, contacted: 0, visited: 0, deals: 0, booked: 0, value: 0 },
  );
}

async function funnel(q: Q, p: Q): Promise<Report> {
  const [cur, prev] = [sumCohort(await leadCohort(q)), sumCohort(await leadCohort(p))];
  const steps = [
    ['leads', cur.total],
    ['contacted', cur.contacted],
    ['visited', cur.visited],
    ['deals', cur.deals],
    ['booked', cur.booked],
  ] as const;
  return {
    kpis: [
      { key: 'leads', value: cur.total, prev: prev.total, format: 'number' },
      { key: 'visitRate', value: pct(cur.visited, cur.total), prev: pct(prev.visited, prev.total), format: 'pct' },
      { key: 'bookRate', value: pct(cur.booked, cur.total), prev: pct(prev.booked, prev.total), format: 'pct' },
      { key: 'bookedValue', value: cur.value, prev: prev.value, format: 'inr' },
    ],
    chart: { type: 'funnel', format: 'number', items: steps.map(([label, value]) => ({ label, value })) },
    columns: [
      { key: 'step', format: 'text' },
      { key: 'count', format: 'number' },
      { key: 'ofLeads', format: 'pct' },
      { key: 'fromPrevious', format: 'pct' },
    ],
    rows: steps.map(([step, count], i) => ({ step, count, ofLeads: pct(count, cur.total), fromPrevious: i ? pct(count, steps[i - 1]![1]) : null })),
  };
}

async function sources(q: Q, p: Q): Promise<Report> {
  const [list, prevList] = [await leadCohort(q), await leadCohort(p)];
  const cur = sumCohort(list);
  const prev = sumCohort(prevList);
  const sorted = [...list].sort((a, b) => n(b.booked_value) - n(a.booked_value) || n(b.total) - n(a.total));
  const best = sorted.find((r) => n(r.total) >= 3 && n(r.booked) > 0);
  return {
    kpis: [
      { key: 'leads', value: cur.total, prev: prev.total, format: 'number' },
      { key: 'sourcesUsed', value: list.length, prev: prevList.length, format: 'number' },
      { key: 'bookRate', value: pct(cur.booked, cur.total), prev: pct(prev.booked, prev.total), format: 'pct' },
      { key: 'bookedValue', value: cur.value, prev: prev.value, format: 'inr' },
    ],
    chart: { type: 'bar', format: 'number', items: sorted.map((r) => ({ label: labelOf(leadOptions.sources, r.source), value: n(r.total), secondary: n(r.booked) })) },
    columns: [
      { key: 'source', format: 'text' },
      { key: 'leads', format: 'number' },
      { key: 'visited', format: 'number' },
      { key: 'deals', format: 'number' },
      { key: 'booked', format: 'number' },
      { key: 'bookRate', format: 'pct' },
      { key: 'bookedValue', format: 'inr' },
      { key: 'share', format: 'pct' },
    ],
    rows: sorted.map((r) => ({
      _link: `/app/leads?status=all&source=${r.source}`,
      source: labelOf(leadOptions.sources, r.source) + (best && best.source === r.source ? ' ★' : ''),
      leads: n(r.total),
      visited: n(r.visited),
      deals: n(r.deals),
      booked: n(r.booked),
      bookRate: pct(n(r.booked), n(r.total)),
      bookedValue: n(r.booked_value),
      share: pct(n(r.total), cur.total),
    })),
  };
}

async function teamRows(q: Q) {
  return rows<{ id: string; name: string; email: string; leads: number; calls: number; visits: number; deals: number; booked: number; booked_value: number; tasks_done: number; tasks_overdue: number }>(sql`
    select u.id, u.name, u.email,
      (select count(*) from lead l where l.workspace_id = ${q.ws} and l.archived_at is null and l.owner_id = u.id and ${inRange(sql`l.created_at`, q)})::int as leads,
      (select count(*) from lead_activity a where a.workspace_id = ${q.ws} and a.created_by = u.id and a.type = 'call' and ${inRange(sql`a.created_at`, q)})::int as calls,
      (select count(*) from site_visit v where v.workspace_id = ${q.ws} and v.assigned_to = u.id and v.status = 'completed' and ${inRange(sql`v.scheduled_at`, q)})::int as visits,
      (select count(*) from deal d where d.workspace_id = ${q.ws} and d.archived_at is null and d.owner_id = u.id and ${inRange(sql`d.created_at`, q)})::int as deals,
      (select count(*) from deal d join pipeline_stage s on s.id = d.stage_id where d.workspace_id = ${q.ws} and d.archived_at is null and d.owner_id = u.id and s.kind = 'won' and ${inRange(sql`d.closed_at`, q)})::int as booked,
      (select coalesce(sum(d.value), 0) from deal d join pipeline_stage s on s.id = d.stage_id where d.workspace_id = ${q.ws} and d.archived_at is null and d.owner_id = u.id and s.kind = 'won' and ${inRange(sql`d.closed_at`, q)})::bigint as booked_value,
      (select count(*) from task t where t.workspace_id = ${q.ws} and t.assigned_to = u.id and t.status = 'done' and ${inRange(sql`t.completed_at`, q)})::int as tasks_done,
      (select count(*) from task t where t.workspace_id = ${q.ws} and t.assigned_to = u.id and ${overdueTaskSql('t')})::int as tasks_overdue
    from membership m join "user" u on u.id = m.user_id
    where m.workspace_id = ${q.ws} and m.status = 'active' ${ownerIs(sql`u.id`, q)}
    order by u.name`);
}

async function team(q: Q, p: Q): Promise<Report> {
  const [list, prevList] = [await teamRows(q), await teamRows(p)];
  const tot = (l: typeof list, k: keyof (typeof list)[number]) => l.reduce((s, r) => s + n(r[k]), 0);
  const sorted = [...list].sort((a, b) => n(b.booked_value) - n(a.booked_value) || n(b.calls) - n(a.calls));
  return {
    kpis: [
      { key: 'calls', value: tot(list, 'calls'), prev: tot(prevList, 'calls'), format: 'number' },
      { key: 'visitsDone', value: tot(list, 'visits'), prev: tot(prevList, 'visits'), format: 'number' },
      { key: 'booked', value: tot(list, 'booked'), prev: tot(prevList, 'booked'), format: 'number' },
      { key: 'bookedValue', value: tot(list, 'booked_value'), prev: tot(prevList, 'booked_value'), format: 'inr' },
    ],
    chart: { type: 'bar', format: 'inr', items: sorted.map((r) => ({ label: r.name, value: n(r.booked_value) })) },
    columns: [
      { key: 'person', format: 'text' },
      { key: 'leads', format: 'number' },
      { key: 'calls', format: 'number' },
      { key: 'visitsDone', format: 'number' },
      { key: 'deals', format: 'number' },
      { key: 'booked', format: 'number' },
      { key: 'bookedValue', format: 'inr' },
      { key: 'tasksDone', format: 'number' },
      { key: 'tasksOverdue', format: 'number' },
    ],
    rows: sorted.map((r) => ({ _link: `/app/leads?status=all&owner=${r.id}`, person: sorted.filter((x) => x.name === r.name).length > 1 ? `${r.name} (${r.email})` : r.name, leads: n(r.leads), calls: n(r.calls), visitsDone: n(r.visits), deals: n(r.deals), booked: n(r.booked), bookedValue: n(r.booked_value), tasksDone: n(r.tasks_done), tasksOverdue: n(r.tasks_overdue) })),
  };
}

async function responseRows(q: Q) {
  return rows<{ owner_id: string | null; name: string | null; created_at: string; first_at: string | null }>(sql`
    select l.owner_id, u.name, l.created_at,
      ${firstResponseAtSql('l')} as first_at
    from lead l left join "user" u on u.id = l.owner_id
    where l.workspace_id = ${q.ws} and ${inRange(sql`l.created_at`, q)} ${ownerIs(sql`l.owner_id`, q)}`);
}

function responseStats(list: Awaited<ReturnType<typeof responseRows>>) {
  const mins = list.filter((r) => r.first_at).map((r) => Math.max(0, Math.round((Date.parse(r.first_at!) - Date.parse(r.created_at)) / 60_000)));
  return { total: list.length, median: median(mins), withinHour: pct(mins.filter((m) => m <= 60).length, list.length), notContacted: list.length - mins.length, mins };
}

async function response(q: Q, p: Q): Promise<Report> {
  const [list, prevList] = [await responseRows(q), await responseRows(p)];
  const cur = responseStats(list);
  const prev = responseStats(prevList);
  const byOwner = new Map<string, typeof list>();
  for (const r of list) byOwner.set(r.owner_id ?? '', [...(byOwner.get(r.owner_id ?? '') ?? []), r]);
  const buckets = [
    ['≤ 5 min', 0, 5],
    ['5–60 min', 6, 60],
    ['1–4 h', 61, 240],
    ['4–24 h', 241, 1440],
    ['> 1 day', 1441, Infinity],
  ] as const;
  return {
    kpis: [
      { key: 'medianResponse', value: cur.median, prev: prev.median, format: 'minutes', lowerIsBetter: true },
      { key: 'withinHour', value: cur.withinHour, prev: prev.withinHour, format: 'pct' },
      { key: 'notContacted', value: cur.notContacted, prev: prev.notContacted, format: 'number', lowerIsBetter: true },
      { key: 'leads', value: cur.total, prev: prev.total, format: 'number' },
    ],
    chart: { type: 'bar', format: 'number', items: buckets.map(([label, lo, hi]) => ({ label, value: cur.mins.filter((m) => m >= lo && m <= hi).length })) },
    columns: [
      { key: 'person', format: 'text' },
      { key: 'leads', format: 'number' },
      { key: 'medianResponse', format: 'minutes' },
      { key: 'withinHour', format: 'pct' },
      { key: 'notContacted', format: 'number' },
    ],
    rows: [...byOwner.entries()].map(([, l]) => {
      const s = responseStats(l);
      return { person: l[0]!.name ?? '—', leads: s.total, medianResponse: s.median, withinHour: s.withinHour, notContacted: s.notContacted };
    }),
  };
}

async function closedDeals(q: Q) {
  return rows<{ value: number | null; created_at: string; closed_at: string; lost_reason: string | null; kind: 'won' | 'lost'; owner_name: string | null }>(sql`
    select d.value, d.created_at, d.closed_at, d.lost_reason, s.kind, u.name as owner_name
    from deal d join pipeline_stage s on s.id = d.stage_id left join "user" u on u.id = d.owner_id
    where d.workspace_id = ${q.ws} and d.archived_at is null and s.kind in ('won', 'lost') and ${inRange(sql`d.closed_at`, q)}
      ${ownerIs(sql`d.owner_id`, q)} ${q.pipelineId ? sql`and d.pipeline_id = ${q.pipelineId}` : sql``}`);
}

function closedStats(list: Awaited<ReturnType<typeof closedDeals>>) {
  const won = list.filter((r) => r.kind === 'won');
  const value = won.reduce((s, r) => s + n(r.value), 0);
  const days = won.map((r) => Math.round((Date.parse(r.closed_at) - Date.parse(r.created_at)) / 86_400_000));
  return { won: won.length, lost: list.length - won.length, value, winRate: pct(won.length, list.length), avg: won.length ? Math.round(value / won.length) : null, days: median(days) };
}

async function winloss(q: Q, p: Q): Promise<Report> {
  const [list, prevList] = [await closedDeals(q), await closedDeals(p)];
  const cur = closedStats(list);
  const prev = closedStats(prevList);
  const reasons: Array<{ key: string; count: number }> = lostReasons.map((r) => ({ key: r.label as string, count: list.filter((d) => d.kind === 'lost' && d.lost_reason === r.key).length })).filter((r) => r.count);
  const unknown = list.filter((d) => d.kind === 'lost' && !d.lost_reason).length;
  if (unknown) reasons.push({ key: 'Not recorded', count: unknown });
  return {
    kpis: [
      { key: 'winRate', value: cur.winRate, prev: prev.winRate, format: 'pct' },
      { key: 'bookedValue', value: cur.value, prev: prev.value, format: 'inr' },
      { key: 'avgDeal', value: cur.avg, prev: prev.avg, format: 'inr' },
      { key: 'daysToBook', value: cur.days, prev: prev.days, format: 'days', lowerIsBetter: true },
    ],
    chart: { type: 'bar', format: 'number', items: reasons.sort((a, b) => b.count - a.count).map((r) => ({ label: r.key, value: r.count })) },
    columns: [
      { key: 'person', format: 'text' },
      { key: 'booked', format: 'number' },
      { key: 'lost', format: 'number' },
      { key: 'winRate', format: 'pct' },
      { key: 'bookedValue', format: 'inr' },
      { key: 'avgDeal', format: 'inr' },
    ],
    rows: [...new Set(list.map((d) => d.owner_name ?? '—'))].map((person) => {
      const s = closedStats(list.filter((d) => (d.owner_name ?? '—') === person));
      return { person, booked: s.won, lost: s.lost, winRate: s.winRate, bookedValue: s.value, avgDeal: s.avg };
    }),
  };
}

async function visitRows(q: Q) {
  return rows<{ status: string; name: string | null }>(sql`
    select v.status, u.name from site_visit v left join "user" u on u.id = v.assigned_to
    where v.workspace_id = ${q.ws} and ${inRange(sql`v.scheduled_at`, q)} ${ownerIs(sql`v.assigned_to`, q)}`);
}

async function visits(q: Q, p: Q): Promise<Report> {
  const [list, prevList] = [await visitRows(q), await visitRows(p)];
  const count = (l: typeof list, s?: string) => l.filter((v) => !s || v.status === s).length;
  const people = [...new Set(list.map((v) => v.name ?? '—'))];
  return {
    kpis: [
      { key: 'visitsScheduled', value: count(list), prev: count(prevList), format: 'number' },
      { key: 'visitsDone', value: count(list, 'completed'), prev: count(prevList, 'completed'), format: 'number' },
      { key: 'completionRate', value: pct(count(list, 'completed'), count(list) - count(list, 'scheduled')), prev: pct(count(prevList, 'completed'), count(prevList) - count(prevList, 'scheduled')), format: 'pct' },
      { key: 'noShows', value: count(list, 'no_show'), prev: count(prevList, 'no_show'), format: 'number', lowerIsBetter: true },
    ],
    chart: { type: 'bar', format: 'number', items: people.map((p) => ({ label: p, value: list.filter((v) => (v.name ?? '—') === p).length, secondary: list.filter((v) => (v.name ?? '—') === p && v.status === 'completed').length })) },
    columns: [
      { key: 'person', format: 'text' },
      { key: 'visitsScheduled', format: 'number' },
      { key: 'visitsDone', format: 'number' },
      { key: 'upcoming', format: 'number' },
      { key: 'cancelled', format: 'number' },
      { key: 'noShows', format: 'number' },
    ],
    rows: people.map((person) => {
      const l = list.filter((v) => (v.name ?? '—') === person);
      return { person, visitsScheduled: l.length, visitsDone: count(l, 'completed'), upcoming: count(l, 'scheduled') + count(l, 'checked_in'), cancelled: count(l, 'cancelled'), noShows: count(l, 'no_show') };
    }),
  };
}

async function received(q: Q) {
  const [r] = await rows<{ total: number }>(sql`
    select coalesce(sum(p.amount + p.tds + p.bank_charges), 0)::bigint as total from project_payment p join project pr on pr.id = p.project_id
    where pr.workspace_id = ${q.ws} and p.received_on between ${q.from}::date and ${q.to}::date ${ownerIs(sql`pr.manager_id`, q)}`);
  return n(r?.total);
}

async function collections(q: Q, p: Q): Promise<Report> {
  // What clients owe now: milestones that are due (booking advance, or their stage is done) less what
  // was paid, with payments applied to the schedule exactly as the project page does.
  const ms = await rows<{ id: string; project_id: string; number: number; name: string; client_name: string; due: number; is_due: boolean; due_on: string | null; position: number }>(sql`
    select m.id, pr.id as project_id, pr.number, pr.name, pr.client_name, m.position,
      round(pr.contract_value * m.percent / 100)::bigint as due,
      (m.stage_id is null or st.status = 'done') as is_due,
      coalesce(st.actual_end, pr.start_date, (pr.created_at at time zone 'Asia/Kolkata')::date)::text as due_on
    from project_milestone m
    join project pr on pr.id = m.project_id
    left join project_stage st on st.id = m.stage_id
    where pr.workspace_id = ${q.ws} and pr.status <> 'cancelled' and pr.contract_value is not null ${ownerIs(sql`pr.manager_id`, q)}
    order by pr.id, m.position`);
  const pays = await rows<{ project_id: string; milestone_id: string | null; amount: number }>(sql`
    select pay.project_id, pay.milestone_id, (pay.amount + pay.tds) as amount from project_payment pay join project pr on pr.id = pay.project_id
    where pr.workspace_id = ${q.ws} order by pay.received_on, pay.created_at`);
  const due = [...new Set(ms.map((m) => m.project_id))].flatMap((pid) =>
    allocate(
      ms.filter((m) => m.project_id === pid).map((m) => ({ ...m, due: n(m.due) })),
      pays.filter((x) => x.project_id === pid).map((x) => ({ milestoneId: x.milestone_id, amount: n(x.amount) })),
    )
      .filter((m) => m.is_due)
      .map((m) => ({ ...m, amount: m.due })),
  );
  const today = istToday();
  const age = (d: string | null) => (d ? Math.max(0, Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${d}T00:00:00Z`)) / 86_400_000)) : 0);
  const open = due.map((r) => ({ ...r, balance: Math.max(0, n(r.amount) - n(r.received)), days: age(r.due_on) })).filter((r) => r.balance > 0);
  const buckets = [
    ['0–30 days', 0, 30],
    ['31–60 days', 31, 60],
    ['61–90 days', 61, 90],
    ['Over 90 days', 91, Infinity],
  ] as const;
  const byProject = new Map<string, { id: string; project: string; client: string; balance: number; oldest: number; b: number[] }>();
  for (const r of open) {
    const cur = byProject.get(r.project_id) ?? { id: r.project_id, project: `P-${String(r.number).padStart(4, '0')} ${r.name}`, client: r.client_name, balance: 0, oldest: 0, b: [0, 0, 0, 0] };
    cur.balance += r.balance;
    cur.oldest = Math.max(cur.oldest, r.days);
    cur.b[buckets.findIndex(([, lo, hi]) => r.days >= lo && r.days <= hi)]! += r.balance;
    byProject.set(r.project_id, cur);
  }
  // Clients who paid more than the contract: the firm owes them a credit or refund.
  const credits = await rows<{ id: string; number: number; name: string; client_name: string; credit: number }>(sql`
    select pr.id, pr.number, pr.name, pr.client_name, (-f.balance)::bigint as credit
    from project pr join figures_project f on f.id = pr.id
    where pr.workspace_id = ${q.ws} and pr.status <> 'cancelled' and f.balance < 0 ${ownerIs(sql`pr.manager_id`, q)}`);
  const outstanding = open.reduce((s, r) => s + r.balance, 0);
  const over60 = open.filter((r) => r.days > 60).reduce((s, r) => s + r.balance, 0);
  return {
    kpis: [
      { key: 'received', value: await received(q), prev: await received(p), format: 'inr' },
      { key: 'outstanding', value: outstanding, format: 'inr', lowerIsBetter: true },
      { key: 'over60', value: over60, format: 'inr', lowerIsBetter: true },
      { key: 'projectsOwing', value: byProject.size, format: 'number', lowerIsBetter: true },
      { key: 'creditDue', value: credits.reduce((s, c) => s + n(c.credit), 0), format: 'inr', lowerIsBetter: true },
    ],
    chart: { type: 'bar', format: 'inr', items: buckets.map(([label, lo, hi]) => ({ label, value: open.filter((r) => r.days >= lo && r.days <= hi).reduce((s, r) => s + r.balance, 0) })) },
    columns: [
      { key: 'project', format: 'text' },
      { key: 'client', format: 'text' },
      { key: 'balance', format: 'inr' },
      { key: 'd0', format: 'inr' },
      { key: 'd31', format: 'inr' },
      { key: 'd61', format: 'inr' },
      { key: 'd91', format: 'inr' },
      { key: 'oldest', format: 'days' },
      { key: 'creditDue', format: 'inr' },
    ],
    rows: [
      ...[...byProject.values()]
        .sort((a, b) => b.oldest - a.oldest)
        .map((r) => ({ _link: `/app/projects/${r.id}`, project: r.project, client: r.client, balance: r.balance, d0: r.b[0]!, d31: r.b[1]!, d61: r.b[2]!, d91: r.b[3]!, oldest: r.oldest, creditDue: null })),
      ...credits.map((c) => ({ _link: `/app/projects/${c.id}`, project: `P-${String(c.number).padStart(4, '0')} ${c.name}`, client: c.client_name, balance: 0, d0: null, d31: null, d61: null, d91: null, oldest: null, creditDue: n(c.credit) })),
    ],
  };
}

async function margin(q: Q): Promise<Report> {
  // Projects active in the period (started before it ended, not finished before it began).
  // GST is not the firm's money, so margin compares values before GST: the accepted quotation's
  // taxable share of the contract (18% assumed when there is no quotation), and purchases before GST.
  const list = await rows<{ id: string; number: number; name: string; contract: number | null; before_gst: number | null; received: number; purchases: number; labour: number; expenses: number; stock: number; po_count: number; margin: number | null; margin_pct: number | null }>(sql`
    select pr.id, pr.number, pr.name, f.contract::float as contract, f.contract_before_gst::float as before_gst, f.received::float as received,
      f.purchases::float as purchases, f.labour::float as labour, f.site_expenses::float as expenses, f.warehouse_stock::float as stock, f.purchase_orders as po_count, f.margin::float as margin, f.margin_pct::float as margin_pct
    from project pr join figures_project f on f.id = pr.id
    where pr.workspace_id = ${q.ws} and pr.status <> 'cancelled'
      and (pr.created_at at time zone 'Asia/Kolkata')::date <= ${q.to}::date
      and (pr.completed_on is null or pr.completed_on >= ${q.from}::date) ${ownerIs(sql`pr.manager_id`, q)}
    order by pr.number desc`);
  const data = list.map((r) => {
    // Every figure comes from figures_project, the one source the project page and Home also read.
    const contract = r.contract == null ? null : n(r.contract);
    const beforeGst = r.before_gst == null ? null : n(r.before_gst);
    const purchases = Math.round(n(r.purchases));
    // Costs: orders placed, labour on site, site expenses and warehouse stock, all before GST, as the project page counts them.
    const costs = Math.round(n(r.purchases) + n(r.labour) + n(r.expenses) + n(r.stock));
    const balance = contract == null ? null : contract - n(r.received);
    return {
      id: r.id,
      project: `P-${String(r.number).padStart(4, '0')} ${r.name}`,
      contract,
      beforeGst,
      received: n(r.received),
      purchases,
      labour: Math.round(n(r.labour)),
      costs,
      hasPurchases: r.margin != null,
      margin: r.margin == null ? null : n(r.margin),
      marginPct: r.margin_pct == null ? null : n(r.margin_pct),
      balance,
    };
  });
  const withPo = data.filter((r) => r.hasPurchases && r.beforeGst);
  const sum = (l: typeof data, k: 'beforeGst' | 'purchases' | 'costs') => l.reduce((s, r) => s + (r[k] ?? 0), 0);
  return {
    kpis: [
      { key: 'contractBeforeGst', value: sum(data, 'beforeGst'), format: 'inr' },
      { key: 'costs', value: sum(data, 'costs'), format: 'inr', lowerIsBetter: true },
      { key: 'materialMargin', value: withPo.length ? sum(withPo, 'beforeGst') - sum(withPo, 'costs') : null, format: 'inr' },
      { key: 'marginPct', value: withPo.length ? pct(sum(withPo, 'beforeGst') - sum(withPo, 'costs'), sum(withPo, 'beforeGst')) : null, format: 'pct' },
    ],
    chart: { type: 'bar', format: 'inr', items: data.filter((r) => r.beforeGst).slice(0, 12).map((r) => ({ label: r.project, value: r.beforeGst!, secondary: r.costs })) },
    columns: [
      { key: 'project', format: 'text' },
      { key: 'contractValue', format: 'inr' },
      { key: 'contractBeforeGst', format: 'inr' },
      { key: 'purchases', format: 'inr' },
      { key: 'labour', format: 'inr' },
      { key: 'costs', format: 'inr' },
      { key: 'materialMargin', format: 'text' },
      { key: 'marginPct', format: 'text' },
      { key: 'received', format: 'inr' },
      { key: 'balanceDue', format: 'text' },
    ],
    rows: data.map((r) => ({
      _link: `/app/projects/${r.id}`,
      project: r.project,
      contractValue: r.contract,
      contractBeforeGst: r.beforeGst,
      purchases: r.purchases,
      labour: r.labour,
      costs: r.costs,
      materialMargin: r.margin == null ? (r.contract == null ? '—' : 'No costs yet') : inrText(r.margin),
      marginPct: r.marginPct == null ? '—' : `${r.marginPct}%`,
      received: r.received,
      balanceDue: r.balance == null ? '—' : r.balance < 0 ? `Overpaid ${inrText(-r.balance)}` : inrText(r.balance),
    })),
  };
}

const inrText = (v: number) => `₹${Math.round(v).toLocaleString('en-IN')}`;

/**
 * Sales forecast (HubSpot's and Pipedrive's forecast): open deals by the month they are expected to close, at full value
 * and weighted by their stage's win chance, next to what was booked in the period.
 */
async function forecast(q: Q): Promise<Report> {
  const open = await rows<{ month: string | null; deals: number; value: number; weighted: number; commit: number }>(sql`
    select to_char(date_trunc('month', d.expected_close_date), 'YYYY-MM') as month, count(*)::int as deals, coalesce(sum(d.value), 0)::float as value,
      coalesce(sum(d.value * (case when pl.probability_enabled then s.probability else 100 end) / 100.0), 0)::float as weighted,
      coalesce(sum(d.value) filter (where s.probability >= 70), 0)::float as commit
    from deal d join pipeline_stage s on s.id = d.stage_id join pipeline pl on pl.id = s.pipeline_id
    where d.workspace_id = ${q.ws} and d.archived_at is null and s.kind = 'open' ${ownerIs(sql`d.owner_id`, q)}
      and (d.expected_close_date is null or d.expected_close_date between ${q.from}::date and ${q.to}::date)
    group by 1 order by 1 nulls last`);
  const [won] = await rows<{ deals: number; value: number }>(sql`
    select count(*)::int as deals, coalesce(sum(d.value), 0)::float as value
    from deal d join pipeline_stage s on s.id = d.stage_id
    where d.workspace_id = ${q.ws} and d.archived_at is null and s.kind = 'won' and ${inRange(sql`d.closed_at`, q)} ${ownerIs(sql`d.owner_id`, q)}`);
  const dated = open.filter((r) => r.month);
  const undated = open.find((r) => !r.month);
  const tot = (k: 'value' | 'weighted' | 'commit' | 'deals') => dated.reduce((s, r) => s + n(r[k]), 0);
  const monthName = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' });
  return {
    kpis: [
      { key: 'bookedValue', value: n(won?.value), format: 'inr' },
      { key: 'weighted', value: Math.round(tot('weighted')), format: 'inr' },
      { key: 'commit', value: Math.round(tot('commit')), format: 'inr' },
      // The whole open pipeline in view, with or without a close date; the forecast columns count dated deals only.
      { key: 'openValue', value: Math.round(tot('value') + n(undated?.value)), format: 'inr' },
      { key: 'noCloseDate', value: n(undated?.deals), format: 'number', lowerIsBetter: true },
    ],
    chart: { type: 'bar', format: 'inr', items: dated.map((r) => ({ label: monthName(r.month!), value: Math.round(n(r.weighted)), secondary: Math.round(n(r.value)) })) },
    columns: [
      { key: 'month', format: 'text' },
      { key: 'deals', format: 'number' },
      { key: 'openValue', format: 'inr' },
      { key: 'weighted', format: 'inr' },
      { key: 'commit', format: 'inr' },
    ],
    rows: [
      ...dated.map((r) => ({ _link: '/app/pipeline?view=list', month: monthName(r.month!), deals: n(r.deals), openValue: Math.round(n(r.value)), weighted: Math.round(n(r.weighted)), commit: Math.round(n(r.commit)) })),
      ...(undated ? [{ _link: '/app/pipeline?view=list', month: 'No close date', deals: n(undated.deals), openValue: Math.round(n(undated.value)), weighted: Math.round(n(undated.weighted)), commit: Math.round(n(undated.commit)) }] : []),
    ],
  };
}

/** Cost per lead and return by source: ad and portal spend entered per month against the leads and bookings it brought. */
async function acquisition(q: Q, p: Q): Promise<Report> {
  const spendOf = async (x: Q) =>
    rows<{ source: string; amount: number }>(sql`
      select source, coalesce(sum(amount), 0)::float as amount from marketing_spend
      where workspace_id = ${x.ws} and month >= date_trunc('month', ${x.from}::date) and month <= ${x.to}::date group by source`);
  const [list, prevList, spend, prevSpend] = [await leadCohort(q), await leadCohort(p), await spendOf(q), await spendOf(p)];
  const sources = [...new Set([...list.map((r) => r.source), ...spend.map((r) => r.source)])];
  const data = sources.map((source) => {
    const c = list.find((r) => r.source === source);
    const sp = n(spend.find((r) => r.source === source)?.amount);
    const leads = n(c?.total);
    const booked = n(c?.booked);
    const value = n(c?.booked_value);
    return { source, leads, spend: sp, cpl: sp && leads ? Math.round(sp / leads) : null, booked, cpb: sp && booked ? Math.round(sp / booked) : null, value, roi: sp ? Math.round((value / sp) * 10) / 10 : null };
  });
  const sum = (l: Array<{ amount?: number }>) => l.reduce((s, r) => s + n(r.amount), 0);
  const totSpend = sum(spend);
  const prevTotSpend = sum(prevSpend);
  const totLeads = list.reduce((s, r) => s + n(r.total), 0);
  const prevLeads = prevList.reduce((s, r) => s + n(r.total), 0);
  const paidLeads = data.filter((r) => r.spend > 0).reduce((s, r) => s + r.leads, 0);
  const prevPaidLeads = prevList.filter((r) => prevSpend.some((x) => x.source === r.source && n(x.amount) > 0)).reduce((s, r) => s + n(r.total), 0);
  const bookedPaid = data.filter((r) => r.spend > 0).reduce((s, r) => s + r.value, 0);
  return {
    kpis: [
      { key: 'spend', value: totSpend, prev: prevTotSpend, format: 'inr', lowerIsBetter: true },
      { key: 'costPerLead', value: totSpend && paidLeads ? Math.round(totSpend / paidLeads) : null, prev: prevTotSpend && prevPaidLeads ? Math.round(prevTotSpend / prevPaidLeads) : null, format: 'inr', lowerIsBetter: true },
      { key: 'leads', value: totLeads, prev: prevLeads, format: 'number' },
      { key: 'returnOnSpend', value: totSpend ? Math.round((bookedPaid / totSpend) * 10) / 10 : null, format: 'number' },
    ],
    chart: { type: 'bar', format: 'inr', items: data.filter((r) => r.cpl != null).map((r) => ({ label: labelOf(leadOptions.sources, r.source), value: r.cpl! })) },
    columns: [
      { key: 'source', format: 'text' },
      { key: 'spend', format: 'inr' },
      { key: 'leads', format: 'number' },
      { key: 'costPerLead', format: 'inr' },
      { key: 'booked', format: 'number' },
      { key: 'costPerBooking', format: 'inr' },
      { key: 'bookedValue', format: 'inr' },
      { key: 'returnOnSpend', format: 'number' },
    ],
    rows: data
      .sort((a, b) => b.spend - a.spend || b.leads - a.leads)
      .map((r) => ({ _link: `/app/leads?status=all&source=${r.source}`, sourceKey: r.source, source: labelOf(leadOptions.sources, r.source), spend: r.spend, leads: r.leads, costPerLead: r.cpl, booked: r.booked, costPerBooking: r.cpb, bookedValue: r.value, returnOnSpend: r.roi })),
  };
}

export async function build(key: ReportKey, ctx: WorkspaceContext, q: Q, p: Q): Promise<Report> {
  switch (key) {
    case 'forecast':
      return forecast(q);
    case 'acquisition':
      if (!ctx.permissions.has('costs.view')) throw forbidden('Your role cannot see marketing spend.');
      return acquisition(q, p);
    case 'funnel':
      return funnel(q, p);
    case 'sources':
      return sources(q, p);
    case 'team':
      return team(q, p);
    case 'response':
      return response(q, p);
    case 'winloss':
      return winloss(q, p);
    case 'visits':
      return visits(q, p);
    case 'collections':
      if (!ctx.permissions.has('costs.view')) throw forbidden('Your role cannot see client payments.');
      return collections(q, p);
    case 'margin':
      if (!ctx.permissions.has('costs.view')) throw forbidden('Your role cannot see cost prices and margins.');
      return margin(q);
  }
}

/** Whose work a report covers. People who don't see every record get their own and that of the people under them. */
export function ownersFor(ctx: WorkspaceContext, owner?: string): string[] | undefined {
  const asked = peopleFor(ctx, owner);
  const seen = visiblePeople(ctx);
  if (!seen) return asked;
  const both = asked?.filter((id) => seen.includes(id));
  return both?.length ? both : seen;
}

export async function reportRoutes(app: FastifyInstance) {
  // ---------- Report builder ----------
  const range = z.object({ from: z.iso.date(), to: z.iso.date(), owner: z.string().optional() }).refine((r) => r.from <= r.to, 'The start date is after the end date.');

  app.get('/api/report-builder', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'reports.view');
    const saved = await db.select().from(savedReport).where(eq(savedReport.workspaceId, ctx.workspace.id)).orderBy(asc(savedReport.name));
    return { catalogue: builderCatalogue(ctx), saved };
  });

  app.post('/api/report-builder/preview', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'reports.view');
    const b = z.object({ config: builderConfig, from: z.iso.date(), to: z.iso.date(), owner: z.string().optional() }).parse(request.body);
    return runBuilt(ctx, b.config, { from: b.from, to: b.to, owners: ownersFor(ctx, b.owner) });
  });

  app.post('/api/saved-reports', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'reports.view');
    const b = z.object({ name: z.string().trim().min(1, 'Name the report.').max(80), config: builderConfig }).parse(request.body);
    const [row] = await db.insert(savedReport).values({ workspaceId: ctx.workspace.id, name: b.name, config: b.config, createdBy: ctx.user.id }).returning();
    return reply.code(201).send({ report: row });
  });

  app.delete<{ Params: { id: string } }>('/api/saved-reports/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'reports.view');
    const id = z.uuid().safeParse(request.params.id);
    if (!id.success) throw notFound('Report');
    const [row] = await db.select().from(savedReport).where(and(eq(savedReport.id, id.data), eq(savedReport.workspaceId, ctx.workspace.id)));
    if (!row) throw notFound('Report');
    // The person who made it or an owner removes it.
    if (row.createdBy !== ctx.user.id && ctx.role.key !== 'owner') throw forbidden('Only the person who made this report, or an owner, can delete it.');
    await db.delete(savedReport).where(eq(savedReport.id, row.id));
    return { ok: true };
  });

  app.get<{ Params: { id: string } }>('/api/reports/custom/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'reports.view');
    const id = z.uuid().safeParse(request.params.id);
    if (!id.success) throw notFound('Report');
    const [row] = await db.select().from(savedReport).where(and(eq(savedReport.id, id.data), eq(savedReport.workspaceId, ctx.workspace.id)));
    if (!row) throw notFound('Report');
    const r = range.parse(request.query);
    const config = builderConfig.parse(row.config);
    return { key: `custom:${row.id}`, name: row.name, range: { from: r.from, to: r.to }, ...(await runBuilt(ctx, config, { from: r.from, to: r.to, owners: ownersFor(ctx, r.owner) })) };
  });

  /** Marketing spend by month and source (entered by the owner or from the ad accounts). */
  app.get('/api/marketing-spend', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'reports.view');
    if (!ctx.permissions.has('costs.view')) throw forbidden('Your role cannot see marketing spend.');
    const { month } = z.object({ month: z.string().regex(/^\d{4}-\d{2}$/) }).parse(request.query);
    const list = await rows<{ source: string; amount: number; note: string | null }>(sql`select source, amount::float as amount, note from marketing_spend where workspace_id = ${ctx.workspace.id} and month = ${`${month}-01`}::date order by source`);
    return { month, spend: list, sources: leadOptions.sources };
  });

  app.put('/api/marketing-spend', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const b = z
      .object({ month: z.string().regex(/^\d{4}-\d{2}$/, 'Choose the month.'), items: z.array(z.object({ source: z.enum(leadOptions.sources.map((x) => x.key) as [string, ...string[]]), amount: z.number().min(0).max(1_000_000_000), note: z.string().trim().max(200).nullish() })).max(60) })
      .parse(request.body);
    const month = `${b.month}-01`;
    await db.transaction(async (tx) => {
      for (const it of b.items) {
        if (!it.amount) {
          await tx.execute(sql`delete from marketing_spend where workspace_id = ${ctx.workspace.id} and month = ${month}::date and source = ${it.source}`);
          continue;
        }
        await tx.execute(sql`insert into marketing_spend (workspace_id, month, source, amount, note, updated_by) values (${ctx.workspace.id}, ${month}::date, ${it.source}, ${it.amount}, ${it.note ?? null}, ${ctx.user.id})
          on conflict (workspace_id, month, source) do update set amount = excluded.amount, note = excluded.note, updated_by = excluded.updated_by, updated_at = now()`);
      }
    });
    return { ok: true };
  });

  app.get<{ Params: { key: string } }>('/api/reports/:key', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'reports.view');
    const key = z.enum(reportKeys).parse(request.params.key);
    const parsed = query.parse(request.query);
    if (parsed.from > parsed.to) throw badRequest('The start date is after the end date.');
    const days = Math.round((Date.parse(parsed.to) - Date.parse(parsed.from)) / 86_400_000) + 1;
    if (days > 3700) throw badRequest('Choose a range of up to 10 years.');
    const q: Q = { ...parsed, owners: ownersFor(ctx, parsed.owner), ws: ctx.workspace.id };
    const prevTo = addDays(parsed.from, -1);
    const p: Q = { ...q, from: addDays(prevTo, -(days - 1)), to: prevTo };
    const report = await build(key, ctx, q, p);
    return { key, range: { from: q.from, to: q.to }, previous: { from: p.from, to: p.to }, ...report };
  });
}
