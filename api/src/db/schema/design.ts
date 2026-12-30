// The design brief for a deal (Houzz Pro / Programa client questionnaire): who lives there, the style they like,
// rooms in scope, must-haves, budget and timeline. One per deal; the designer fills it with the client.
import type { DesignLine } from '../../modules/design-list.js';
import { date, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { lead } from './leads.js';
import { now } from '../../lib/clock.js';
import { user } from './auth.js';
import { workspace } from './core.js';
import { deal } from './deals.js';

export const designBrief = pgTable(
  'design_brief',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    dealId: uuid('deal_id')
      .notNull()
      .references(() => deal.id, { onDelete: 'cascade' }),
    rooms: text('rooms').array().notNull().default([]),
    styles: text('styles').array().notNull().default([]),
    household: text('household'),
    lifestyle: text('lifestyle'),
    colours: text('colours'),
    materialsLiked: text('materials_liked'),
    avoid: text('avoid'),
    mustHaves: text('must_haves'),
    storage: text('storage'),
    vastu: text('vastu'),
    budget: text('budget'),
    moveIn: date('move_in'),
    references: text('references'),
    notes: text('notes'),
    updatedBy: text('updated_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$defaultFn(() => now())
      .$onUpdate(() => now()),
  },
  (t) => [uniqueIndex('design_brief_deal_idx').on(t.dealId)],
);

/**
 * The client questionnaire before design work: one per lead (or per pipeline row that never had a lead). The client
 * fills it in on a link and the team fills it in too; answers are merged question by question.
 */
export const questionnaire = pgTable(
  'questionnaire',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    leadId: uuid('lead_id').references(() => lead.id, { onDelete: 'cascade' }),
    dealId: uuid('deal_id').references(() => deal.id, { onDelete: 'cascade' }),
    answers: jsonb('answers').$type<Record<string, unknown>>().notNull().default({}),
    /** Never shown to the client. */
    internalNotes: text('internal_notes'),
    designerName: text('designer_name'),
    /** The team member doing the design. `designerName` is what was typed before this existed. */
    designerId: text('designer_id').references(() => user.id, { onDelete: 'set null' }),
    shareToken: text('share_token').unique(),
    /** The client's confirmation: their typed name and when they gave it. */
    signedName: text('signed_name'),
    signedAt: timestamp('signed_at', { withTimezone: true }),
    updatedBy: text('updated_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()).$onUpdate(() => now()),
  },
  (t) => [uniqueIndex('questionnaire_lead_idx').on(t.leadId), uniqueIndex('questionnaire_deal_idx').on(t.dealId)],
);

/** The material list of a design: one per lead (or per pipeline row that never had a lead), written by the designer. */
export const designList = pgTable(
  'design_list',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    leadId: uuid('lead_id').references(() => lead.id, { onDelete: 'cascade' }),
    dealId: uuid('deal_id').references(() => deal.id, { onDelete: 'cascade' }),
    lines: jsonb('lines').$type<DesignLine[]>().notNull().default([]),
    /** Counts saves, so two people writing at once do not overwrite each other. */
    version: integer('version').notNull().default(0),
    handedOverAt: timestamp('handed_over_at', { withTimezone: true }),
    handedOverBy: text('handed_over_by').references(() => user.id, { onDelete: 'set null' }),
    updatedBy: text('updated_by').references(() => user.id, { onDelete: 'set null' }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()).$onUpdate(() => now()),
  },
  (t) => [uniqueIndex('design_list_lead_idx').on(t.leadId), uniqueIndex('design_list_deal_idx').on(t.dealId)],
);
