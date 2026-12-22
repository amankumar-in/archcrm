// Lead capture: connected lead sources (ads, website forms, marketplaces, email forwarding),
// every enquiry they deliver, assignment rules, and the Meta (Facebook and Instagram) connection.
import { sql } from 'drizzle-orm';
import { boolean, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { now } from '../../lib/clock.js';
import { user } from './auth.js';
import { workspace } from './core.js';
import { lead } from './leads.js';

const createdAt = () =>
  timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$defaultFn(() => now());

/**
 * One connected place leads come from. `kind` is a key from modules/capture-kinds.ts.
 * `token` goes in the public URL (webhook, hosted form, forwarding address) and can be rotated.
 */
export const leadSource = pgTable(
  'lead_source',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(),
    name: text('name').notNull(),
    token: text('token').notNull(),
    /** Google Ads webhook key (shown to the firm so they can paste it), encrypted. */
    secret: text('secret'),
    /** API keys are stored only as a SHA-256 hash; the firm sees the key once. */
    keyHash: text('key_hash'),
    keyHint: text('key_hint'),
    paused: boolean('paused').notNull().default(false),
    /** Kind-specific settings: form fields, thank-you text, IndiaMART pull key (encrypted), and so on. */
    config: jsonb('config').$type<Record<string, unknown>>().notNull().default({}),
    leadCount: integer('lead_count').notNull().default(0),
    lastLeadAt: timestamp('last_lead_at', { withTimezone: true }),
    lastEventAt: timestamp('last_event_at', { withTimezone: true }),
    lastError: text('last_error'),
    lastErrorAt: timestamp('last_error_at', { withTimezone: true }),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$defaultFn(() => now())
      .$onUpdate(() => now()),
  },
  (t) => [uniqueIndex('lead_source_token_idx').on(t.token), index('lead_source_workspace_idx').on(t.workspaceId, t.kind)],
);

/** Every delivery a lead source made, kept for the activity log and to ignore repeat deliveries. */
export const captureEvent = pgTable(
  'capture_event',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    sourceId: uuid('source_id')
      .notNull()
      .references(() => leadSource.id, { onDelete: 'cascade' }),
    /** created, merged (added to an open lead with the same phone or email), test, rejected, failed */
    outcome: text('outcome').notNull(),
    externalId: text('external_id'),
    leadId: uuid('lead_id').references(() => lead.id, { onDelete: 'set null' }),
    summary: text('summary'),
    message: text('message'),
    payload: jsonb('payload').$type<unknown>(),
    receivedAt: timestamp('received_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$defaultFn(() => now()),
  },
  (t) => [
    index('capture_event_source_idx').on(t.sourceId, t.receivedAt),
    uniqueIndex('capture_event_external_idx').on(t.sourceId, t.externalId).where(sql`${t.externalId} is not null`),
  ],
);

/**
 * Who new captured leads go to. Rules are checked in order; the first whose conditions all match
 * assigns the lead, either to one person or by turns (round robin) among several.
 */
export const leadAssignmentRule = pgTable(
  'lead_assignment_rule',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    name: text('name').notNull(),
    active: boolean('active').notNull().default(true),
    /** Empty list = any. sources are lead source keys (facebook, google_ads, indiamart, ...). */
    sources: text('sources').array().notNull().default(sql`'{}'::text[]`),
    cities: text('cities').array().notNull().default(sql`'{}'::text[]`),
    services: text('services').array().notNull().default(sql`'{}'::text[]`),
    /** round_robin or single */
    method: text('method').notNull().default('round_robin'),
    userIds: text('user_ids').array().notNull().default(sql`'{}'::text[]`),
    /** Index into userIds of the last person given a lead. */
    lastIndex: integer('last_index').notNull().default(-1),
    createdAt: createdAt(),
  },
  (t) => [index('lead_assignment_rule_ws_idx').on(t.workspaceId, t.position)],
);

/** A firm's Meta login, used to list its Pages. The user token is long-lived (about 60 days). */
export const metaConnection = pgTable('meta_connection', {
  workspaceId: uuid('workspace_id')
    .primaryKey()
    .references(() => workspace.id, { onDelete: 'cascade' }),
  sourceId: uuid('source_id')
    .notNull()
    .references(() => leadSource.id, { onDelete: 'cascade' }),
  metaUserId: text('meta_user_id').notNull(),
  metaUserName: text('meta_user_name'),
  /** Encrypted. */
  userToken: text('user_token').notNull(),
  tokenExpiresAt: timestamp('token_expires_at', { withTimezone: true }),
  connectedBy: text('connected_by').references(() => user.id, { onDelete: 'set null' }),
  createdAt: createdAt(),
});

/** Facebook Pages a firm chose to receive lead ads from. Page tokens from a long-lived user token do not expire. */
export const metaPage = pgTable(
  'meta_page',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    sourceId: uuid('source_id')
      .notNull()
      .references(() => leadSource.id, { onDelete: 'cascade' }),
    pageId: text('page_id').notNull(),
    pageName: text('page_name').notNull(),
    /** Encrypted. */
    pageToken: text('page_token').notNull(),
    subscribed: boolean('subscribed').notNull().default(false),
    lastError: text('last_error'),
    /** Messages people send this Page, and its Instagram account, arrive in the inbox. */
    messages: boolean('messages').notNull().default(false),
    instagramId: text('instagram_id'),
    instagramName: text('instagram_name'),
    createdAt: createdAt(),
  },
  (t) => [index('meta_page_instagram_idx').on(t.instagramId), uniqueIndex('meta_page_ws_page_idx').on(t.workspaceId, t.pageId), index('meta_page_page_idx').on(t.pageId)],
);

/**
 * What the firm calls a campaign, ad or form, and the service it advertises. Google sends only id numbers, so a name given
 * once shows on every lead from it; the service fills "What do they want" when the client did not say.
 */
export const adLabel = pgTable(
  'ad_label',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id').notNull().references(() => workspace.id, { onDelete: 'cascade' }),
    kind: text('kind').$type<'campaign' | 'ad' | 'form'>().notNull(),
    /** As the ad platform sent it. */
    raw: text('raw').notNull(),
    name: text('name').notNull(),
    service: text('service'),
  },
  (t) => [uniqueIndex('ad_label_raw_idx').on(t.workspaceId, t.kind, t.raw)],
);
