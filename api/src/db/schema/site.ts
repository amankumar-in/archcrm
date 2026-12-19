import { now } from '../../lib/clock.js';
// Enquiries from the public website: demo requests and product-update sign-ups.
import { index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

export const siteEnquiry = pgTable(
  'site_enquiry',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    type: text('type').$type<'demo' | 'newsletter'>().notNull(),
    name: text('name'),
    firm: text('firm'),
    email: text('email').notNull(),
    phone: text('phone'),
    city: text('city'),
    teamSize: text('team_size'),
    firmType: text('firm_type'),
    preferredTime: text('preferred_time'),
    message: text('message'),
    utm: text('utm'),
    status: text('status').$type<'new' | 'contacted' | 'closed'>().notNull().default('new'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
      .$defaultFn(() => now()),
  },
  (t) => [index('site_enquiry_created_idx').on(t.createdAt)],
);
