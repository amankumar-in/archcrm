import { now } from '../../lib/clock.js';
// Projects: execution after a deal is booked. Stages (with planned and actual dates and payment
// milestones), and daily progress reports (DPR) from site with manpower, work done, materials and photos.
import { bigint, date, doublePrecision, index, integer, jsonb, numeric, pgTable, text, timestamp, uniqueIndex, uuid, boolean } from 'drizzle-orm/pg-core';
import { user } from './auth.js';
import { contact } from './contacts.js';
import { branch, workspace } from './core.js';
import { deal } from './deals.js';
import { lead } from './leads.js';

export const project = pgTable(
  'project',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    /** The branch it belongs to; filled in by the database when left out (see the fill_branch trigger). */
    branchId: uuid('branch_id').references(() => branch.id, { onDelete: 'set null' }),
    /** Short sequential number per firm, shown as P-0001. */
    number: integer('number').notNull(),
    name: text('name').notNull(),
    dealId: uuid('deal_id').references(() => deal.id, { onDelete: 'set null' }),
    leadId: uuid('lead_id').references(() => lead.id, { onDelete: 'set null' }),
    contactId: uuid('contact_id').references(() => contact.id, { onDelete: 'set null' }),
    /** Values of the firm's custom fields, keyed by field key. */
    custom: jsonb('custom').$type<Record<string, unknown>>().notNull().default({}),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    clientName: text('client_name').notNull(),
    clientPhone: text('client_phone'),
    siteAddress: text('site_address'),
    /** The state a person gave when the site address does not say it (lib/place-of-supply.ts). */
    placeOfSupply: text('place_of_supply'),
    /** What is not billed here is billed outside ArchCRM, as said when the job was closed. */
    billedElsewhere: boolean('billed_elsewhere').notNull().default(false),
    /** The pin someone set on the map. Without one, the map uses the latest site visit's position. */
    lat: doublePrecision('lat'),
    lng: doublePrecision('lng'),
    /** planning, in_progress, on_hold, completed, cancelled */
    status: text('status').$type<'planning' | 'in_progress' | 'on_hold' | 'completed' | 'cancelled'>().notNull().default('planning'),
    /** Stage template used: full_home, modular, renovation, architecture, custom. */
    jobType: text('job_type').notNull().default('full_home'),
    startDate: date('start_date'),
    targetDate: date('target_date'),
    completedOn: date('completed_on'),
    /** What the client pays in rupees, including GST (accepted quotation total, else the deal value). */
    contractValue: bigint('contract_value', { mode: 'number' }),
    managerId: text('manager_id').references(() => user.id, { onDelete: 'set null' }),
    supervisorId: text('supervisor_id').references(() => user.id, { onDelete: 'set null' }),
    notes: text('notes'),
    /** Secret for the client's project page (progress, change orders, selections). Null until shared. */
    clientToken: text('client_token').unique(),
    /** The picture on project cards, lists and the header: a project photo id. Empty means the latest photo. */
    coverPhotoId: uuid('cover_photo_id'),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$defaultFn(() => now())
      .$onUpdate(() => now()),
  },
  (t) => [index('project_workspace_idx').on(t.workspaceId, t.status), index('project_deal_idx').on(t.dealId)],
);

export const projectStage = pgTable(
  'project_stage',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => project.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    position: integer('position').notNull(),
    status: text('status').$type<'not_started' | 'in_progress' | 'done'>().notNull().default('not_started'),
    plannedStart: date('planned_start'),
    plannedEnd: date('planned_end'),
    actualStart: date('actual_start'),
    actualEnd: date('actual_end'),
    /** Finish-to-start link for the Gantt: this stage starts after that one ends. */
    dependsOnId: uuid('depends_on_id'),
    /** Percent complete, 0–100, shown as the bar's fill. */
    progress: integer('progress').notNull().default(0),
    /** Planned dates when the schedule was first agreed, to show slippage (baseline). */
    baselineStart: date('baseline_start'),
    baselineEnd: date('baseline_end'),
  },
  (t) => [index('project_stage_project_idx').on(t.projectId, t.position)],
);

export interface ReportDelay {
  reason: 'rain' | 'material' | 'labour' | 'client' | 'power' | 'other';
  hours: number;
  note?: string | null;
}

export interface Manpower {
  trade: string;
  count: number;
}

export const projectReport = pgTable(
  'project_report',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => project.id, { onDelete: 'cascade' }),
    reportDate: date('report_date').notNull(),
    stageId: uuid('stage_id').references(() => projectStage.id, { onDelete: 'set null' }),
    workDone: text('work_done').notNull(),
    manpower: jsonb('manpower').$type<Manpower[]>().notNull().default([]),
    materials: text('materials'),
    issues: text('issues'),
    nextPlan: text('next_plan'),
    /** Weather on site that day (Procore's weather snapshot, kept simple). */
    weather: text('weather').$type<'sunny' | 'cloudy' | 'rain' | 'heavy_rain' | 'very_hot'>(),
    /** Time lost on site, with the reason (Procore's Delays log). */
    delays: jsonb('delays').$type<ReportDelay[]>().notNull().default([]),
    /** Who came to site: client, architect, society, inspector. */
    visitors: text('visitors'),
    /** Shown on the client's project page (Buildertrend's visibility). */
    sharedWithClient: boolean('shared_with_client').notNull().default(false),
    /** A completed day is locked until reopened (Procore's Complete Day). */
    completedBy: text('completed_by').references(() => user.id, { onDelete: 'set null' }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$defaultFn(() => now())
      .$onUpdate(() => now()),
  },
  (t) => [uniqueIndex('project_report_day_idx').on(t.projectId, t.reportDate)],
);

export const projectPhoto = pgTable(
  'project_photo',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    projectId: uuid('project_id')
      .notNull()
      .references(() => project.id, { onDelete: 'cascade' }),
    reportId: uuid('report_id').references(() => projectReport.id, { onDelete: 'cascade' }),
    /** Challan or material photo taken when a delivery was received (purchase_receipt). */
    receiptId: uuid('receipt_id'),
    fileName: text('file_name').notNull(),
    mimeType: text('mime_type').notNull(),
    sizeBytes: bigint('size_bytes', { mode: 'number' }).notNull(),
    storageKey: text('storage_key').notNull(),
    caption: text('caption'),
    /** photo, render (3D still), pano (360° equirectangular), model (GLB 3D model) or video. */
    kind: text('kind').$type<'photo' | 'render' | 'pano' | 'model' | 'video'>().notNull().default('photo'),
    /** Album: the room or area it shows, and the stage it was taken in. */
    room: text('room'),
    stageId: uuid('stage_id'),
    /** before / after pairs (Houzz Pro's before-and-after). */
    phase: text('phase').$type<'before' | 'after'>(),
    /** On the client's project page. Off until the team chooses it. */
    sharedWithClient: boolean('shared_with_client').notNull().default(false),
    /** Sent by the vendor with a progress update on their order (vendor_update). */
    vendorUpdateId: uuid('vendor_update_id'),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('project_photo_project_idx').on(t.projectId, t.createdAt)],
);

/** Payment schedule: what the client pays when. Shares should add up to 100% of the contract value. */
export const projectMilestone = pgTable(
  'project_milestone',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => project.id, { onDelete: 'cascade' }),
    label: text('label').notNull(),
    percent: numeric('percent', { precision: 5, scale: 2, mode: 'number' }).notNull(),
    /** Due when this stage is done; no stage means due at the start (booking advance). */
    stageId: uuid('stage_id').references(() => projectStage.id, { onDelete: 'set null' }),
    position: integer('position').notNull(),
  },
  (t) => [index('project_milestone_project_idx').on(t.projectId, t.position)],
);

/** Money received from the client against a milestone. */
export const projectPayment = pgTable(
  'project_payment',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => project.id, { onDelete: 'cascade' }),
    milestoneId: uuid('milestone_id').references(() => projectMilestone.id, { onDelete: 'set null' }),
    /** The invoice this payment settles, when one was raised. */
    invoiceId: uuid('invoice_id'),
    /** Money drawn from this advance (a paid retainer), so it is not a second receipt: the advance itself is counted. */
    advanceId: uuid('advance_id'),
    amount: bigint('amount', { mode: 'number' }).notNull(),
    /** Tax deducted at source by the client (business clients). Counts towards what the client has settled. */
    tds: bigint('tds', { mode: 'number' }).notNull().default(0),
    receivedOn: date('received_on').notNull(),
    /** upi, neft, rtgs, imps, cheque, cash, card */
    mode: text('mode').notNull(),
    /** Payment receipt number, shared with invoice payments (PR-0001); both parts of a split keep it. */
    number: integer('number'),
    reference: text('reference'),
    depositTo: text('deposit_to'),
    bankCharges: bigint('bank_charges', { mode: 'number' }).notNull().default(0),
    note: text('note'),
    /** Returned to the client, the sum of its client_refund rows. */
    refunded: bigint('refunded', { mode: 'number' }).notNull().default(0),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('project_payment_project_idx').on(t.projectId, t.receivedOn), index('project_payment_advance_idx').on(t.advanceId)],
);
