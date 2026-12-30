import { now } from '../../lib/clock.js';
// Tenancy and access: workspaces (one per firm), roles, memberships and invitations.
import { sql } from 'drizzle-orm';
import { boolean, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid , numeric } from 'drizzle-orm/pg-core';
import { user } from './auth.js';

export type PortalPart = 'quotes' | 'documents' | 'invoices' | 'photos' | 'value';
export interface PortalSetting {
  welcome?: string | null;
  accent?: string | null;
  hide?: PortalPart[];
}

export const workspace = pgTable('workspace', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  firmType: text('firm_type').notNull(),
  city: text('city'),
  // ---- Our SaaS account for the firm (platform admin, billing) ----
  /** trial, standard, professional or premium (the pricing page). */
  plan: text('plan').notNull().default('trial'),
  /** Paid seats; null means the plan's default. */
  seats: integer('seats'),
  /** File storage in GB set by ArchCRM for this organization; null means the plan's. */
  storageGb: integer('storage_gb'),
  trialEndsAt: timestamp('trial_ends_at', { withTimezone: true }),
  /** Paused by ArchCRM (unpaid, abuse, on request): members can't open the firm until reinstated. */
  suspendedAt: timestamp('suspended_at', { withTimezone: true }),
  suspendReason: text('suspend_reason'),
  /** Our subscription: trialing, active, past_due (a payment failed), cancelled or expired (trial over, unpaid). */
  billingStatus: text('billing_status').notNull().default('trialing'),
  billingCycle: text('billing_cycle').$type<'monthly' | 'yearly'>(),
  razorpaySubscriptionId: text('razorpay_subscription_id'),
  /** The firm's own PayU account, so its clients can pay invoices online (salt encrypted). */
  payuKey: text('payu_key'),
  payuSalt: text('payu_salt'),
  payuMode: text('payu_mode').notNull().default('live'),
  /** New leads must get a first call, message or note within this many minutes (null: no limit). */
  leadResponseMinutes: integer('lead_response_minutes'),
  /** When the limit was set: only leads that came in after it are held to it. */
  leadResponseSince: timestamp('lead_response_since', { withTimezone: true }),
  /**
   * Automatic payment reminders (Zoho Books): days from the due date to e-mail the client about an unpaid invoice,
   * negative before it (−3), 0 on the day, positive after. Empty: off.
   */
  reminderDays: integer('reminder_days').array().notNull().default([]),
  currentPeriodEnd: timestamp('current_period_end', { withTimezone: true }),
  pastDueSince: timestamp('past_due_since', { withTimezone: true }),
  /** Feature switches set by ArchCRM for this firm; a missing key means the plan's default. */
  features: jsonb('features').$type<Record<string, boolean>>().notNull().default({}),
  /** Reminders to clients before site visits and meetings (Calendly's workflows), by WhatsApp template or SMS. */
  /** Words shown on booking pages, and on forms without their own: the privacy note, and the tick box for offers. */
  consentWording: jsonb('consent_wording').$type<{ notice?: string | null; offers?: string | null }>().notNull().default({}),
  /** WhatsApp notifications to the firm's own people: on or off, and the last problem in sending one. */
  teamWhatsapp: jsonb('team_whatsapp').$type<{ on: boolean; problem?: string | null; problemAt?: string | null }>().notNull().default({ on: false }),
  clientReminders: jsonb('client_reminders').$type<{ on: boolean; channel: 'whatsapp' | 'sms'; hours: number[]; template?: { name: string; language: string } | null } | null>(),
  // Details printed on quotations and invoices.
  legalName: text('legal_name'),
  gstin: text('gstin'),
  /** GST rates offered on quotations. GST 2.0 (22 Sep 2025): 0, 5, 18 and 40%. */
  /** Deal value set from an accepted quotation: false = before GST (taxable value), true = including GST. */
  dealValueIncludesGst: boolean('deal_value_includes_gst').notNull().default(false),
  /** The firm's Google review link, used in the review ask when a project is completed. */
  googleReviewUrl: text('google_review_url'),
  /** Purchase orders above this total (₹, incl. GST) wait for an owner's approval before they can be sent; null = no approval. */
  poApprovalLimit: integer('po_approval_limit'),
  /** Expenses above this amount (₹) wait for approval before they count; 0 = every expense, null = no approval. */
  expenseApprovalLimit: integer('expense_approval_limit'),
  /** Invoices above this total (₹) go to an owner before they are issued; null = no approval. */
  invoiceApprovalLimit: integer('invoice_approval_limit'),
  /** The look of printed invoices: standard, compact (no GST table) or detailed (HSN summary, signature, UPI QR). */
  invoiceTemplate: text('invoice_template').notNull().default('standard'),
  /** Quote preferences (Zoho's Settings > Quotes): numbering, validity, what clients may do, conversion, layout. */
  quotePrefix: text('quote_prefix').notNull().default('Q'),
  quoteNextNumber: integer('quote_next_number'),
  /** Where this organization's invoice count begins (INV/2627/41083). Chosen when its first invoice is numbered. */
  invoiceStart: integer('invoice_start'),
  quoteValidityDays: integer('quote_validity_days').notNull().default(30),
  quoteClientAccept: boolean('quote_client_accept').notNull().default(true),
  quoteEditAccepted: boolean('quote_edit_accepted').notNull().default(false),
  quoteAutoInvoice: text('quote_auto_invoice').$type<'none' | 'draft' | 'issue'>().notNull().default('none'),
  quoteHideZero: boolean('quote_hide_zero').notNull().default(false),
  quoteTemplate: text('quote_template').$type<'standard' | 'compact' | 'detailed'>().notNull().default('standard'),
  /** The client and vendor pages: a welcome line, their colour (the quotation colour until chosen) and what is left off. */
  portal: jsonb('portal').$type<PortalSetting>().notNull().default({}),
  /** The organization's own questions on the design questionnaire. */
  questionnaireExtra: jsonb('questionnaire_extra').$type<Array<{ id: string; section: string; label: string; type: 'text' | 'long' | 'number' | 'date' | 'yesno' | 'one' | 'many'; options?: string[] }>>().notNull().default([]),
  quoteAccent: text('quote_accent').notNull().default('blue'),
  /** Quotes above this total, or with a discount above this percent, wait for an owner's approval before sending. */
  quoteApprovalLimit: integer('quote_approval_limit'),
  quoteMaxDiscount: numeric('quote_max_discount', { precision: 5, scale: 2, mode: 'number' }),
  defaultQuoteNotes: text('default_quote_notes'),
  defaultQuoteTerms: text('default_quote_terms'),
  /** When the starter quotation catalogue (work types, tiers, brands, templates) was added. */
  quoteCatalogueSeededAt: timestamp('quote_catalogue_seeded_at', { withTimezone: true }),
  gstRates: numeric('gst_rates', { precision: 5, scale: 2, mode: 'number' }).array().notNull().default(sql`'{0,5,18,40}'::numeric[]`),
  pan: text('pan'),
  addressLine: text('address_line'),
  state: text('state'),
  pincode: text('pincode'),
  phone: text('phone'),
  email: text('email'),
  website: text('website'),
  // Payment details printed on quotations and invoices.
  bankAccountName: text('bank_account_name'),
  bankAccountNumber: text('bank_account_number'),
  bankIfsc: text('bank_ifsc'),
  bankName: text('bank_name'),
  bankBranch: text('bank_branch'),
  upiId: text('upi_id'),
  /** Storage key of the firm's logo under UPLOAD_DIR. */
  logoKey: text('logo_key'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
      .$defaultFn(() => now()),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
      .$defaultFn(() => now())
    .$onUpdate(() => now()),
});

/**
 * A branch or office of the firm (Zoho Books' Locations). There are none until the firm adds its second office; then the
 * first one, marked primary, stands for the firm itself and prints the organization's own details. Every other branch has
 * its own address, GSTIN and invoice numbers.
 */
export const branch = pgTable(
  'branch',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    /** Two or three letters that start this branch's invoice numbers (BLR-IN/2627/0001). Empty on the primary. */
    code: text('code').notNull().default(''),
    isPrimary: boolean('is_primary').notNull().default(false),
    addressLine: text('address_line'),
    city: text('city'),
    state: text('state'),
    pincode: text('pincode'),
    phone: text('phone'),
    email: text('email'),
    gstin: text('gstin'),
    /** Closed branches keep their records and leave the pickers. */
    closedAt: timestamp('closed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [uniqueIndex('branch_code_idx').on(t.workspaceId, t.code), uniqueIndex('branch_primary_idx').on(t.workspaceId).where(sql`is_primary`)],
);

export const role = pgTable(
  'role',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    key: text('key').notNull(),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    isSystem: boolean('is_system').notNull().default(false),
    /** Display order in lists; default roles come first in a fixed order. */
    position: integer('position').notNull().default(100),
    permissions: text('permissions')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    recordAccess: text('record_access').$type<'own' | 'team' | 'branch' | 'all'>().notNull().default('own'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
      .$defaultFn(() => now()),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$defaultFn(() => now())
      .$onUpdate(() => now()),
  },
  (table) => [uniqueIndex('role_workspace_key_idx').on(table.workspaceId, table.key)],
);

export const membership = pgTable(
  'membership',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    roleId: uuid('role_id')
      .notNull()
      .references(() => role.id, { onDelete: 'restrict' }),
    status: text('status').$type<'active' | 'deactivated'>().notNull().default('active'),
    /** Who this person reports to. Empty means their team's lead (Settings > Users and teams). */
    managerId: text('manager_id').references(() => user.id, { onDelete: 'set null' }),
    /** The branch they work from; their new records start there. */
    branchId: uuid('branch_id').references(() => branch.id, { onDelete: 'set null' }),
    /** Which notifications this person wants, by category (false turns one off). Missing means on. */
    /** The number this person gets WhatsApp notifications on. Only they set it. */
    alertPhone: text('alert_phone'),
    notifyPrefs: jsonb('notify_prefs').$type<Record<string, boolean>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
      .$defaultFn(() => now()),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$defaultFn(() => now())
      .$onUpdate(() => now()),
  },
  (table) => [
    uniqueIndex('membership_workspace_user_idx').on(table.workspaceId, table.userId),
    index('membership_user_idx').on(table.userId),
  ],
);

export const invitation = pgTable(
  'invitation',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    roleId: uuid('role_id')
      .notNull()
      .references(() => role.id, { onDelete: 'cascade' }),
    /** Where they will sit once they join: who they report to and their teams. */
    managerId: text('manager_id').references(() => user.id, { onDelete: 'set null' }),
    branchId: uuid('branch_id').references(() => branch.id, { onDelete: 'set null' }),
    teamIds: uuid('team_ids').array().notNull().default(sql`'{}'::uuid[]`),
    token: text('token').notNull().unique(),
    invitedBy: text('invited_by')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
      .$defaultFn(() => now()),
  },
  (table) => [index('invitation_workspace_idx').on(table.workspaceId)],
);

/** The firm's own audit log (plan section 5): settings, access and data changes made by its people. */
export const firmAudit = pgTable(
  'firm_audit',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
    action: text('action').notNull(),
    /** What it was done to, as people read it ("Role: Site supervisor", "Contact C-0012"). */
    target: text('target'),
    detail: jsonb('detail').$type<Record<string, unknown>>().notNull().default({}),
    ip: text('ip'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('firm_audit_ws_idx').on(t.workspaceId, t.createdAt)],
);
