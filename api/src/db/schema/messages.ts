import { index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { now } from '../../lib/clock.js';
import { user } from './auth.js';
import { workspace } from './core.js';

/** A firm's saved WhatsApp and e-mail messages, with merge fields such as {{first_name}} (HubSpot's templates). */
export const messageTemplate = pgTable(
  'message_template',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    channel: text('channel').$type<'whatsapp' | 'email'>().notNull(),
    subject: text('subject'),
    body: text('body').notNull(),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('message_template_ws_idx').on(t.workspaceId)],
);
