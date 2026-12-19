import { now } from '../../lib/clock.js';
// Quotations (BOQ): room-wise items with units, rates, discounts and GST. Each revision is a new version.
import { date, index, integer, numeric, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth.js';
import { contact } from './contacts.js';
import { workspace } from './core.js';
import { deal } from './deals.js';

const money = (name: string) => numeric(name, { precision: 14, scale: 2, mode: 'number' });

export const quotation = pgTable(
  'quotation',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    /** Shared by all versions of the same quotation, shown as Q-0001. */
    number: integer('number').notNull(),
    version: integer('version').notNull().default(1),
    dealId: uuid('deal_id').references(() => deal.id, { onDelete: 'set null' }),
    contactId: uuid('contact_id').references(() => contact.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    status: text('status').$type<'draft' | 'sent' | 'accepted' | 'rejected' | 'superseded'>().notNull().default('draft'),
    quoteDate: date('quote_date').notNull(),
    validUntil: date('valid_until'),
    /** State key of the place of supply; decides CGST+SGST (same state as the firm) or IGST. */
    placeOfSupply: text('place_of_supply'),
    clientName: text('client_name').notNull(),
    clientAddress: text('client_address'),
    clientGstin: text('client_gstin'),
    clientPhone: text('client_phone'),
    /** Secret for the client's view-only link (shared on WhatsApp). Null until shared. */
    shareToken: text('share_token').unique(),
    notes: text('notes'),
    terms: text('terms'),
    paymentTerms: text('payment_terms'),
    // Totals, recalculated on every save.
    subtotal: money('subtotal').notNull().default(0),
    discountTotal: money('discount_total').notNull().default(0),
    taxable: money('taxable').notNull().default(0),
    cgst: money('cgst').notNull().default(0),
    sgst: money('sgst').notNull().default(0),
    igst: money('igst').notNull().default(0),
    roundOff: money('round_off').notNull().default(0),
    total: money('total').notNull().default(0),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$defaultFn(() => now())
      .$onUpdate(() => now()),
  },
  (t) => [index('quotation_workspace_number_idx').on(t.workspaceId, t.number, t.version), index('quotation_deal_idx').on(t.dealId)],
);

export const quotationItem = pgTable(
  'quotation_item',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    quotationId: uuid('quotation_id')
      .notNull()
      .references(() => quotation.id, { onDelete: 'cascade' }),
    /** Room or area, for example Kitchen. Items are grouped by section. */
    section: text('section').notNull().default(''),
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
  (t) => [index('quotation_item_quote_idx').on(t.quotationId, t.position)],
);

/** Saved items a firm reuses on quotations: description, unit, rate, HSN/SAC and GST. */
export const quoteLibraryItem = pgTable(
  'quote_library_item',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    category: text('category').notNull().default(''),
    description: text('description').notNull(),
    hsnSac: text('hsn_sac'),
    unit: text('unit').notNull().default('nos'),
    rate: money('rate').notNull().default(0),
    gstRate: numeric('gst_rate', { precision: 5, scale: 2, mode: 'number' }).notNull().default(18),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$defaultFn(() => now())
      .$onUpdate(() => now()),
  },
  (t) => [index('quote_library_workspace_idx').on(t.workspaceId, t.category)],
);
