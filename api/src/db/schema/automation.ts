import { now } from '../../lib/clock.js';
// No-code automation (HubSpot workflows, Salesforce Flow lite, Pipedrive automations): when a record is created,
// changed or reaches a stage, and its conditions hold, run actions such as assigning, creating a task or a webhook.
import { boolean, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth.js';
import type { CampaignParam } from './campaigns.js';
import { workspace } from './core.js';
import type { FieldTest } from './fields.js';

export type AutomationObject = 'lead' | 'deal' | 'contact' | 'project' | 'task';
export type AutomationTrigger =
  | { type: 'created' }
  | { type: 'updated'; field?: string | null }
  | { type: 'stage_entered'; stageId: string }
  /** Days before (below zero), on or after a date field, at a time of day in India. */
  | { type: 'date'; field: string; days: number; time: string; yearly?: boolean }
  /** So many days after a deal entered a stage, while it is still there. */
  | { type: 'in_stage'; stageId: string; days: number; time: string }
  /** A website form or landing page was filled in: any, or one (a lead source's id). */
  | { type: 'form_submitted'; formId?: string | null }
  /** Another system sent a message to this automation's address; one field of it finds the record. */
  | { type: 'webhook'; by: 'phone' | 'email' | 'id'; field: string };
export type AutomationCondition = FieldTest;
export type AutomationAction =
  | { type: 'assign'; userIds: string[] }
  | { type: 'create_task'; title: string; dueInDays?: number | null; assignTo?: 'owner' | string | null; priority?: 'low' | 'medium' | 'high' | null }
  | { type: 'update_field'; field: string; value: unknown }
  | { type: 'notify'; to: 'owner' | string; message: string }
  | { type: 'add_note'; body: string }
  | { type: 'webhook'; url: string }
  | { type: 'whatsapp'; template: { name: string; language: string; body: string; params: CampaignParam[] } }
  | { type: 'email'; subject: string; body: string }
  /** The steps after it wait for the first answer. "manager" is whoever the record's owner reports to. */
  | { type: 'approval'; to: string[]; message: string };
export type AutomationRunStatus = 'running' | 'waiting' | 'done' | 'skipped' | 'failed' | 'rejected';

export const automation = pgTable(
  'automation',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    object: text('object').$type<AutomationObject>().notNull(),
    trigger: jsonb('trigger').$type<AutomationTrigger>().notNull(),
    conditions: jsonb('conditions').$type<AutomationCondition[]>().notNull().default([]),
    actions: jsonb('actions').$type<AutomationAction[]>().notNull().default([]),
    enabled: boolean('enabled').notNull().default(true),
    /** Round-robin position for "assign" actions. */
    cursor: integer('cursor').notNull().default(0),
    /** The secret part of the address another system sends messages to. */
    hookToken: text('hook_token').unique(),
    /** The last message received there, field by field, to choose from when setting it up. */
    lastHook: jsonb('last_hook').$type<{ at: string; fields: Record<string, string> } | null>(),
    /** Switched on, or its start changed. Dates that came due before this are left alone. */
    activeSince: timestamp('active_since', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()).$onUpdateFn(() => now()),
  },
  (t) => [index('automation_lookup_idx').on(t.workspaceId, t.object)],
);

export const automationRun = pgTable(
  'automation_run',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    automationId: uuid('automation_id')
      .notNull()
      .references(() => automation.id, { onDelete: 'cascade' }),
    /** Empty when an incoming message matched no record. */
    recordId: uuid('record_id'),
    recordLabel: text('record_label'),
    status: text('status').$type<AutomationRunStatus>().notNull(),
    /** Names what started it, so one date starts one run. */
    key: text('key'),
    /** The steps as they were when it started, and the one it is at. */
    steps: jsonb('steps').$type<AutomationAction[]>().notNull().default([]),
    nextStep: integer('next_step').notNull().default(0),
    actorId: text('actor_id').references(() => user.id, { onDelete: 'set null' }),
    /** The fields of the message that started it. */
    message: jsonb('message').$type<Record<string, string> | null>(),
    /** When it last did something: a run cut off by a restart is found by this. */
    activeAt: timestamp('active_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
    /** Whether a step failed, and whether any did something. */
    failed: boolean('failed').notNull().default(false),
    worked: boolean('worked').notNull().default(false),
    /** What each action did, or why it failed. */
    log: jsonb('log').$type<string[]>().notNull().default([]),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('automation_run_idx').on(t.automationId, t.createdAt), uniqueIndex('automation_run_key').on(t.automationId, t.recordId, t.key), index('automation_run_active_idx').on(t.status, t.activeAt)],
);

/** An approval a run is waiting for. */
export const automationApproval = pgTable(
  'automation_approval',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    runId: uuid('run_id')
      .notNull()
      .references(() => automationRun.id, { onDelete: 'cascade' }),
    object: text('object').$type<AutomationObject>().notNull(),
    recordId: uuid('record_id').notNull(),
    recordLabel: text('record_label').notNull(),
    message: text('message').notNull(),
    approverIds: jsonb('approver_ids').$type<string[]>().notNull(),
    status: text('status').$type<'pending' | 'approved' | 'rejected'>().notNull().default('pending'),
    comment: text('comment'),
    decidedBy: text('decided_by').references(() => user.id, { onDelete: 'set null' }),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('automation_approval_idx').on(t.workspaceId, t.status)],
);
