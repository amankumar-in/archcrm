// Who agreed to what, when, how, and the words they were shown (docs/research/consent-records.md, DPDP Act 2023).
import { boolean, index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { now } from '../../lib/clock.js';
import { user } from './auth.js';
import { contact } from './contacts.js';
import { workspace } from './core.js';
import { lead } from './leads.js';

/** contact: answering their enquiry and doing their work. offers: marketing. */
export const consentPurposes = ['contact', 'offers'] as const;
export type ConsentPurpose = (typeof consentPurposes)[number];
export const consentWays = ['form', 'booking', 'api', 'whatsapp_reply', 'whatsapp_setting', 'switch', 'call', 'in_person', 'whatsapp', 'email', 'paper'] as const;
export type ConsentWay = (typeof consentWays)[number];

/** A log: lines are only ever added. The latest line for a purpose is where the person stands. */
export const consentRecord = pgTable(
  'consent_record',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    leadId: uuid('lead_id').references(() => lead.id, { onDelete: 'set null' }),
    contactId: uuid('contact_id').references(() => contact.id, { onDelete: 'set null' }),
    /** Consent belongs to the person, so it is found again by their number or e-mail on a later enquiry. */
    phone: text('phone'),
    email: text('email'),
    purpose: text('purpose').$type<ConsentPurpose>().notNull(),
    /** false: they took it back. */
    agreed: boolean('agreed').notNull(),
    way: text('way').$type<ConsentWay>().notNull(),
    /** The form or booking link, by its name at the time. */
    place: text('place'),
    pageUrl: text('page_url'),
    /** The words the person was shown or told. */
    told: text('told'),
    note: text('note'),
    recordedBy: text('recorded_by').references(() => user.id, { onDelete: 'set null' }),
    /** When the person said so, which can be before it was written down here. */
    givenAt: timestamp('given_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [
    index('consent_record_phone_idx').on(t.workspaceId, t.phone),
    index('consent_record_email_idx').on(t.workspaceId, t.email),
    index('consent_record_lead_idx').on(t.leadId),
    index('consent_record_contact_idx').on(t.contactId),
    index('consent_record_time_idx').on(t.workspaceId, t.givenAt),
  ],
);
