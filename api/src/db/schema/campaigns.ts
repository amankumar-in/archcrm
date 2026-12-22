// Campaigns: one message to many leads and contacts, who got it and what they did, and who asked not to get any more.
import { boolean, index, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { now } from '../../lib/clock.js';
import { user } from './auth.js';
import { contact } from './contacts.js';
import { workspace } from './core.js';
import { lead } from './leads.js';

export type CampaignChannel = 'whatsapp' | 'sms';
export type CampaignStatus = 'draft' | 'scheduled' | 'sending' | 'sent' | 'cancelled';

/** Which people a follow-up campaign goes to, from an earlier campaign's results. */
export type CampaignGroup = 'delivered' | 'read' | 'replied' | 'read_no_reply' | 'not_delivered';

/** Who gets it. Lists left empty mean "any". Hand-picked records replace the filters. */
export interface CampaignAudience {
  who: 'leads' | 'contacts' | 'both';
  leadIds?: string[];
  contactIds?: string[];
  statuses?: string[];
  sources?: string[];
  services?: string[];
  cities?: string[];
  owners?: string[];
  tagIds?: string[];
  addedFrom?: string | null;
  addedTo?: string | null;
  from?: { campaignId: string; group: CampaignGroup } | null;
  /** Leave out people who got a campaign in the last this many days. */
  skipRecentDays?: number | null;
  /** Only people whose agreement to offers is on record. */
  agreedOnly?: boolean;
}

/** One blank of a template: a field of the person, or the same text for everyone. */
export interface CampaignParam {
  kind: 'field' | 'text';
  value: string;
  /** Used for people whose field is empty. Without it they are left out. */
  fallback?: string | null;
}

export interface CampaignContent {
  /** The approved WhatsApp template, with its text as it was when chosen. */
  template?: { name: string; language: string; body: string; category: string; params: CampaignParam[]; imageKey?: string | null } | null;
}

export const campaign = pgTable(
  'campaign',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    channel: text('channel').$type<CampaignChannel>().notNull(),
    status: text('status').$type<CampaignStatus>().notNull().default('draft'),
    audience: jsonb('audience').$type<CampaignAudience>().notNull(),
    content: jsonb('content').$type<CampaignContent>().notNull().default({}),
    scheduledAt: timestamp('scheduled_at', { withTimezone: true }),
    startedAt: timestamp('started_at', { withTimezone: true }),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
    /** How many people were left out when it started, by reason. */
    leftOut: jsonb('left_out').$type<Record<string, number>>().notNull().default({}),
    /** Waiting for WhatsApp's 24-hour limit, or after a temporary failure. */
    resumeAt: timestamp('resume_at', { withTimezone: true }),
    /** Why it is waiting or could not start, in words the sender can act on. */
    note: text('note'),
    /** Who confirmed that these people agreed to hear from the firm. It is sent with this person's record access. */
    sentBy: text('sent_by').references(() => user.id, { onDelete: 'set null' }),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()).$onUpdate(() => now()),
  },
  (t) => [index('campaign_ws_idx').on(t.workspaceId, t.createdAt), index('campaign_due_idx').on(t.status, t.scheduledAt)],
);

export type RecipientStatus = 'queued' | 'sending' | 'sent' | 'delivered' | 'read' | 'failed' | 'skipped';

export const campaignRecipient = pgTable(
  'campaign_recipient',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    campaignId: uuid('campaign_id')
      .notNull()
      .references(() => campaign.id, { onDelete: 'cascade' }),
    leadId: uuid('lead_id').references(() => lead.id, { onDelete: 'set null' }),
    contactId: uuid('contact_id').references(() => contact.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    /** The phone number it goes to. */
    address: text('address').notNull(),
    /** This person's values for the template's blanks, fixed when the campaign starts. */
    params: text('params').array().notNull().default([]),
    status: text('status').$type<RecipientStatus>().notNull().default('queued'),
    /** The provider's message id. */
    messageId: text('message_id'),
    /** Why it failed or was skipped: a key the app turns into words. */
    reason: text('reason'),
    /** The provider's own words, for a reason the app doesn't know. */
    detail: text('detail'),
    claimedAt: timestamp('claimed_at', { withTimezone: true }),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    deliveredAt: timestamp('delivered_at', { withTimezone: true }),
    readAt: timestamp('read_at', { withTimezone: true }),
    repliedAt: timestamp('replied_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [
    // One message per person, however many records they have.
    uniqueIndex('campaign_recipient_once_idx').on(t.campaignId, t.address),
    index('campaign_recipient_status_idx').on(t.campaignId, t.status),
    index('campaign_recipient_message_idx').on(t.messageId),
    index('campaign_recipient_address_idx').on(t.workspaceId, t.address, t.sentAt),
    index('campaign_recipient_lead_idx').on(t.leadId),
    index('campaign_recipient_contact_idx').on(t.contactId),
  ],
);

/**
 * Whether a phone number may get marketing. Kept by address, not by record, so a new lead with the same
 * number stays opted out. Ordinary one-to-one messages are not affected.
 */
export const marketingChoice = pgTable(
  'marketing_choice',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    channel: text('channel').$type<CampaignChannel>().notNull(),
    address: text('address').notNull(),
    optedOut: boolean('opted_out').notNull(),
    /** How: they replied, WhatsApp told us, or someone in the firm set it. */
    source: text('source').$type<'reply' | 'provider' | 'person'>().notNull(),
    changedBy: text('changed_by').references(() => user.id, { onDelete: 'set null' }),
    changedAt: timestamp('changed_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [uniqueIndex('marketing_choice_once_idx').on(t.workspaceId, t.channel, t.address)],
);
