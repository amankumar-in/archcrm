import { now } from '../../lib/clock.js';
// Contacts: people and companies the firm works with (clients, builders, channel partners, referrers, consultants).
import { index, integer, numeric, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth.js';
import { workspace } from './core.js';

export const contact = pgTable(
  'contact',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    /** Short sequential number per firm, shown as C-0001. */
    number: integer('number').notNull(),
    type: text('type').notNull().default('client'),
    name: text('name').notNull(),
    company: text('company'),
    phone: text('phone'),
    altPhone: text('alt_phone'),
    email: text('email'),
    city: text('city'),
    address: text('address'),
    state: text('state'),
    gstin: text('gstin'),
    /** Referral or channel partner commission, in percent. */
    commissionPercent: numeric('commission_percent', { precision: 5, scale: 2, mode: 'number' }),
    notes: text('notes'),
    ownerId: text('owner_id').references(() => user.id, { onDelete: 'set null' }),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$defaultFn(() => now())
      .$onUpdate(() => now()),
  },
  (t) => [index('contact_workspace_name_idx').on(t.workspaceId, t.name), index('contact_workspace_phone_idx').on(t.workspaceId, t.phone)],
);
