import { inArray, sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/client.js';
import { leadPriorities, leadSources, leadStatuses, propertyTypes, configurations } from '../modules/lead-options.js';
import type { WorkspaceContext } from './context.js';
import { forbidden } from './errors.js';

/**
 * The report builder (HubSpot's custom report builder, narrowed to what a design firm asks): one kind of record, one
 * measure (how many, or the sum of a money field), grouped by one field or by month. Every field is from a fixed list
 * here, so nothing typed by a person reaches the SQL.
 */

type Labels = ReadonlyArray<{ key: string; label: string }>;
interface Group {
  label: string;
  /** SQL giving the group's key for each row. */
  expr: SQL;
  /** Turns keys into words; without it the key is shown as it is. */
  labels?: Labels;
}
interface Source {
  label: string;
  permission: string;
  /** The rows, with "r" as the main table; must select from the firm only. */
  from: (ws: string) => SQL;
  date: SQL;
  owner: SQL;
  measures: Record<string, { label: string; expr: SQL; money: boolean; costs?: boolean }>;
  groups: Record<string, Group>;
}

const month = (col: SQL): Group => ({ label: 'Month', expr: sql`to_char(${col} at time zone 'Asia/Kolkata', 'YYYY-MM')` });
const person = (col: SQL): Group => ({ label: 'Person', expr: sql`(select name from "user" u where u.id = ${col})` });
const branchOf: Group = { label: 'Branch', expr: sql`(select b.name from branch b where b.id = r.branch_id)` };
const count = { label: 'How many', expr: sql`count(*)`, money: false };

export const sources: Record<string, Source> = {
  lead: {
    label: 'Leads',
    permission: 'leads.view',
    from: (ws) => sql`lead r where r.workspace_id = ${ws} and r.archived_at is null`,
    date: sql`r.created_at`,
    owner: sql`r.owner_id`,
    measures: { count },
    groups: {
      source: { label: 'Source', expr: sql`r.source`, labels: leadSources },
      campaign: { label: 'Campaign', expr: sql`coalesce(nullif(r.campaign, ''), nullif(r.utm_campaign, ''))` },
      adName: { label: 'Ad', expr: sql`r.ad_name` },
      status: { label: 'Stage', expr: sql`case when r.status = 'qualified' then 'contacted' when r.status = 'converted' then coalesce((select s.name from deal d join pipeline_stage s on s.id = d.stage_id where d.lead_id = r.id limit 1), 'converted') else r.status end`, labels: leadStatuses },
      priority: { label: 'Priority', expr: sql`r.priority`, labels: leadPriorities },
      city: { label: 'City', expr: sql`initcap(r.city)` },
      propertyType: { label: 'Property type', expr: sql`r.property_type`, labels: propertyTypes },
      configuration: { label: 'Configuration', expr: sql`r.configuration`, labels: configurations },
      owner: person(sql`r.owner_id`),
      branch: branchOf,
      month: month(sql`r.created_at`),
    },
  },
  deal: {
    label: 'Leads in pipeline',
    permission: 'deals.view',
    from: (ws) => sql`deal r join pipeline_stage s on s.id = r.stage_id join pipeline pl on pl.id = s.pipeline_id where r.workspace_id = ${ws} and r.archived_at is null`,
    date: sql`r.created_at`,
    owner: sql`r.owner_id`,
    measures: { count, value: { label: 'Value', expr: sql`coalesce(sum(r.value), 0)`, money: true } },
    groups: {
      stage: { label: 'Stage', expr: sql`s.name` },
      pipeline: { label: 'Pipeline', expr: sql`pl.name` },
      outcome: { label: 'Open, won or lost', expr: sql`s.kind`, labels: [{ key: 'open', label: 'Open' }, { key: 'won', label: 'Won' }, { key: 'lost', label: 'Lost' }] },
      source: { label: 'Lead source', expr: sql`(select l.source from lead l where l.id = r.lead_id)`, labels: leadSources },
      campaign: { label: 'Campaign', expr: sql`(select coalesce(nullif(l.campaign, ''), nullif(l.utm_campaign, '')) from lead l where l.id = r.lead_id)` },
      lostReason: { label: 'Lost reason', expr: sql`r.lost_reason` },
      owner: person(sql`r.owner_id`),
      branch: branchOf,
      month: month(sql`r.created_at`),
      closeMonth: { label: 'Expected close month', expr: sql`to_char(r.expected_close_date, 'YYYY-MM')` },
    },
  },
  project: {
    label: 'Projects',
    permission: 'projects.view',
    from: (ws) => sql`project r join figures_project f on f.id = r.id where r.workspace_id = ${ws}`,
    date: sql`r.created_at`,
    owner: sql`r.manager_id`,
    measures: {
      count,
      contract: { label: 'Contract value', expr: sql`coalesce(sum(f.contract), 0)`, money: true, costs: true },
      received: { label: 'Received', expr: sql`coalesce(sum(f.received), 0)`, money: true, costs: true },
      margin: { label: 'Margin', expr: sql`coalesce(sum(f.margin), 0)`, money: true, costs: true },
    },
    groups: {
      status: { label: 'Status', expr: sql`r.status`, labels: [{ key: 'planning', label: 'Planning' }, { key: 'in_progress', label: 'In progress' }, { key: 'on_hold', label: 'On hold' }, { key: 'completed', label: 'Completed' }, { key: 'cancelled', label: 'Cancelled' }] },
      manager: person(sql`r.manager_id`),
      branch: branchOf,
      month: month(sql`r.created_at`),
    },
  },
  invoice: {
    label: 'Invoices',
    permission: 'invoices.view',
    from: (ws) => sql`invoice r where r.workspace_id = ${ws} and r.kind in ('tax', 'retainer', 'debit_note') and r.status not in ('draft', 'void')`,
    date: sql`r.invoice_date::timestamp`,
    owner: sql`r.created_by`,
    measures: {
      count,
      total: { label: 'Invoice total', expr: sql`coalesce(sum(r.total), 0)`, money: true },
      taxable: { label: 'Before GST', expr: sql`coalesce(sum(r.taxable), 0)`, money: true },
    },
    groups: {
      status: { label: 'Status', expr: sql`r.status`, labels: [{ key: 'issued', label: 'Unpaid' }, { key: 'partly_paid', label: 'Part paid' }, { key: 'paid', label: 'Paid' }, { key: 'written_off', label: 'Written off' }, { key: 'pending_approval', label: 'Pending approval' }] },
      client: { label: 'Client', expr: sql`r.client_name` },
      branch: branchOf,
      month: { label: 'Month', expr: sql`to_char(r.invoice_date, 'YYYY-MM')` },
    },
  },
  task: {
    label: 'Tasks',
    permission: 'tasks.view',
    from: (ws) => sql`task r where r.workspace_id = ${ws}`,
    date: sql`r.created_at`,
    owner: sql`r.assigned_to`,
    measures: { count },
    groups: {
      status: { label: 'Open or done', expr: sql`r.status`, labels: [{ key: 'open', label: 'Open' }, { key: 'done', label: 'Done' }] },
      priority: { label: 'Priority', expr: sql`r.priority` },
      assignee: person(sql`r.assigned_to`),
      project: { label: 'Project', expr: sql`(select p.name from project p where p.id = r.project_id)` },
      month: month(sql`r.created_at`),
    },
  },
  visit: {
    label: 'Site visits',
    permission: 'site_visits.view',
    from: (ws) => sql`site_visit r where r.workspace_id = ${ws}`,
    date: sql`r.scheduled_at`,
    owner: sql`r.assigned_to`,
    measures: { count },
    groups: {
      status: { label: 'Status', expr: sql`r.status`, labels: [{ key: 'scheduled', label: 'Scheduled' }, { key: 'checked_in', label: 'On site' }, { key: 'completed', label: 'Done' }, { key: 'cancelled', label: 'Cancelled' }, { key: 'no_show', label: 'No-show' }] },
      purpose: { label: 'Purpose', expr: sql`r.purpose` },
      assignee: person(sql`r.assigned_to`),
      month: month(sql`r.scheduled_at`),
    },
  },
};

export const builderConfig = z
  .object({
    source: z.enum(Object.keys(sources) as [string, ...string[]]),
    measure: z.string().max(40),
    groupBy: z.string().max(40),
    chart: z.enum(['bar', 'table']).default('bar'),
  })
  .refine((c) => Boolean(sources[c.source]!.measures[c.measure]), { message: 'Choose what to measure.', path: ['measure'] })
  .refine((c) => Boolean(sources[c.source]!.groups[c.groupBy]), { message: 'Choose what to group by.', path: ['groupBy'] });
export type BuilderConfig = z.infer<typeof builderConfig>;

/** What the builder offers, for the app's pickers (only what the person may see). */
export function builderCatalogue(ctx: WorkspaceContext) {
  return Object.entries(sources)
    .filter(([, s]) => ctx.permissions.has(s.permission as never))
    .map(([key, s]) => ({
      key,
      label: s.label,
      measures: Object.entries(s.measures)
        .filter(([, m]) => !m.costs || ctx.permissions.has('costs.view'))
        .map(([k, m]) => ({ key: k, label: m.label })),
      groups: Object.entries(s.groups).map(([k, g]) => ({ key: k, label: g.label })),
    }));
}

const monthLabel = (k: string) => (/^\d{4}-\d{2}$/.test(k) ? new Date(`${k}-01T00:00:00Z`).toLocaleDateString('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' }) : k);

/** Run a built report for the period: rows grouped and measured, in the same shape as the built-in reports. */
export async function runBuilt(ctx: WorkspaceContext, c: BuilderConfig, range: { from: string; to: string; owners?: string[] }) {
  const s = sources[c.source]!;
  if (!ctx.permissions.has(s.permission as never)) throw forbidden('Your role cannot see these records.');
  const m = s.measures[c.measure]!;
  if (m.costs && !ctx.permissions.has('costs.view')) throw forbidden('Your role cannot see these figures.');
  const g = s.groups[c.groupBy]!;
  const start = sql`((${range.from})::date)::timestamp at time zone 'Asia/Kolkata'`;
  const end = sql`((${range.to})::date + 1)::timestamp at time zone 'Asia/Kolkata'`;
  const owner = range.owners ? sql` and ${inArray(s.owner, range.owners)}` : sql``;
  const result = await db.execute(sql`select ${g.expr} as k, (${m.expr})::float as v from ${s.from(ctx.workspace.id)} and ${s.date} >= ${start} and ${s.date} < ${end}${owner} group by 1 order by ${c.groupBy === 'month' || c.groupBy === 'closeMonth' ? sql`1` : sql`2 desc`} limit 100`);
  const list = (result.rows as Array<{ k: string | null; v: number }>).map((r) => {
    const key = r.k == null || r.k === '' ? null : String(r.k);
    const label = key == null ? 'Not set' : (g.labels?.find((x) => x.key === key)?.label ?? monthLabel(key));
    return { label, value: Math.round(Number(r.v) * 100) / 100 };
  });
  const total = list.reduce((sum, r) => sum + r.value, 0);
  const format = m.money ? 'inr' : 'number';
  return {
    kpis: [{ key: 'total', label: m.label, value: Math.round(total * 100) / 100, format }],
    chart: c.chart === 'bar' ? { type: 'bar' as const, format, items: list.slice(0, 24) } : undefined,
    columns: [
      { key: 'group', label: g.label, format: 'text' },
      { key: 'value', label: m.label, format },
      { key: 'share', label: 'Share', format: 'pct' },
    ],
    rows: list.map((r) => ({ group: r.label, value: r.value, share: total ? Math.round((r.value / total) * 1000) / 10 : null })),
  };
}
