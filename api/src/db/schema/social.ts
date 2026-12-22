// Instagram and Messenger conversations. The words live on the lead's or contact's timeline, like WhatsApp; these tables
// say who the person is on each app and which line came from which message.
import { index, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { now } from '../../lib/clock.js';
import { metaPage } from './capture.js';
import { contact } from './contacts.js';
import { workspace } from './core.js';
import { lead } from './leads.js';

export type SocialChannel = 'instagram' | 'messenger';

/** One person writing to one Page or Instagram account. Belongs to a lead or a contact. */
export const socialChat = pgTable(
  'social_chat',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id').notNull().references(() => workspace.id, { onDelete: 'cascade' }),
    metaPageId: uuid('meta_page_id').notNull().references(() => metaPage.id, { onDelete: 'cascade' }),
    channel: text('channel').$type<SocialChannel>().notNull(),
    /** The id Meta gives this person for this Page. */
    personId: text('person_id').notNull(),
    name: text('name'),
    username: text('username'),
    leadId: uuid('lead_id').references(() => lead.id, { onDelete: 'cascade' }),
    contactId: uuid('contact_id').references(() => contact.id, { onDelete: 'cascade' }),
    lastReceivedAt: timestamp('last_received_at', { withTimezone: true }),
    /** Until when Meta allows a reply: 24 hours after their last message, 7 days after they came from an ad. */
    replyUntil: timestamp('reply_until', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [uniqueIndex('social_chat_person_idx').on(t.metaPageId, t.channel, t.personId), index('social_chat_lead_idx').on(t.leadId), index('social_chat_contact_idx').on(t.contactId)],
);

/** One message, so a repeat delivery is ignored and a message the person deletes can be found and removed. */
export const socialMessage = pgTable(
  'social_message',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id').notNull().references(() => workspace.id, { onDelete: 'cascade' }),
    chatId: uuid('chat_id').notNull().references(() => socialChat.id, { onDelete: 'cascade' }),
    mid: text('mid').notNull(),
    /** The timeline line, in lead_activity or contact_activity. */
    activityId: uuid('activity_id'),
    documentIds: uuid('document_ids').array(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [uniqueIndex('social_message_mid_idx').on(t.chatId, t.mid)],
);
