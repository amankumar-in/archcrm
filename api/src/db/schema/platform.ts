import { now } from '../../lib/clock.js';
// Platform administration (ArchCRM staff). Separate from CRM users and their sessions.
import { index, integer, jsonb, numeric, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth.js';
import { workspace } from './core.js';

export const platformAdmin = pgTable('platform_admin', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  passwordHash: text('password_hash').notNull(),
  lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
      .$defaultFn(() => now()),
});

export const platformSession = pgTable(
  'platform_session',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    adminId: uuid('admin_id')
      .notNull()
      .references(() => platformAdmin.id, { onDelete: 'cascade' }),
    /** SHA-256 of the session token; the token itself is only in the admin's cookie. */
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
      .$defaultFn(() => now()),
  },
  (t) => [index('platform_session_admin_idx').on(t.adminId)],
);

/** Notices from ArchCRM to firms (maintenance, new features), shown as a banner in the app. */
export const platformAnnouncement = pgTable('platform_announcement', {
  id: uuid('id').primaryKey().defaultRandom(),
  title: text('title').notNull(),
  body: text('body'),
  /** info, warning or success. */
  tone: text('tone').notNull().default('info'),
  /** Firms it goes to; empty means every firm. */
  workspaceIds: uuid('workspace_ids').array().notNull().default([]),
  startsAt: timestamp('starts_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  endsAt: timestamp('ends_at', { withTimezone: true }),
  createdBy: uuid('created_by'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
});

/** Everything a platform admin changes on a firm, for accountability. */
export const platformAudit = pgTable(
  'platform_audit',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    adminId: uuid('admin_id').notNull(),
    adminEmail: text('admin_email').notNull(),
    action: text('action').notNull(),
    workspaceId: uuid('workspace_id'),
    detail: jsonb('detail').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('platform_audit_ws_idx').on(t.workspaceId, t.createdAt)],
);

/** Discount codes for our subscriptions (launch offers, partner firms). */
export const saasCoupon = pgTable('saas_coupon', {
  id: uuid('id').primaryKey().defaultRandom(),
  code: text('code').notNull().unique(),
  percentOff: integer('percent_off').notNull(),
  validUntil: timestamp('valid_until', { withTimezone: true }),
  maxUses: integer('max_uses'),
  uses: integer('uses').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
});

/** Our GST tax invoices to firms, one per subscription charge. */
export const saasInvoice = pgTable(
  'saas_invoice',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id').notNull(),
    /** ARC/2026-27/0001 */
    number: text('number').notNull().unique(),
    plan: text('plan').notNull(),
    cycle: text('cycle').notNull(),
    seats: integer('seats').notNull(),
    buyerName: text('buyer_name').notNull(),
    buyerGstin: text('buyer_gstin'),
    buyerState: text('buyer_state'),
    taxable: numeric('taxable', { precision: 14, scale: 2, mode: 'number' }).notNull(),
    cgst: numeric('cgst', { precision: 14, scale: 2, mode: 'number' }).notNull().default(0),
    sgst: numeric('sgst', { precision: 14, scale: 2, mode: 'number' }).notNull().default(0),
    igst: numeric('igst', { precision: 14, scale: 2, mode: 'number' }).notNull().default(0),
    total: numeric('total', { precision: 14, scale: 2, mode: 'number' }).notNull(),
    couponCode: text('coupon_code'),
    razorpayPaymentId: text('razorpay_payment_id'),
    periodStart: timestamp('period_start', { withTimezone: true }),
    periodEnd: timestamp('period_end', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('saas_invoice_ws_idx').on(t.workspaceId, t.createdAt), uniqueIndex('saas_invoice_payment_idx').on(t.razorpayPaymentId)],
);

/**
 * "Log in as" from the platform admin app (docs/research/support-login.md). Kept apart from the sign-in sessions, so it
 * can't be renewed and never touches the person's own. The row is also the record of who, whom, when and why.
 */
export const supportSession = pgTable(
  'support_session',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    adminId: uuid('admin_id').notNull(),
    adminEmail: text('admin_email').notNull(),
    /** The admin's own login. When that ends, so does this. */
    platformSessionId: uuid('platform_session_id').notNull(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    reason: text('reason').notNull(),
    /** SHA-256 of the one-time token in the link, and until when it can be used. */
    linkHash: text('link_hash').notNull().unique(),
    linkExpiresAt: timestamp('link_expires_at', { withTimezone: true }).notNull(),
    /** SHA-256 of the session's own token, set when the link is used. */
    tokenHash: text('token_hash').unique(),
    startedAt: timestamp('started_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('support_session_admin_idx').on(t.platformSessionId)],
);
