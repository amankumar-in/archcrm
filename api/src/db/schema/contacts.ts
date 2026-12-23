import { now } from '../../lib/clock.js';
// Contacts: people and companies the firm works with (clients, builders, channel partners, referrers, consultants).
import { boolean, index, integer, numeric, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid, jsonb } from 'drizzle-orm/pg-core';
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
    /** The company record this person belongs to (HubSpot's associated company). */
    companyId: uuid('company_id'),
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
    /** Numbers of contacts merged into this one (HubSpot's "Merged Contact IDs"), so an old C-number still finds it. */
    mergedNumbers: integer('merged_numbers').array().notNull().default([]),
    /** Archived contacts are hidden from lists but keep their history. Only an owner can delete for good. */
    /** Values of the firm's custom fields, keyed by field key. */
    custom: jsonb('custom').$type<Record<string, unknown>>().notNull().default({}),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    /** Who archived ("deleted") it, for Restore records. */
    archivedBy: text('archived_by').references(() => user.id, { onDelete: 'set null' }),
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

/** A company: the firm a client, vendor or architect works for. */
export const company = pgTable(
  'company',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    gstin: text('gstin'),
    city: text('city'),
    phone: text('phone'),
    website: text('website'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('company_workspace_name_idx').on(t.workspaceId, t.name)],
);

/** Relationship tags each firm manages (client, vendor, contractor, referrer…). A contact can have several. */
export const contactTag = pgTable(
  'contact_tag',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    color: text('color').notNull().default('gray'),
    position: integer('position').notNull().default(0),
  },
  (t) => [index('contact_tag_workspace_idx').on(t.workspaceId, t.position)],
);

export const contactTagLink = pgTable(
  'contact_tag_link',
  {
    contactId: uuid('contact_id')
      .notNull()
      .references(() => contact.id, { onDelete: 'cascade' }),
    tagId: uuid('tag_id')
      .notNull()
      .references(() => contactTag.id, { onDelete: 'cascade' }),
  },
  (t) => [primaryKey({ columns: [t.contactId, t.tagId] }), index('contact_tag_link_tag_idx').on(t.tagId)],
);

/** Duplicate pairs someone reviewed: rejected ("not the same person", undoable for 14 days) or merged. The duplicates manager's history. */
export const duplicateDecision = pgTable(
  'duplicate_decision',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    kind: text('kind').$type<'rejected' | 'merged'>().notNull(),
    /** The pair, smaller id first; for a merge, which one survived. */
    aId: uuid('a_id').notNull(),
    bId: uuid('b_id').notNull(),
    keptId: uuid('kept_id'),
    aLabel: text('a_label').notNull(),
    bLabel: text('b_label').notNull(),
    decidedBy: text('decided_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('duplicate_decision_ws_idx').on(t.workspaceId, t.createdAt)],
);

/** Notes, calls, WhatsApp messages, e-mails and meetings logged on a contact itself (HubSpot's record composer). */
export const contactActivity = pgTable(
  'contact_activity',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    contactId: uuid('contact_id')
      .notNull()
      .references(() => contact.id, { onDelete: 'cascade' }),
    type: text('type').$type<'note' | 'call' | 'email' | 'whatsapp' | 'instagram' | 'messenger' | 'meeting' | 'sms'>().notNull(),
    body: text('body').notNull().default(''),
    /** For calls: connected, no_answer, busy, switched_off, wrong_number, call_back (the lead call outcomes). */
    outcome: text('outcome'),
    /** A note someone on the team wrote, not a line the app added by itself. */
    written: boolean('written').notNull().default(false),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('contact_activity_contact_idx').on(t.contactId, t.createdAt)],
);

/**
 * HubSpot's property history: every change to a lead's or contact's fields, with the old and new value, who changed
 * it and how (the record page, a bulk edit, an import, a merge). Restore puts an old value back.
 */
export const propertyChange = pgTable(
  'property_change',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    recordType: text('record_type').$type<'lead' | 'contact'>().notNull(),
    recordId: uuid('record_id').notNull(),
    property: text('property').notNull(),
    oldValue: text('old_value'),
    newValue: text('new_value'),
    source: text('source').notNull().default('record'),
    changedBy: text('changed_by').references(() => user.id, { onDelete: 'set null' }),
    changedAt: timestamp('changed_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('property_change_record_idx').on(t.recordId, t.changedAt)],
);

/**
 * How two contacts are related (HubSpot's association labels): spouse, architect for, referred by. One row per pair,
 * named from the first contact's side; the other side reads the reverse label.
 */
export const contactRelation = pgTable(
  'contact_relation',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    fromId: uuid('from_id')
      .notNull()
      .references(() => contact.id, { onDelete: 'cascade' }),
    toId: uuid('to_id')
      .notNull()
      .references(() => contact.id, { onDelete: 'cascade' }),
    label: text('label').notNull(),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [uniqueIndex('contact_relation_pair_idx').on(t.fromId, t.toId, t.label), index('contact_relation_to_idx').on(t.toId)],
);
