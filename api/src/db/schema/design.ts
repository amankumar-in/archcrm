// The design brief for a deal (Houzz Pro / Programa client questionnaire): who lives there, the style they like,
// rooms in scope, must-haves, budget and timeline. One per deal; the designer fills it with the client.
import { date, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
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
