import { boolean, index, integer, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { now } from '../../lib/clock.js';
import { user } from './auth.js';
import { workspace } from './core.js';

/**
 * An API key (Pipedrive's API token, HubSpot's private app): another system works in ArchCRM as the person who made
 * the key, with that person's role. Read-only keys can only look.
 */
export const apiKey = pgTable(
  'api_key',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    /** The first characters, shown so people can tell keys apart; the key itself is only stored hashed. */
    prefix: text('prefix').notNull(),
    hash: text('hash').notNull(),
    access: text('access').$type<'read' | 'write'>().notNull().default('read'),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [uniqueIndex('api_key_hash_idx').on(t.hash), index('api_key_ws_idx').on(t.workspaceId)],
);

/** An outbound webhook subscription (Zapier and Make REST hooks): ArchCRM posts these events to the address. */
export const webhookSubscription = pgTable(
  'webhook_subscription',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    url: text('url').notNull(),
    events: text('events').array().notNull(),
    /** Signs each delivery (X-ArchCRM-Signature: sha256 HMAC of the body). */
    secret: text('secret').notNull(),
    enabled: boolean('enabled').notNull().default(true),
    lastStatus: integer('last_status'),
    lastAt: timestamp('last_at', { withTimezone: true }),
    failures: integer('failures').notNull().default(0),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('webhook_subscription_ws_idx').on(t.workspaceId)],
);
