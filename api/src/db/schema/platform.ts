import { now } from '../../lib/clock.js';
// Platform administration (ArchCRM staff). Separate from CRM users and their sessions.
import { index, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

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
