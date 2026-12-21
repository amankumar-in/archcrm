import { now } from '../../lib/clock.js';
// Custom fields (HubSpot's "Properties", Salesforce's custom fields): each firm adds its own fields to any record.
// The values live on the record itself, in its "custom" column, keyed by the field's key.
import { boolean, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth.js';
import { workspace } from './core.js';

export const customFieldObjects = ['lead', 'contact', 'deal', 'project', 'task', 'site_visit'] as const;
export const customFieldTypes = ['text', 'long_text', 'number', 'currency', 'date', 'select', 'multi_select', 'checkbox', 'phone', 'email', 'url', 'user', 'formula'] as const;

export const customField = pgTable(
  'custom_field',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    object: text('object').$type<(typeof customFieldObjects)[number]>().notNull(),
    /** Stable internal name, made from the label once and never changed (HubSpot's internal name). */
    key: text('key').notNull(),
    label: text('label').notNull(),
    type: text('type').$type<(typeof customFieldTypes)[number]>().notNull(),
    /** Choices for select and multi-select, in order. */
    options: jsonb('options').$type<Array<{ key: string; label: string }>>().notNull().default([]),
    /** The group it shows under on the record (HubSpot's property group). */
    groupName: text('group_name').notNull().default('Details'),
    description: text('description'),
    required: boolean('required').notNull().default(false),
    /** Shown in the create panel as well as on the record. */
    showOnCreate: boolean('show_on_create').notNull().default(false),
    /**
     * Dependent choices (Salesforce's dependent picklists): which of this select's options fit each option of another
     * select field. Keys are the other field's option keys.
     */
    dependsOn: jsonb('depends_on').$type<{ field: string; map: Record<string, string[]> } | null>(),
    /** A formula field's sum, using other number and money fields by key, such as {area} * {rate}. */
    formula: text('formula'),
    /** How a formula's result shows: a number or money. */
    formulaFormat: text('formula_format').$type<'number' | 'currency'>(),
    /** Roles (by key) that don't see this field or its values (Salesforce field-level security). Owners always see it. */
    hiddenFromRoles: text('hidden_from_roles').array().notNull().default([]),
    position: integer('position').notNull().default(0),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [uniqueIndex('custom_field_key_idx').on(t.workspaceId, t.object, t.key), index('custom_field_object_idx').on(t.workspaceId, t.object)],
);

/**
 * Site survey checklists (the plan's internal and site-survey forms; Buildertrend and Fieldwire checklists): a firm's
 * own list of checks, readings and photos to take at a site visit, offered on visits of the chosen purposes.
 */
export const visitChecklist = pgTable(
  'visit_checklist',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    /** Visit purposes it is offered for; empty means every visit. */
    purposes: text('purposes').array().notNull().default([]),
    items: jsonb('items').$type<Array<{ id: string; label: string; type: 'check' | 'text' | 'number' | 'choice' | 'photo'; options?: string[]; unit?: string | null; required: boolean }>>().notNull().default([]),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('visit_checklist_idx').on(t.workspaceId)],
);
