import { now } from '../../lib/clock.js';
// Platform administration (ArchCRM staff). Separate from CRM users and their sessions.
import { index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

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
