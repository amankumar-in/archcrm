import { now } from '../../lib/clock.js';
// Tasks: to-dos for a person, optionally linked to a lead, deal or site visit.
import { bigint, boolean, doublePrecision, index, integer, pgTable, text, timestamp, uuid, jsonb } from 'drizzle-orm/pg-core';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import { project, projectStage } from './projects.js';
import { user } from './auth.js';
import { workspace } from './core.js';
import { deal } from './deals.js';
import { lead } from './leads.js';
import { siteVisit } from './visits.js';
import { contact } from './contacts.js';

export const task = pgTable(
  'task',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    /** Short sequential number per firm, shown as T-123. */
    number: integer('number'),
    title: text('title').notNull(),
    /** Description. */
    notes: text('notes'),
    /** Board column. Its category (todo, doing, done) keeps `status` (open/done) in step. */
    statusId: uuid('status_id').references(() => taskStatus.id, { onDelete: 'set null' }),
    /** Order inside a column (lower is higher). */
    position: doublePrecision('position').notNull().default(0),
    /** Label ids. */
    labels: uuid('labels').array().notNull().default([]),
    /** Where on site: the room or area (Master bedroom, Kitchen, First floor). */
    location: text('location'),
    /** Flagged as needing attention (Jira flag). */
    flagged: boolean('flagged').notNull().default(false),
    projectId: uuid('project_id').references(() => project.id, { onDelete: 'cascade' }),
    /** Values of the firm's custom fields, keyed by field key. */
    custom: jsonb('custom').$type<Record<string, unknown>>().notNull().default({}),
    watchers: text('watchers').array().notNull().default([]),
    /**
     * Repeat rule (Asana's Set to repeat): every n days, weeks (on weekdays 0-6, Sunday 0), months or years from the
     * due date, or n days after it is done. Ticking it done creates the next one.
     */
    recurrence: jsonb('recurrence').$type<{ every: 'day' | 'week' | 'month' | 'year' | 'after_done'; interval: number; weekdays?: number[] } | null>(),
    /** Remind the assignee this many minutes before the due time (0 = at the due time). */
    remindBefore: integer('remind_before'),
    reminderSentAt: timestamp('reminder_sent_at', { withTimezone: true }),
    /** Tasks that must be finished first (Jira's "is blocked by", Asana's dependencies). */
    blockedBy: uuid('blocked_by').array().notNull().default([]),
    dueAt: timestamp('due_at', { withTimezone: true }),
    priority: text('priority').$type<'urgent' | 'high' | 'normal' | 'low'>().notNull().default('normal'),
    status: text('status').$type<'open' | 'done'>().notNull().default('open'),
    /** A subtask's parent task (Jira and Asana subtasks: their own person, due date and status). One level only. */
    parentId: uuid('parent_id').references((): AnyPgColumn => task.id, { onDelete: 'cascade' }),
    assignedTo: text('assigned_to').references(() => user.id, { onDelete: 'set null' }),
    // Set null, not cascade: deleting a lead must never delete project work that carries it (spine rule).
    leadId: uuid('lead_id').references(() => lead.id, { onDelete: 'set null' }),
    dealId: uuid('deal_id').references(() => deal.id, { onDelete: 'set null' }),
    /** A person or company from Contacts (HubSpot links tasks to contacts as well as deals). */
    contactId: uuid('contact_id').references(() => contact.id, { onDelete: 'set null' }),
    /** The project stage this task belongs to, so the board can group by stage. */
    stageId: uuid('stage_id').references(() => projectStage.id, { onDelete: 'set null' }),
    visitId: uuid('visit_id').references(() => siteVisit.id, { onDelete: 'cascade' }),
    /** Tasks made from a client's answer on a document; closed automatically when the next revision is sent or approved. */
    documentId: uuid('document_id'),
    completedAt: timestamp('completed_at', { withTimezone: true }),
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
    index('task_workspace_assigned_idx').on(t.workspaceId, t.assignedTo, t.status),
    index('task_lead_idx').on(t.leadId),
    index('task_contact_idx').on(t.contactId),
    index('task_deal_idx').on(t.dealId),
    index('task_board_idx').on(t.workspaceId, t.statusId, t.position),
    index('task_project_idx').on(t.projectId),
  ],
);

/** Board columns. Every firm has its own; the category says what the column means. */
export const taskStatus = pgTable(
  'task_status',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    category: text('category').$type<'todo' | 'doing' | 'done'>().notNull(),
    position: integer('position').notNull(),
    /** Most cards the column should hold (Jira WIP limit); the header turns red above it. */
    wipLimit: integer('wip_limit'),
  },
  (t) => [index('task_status_workspace_idx').on(t.workspaceId, t.position)],
);

/** Tags for tasks: the kind of work (Call, Meeting, Site visit), a trade, or anything the organization wants. */
export const taskIcons = ['call', 'meeting', 'discussion', 'visit', 'reminder', 'purchase', 'money', 'design'] as const;
export type TaskIcon = (typeof taskIcons)[number];
export const taskLabel = pgTable(
  'task_label',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    /** One of the ADS accent colour names: blue, green, orange, red, teal, lime, magenta, yellow, gray. */
    color: text('color').notNull().default('blue'),
    /** A picture for a kind of task, shown on its card: call, meeting, discussion, visit, reminder. Null has none. */
    icon: text('icon').$type<TaskIcon | null>(),
  },
  (t) => [index('task_label_workspace_idx').on(t.workspaceId)],
);

/** Checklist items (subtasks) on a task. */
export const taskCheckItem = pgTable(
  'task_check_item',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    taskId: uuid('task_id')
      .notNull()
      .references(() => task.id, { onDelete: 'cascade' }),
    text: text('text').notNull(),
    done: boolean('done').notNull().default(false),
    position: integer('position').notNull(),
  },
  (t) => [index('task_check_item_task_idx').on(t.taskId, t.position)],
);

/** Comments, with @mentions (user ids). */
export const taskComment = pgTable(
  'task_comment',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    taskId: uuid('task_id')
      .notNull()
      .references(() => task.id, { onDelete: 'cascade' }),
    body: text('body').notNull(),
    mentions: text('mentions').array().notNull().default([]),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
    editedAt: timestamp('edited_at', { withTimezone: true }),
  },
  (t) => [index('task_comment_task_idx').on(t.taskId, t.createdAt)],
);

export const taskAttachment = pgTable(
  'task_attachment',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    taskId: uuid('task_id')
      .notNull()
      .references(() => task.id, { onDelete: 'cascade' }),
    fileName: text('file_name').notNull(),
    mimeType: text('mime_type').notNull(),
    sizeBytes: bigint('size_bytes', { mode: 'number' }).notNull(),
    storageKey: text('storage_key').notNull(),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('task_attachment_task_idx').on(t.taskId)],
);

/** What happened to a task: created, moved, assigned, due date changed, completed… */
export const taskActivity = pgTable(
  'task_activity',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    taskId: uuid('task_id')
      .notNull()
      .references(() => task.id, { onDelete: 'cascade' }),
    body: text('body').notNull(),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('task_activity_task_idx').on(t.taskId, t.createdAt)],
);
