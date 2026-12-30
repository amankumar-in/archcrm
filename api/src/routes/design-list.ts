// The design's material list: written by the designer on the lead, handed to sales, priced in the quotation.
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { designList, quoteLibraryItem, siteItem, siteRoom, siteVisit } from '../db/schema/index.js';
import { now } from '../lib/clock.js';
import { requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, forbidden, HttpError } from '../lib/errors.js';
import { notify } from '../lib/notify.js';
import { designLine, missingFrom, type DesignLine } from '../modules/design-list.js';
import { loadDeal } from './deals.js';
import { loadLead } from './leads.js';
import { ensureCatalogue } from './quote-catalogue.js';

const target = z.object({ leadId: z.uuid().optional(), dealId: z.uuid().optional() }).refine((x) => x.leadId || x.dealId, 'Say which lead.');

/** The lead or pipeline row asked about, checked against what this person may see. */
async function recordFor(ctx: WorkspaceContext, t: { leadId?: string; dealId?: string }) {
  if (t.dealId) {
    const d = await loadDeal(ctx, t.dealId);
    return d.leadId ? { leadId: d.leadId, dealId: null, name: d.name, ownerId: d.ownerId } : { leadId: null, dealId: d.id, name: d.name, ownerId: d.ownerId };
  }
  const l = await loadLead(ctx, t.leadId!);
  return { leadId: l.id, dealId: null, name: l.name, ownerId: l.ownerId };
}
type Rec = Awaited<ReturnType<typeof recordFor>>;
const where = (workspaceId: string, r: Rec) => and(eq(designList.workspaceId, workspaceId), r.leadId ? eq(designList.leadId, r.leadId) : eq(designList.dealId, r.dealId!));

const mayRead = (ctx: WorkspaceContext) => {
  if (!ctx.permissions.has('documents.view') && !ctx.permissions.has('quotations.view')) throw forbidden('Your role cannot open designs.');
};
const mayWrite = (ctx: WorkspaceContext) => {
  if (!ctx.permissions.has('documents.create')) throw forbidden('Your role cannot change the material list.');
};

/** What the latest measured visit recorded in each room, as lines to start from. */
async function fromVisit(workspaceId: string, r: Rec): Promise<DesignLine[]> {
  const of = r.leadId ? sql`(${siteVisit.leadId} = ${r.leadId} or ${siteVisit.dealId} in (select id from deal where lead_id = ${r.leadId}))` : sql`${siteVisit.dealId} = ${r.dealId}`;
  const [visit] = await db
    .select({ id: siteVisit.id })
    .from(siteVisit)
    .where(and(eq(siteVisit.workspaceId, workspaceId), of, sql`exists (select 1 from site_room sr where sr.visit_id = ${siteVisit.id})`))
    .orderBy(desc(siteVisit.scheduledAt))
    .limit(1);
  if (!visit) return [];
  const rooms = await db.select().from(siteRoom).where(eq(siteRoom.visitId, visit.id)).orderBy(asc(siteRoom.position), asc(siteRoom.createdAt));
  const items = rooms.length ? await db.select().from(siteItem).where(inArray(siteItem.roomId, rooms.map((x) => x.id))).orderBy(asc(siteItem.position), asc(siteItem.createdAt)) : [];
  return rooms.flatMap((room) => {
    const own = items.filter((i) => i.roomId === room.id);
    const blank = { room: room.name, material: '', brand: '', product: '', finish: '', heightFt: null, widthFt: null, count: 1, quantity: null, unit: 'nos', catalogItemId: null, visitItemId: null };
    // A measured room with nothing listed still gets a line, so it is not forgotten.
    if (!own.length) return [designLine.parse({ ...blank, id: `r-${room.id}`, item: '' })];
    return own.map((i) =>
      designLine.parse({ ...blank, id: `v-${i.id}`, visitItemId: i.id, item: i.name.slice(0, 200), material: (i.material ?? '').replace(/\s*\n\s*/g, '; ').slice(0, 600), brand: (i.brand ?? '').slice(0, 120), heightFt: i.heightFt, widthFt: i.widthFt, count: i.count, quantity: i.quantity, unit: i.unit ?? (i.heightFt && i.widthFt ? 'sqft' : 'nos') }),
    );
  });
}

/** Rates go only to those who make quotations, and only for lines picked from the catalogue in the same unit. */
async function ratesFor(ctx: WorkspaceContext, lines: DesignLine[]) {
  const ids = [...new Set(lines.flatMap((l) => (l.catalogItemId ? [l.catalogItemId] : [])))];
  if (!ctx.permissions.has('quotations.view') || !ids.length) return undefined;
  const items = await db.select().from(quoteLibraryItem).where(and(eq(quoteLibraryItem.workspaceId, ctx.workspace.id), inArray(quoteLibraryItem.id, ids)));
  return Object.fromEntries(
    lines.flatMap((l) => {
      const it = items.find((x) => x.id === l.catalogItemId);
      return it && it.unit === l.unit ? [[l.id, { rate: Number(it.rate), gstRate: Number(it.gstRate), hsnSac: it.hsnSac }]] : [];
    }),
  );
}

/** The names measured on site of the items lines started from, so a renamed line is still recognised on a quotation. */
async function visitItems(lines: DesignLine[]) {
  const ids = [...new Set(lines.flatMap((l) => (l.visitItemId ? [l.visitItemId] : [])))];
  const items = ids.length ? await db.select({ id: siteItem.id, name: siteItem.name }).from(siteItem).where(inArray(siteItem.id, ids)) : [];
  return Object.fromEntries(items.map((i) => [i.id, i.name]));
}

export async function designListRoutes(app: FastifyInstance) {
  app.get('/api/design-list', async (request) => {
    const ctx = await requireMember(request);
    mayRead(ctx);
    const r = await recordFor(ctx, target.parse(request.query));
    const [row] = await db.select().from(designList).where(where(ctx.workspace.id, r));
    const lines = row ? row.lines : await fromVisit(ctx.workspace.id, r);
    return { lines, version: row?.version ?? 0, handedOverAt: row?.handedOverAt ?? null, missing: missingFrom(lines), visit: await visitItems(lines), rates: await ratesFor(ctx, row?.lines ?? []) };
  });

  app.put('/api/design-list', async (request) => {
    const ctx = await requireMember(request);
    mayWrite(ctx);
    const r = await recordFor(ctx, target.parse(request.query));
    const body = z.object({ lines: z.array(designLine).max(500), version: z.number().int().min(0) }).parse(request.body);
    await db.insert(designList).values({ workspaceId: ctx.workspace.id, leadId: r.leadId, dealId: r.dealId }).onConflictDoNothing();
    const [saved] = await db
      .update(designList)
      .set({ lines: body.lines, version: body.version + 1, updatedBy: ctx.user.id })
      .where(and(where(ctx.workspace.id, r), eq(designList.version, body.version)))
      .returning();
    if (!saved) throw new HttpError(409, 'conflict', 'Someone else changed this list. Reload to see their changes.');
    return { version: saved.version, missing: missingFrom(saved.lines) };
  });

  app.post('/api/design-list/handover', async (request) => {
    const ctx = await requireMember(request);
    mayWrite(ctx);
    const r = await recordFor(ctx, target.parse(request.query));
    const [row] = await db.select().from(designList).where(where(ctx.workspace.id, r));
    if (!row?.lines.length) throw badRequest('Write the material list first: the design cannot be handed over without it.');
    const missing = missingFrom(row.lines);
    if (missing.length) throw badRequest(`${missing.length === 1 ? '1 line is' : `${missing.length} lines are`} not complete. Fill in what is marked, then hand over.`);
    await db.update(designList).set({ handedOverAt: now(), handedOverBy: ctx.user.id }).where(eq(designList.id, row.id));
    await notify([r.ownerId], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'comment', action: `${ctx.user.name} handed over the design and material list for ${r.name}`, recordType: r.leadId ? 'lead' : 'deal', recordLabel: r.name, link: r.leadId ? `/app/leads/${r.leadId}?tab=design` : `/app/deals/${r.dealId}?tab=design`, snippet: `${row.lines.length} lines` });
    return { ok: true };
  });

  /** The catalogue as the list offers it while typing: names, brands and units. No rate leaves the server. */
  app.get('/api/design-list/catalogue', async (request) => {
    const ctx = await requireMember(request);
    mayRead(ctx);
    await ensureCatalogue(ctx.workspace, ctx.user.id);
    const items = await db
      .select({ id: quoteLibraryItem.id, category: quoteLibraryItem.category, material: quoteLibraryItem.material, brand: quoteLibraryItem.brand, description: quoteLibraryItem.description, unit: quoteLibraryItem.unit })
      .from(quoteLibraryItem)
      .where(and(eq(quoteLibraryItem.workspaceId, ctx.workspace.id), eq(quoteLibraryItem.active, true)))
      .orderBy(asc(quoteLibraryItem.category), asc(quoteLibraryItem.description));
    return { items };
  });
}
