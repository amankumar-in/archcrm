import { now } from '../../lib/clock.js';
// Work captured on a phone with no signal: which sends the server has already taken, and notes written at a site visit.
import { index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth.js';
import { workspace } from './core.js';
import { leadActivity } from './leads.js';
import { siteVisit } from './visits.js';

/**
 * One row for each numbered change a phone sent. When the answer is lost on a weak signal the phone sends the same
 * change again with the same number, and gets the first answer back instead of saving it twice.
 */
export const sentChange = pgTable(
  'sent_change',
  {
    /** The number the phone gave the change. */
    id: uuid('id').primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    path: text('path').notNull(),
    /** Null while the change is being made. */
    status: integer('status'),
    answer: text('answer'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('sent_change_created_idx').on(t.createdAt)],
);

/** Notes written at the site, separate from the outcome written when the visit is completed. */
export const siteVisitNote = pgTable(
  'site_visit_note',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    visitId: uuid('visit_id')
      .notNull()
      .references(() => siteVisit.id, { onDelete: 'cascade' }),
    body: text('body').notNull(),
    /** The same note on the lead's timeline, kept in step when the note is edited or deleted. */
    activityId: uuid('activity_id').references(() => leadActivity.id, { onDelete: 'set null' }),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()).$onUpdate(() => now()),
  },
  (t) => [index('site_visit_note_visit_idx').on(t.visitId, t.createdAt)],
);
