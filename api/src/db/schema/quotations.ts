import type { DesignLine } from '../../modules/design-list.js';
import { idFromScreen } from '../trial.js';
import { now } from '../../lib/clock.js';
import { project } from './projects.js';
// Quotations (BOQ): room-wise items with units, rates, discounts and GST. Each revision is a new version.
import { boolean, date, index, integer, jsonb, numeric, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth.js';
import { contact } from './contacts.js';
import { branch, workspace } from './core.js';
import { deal } from './deals.js';
import { lead } from './leads.js';

const money = (name: string) => numeric(name, { precision: 14, scale: 2, mode: 'number' });

export const quotation = pgTable(
  'quotation',
  {
    id: uuid('id').primaryKey().defaultRandom().$defaultFn(idFromScreen),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    /** The branch it belongs to; filled in by the database when left out (see the fill_branch trigger). */
    branchId: uuid('branch_id').references(() => branch.id, { onDelete: 'set null' }),
    /** Shared by all versions of the same quotation, shown as Q-0001. */
    number: integer('number').notNull(),
    version: integer('version').notNull().default(1),
    dealId: uuid('deal_id').references(() => deal.id, { onDelete: 'set null' }),
    /** The enquiry this quotation answers, when there is no deal yet (spine rule). */
    leadId: uuid('lead_id').references(() => lead.id, { onDelete: 'set null' }),
    projectId: uuid('project_id').references(() => project.id, { onDelete: 'set null' }),
    /** The change order it prices for the client. */
    changeOrderId: uuid('change_order_id'),
    contactId: uuid('contact_id').references(() => contact.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    status: text('status').$type<'draft' | 'pending_approval' | 'approved' | 'sent' | 'accepted' | 'rejected' | 'superseded'>().notNull().default('draft'),
    quoteDate: date('quote_date').notNull(),
    validUntil: date('valid_until'),
    /** State key of the place of supply; decides CGST+SGST (same state as the firm) or IGST. */
    placeOfSupply: text('place_of_supply'),
    /** A person chose it. Otherwise it is read from the site address. */
    placeChosen: boolean('place_chosen').notNull().default(false),
    clientName: text('client_name').notNull(),
    clientAddress: text('client_address'),
    clientGstin: text('client_gstin'),
    clientPhone: text('client_phone'),
    clientEmail: text('client_email'),
    /** Where the work is, when it differs from the billing address. */
    siteAddress: text('site_address'),
    /** Scope of work, printed before the line table (PandaDoc's intro block). */
    scope: text('scope'),
    /** Quote-level discount before GST (Zoho's entity discount): a percentage or a rupee amount. */
    discountType: text('discount_type').$type<'percent' | 'amount'>().notNull().default('percent'),
    discountValue: numeric('discount_value', { precision: 14, scale: 2, mode: 'number' }).notNull().default(0),
    /** Adjustment after GST, plus or minus (Zoho's Adjustment line). */
    adjustment: money('adjustment').notNull().default(0),
    /** The client's typed name and drawn signature when accepting on the link. */
    /** The design's material list as it was last brought in, to show what the designer changed since. */
    designSnapshot: jsonb('design_snapshot').$type<DesignLine[]>(),
    /** The words confirmed when it was accepted; empty on those accepted before there were any. */
    confirmationText: text('confirmation_text'),
    signedName: text('signed_name'),
    signature: text('signature'),
    signedAt: timestamp('signed_at', { withTimezone: true }),
    /** Secret for the client's view-only link (shared on WhatsApp). Null until shared. */
    shareToken: text('share_token').unique(),
    /** Kind of work (construction, interiors, design…) and quality tier (economy, standard, premium…). */
    workTypeId: uuid('work_type_id').references(() => quoteWorkType.id, { onDelete: 'set null' }),
    tierId: uuid('tier_id').references(() => quoteTier.id, { onDelete: 'set null' }),
    /** Built-up (construction) or carpet (interiors) area in sq ft that per-sq-ft quantities and package rates use. */
    area: numeric('area', { precision: 12, scale: 2, mode: 'number' }),
    templateId: uuid('template_id').references(() => quoteTemplate.id, { onDelete: 'set null' }),
    /** Client's own reference, such as their enquiry or PO number. */
    referenceNumber: text('reference_number'),
    salespersonId: text('salesperson_id').references(() => user.id, { onDelete: 'set null' }),
    /** First time the client opened the shared link. */
    viewedAt: timestamp('viewed_at', { withTimezone: true }),
    notes: text('notes'),
    terms: text('terms'),
    paymentTerms: text('payment_terms'),
    /** Reverse charge applies (the client pays the GST itself). */
    reverseCharge: boolean('reverse_charge').notNull().default(false),
    /** Transport and handling charge and its GST rate (Zoho's Shipping Charges). */
    shipping: money('shipping').notNull().default(0),
    shippingGstRate: numeric('shipping_gst_rate', { precision: 5, scale: 2, mode: 'number' }).notNull().default(18),
    /** On acceptance, a retainer invoice for this percentage of the total is made (Zoho's automatic retainer). */
    retainerPercent: numeric('retainer_percent', { precision: 5, scale: 2, mode: 'number' }),
    /** The shared link stops working after this date (Zoho's Link Expiration Date); null keeps it open. */
    shareExpiresOn: date('share_expires_on'),
    /** Pictures shown on the quotation (renders, 360° views, models, site photos), as media ids in order; null shows
     *  the project's renders, 360° views and models. */
    mediaIds: jsonb('media_ids').$type<string[]>(),
    /** The kitchen and wardrobe planners' plans, so a plan can be opened again on any device. */
    plans: jsonb('plans').$type<{ kitchen?: unknown; wardrobes?: Array<{ room: string }> }>(),
    /** Approvals (PandaDoc approval workflow, Zoho's Pending Approval). */
    submittedBy: text('submitted_by').references(() => user.id, { onDelete: 'set null' }),
    approvedBy: text('approved_by').references(() => user.id, { onDelete: 'set null' }),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    /** When the accepted quote was turned into an invoice (Zoho's Invoiced status). */
    invoicedAt: timestamp('invoiced_at', { withTimezone: true }),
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
    /** Catalogue material (Cement OPC 53) and brand (UltraTech); lines with a material change brand when the tier changes. */
    material: text('material'),
    brand: text('brand'),
    /** Finish or product code the client approves, for example "Merino 1234 SF". */
    finish: text('finish'),
    /** Product name or model, as the designer wrote it. */
    product: text('product'),
    /** The line of the design's material list this came from; empty on lines written here. */
    designLineId: text('design_line_id'),
    /** The site-visit item this line was made from, so the design's line for the same thing is not added beside it. */
    visitItemId: text('visit_item_id'),
    /** The line as the system made it (words, quantity, unit, rate): unchanged means nobody has worked on it. */
    visitSeed: text('visit_seed'),
    /** Second line under the item name (Zoho's item description). */
    details: text('details'),
    /** Length × breadth in feet; when both are set, quantity is their product. */
    lengthFt: numeric('length_ft', { precision: 10, scale: 2, mode: 'number' }),
    widthFt: numeric('width_ft', { precision: 10, scale: 2, mode: 'number' }),
    /** Optional line (PandaDoc): shown with its price, left out of the total unless the client picks it. */
    optional: boolean('optional').notNull().default(false),
    selected: boolean('selected').notNull().default(true),
    libraryItemId: uuid('library_item_id').references(() => quoteLibraryItem.id, { onDelete: 'set null' }),
    hsnSac: text('hsn_sac'),
    unit: text('unit').notNull().default('nos'),
    quantity: numeric('quantity', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    rate: money('rate').notNull(),
    discountPercent: numeric('discount_percent', { precision: 5, scale: 2, mode: 'number' }).notNull().default(0),
    /** A line discount in rupees, instead of the percentage. */
    discountAmount: money('discount_amount'),
    /** The client may change the quantity of this line on their link (PandaDoc's editable quantity). */
    clientQty: boolean('client_qty').notNull().default(false),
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
    /** Generic material the item is a brand of, such as "Cement, OPC 53 grade". Items sharing a material are alternatives. */
    material: text('material'),
    brand: text('brand'),
    /** Tier this brand belongs to; null means it fits every tier. */
    tierId: uuid('tier_id').references(() => quoteTier.id, { onDelete: 'set null' }),
    workTypeId: uuid('work_type_id').references(() => quoteWorkType.id, { onDelete: 'set null' }),
    /** The brand picked first for its material and tier. */
    preferred: boolean('preferred').notNull().default(false),
    description: text('description').notNull(),
    sku: text('sku'),
    hsnSac: text('hsn_sac'),
    unit: text('unit').notNull().default('nos'),
    rate: money('rate').notNull().default(0),
    /** What the firm pays, for margin. */
    purchaseRate: money('purchase_rate'),
    /** Who the firm buys it from, their page for it, and how many days they take to deliver. */
    vendorId: uuid('vendor_id').references(() => contact.id, { onDelete: 'set null' }),
    productUrl: text('product_url'),
    leadDays: integer('lead_days'),
    gstRate: numeric('gst_rate', { precision: 5, scale: 2, mode: 'number' }).notNull().default(18),
    active: boolean('active').notNull().default(true),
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

const timestamps = () => ({
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$defaultFn(() => now())
    .$onUpdate(() => now()),
});

/** Kinds of work a firm quotes for: construction, interiors, architecture design… */
export const quoteWorkType = pgTable(
  'quote_work_type',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    /** What the area means for this work: built-up or carpet. */
    areaBasis: text('area_basis').$type<'built_up' | 'carpet' | 'plot'>().notNull().default('built_up'),
    /** SAC or HSN printed on a package-rate line. */
    sac: text('sac'),
    gstRate: numeric('gst_rate', { precision: 5, scale: 2, mode: 'number' }).notNull().default(18),
    position: integer('position').notNull().default(0),
    active: boolean('active').notNull().default(true),
    ...timestamps(),
  },
  (t) => [index('quote_work_type_ws_idx').on(t.workspaceId, t.position)],
);

/** Quality tiers, such as Economy, Standard and Premium. */
export const quoteTier = pgTable(
  'quote_tier',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    description: text('description'),
    position: integer('position').notNull().default(0),
    active: boolean('active').notNull().default(true),
    ...timestamps(),
  },
  (t) => [index('quote_tier_ws_idx').on(t.workspaceId, t.position)],
);

/** Package rate per sq ft for one work type at one tier, with what it includes. */
export const quoteTierRate = pgTable(
  'quote_tier_rate',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    workTypeId: uuid('work_type_id')
      .notNull()
      .references(() => quoteWorkType.id, { onDelete: 'cascade' }),
    tierId: uuid('tier_id')
      .notNull()
      .references(() => quoteTier.id, { onDelete: 'cascade' }),
    ratePerSqft: money('rate_per_sqft').notNull().default(0),
    inclusions: text('inclusions'),
    ...timestamps(),
  },
  (t) => [index('quote_tier_rate_idx').on(t.workspaceId, t.workTypeId, t.tierId)],
);

/** A base quotation a firm starts from: sections and lines, with quantities fixed or per sq ft of area. */
export const quoteTemplate = pgTable(
  'quote_template',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    workTypeId: uuid('work_type_id').references(() => quoteWorkType.id, { onDelete: 'set null' }),
    description: text('description'),
    title: text('title'),
    notes: text('notes'),
    terms: text('terms'),
    paymentTerms: text('payment_terms'),
    validDays: integer('valid_days').notNull().default(15),
    active: boolean('active').notNull().default(true),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    ...timestamps(),
  },
  (t) => [index('quote_template_ws_idx').on(t.workspaceId)],
);

export const quoteTemplateItem = pgTable(
  'quote_template_item',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    templateId: uuid('template_id')
      .notNull()
      .references(() => quoteTemplate.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    section: text('section').notNull().default(''),
    /** When set, the line takes the tier's brand and rate for this material from the catalogue. */
    material: text('material'),
    description: text('description').notNull(),
    hsnSac: text('hsn_sac'),
    unit: text('unit').notNull().default('nos'),
    /** fixed: quantity as written; per_sqft: quantity × the quotation's area. */
    quantityBasis: text('quantity_basis').$type<'fixed' | 'per_sqft'>().notNull().default('fixed'),
    quantity: numeric('quantity', { precision: 12, scale: 4, mode: 'number' }).notNull(),
    rate: money('rate').notNull().default(0),
    gstRate: numeric('gst_rate', { precision: 5, scale: 2, mode: 'number' }).notNull().default(18),
  },
  (t) => [index('quote_template_item_idx').on(t.templateId, t.position)],
);

/** Files attached to a quotation (drawings, mood boards, brochures): up to 5, 10 MB each, as in Zoho. */
export const quotationAttachment = pgTable(
  'quotation_attachment',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    quotationId: uuid('quotation_id')
      .notNull()
      .references(() => quotation.id, { onDelete: 'cascade' }),
    storageKey: text('storage_key').notNull(),
    fileName: text('file_name').notNull(),
    mimeType: text('mime_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    /** Shown to the client on the shared link and portal. */
    shared: boolean('shared').notNull().default(true),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('quotation_attachment_idx').on(t.quotationId)],
);
