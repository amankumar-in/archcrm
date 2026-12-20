import { now } from '../../lib/clock.js';
// Purchase orders to vendors against a project, with GST, and goods received against each line.
import { date, index, integer, jsonb, numeric, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth.js';
import { contact } from './contacts.js';
import { workspace } from './core.js';
import { project } from './projects.js';

const money = (name: string) => numeric(name, { precision: 14, scale: 2, mode: 'number' });

export const purchaseOrder = pgTable(
  'purchase_order',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    /** Shown as PO-0001. */
    number: integer('number').notNull(),
    projectId: uuid('project_id').references(() => project.id, { onDelete: 'set null' }),
    /** Project budget head this order is charged to (Civil, Electrical…), for budget vs actual. */
    costCode: text('cost_code'),
    vendorId: uuid('vendor_id').references(() => contact.id, { onDelete: 'set null' }),
    vendorName: text('vendor_name').notNull(),
    vendorGstin: text('vendor_gstin'),
    vendorPhone: text('vendor_phone'),
    /** Vendor's state: same as the firm's gives CGST + SGST, otherwise IGST. */
    vendorState: text('vendor_state'),
    status: text('status').$type<'draft' | 'sent' | 'partly_received' | 'received' | 'cancelled'>().notNull().default('draft'),
    orderDate: date('order_date').notNull(),
    expectedDate: date('expected_date'),
    deliveryAddress: text('delivery_address'),
    notes: text('notes'),
    terms: text('terms'),
    subtotal: money('subtotal').notNull().default(0),
    discountTotal: money('discount_total').notNull().default(0),
    taxable: money('taxable').notNull().default(0),
    cgst: money('cgst').notNull().default(0),
    sgst: money('sgst').notNull().default(0),
    igst: money('igst').notNull().default(0),
    roundOff: money('round_off').notNull().default(0),
    total: money('total').notNull().default(0),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$defaultFn(() => now())
      .$onUpdate(() => now()),
  },
  (t) => [index('purchase_order_workspace_idx').on(t.workspaceId, t.number), index('purchase_order_project_idx').on(t.projectId)],
);

export const purchaseOrderItem = pgTable(
  'purchase_order_item',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => purchaseOrder.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    description: text('description').notNull(),
    hsnSac: text('hsn_sac'),
    unit: text('unit').notNull().default('nos'),
    quantity: numeric('quantity', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    rate: money('rate').notNull(),
    discountPercent: numeric('discount_percent', { precision: 5, scale: 2, mode: 'number' }).notNull().default(0),
    gstRate: numeric('gst_rate', { precision: 5, scale: 2, mode: 'number' }).notNull().default(18),
    amount: money('amount').notNull(),
    receivedQty: numeric('received_qty', { precision: 12, scale: 3, mode: 'number' }).notNull().default(0),
    /** The accepted quotation line this was ordered for (Create PO from BOQ). */
    quotationItemId: uuid('quotation_item_id'),
  },
  (t) => [index('purchase_order_item_order_idx').on(t.orderId, t.position)],
);

/** A delivery received on site: which lines and how much, with the challan number. */
export const purchaseReceipt = pgTable(
  'purchase_receipt',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => purchaseOrder.id, { onDelete: 'cascade' }),
    receivedOn: date('received_on').notNull(),
    challanNumber: text('challan_number'),
    /** quantity = accepted on site; rejected = sent back (damaged or wrong), still owed by the vendor. */
    lines: jsonb('lines').$type<Array<{ itemId: string; quantity: number; rejected?: number }>>().notNull(),
    notes: text('notes'),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('purchase_receipt_order_idx').on(t.orderId)],
);
