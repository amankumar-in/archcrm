import { idFromScreen } from '../trial.js';
import { now } from '../../lib/clock.js';
// Invoices: GST tax invoices and proforma invoices, numbered per financial year when issued,
// with payments recorded against them.
import { boolean, date, index, integer, jsonb, numeric, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth.js';
import { contact } from './contacts.js';
import { branch, workspace } from './core.js';
import { deal } from './deals.js';
import { project, projectMilestone } from './projects.js';
import { quotation } from './quotations.js';

const money = (name: string) => numeric(name, { precision: 14, scale: 2, mode: 'number' });

export const invoice = pgTable(
  'invoice',
  {
    id: uuid('id').primaryKey().defaultRandom().$defaultFn(idFromScreen),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    /** The branch it belongs to; filled in by the database when left out (see the fill_branch trigger). */
    branchId: uuid('branch_id').references(() => branch.id, { onDelete: 'set null' }),
    /** tax: GST tax invoice. proforma: a request for payment, not a tax document. credit_note: reduces a tax invoice after issue. */
    kind: text('kind').$type<'tax' | 'proforma' | 'credit_note' | 'debit_note' | 'retainer'>().notNull().default('tax'),
    /** Financial year of the number, for example 2026-27. Set when issued. */
    fy: text('fy'),
    /** Running number inside the financial year and kind. Set when issued; drafts have none. */
    /** The branch code its number starts with; empty for the primary branch. */
    series: text('series').notNull().default(''),
    seq: integer('seq'),
    /** As printed: INV/2026-27/0001 or PI/2026-27/0001. */
    number: text('number'),
    status: text('status').$type<'draft' | 'pending_approval' | 'issued' | 'partly_paid' | 'paid' | 'written_off' | 'void'>().notNull().default('draft'),
    contactId: uuid('contact_id').references(() => contact.id, { onDelete: 'set null' }),
    projectId: uuid('project_id').references(() => project.id, { onDelete: 'set null' }),
    dealId: uuid('deal_id').references(() => deal.id, { onDelete: 'set null' }),
    quotationId: uuid('quotation_id').references(() => quotation.id, { onDelete: 'set null' }),
    /** The payment-schedule step this invoice bills, if any. Payments go against it. */
    milestoneId: uuid('milestone_id').references(() => projectMilestone.id, { onDelete: 'set null' }),
    /** The proforma this tax invoice was made from. */
    proformaId: uuid('proforma_id'),
    /** For a credit note: the tax invoice it reduces. For a debit note: the tax invoice it adds to. */
    creditForId: uuid('credit_for_id'),
    /** Credit note: discount, return, deficiency, other. Debit note: short_billed, extra_work, rate_change, other. */
    creditReason: text('credit_reason'),
    clientName: text('client_name').notNull(),
    clientAddress: text('client_address'),
    /** Where the work is, printed when it is not the billing address: it explains the place of supply. */
    siteAddress: text('site_address'),
    clientGstin: text('client_gstin'),
    clientPhone: text('client_phone'),
    clientEmail: text('client_email'),
    /** State key; same as the firm's gives CGST + SGST, otherwise IGST. */
    placeOfSupply: text('place_of_supply'),
    invoiceDate: date('invoice_date').notNull(),
    dueDate: date('due_date'),
    subtotal: money('subtotal').notNull().default(0),
    discountTotal: money('discount_total').notNull().default(0),
    taxable: money('taxable').notNull().default(0),
    cgst: money('cgst').notNull().default(0),
    sgst: money('sgst').notNull().default(0),
    igst: money('igst').notNull().default(0),
    roundOff: money('round_off').notNull().default(0),
    total: money('total').notNull().default(0),
    notes: text('notes'),
    terms: text('terms'),
    shareToken: text('share_token').unique(),
    issuedAt: timestamp('issued_at', { withTimezone: true }),
    voidedAt: timestamp('voided_at', { withTimezone: true }),
    voidReason: text('void_reason'),
    /** When the client first opened the shared link (Zoho's eye icon). */
    viewedAt: timestamp('viewed_at', { withTimezone: true }),
    /** A balance the firm gave up on (Zoho's Write Off), with the date and reason; Cancel Write Off reopens it. */
    writtenOffOn: date('written_off_on'),
    writeOffAmount: money('write_off_amount'),
    writeOffReason: text('write_off_reason'),
    expectedPaymentDate: date('expected_payment_date'),
    reminderSentAt: timestamp('reminder_sent_at', { withTimezone: true }),
    /** The recurring profile that made this invoice. */
    recurringId: uuid('recurring_id'),
    /** Approvals: who sent it for approval, and the owner who approved it. */
    submittedBy: text('submitted_by').references(() => user.id, { onDelete: 'set null' }),
    approvedBy: text('approved_by').references(() => user.id, { onDelete: 'set null' }),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    /** GST e-invoice: the IRN, acknowledgement and signed QR from the Invoice Registration Portal. */
    irn: text('irn'),
    irnAckNo: text('irn_ack_no'),
    irnAckDate: timestamp('irn_ack_date', { withTimezone: true }),
    irnQr: text('irn_qr'),
    irnCancelledAt: timestamp('irn_cancelled_at', { withTimezone: true }),
    /** Online payment link (Razorpay) for this invoice. */
    payLinkId: text('pay_link_id'),
    payLinkUrl: text('pay_link_url'),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$defaultFn(() => now())
      .$onUpdate(() => now()),
  },
  (t) => [
    index('invoice_workspace_idx').on(t.workspaceId, t.status),
    index('invoice_project_idx').on(t.projectId),
    uniqueIndex('invoice_number_unique').on(t.workspaceId, t.kind, t.series, t.fy, t.seq),
  ],
);

export const invoiceItem = pgTable(
  'invoice_item',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    invoiceId: uuid('invoice_id')
      .notNull()
      .references(() => invoice.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    description: text('description').notNull(),
    hsnSac: text('hsn_sac'),
    unit: text('unit').notNull().default('nos'),
    quantity: numeric('quantity', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    rate: money('rate').notNull(),
    discountPercent: numeric('discount_percent', { precision: 5, scale: 2, mode: 'number' }).notNull().default(0),
    /** A discount in rupees on the line (exact, so an invoice from a quotation matches it to the paisa). */
    discountAmount: money('discount_amount'),
    gstRate: numeric('gst_rate', { precision: 5, scale: 2, mode: 'number' }).notNull().default(18),
    amount: money('amount').notNull(),
  },
  (t) => [index('invoice_item_invoice_idx').on(t.invoiceId, t.position)],
);

/** Payments on invoices that are not tied to a project. Project invoices record into project_payment. */
export const invoicePayment = pgTable(
  'invoice_payment',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    invoiceId: uuid('invoice_id')
      .notNull()
      .references(() => invoice.id, { onDelete: 'cascade' }),
    /** Payment receipt number (PR-0001), shared with project payments. */
    number: integer('number'),
    amount: money('amount').notNull(),
    /** Tax deducted at source by the client; settles the invoice like cash. */
    tds: money('tds').notNull().default(0),
    receivedOn: date('received_on').notNull(),
    mode: text('mode').notNull(),
    reference: text('reference'),
    note: text('note'),
    /** Bank charges taken by the client's bank; they settle the invoice but are an expense to the firm. */
    bankCharges: money('bank_charges').notNull().default(0),
    depositTo: text('deposit_to'),
    /** Set when money held as an advance (or a paid retainer) was used on this invoice. */
    advanceId: uuid('advance_id'),
    /** The online payment this came from (Razorpay payment id), so a webhook never records it twice. */
    gatewayPaymentId: text('gateway_payment_id').unique(),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('invoice_payment_invoice_idx').on(t.invoiceId)],
);

/** Money received from a client before an invoice (Zoho's Customer Advance), or a paid retainer invoice. Using it on an
 *  invoice adds an invoice payment that points back here; what is left can be refunded. */
export const customerAdvance = pgTable(
  'customer_advance',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    number: integer('number').notNull(),
    contactId: uuid('contact_id').references(() => contact.id, { onDelete: 'set null' }),
    clientName: text('client_name').notNull(),
    projectId: uuid('project_id').references(() => project.id, { onDelete: 'set null' }),
    retainerId: uuid('retainer_id').references(() => invoice.id, { onDelete: 'set null' }),
    receivedOn: date('received_on').notNull(),
    amount: money('amount').notNull(),
    mode: text('mode').notNull(),
    reference: text('reference'),
    depositTo: text('deposit_to'),
    placeOfSupply: text('place_of_supply'),
    /** What the advance is for; printed on the receipt. */
    description: text('description'),
    refunded: money('refunded').notNull().default(0),
    gatewayPaymentId: text('gateway_payment_id').unique(),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('customer_advance_ws_idx').on(t.workspaceId, t.number), index('customer_advance_contact_idx').on(t.contactId)],
);

/** Money returned to a client from a project's payment or an advance, recorded like money received. One refund can come from several. */
export const clientRefund = pgTable(
  'client_refund',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    number: integer('number').notNull(),
    paymentId: uuid('payment_id'),
    advanceId: uuid('advance_id').references(() => customerAdvance.id, { onDelete: 'cascade' }),
    amount: money('amount').notNull(),
    refundedOn: date('refunded_on').notNull(),
    mode: text('mode').notNull(),
    reference: text('reference'),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('client_refund_ws_idx').on(t.workspaceId, t.number)],
);

/** A recurring invoice profile (Zoho's Recurring Invoices): the lines and client, how often, and the next date. */
export const recurringInvoice = pgTable(
  'recurring_invoice',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    profileName: text('profile_name').notNull(),
    contactId: uuid('contact_id').references(() => contact.id, { onDelete: 'set null' }),
    projectId: uuid('project_id').references(() => project.id, { onDelete: 'set null' }),
    clientName: text('client_name').notNull(),
    clientAddress: text('client_address'),
    clientGstin: text('client_gstin'),
    clientPhone: text('client_phone'),
    clientEmail: text('client_email'),
    placeOfSupply: text('place_of_supply'),
    every: integer('every').notNull().default(1),
    unit: text('unit').$type<'week' | 'month' | 'year'>().notNull().default('month'),
    startOn: date('start_on').notNull(),
    endsOn: date('ends_on'),
    nextOn: date('next_on'),
    lastOn: date('last_on'),
    paymentTermsDays: integer('payment_terms_days').notNull().default(15),
    /** Make drafts for review, or issue them straight away. */
    autoIssue: boolean('auto_issue').notNull().default(false),
    status: text('status').$type<'active' | 'stopped' | 'expired'>().notNull().default('active'),
    items: jsonb('items').$type<Array<{ description: string; hsnSac: string | null; unit: string; quantity: number; rate: number; discountPercent: number; gstRate: number }>>().notNull(),
    notes: text('notes'),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('recurring_invoice_next_idx').on(t.status, t.nextOn)],
);

/** A client's own page (Zoho's customer portal): their invoices, what they owe and their payments, on one link. */
export const clientPortal = pgTable(
  'client_portal',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    contactId: uuid('contact_id')
      .notNull()
      .references(() => contact.id, { onDelete: 'cascade' }),
    token: text('token').notNull().unique(),
    enabled: boolean('enabled').notNull().default(true),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  // Not unique: a merged contact keeps both of the client's links working.
  (t) => [index('client_portal_contact_idx').on(t.contactId)],
);

/** Messages between the client and the firm on the client's portal page (Zoho's customer portal comments). */
export const portalMessage = pgTable(
  'portal_message',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    contactId: uuid('contact_id')
      .notNull()
      .references(() => contact.id, { onDelete: 'cascade' }),
    from: text('from').$type<'client' | 'firm'>().notNull(),
    authorName: text('author_name').notNull(),
    userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
    body: text('body').notNull(),
    /** When the other side saw it. */
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('portal_message_contact_idx').on(t.contactId, t.createdAt)],
);

/** Each automatic reminder sent for an invoice, so each one goes once. */
export const invoiceReminder = pgTable(
  'invoice_reminder',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    invoiceId: uuid('invoice_id')
      .notNull()
      .references(() => invoice.id, { onDelete: 'cascade' }),
    dayOffset: integer('day_offset').notNull(),
    sentTo: text('sent_to').notNull(),
    sentAt: timestamp('sent_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [uniqueIndex('invoice_reminder_idx').on(t.invoiceId, t.dayOffset)],
);

/**
 * Files on an invoice or a payment received (Zoho Books lets an invoice and a payment carry attachments): the signed
 * work order, a cheque photo, the bank slip. Up to 10 a record.
 */
export const moneyFile = pgTable(
  'money_file',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    recordType: text('record_type').$type<'invoice' | 'project_payment' | 'invoice_payment' | 'advance'>().notNull(),
    recordId: uuid('record_id').notNull(),
    fileKey: text('file_key').notNull(),
    fileName: text('file_name').notNull(),
    fileType: text('file_type').notNull(),
    size: integer('size').notNull(),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('money_file_record_idx').on(t.recordType, t.recordId)],
);
