import { now } from '../../lib/clock.js';
// Saved list views ("My hot leads"): a name and the list's filters, private or shared with the firm.
import { boolean, index, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth.js';
import { workspace } from './core.js';

export const savedView = pgTable(
  'saved_view',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    userId: text('user_id').references(() => user.id, { onDelete: 'cascade' }),
    /** The list's id: leads, contacts, projects, tasks… Views from the old Deals list say deals and show on Leads. */
    module: text('module').notNull(),
    name: text('name').notNull(),
    /** The list's URL query, for example "status=open&source=instagram". */
    query: text('query').notNull(),
    /** Visible column keys, in order. */
    columns: text('columns').array(),
    /** Everyone in the firm sees it. */
    shared: boolean('shared').notNull().default(false),
    /** Or only some: people's ids, "team:id", "branch:id" and "under:id" (a manager and their people). */
    sharedWith: text('shared_with').array().notNull().default([]),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('saved_view_lookup_idx').on(t.workspaceId, t.module)],
);

/** A report made in the report builder, kept for the firm under Reports, My reports. */
export const savedReport = pgTable(
  'saved_report',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    config: jsonb('config').$type<{ source: string; measure: string; groupBy: string; chart: 'bar' | 'table' }>().notNull(),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('saved_report_ws_idx').on(t.workspaceId)],
);

/**
 * A report e-mailed on a schedule (HubSpot's report subscriptions, Zoho Analytics' e-mail schedules): daily for
 * yesterday, weekly on Monday for the last 7 days, monthly on the 1st for last month, at 8 AM India time.
 */
export const reportSchedule = pgTable(
  'report_schedule',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    /** A standard report's key (funnel, sources…) or custom:<saved report id>. */
    reportKey: text('report_key').notNull(),
    frequency: text('frequency').$type<'daily' | 'weekly' | 'monthly'>().notNull(),
    /** Members who receive it. The figures are what the person who set it up can see. */
    recipients: text('recipients').array().notNull().default([]),
    createdBy: text('created_by')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    lastSentOn: text('last_sent_on'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('report_schedule_ws_idx').on(t.workspaceId)],
);
