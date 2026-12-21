import { date, index, integer, jsonb, numeric, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { now } from '../../lib/clock.js';
import { user } from './auth.js';
import { contact } from './contacts.js';
import { workspace } from './core.js';
import { project } from './projects.js';
import { purchaseOrder } from './purchase.js';

const money = (name: string) => numeric(name, { precision: 14, scale: 2, mode: 'number' });
const qty = (name: string) => numeric(name, { precision: 12, scale: 3, mode: 'number' });

/**
 * A material request from site (Powerplay's "Material request"): the supervisor asks for what the site needs, the office
 * approves it and orders it on a purchase order.
 */
export const materialRequest = pgTable(
  'material_request',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    projectId: uuid('project_id')
      .notNull()
      .references(() => project.id, { onDelete: 'cascade' }),
    number: integer('number').notNull(),
    status: text('status').$type<'requested' | 'approved' | 'ordered' | 'rejected'>().notNull().default('requested'),
    neededBy: date('needed_by'),
    items: jsonb('items').$type<Array<{ description: string; unit: string; quantity: number }>>().notNull(),
    note: text('note'),
    rejectReason: text('reject_reason'),
    purchaseOrderId: uuid('purchase_order_id').references(() => purchaseOrder.id, { onDelete: 'set null' }),
    requestedBy: text('requested_by').references(() => user.id, { onDelete: 'set null' }),
    decidedBy: text('decided_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [uniqueIndex('material_request_number_idx').on(t.workspaceId, t.number), index('material_request_project_idx').on(t.projectId)],
);

/**
 * Material used, moved or counted on site. What arrived comes from the deliveries recorded on purchase orders; these
 * rows take material out (used, sent to another site) or correct the count, so stock = received + in - out.
 */
export const siteStockMove = pgTable(
  'site_stock_move',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    projectId: uuid('project_id')
      .notNull()
      .references(() => project.id, { onDelete: 'cascade' }),
    date: date('date').notNull(),
    material: text('material').notNull(),
    unit: text('unit').notNull().default('nos'),
    /** Positive brings stock in, negative takes it out. */
    quantity: qty('quantity').notNull(),
    kind: text('kind').$type<'used' | 'transfer_out' | 'transfer_in' | 'adjust' | 'opening'>().notNull(),
    /** For a transfer: the other site. */
    otherProjectId: uuid('other_project_id').references(() => project.id, { onDelete: 'set null' }),
    note: text('note'),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('site_stock_move_project_idx').on(t.projectId, t.material)],
);

/**
 * A day's labour on site (Powerplay's and Onsite's attendance): how many workers of a trade came, from which
 * contractor, at what daily rate. The amount is a project cost.
 */
export const labourAttendance = pgTable(
  'labour_attendance',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    projectId: uuid('project_id')
      .notNull()
      .references(() => project.id, { onDelete: 'cascade' }),
    date: date('date').notNull(),
    trade: text('trade').notNull(),
    /** The labour contractor (a vendor in Contacts), or empty for the firm's own workers. */
    contractorId: uuid('contractor_id').references(() => contact.id, { onDelete: 'set null' }),
    workers: integer('workers').notNull(),
    /** Half days count as half a worker. */
    halfDays: integer('half_days').notNull().default(0),
    overtimeHours: numeric('overtime_hours', { precision: 6, scale: 2, mode: 'number' }).notNull().default(0),
    dailyRate: money('daily_rate').notNull(),
    amount: money('amount').notNull(),
    note: text('note'),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('labour_attendance_project_idx').on(t.projectId, t.date)],
);
