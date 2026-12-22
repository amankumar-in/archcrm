import { now } from '../../lib/clock.js';
// Teams (HubSpot teams, Salesforce role hierarchy lite): people grouped so a role with "team" record access sees
// the records of everyone on their teams.
import { type AnyPgColumn, index, pgTable, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth.js';
import { workspace } from './core.js';

export const team = pgTable(
  'team',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    /** The team lead, shown first and named on reports. */
    leadId: text('lead_id').references(() => user.id, { onDelete: 'set null' }),
    /** The team this one is under. */
    parentId: uuid('parent_id').references((): AnyPgColumn => team.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('team_workspace_idx').on(t.workspaceId)],
);

export const teamMember = pgTable(
  'team_member',
  {
    teamId: uuid('team_id')
      .notNull()
      .references(() => team.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
  },
  (t) => [primaryKey({ columns: [t.teamId, t.userId] }), index('team_member_user_idx').on(t.userId)],
);
