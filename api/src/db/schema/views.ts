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
    /** leads, deals, contacts, projects, tasks */
    module: text('module').notNull(),
    name: text('name').notNull(),
    /** The list's URL query, for example "status=open&source=instagram". */
    query: text('query').notNull(),
    /** Visible column keys, in order. */
    columns: text('columns').array(),
    shared: boolean('shared').notNull().default(false),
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
