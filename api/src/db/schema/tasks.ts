import { now } from '../../lib/clock.js';
// Tasks: to-dos for a person, optionally linked to a lead, deal or site visit.
import { index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth.js';
import { workspace } from './core.js';
import { deal } from './deals.js';
import { lead } from './leads.js';
import { siteVisit } from './visits.js';

export const task = pgTable(
  'task',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    notes: text('notes'),
    dueAt: timestamp('due_at', { withTimezone: true }),
    priority: text('priority').$type<'high' | 'normal' | 'low'>().notNull().default('normal'),
    status: text('status').$type<'open' | 'done'>().notNull().default('open'),
    assignedTo: text('assigned_to').references(() => user.id, { onDelete: 'set null' }),
    leadId: uuid('lead_id').references(() => lead.id, { onDelete: 'cascade' }),
    dealId: uuid('deal_id').references(() => deal.id, { onDelete: 'cascade' }),
    visitId: uuid('visit_id').references(() => siteVisit.id, { onDelete: 'cascade' }),
    /** Tasks made from a client's answer on a document; closed automatically when the next revision is sent or approved. */
    documentId: uuid('document_id'),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
      .$defaultFn(() => now()),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$defaultFn(() => now())
      .$onUpdate(() => now()),
  },
  (t) => [
    index('task_workspace_assigned_idx').on(t.workspaceId, t.assignedTo, t.status),
    index('task_lead_idx').on(t.leadId),
    index('task_deal_idx').on(t.dealId),
  ],
);
