import { designLine } from '../modules/design-list.js';
import { looksAlike } from '../modules/design-list.js';
import { confirmations } from '../modules/confirmations.js';
import { nextQuoteNumber, quoteNumber } from '../lib/quote-number.js';
import { feetInches } from '../lib/feet.js';
import { firmAt, type FirmAt } from '../lib/branches.js';
import { among, approvesFor, sees } from '../lib/record-access.js';
import { notify } from '../lib/notify.js';
import { asksForQuotation, completeTasks } from './tasks.js';
import { and, asc, desc, eq, ilike, inArray, isNull, ne, or, sql, type SQL } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { randomBytes } from 'node:crypto';
import { changeOrder, contact, deal, dealActivity, lead, membership, project, pipelineStage, quotation, quotationItem, quoteLibraryItem, quoteTemplate, quoteTemplateItem, quoteTier, quoteTierRate, quoteWorkType, siteItem, siteRoom, siteRoomFeature, siteVisit, task, user, workspace } from '../db/schema/index.js';
import { ensureCatalogue } from './quote-catalogue.js';
import { convertLead, moveAlong } from './deals.js';
import { leadValueOf } from '../lib/lead-value.js';
import { pickForTier } from '../modules/quote-catalogue.js';
import { now } from '../lib/clock.js';
import { normalizePhone } from '../lib/phone.js';
import { clientContact } from './projects.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, HttpError, notFound } from '../lib/errors.js';
import { afterAccepted, assertPriced, assertQuotePlace, holdForApproval } from './quotations-more.js';
import { quoteMoney } from '../lib/client-money.js';
import { isJobQuote } from '../lib/already-billed.js';
import { jobPlace, stateOfQuote, stateOfSite } from '../lib/place-of-supply.js';
import { ownerIds, logPurchase } from '../lib/purchase-log.js';
import { isValidGstin, stateKeys } from '../modules/india.js';
import { kindOf } from '../modules/firm-kinds.js';
import { serviceTypes } from '../modules/lead-options.js';
import { allGstRates, lineAmount, quoteTotals, units, type QuoteOptions } from '../modules/quote-math.js';

type Workspace = typeof workspace.$inferSelect;
export const firmGstRates = (w: Workspace) => (w.gstRates?.length ? w.gstRates.map(Number) : [0, 5, 18, 40]).sort((a, b) => a - b);

export { quoteNumber };
/** Today in India: before 5:30 in the morning the UTC date is still yesterday's. */
const today = () => new Date(now().getTime() + 330 * 60_000).toISOString().slice(0, 10);
const addDays = (d: string, n: number) => new Date(new Date(`${d}T00:00:00Z`).getTime() + n * 86_400_000).toISOString().slice(0, 10);

/** What a quotation says until the firm writes its own: the terms and the payment steps of its kind of work. */
const defaultTerms = (w: { firmType: string }) => kindOf(w.firmType).terms.join('\n');
const defaultPaymentTerms = (w: { firmType: string }) => kindOf(w.firmType).paymentTerms.join('\n');

/** Own-records roles see quotations they made or that belong to their deals. */
export async function loadQuote(ctx: WorkspaceContext, id: string) {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) throw notFound('Quotation');
  const [row] = await db
    .select({ quote: quotation, dealOwner: deal.ownerId })
    .from(quotation)
    .leftJoin(deal, eq(deal.id, quotation.dealId))
    .where(and(eq(quotation.id, parsed.data), eq(quotation.workspaceId, ctx.workspace.id)));
  if (!row) throw notFound('Quotation');
  if (!sees(ctx, row.quote.createdBy, row.dealOwner)) throw notFound('Quotation');
  return row.quote;
}

const itemBody = z.object({
  section: z.string().trim().max(80).default(''),
  description: z.string().trim().min(1, 'Describe the item.').max(500),
  material: z.string().trim().max(120).nullish().transform((v) => v || null),
  brand: z.string().trim().max(120).nullish().transform((v) => v || null),
  finish: z.string().trim().max(120).nullish().transform((v) => v || null),
  product: z.string().trim().max(200).nullish().transform((v) => v || null),
  designLineId: z.string().max(40).nullish().transform((v) => v || null),
  visitItemId: z.string().max(40).nullish().transform((v) => v || null),
  visitSeed: z.string().max(2000).nullish().transform((v) => v || null),
  libraryItemId: z.uuid().nullish().transform((v) => v || null),
  details: z.string().trim().max(2000).nullish().transform((v) => v || null),
  lengthFt: z.number().positive().max(100_000).nullish().transform((v) => v || null),
  widthFt: z.number().positive().max(100_000).nullish().transform((v) => v || null),
  optional: z.boolean().default(false),
  selected: z.boolean().default(true),
  hsnSac: z.string().trim().max(10).nullish().transform((v) => v || null),
  unit: z.enum(units.map((u) => u.key) as [string, ...string[]]),
  quantity: z.number().positive('Quantity must be more than 0.').max(10_000_000),
  rate: z.number().min(0).max(1_000_000_000),
  discountPercent: z.number().min(0).max(100).default(0),
  discountAmount: z.number().min(0).max(1_000_000_000).nullish().transform((v) => v || null),
  clientQty: z.boolean().default(false),
  gstRate: z.number().refine((v) => (allGstRates as readonly number[]).includes(v), 'Choose a valid GST rate.'),
});

const text = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null);
const headerBody = z.object({
  title: z.string().trim().min(1, 'Enter a title.').max(160),
  quoteDate: z.iso.date(),
  validUntil: z.iso.date().nullish(),
  placeOfSupply: z.enum(stateKeys).nullish(),
  /** The person picked the state. Left out, a state that differs from the saved one counts as picked. */
  placeChosen: z.boolean().optional(),
  clientName: z.string().trim().min(1, 'Enter the client’s name.').max(160),
  clientAddress: text(500),
  // Kept as +91…, however it was typed or shown.
  clientPhone: text(20).transform((v) => (v ? (normalizePhone(v) ?? v) : null)),
  clientGstin: text(15)
    .transform((v) => (v ? v.toUpperCase() : null))
    .refine((v) => !v || isValidGstin(v), 'Enter a valid GSTIN for the client.'),
  notes: text(4000),
  terms: text(4000),
  paymentTerms: text(2000),
  workTypeId: z.uuid().nullish().transform((v) => v || null),
  tierId: z.uuid().nullish().transform((v) => v || null),
  area: z.number().min(0).max(10_000_000).nullish().transform((v) => v || null),
  referenceNumber: text(60),
  salespersonId: text(64),
  contactId: z.uuid().nullable().optional(),
  designSnapshot: z.array(designLine).max(500).nullish().transform((v) => v ?? undefined),
  clientEmail: z.email('Enter a valid email.').nullish().or(z.literal('')).transform((v) => v || null),
  siteAddress: text(500),
  scope: text(8000),
  discountType: z.enum(['percent', 'amount']).default('percent'),
  discountValue: z.number().min(0).max(1_000_000_000).default(0),
  adjustment: z.number().min(-1_000_000_000).max(1_000_000_000).default(0),
  reverseCharge: z.boolean().default(false),
  shipping: z.number().min(0).max(100_000_000).default(0),
  shippingGstRate: z.number().refine((v) => (allGstRates as readonly number[]).includes(v), 'Choose a valid GST rate.').default(18),
  retainerPercent: z.number().min(0).max(100).nullish().transform((v) => v || null),
});

/** Totals options from a quotation (or its form): discount, adjustment and the transport charge. */
export const quoteOpts = (q: { discountType: 'percent' | 'amount'; discountValue: number; adjustment: number; shipping: number; shippingGstRate: number }) => ({
  discountType: q.discountType,
  discountValue: Number(q.discountValue),
  adjustment: Number(q.adjustment),
  shipping: { amount: Number(q.shipping), gstRate: Number(q.shippingGstRate) },
});

/** Work type, tier and salesperson must belong to the firm. */
async function checkRefs(ctx: WorkspaceContext, refs: { workTypeId?: string | null; tierId?: string | null; salespersonId?: string | null; contactId?: string | null }) {
  if (refs.contactId) {
    const [r] = await db.select({ id: contact.id }).from(contact).where(and(eq(contact.id, refs.contactId), eq(contact.workspaceId, ctx.workspace.id)));
    if (!r) throw badRequest('That contact does not exist.');
  }
  if (refs.workTypeId) {
    const [r] = await db.select({ id: quoteWorkType.id }).from(quoteWorkType).where(and(eq(quoteWorkType.id, refs.workTypeId), eq(quoteWorkType.workspaceId, ctx.workspace.id)));
    if (!r) throw badRequest('That work type does not exist.');
  }
  if (refs.tierId) {
    const [r] = await db.select({ id: quoteTier.id }).from(quoteTier).where(and(eq(quoteTier.id, refs.tierId), eq(quoteTier.workspaceId, ctx.workspace.id)));
    if (!r) throw badRequest('That tier does not exist.');
  }
  if (refs.salespersonId) {
    const [r] = await db.select({ id: membership.userId }).from(membership).where(and(eq(membership.userId, refs.salespersonId), eq(membership.workspaceId, ctx.workspace.id)));
    if (!r) throw badRequest('The salesperson is not in your organization.');
  }
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Lines for a new quotation from a template: material lines take the tier's brand and rate from the
 * catalogue; per-sq-ft quantities are multiplied by the area.
 */
async function templateLines(ctx: WorkspaceContext, templateId: string, tierId: string | null, area: number | null) {
  const [tpl] = await db.select().from(quoteTemplate).where(and(eq(quoteTemplate.id, templateId), eq(quoteTemplate.workspaceId, ctx.workspace.id)));
  if (!tpl) throw badRequest('That template does not exist.');
  const [lines, catalogue] = await Promise.all([
    db.select().from(quoteTemplateItem).where(eq(quoteTemplateItem.templateId, tpl.id)).orderBy(asc(quoteTemplateItem.position)),
    db.select().from(quoteLibraryItem).where(eq(quoteLibraryItem.workspaceId, ctx.workspace.id)),
  ]);
  if (lines.some((l) => l.quantityBasis === 'per_sqft') && !(area && area > 0)) throw badRequest('This template works out quantities from the area. Enter the area in sq ft.');
  const items = lines.map((l) => {
    const pick = l.material ? pickForTier(catalogue, l.material, tierId) : undefined;
    const quantity = l.quantityBasis === 'per_sqft' ? Math.max(r2((area ?? 0) * l.quantity), 0.01) : l.quantity;
    return {
      section: l.section,
      description: pick?.description ?? l.description,
      material: l.material,
      brand: pick?.brand ?? null,
      libraryItemId: pick?.id ?? null,
      hsnSac: pick?.hsnSac ?? l.hsnSac,
      unit: pick?.unit ?? l.unit,
      quantity,
      rate: pick ? pick.rate : l.rate,
      discountPercent: 0,
      gstRate: pick ? Number(pick.gstRate) : l.gstRate,
    };
  });
  return { tpl, items };
}

type ItemRow = z.input<typeof itemBody> & { description: string; unit: string; quantity: number; rate: number; gstRate: number; section: string };
export async function saveItems(quoteId: string, items: ItemRow[], firmState: string | null, placeOfSupply: string | null, opts: QuoteOptions = {}) {
  const totals = quoteTotals(items.map((i) => ({ ...i, discountPercent: i.discountPercent ?? 0 })), firmState, placeOfSupply, opts);
  await db.transaction(async (tx) => {
    await tx.delete(quotationItem).where(eq(quotationItem.quotationId, quoteId));
    if (items.length) {
      await tx.insert(quotationItem).values(items.map((i, position) => ({ ...i, discountPercent: i.discountPercent ?? 0, quotationId: quoteId, position, amount: lineAmount({ ...i, discountPercent: i.discountPercent ?? 0 }) })));
    }
    const { interState: _inter, taxBreakup: _b, docDiscount: _d, ...stored } = totals;
    await tx.update(quotation).set(stored).where(eq(quotation.id, quoteId));
  });
  return totals;
}

/** One line at the tier's package rate per sq ft for the work type, with what the package includes. */
async function packageFor(ctx: WorkspaceContext, workTypeId: string | null, tierId: string | null, area: number | null) {
  if (!workTypeId || !tierId) throw badRequest('Choose the kind of work and the tier for a package rate.');
  if (!area) throw badRequest('Enter the area in sq ft for a package rate.');
  const [wt] = await db.select().from(quoteWorkType).where(and(eq(quoteWorkType.id, workTypeId), eq(quoteWorkType.workspaceId, ctx.workspace.id)));
  const [tier] = await db.select().from(quoteTier).where(and(eq(quoteTier.id, tierId), eq(quoteTier.workspaceId, ctx.workspace.id)));
  if (!wt || !tier) throw badRequest('That work type or tier does not exist.');
  const [rate] = await db.select().from(quoteTierRate).where(and(eq(quoteTierRate.workTypeId, workTypeId), eq(quoteTierRate.tierId, tierId)));
  if (!rate?.ratePerSqft) throw badRequest(`Set a rate per sq ft for ${wt.name} at ${tier.name} in the catalogue first.`);
  const basis = { built_up: 'built-up area', carpet: 'carpet area', plot: 'plot area' }[wt.areaBasis];
  return {
    inclusions: rate.inclusions,
    line: {
      section: '',
      description: `${wt.name}, ${tier.name} package, on ${basis}`,
      material: null,
      brand: null,
      libraryItemId: null,
      hsnSac: wt.sac ?? null,
      unit: 'sqft',
      quantity: area,
      rate: rate.ratePerSqft,
      discountPercent: 0,
      gstRate: Number(wt.gstRate),
    },
  };
}

/** Service on the lead → starter kind of work. */
const serviceWork: Record<string, string[]> = {
  full_home: ['Interiors (turnkey)', 'Interiors'],
  modular_kitchen: ['Interiors (turnkey)', 'Interiors'],
  wardrobes: ['Interiors (turnkey)', 'Interiors'],
  commercial: ['Interiors (turnkey)', 'Interiors'],
  turnkey: ['Construction'],
  renovation: ['Renovation'],
  architecture: ['Architecture design'],
  approval_drawings: ['Architecture design'],
  construction: ['Construction'],
  interior_design: ['Interior design'],
};

/** What a new quotation can start from: the lead's area and kind of work, and the measured rooms of the latest (or given) visit. */
async function quoteContext(ctx: WorkspaceContext, from: { dealId: string | null; leadId: string | null; visitId: string | null; contactId?: string | null }) {
  let leadId = from.leadId;
  // A quotation started from a contact: their latest enquiry gives the area and kind of work.
  if (!leadId && !from.dealId && from.contactId) {
    const [cl] = await db.select({ id: lead.id }).from(lead).where(and(eq(lead.workspaceId, ctx.workspace.id), eq(lead.contactId, from.contactId))).orderBy(desc(lead.createdAt)).limit(1);
    leadId = cl?.id ?? null;
  }
  if (!leadId && from.dealId) {
    const [d] = await db.select({ leadId: deal.leadId }).from(deal).where(eq(deal.id, from.dealId));
    leadId = d?.leadId ?? null;
  }
  const [l] = leadId ? await db.select().from(lead).where(eq(lead.id, leadId)) : [];
  let workTypeId: string | null = null;
  let builtUp = false;
  const names = l?.service ? serviceWork[l.service] : undefined;
  if (names) {
    await ensureCatalogue(ctx.workspace, ctx.user.id);
    const types = await db.select().from(quoteWorkType).where(eq(quoteWorkType.workspaceId, ctx.workspace.id));
    const type = types.find((w) => names.includes(w.name));
    workTypeId = type?.id ?? null;
    builtUp = type?.areaBasis === 'built_up';
  }
  let visitId = from.visitId;
  if (!visitId && (from.dealId || leadId || from.contactId)) {
    const [v] = await db
      .select({ id: siteVisit.id })
      .from(siteVisit)
      .innerJoin(siteRoom, eq(siteRoom.visitId, siteVisit.id))
      .where(and(eq(siteVisit.workspaceId, ctx.workspace.id), or(from.dealId ? eq(siteVisit.dealId, from.dealId) : undefined, leadId ? eq(siteVisit.leadId, leadId) : undefined, from.contactId ? eq(siteVisit.contactId, from.contactId) : undefined)))
      .orderBy(desc(siteVisit.scheduledAt))
      .limit(1);
    visitId = v?.id ?? null;
  }
  const roomRows = visitId ? await db.select().from(siteRoom).where(eq(siteRoom.visitId, visitId)).orderBy(asc(siteRoom.position)) : [];
  // Doors, windows, beams and service points recorded on each room's walls go into its lines (magicplan's estimate).
  const feats = roomRows.length ? await db.select().from(siteRoomFeature).where(inArray(siteRoomFeature.roomId, roomRows.map((r) => r.id))).orderBy(asc(siteRoomFeature.position)) : [];
  const measured = roomRows.length ? await db.select().from(siteItem).where(inArray(siteItem.roomId, roomRows.map((r) => r.id))).orderBy(asc(siteItem.position)) : [];
  const rooms = roomRows.map((r) => ({ ...r, features: feats.filter((f) => f.roomId === r.id), items: measured.filter((i) => i.roomId === r.id) }));
  const rate18 = firmGstRates(ctx.workspace).includes(18) ? 18 : firmGstRates(ctx.workspace)[0] ?? 0;
  // Each measured room becomes the lines its kind of room usually needs, each with the measure that fits it
  // (kitchen units along two walls, wardrobe front, ceiling and floor area, painted walls), priced from the catalogue.
  if (rooms.length) await ensureCatalogue(ctx.workspace, ctx.user.id);
  const library = rooms.length ? await db.select().from(quoteLibraryItem).where(and(eq(quoteLibraryItem.workspaceId, ctx.workspace.id), eq(quoteLibraryItem.active, true))).orderBy(desc(quoteLibraryItem.preferred), asc(quoteLibraryItem.rate)) : [];
  const service = l?.service ?? null;
  return {
    // Only the area somebody gave: the rooms measured so far may be two of nine, and this is printed for the client.
    // Design and construction are priced on the built-up area, interiors on the carpet area.
    area: (builtUp ? Number(l?.custom?.built_up_area) || null : null) ?? l?.carpetArea ?? null,
    workTypeId,
    rooms: rooms.flatMap((r) => roomLines(r, library, service, rate18)),
  };
}

type Measure = 'floor' | 'walls' | 'twoWalls' | 'front';
/** What a room of this name usually needs, and how each is measured. */
function roomPlan(name: string, service: string | null): Array<{ material: string; measure: Measure }> {
  const n = name.toLowerCase();
  const kitchen = /kitchen|pantry/.test(n);
  const bedroom = /bed|master|kid|guest|children/.test(n);
  const wet = /bath|toilet|wash|powder|wc\b|utility/.test(n);
  if (service === 'modular_kitchen') return kitchen ? [{ material: 'Kitchen base units', measure: 'twoWalls' }, { material: 'Kitchen wall units', measure: 'twoWalls' }] : [];
  if (service === 'wardrobes') return bedroom ? [{ material: 'Wardrobe', measure: 'front' }] : [];
  if (kitchen) return [{ material: 'Kitchen base units', measure: 'twoWalls' }, { material: 'Kitchen wall units', measure: 'twoWalls' }, { material: 'False ceiling', measure: 'floor' }, { material: 'Paint, interior emulsion', measure: 'walls' }];
  if (bedroom) return [{ material: 'Wardrobe', measure: 'front' }, { material: 'False ceiling', measure: 'floor' }, { material: 'Paint, interior emulsion', measure: 'walls' }];
  if (wet) return [{ material: 'Floor tiles, vitrified', measure: 'floor' }];
  if (/living|hall|drawing|lounge|family/.test(n)) return [{ material: 'TV unit', measure: 'front' }, { material: 'False ceiling', measure: 'floor' }, { material: 'Paint, interior emulsion', measure: 'walls' }];
  return [{ material: 'False ceiling', measure: 'floor' }, { material: 'Paint, interior emulsion', measure: 'walls' }];
}

const r2q = (n: number) => Math.round(n * 100) / 100;

interface RoomLine {
  section: string;
  description: string;
  details: string | null;
  lengthFt: number | null;
  widthFt: number | null;
  material: string | null;
  brand: string | null;
  finish?: string | null;
  product?: string | null;
  designLineId?: string | null;
  visitItemId?: string | null;
  visitSeed?: string | null;
  libraryItemId: string | null;
  hsnSac: string | null;
  unit: string;
  quantity: number;
  rate: number;
  discountPercent: number;
  gstRate: number;
}

const featureName: Record<string, string> = { door: 'door', window: 'window', opening: 'opening', niche: 'niche', beam: 'beam', column: 'column', electrical: 'electrical point', switchboard: 'switchboard', plumbing: 'plumbing point', ac: 'AC point', gas: 'gas point' };
const pointKinds = new Set(['electrical', 'switchboard', 'plumbing', 'ac', 'gas']);

/** "2 windows, 1 door; beam on wall 1 (drop 1′ 6″); 3 electrical points, 1 switchboard" for a room's notes. */
export function featureNote(fs: Array<typeof siteRoomFeature.$inferSelect>) {
  if (!fs.length) return null;
  const count = (kinds: string[]) =>
    kinds
      .map((k) => {
        const n = fs.filter((f) => f.kind === k).reduce((x, f) => x + f.count, 0);
        return n ? `${n} ${featureName[k]}${n > 1 ? 's' : ''}` : null;
      })
      .filter(Boolean)
      .join(', ');
  const structure = fs.filter((f) => f.kind === 'beam' || f.kind === 'column').map((f) => `${featureName[f.kind]}${f.wall ? ` on wall ${f.wall}` : ''}${f.levelFt ? ` (drop ${feetInches(f.levelFt)})` : ''}`);
  return [count(['door', 'window', 'opening', 'niche']), structure.join(', '), count([...pointKinds])].filter(Boolean).join('; ');
}

function roomLines(r: typeof siteRoom.$inferSelect & { features?: Array<typeof siteRoomFeature.$inferSelect>; items?: Array<typeof siteItem.$inferSelect> }, library: Array<typeof quoteLibraryItem.$inferSelect>, service: string | null, gst: number): RoomLine[] {
  const fs = r.features ?? [];
  // Painted wall area leaves out doors, windows and openings (as a BOQ deducts openings), each width × height × count.
  const openings = r2q(fs.filter((f) => ['door', 'window', 'opening'].includes(f.kind) && f.widthFt && f.heightFt).reduce((x, f) => x + f.widthFt! * f.heightFt! * f.count, 0));
  const fNote = featureNote(fs);
  const L = r.lengthFt ?? null;
  const B = r.widthFt ?? null;
  const H = r.heightFt ?? null;
  const size = L && B ? `${feetInches(L)} × ${feetInches(B)}` : null;
  // The room's sizes travel with each line, so the editor can recompute when the unit or height changes.
  const roomNote = size ? `Room ${size}, ${H ? `height ${feetInches(H)}` : 'height not measured'}` : null;
  const base = { section: r.name, lengthFt: L, widthFt: B, brand: null, discountPercent: 0 };
  const plan = L && B ? roomPlan(r.name, service) : [];
  // A line for something also measured as an item here remembers it, so the design's line for it can take its place.
  const free = [...(r.items ?? [])];
  const from = (name: string) => {
    const at = free.findIndex((i) => looksAlike(i.name, name, r.name));
    return at < 0 ? null : free.splice(at, 1)[0]!.id;
  };
  const lines = plan.flatMap((p): RoomLine[] => {
    const item = library.find((i) => i.material === p.material);
    if (!item) return [];
    let quantity = 0;
    if (p.measure === 'floor') quantity = r2q(L! * B!);
    // Units run along two walls; painted walls wait for a height when none was measured (the editor asks for it);
    // a wardrobe or TV unit front is the shorter wall at a usual 7 ft height, for the designer to adjust.
    else if (p.measure === 'twoWalls') quantity = r2q(L! + B!);
    else if (p.measure === 'walls') quantity = H ? r2q(Math.max(0, 2 * (L! + B!) * H - openings)) : 0;
    else quantity = r2q(Math.min(L!, B!) * 7);
    // The site notes for the room ("Counter 18.5 rft") go with its first line, so nothing measured on site is lost.
    const notes = [p === plan[0] ? roomNote : roomNote, p === plan[0] && r.notes ? `Site note: ${r.notes}` : null, p === plan[0] && fNote ? `On site: ${fNote}` : null, p.measure === 'walls' && openings ? `Less ${openings} sq ft of doors and windows` : null].filter(Boolean).join('. ') || null;
    const visitItemId = from(p.material);
    const visitSeed = visitItemId ? [item.description.trim(), quantity || 1, item.unit, item.rate || 0].join('|') : null;
    return [{ ...base, visitItemId, visitSeed, description: item.description, details: notes, material: item.material, libraryItemId: item.id, hsnSac: item.hsnSac, unit: item.unit, quantity: quantity || 1, rate: item.rate, gstRate: Number(item.gstRate) }];
  });
  // Electrical points recorded on site become a line priced per point, if the catalogue has one.
  const points = fs.filter((f) => f.kind === 'electrical' || f.kind === 'switchboard' || f.kind === 'ac').reduce((x, f) => x + f.count, 0);
  const pointItem = library.find((i) => i.material === 'Electrical point, wiring');
  if (points && pointItem && L && B) lines.push({ ...base, description: pointItem.description, details: `${points} points recorded at the site visit`, material: pointItem.material, libraryItemId: pointItem.id, hsnSac: pointItem.hsnSac, unit: pointItem.unit, quantity: points, rate: pointItem.rate, gstRate: Number(pointItem.gstRate) });
  if (lines.length) return lines;
  // A room without sizes, or with no matching catalogue items: one line with its floor area to price by hand.
  const area = L && B ? r2q(L * B) : null;
  return [{ ...base, description: [`${r.name}${size ? `, measured ${size}` : ''}`, r.notes].filter(Boolean).join('. '), details: [roomNote, fNote ? `On site: ${fNote}` : null].filter(Boolean).join('. ') || null, material: null, libraryItemId: null, hsnSac: null, unit: area ? 'sqft' : 'lumpsum', quantity: area ?? 1, rate: 0, gstRate: gst }];
}

/** A first draft nobody has saved since it was made: no lines, no total, no second version, no file. */
const untouched = sql`${quotation.status} = 'draft' and ${quotation.version} = 1 and ${quotation.total} = 0 and ${quotation.updatedAt} - ${quotation.createdAt} < interval '5 seconds' and not exists (select 1 from quotation_item i where i.quotation_id = "quotation"."id") and not exists (select 1 from quotation_attachment a where a.quotation_id = "quotation"."id")`;

export async function quotationRoutes(app: FastifyInstance) {
  app.get('/api/quotations/options', async (request) => {
    const ctx = await requireMember(request);
    return { units, gstRates: firmGstRates(ctx.workspace), allGstRates, defaultTerms: defaultTerms(ctx.workspace), defaultPaymentTerms: defaultPaymentTerms(ctx.workspace) };
  });

  app.get('/api/quotations', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.view');
    const q = z
      .object({
        q: z.string().trim().max(100).optional(),
        status: z.enum(['draft', 'pending_approval', 'approved', 'sent', 'accepted', 'rejected', 'superseded']).optional(),
        dealId: z.uuid().optional(),
        projectId: z.uuid().optional(),
      })
      .parse(request.query);
    const filters: (SQL | undefined)[] = [eq(quotation.workspaceId, ctx.workspace.id), q.status === 'superseded' ? undefined : ne(quotation.status, 'superseded')];
    filters.push(among(ctx, quotation.createdBy, deal.ownerId));
    if (q.status) filters.push(eq(quotation.status, q.status));
    if (q.dealId) filters.push(eq(quotation.dealId, q.dealId));
    // A project's quotations: linked to it, or to the deal it was booked from.
    if (q.projectId) filters.push(or(eq(quotation.projectId, q.projectId), sql`${quotation.dealId} = (select deal_id from project where id = ${q.projectId})`));
    if (q.q) filters.push(or(ilike(quotation.title, `%${q.q}%`), ilike(quotation.clientName, `%${q.q}%`), /^\d{1,7}$/.test(q.q.replace(/^Q-?/i, '')) ? eq(quotation.number, Number(q.q.replace(/^Q-?/i, ''))) : undefined));
    const quotations = await db
      .select({
        id: quotation.id,
        branchId: quotation.branchId,
        number: quotation.number,
        version: quotation.version,
        title: quotation.title,
        clientName: quotation.clientName,
        status: quotation.status,
        quoteDate: quotation.quoteDate,
        validUntil: quotation.validUntil,
        total: quotation.total,
        dealId: quotation.dealId,
        sentAt: quotation.sentAt,
        viewedAt: quotation.viewedAt,
        invoicedAt: quotation.invoicedAt,
        decidedAt: quotation.decidedAt,
        subtotal: quotation.subtotal,
        discountTotal: quotation.discountTotal,
        attachments: sql<number>`(select count(*) from quotation_attachment a where a.quotation_id = "quotation"."id")::int`,
        referenceNumber: quotation.referenceNumber,
        area: quotation.area,
        workType: quoteWorkType.name,
        tier: quoteTier.name,
        salesperson: user.name,
        updatedAt: quotation.updatedAt,
        projectId: quotation.projectId,
        projectName: sql<string | null>`(select name from project where id = ${quotation.projectId})`,
        dealName: deal.name,
        leadId: quotation.leadId,
        leadName: sql<string | null>`(select name from lead where id = ${quotation.leadId})`,
      })
      .from(quotation)
      .leftJoin(deal, eq(deal.id, quotation.dealId))
      .leftJoin(quoteWorkType, eq(quoteWorkType.id, quotation.workTypeId))
      .leftJoin(quoteTier, eq(quoteTier.id, quotation.tierId))
      .leftJoin(user, eq(user.id, quotation.salespersonId))
      .where(and(...filters))
      .orderBy(desc(quotation.createdAt), desc(quotation.version))
      .limit(500);
    return { quotations };
  });

  /** New draft. From a deal, the client and site rooms are filled in. */
  app.post('/api/quotations', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.create');
    const body = z
      .object({
        dealId: z.uuid().optional(),
        contactId: z.uuid().optional(),
        leadId: z.uuid().optional(),
        projectId: z.uuid().optional(),
        /** From a site visit: its client, and its measured rooms as sections with their area. */
        visitId: z.uuid().optional(),
        /** A change order raised as its own quotation for the extra work (needs projectId). */
        changeOrderId: z.uuid().optional(),
        title: z.string().trim().max(160).optional(),
        workTypeId: z.uuid().nullish(),
        tierId: z.uuid().nullish(),
        area: z.number().positive().max(10_000_000).nullish(),
        templateId: z.uuid().nullish(),
        /** itemised: lines from the template; package: one line at the tier's rate per sq ft. */
        pricing: z.enum(['itemised', 'package']).default('itemised'),
      })
      .parse(request.body ?? {});
    await ensureCatalogue(ctx.workspace, ctx.user.id);
    await checkRefs(ctx, body);
    const area = body.area ?? null;
    const tierId = body.tierId ?? null;
    let workTypeId = body.workTypeId ?? null;
    let fromTemplate: Awaited<ReturnType<typeof templateLines>> | null = null;
    if (body.pricing === 'itemised' && body.templateId) {
      fromTemplate = await templateLines(ctx, body.templateId, tierId, area);
      workTypeId = workTypeId ?? fromTemplate.tpl.workTypeId;
    }
    let packageLine: Parameters<typeof saveItems>[1][number] | null = null;
    let packageInclusions: string | null = null;
    if (body.pricing === 'package') {
      const pk = await packageFor(ctx, workTypeId, tierId, area);
      packageLine = pk.line;
      packageInclusions = pk.inclusions;
    }
    let clientName = '';
    let clientAddress: string | null = null;
    let clientGstin: string | null = null;
    let clientPhone: string | null = null;
    let clientEmail: string | null = null;
    let siteAddress: string | null = null;
    let fromProject: typeof project.$inferSelect | null = null;
    let contactId = body.contactId ?? null;
    let title = body.title ?? '';
    let dealId = body.dealId ?? null;
    let leadId = body.leadId ?? null;
    let visitRow: typeof siteVisit.$inferSelect | undefined;
    if (body.visitId) {
      [visitRow] = await db.select().from(siteVisit).where(and(eq(siteVisit.id, body.visitId), eq(siteVisit.workspaceId, ctx.workspace.id)));
      if (!visitRow) throw badRequest('That site visit does not exist.');
      dealId = dealId ?? visitRow.dealId;
      leadId = leadId ?? visitRow.leadId;
      clientName = visitRow.contactName;
      clientPhone = visitRow.contactPhone;
      clientAddress = visitRow.address;
      siteAddress = [visitRow.address, visitRow.landmark ? `Landmark: ${visitRow.landmark}` : null].filter(Boolean).join('\n') || null;
    }
    // From a project: its deal (or client) fills the quotation, as a quote for extra work.
    if (body.projectId) {
      const [pr] = await db.select().from(project).where(and(eq(project.id, body.projectId), eq(project.workspaceId, ctx.workspace.id)));
      if (!pr) throw badRequest('That project does not exist.');
      fromProject = pr;
      dealId = dealId ?? pr.dealId;
      contactId = contactId ?? pr.contactId;
      clientName = pr.clientName;
      clientPhone = pr.clientPhone;
      clientAddress = pr.siteAddress;
      title = title || pr.name;
    }
    // From a lead: the enquiry's name, phone and locality.
    if (leadId && !dealId) {
      const [l] = await db.select().from(lead).where(and(eq(lead.id, leadId), eq(lead.workspaceId, ctx.workspace.id)));
      if (!l) throw badRequest('That lead does not exist.');
      const service = serviceTypes.find((x) => x.key === l.service && x.key !== 'other')?.label;
      title = title || [service, l.locality].filter(Boolean).join(', ');
      clientName = l.name;
      clientPhone = l.phone;
      clientEmail = l.email;
      clientAddress = [l.locality, l.city].filter(Boolean).join(', ') || null;
      const [d] = await db.select({ id: deal.id }).from(deal).where(and(eq(deal.leadId, l.id), eq(deal.workspaceId, ctx.workspace.id))).orderBy(desc(deal.createdAt)).limit(1);
      dealId = d?.id ?? null;
    }
    if (dealId && !body.projectId && !body.leadId && !body.visitId) {
      const [d] = await db.select().from(deal).where(and(eq(deal.id, dealId), eq(deal.workspaceId, ctx.workspace.id)));
      if (!d) throw badRequest('That lead does not exist.');
      contactId = contactId ?? d.contactId;
      const [l] = d.leadId ? await db.select().from(lead).where(eq(lead.id, d.leadId)) : [];
      // Title from the work and the place ("Modular kitchen, Baner"), not the client's name.
      const service = serviceTypes.find((x) => x.key === l?.service && x.key !== 'other')?.label;
      title = title || [service, l?.locality].filter(Boolean).join(', ') || (d.name !== l?.name ? d.name : '');
      if (l) {
        clientName = l.name;
        clientPhone = l.phone;
        clientEmail = l.email;
        clientAddress = [l.locality, l.city].filter(Boolean).join(', ') || null;
      }
      // The site visit has the full flat address; prefer it.
      const [visit] = await db
        .select({ address: siteVisit.address })
        .from(siteVisit)
        .where(and(eq(siteVisit.workspaceId, ctx.workspace.id), sql`${siteVisit.address} is not null and ${siteVisit.address} <> ''`, or(eq(siteVisit.dealId, d.id), d.leadId ? eq(siteVisit.leadId, d.leadId) : undefined)))
        .orderBy(desc(siteVisit.scheduledAt))
        .limit(1);
      if (visit?.address) {
        clientAddress = visit.address;
        siteAddress = visit.address;
      }
    }
    if (contactId) {
      const [c] = await db.select().from(contact).where(and(eq(contact.id, contactId), eq(contact.workspaceId, ctx.workspace.id)));
      if (!c) throw badRequest('That contact does not exist.');
      clientName = c.company ? `${c.name}, ${c.company}` : c.name;
      clientPhone = c.phone ?? clientPhone;
      clientEmail = c.email ?? clientEmail;
      clientAddress = clientAddress ?? ([c.address, c.city].filter(Boolean).join(', ') || null);
      clientGstin = c.gstin;
    }
    if (dealId && !leadId) {
      const [d] = await db.select({ leadId: deal.leadId }).from(deal).where(eq(deal.id, dealId));
      leadId = d?.leadId ?? null;
    }
    const placeOfSupply = fromProject ? await jobPlace(fromProject) : await stateOfQuote({ siteAddress, clientAddress, leadId: leadId ?? null, dealId, contactId });
    const created = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`quotes:${ctx.workspace.id}`}))`);
      const date = today();
      const [row] = await tx
        .insert(quotation)
        .values({
          workspaceId: ctx.workspace.id,
          number: await nextQuoteNumber(tx, ctx.workspace.id, leadId ?? null),
          dealId,
          leadId,
          projectId: body.projectId ?? null,
          contactId,
          title: title || fromTemplate?.tpl.title || 'Quotation',
          workTypeId,
          tierId,
          area,
          templateId: fromTemplate?.tpl.id ?? null,
          salespersonId: ctx.user.id,
          clientName: clientName || 'Client',
          clientAddress,
          clientGstin,
          clientPhone,
          clientEmail,
          siteAddress,
          placeOfSupply,
          placeChosen: Boolean(fromProject?.placeOfSupply),
          quoteDate: date,
          validUntil: addDays(date, fromTemplate?.tpl.validDays ?? ctx.workspace.quoteValidityDays),
          terms: fromTemplate?.tpl.terms ?? ctx.workspace.defaultQuoteTerms ?? defaultTerms(ctx.workspace),
          paymentTerms: fromTemplate?.tpl.paymentTerms ?? defaultPaymentTerms(ctx.workspace),
          notes: fromTemplate?.tpl.notes ?? (packageInclusions ? `Package includes: ${packageInclusions}` : ctx.workspace.defaultQuoteNotes),
          createdBy: ctx.user.id,
        })
        .returning();
      return row!;
    });
    // Without a template, start from what the team already knows: rooms measured at the site visit,
    // each as a section with its floor area, and the lead's carpet area and kind of work.
    const ctxInfo = await quoteContext(ctx, { dealId, leadId: leadId ?? null, visitId: body.visitId ?? null, contactId });
    if (!fromTemplate && !packageLine && (ctxInfo.area || ctxInfo.workTypeId)) {
      await db.update(quotation).set({ area: created.area ?? ctxInfo.area, workTypeId: created.workTypeId ?? ctxInfo.workTypeId }).where(eq(quotation.id, created.id));
    }
    let coLines: typeof ctxInfo.rooms = [];
    if (body.changeOrderId) {
      const [co] = await db.select().from(changeOrder).where(and(eq(changeOrder.id, body.changeOrderId), eq(changeOrder.workspaceId, ctx.workspace.id)));
      if (!co || (body.projectId && co.projectId !== body.projectId)) throw badRequest('That change order does not exist.');
      coLines = [{ section: '', description: [co.title, co.description].filter(Boolean).join('. '), lengthFt: null, widthFt: null, details: null, material: null, brand: null, finish: null, product: null, designLineId: null, visitItemId: null, visitSeed: null, libraryItemId: null, hsnSac: null, unit: 'lumpsum', quantity: 1, rate: Math.abs(co.amount), discountPercent: 0, gstRate: Number(co.gstRate) }];
      // A change is paid on its own terms, not the original booking plan.
      await db.update(quotation).set({ changeOrderId: co.id, title: `Change order CO-${co.number}: ${co.title}`.slice(0, 160), paymentTerms: '100% on approval of this change', notes: co.scheduleDays ? `Adds ${co.scheduleDays} days to the schedule.` : null }).where(eq(quotation.id, created.id));
    }
    const roomLines = coLines.length ? coLines : !fromTemplate && !packageLine ? ctxInfo.rooms : [];
    const lines = fromTemplate?.items ?? (packageLine ? [packageLine] : roomLines);
    if (lines.length) await saveItems(created.id, lines, (await firmAt(ctx.workspace, created.branchId)).state, created.placeOfSupply);
    if (dealId) {
      await db.insert(dealActivity).values({ workspaceId: ctx.workspace.id, dealId, type: 'note', body: `Quotation ${quoteNumber(created.number, 1)} started`, createdBy: ctx.user.id });
    }
    return reply.code(201).send({ quotation: created });
  });

  app.get<{ Params: { id: string } }>('/api/quotations/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.view');
    const q = await loadQuote(ctx, request.params.id);
    const [view, versions, rooms, [author]] = await Promise.all([
      quoteView(ctx.workspace, q),
      db
        .select({ id: quotation.id, version: quotation.version, status: quotation.status, total: quotation.total, updatedAt: quotation.updatedAt })
        .from(quotation)
        .where(and(eq(quotation.workspaceId, ctx.workspace.id), eq(quotation.number, q.number)))
        .orderBy(asc(quotation.version)),
      // Rooms measured at site visits for this deal (or its lead), with sizes, as section suggestions.
      q.dealId
        ? db
            .select({ name: siteRoom.name, lengthFt: siteRoom.lengthFt, widthFt: siteRoom.widthFt, heightFt: siteRoom.heightFt })
            .from(siteRoom)
            .innerJoin(siteVisit, eq(siteVisit.id, siteRoom.visitId))
            .innerJoin(deal, eq(deal.id, q.dealId))
            .where(or(eq(siteVisit.dealId, q.dealId), and(sql`${deal.leadId} is not null`, eq(siteVisit.leadId, deal.leadId))))
            .orderBy(desc(siteVisit.scheduledAt), asc(siteRoom.position))
        : q.contactId
          ? db
              .select({ name: siteRoom.name, lengthFt: siteRoom.lengthFt, widthFt: siteRoom.widthFt, heightFt: siteRoom.heightFt })
              .from(siteRoom)
              .innerJoin(siteVisit, eq(siteVisit.id, siteRoom.visitId))
              .where(and(eq(siteVisit.workspaceId, ctx.workspace.id), or(eq(siteVisit.contactId, q.contactId), sql`${siteVisit.leadId} in (select id from lead where contact_id = ${q.contactId})`)))
              .orderBy(desc(siteVisit.scheduledAt), asc(siteRoom.position))
          : Promise.resolve([]),
      q.createdBy ? db.select({ name: user.name }).from(user).where(eq(user.id, q.createdBy)) : Promise.resolve([]),
    ]);
    const [salesperson] = q.salespersonId ? await db.select({ name: user.name }).from(user).where(eq(user.id, q.salespersonId)) : [];
    // The latest visit wins when a room was measured twice.
    const seen = new Set<string>();
    const uniqueRooms = rooms.filter((r) => (seen.has(r.name.toLowerCase()) ? false : (seen.add(r.name.toLowerCase()), true)));
    const [onProject] = q.projectId ? await db.select({ createdAt: project.createdAt }).from(project).where(eq(project.id, q.projectId)) : [];
    return { ...view, site: await stateOfQuote(q), extra: Boolean(onProject && !(await isJobQuote(q, onProject))), canApprove: approvesFor(ctx, q.submittedBy, 'quotations.edit'), quotation: { ...view.quotation, createdByName: author?.name ?? null, salespersonName: salesperson?.name ?? null }, versions, rooms: uniqueRooms };
  });

  /** A view-only link for the client, shared on WhatsApp. The same link keeps working for this version. */
  app.post<{ Params: { id: string } }>('/api/quotations/:id/share', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.view');
    let q = await loadQuote(ctx, request.params.id);
    // Sharing a draft sends it, as Zoho's Share link does: there is no separate "mark as sent" step.
    if (q.status === 'draft') {
      if (!ctx.permissions.has('quotations.edit')) throw badRequest('Ask someone who can edit quotations to send it.');
      const [count] = await db.select({ n: sql<number>`count(*)::int` }).from(quotationItem).where(eq(quotationItem.quotationId, q.id));
      if (q.total <= 0 || !count?.n) throw badRequest('Add items with rates before sharing the quotation.');
      await assertQuotePlace(ctx.workspace, q);
      await assertPriced(q.id);
      if (await holdForApproval(ctx, q)) throw new HttpError(409, 'pending_approval', 'This quotation needs an owner’s approval before it goes to the client. It has been sent for approval.');
      q = await applyStatus(ctx.workspace, ctx.user.id, await sentToLead(ctx, q), 'sent', false);
    } else if (q.status === 'approved') {
      await assertPriced(q.id);
      q = await applyStatus(ctx.workspace, ctx.user.id, await sentToLead(ctx, q), 'sent', false);
    } else if (q.status === 'pending_approval') throw badRequest('This quotation is waiting for an owner’s approval.');
    let token = q.shareToken;
    // The link stays open until 90 days after the quote's validity (Zoho's Link Expiration Date), unless set otherwise.
    const expires = q.shareExpiresOn ?? addDays(q.validUntil ?? today(), 90);
    if (!token) {
      token = randomBytes(18).toString('base64url');
      await db.update(quotation).set({ shareToken: token, shareExpiresOn: expires }).where(eq(quotation.id, q.id));
    }
    return { token, phone: q.clientPhone, expiresOn: expires };
  });

  /** The state a typed site address is in, for a draft before it is saved. */
  app.get('/api/place-of-supply', async (request) => {
    const ctx = await requireMember(request);
    const { address, quotationId } = z.object({ address: z.string().trim().max(500).default(''), quotationId: z.uuid() }).parse(request.query);
    const q = await loadQuote(ctx, quotationId);
    return { place: await stateOfSite({ address: address || null, leadId: q.leadId, dealId: q.dealId, contactId: q.contactId }) };
  });

  /** Save header and all items of a draft. Sent quotations are revised as a new version instead. */
  app.put<{ Params: { id: string } }>('/api/quotations/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.edit');
    const q = await loadQuote(ctx, request.params.id);
    if (q.status !== 'draft') throw badRequest('Only a draft can be changed. Make a new version to revise it.');
    const body = headerBody.extend({ items: z.array(itemBody).max(500) }).parse(request.body);
    if (body.validUntil && body.validUntil < body.quoteDate) throw badRequest('Valid until must be on or after the quotation date.');
    const { items, ...header } = body;
    await checkRefs(ctx, header);
    const rates = firmGstRates(ctx.workspace);
    const badRate = items.findIndex((i) => !rates.includes(i.gstRate));
    if (badRate >= 0) throw badRequest(`Item ${badRate + 1}: your organization uses GST rates ${rates.join(', ')}%. Change the rate, or turn the rate on in Organization settings.`);
    const place = await placeFrom(q, header);
    await db.update(quotation).set({ ...header, ...place }).where(eq(quotation.id, q.id));
    const totals = await saveItems(q.id, items, (await firmAt(ctx.workspace, q.branchId)).state, place.placeOfSupply, quoteOpts(header));
    return { totals, ...place };
  });

  /** The planners' plans (kitchen, and a wardrobe per room), kept with the draft they were added to. */
  app.put<{ Params: { id: string } }>('/api/quotations/:id/plans', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.edit');
    const q = await loadQuote(ctx, request.params.id);
    if (q.status !== 'draft') throw badRequest('Only a draft can be changed. Make a new version to revise it.');
    const wardrobe = z.object({
      room: z.string().trim().min(1).max(80),
      width: z.string().max(20),
      height: z.string().max(20),
      loft: z.string().max(20),
      doors: z.enum(['hinged', 'sliding', 'open']),
      tier: z.string().max(40),
      extras: z.array(z.string().max(20)).max(10),
      units: z.array(z.object({ fit: z.string().max(20), width: z.number().int().positive().max(20_000) })).max(40).nullable(),
    });
    const unit = z.object({ kind: z.string().max(20), width: z.number().positive().max(20_000) });
    const kitchen = z.object({
      shape: z.enum(['straight', 'l', 'u', 'parallel']),
      walls: z.array(z.object({ length: z.string().max(20), wallUnits: z.boolean(), gap: z.string().max(20) })).max(3),
      sinkWall: z.number().int().min(-1).max(2),
      hobWall: z.number().int().min(-1).max(2),
      tall: z.number().int().min(0).max(5),
      plans: z.array(z.object({ base: z.array(unit).max(40), wall: z.array(unit).max(40) })).max(3).nullable(),
    });
    const body = z.object({ kitchen: kitchen.optional(), wardrobe: wardrobe.optional() }).parse(request.body);
    const plans = { ...(q.plans ?? {}) };
    if (body.kitchen) plans.kitchen = body.kitchen;
    if (body.wardrobe) plans.wardrobes = [...(plans.wardrobes ?? []).filter((w) => w.room.toLowerCase() !== body.wardrobe!.room.toLowerCase()), body.wardrobe].slice(-20);
    await db.update(quotation).set({ plans }).where(eq(quotation.id, q.id));
    return { plans };
  });

  app.post<{ Params: { id: string } }>('/api/quotations/:id/status', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.edit');
    const q = await loadQuote(ctx, request.params.id);
    const { status, updateDealValue, advanceReceived } = z
      .object({ status: z.enum(['sent', 'accepted', 'rejected', 'draft']), updateDealValue: z.boolean().default(false), advanceReceived: z.boolean().default(false) })
      .parse(request.body);
    const allowed: Record<string, string[]> = { draft: ['sent'], approved: ['sent', 'draft'], pending_approval: ['draft'], sent: ['accepted', 'rejected', 'draft'], accepted: ['sent'], rejected: ['sent'], superseded: [] };
    if (!allowed[q.status]?.includes(status)) throw badRequest(`A ${q.status} quotation cannot be marked ${status}.`);
    if (q.status === 'accepted' && !ctx.workspace.quoteEditAccepted) throw badRequest('Accepted quotations are locked. Revise it as a new version, or allow editing accepted quotes in Organization settings.');
    if (status === 'sent' || status === 'accepted') {
      const [count] = await db.select({ n: sql<number>`count(*)::int` }).from(quotationItem).where(eq(quotationItem.quotationId, q.id));
      if (q.total <= 0 || !count?.n) throw badRequest(status === 'sent' ? 'Add items with rates before sending the quotation.' : 'This quotation has no items with rates, so there is nothing to accept.');
      if (q.status === 'draft') await assertQuotePlace(ctx.workspace, q);
      if (q.status === 'draft' || q.status === 'approved') await assertPriced(q.id);
      const held = status === 'sent' ? await holdForApproval(ctx, q) : null;
      if (held) return { quotation: held, pendingApproval: true };
    }
    const updated = await applyStatus(ctx.workspace, ctx.user.id, status === 'sent' ? await sentToLead(ctx, q) : q, status, updateDealValue, undefined, advanceReceived);
    return { quotation: updated };
  });

  /** Copy into a new draft version; the copied version is kept for the record. */
  app.post<{ Params: { id: string } }>('/api/quotations/:id/revise', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.create');
    const q = await loadQuote(ctx, request.params.id);
    const [latest] = await db
      .select({ version: sql<number>`max(${quotation.version})::int` })
      .from(quotation)
      .where(and(eq(quotation.workspaceId, ctx.workspace.id), eq(quotation.number, q.number)));
    const items = await db.select().from(quotationItem).where(eq(quotationItem.quotationId, q.id)).orderBy(asc(quotationItem.position));
    const { id: _id, createdAt: _c, updatedAt: _u, sentAt: _s, decidedAt: _d, shareToken: _t, ...rest } = q;
    const created = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(quotation)
        .values({ ...rest, version: (latest?.version ?? q.version) + 1, status: 'draft', viewedAt: null, signedName: null, signature: null, signedAt: null, confirmationText: null, quoteDate: today(), validUntil: addDays(today(), ctx.workspace.quoteValidityDays), approvedAt: null, approvedBy: null, submittedBy: null, invoicedAt: null, createdBy: ctx.user.id })
        .returning();
      if (items.length) await tx.insert(quotationItem).values(items.map(({ id: _i, quotationId: _q, ...i }) => ({ ...i, quotationId: row!.id })));
      // Older drafts and sent versions are superseded; accepted or rejected stay as they were.
      await tx
        .update(quotation)
        .set({ status: 'superseded' })
        .where(and(eq(quotation.workspaceId, ctx.workspace.id), eq(quotation.number, q.number), ne(quotation.id, row!.id), sql`${quotation.status} in ('draft','sent')`));
      return row!;
    });
    return reply.code(201).send({ quotation: created });
  });

  /** "Start from template" on an open draft: add (or replace with) a template's lines at a tier, or a package-rate line. */
  app.post<{ Params: { id: string } }>('/api/quotations/:id/apply-template', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.edit');
    const q = await loadQuote(ctx, request.params.id);
    if (q.status !== 'draft') throw badRequest('Only a draft can be changed. Make a new version to revise it.');
    const body = z
      .object({
        templateId: z.uuid().nullish(),
        workTypeId: z.uuid().nullish(),
        tierId: z.uuid().nullish(),
        area: z.number().positive().max(10_000_000).nullish(),
        pricing: z.enum(['itemised', 'package']).default('itemised'),
        mode: z.enum(['replace', 'append']).default('append'),
      })
      .parse(request.body);
    await checkRefs(ctx, body);
    const area = body.area ?? q.area ?? null;
    const tierId = body.tierId ?? q.tierId ?? null;
    let workTypeId = body.workTypeId ?? q.workTypeId ?? null;
    let lines: Parameters<typeof saveItems>[1] = [];
    const header: Partial<typeof quotation.$inferInsert> = {};
    if (body.pricing === 'package') {
      const pk = await packageFor(ctx, workTypeId, tierId, area);
      lines = [pk.line];
      if (pk.inclusions && !q.notes) header.notes = `Package includes: ${pk.inclusions}`;
    } else {
      if (!body.templateId) throw badRequest('Choose a template.');
      const t = await templateLines(ctx, body.templateId, tierId, area);
      lines = t.items;
      workTypeId = workTypeId ?? t.tpl.workTypeId;
      header.templateId = t.tpl.id;
      if (t.tpl.paymentTerms) header.paymentTerms = t.tpl.paymentTerms;
      if (t.tpl.terms) header.terms = t.tpl.terms;
      if (t.tpl.notes && !q.notes) header.notes = t.tpl.notes;
      if (!q.title || q.title === 'Interior work' || q.title === 'Quotation') header.title = t.tpl.title ?? q.title;
    }
    const existing = body.mode === 'append' ? await db.select().from(quotationItem).where(eq(quotationItem.quotationId, q.id)).orderBy(asc(quotationItem.position)) : [];
    const kept = existing.map(({ id: _i, quotationId: _q, position: _p, amount: _a, ...i }) => i);
    await db.update(quotation).set({ ...header, workTypeId, tierId, area }).where(eq(quotation.id, q.id));
    const totals = await saveItems(q.id, [...kept, ...lines], (await firmAt(ctx.workspace, q.branchId)).state, q.placeOfSupply, quoteOpts(q));
    return { totals };
  });

  /** Booking a lead's quotation: convert the lead to a deal (or use its deal) and link the quotation to it. */
  app.post<{ Params: { id: string } }>('/api/quotations/:id/link-deal', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.edit');
    assertCan(ctx, 'deals.create');
    const q = await loadQuote(ctx, request.params.id);
    if (q.dealId) return { dealId: q.dealId };
    if (!q.leadId) throw badRequest('This quotation is not linked to a lead.');
    const [l] = await db.select().from(lead).where(and(eq(lead.id, q.leadId), eq(lead.workspaceId, ctx.workspace.id)));
    if (!l) throw badRequest('The lead for this quotation no longer exists.');
    // The deal is named for the client and place ("Kavya Iyer – Baner"), never the quote's default subject.
    const generic = !q.title || /^(quotation|interior work)$/i.test(q.title.trim());
    const { deal: d } = await convertLead(ctx, l, { name: generic ? [l.name, l.locality].filter(Boolean).join(' – ') : q.title, value: leadValueOf(ctx.workspace, q) });
    await db.update(quotation).set({ dealId: d.id }).where(and(eq(quotation.workspaceId, ctx.workspace.id), eq(quotation.leadId, l.id), isNull(quotation.dealId)));
    return { dealId: d.id };
  });

  /** Clone: a new quotation (new number) with the same client, lines and terms, as Zoho's Clone. */
  app.post<{ Params: { id: string } }>('/api/quotations/:id/clone', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.create');
    const q = await loadQuote(ctx, request.params.id);
    const items = await db.select().from(quotationItem).where(eq(quotationItem.quotationId, q.id)).orderBy(asc(quotationItem.position));
    const { id: _id, createdAt: _c, updatedAt: _u, sentAt: _s, decidedAt: _d, shareToken: _t, viewedAt: _v, number: _n, version: _ver, ...rest } = q;
    const created = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`quotes:${ctx.workspace.id}`}))`);
      const [row] = await tx
        .insert(quotation)
        .values({ ...rest, number: await nextQuoteNumber(tx, ctx.workspace.id, rest.leadId), version: 1, status: 'draft', changeOrderId: null, quoteDate: today(), validUntil: addDays(today(), ctx.workspace.quoteValidityDays), shareToken: null, viewedAt: null, invoicedAt: null, approvedAt: null, approvedBy: null, submittedBy: null, signedName: null, signature: null, signedAt: null, confirmationText: null, createdBy: ctx.user.id })
        .returning();
      if (items.length) await tx.insert(quotationItem).values(items.map(({ id: _i, quotationId: _q, ...i }) => ({ ...i, quotationId: row!.id })));
      return row!;
    });
    return reply.code(201).send({ quotation: created });
  });

  app.delete<{ Params: { id: string } }>('/api/quotations/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    const q = await loadQuote(ctx, request.params.id);
    // Leaving a new quotation without typing anything: it goes, and its number is free again. Anyone may undo their own.
    if ((request.query as { untouched?: string }).untouched) {
      const gone = await db.transaction(async (tx) => {
        const rows = await tx.delete(quotation).where(and(eq(quotation.id, q.id), eq(quotation.createdBy, ctx.user.id), untouched)).returning({ id: quotation.id });
        if (rows.length && q.dealId) await tx.delete(dealActivity).where(and(eq(dealActivity.dealId, q.dealId), eq(dealActivity.type, 'note'), eq(dealActivity.body, `Quotation ${quoteNumber(q.number, 1)} started`)));
        return rows.length > 0;
      });
      return reply.send({ removed: gone });
    }
    assertCan(ctx, 'quotations.delete');
    if (q.status !== 'draft') throw badRequest('Only drafts can be deleted. Sent quotations are kept for the record.');
    await db.delete(quotation).where(eq(quotation.id, q.id));
    return reply.code(204).send();
  });
}

/** A draft's place of supply: the state a person picked, else the one its site address says, worked out on every save. */
async function placeFrom(q: typeof quotation.$inferSelect, h: { placeOfSupply?: string | null; placeChosen?: boolean; siteAddress?: string | null; clientAddress?: string | null; contactId?: string | null }) {
  const chosen = Boolean(h.placeOfSupply) && (h.placeChosen ?? (q.placeChosen || h.placeOfSupply !== q.placeOfSupply));
  if (chosen) return { placeOfSupply: h.placeOfSupply!, placeChosen: true };
  const [p] = q.projectId ? await db.select().from(project).where(eq(project.id, q.projectId)) : [];
  return { placeOfSupply: (await stateOfQuote({ ...q, siteAddress: h.siteAddress ?? null, clientAddress: h.clientAddress ?? null, contactId: h.contactId ?? null })) ?? (p ? await jobPlace(p) : null), placeChosen: false };
}

/** Recalculates and stores a quotation's totals from its saved lines (after the client picks optional lines). */
export async function recalcQuote(w: Workspace, q: typeof quotation.$inferSelect) {
  const items = await db.select().from(quotationItem).where(eq(quotationItem.quotationId, q.id));
  const totals = quoteTotals(items, (await firmAt(w, q.branchId)).state, q.placeOfSupply, quoteOpts(q));
  const { interState: _i, taxBreakup: _b, docDiscount: _d, ...stored } = totals;
  const [row] = await db.update(quotation).set(stored).where(eq(quotation.id, q.id)).returning();
  return row!;
}

/** A quotation sent to a lead that is not in the pipeline yet puts it there, in "Quotation sent", so the lead shows where it is. */
export async function sentToLead(ctx: WorkspaceContext, q: typeof quotation.$inferSelect) {
  // A lead with no value yet is worth what it was just quoted; one somebody typed is left alone.
  if (q.dealId && !q.changeOrderId) await db.update(deal).set({ value: leadValueOf(ctx.workspace, q) }).where(and(eq(deal.id, q.dealId), eq(deal.workspaceId, ctx.workspace.id), isNull(deal.value)));
  // A quotation sent to someone who is not in Contacts yet puts them there; without a phone there is nothing safe to match on.
  if (!q.contactId && !q.leadId && !q.dealId && q.clientPhone) {
    const contactId = await clientContact(ctx, null, q.clientName, q.clientPhone);
    await db.update(quotation).set({ contactId }).where(and(eq(quotation.workspaceId, ctx.workspace.id), eq(quotation.number, q.number), isNull(quotation.contactId)));
    return { ...q, contactId };
  }
  if (q.dealId || !q.leadId) return q;
  const d = await moveAlong(ctx, q.leadId, 'quotation sent', leadValueOf(ctx.workspace, q));
  if (!d) return q;
  await db.update(quotation).set({ dealId: d.id }).where(and(eq(quotation.workspaceId, ctx.workspace.id), eq(quotation.leadId, q.leadId), isNull(quotation.dealId)));
  return { ...q, dealId: d.id };
}

/** The client agreed a new version of the quotation a project runs on: the project's contract is the new total, unless someone set it by hand. */
async function reviseContract(q: typeof quotation.$inferSelect, userId: string | null) {
  if (q.version < 2) return;
  const [p] = q.projectId || q.dealId ? await db.select().from(project).where(and(eq(project.workspaceId, q.workspaceId), or(q.projectId ? eq(project.id, q.projectId) : undefined, q.dealId ? eq(project.dealId, q.dealId) : undefined))).limit(1) : [];
  if (!p || p.contractValue === null || p.contractValue === Math.round(q.total) || !(await isJobQuote(q, p))) return;
  const before = await db.select({ total: quotation.total }).from(quotation).where(and(eq(quotation.workspaceId, q.workspaceId), eq(quotation.number, q.number), ne(quotation.id, q.id)));
  if (!before.some((v) => Math.round(v.total) === p.contractValue)) return;
  await db.update(project).set({ contractValue: Math.round(q.total) }).where(eq(project.id, p.id));
  await logPurchase(q.workspaceId, 'quotation', q.id, `Contract value of P-${String(p.number).padStart(4, '0')} changed from ₹${p.contractValue.toLocaleString('en-IN')} to ₹${Math.round(q.total).toLocaleString('en-IN')}`, userId);
}

/** Records a status change and its effects on the deal, other versions and notifications. Used by the team and by the client's link. */
export async function applyStatus(w: Workspace, actorId: string | null, q: typeof quotation.$inferSelect, status: 'sent' | 'accepted' | 'rejected' | 'draft', updateDealValue: boolean, by?: string, advanceReceived = false) {
    const [updated] = await db
      .update(quotation)
      .set({ status, ...(status === 'sent' ? { sentAt: now() } : {}), ...(status === 'accepted' || status === 'rejected' ? { decidedAt: now() } : { decidedAt: null }), confirmationText: status === 'accepted' ? confirmations.quotation : null })
      .where(eq(quotation.id, q.id))
      .returning();
    if (status === 'sent') await logPurchase(w.id, 'quotation', q.id, by ? 'Sent to the client' : 'Marked as sent', actorId);
    if (status === 'rejected') await logPurchase(w.id, 'quotation', q.id, `Declined${by ? ` (${by})` : ''}`, actorId);
    if (status === 'accepted') await afterAccepted(w, updated!, actorId, advanceReceived);
    // "Make the quotation from these sizes" is done by sending it.
    if ((status === 'sent' || status === 'accepted') && (q.dealId || q.leadId)) {
      await completeTasks(w.id, actorId, and(or(q.dealId ? eq(task.dealId, q.dealId) : undefined, q.leadId ? eq(task.leadId, q.leadId) : undefined), isNull(task.stageId), asksForQuotation)!);
    }
    if (status === 'accepted' || status === 'rejected') {
      const [d] = q.dealId ? await db.select({ ownerId: deal.ownerId }).from(deal).where(eq(deal.id, q.dealId)) : [];
      const sum = `₹${q.total.toLocaleString('en-IN')}`;
      const answer = status === 'accepted' ? 'accepted' : 'declined';
      await notify([q.createdBy, d?.ownerId, ...(await ownerIds(w.id))], { workspaceId: w.id, actorId: actorId, kind: status, action: actorId ? `marked ${q.clientName}’s quotation ${answer}, ${sum}` : `${q.clientName} ${answer} the quotation, ${sum}`, recordType: 'quotation', recordLabel: `${quoteNumber(q.number, q.version, w.quotePrefix)} ${q.title}`, link: `/app/quotations/${q.id}`, snippet: by?.includes(': “') ? by.slice(by.indexOf(': “') + 2) : null });
    }
    if (status === 'accepted') await reviseContract(updated!, actorId);
    // Extra work the client agreed on its quotation is an approved change on the project.
    if (status === 'accepted' && q.changeOrderId) await db.update(changeOrder).set({ status: 'approved', decidedAt: now(), decidedBy: by ?? null }).where(and(eq(changeOrder.id, q.changeOrderId), inArray(changeOrder.status, ['draft', 'sent'])));
    // Only one version can be the client's agreed price: accepting one supersedes the others.
    if (status === 'accepted') {
      await db
        .update(quotation)
        .set({ status: 'superseded' })
        .where(and(eq(quotation.workspaceId, w.id), eq(quotation.number, q.number), ne(quotation.id, q.id), sql`${quotation.status} in ('draft','sent','accepted')`));
    }
    if (q.dealId && status !== 'draft') {
      const label = { sent: 'sent to the client', accepted: 'accepted by the client', rejected: 'rejected by the client' }[status] + (by ? ` (${by}, on the client link)` : '');
      await db.insert(dealActivity).values({ workspaceId: w.id, dealId: q.dealId, type: 'note', body: `Quotation ${quoteNumber(q.number, q.version, w.quotePrefix)} ${label} (₹${q.total.toLocaleString('en-IN')})`, createdBy: actorId });
      const [d] = await db.select().from(deal).where(eq(deal.id, q.dealId));
      if (d) {
        const stages = await db.select().from(pipelineStage).where(eq(pipelineStage.pipelineId, d.pipelineId)).orderBy(asc(pipelineStage.position));
        const current = stages.find((st) => st.id === d.stageId);
        const changes: Partial<typeof deal.$inferInsert> = {};
        // Sending moves an open deal forward to "Quotation sent"; it never moves a deal back.
        const sentStage = stages.find((st) => ['quotation sent', 'quotation'].includes(st.name.toLowerCase()));
        if (status === 'sent' && sentStage && !sentStage.approverIds.length && current?.kind === 'open' && current.position < sentStage.position) changes.stageId = sentStage.id;
        // The client's yes sets the deal value to the accepted total (the booking advance can't exceed it).
        // Firms choose once whether deal values include GST (Firm settings); the default is before GST.
        // Extra work on a running project is not what the lead was booked for.
        const [running] = q.projectId ? await db.select({ createdAt: project.createdAt }).from(project).where(eq(project.id, q.projectId)) : [];
        if (status === 'accepted' && updateDealValue && !(running && !(await isJobQuote(q, running)))) {
          const value = leadValueOf(w, q);
          if (d.advanceAmount && d.advanceAmount > q.total) throw badRequest('The advance is more than this quotation. Change the advance first.');
          changes.value = value;
        }
        if (Object.keys(changes).length) await db.update(deal).set(changes).where(eq(deal.id, d.id));
      }
    }
  return updated!;
}

/** Everything the quotation page, print page and client link show. */
export async function quoteView(org: Workspace, q: typeof quotation.$inferSelect) {
  const firm = await firmAt(org, q.branchId);
  const [items, [wt], [tier]] = await Promise.all([
    db.select().from(quotationItem).where(eq(quotationItem.quotationId, q.id)).orderBy(asc(quotationItem.position)),
    q.workTypeId ? db.select({ name: quoteWorkType.name, areaBasis: quoteWorkType.areaBasis }).from(quoteWorkType).where(eq(quoteWorkType.id, q.workTypeId)) : Promise.resolve([]),
    q.tierId ? db.select({ name: quoteTier.name }).from(quoteTier).where(eq(quoteTier.id, q.tierId)) : Promise.resolve([]),
  ]);
  const { shareToken: _t, ...quote } = q;
  return {
    quotation: { ...quote, confirmation: q.status === 'accepted' ? q.confirmationText : confirmations.quotation, shared: Boolean(q.shareToken), workTypeName: wt?.name ?? null, areaBasis: wt?.areaBasis ?? null, tierName: tier?.name ?? null },
    items,
    /** Once accepted: each payment step with what has come in, and what is left to pay now. */
    money: await quoteMoney(q),
    interState: Boolean(firm.state && q.placeOfSupply && firm.state !== q.placeOfSupply),
    firm: firmDetails(firm),
  };
}

/** The firm's details printed on quotations, purchase orders and invoices. */
export function firmDetails(firm: FirmAt) {
  return {
      branchName: firm.branchName ?? null,
      name: firm.name,
      legalName: firm.legalName,
      gstin: firm.gstin,
      pan: firm.pan,
      addressLine: firm.addressLine,
      city: firm.city,
      state: firm.state,
      pincode: firm.pincode,
      phone: firm.phone,
      email: firm.email,
      website: firm.website,
      hasLogo: Boolean(firm.logoKey),
      gstRates: firmGstRates(firm),
      dealValueIncludesGst: firm.dealValueIncludesGst,
      invoiceTemplate: firm.invoiceTemplate,
      quoteTemplate: firm.quoteTemplate,
      quoteAccent: firm.quoteAccent,
      quoteHideZero: firm.quoteHideZero,
      quotePrefix: firm.quotePrefix,
      firmType: firm.firmType,
      bank: { name: firm.bankAccountName, number: firm.bankAccountNumber, ifsc: firm.bankIfsc, bank: firm.bankName, branch: firm.bankBranch, upi: firm.upiId },
  };
}

/** Starter items for a new firm's library. Rates are left at 0 for the firm to fill in. */
const starterItems: Array<{ category: string; description: string; unit: string; hsnSac: string }> = [
  { category: 'Furniture', description: 'Modular kitchen base units, BWP ply carcass with laminate shutters', unit: 'rft', hsnSac: '9403' },
  { category: 'Furniture', description: 'Modular kitchen wall units, BWP ply carcass with laminate shutters', unit: 'rft', hsnSac: '9403' },
  { category: 'Furniture', description: 'Sliding wardrobe, BWR ply carcass with laminate finish', unit: 'sqft', hsnSac: '9403' },
  { category: 'Furniture', description: 'Hinged wardrobe, BWR ply carcass with laminate finish', unit: 'sqft', hsnSac: '9403' },
  { category: 'Furniture', description: 'TV unit with back panel', unit: 'sqft', hsnSac: '9403' },
  { category: 'Furniture', description: 'Bed with hydraulic storage', unit: 'nos', hsnSac: '9403' },
  { category: 'Hardware', description: 'Soft-close hinges', unit: 'pair', hsnSac: '8302' },
  { category: 'Hardware', description: 'Tandem drawer channels', unit: 'set', hsnSac: '8302' },
  { category: 'Hardware', description: 'Handles', unit: 'nos', hsnSac: '8302' },
  { category: 'Civil and finishes', description: 'Gypsum false ceiling with cove', unit: 'sqft', hsnSac: '9954' },
  { category: 'Civil and finishes', description: 'Wall putty and two coats of emulsion paint', unit: 'sqft', hsnSac: '9954' },
  { category: 'Civil and finishes', description: 'Vitrified tile flooring, laying with material', unit: 'sqft', hsnSac: '9954' },
  { category: 'Electrical', description: 'New electrical point with wiring', unit: 'point', hsnSac: '9954' },
  { category: 'Electrical', description: 'Profile light with driver', unit: 'rft', hsnSac: '9405' },
  { category: 'Services', description: 'Interior design fee', unit: 'lumpsum', hsnSac: '998391' },
  { category: 'Services', description: 'Site supervision', unit: 'lumpsum', hsnSac: '998391' },
  { category: 'Services', description: 'Deep cleaning before handover', unit: 'lumpsum', hsnSac: '998533' },
];

const libraryBody = z.object({
  category: z.string().trim().max(60).default(''),
  material: z.string().trim().max(120).nullish().transform((v) => v || null),
  brand: z.string().trim().max(120).nullish().transform((v) => v || null),
  tierId: z.uuid().nullish().transform((v) => v || null),
  workTypeId: z.uuid().nullish().transform((v) => v || null),
  preferred: z.boolean().default(false),
  sku: z.string().trim().max(40).nullish().transform((v) => v || null),
  purchaseRate: z.number().min(0).max(1_000_000_000).nullish(),
  // Left as they are when not sent.
  vendorId: z.uuid().nullable().optional(),
  productUrl: z.string().trim().max(500).refine((v) => v === '' || /^https?:\/\/\S+\.\S+$/i.test(v), 'Enter a full web address, starting with https://').transform((v) => v || null).nullable().optional(),
  leadDays: z.number().int('Enter whole days.').min(0).max(730, 'Enter up to 730 days.').nullable().optional(),
  active: z.boolean().default(true),
  description: z.string().trim().min(1, 'Describe the item.').max(500),
  hsnSac: z.string().trim().max(10).nullish().transform((v) => v || null),
  unit: z.enum(units.map((u) => u.key) as [string, ...string[]]),
  rate: z.number().min(0).max(1_000_000_000).default(0),
  gstRate: z.number().refine((v) => (allGstRates as readonly number[]).includes(v), 'Choose a valid GST rate.'),
});

export async function quoteLibraryRoutes(app: FastifyInstance) {
  const shown = (ctx: WorkspaceContext, item: typeof quoteLibraryItem.$inferSelect) => (ctx.permissions.has('costs.view') ? item : { ...item, vendorId: null, productUrl: null });
  app.get('/api/quote-items', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.view');
    const q = z.object({ q: z.string().trim().max(100).optional() }).parse(request.query);
    await ensureCatalogue(ctx.workspace, ctx.user.id);
    const items = await db
      .select()
      .from(quoteLibraryItem)
      .where(and(eq(quoteLibraryItem.workspaceId, ctx.workspace.id), q.q ? or(ilike(quoteLibraryItem.description, `%${q.q}%`), ilike(quoteLibraryItem.category, `%${q.q}%`), ilike(quoteLibraryItem.brand, `%${q.q}%`), ilike(quoteLibraryItem.material, `%${q.q}%`)) : undefined))
      .orderBy(asc(quoteLibraryItem.category), asc(quoteLibraryItem.description))
      .limit(2000);
    return { items: items.map((i) => shown(ctx, i)) };
  });

  /** Who the firm buys from is set, and changed, only by people who can see cost prices. */
  const withVendor = async (ctx: WorkspaceContext, body: z.infer<typeof libraryBody>) => {
    if (!ctx.permissions.has('costs.view')) return { ...body, vendorId: undefined, productUrl: undefined };
    if (body.vendorId) {
      const [v] = await db.select({ id: contact.id }).from(contact).where(and(eq(contact.id, body.vendorId), eq(contact.workspaceId, ctx.workspace.id)));
      if (!v) throw badRequest('That vendor does not exist.');
    }
    return body;
  };

  app.post('/api/quote-items', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.create');
    const body = libraryBody.parse(request.body);
    await checkRefs(ctx, body);
    const [row] = await db.insert(quoteLibraryItem).values({ ...(await withVendor(ctx, body)), workspaceId: ctx.workspace.id, createdBy: ctx.user.id }).returning();
    return reply.code(201).send({ item: shown(ctx, row!) });
  });

  /** Fill an empty library with common interior items (rates left for the firm to set). */
  app.post('/api/quote-items/starter', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.create');
    const [count] = await db.select({ n: sql<number>`count(*)::int` }).from(quoteLibraryItem).where(eq(quoteLibraryItem.workspaceId, ctx.workspace.id));
    if (count?.n) throw badRequest('Your item library already has items.');
    const rate18 = firmGstRates(ctx.workspace).includes(18) ? 18 : 0;
    await db.insert(quoteLibraryItem).values(starterItems.map((i) => ({ ...i, rate: 0, gstRate: rate18, workspaceId: ctx.workspace.id, createdBy: ctx.user.id })));
    return { added: starterItems.length };
  });

  const loadItem = async (ctx: WorkspaceContext, id: string) => {
    const parsed = z.uuid().safeParse(id);
    if (!parsed.success) throw notFound('Item');
    const [row] = await db.select().from(quoteLibraryItem).where(and(eq(quoteLibraryItem.id, parsed.data), eq(quoteLibraryItem.workspaceId, ctx.workspace.id)));
    if (!row) throw notFound('Item');
    return row;
  };

  app.patch<{ Params: { id: string } }>('/api/quote-items/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.edit');
    const item = await loadItem(ctx, request.params.id);
    const body = libraryBody.parse(request.body);
    await checkRefs(ctx, body);
    const [row] = await db.update(quoteLibraryItem).set(await withVendor(ctx, body)).where(eq(quoteLibraryItem.id, item.id)).returning();
    return { item: shown(ctx, row!) };
  });

  app.delete<{ Params: { id: string } }>('/api/quote-items/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.delete');
    const item = await loadItem(ctx, request.params.id);
    await db.delete(quoteLibraryItem).where(eq(quoteLibraryItem.id, item.id));
    return reply.code(204).send();
  });
}

