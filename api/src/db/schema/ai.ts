import { now } from '../../lib/clock.js';
// What the AI wrote about a record, kept so it is the same for everyone who reads it and is not paid for twice.
import { sql } from 'drizzle-orm';
import { check, index, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth.js';
import { workspace } from './core.js';
import { deal } from './deals.js';
import { lead } from './leads.js';
import { project } from './projects.js';
import { quotation } from './quotations.js';

/** A suggested next step. It changes nothing until a person adds it, which makes one task. */
export interface SummaryStep {
  id: string;
  title: string;
  why: string;
  /** Suggested date, YYYY-MM-DD. */
  dueOn: string | null;
  taskId?: string;
  skipped?: boolean;
  /** When someone pressed Add, while the task is being made (ms). */
  addingAt?: number;
}

export const recordSummary = pgTable(
  'record_summary',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    leadId: uuid('lead_id').references(() => lead.id, { onDelete: 'cascade' }),
    dealId: uuid('deal_id').references(() => deal.id, { onDelete: 'cascade' }),
    projectId: uuid('project_id').references(() => project.id, { onDelete: 'cascade' }),
    /** Which kinds of notes it was made from. Only people who may see all of those kinds are shown it. */
    sources: text('sources').notNull(),
    summary: text('summary').notNull(),
    steps: jsonb('steps').$type<SummaryStep[]>().notNull().default([]),
    /** The notes it was made from, each with a mark of its wording, to tell when they have changed since. */
    noteKeys: jsonb('note_keys').$type<string[]>().notNull().default([]),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [
    uniqueIndex('record_summary_lead_idx').on(t.leadId, t.sources),
    uniqueIndex('record_summary_deal_idx').on(t.dealId, t.sources),
    uniqueIndex('record_summary_project_idx').on(t.projectId, t.sources),
    index('record_summary_workspace_idx').on(t.workspaceId),
    check('record_summary_one_record', sql`num_nonnulls(${t.leadId}, ${t.dealId}, ${t.projectId}) = 1`),
  ],
);

/**
 * What the team should check on a quotation the AI drafted, and the work it found no rate for. Kept apart from the
 * quotation so it can never reach the client's copy.
 */
export const quotationAiNote = pgTable('quotation_ai_note', {
  quotationId: uuid('quotation_id')
    .primaryKey()
    .references(() => quotation.id, { onDelete: 'cascade' }),
  /** Work the client wants that is not in the rate catalogue, with its room. */
  notPriced: jsonb('not_priced').$type<Array<{ room: string | null; what: string }>>().notNull().default([]),
  toCheck: jsonb('to_check').$type<string[]>().notNull().default([]),
  createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
});
