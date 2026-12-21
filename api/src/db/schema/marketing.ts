import { boolean, date, integer, numeric, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { lead } from './leads.js';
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

/** Sending lead progress back to an ad platform (Meta's Conversions API for CRM), so its ads find leads that book. */
export const adConversionSetting = pgTable(
  'ad_conversion_setting',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    platform: text('platform').$type<'meta'>().notNull(),
    /** Meta: the dataset (pixel) ID from Events Manager. */
    datasetId: text('dataset_id').notNull(),
    /** Meta: the Conversions API access token, encrypted. */
    token: text('token').notNull(),
    enabled: boolean('enabled').notNull().default(true),
    sentCount: integer('sent_count').notNull().default(0),
    lastSentAt: timestamp('last_sent_at', { withTimezone: true }),
    lastError: text('last_error'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [uniqueIndex('ad_conversion_setting_idx').on(t.workspaceId, t.platform)],
);

/** Each stage already sent for a lead, so every stage goes once. */
export const adConversionSent = pgTable(
  'ad_conversion_sent',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    leadId: uuid('lead_id')
      .notNull()
      .references(() => lead.id, { onDelete: 'cascade' }),
    platform: text('platform').notNull(),
    eventName: text('event_name').notNull(),
    sentAt: timestamp('sent_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [uniqueIndex('ad_conversion_sent_idx').on(t.leadId, t.platform, t.eventName)],
);
