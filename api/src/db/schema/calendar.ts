import { now } from '../../lib/clock.js';
import { project } from './projects.js';
// Calendar events: meetings and other appointments that are not site visits or tasks.
// Site visits, tasks and lead follow-ups keep their own tables and are merged into the calendar view.
import { boolean, date, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth.js';
import { workspace } from './core.js';
import { deal } from './deals.js';
import { lead } from './leads.js';

export const calendarEvent = pgTable(
  'calendar_event',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    /** client_meeting, showroom_visit, vendor_meeting, internal, call, leave, other */
    type: text('type').notNull().default('client_meeting'),
    startAt: timestamp('start_at', { withTimezone: true }).notNull(),
    endAt: timestamp('end_at', { withTimezone: true }).notNull(),
    allDay: boolean('all_day').notNull().default(false),
    location: text('location'),
    notes: text('notes'),
    leadId: uuid('lead_id').references(() => lead.id, { onDelete: 'set null' }),
    dealId: uuid('deal_id').references(() => deal.id, { onDelete: 'set null' }),
    projectId: uuid('project_id').references(() => project.id, { onDelete: 'set null' }),
    /** The organiser. */
    ownerId: text('owner_id').references(() => user.id, { onDelete: 'set null' }),
    /** Other people from the firm who attend (user ids). */
    attendees: text('attendees').array().notNull().default([]),
    /** Guests from Contacts (clients, architects, vendors), invited on WhatsApp or e-mail. */
    guestContacts: uuid('guest_contacts').array().notNull().default([]),
    /** Each guest's answer: yes, no or maybe, by user id. No entry means not answered yet. */
    responses: jsonb('responses').$type<Record<string, 'yes' | 'no' | 'maybe'>>().notNull().default({}),
    /** Minutes before the start to remind the organiser and attendees; null for no reminder. */
    reminderMinutes: integer('reminder_minutes'),
    /** Leave the client out of automatic reminders for this meeting. */
    noClientReminder: boolean('no_client_reminder').notNull().default(false),
    /** Repeats: daily, weekly or monthly, until the given date (inclusive). Edits apply to the whole series. */
    recurrence: text('recurrence').$type<'daily' | 'weekdays' | 'weekly' | 'monthly' | 'monthly_nth' | 'yearly'>(),
    /** Custom repeat (Google's "Custom…"): every N days, weeks, months or years. */
    recurrenceInterval: integer('recurrence_interval').notNull().default(1),
    /** Weekly repeats on these weekdays (0 Sunday to 6 Saturday); empty means the start's weekday. */
    recurrenceDays: integer('recurrence_days').array().notNull().default([]),
    /** Stop after this many meetings (Google's "Ends after N occurrences"). */
    recurrenceCount: integer('recurrence_count'),
    /** Google's event colour: one of the named swatches; null uses the calendar's colour. */
    color: text('color'),
    /** Busy or free: free meetings never count as a clash. */
    showAs: text('show_as').$type<'busy' | 'free'>().notNull().default('busy'),
    /** default, public or private: private shows only "Busy" to people who are not invited. */
    visibility: text('visibility').$type<'default' | 'public' | 'private'>().notNull().default('default'),
    /** The time zone the times were entered in (IANA name). */
    timeZone: text('time_zone').notNull().default('Asia/Kolkata'),
    /** Notifications, minutes before (Google's "Add notification"); reminderMinutes holds the earliest. */
    reminders: integer('reminders').array().notNull().default([]),
    recurrenceUntil: date('recurrence_until'),
    /** Days (in India) skipped in a repeating series: one meeting deleted or moved on its own. */
    exceptions: date('exceptions').array().notNull().default([]),
    /** The same meeting in the owner's Google Calendar (two-way sync), and where it came from. */
    googleEventId: text('google_event_id'),
    source: text('source').$type<'archcrm' | 'google'>().notNull().default('archcrm'),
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
    index('calendar_event_workspace_time_idx').on(t.workspaceId, t.startAt),
    index('calendar_event_lead_idx').on(t.leadId),
    index('calendar_event_deal_idx').on(t.dealId),
  ],
);

/** Secret link to a person's calendar as an .ics feed, so Google Calendar or Outlook can subscribe to it. */
export const calendarFeed = pgTable(
  'calendar_feed',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    token: text('token').notNull().unique(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [uniqueIndex('calendar_feed_member_idx').on(t.workspaceId, t.userId)],
);

/** A person's connected Google Calendar (two-way sync), one per person per firm. */
export const googleCalendarLink = pgTable(
  'google_calendar_link',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    googleEmail: text('google_email'),
    accessToken: text('access_token').notNull(),
    refreshToken: text('refresh_token'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    calendarId: text('calendar_id').notNull().default('primary'),
    /** Google's incremental sync token: only changes since the last pull come back. */
    syncToken: text('sync_token'),
    lastSyncAt: timestamp('last_sync_at', { withTimezone: true }),
    /** Gmail logging (HubSpot's inbox logging): e-mails with the firm's leads and contacts go on their timelines. */
    gmail: boolean('gmail').notNull().default(false),
    gmailHistoryId: text('gmail_history_id'),
    gmailSyncedAt: timestamp('gmail_synced_at', { withTimezone: true }),
    lastError: text('last_error'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [uniqueIndex('google_calendar_link_idx').on(t.workspaceId, t.userId)],
);

/**
 * A booking link (Calendly, HubSpot meetings): a client opens it, picks a free slot of the host's, and the meeting or
 * site visit lands on the host's calendar and the lead.
 */
export const bookingPage = pgTable(
  'booking_page',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    hostId: text('host_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    token: text('token').notNull(),
    name: text('name').notNull(),
    /** meeting: a calendar meeting (office or video); site_visit: a visit to the client's site. */
    kind: text('kind').$type<'meeting' | 'site_visit'>().notNull().default('meeting'),
    durationMinutes: integer('duration_minutes').notNull().default(60),
    bufferMinutes: integer('buffer_minutes').notNull().default(15),
    /** Weekdays (0 Sunday to 6 Saturday) and hours (India time) the host takes bookings. */
    days: integer('days').array().notNull().default([1, 2, 3, 4, 5, 6]),
    startTime: text('start_time').notNull().default('10:00'),
    endTime: text('end_time').notNull().default('18:00'),
    noticeHours: integer('notice_hours').notNull().default(4),
    daysAhead: integer('days_ahead').notNull().default(14),
    location: text('location'),
    intro: text('intro'),
    enabled: boolean('enabled').notNull().default(true),
    bookings: integer('bookings').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [uniqueIndex('booking_page_token_idx').on(t.token), index('booking_page_ws_idx').on(t.workspaceId)],
);

/** Each Gmail message already logged, so a message is logged once per person. */
export const gmailLog = pgTable(
  'gmail_log',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    messageId: text('message_id').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [uniqueIndex('gmail_log_msg_idx').on(t.workspaceId, t.userId, t.messageId)],
);

/** Client reminders already sent, so each is sent once (per record, occurrence start and lead time). */
export const clientReminderSent = pgTable(
  'client_reminder_sent',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id').notNull(),
    recordType: text('record_type').$type<'visit' | 'event'>().notNull(),
    recordId: uuid('record_id').notNull(),
    startAt: timestamp('start_at', { withTimezone: true }).notNull(),
    hours: integer('hours').notNull(),
    channel: text('channel').notNull(),
    error: text('error'),
    sentAt: timestamp('sent_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('client_reminder_once_idx').on(t.recordType, t.recordId, t.startAt, t.hours)],
);
