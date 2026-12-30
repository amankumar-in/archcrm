// Project tools from Procore and Buildertrend: change orders, client selections with allowances,
// punch (snag) list, RFIs and a budget by cost head.
import { boolean, date, index, integer, numeric, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { now } from '../../lib/clock.js';
import { user } from './auth.js';
import { contact } from './contacts.js';
import { workspace } from './core.js';
import { project, projectPhoto } from './projects.js';
import { quoteLibraryItem } from './quotations.js';

const money = (name: string) => numeric(name, { precision: 14, scale: 2, mode: 'number' });
const stamps = () => ({
  createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$defaultFn(() => now())
    .$onUpdate(() => now()),
});
const ws = () =>
  uuid('workspace_id')
    .notNull()
    .references(() => workspace.id, { onDelete: 'cascade' });
const proj = () =>
  uuid('project_id')
    .notNull()
    .references(() => project.id, { onDelete: 'cascade' });

/** Extra work (or a credit) agreed after the contract. Approved change orders add to the contract value. */
export const changeOrder = pgTable(
  'change_order',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: ws(),
    projectId: proj(),
    number: integer('number').notNull(),
    title: text('title').notNull(),
    description: text('description'),
    reason: text('reason').$type<'client_request' | 'site_condition' | 'design_change' | 'selection_overage' | 'other'>().notNull().default('client_request'),
    /** Before GST; negative for a credit. */
    amount: money('amount').notNull().default(0),
    gstRate: numeric('gst_rate', { precision: 5, scale: 2, mode: 'number' }).notNull().default(18),
    /** Days the change adds to the schedule. */
    scheduleDays: integer('schedule_days').notNull().default(0),
    status: text('status').$type<'draft' | 'sent' | 'approved' | 'declined'>().notNull().default('draft'),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    /** Name typed by the client when approving on their project page, or the team member who recorded it. */
    decidedBy: text('decided_by'),
    /** The words the client confirmed (see modules/confirmations). */
    confirmationText: text('confirmation_text'),
    decisionNote: text('decision_note'),
    selectionId: uuid('selection_id'),
    ...stamps(),
  },
  (t) => [index('change_order_project_idx').on(t.projectId, t.number)],
);

/** A choice the client makes (tiles, laminate, fittings) within an allowance. */
export const projectSelection = pgTable(
  'project_selection',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: ws(),
    projectId: proj(),
    title: text('title').notNull(),
    room: text('room'),
    category: text('category'),
    allowance: money('allowance').notNull().default(0),
    dueDate: date('due_date'),
    status: text('status').$type<'open' | 'chosen' | 'approved'>().notNull().default('open'),
    chosenOptionId: uuid('chosen_option_id'),
    chosenAt: timestamp('chosen_at', { withTimezone: true }),
    /** The words the client confirmed (see modules/confirmations). */
    confirmationText: text('confirmation_text'),
    chosenBy: text('chosen_by'),
    notes: text('notes'),
    position: integer('position').notNull().default(0),
    ...stamps(),
  },
  (t) => [index('project_selection_idx').on(t.projectId, t.position)],
);

export const projectSelectionOption = pgTable(
  'project_selection_option',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    selectionId: uuid('selection_id')
      .notNull()
      .references(() => projectSelection.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    brand: text('brand'),
    description: text('description'),
    /** Price for the whole selection (quantity × rate), before GST. */
    price: money('price').notNull().default(0),
    libraryItemId: uuid('library_item_id').references(() => quoteLibraryItem.id, { onDelete: 'set null' }),
    position: integer('position').notNull().default(0),
  },
  (t) => [index('project_selection_option_idx').on(t.selectionId, t.position)],
);

/** Snag (punch) list: work to fix before handover, with location, trade and sign-off. */
export const punchItem = pgTable(
  'punch_item',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: ws(),
    projectId: proj(),
    number: integer('number').notNull(),
    title: text('title').notNull(),
    description: text('description'),
    location: text('location'),
    trade: text('trade'),
    priority: text('priority').$type<'low' | 'medium' | 'high'>().notNull().default('medium'),
    assigneeId: text('assignee_id').references(() => user.id, { onDelete: 'set null' }),
    dueDate: date('due_date'),
    status: text('status').$type<'open' | 'ready_for_review' | 'closed'>().notNull().default('open'),
    photoId: uuid('photo_id').references(() => projectPhoto.id, { onDelete: 'set null' }),
    /** The contractor (a vendor contact) who must fix it, and their photo and note once fixed. */
    vendorId: uuid('vendor_id').references(() => contact.id, { onDelete: 'set null' }),
    fixPhotoId: uuid('fix_photo_id').references(() => projectPhoto.id, { onDelete: 'set null' }),
    fixedNote: text('fixed_note'),
    fixedAt: timestamp('fixed_at', { withTimezone: true }),
    closedAt: timestamp('closed_at', { withTimezone: true }),
    closedBy: text('closed_by').references(() => user.id, { onDelete: 'set null' }),
    ...stamps(),
  },
  (t) => [index('punch_item_project_idx').on(t.projectId, t.number)],
);

/** A contractor's link to their snags on one project (Procore shares the punch list with the subcontractor). */
export const punchShare = pgTable(
  'punch_share',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: ws(),
    projectId: proj(),
    vendorId: uuid('vendor_id')
      .notNull()
      .references(() => contact.id, { onDelete: 'cascade' }),
    token: text('token').notNull().unique(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  // Not unique: a merged vendor keeps both links working.
  (t) => [index('punch_share_project_vendor_idx').on(t.projectId, t.vendorId)],
);

/** Request for information: a question to the architect, consultant or client that blocks site work. */
export const rfi = pgTable(
  'rfi',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: ws(),
    projectId: proj(),
    number: integer('number').notNull(),
    subject: text('subject').notNull(),
    question: text('question').notNull(),
    /** Who must answer: a team member or someone outside (structural consultant, client). */
    assigneeId: text('assignee_id').references(() => user.id, { onDelete: 'set null' }),
    askedTo: text('asked_to'),
    dueDate: date('due_date'),
    status: text('status').$type<'open' | 'answered' | 'closed'>().notNull().default('open'),
    answer: text('answer'),
    answeredAt: timestamp('answered_at', { withTimezone: true }),
    answeredBy: text('answered_by'),
    costImpact: text('cost_impact').$type<'none' | 'yes' | 'unknown'>().notNull().default('unknown'),
    scheduleImpact: text('schedule_impact').$type<'none' | 'yes' | 'unknown'>().notNull().default('unknown'),
    /** The drawing or detail it is about ("A-104, kitchen elevation"). */
    drawingRef: text('drawing_ref'),
    /** Sent to someone outside the firm: their e-mail and the link they answer on, without signing in. */
    askedToEmail: text('asked_to_email'),
    shareToken: text('share_token').unique(),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    ...stamps(),
  },
  (t) => [index('rfi_project_idx').on(t.projectId, t.number)],
);

/** The back-and-forth on an RFI (Procore's responses): from the team or from the consultant on the link. One is the official answer. */
export const rfiResponse = pgTable(
  'rfi_response',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    rfiId: uuid('rfi_id')
      .notNull()
      .references(() => rfi.id, { onDelete: 'cascade' }),
    body: text('body').notNull(),
    authorName: text('author_name').notNull(),
    userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
    /** Written on the shared link by someone outside the firm. */
    external: boolean('external').notNull().default(false),
    official: boolean('official').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('rfi_response_rfi_idx').on(t.rfiId)],
);

/** Budget by cost head (civil, electrical, carpentry…). Committed comes from purchase orders, spent from deliveries. */
export const projectBudgetLine = pgTable(
  'project_budget_line',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: ws(),
    projectId: proj(),
    costCode: text('cost_code').notNull(),
    description: text('description'),
    /** Some quoted lines under this head have no purchase rate yet, so the budget is incomplete (no margin shown). */
    estimated: boolean('estimated').notNull().default(false),
    budget: money('budget').notNull().default(0),
    position: integer('position').notNull().default(0),
    ...stamps(),
  },
  (t) => [index('project_budget_idx').on(t.projectId, t.position)],
);

/** What the firm (or a vendor) guarantees after handover, and until when (Buildertrend's warranty). */
export const projectWarranty = pgTable(
  'project_warranty',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: ws(),
    projectId: proj(),
    /** What is covered: modular woodwork, waterproofing, chimney and hob… */
    item: text('item').notNull(),
    months: integer('months').notNull(),
    startsOn: date('starts_on').notNull(),
    endsOn: date('ends_on').notNull(),
    /** The vendor who backs it, when it is not the firm's own. */
    vendorId: uuid('vendor_id').references(() => contact.id, { onDelete: 'set null' }),
    /** The warranty card, in Documents. */
    documentId: uuid('document_id'),
    terms: text('terms'),
    /** When the manager was told it is about to end. */
    endingNotifiedAt: timestamp('ending_notified_at', { withTimezone: true }),
    ...stamps(),
  },
  (t) => [index('project_warranty_project_idx').on(t.projectId), index('project_warranty_ends_idx').on(t.endsOn)],
);

/** A problem reported after handover. A service visit is a site visit (visitId). */
export const warrantyClaim = pgTable(
  'warranty_claim',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: ws(),
    projectId: proj(),
    number: integer('number').notNull(),
    title: text('title').notNull(),
    description: text('description'),
    location: text('location'),
    priority: text('priority').$type<'low' | 'medium' | 'high'>().notNull().default('medium'),
    status: text('status').$type<'open' | 'scheduled' | 'closed'>().notNull().default('open'),
    /** How it ended: fixed under warranty, fixed and charged, or not covered. */
    resolution: text('resolution').$type<'fixed' | 'charged' | 'not_covered'>(),
    resolutionNote: text('resolution_note'),
    warrantyId: uuid('warranty_id').references(() => projectWarranty.id, { onDelete: 'set null' }),
    assigneeId: text('assignee_id').references(() => user.id, { onDelete: 'set null' }),
    dueDate: date('due_date'),
    visitId: uuid('visit_id'),
    photoId: uuid('photo_id').references(() => projectPhoto.id, { onDelete: 'set null' }),
    /** The same as a snag's: who must fix it, and their photo and note once fixed. */
    vendorId: uuid('vendor_id').references(() => contact.id, { onDelete: 'set null' }),
    fixPhotoId: uuid('fix_photo_id').references(() => projectPhoto.id, { onDelete: 'set null' }),
    fixedNote: text('fixed_note'),
    fixedAt: timestamp('fixed_at', { withTimezone: true }),
    /** The client's name when they raised it on their project page; empty when the team did. */
    reportedBy: text('reported_by'),
    closedAt: timestamp('closed_at', { withTimezone: true }),
    closedBy: text('closed_by').references(() => user.id, { onDelete: 'set null' }),
    ...stamps(),
  },
  (t) => [uniqueIndex('warranty_claim_number_idx').on(t.projectId, t.number)],
);
