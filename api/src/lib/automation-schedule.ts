// Starts automations whose date has come: days before, on or after a date field, or after a deal entered a stage.
import { and, eq, sql, type SQL } from 'drizzle-orm';
import type { FastifyBaseLogger } from 'fastify';
import { db } from '../db/client.js';
import { automation, customField, type AutomationObject } from '../db/schema/index.js';
import { mayRun, startRun, stopCutOffRuns } from './automation.js';
import { dueDay, indiaDay, type DateRule } from './automation-dates.js';
import { now } from './clock.js';
import { holds, valueOf } from './conditions.js';
import { rowOf } from './validation.js';

/** Built-in dates an automation can start from, and their columns. */
export const dateFields: Record<AutomationObject, Record<string, string>> = {
  lead: { possessionDate: 'possession_date', nextFollowUpAt: 'next_follow_up_at', reengageOn: 'reengage_on', createdAt: 'created_at' },
  deal: { expectedCloseDate: 'expected_close_date', bookedOn: 'booked_on', revisitOn: 'revisit_on', closedAt: 'closed_at', createdAt: 'created_at' },
  contact: { createdAt: 'created_at' },
  project: { startDate: 'start_date', targetDate: 'target_date', completedOn: 'completed_on', createdAt: 'created_at' },
  task: { dueAt: 'due_at', createdAt: 'created_at' },
};
/** The most records one automation starts in one go. The rest follow in the next. */
const BATCH = 200;
const DAY = 86_400_000;

export async function isDateField(workspaceId: string, object: AutomationObject, field: string) {
  if (!field.startsWith('custom.')) return field in dateFields[object];
  const [f] = await db.select({ type: customField.type }).from(customField).where(and(eq(customField.workspaceId, workspaceId), eq(customField.object, object), eq(customField.key, field.slice(7))));
  return f?.type === 'date';
}

type Automation = typeof automation.$inferSelect;

async function startDue(a: Automation, at: Date): Promise<number> {
  const t = a.trigger;
  if (t.type !== 'date' && t.type !== 'in_stage') return 0;
  const rule: DateRule = { days: t.days, time: t.time, yearly: t.type === 'date' && t.yearly };
  const field = t.type === 'date' ? t.field : 'stageChangedAt';
  const column = t.type === 'in_stage' ? 'stage_changed_at' : dateFields[a.object][field];
  if (!column && !field.startsWith('custom.')) return 0;
  // Only records whose day can be due now are read; dueDay then decides to the minute.
  const near = [-2, -1, 0, 1].map((d) => indiaDay(new Date(at.getTime() - (rule.days - d) * DAY))!);
  const value = column ? sql`${sql.identifier(column)}` : sql`custom->>${field.slice(7)}`;
  const day = column?.endsWith('_at') ? sql`to_char(${value} at time zone 'Asia/Kolkata', 'YYYY-MM-DD')` : sql`left((${value})::text, 10)`;
  const list = (xs: string[]) => sql.join(xs.map((x) => sql`${x}`), sql`, `);
  const monthDays = near.map((d) => d.slice(5));
  const where: SQL[] = [sql`workspace_id = ${a.workspaceId}`, rule.yearly ? sql`substr(${day}, 6) in (${list(monthDays.includes('02-28') ? [...monthDays, '02-29'] : monthDays)})` : sql`${day} in (${list(near)})`];
  if (a.object !== 'task') where.push(sql`archived_at is null`);
  if (a.object === 'lead') where.push(sql`not is_test`);
  if (t.type === 'in_stage') where.push(sql`stage_id = ${t.stageId}`);
  const rows = (await db.execute(sql`select r.id from ${sql.identifier(a.object)} r where ${sql.join(where, sql` and `)}
    and not exists (select 1 from automation_run x where x.automation_id = ${a.id} and x.record_id = r.id and ${rule.yearly ? sql`x.key in (${list(near.map((d) => `${field}:${d}`))})` : sql`x.key = ${`${field}:`} || ${day}`})
    order by r.id`)).rows as Array<{ id: string }>;
  let started = 0;
  for (const { id } of rows) {
    const record = await rowOf(a.object, id);
    if (!record) continue;
    const due = dueDay(valueOf(record, field), rule, a.activeSince, at);
    if (!due || !a.conditions.every((c) => holds(c, record))) continue;
    if (await startRun(a, record, { key: `${field}:${due}`, wait: true })) started++;
    if (started >= BATCH) break;
  }
  return started;
}

let busy = false;
/** One round. Returns how many runs it started. */
export async function runDateAutomations(at = now(), log?: FastifyBaseLogger): Promise<number> {
  if (busy) return 0;
  busy = true;
  let started = 0;
  try {
    await stopCutOffRuns(at);
    const list = await db.select().from(automation).where(and(eq(automation.enabled, true), sql`${automation.trigger}->>'type' in ('date', 'in_stage')`));
    const allowed = new Map<string, boolean>();
    for (const a of list) {
      if (!allowed.has(a.workspaceId)) allowed.set(a.workspaceId, await mayRun(a.workspaceId));
      if (!allowed.get(a.workspaceId)) continue;
      // One firm's broken automation never holds up the others.
      started += await startDue(a, at).catch((err) => (log?.warn({ err, automation: a.id }, 'Date automation failed'), 0));
    }
  } finally {
    busy = false;
  }
  return started;
}

export function startAutomationJob(log: FastifyBaseLogger) {
  const timer = setInterval(() => void runDateAutomations(now(), log).catch((err) => log.warn({ err }, 'Automation job failed')), 5 * 60_000);
  timer.unref();
}
