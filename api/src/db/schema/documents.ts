import { now } from '../../lib/clock.js';
import { project } from './projects.js';
// Documents: drawings, 3D views, agreements and other files for a client, with revisions (R0, R1, …)
// and an optional client approval through a view-only link.
import { bigint, boolean, date, doublePrecision, index, integer, pgTable, text, timestamp, uuid, type AnyPgColumn, jsonb } from 'drizzle-orm/pg-core';
import { user } from './auth.js';
import { contact } from './contacts.js';
import { workspace } from './core.js';
import { deal } from './deals.js';
import { lead } from './leads.js';

export const document = pgTable(
  'document',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    /** drawing, 3d_view, agreement, quotation, invoice, site_photo, approval, purchase_order, other */
    category: text('category').notNull().default('drawing'),
    leadId: uuid('lead_id').references(() => lead.id, { onDelete: 'set null' }),
    dealId: uuid('deal_id').references(() => deal.id, { onDelete: 'set null' }),
    projectId: uuid('project_id').references(() => project.id, { onDelete: 'set null' }),
    /** The folder it is filed in (Drive and Procore folders); none means the top level. */
    folderId: uuid('folder_id').references((): AnyPgColumn => documentFolder.id, { onDelete: 'set null' }),
    contactId: uuid('contact_id').references(() => contact.id, { onDelete: 'set null' }),
    /** draft → for_approval → approved or changes_requested. A new revision goes back to draft. */
    status: text('status').$type<'draft' | 'for_approval' | 'approved' | 'changes_requested'>().notNull().default('draft'),
    currentRevision: integer('current_revision').notNull().default(0),
    /** The revision the client was asked to approve (marked as sent). The client link shows this one, never a draft. */
    sharedRevision: integer('shared_revision'),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    /** A colleague's check before the client sees it: who was asked, about which revision, and what they said. */
    reviewerId: text('reviewer_id').references(() => user.id, { onDelete: 'set null' }),
    reviewStatus: text('review_status').$type<'waiting' | 'ok' | 'changes'>(),
    reviewRevision: integer('review_revision'),
    reviewNote: text('review_note'),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    notes: text('notes'),
    /** Starred for the firm (Drive's star), shown first and in the Starred view. */
    starred: boolean('starred').notNull().default(false),
    /** In the bin (Drive's Trash): restorable for 30 days, then removed for good. */
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    deletedBy: text('deleted_by').references(() => user.id, { onDelete: 'set null' }),
    /** Secret for the client's view-and-approve link. */
    shareToken: text('share_token').unique(),
    /** The client's link stops working after this date (Drive's Add expiration); null keeps it open. */
    shareExpiresOn: date('share_expires_on'),
    /** The wording of a contract made from a template, so it can be edited into a new revision. */
    sourceText: text('source_text'),
    clientResponseBy: text('client_response_by'),
    clientResponseNote: text('client_response_note'),
    clientResponseAt: timestamp('client_response_at', { withTimezone: true }),
    clientResponseRevision: integer('client_response_revision'),
    /** Wrong phone-digit checks on the client link since the last success; the link locks after 5. */
    failedChecks: integer('failed_checks').notNull().default(0),
    lockedUntil: timestamp('locked_until', { withTimezone: true }),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$defaultFn(() => now())
      .$onUpdate(() => now()),
  },
  (t) => [index('document_workspace_idx').on(t.workspaceId, t.category), index('document_lead_idx').on(t.leadId), index('document_deal_idx').on(t.dealId)],
);

export const documentRevision = pgTable(
  'document_revision',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    documentId: uuid('document_id')
      .notNull()
      .references(() => document.id, { onDelete: 'cascade' }),
    revision: integer('revision').notNull(),
    fileName: text('file_name').notNull(),
    mimeType: text('mime_type').notNull(),
    sizeBytes: bigint('size_bytes', { mode: 'number' }).notNull(),
    storageKey: text('storage_key').notNull(),
    note: text('note'),
    /** The firm's own revision label, such as "R1 – For client approval" or "R2 – GFC". */
    label: text('label'),
    uploadedBy: text('uploaded_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('document_revision_doc_idx').on(t.documentId, t.revision)],
);

/** Every client answer, kept for the record: which revision, who, what they said, and how they were checked. */
export const documentResponse = pgTable(
  'document_response',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    documentId: uuid('document_id')
      .notNull()
      .references(() => document.id, { onDelete: 'cascade' }),
    revision: integer('revision').notNull(),
    /** The words the client confirmed (see modules/confirmations). */
    confirmationText: text('confirmation_text'),
    decision: text('decision').$type<'approved' | 'changes_requested'>().notNull(),
    name: text('name').notNull(),
    note: text('note'),
    /** How the person was checked: the last 4 digits of the client's mobile number on record. */
    verifiedBy: text('verified_by').$type<'phone_digits' | 'none'>().notNull().default('none'),
    ip: text('ip'),
    userAgent: text('user_agent'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('document_response_doc_idx').on(t.documentId, t.createdAt)],
);

/** A document sent for e-signature through Zoho Sign (Aadhaar eSign where the account offers it). */
export const signRequest = pgTable(
  'sign_request',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    documentId: uuid('document_id')
      .notNull()
      .references(() => document.id, { onDelete: 'cascade' }),
    revision: integer('revision').notNull(),
    providerRequestId: text('provider_request_id').notNull(),
    signerName: text('signer_name').notNull(),
    signerEmail: text('signer_email').notNull(),
    method: text('method').$type<'esign' | 'aadhaar'>().notNull().default('esign'),
    status: text('status').$type<'sent' | 'completed' | 'declined' | 'expired' | 'recalled'>().notNull().default('sent'),
    /** The revision the signed copy was saved as. */
    signedRevision: integer('signed_revision'),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
    completedAt: timestamp('completed_at', { withTimezone: true }),
  },
  (t) => [index('sign_request_doc_idx').on(t.documentId), index('sign_request_status_idx').on(t.status)],
);

/** Folders for documents (Google Drive, Procore's Documents tool): nested, for the whole firm. */
export const documentFolder = pgTable(
  'document_folder',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    parentId: uuid('parent_id').references((): AnyPgColumn => documentFolder.id, { onDelete: 'cascade' }),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('document_folder_ws_idx').on(t.workspaceId, t.parentId)],
);

/**
 * Pins with comments on a drawing (Procore and Bluebeam markups): where on which page of which revision, what to
 * change, the thread of replies, and whether it is resolved.
 */
export const documentMarkup = pgTable(
  'document_markup',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    documentId: uuid('document_id')
      .notNull()
      .references(() => document.id, { onDelete: 'cascade' }),
    revision: integer('revision').notNull(),
    page: integer('page').notNull().default(1),
    /** Position as a share of the page's width and height (0 to 1), so it stays put at any zoom. */
    x: doublePrecision('x').notNull(),
    y: doublePrecision('y').notNull(),
    /** Pin number on this revision: 1, 2, 3… */
    number: integer('number').notNull(),
    body: text('body').notNull(),
    parentId: uuid('parent_id').references((): AnyPgColumn => documentMarkup.id, { onDelete: 'cascade' }),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
    resolvedBy: text('resolved_by').references(() => user.id, { onDelete: 'set null' }),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('document_markup_doc_idx').on(t.documentId, t.revision)],
);

/** The organization's own contract templates (PandaDoc): text with {{fields}} filled from the project, deal or lead. */
export const contractTemplate = pgTable(
  'contract_template',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    body: text('body').notNull(),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$defaultFn(() => now())
      .$onUpdate(() => now()),
  },
  (t) => [index('contract_template_ws_idx').on(t.workspaceId)],
);

/** Several design files the client answers once, on one link. */
export const designSet = pgTable('design_set', {
  id: uuid('id').primaryKey().defaultRandom(),
  workspaceId: uuid('workspace_id').notNull().references(() => workspace.id, { onDelete: 'cascade' }),
  token: text('token').notNull().unique(),
  documentIds: jsonb('document_ids').$type<string[]>().notNull(),
  createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
});
