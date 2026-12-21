import { now } from '../../lib/clock.js';
// Invoices: GST tax invoices and proforma invoices, numbered per financial year when issued,
// with payments recorded against them.
import { date, index, integer, numeric, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth.js';
import { contact } from './contacts.js';
import { workspace } from './core.js';
import { deal } from './deals.js';
import { project, projectMilestone } from './projects.js';
import { quotation } from './quotations.js';

const money = (name: string) => numeric(name, { precision: 14, scale: 2, mode: 'number' });

export const invoice = pgTable(
  'invoice',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    /** tax: GST tax invoice. proforma: a request for payment, not a tax document. credit_note: reduces a tax invoice after issue. */
    kind: text('kind').$type<'tax' | 'proforma' | 'credit_note'>().notNull().default('tax'),
    /** Financial year of the number, for example 2026-27. Set when issued. */
    fy: text('fy'),
    /** Running number inside the financial year and kind. Set when issued; drafts have none. */
    seq: integer('seq'),
    /** As printed: INV/2026-27/0001 or PI/2026-27/0001. */
    number: text('number'),
    status: text('status').$type<'draft' | 'issued' | 'partly_paid' | 'paid' | 'written_off' | 'void'>().notNull().default('draft'),
    contactId: uuid('contact_id').references(() => contact.id, { onDelete: 'set null' }),
    projectId: uuid('project_id').references(() => project.id, { onDelete: 'set null' }),
    dealId: uuid('deal_id').references(() => deal.id, { onDelete: 'set null' }),
    quotationId: uuid('quotation_id').references(() => quotation.id, { onDelete: 'set null' }),
    /** The payment-schedule step this invoice bills, if any. Payments go against it. */
    milestoneId: uuid('milestone_id').references(() => projectMilestone.id, { onDelete: 'set null' }),
    /** The proforma this tax invoice was made from. */
    proformaId: uuid('proforma_id'),
    /** For a credit note: the tax invoice it reduces. */
    creditForId: uuid('credit_for_id'),
    /** For a credit note: discount, return, deficiency (billing error or short supply), or other. */
    creditReason: text('credit_reason'),
    clientName: text('client_name').notNull(),
    clientAddress: text('client_address'),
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
    uniqueIndex('invoice_number_unique').on(t.workspaceId, t.kind, t.fy, t.seq),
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
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('invoice_payment_invoice_idx').on(t.invoiceId)],
);
