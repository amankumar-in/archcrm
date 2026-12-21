import { now } from '../../lib/clock.js';
// No-code automation (HubSpot workflows, Salesforce Flow lite, Pipedrive automations): when a record is created,
// changed or reaches a stage, and its conditions hold, run actions such as assigning, creating a task or a webhook.
import { boolean, index, integer, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth.js';
import { workspace } from './core.js';

export type AutomationObject = 'lead' | 'deal' | 'contact' | 'project' | 'task';
export type AutomationTrigger = { type: 'created' } | { type: 'updated'; field?: string | null } | { type: 'stage_entered'; stageId: string };
export type AutomationCondition = { field: string; op: 'is' | 'is_not' | 'empty' | 'not_empty' | 'gt' | 'lt' | 'contains'; value?: string | number | null };
export type AutomationAction =
  | { type: 'assign'; userIds: string[] }
  | { type: 'create_task'; title: string; dueInDays?: number | null; assignTo?: 'owner' | string | null; priority?: 'low' | 'medium' | 'high' | null }
  | { type: 'update_field'; field: string; value: unknown }
  | { type: 'notify'; to: 'owner' | string; message: string }
  | { type: 'add_note'; body: string }
  | { type: 'webhook'; url: string };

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
    recordId: uuid('record_id').notNull(),
    recordLabel: text('record_label'),
    status: text('status').$type<'done' | 'skipped' | 'failed'>().notNull(),
    /** What each action did, or why it failed. */
    log: jsonb('log').$type<string[]>().notNull().default([]),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('automation_run_idx').on(t.automationId, t.createdAt)],
);
