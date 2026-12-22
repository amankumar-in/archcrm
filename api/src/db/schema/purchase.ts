import { idFromScreen } from '../trial.js';
import { now } from '../../lib/clock.js';
// Purchase orders to vendors against a project, with GST, and goods received against each line.
import { boolean, date, index, integer, jsonb, numeric, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth.js';
import { contact } from './contacts.js';
import { branch, workspace } from './core.js';
import { project } from './projects.js';

const money = (name: string) => numeric(name, { precision: 14, scale: 2, mode: 'number' });

export const stockLocation = pgTable(
  'stock_location',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    /** The branch it belongs to; filled in by the database when left out (see the fill_branch trigger). */
    branchId: uuid('branch_id').references(() => branch.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    address: text('address'),
    /** Who looks after it. */
    keeperId: text('keeper_id').references(() => user.id, { onDelete: 'set null' }),
    /** Closed warehouses keep their history and leave the pickers. */
    closedAt: timestamp('closed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('stock_location_ws_idx').on(t.workspaceId)],
);

export const purchaseOrder = pgTable(
  'purchase_order',
  {
    id: uuid('id').primaryKey().defaultRandom().$defaultFn(idFromScreen),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    /** The branch it belongs to; filled in by the database when left out (see the fill_branch trigger). */
    branchId: uuid('branch_id').references(() => branch.id, { onDelete: 'set null' }),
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
    status: text('status').$type<'draft' | 'pending_approval' | 'sent' | 'partly_received' | 'received' | 'cancelled'>().notNull().default('draft'),
    /** Zoho's approvals: an order above the firm's limit waits for an owner before it can be sent. */
    approvedBy: text('approved_by').references(() => user.id, { onDelete: 'set null' }),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    referenceNumber: text('reference_number'),
    orderDate: date('order_date').notNull(),
    expectedDate: date('expected_date'),
    deliveryAddress: text('delivery_address'),
    /** Delivered to a warehouse, not to the site: what arrives is that warehouse's stock. */
    locationId: uuid('location_id').references(() => stockLocation.id, { onDelete: 'set null' }),
    /** The vendor said no on their link, and why (Zoho's Decline); cleared when they accept or it is sent again. */
    declinedAt: timestamp('declined_at', { withTimezone: true }),
    declineReason: text('decline_reason'),
    /** Secret for the vendor's view of the order, shared on WhatsApp. */
    shareToken: text('share_token').unique(),
    /** The vendor confirmed the order on their link, with the date they will deliver. */
    acknowledgedAt: timestamp('acknowledged_at', { withTimezone: true }),
    acknowledgedBy: text('acknowledged_by'),
    vendorDeliveryDate: date('vendor_delivery_date'),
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
    /** Quantity already on vendor bills. */
    billedQty: numeric('billed_qty', { precision: 12, scale: 3, mode: 'number' }).notNull().default(0),
    /** Quantity the firm no longer wants from this vendor (Zoho's Cancel Items). */
    cancelledQty: numeric('cancelled_qty', { precision: 12, scale: 3, mode: 'number' }).notNull().default(0),
    /** The rate is a guess (quoted rate less the usual margin); it must be confirmed before the order goes out. */
    rateEstimated: boolean('rate_estimated').notNull().default(false),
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
    vehicleNumber: text('vehicle_number'),
    /** Material over ₹50,000 moves on the vendor's e-way bill. */
    ewayBillNumber: text('eway_bill_number'),
    /** quantity = accepted on site; rejected = sent back (damaged or wrong), still owed by the vendor. */
    lines: jsonb('lines').$type<Array<{ itemId: string; quantity: number; rejected?: number }>>().notNull(),
    notes: text('notes'),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('purchase_receipt_order_idx').on(t.orderId)],
);

/** A vendor's bill (their tax invoice) for an order, as Zoho Books' Bills: what the firm owes and pays. */
export const purchaseBill = pgTable(
  'purchase_bill',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    /** The branch it belongs to; filled in by the database when left out (see the fill_branch trigger). */
    branchId: uuid('branch_id').references(() => branch.id, { onDelete: 'set null' }),
    /** Internal running number, shown as BILL-0001. */
    number: integer('number').notNull(),
    /** The vendor's own invoice number, needed for input GST credit. */
    vendorBillNumber: text('vendor_bill_number'),
    orderId: uuid('order_id').references(() => purchaseOrder.id, { onDelete: 'set null' }),
    projectId: uuid('project_id').references(() => project.id, { onDelete: 'set null' }),
    vendorId: uuid('vendor_id').references(() => contact.id, { onDelete: 'set null' }),
    vendorName: text('vendor_name').notNull(),
    vendorGstin: text('vendor_gstin'),
    vendorState: text('vendor_state'),
    costCode: text('cost_code'),
    /** The vendor's invoice as a PDF or photo. */
    attachmentKey: text('attachment_key'),
    attachmentName: text('attachment_name'),
    attachmentType: text('attachment_type'),
    attachmentSize: integer('attachment_size'),
    billDate: date('bill_date').notNull(),
    dueDate: date('due_date'),
    /** Days from the bill date to the due date (Net 15, Net 30…); null for a due date typed by hand. */
    paymentTermsDays: integer('payment_terms_days'),
    status: text('status').$type<'open' | 'partially_paid' | 'paid' | 'void'>().notNull().default('open'),
    /** Unregistered labour contractors and some services: the firm pays the GST itself (reverse charge). */
    reverseCharge: boolean('reverse_charge').notNull().default(false),
    /** TDS deducted on the bill (section 194C for contractors…): the vendor is paid the total less this. */
    tdsSection: text('tds_section'),
    tdsRate: numeric('tds_rate', { precision: 5, scale: 2, mode: 'number' }),
    tdsAmount: money('tds_amount').notNull().default(0),
    expectedPaymentDate: date('expected_payment_date'),
    voidReason: text('void_reason'),
    notes: text('notes'),
    subtotal: money('subtotal').notNull().default(0),
    discountTotal: money('discount_total').notNull().default(0),
    taxable: money('taxable').notNull().default(0),
    cgst: money('cgst').notNull().default(0),
    sgst: money('sgst').notNull().default(0),
    igst: money('igst').notNull().default(0),
    roundOff: money('round_off').notNull().default(0),
    total: money('total').notNull().default(0),
    paid: money('paid').notNull().default(0),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$defaultFn(() => now())
      .$onUpdate(() => now()),
  },
  (t) => [index('purchase_bill_ws_idx').on(t.workspaceId, t.number), index('purchase_bill_order_idx').on(t.orderId)],
);

export const purchaseBillItem = pgTable(
  'purchase_bill_item',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    billId: uuid('bill_id')
      .notNull()
      .references(() => purchaseBill.id, { onDelete: 'cascade' }),
    orderItemId: uuid('order_item_id').references(() => purchaseOrderItem.id, { onDelete: 'set null' }),
    position: integer('position').notNull(),
    description: text('description').notNull(),
    hsnSac: text('hsn_sac'),
    unit: text('unit').notNull().default('nos'),
    quantity: numeric('quantity', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    rate: money('rate').notNull(),
    discountPercent: numeric('discount_percent', { precision: 5, scale: 2, mode: 'number' }).notNull().default(0),
    gstRate: numeric('gst_rate', { precision: 5, scale: 2, mode: 'number' }).notNull().default(18),
    amount: money('amount').notNull(),
    /** Input tax credit can be claimed on this line (blocked for works that become part of the building). */
    itcEligible: boolean('itc_eligible').notNull().default(true),
    costCode: text('cost_code'),
  },
  (t) => [index('purchase_bill_item_idx').on(t.billId, t.position)],
);

/** Money paid to the vendor against a bill (Zoho's Payments Made), with TDS deducted where it applies. */
export const purchaseBillPayment = pgTable(
  'purchase_bill_payment',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    billId: uuid('bill_id')
      .notNull()
      .references(() => purchaseBill.id, { onDelete: 'cascade' }),
    /** Payment made number (PM-0001). */
    number: integer('number'),
    amount: money('amount').notNull(),
    tds: money('tds').notNull().default(0),
    paidOn: date('paid_on').notNull(),
    mode: text('mode').notNull(),
    /** The account the money left from: a bank account, cash or a site's petty cash. */
    paidThrough: text('paid_through'),
    /** Set when an advance or vendor credit was applied instead of new money. */
    creditId: uuid('credit_id'),
    reference: text('reference'),
    note: text('note'),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('purchase_bill_payment_idx').on(t.billId), index('purchase_bill_payment_credit_idx').on(t.creditId)],
);

/** Progress a vendor posts on their order's link: how far along it is, a note and photos (project_photo). */
export const vendorUpdate = pgTable(
  'vendor_update',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    orderId: uuid('order_id')
      .notNull()
      .references(() => purchaseOrder.id, { onDelete: 'cascade' }),
    percent: integer('percent').notNull(),
    note: text('note'),
    byName: text('by_name').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('vendor_update_order_idx').on(t.orderId, t.createdAt)],
);
