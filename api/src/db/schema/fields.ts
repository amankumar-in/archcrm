import { now } from '../../lib/clock.js';
// Custom fields (HubSpot's "Properties", Salesforce's custom fields): each firm adds its own fields to any record.
// The values live on the record itself, in its "custom" column, keyed by the field's key.
import { sql } from 'drizzle-orm';
import { boolean, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth.js';
import { workspace } from './core.js';
import { pipeline } from './deals.js';

export const customFieldObjects = ['lead', 'contact', 'deal', 'project', 'task', 'site_visit'] as const;
/** A built-in record, or a firm's own object ("x_material_sample"). */
export type FieldObjectKey = (typeof customFieldObjects)[number] | `x_${string}`;
/** The records a link field can point to. */
export const linkObjects = ['lead', 'contact', 'deal', 'project'] as const;
export type LinkObjectKey = (typeof linkObjects)[number] | `x_${string}`;
export const customFieldTypes = ['text', 'long_text', 'number', 'currency', 'date', 'select', 'multi_select', 'checkbox', 'phone', 'email', 'url', 'user', 'formula', 'link', 'file', 'location'] as const;

export const customField = pgTable(
  'custom_field',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    object: text('object').$type<FieldObjectKey>().notNull(),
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
    /** A link field's kind of record: lead, contact, deal, project or the firm's own object (Salesforce's lookup). */
    linkObject: text('link_object').$type<LinkObjectKey>(),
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

/**
 * A firm's own kind of record (Salesforce and HubSpot custom objects): material samples, site inspections, warranty
 * claims. Its fields are custom fields on object "x_<key>"; its records can link to a project, contact, deal or lead.
 */
export const customObject = pgTable(
  'custom_object',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    /** "x_material_sample": the custom fields' object, made from the label once. */
    key: text('key').notNull(),
    label: text('label').notNull(),
    labelPlural: text('label_plural').notNull(),
    description: text('description'),
    /** What its records can link to, shown as a list on those records. */
    links: text('links').array().$type<Array<'project' | 'contact' | 'deal' | 'lead'>>().notNull().default([]),
    position: integer('position').notNull().default(0),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [uniqueIndex('custom_object_key_idx').on(t.workspaceId, t.key)],
);

export const customRecord = pgTable(
  'custom_record',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    objectId: uuid('object_id')
      .notNull()
      .references(() => customObject.id, { onDelete: 'cascade' }),
    number: integer('number').notNull(),
    name: text('name').notNull(),
    projectId: uuid('project_id'),
    contactId: uuid('contact_id'),
    dealId: uuid('deal_id'),
    leadId: uuid('lead_id'),
    ownerId: text('owner_id').references(() => user.id, { onDelete: 'set null' }),
    custom: jsonb('custom').$type<Record<string, unknown>>().notNull().default({}),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('custom_record_object_idx').on(t.objectId, t.number), index('custom_record_project_idx').on(t.projectId), index('custom_record_contact_idx').on(t.contactId)],
);

/** A card on a record page: its title (null keeps the page's own) and its fields in order; the firm's own as "custom.key". */
export interface LayoutSection {
  id: string;
  title: string | null;
  fields: string[];
}

/**
 * A page layout (Salesforce page layouts, HubSpot's record customization): the cards on one kind of record page, for a
 * role or everyone, and on deals for one pipeline or all of them.
 * Display only: field-level access (hiddenFromRoles) is what keeps a value from a role.
 */
export const recordLayout = pgTable(
  'record_layout',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    object: text('object').$type<'lead' | 'contact' | 'deal' | 'project'>().notNull(),
    /** A role's key, or "*" for everyone without a layout of their own. */
    roleKey: text('role_key').notNull(),
    /** Deals only: the one pipeline it is for. */
    pipelineId: uuid('pipeline_id').references(() => pipeline.id, { onDelete: 'cascade' }),
    /** Null: the standard page, without the hidden fields. */
    sections: jsonb('sections').$type<LayoutSection[]>(),
    /** Fields left off the page: "budget", or "custom.key" for the firm's own. */
    hidden: text('hidden').array().notNull().default([]),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [
    uniqueIndex('record_layout_idx').on(t.workspaceId, t.object, t.roleKey).where(sql`pipeline_id is null`),
    uniqueIndex('record_layout_pipeline_idx').on(t.workspaceId, t.object, t.roleKey, t.pipelineId).where(sql`pipeline_id is not null`),
  ],
);

/** Files put in a file field. The record's value lists them; a file no record lists is removed after a day. */
export const customFile = pgTable(
  'custom_file',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    fieldId: uuid('field_id')
      .notNull()
      .references(() => customField.id, { onDelete: 'cascade' }),
    fileKey: text('file_key').notNull(),
    fileName: text('file_name').notNull(),
    fileType: text('file_type').notNull(),
    size: integer('size').notNull(),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('custom_file_field_idx').on(t.workspaceId, t.fieldId)],
);

/** One test on a record's field, in a validation rule or an automation. */
export type FieldTest = { field: string; op: (typeof testOps)[number]; value?: string | number | null };
export const testOps = ['is', 'is_not', 'empty', 'not_empty', 'gt', 'lt', 'contains', 'not_contains', 'past', 'future', 'gt_field', 'lt_field', 'shorter', 'longer'] as const;

/**
 * Validation rules (Salesforce's and Zoho CRM's): a record whose fields match the tests is not saved, and the person
 * sees the firm's own message.
 */
export const validationRule = pgTable(
  'validation_rule',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    object: text('object').$type<FieldObjectKey>().notNull(),
    name: text('name').notNull(),
    /** Stop when every test holds, or when any one does. */
    match: text('match').$type<'all' | 'any'>().notNull().default('all'),
    tests: jsonb('tests').$type<FieldTest[]>().notNull(),
    message: text('message').notNull(),
    enabled: boolean('enabled').notNull().default(true),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('validation_rule_object_idx').on(t.workspaceId, t.object)],
);
