import { now } from '../../lib/clock.js';
// Sales pipeline: pipelines with ordered stages, and deals that move through them.
import { bigint, boolean, date, jsonb, index, integer, numeric, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth.js';
import { branch, workspace } from './core.js';
import { contact } from './contacts.js';
import { lead } from './leads.js';

export const pipeline = pgTable(
  'pipeline',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    position: integer('position').notNull().default(0),
    /** Pipedrive's "Deal probability" switch: off hides win chances and weighted values for this pipeline. */
    probabilityEnabled: boolean('probability_enabled').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
      .$defaultFn(() => now()),
  },
  (t) => [index('pipeline_workspace_idx').on(t.workspaceId)],
);

export const pipelineStage = pgTable(
  'pipeline_stage',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    pipelineId: uuid('pipeline_id')
      .notNull()
      .references(() => pipeline.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    position: integer('position').notNull(),
    /** Chance of winning at this stage, 0 to 100, used for the weighted value. */
    probability: integer('probability').notNull().default(0),
    kind: text('kind').$type<'open' | 'won' | 'lost'>().notNull().default('open'),
    /** Pipedrive's rotting: a deal not updated for this many days is flagged red. Null means off. */
    rottingDays: integer('rotting_days'),
    /** Fields a deal must have filled to enter this stage (Pipedrive's required fields per stage, Salesforce's stage rules). Built-in keys or custom field keys. */
    requiredFields: text('required_fields').array().notNull().default([]),
    /** People who approve a deal entering this stage (Zoho CRM's approval process). Empty: no approval. Owners can always approve. */
    approverIds: text('approver_ids').array().notNull().default([]),
  },
  (t) => [index('pipeline_stage_pipeline_idx').on(t.pipelineId, t.position)],
);

export const deal = pgTable(
  'deal',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    /** The branch it belongs to; filled in by the database when left out (see the fill_branch trigger). */
    branchId: uuid('branch_id').references(() => branch.id, { onDelete: 'set null' }),
    /** Short sequential number per firm, shown as D-0001. */
    number: integer('number').notNull(),
    name: text('name').notNull(),
    leadId: uuid('lead_id').references(() => lead.id, { onDelete: 'set null' }),
    contactId: uuid('contact_id').references(() => contact.id, { onDelete: 'set null' }),
    /** Values of the firm's custom fields, keyed by field key. */
    custom: jsonb('custom').$type<Record<string, unknown>>().notNull().default({}),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    pipelineId: uuid('pipeline_id')
      .notNull()
      .references(() => pipeline.id, { onDelete: 'restrict' }),
    stageId: uuid('stage_id')
      .notNull()
      .references(() => pipelineStage.id, { onDelete: 'restrict' }),
    /** Expected value in rupees. */
    value: bigint('value', { mode: 'number' }),
    expectedCloseDate: date('expected_close_date'),
    lostReason: text('lost_reason'),
    /** Who the client went with, when lost to a competitor. */
    lostTo: text('lost_to'),
    /** Lost deals worth another try: the day to revisit (Win back view). */
    revisitOn: date('revisit_on'),
    /** Booking advance received when the deal was booked, in rupees. */
    advanceAmount: bigint('advance_amount', { mode: 'number' }),
    bookedOn: date('booked_on'),
    closedAt: timestamp('closed_at', { withTimezone: true }),
    stageChangedAt: timestamp('stage_changed_at', { withTimezone: true }).notNull().defaultNow()
      .$defaultFn(() => now()),
    ownerId: text('owner_id').references(() => user.id, { onDelete: 'set null' }),
    notes: text('notes'),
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
    index('deal_workspace_pipeline_idx').on(t.workspaceId, t.pipelineId, t.stageId),
    uniqueIndex('deal_lead_idx').on(t.leadId),
  ],
);

export const dealActivity = pgTable(
  'deal_activity',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    dealId: uuid('deal_id')
      .notNull()
      .references(() => deal.id, { onDelete: 'cascade' }),
    type: text('type').$type<'note' | 'call' | 'meeting' | 'created' | 'stage' | 'owner' | 'value' | 'whatsapp' | 'email'>().notNull(),
    body: text('body').notNull().default(''),
    /** A note someone on the team wrote, not a line the app added by itself. */
    written: boolean('written').notNull().default(false),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
      .$defaultFn(() => now()),
  },
  (t) => [index('deal_activity_deal_idx').on(t.dealId, t.createdAt)],
);

/** Reasons for closing leads (unqualified) and deals (lost), editable per firm in Settings. */
export const closeReason = pgTable(
  'close_reason',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    kind: text('kind').$type<'unqualified' | 'lost'>().notNull(),
    key: text('key').notNull(),
    label: text('label').notNull(),
    position: integer('position').notNull().default(0),
    archived: boolean('archived').notNull().default(false),
  },
  (t) => [index('close_reason_workspace_idx').on(t.workspaceId, t.kind, t.position)],
);

/** Deleted deals kept for 30 days so "Restore data" can bring them back with their history (Pipedrive). */
export const deletedDeal = pgTable(
  'deleted_deal',
  {
    id: uuid('id').primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    number: integer('number').notNull(),
    name: text('name').notNull(),
    /** The deal row and its activity, as they were. */
    snapshot: jsonb('snapshot').notNull(),
    deletedBy: text('deleted_by').references(() => user.id, { onDelete: 'set null' }),
    deletedAt: timestamp('deleted_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('deleted_deal_ws_idx').on(t.workspaceId, t.deletedAt)],
);

/** A deal waiting to enter a stage that needs approval. The change is kept whole and applied when someone approves it. */
export const dealApproval = pgTable(
  'deal_approval',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id').notNull().references(() => workspace.id, { onDelete: 'cascade' }),
    dealId: uuid('deal_id').notNull().references(() => deal.id, { onDelete: 'cascade' }),
    stageId: uuid('stage_id').notNull().references(() => pipelineStage.id, { onDelete: 'cascade' }),
    /** The edit as it was sent: the stage, with the advance, the lost reason and so on. */
    change: jsonb('change').$type<Record<string, unknown>>().notNull(),
    status: text('status').$type<'pending' | 'approved' | 'rejected' | 'cancelled'>().notNull().default('pending'),
    note: text('note'),
    requestedBy: text('requested_by').references(() => user.id, { onDelete: 'set null' }),
    decidedBy: text('decided_by').references(() => user.id, { onDelete: 'set null' }),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('deal_approval_ws_idx').on(t.workspaceId, t.status), index('deal_approval_deal_idx').on(t.dealId)],
);

/** What a referrer is owed for a booked deal, once someone changed it, waived it or recorded the bill. Otherwise it is worked out. */
export const referralCommission = pgTable(
  'referral_commission',
  {
    dealId: uuid('deal_id').primaryKey().references(() => deal.id, { onDelete: 'cascade' }),
    workspaceId: uuid('workspace_id').notNull().references(() => workspace.id, { onDelete: 'cascade' }),
    contactId: uuid('contact_id').notNull().references(() => contact.id, { onDelete: 'cascade' }),
    percent: numeric('percent', { precision: 5, scale: 2, mode: 'number' }),
    /** Value the percentage is taken on, when it is not the agreed value before GST. */
    base: numeric('base', { precision: 14, scale: 2, mode: 'number' }),
    waived: boolean('waived').notNull().default(false),
    note: text('note'),
    billId: uuid('bill_id'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()).$onUpdate(() => now()),
  },
  (t) => [index('referral_commission_contact_idx').on(t.contactId)],
);
