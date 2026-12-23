import { now } from '../../lib/clock.js';
// Leads: enquiries before they become deals. Picklist values are keys from modules/lead-options.ts.
import { boolean, date, doublePrecision, index, integer, pgTable, text, timestamp, uuid, jsonb } from 'drizzle-orm/pg-core';
import { user } from './auth.js';
import { contact } from './contacts.js';
import { branch, workspace } from './core.js';

export interface LeadAd {
  id: string | null;
  headline: string | null;
  body: string | null;
  url: string | null;
  image: string | null;
}

export const lead = pgTable(
  'lead',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    /** The branch it belongs to; filled in by the database when left out (see the fill_branch trigger). */
    branchId: uuid('branch_id').references(() => branch.id, { onDelete: 'set null' }),
    /** Short sequential number per firm, shown as L-0001. */
    number: integer('number').notNull(),
    name: text('name').notNull(),
    /** Phone or e-mail: a website enquiry or a mail can come with only one of them. */
    phone: text('phone'),
    altPhone: text('alt_phone'),
    email: text('email'),
    city: text('city'),
    locality: text('locality'),
    /** The pin someone set on the map. Without one, the map uses the latest site visit's position. */
    lat: doublePrecision('lat'),
    lng: doublePrecision('lng'),
    source: text('source').notNull().default('other'),
    sourceDetail: text('source_detail'),
    service: text('service'),
    /** The set of stages chosen for it before its first stage; empty means the one its kind of work goes to. */
    pipelineId: uuid('pipeline_id'),
    propertyType: text('property_type'),
    propertyStatus: text('property_status'),
    configuration: text('configuration'),
    carpetArea: integer('carpet_area'),
    budget: text('budget'),
    possessionDate: date('possession_date'),
    status: text('status').notNull().default('new'),
    unqualifiedReason: text('unqualified_reason'),
    /** Not now: the day to get back in touch. The lead reopens on this day with a Call back task. */
    reengageOn: date('reengage_on'),
    /** Free note when closing a lead (unqualified or not now). */
    closeNote: text('close_note'),
    /** A returning enquiry points at the earlier lead from the same person. */
    returnedFromLeadId: uuid('returned_from_lead_id'),
    priority: text('priority').notNull().default('warm'),
    ownerId: text('owner_id').references(() => user.id, { onDelete: 'set null' }),
    nextFollowUpAt: timestamp('next_follow_up_at', { withTimezone: true }),
    requirements: text('requirements'),
    /** The client contact this lead became (set on conversion or matched by phone). */
    contactId: uuid('contact_id').references(() => contact.id, { onDelete: 'set null' }),
    /** People following this lead (HubSpot's Follow): they get its changes in their Watching notifications. */
    watchers: text('watchers').array().notNull().default([]),
    /** Archived instead of deleted, so the person and their history stay in Contacts. */
    /** Values of the firm's custom fields, keyed by field key. */
    custom: jsonb('custom').$type<Record<string, unknown>>().notNull().default({}),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    archivedBy: text('archived_by'),
    /** Who referred this lead: an existing client, partner or referrer. */
    referredById: uuid('referred_by_id').references(() => contact.id, { onDelete: 'set null' }),
    /** Captured leads: which connected lead source sent it (Settings > Lead sources). */
    leadSourceId: uuid('lead_source_id'),
    /** The id the ad platform or portal gave this enquiry (Meta leadgen id, Google lead id, IndiaMART query id). */
    externalId: text('external_id'),
    /** Sent with "Send test lead" or marked as a test by Google or Meta. */
    isTest: boolean('is_test').notNull().default(false),
    campaign: text('campaign'),
    adSet: text('ad_set'),
    adName: text('ad_name'),
    formName: text('form_name'),
    utmSource: text('utm_source'),
    utmMedium: text('utm_medium'),
    utmCampaign: text('utm_campaign'),
    utmTerm: text('utm_term'),
    utmContent: text('utm_content'),
    landingPage: text('landing_page'),
    referrer: text('referrer'),
    /** Google click id (gclid) or Meta click id (fbclid). */
    clickId: text('click_id'),
    /** The ad itself, as the client saw it (Meta). `image` is our saved copy, because Meta's picture links expire. */
    ad: jsonb('ad').$type<LeadAd>(),
    /** When the lead passed the firm's first-response time limit without a response (and people were told). */
    responseLateAt: timestamp('response_late_at', { withTimezone: true }),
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
    index('lead_workspace_created_idx').on(t.workspaceId, t.createdAt),
    index('lead_workspace_phone_idx').on(t.workspaceId, t.phone),
    index('lead_workspace_owner_idx').on(t.workspaceId, t.ownerId),
    index('lead_workspace_number_idx').on(t.workspaceId, t.number),
    index('lead_workspace_email_idx').on(t.workspaceId, t.email),
    index('lead_source_idx').on(t.leadSourceId),
  ],
);

/** Timeline entries: notes, calls and automatic change records. */
export const leadActivity = pgTable(
  'lead_activity',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    leadId: uuid('lead_id')
      .notNull()
      .references(() => lead.id, { onDelete: 'cascade' }),
    type: text('type').$type<'note' | 'call' | 'email' | 'whatsapp' | 'instagram' | 'messenger' | 'meeting' | 'sms' | 'created' | 'status' | 'owner' | 'enquiry'>().notNull(),
    body: text('body').notNull().default(''),
    /** For calls: connected, no_answer, busy, switched_off, wrong_number, call_back. */
    outcome: text('outcome'),
    /** A note someone on the team wrote, not a line the app added by itself. */
    written: boolean('written').notNull().default(false),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
      .$defaultFn(() => now()),
  },
  (t) => [index('lead_activity_lead_idx').on(t.leadId, t.createdAt)],
);
