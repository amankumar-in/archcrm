import { now } from '../../lib/clock.js';
// In-app notifications (Jira and HubSpot bell): who did what to which record, read or unread, per person.
import { index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth.js';
import { workspace } from './core.js';

export const notification = pgTable(
  'notification',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    /** Who it is for. */
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    /** Who did it (null for the system, such as a new enquiry from a form). */
    actorId: text('actor_id').references(() => user.id, { onDelete: 'set null' }),
    /** direct: assigned to you or mentioning you; watching: something you follow changed. */
    channel: text('channel').$type<'direct' | 'watching'>().notNull().default('direct'),
    /** assigned, mentioned, commented, stage, accepted, payment, new_lead, status. */
    kind: text('kind').notNull(),
    /** "assigned you a task", "mentioned you in", written after the actor's name. */
    action: text('action').notNull(),
    /** The record's display name ("T-12 Order laminates"). */
    recordLabel: text('record_label').notNull(),
    /** lead, deal, task, quotation, invoice, project, visit, document. */
    recordType: text('record_type').notNull(),
    link: text('link').notNull(),
    /** A short quote: the comment, the note, the amount. */
    snippet: text('snippet'),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
      .$defaultFn(() => now()),
  },
  (t) => [index('notification_user_idx').on(t.userId, t.workspaceId, t.createdAt)],
);

/** A browser or phone that asked for push notifications (Web Push), per person. */
export const pushSubscription = pgTable(
  'push_subscription',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    endpoint: text('endpoint').notNull().unique(),
    p256dh: text('p256dh').notNull(),
    auth: text('auth').notNull(),
    userAgent: text('user_agent'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('push_subscription_user_idx').on(t.userId)],
);
