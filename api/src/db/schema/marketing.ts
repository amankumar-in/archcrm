import { date, numeric, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { now } from '../../lib/clock.js';
import { user } from './auth.js';
import { workspace } from './core.js';

/** What the firm spent on a lead source in a month (ads, portal subscriptions, events), for cost per lead and return. */
export const marketingSpend = pgTable(
  'marketing_spend',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    /** The first day of the month. */
    month: date('month').notNull(),
    /** The lead source key, as on leads (facebook, google_ads, justdial, …). */
    source: text('source').notNull(),
    amount: numeric('amount', { precision: 14, scale: 2, mode: 'number' }).notNull(),
    note: text('note'),
    updatedBy: text('updated_by').references(() => user.id, { onDelete: 'set null' }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [uniqueIndex('marketing_spend_idx').on(t.workspaceId, t.month, t.source)],
);
