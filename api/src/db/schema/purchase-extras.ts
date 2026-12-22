import { now } from '../../lib/clock.js';
// The rest of purchase-to-pay (Zoho Books Purchases): what the firm keeps about each vendor, advances and vendor
// credits, site expenses with their receipt, and one history of what happened to each order, bill and expense.
import { boolean, date, index, integer, jsonb, numeric, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth.js';
import { contact } from './contacts.js';
import { branch, workspace } from './core.js';
import { project } from './projects.js';
import { purchaseOrder } from './purchase.js';

const money = (name: string) => numeric(name, { precision: 14, scale: 2, mode: 'number' });

/** Zoho's vendor "Other details" and bank details, kept beside the contact record the vendor already is. */
export const vendorProfile = pgTable(
  'vendor_profile',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    contactId: uuid('contact_id')
      .notNull()
      .references(() => contact.id, { onDelete: 'cascade' }),
    gstTreatment: text('gst_treatment').$type<'registered' | 'composition' | 'unregistered' | 'overseas'>().notNull().default('registered'),
    pan: text('pan'),
    /** MSME vendors must be paid within 45 days (MSMED Act). */
    msme: boolean('msme').notNull().default(false),
    msmeNumber: text('msme_number'),
    paymentTermsDays: integer('payment_terms_days'),
    /** The TDS the firm usually deducts on this vendor's bills, e.g. 194C at 1% for an individual contractor. */
    tdsSection: text('tds_section'),
    tdsRate: numeric('tds_rate', { precision: 5, scale: 2, mode: 'number' }),
    bankAccountName: text('bank_account_name'),
    bankAccountNumber: text('bank_account_number'),
    bankIfsc: text('bank_ifsc'),
    bankName: text('bank_name'),
    upiId: text('upi_id'),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$defaultFn(() => now())
      .$onUpdate(() => now()),
  },
  (t) => [uniqueIndex('vendor_profile_contact_idx').on(t.contactId)],
);

/** Money the vendor holds for the firm: an advance paid against an order, or a credit note for goods returned or
 *  overbilled. Applying it to a bill adds a payment row that points back here. */
export const vendorCredit = pgTable(
  'vendor_credit',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    number: integer('number').notNull(),
    kind: text('kind').$type<'advance' | 'credit_note'>().notNull(),
    vendorId: uuid('vendor_id').references(() => contact.id, { onDelete: 'set null' }),
    vendorName: text('vendor_name').notNull(),
    orderId: uuid('order_id').references(() => purchaseOrder.id, { onDelete: 'set null' }),
    projectId: uuid('project_id').references(() => project.id, { onDelete: 'set null' }),
    date: date('date').notNull(),
    amount: money('amount').notNull(),
    /** How an advance was paid; credit notes leave these empty. */
    mode: text('mode'),
    paidThrough: text('paid_through'),
    reference: text('reference'),
    note: text('note'),
    refunded: money('refunded').notNull().default(0),
    /** A credit note against a bill (returned material, a rate cut): the bill, why, and its lines with GST. */
    billId: uuid('bill_id'),
    reason: text('reason').$type<'returned' | 'rate' | 'damaged' | 'short' | 'other'>(),
    items: jsonb('items').$type<Array<{ description: string; hsnSac: string | null; unit: string; quantity: number; rate: number; gstRate: number }>>(),
    taxable: money('taxable').notNull().default(0),
    cgst: money('cgst').notNull().default(0),
    sgst: money('sgst').notNull().default(0),
    igst: money('igst').notNull().default(0),
    voidedAt: timestamp('voided_at', { withTimezone: true }),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('vendor_credit_ws_idx').on(t.workspaceId, t.number), index('vendor_credit_vendor_idx').on(t.vendorId), index('vendor_credit_order_idx').on(t.orderId)],
);

/** A cost paid on the spot (Zoho's Expenses): site petty cash, transport, a small hardware buy, with its receipt photo. */
export const expense = pgTable(
  'expense',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    /** The branch it belongs to; filled in by the database when left out (see the fill_branch trigger). */
    branchId: uuid('branch_id').references(() => branch.id, { onDelete: 'set null' }),
    number: integer('number').notNull(),
    date: date('date').notNull(),
    projectId: uuid('project_id').references(() => project.id, { onDelete: 'set null' }),
    costCode: text('cost_code').notNull(),
    description: text('description').notNull(),
    vendorId: uuid('vendor_id').references(() => contact.id, { onDelete: 'set null' }),
    vendorName: text('vendor_name'),
    vendorGstin: text('vendor_gstin'),
    invoiceNumber: text('invoice_number'),
    /** Amount paid, GST included. */
    amount: money('amount').notNull(),
    gstRate: numeric('gst_rate', { precision: 5, scale: 2, mode: 'number' }).notNull().default(0),
    taxable: money('taxable').notNull(),
    gst: money('gst').notNull().default(0),
    itcEligible: boolean('itc_eligible').notNull().default(false),
    reverseCharge: boolean('reverse_charge').notNull().default(false),
    mode: text('mode').notNull(),
    paidThrough: text('paid_through').notNull(),
    reference: text('reference'),
    /** Recoverable from the client on the next invoice (Zoho: Unbilled until invoiced). */
    billable: boolean('billable').notNull().default(false),
    invoiceId: uuid('invoice_id'),
    /** The recurring expense that made this one. */
    recurringId: uuid('recurring_id'),
    receiptKey: text('receipt_key'),
    receiptName: text('receipt_name'),
    receiptType: text('receipt_type'),
    receiptSize: integer('receipt_size'),
    /** Paid from this person's cash advance or own pocket, not from a firm account: it comes off what they hold. */
    holderId: text('holder_id').references(() => user.id, { onDelete: 'set null' }),
    /** Only approved expenses count in costs, exports and invoices. */
    approval: text('approval').$type<'approved' | 'pending' | 'rejected'>().notNull().default('approved'),
    approvedBy: text('approved_by').references(() => user.id, { onDelete: 'set null' }),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    rejectReason: text('reject_reason'),
    paidBy: text('paid_by').references(() => user.id, { onDelete: 'set null' }),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('expense_ws_idx').on(t.workspaceId, t.date), index('expense_project_idx').on(t.projectId)],
);

/** Comments & History on an order, bill, payment or expense: each change, with who and when. */
export const purchaseEvent = pgTable(
  'purchase_event',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    entity: text('entity').$type<'order' | 'bill' | 'credit' | 'expense' | 'invoice' | 'quotation'>().notNull(),
    entityId: uuid('entity_id').notNull(),
    kind: text('kind').$type<'event' | 'comment' | 'client'>().notNull().default('event'),
    text: text('text').notNull(),
    userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
    at: timestamp('at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('purchase_event_entity_idx').on(t.entity, t.entityId, t.at)],
);

/**
 * A bill the vendor sent from their purchase order link (vendor portal): their invoice file with its number, date and
 * amount, for the office to record as a bill or send back.
 */
export const vendorBillUpload = pgTable(
  'vendor_bill_upload',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    orderId: uuid('order_id')
      .notNull()
      .references(() => purchaseOrder.id, { onDelete: 'cascade' }),
    billNumber: text('bill_number').notNull(),
    billDate: date('bill_date').notNull(),
    amount: money('amount').notNull(),
    fileKey: text('file_key').notNull(),
    fileName: text('file_name').notNull(),
    fileType: text('file_type').notNull(),
    fileSize: integer('file_size'),
    submittedBy: text('submitted_by').notNull(),
    status: text('status').$type<'new' | 'recorded' | 'rejected'>().notNull().default('new'),
    rejectReason: text('reject_reason'),
    billId: uuid('bill_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('vendor_bill_upload_order_idx').on(t.orderId)],
);

/** What a recurring expense copies into each expense it makes (everything but the date). */
export interface ExpenseTemplate {
  projectId: string | null;
  costCode: string;
  description: string;
  vendorId: string | null;
  vendorName: string | null;
  vendorGstin: string | null;
  amount: number;
  gstRate: number;
  itcEligible: boolean;
  reverseCharge: boolean;
  mode: string;
  paidThrough: string;
  billable: boolean;
}

/** A repeating expense (Zoho Books' Recurring Expenses): office rent, salaries, software, made on schedule. */
export const recurringExpense = pgTable(
  'recurring_expense',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    every: integer('every').notNull().default(1),
    unit: text('unit').$type<'week' | 'month' | 'year'>().notNull().default('month'),
    endsOn: date('ends_on'),
    nextOn: date('next_on'),
    lastOn: date('last_on'),
    status: text('status').$type<'active' | 'stopped' | 'expired'>().notNull().default('active'),
    template: jsonb('template').$type<ExpenseTemplate>().notNull(),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('recurring_expense_next_idx').on(t.status, t.nextOn)],
);

/** Cash the firm gives a person for site spending, or gets back (Zoho Expense's Advances). Their expenses come off it. */
export const cashAdvance = pgTable(
  'cash_advance',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    kind: text('kind').$type<'given' | 'returned'>().notNull(),
    date: date('date').notNull(),
    amount: money('amount').notNull(),
    mode: text('mode').notNull(),
    paidThrough: text('paid_through').notNull(),
    reference: text('reference'),
    note: text('note'),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('cash_advance_user_idx').on(t.workspaceId, t.userId, t.date)],
);

/** A rate agreed with a vendor for a period (Zoho's purchase price list, a rate contract). */
export const vendorRate = pgTable(
  'vendor_rate',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    vendorId: uuid('vendor_id')
      .notNull()
      .references(() => contact.id, { onDelete: 'cascade' }),
    description: text('description').notNull(),
    hsnSac: text('hsn_sac'),
    unit: text('unit').notNull(),
    rate: money('rate').notNull(),
    gstRate: numeric('gst_rate', { precision: 5, scale: 2, mode: 'number' }).notNull().default(18),
    /** The rate holds from this quantity up. */
    minQty: numeric('min_qty', { precision: 12, scale: 3, mode: 'number' }),
    validFrom: date('valid_from').notNull(),
    validTo: date('valid_to'),
    note: text('note'),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('vendor_rate_vendor_idx').on(t.workspaceId, t.vendorId)],
);
