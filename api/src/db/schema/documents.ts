import { now } from '../../lib/clock.js';
// Documents: drawings, 3D views, agreements and other files for a client, with revisions (R0, R1, …)
// and an optional client approval through a view-only link.
import { bigint, index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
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
    contactId: uuid('contact_id').references(() => contact.id, { onDelete: 'set null' }),
    /** draft → for_approval → approved or changes_requested. A new revision goes back to draft. */
    status: text('status').$type<'draft' | 'for_approval' | 'approved' | 'changes_requested'>().notNull().default('draft'),
    currentRevision: integer('current_revision').notNull().default(0),
    notes: text('notes'),
    /** Secret for the client's view-and-approve link. */
    shareToken: text('share_token').unique(),
    clientResponseBy: text('client_response_by'),
    clientResponseNote: text('client_response_note'),
    clientResponseAt: timestamp('client_response_at', { withTimezone: true }),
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
    uploadedBy: text('uploaded_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('document_revision_doc_idx').on(t.documentId, t.revision)],
);
