import { now } from '../../lib/clock.js';
import { project } from './projects.js';
import { contact } from './contacts.js';
// Site visits: scheduled visits to a client's property, check-in/out, and room measurements.
import { doublePrecision, index, integer, numeric, pgTable, text, timestamp, uuid, boolean, jsonb } from 'drizzle-orm/pg-core';
import { user } from './auth.js';
import { workspace } from './core.js';
import { deal } from './deals.js';
import { lead } from './leads.js';

export const siteVisit = pgTable(
  'site_visit',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    /** Short sequential number per firm, shown as SV-0001. */
    number: integer('number').notNull(),
    leadId: uuid('lead_id').references(() => lead.id, { onDelete: 'set null' }),
    dealId: uuid('deal_id').references(() => deal.id, { onDelete: 'set null' }),
    projectId: uuid('project_id').references(() => project.id, { onDelete: 'set null' }),
    contactId: uuid('contact_id').references(() => contact.id, { onDelete: 'set null' }),
    /** Who is visited, for visits without a lead: name and phone. */
    contactName: text('contact_name').notNull(),
    contactPhone: text('contact_phone'),
    /** Leave the client out of automatic reminders for this visit. */
    noClientReminder: boolean('no_client_reminder').notNull().default(false),
    purpose: text('purpose').notNull().default('measurement'),
    /** Filled site survey checklists: template id → item id → answer (photo answers are media ids). */
    checklists: jsonb('checklists').$type<Record<string, Record<string, unknown>>>().notNull().default({}),
    /** Values of the firm's custom fields, keyed by field key. */
    custom: jsonb('custom').$type<Record<string, unknown>>().notNull().default({}),
    scheduledAt: timestamp('scheduled_at', { withTimezone: true }).notNull(),
    durationMinutes: integer('duration_minutes').notNull().default(60),
    address: text('address'),
    mapsUrl: text('maps_url'),
    /** Where it is on the map: a pin someone set, or read from the visit's Google Maps link ("none": the link has no position). */
    lat: doublePrecision('lat'),
    lng: doublePrecision('lng'),
    geoFrom: text('geo_from').$type<'pin' | 'link' | 'none'>(),
    assignedTo: text('assigned_to').references(() => user.id, { onDelete: 'set null' }),
    status: text('status').$type<'scheduled' | 'checked_in' | 'completed' | 'cancelled' | 'no_show'>().notNull().default('scheduled'),
    checkInAt: timestamp('check_in_at', { withTimezone: true }),
    checkInLat: doublePrecision('check_in_lat'),
    checkInLng: doublePrecision('check_in_lng'),
    checkOutAt: timestamp('check_out_at', { withTimezone: true }),
    checkOutLat: doublePrecision('check_out_lat'),
    checkOutLng: doublePrecision('check_out_lng'),
    outcome: text('outcome'),
    /** What the visit achieved (research §9): measured, partly measured, client away, rescheduled, site not ready. */
    result: text('result').$type<'measured' | 'partly_measured' | 'client_absent' | 'rescheduled' | 'site_not_ready' | 'cancelled'>(),
    /** Indian addresses: a landmark, and the society gate or security contact. */
    landmark: text('landmark'),
    gateNote: text('gate_note'),
    /** Flat type (1RK to 4BHK+, villa, row house) and the builder's super built-up area, typed from their documents. */
    bhk: text('bhk'),
    superBuiltUpSqft: numeric('super_built_up_sqft', { precision: 10, scale: 2, mode: 'number' }),
    nextStep: text('next_step'),
    instructions: text('instructions'),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
      .$defaultFn(() => now()),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$defaultFn(() => now())
      .$onUpdate(() => now()),
  },
  (t) => [
    index('site_visit_workspace_time_idx').on(t.workspaceId, t.scheduledAt),
    index('site_visit_assigned_idx').on(t.workspaceId, t.assignedTo),
  ],
);

/** Room-wise measurements recorded at the visit, in feet. */
export const siteRoom = pgTable(
  'site_room',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    visitId: uuid('visit_id')
      .notNull()
      .references(() => siteVisit.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    lengthFt: numeric('length_ft', { precision: 8, scale: 2, mode: 'number' }),
    widthFt: numeric('width_ft', { precision: 8, scale: 2, mode: 'number' }),
    heightFt: numeric('height_ft', { precision: 8, scale: 2, mode: 'number' }),
    /** Counts towards carpet area (balconies, utility and dry balcony do not, as RERA defines it). */
    inCarpet: boolean('in_carpet').notNull().default(true),
    notes: text('notes'),
    position: integer('position').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
      .$defaultFn(() => now()),
  },
  (t) => [index('site_room_visit_idx').on(t.visitId, t.position)],
);

/** Photos and videos taken at a site visit. Files live on disk under UPLOAD_DIR. */
export const siteMedia = pgTable(
  'site_media',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    visitId: uuid('visit_id')
      .notNull()
      .references(() => siteVisit.id, { onDelete: 'cascade' }),
    roomId: uuid('room_id').references(() => siteRoom.id, { onDelete: 'set null' }),
    /** photo, video, audio (a voice note) or pano (a 360 photo). */
    kind: text('kind').$type<'photo' | 'video' | 'audio' | 'pano'>().notNull(),
    /** A marked-up copy of this photo (CompanyCam's annotate keeps the original). */
    sketchOf: uuid('sketch_of'),
    fileName: text('file_name').notNull(),
    mimeType: text('mime_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    storageKey: text('storage_key').notNull(),
    caption: text('caption'),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
      .$defaultFn(() => now()),
  },
  (t) => [index('site_media_visit_idx').on(t.visitId, t.createdAt)],
);

/**
 * What is to be made in a room, as the site visit sheet lists it: the item (Wardrobe), its material and finish, and its
 * size. The quotation takes these lines as they are, so nothing is typed twice.
 */
export const siteItem = pgTable(
  'site_item',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    roomId: uuid('room_id')
      .notNull()
      .references(() => siteRoom.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    /** Ply, finish and hardware, as one line: "18mm MR ply, matt laminate, soft-close hinges". */
    material: text('material'),
    brand: text('brand'),
    heightFt: numeric('height_ft', { precision: 8, scale: 2, mode: 'number' }),
    widthFt: numeric('width_ft', { precision: 8, scale: 2, mode: 'number' }),
    count: integer('count').notNull().default(1),
    /** Set only when the size is not height by width: a kitchen planner's running feet, say. */
    quantity: numeric('quantity', { precision: 12, scale: 3, mode: 'number' }),
    unit: text('unit'),
    notes: text('notes'),
    position: integer('position').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('site_item_room_idx').on(t.roomId, t.position)],
);

/**
 * Openings, structure and service points on a room's walls (magicplan's doors and windows, a site survey's existing
 * conditions). Walls are numbered 1-4 clockwise from the entrance; sizes in feet.
 */
export const siteRoomFeature = pgTable(
  'site_room_feature',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    roomId: uuid('room_id')
      .notNull()
      .references(() => siteRoom.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(),
    wall: integer('wall'),
    widthFt: numeric('width_ft', { precision: 8, scale: 2, mode: 'number' }),
    heightFt: numeric('height_ft', { precision: 8, scale: 2, mode: 'number' }),
    /** Sill height for a window, drop below the ceiling for a beam. */
    levelFt: numeric('level_ft', { precision: 8, scale: 2, mode: 'number' }),
    /** Distance from the wall's left corner. */
    offsetFt: numeric('offset_ft', { precision: 8, scale: 2, mode: 'number' }),
    count: integer('count').notNull().default(1),
    notes: text('notes'),
    position: integer('position').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow().$defaultFn(() => now()),
  },
  (t) => [index('site_room_feature_room_idx').on(t.roomId, t.position)],
);
