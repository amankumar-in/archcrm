import { index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { lead } from './leads.js';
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

export type SequenceStep = {
  /** Days after enrolling (0 = the same day). */
  day: number;
  /** email sends itself; whatsapp, call and task become a task for the lead's owner on that day. */
  kind: 'email' | 'whatsapp' | 'call' | 'task';
  /** A saved message (or ready-made one) to use, or the text written on the step. */
  templateId?: string | null;
  subject?: string | null;
  body?: string | null;
};

/** A follow-up sequence (HubSpot sequences): timed e-mails and reminders that stop once the client is reached. */
export const sequence = pgTable(
  'sequence',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    steps: jsonb('steps').$type<SequenceStep[]>().notNull().default([]),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('sequence_ws_idx').on(t.workspaceId)],
);

/** A lead going through a sequence: which step is next and when. */
export const sequenceEnrollment = pgTable(
  'sequence_enrollment',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    sequenceId: uuid('sequence_id')
      .notNull()
      .references(() => sequence.id, { onDelete: 'cascade' }),
    leadId: uuid('lead_id')
      .notNull()
      .references(() => lead.id, { onDelete: 'cascade' }),
    /** The person the e-mails go out as (whoever enrolled the lead). */
    senderId: text('sender_id').references(() => user.id, { onDelete: 'set null' }),
    status: text('status').$type<'active' | 'finished' | 'stopped'>().notNull().default('active'),
    stopReason: text('stop_reason'),
    nextStep: integer('next_step').notNull().default(0),
    nextAt: timestamp('next_at', { withTimezone: true }),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('sequence_enrollment_due_idx').on(t.status, t.nextAt), index('sequence_enrollment_lead_idx').on(t.leadId)],
);

/** An organization's own WhatsApp Business number, connected through Meta's Embedded Signup. */
export const whatsappAccount = pgTable(
  'whatsapp_account',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    wabaId: text('waba_id').notNull(),
    phoneNumberId: text('phone_number_id').notNull(),
    businessId: text('business_id'),
    displayPhone: text('display_phone'),
    verifiedName: text('verified_name'),
    /** The business token from the signup, encrypted. */
    tokenEnc: text('token_enc').notNull(),
    /** The two-step verification PIN set when the number was registered, encrypted. */
    pinEnc: text('pin_enc'),
    connectedBy: text('connected_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [uniqueIndex('whatsapp_account_ws_idx').on(t.workspaceId), uniqueIndex('whatsapp_account_phone_idx').on(t.phoneNumberId)],
);

/** When each person last read a client's WhatsApp conversation (HubSpot's per-person unread). */
export const inboxRead = pgTable(
  'inbox_read',
  {
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    recordKind: text('record_kind').$type<'lead' | 'contact'>().notNull(),
    recordId: uuid('record_id').notNull(),
    readAt: timestamp('read_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [uniqueIndex('inbox_read_idx').on(t.userId, t.recordKind, t.recordId)],
);
