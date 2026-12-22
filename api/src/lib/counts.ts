import { and, eq, isNull, sql, type SQL } from 'drizzle-orm';
import { contact, deal, lead, task } from '../db/schema/index.js';
import { sqlNow } from './clock.js';
import type { WorkspaceContext } from './context.js';
import { recordScope } from './record-access.js';

/**
 * One definition of what each count counts (owner's rule: one app, one number). Home, Reports, list headers and
 * footers, badges and search all build on these, so "open leads" or "overdue tasks" is the same set everywhere.
 * Deleted (archived) records never count.
 */

/** Lead statuses that mean the lead is finished: converted, not qualified or parked. Every other status is open. */
export const CLOSED_LEAD_STATUSES = ['unqualified', 'converted', 'not_now'] as const;
export const openLead = sql`${lead.status} not in ('unqualified','converted','not_now')`;
/** The same rule for hand-written SQL on a lead alias. */
export const openLeadSql = (alias: string) => sql.raw(`${alias}.status not in ('unqualified','converted','not_now')`);

export const leadBase = (ctx: WorkspaceContext): SQL => and(eq(lead.workspaceId, ctx.workspace.id), recordScope(ctx, lead), isNull(lead.archivedAt))!;
export const dealBase = (ctx: WorkspaceContext): SQL => and(eq(deal.workspaceId, ctx.workspace.id), recordScope(ctx, deal), isNull(deal.archivedAt))!;
export const contactBase = (ctx: WorkspaceContext): SQL => and(eq(contact.workspaceId, ctx.workspace.id), recordScope(ctx, contact), isNull(contact.archivedAt))!;

/** Not deleted, for hand-written SQL on an alias (reports). */
export const live = (alias: string) => sql.raw(`${alias}.archived_at is null`);

/** A task is overdue when it is open and its due time has passed. */
export const overdueTask = () => sql`${task.status} = 'open' and ${task.dueAt} is not null and ${task.dueAt} < ${sqlNow()}`;
export const overdueTaskSql = (alias: string) => sql`${sql.raw(alias)}.status = 'open' and ${sql.raw(alias)}.due_at is not null and ${sql.raw(alias)}.due_at < ${sqlNow()}`;

/**
 * A person responded to a new lead: a call, WhatsApp, e-mail, meeting or note logged by someone, or a status change made
 * a minute or more after it came in. A reply sent from the Instagram or Messenger app counts too. The response-time report and the first-response time limit both use this.
 */
export const respondedSql = (alias: string) =>
  sql.raw(`exists (select 1 from lead_activity a where a.lead_id = ${alias}.id and (a.created_by is not null or a.outcome = 'sent_in_app') and (a.type in ('call', 'note', 'whatsapp', 'instagram', 'messenger', 'email', 'meeting') or (a.type = 'status' and a.created_at > ${alias}.created_at + interval '1 minute')))`);
export const firstResponseAtSql = (alias: string) =>
  sql.raw(`(select min(a.created_at) from lead_activity a where a.lead_id = ${alias}.id and (a.created_by is not null or a.outcome = 'sent_in_app') and (a.type in ('call', 'note', 'whatsapp', 'instagram', 'messenger', 'email', 'meeting') or (a.type = 'status' and a.created_at > ${alias}.created_at + interval '1 minute')))`);
