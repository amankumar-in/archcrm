import { notify } from '../lib/notify.js';
import { and, asc, desc, eq, ilike, ne, or, sql, type SQL } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { randomBytes } from 'node:crypto';
import { contact, deal, dealActivity, lead, pipelineStage, quotation, quotationItem, quoteLibraryItem, siteRoom, siteVisit, user, workspace } from '../db/schema/index.js';
import { now } from '../lib/clock.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, notFound } from '../lib/errors.js';
import { isValidGstin, stateKeys } from '../modules/india.js';
import { serviceTypes } from '../modules/lead-options.js';
import { allGstRates, lineAmount, quoteTotals, units } from '../modules/quote-math.js';

type Workspace = typeof workspace.$inferSelect;
export const firmGstRates = (w: Workspace) => (w.gstRates?.length ? w.gstRates.map(Number) : [0, 5, 18, 40]).sort((a, b) => a - b);

export const quoteNumber = (n: number, v: number) => `Q-${String(n).padStart(4, '0')}${v > 1 ? ` v${v}` : ''}`;
const today = () => now().toISOString().slice(0, 10);
const addDays = (d: string, n: number) => new Date(new Date(`${d}T00:00:00Z`).getTime() + n * 86_400_000).toISOString().slice(0, 10);

export const defaultTerms = [
  'Prices are valid until the date shown above.',
  'Any work not listed here will be quoted separately.',
  'Site must be ready with power and water for work to start.',
  'Final measurements will be taken on site and quantities may change.',
].join('\n');
export const defaultPaymentTerms = ['50% booking advance', '40% when materials reach site', '10% on handover'].join('\n');

/** Own-records roles see quotations they made or that belong to their deals. */
async function loadQuote(ctx: WorkspaceContext, id: string) {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) throw notFound('Quotation');
  const [row] = await db
    .select({ quote: quotation, dealOwner: deal.ownerId })
    .from(quotation)
    .leftJoin(deal, eq(deal.id, quotation.dealId))
    .where(and(eq(quotation.id, parsed.data), eq(quotation.workspaceId, ctx.workspace.id)));
  if (!row) throw notFound('Quotation');
  if (ctx.role.recordAccess !== 'all' && row.quote.createdBy !== ctx.user.id && row.dealOwner !== ctx.user.id) throw notFound('Quotation');
  return row.quote;
}

const itemBody = z.object({
  section: z.string().trim().max(80).default(''),
  description: z.string().trim().min(1, 'Describe the item.').max(500),
  hsnSac: z.string().trim().max(10).nullish().transform((v) => v || null),
  unit: z.enum(units.map((u) => u.key) as [string, ...string[]]),
  quantity: z.number().positive('Quantity must be more than 0.').max(10_000_000),
  rate: z.number().min(0).max(1_000_000_000),
  discountPercent: z.number().min(0).max(100).default(0),
  gstRate: z.number().refine((v) => (allGstRates as readonly number[]).includes(v), 'Choose a valid GST rate.'),
});

const text = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null);
const headerBody = z.object({
  title: z.string().trim().min(1, 'Enter a title.').max(160),
  quoteDate: z.iso.date(),
  validUntil: z.iso.date().nullish(),
  placeOfSupply: z.enum(stateKeys).nullish(),
  clientName: z.string().trim().min(1, 'Enter the client’s name.').max(160),
  clientAddress: text(500),
  clientPhone: text(20),
  clientGstin: text(15)
    .transform((v) => (v ? v.toUpperCase() : null))
    .refine((v) => !v || isValidGstin(v), 'Enter a valid GSTIN for the client.'),
  notes: text(4000),
  terms: text(4000),
  paymentTerms: text(2000),
});

async function saveItems(quoteId: string, items: z.infer<typeof itemBody>[], firmState: string | null, placeOfSupply: string | null) {
  const totals = quoteTotals(items, firmState, placeOfSupply);
  await db.transaction(async (tx) => {
    await tx.delete(quotationItem).where(eq(quotationItem.quotationId, quoteId));
    if (items.length) {
      await tx.insert(quotationItem).values(items.map((i, position) => ({ ...i, quotationId: quoteId, position, amount: lineAmount(i) })));
    }
    const { interState: _inter, taxBreakup: _b, ...stored } = totals;
    await tx.update(quotation).set(stored).where(eq(quotation.id, quoteId));
  });
  return totals;
}

export async function quotationRoutes(app: FastifyInstance) {
  app.get('/api/quotations/options', async (request) => {
    const ctx = await requireMember(request);
    return { units, gstRates: firmGstRates(ctx.workspace), allGstRates, defaultTerms, defaultPaymentTerms };
  });

  app.get('/api/quotations', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.view');
    const q = z
      .object({
        q: z.string().trim().max(100).optional(),
        status: z.enum(['draft', 'sent', 'accepted', 'rejected']).optional(),
        dealId: z.uuid().optional(),
      })
      .parse(request.query);
    const filters: (SQL | undefined)[] = [eq(quotation.workspaceId, ctx.workspace.id), ne(quotation.status, 'superseded')];
    if (ctx.role.recordAccess !== 'all') filters.push(or(eq(quotation.createdBy, ctx.user.id), eq(deal.ownerId, ctx.user.id)));
    if (q.status) filters.push(eq(quotation.status, q.status));
    if (q.dealId) filters.push(eq(quotation.dealId, q.dealId));
    if (q.q) filters.push(or(ilike(quotation.title, `%${q.q}%`), ilike(quotation.clientName, `%${q.q}%`), /^\d{1,7}$/.test(q.q.replace(/^Q-?/i, '')) ? eq(quotation.number, Number(q.q.replace(/^Q-?/i, ''))) : undefined));
    const quotations = await db
      .select({
        id: quotation.id,
        number: quotation.number,
        version: quotation.version,
        title: quotation.title,
        clientName: quotation.clientName,
        status: quotation.status,
        quoteDate: quotation.quoteDate,
        validUntil: quotation.validUntil,
        total: quotation.total,
        dealId: quotation.dealId,
      })
      .from(quotation)
      .leftJoin(deal, eq(deal.id, quotation.dealId))
      .where(and(...filters))
      .orderBy(desc(quotation.number), desc(quotation.version))
      .limit(200);
    return { quotations };
  });

  /** New draft. From a deal, the client and site rooms are filled in. */
  app.post('/api/quotations', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.create');
    const body = z.object({ dealId: z.uuid().optional(), contactId: z.uuid().optional(), title: z.string().trim().max(160).optional() }).parse(request.body ?? {});
    let clientName = '';
    let clientAddress: string | null = null;
    let clientGstin: string | null = null;
    let clientPhone: string | null = null;
    let placeOfSupply: string | null = ctx.workspace.state;
    let contactId = body.contactId ?? null;
    let title = body.title ?? '';
    if (body.dealId) {
      const [d] = await db.select().from(deal).where(and(eq(deal.id, body.dealId), eq(deal.workspaceId, ctx.workspace.id)));
      if (!d) throw badRequest('That deal does not exist.');
      contactId = contactId ?? d.contactId;
      const [l] = d.leadId ? await db.select().from(lead).where(eq(lead.id, d.leadId)) : [];
      // Title from the work and the place ("Modular kitchen, Baner"), not the client's name.
      const service = serviceTypes.find((x) => x.key === l?.service && x.key !== 'other')?.label;
      title = title || [service, l?.locality].filter(Boolean).join(', ') || (d.name !== l?.name ? d.name : '');
      if (l) {
        clientName = l.name;
        clientPhone = l.phone;
        clientAddress = [l.locality, l.city].filter(Boolean).join(', ') || null;
      }
      // The site visit has the full flat address; prefer it.
      const [visit] = await db
        .select({ address: siteVisit.address })
        .from(siteVisit)
        .where(and(eq(siteVisit.workspaceId, ctx.workspace.id), sql`${siteVisit.address} is not null and ${siteVisit.address} <> ''`, or(eq(siteVisit.dealId, d.id), d.leadId ? eq(siteVisit.leadId, d.leadId) : undefined)))
        .orderBy(desc(siteVisit.scheduledAt))
        .limit(1);
      if (visit?.address) clientAddress = visit.address;
    }
    if (contactId) {
      const [c] = await db.select().from(contact).where(and(eq(contact.id, contactId), eq(contact.workspaceId, ctx.workspace.id)));
      if (!c) throw badRequest('That contact does not exist.');
      clientName = c.company ? `${c.name}, ${c.company}` : c.name;
      clientPhone = c.phone ?? clientPhone;
      clientAddress = clientAddress ?? ([c.address, c.city].filter(Boolean).join(', ') || null);
      clientGstin = c.gstin;
      placeOfSupply = c.state ?? placeOfSupply;
    }
    const created = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`quotes:${ctx.workspace.id}`}))`);
      const [max] = await tx.select({ value: sql<number>`coalesce(max(${quotation.number}), 0)::int` }).from(quotation).where(eq(quotation.workspaceId, ctx.workspace.id));
      const date = today();
      const [row] = await tx
        .insert(quotation)
        .values({
          workspaceId: ctx.workspace.id,
          number: (max?.value ?? 0) + 1,
          dealId: body.dealId ?? null,
          contactId,
          title: title || 'Interior work',
          clientName: clientName || 'Client',
          clientAddress,
          clientGstin,
          clientPhone,
          placeOfSupply,
          quoteDate: date,
          validUntil: addDays(date, 15),
          terms: defaultTerms,
          paymentTerms: defaultPaymentTerms,
          createdBy: ctx.user.id,
        })
        .returning();
      return row!;
    });
    if (body.dealId) {
      await db.insert(dealActivity).values({ workspaceId: ctx.workspace.id, dealId: body.dealId, type: 'note', body: `Quotation ${quoteNumber(created.number, 1)} started`, createdBy: ctx.user.id });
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
        : Promise.resolve([]),
      q.createdBy ? db.select({ name: user.name }).from(user).where(eq(user.id, q.createdBy)) : Promise.resolve([]),
    ]);
    // The latest visit wins when a room was measured twice.
    const seen = new Set<string>();
    const uniqueRooms = rooms.filter((r) => (seen.has(r.name.toLowerCase()) ? false : (seen.add(r.name.toLowerCase()), true)));
    return { ...view, quotation: { ...view.quotation, createdByName: author?.name ?? null }, versions, rooms: uniqueRooms };
  });

  /** A view-only link for the client, shared on WhatsApp. The same link keeps working for this version. */
  app.post<{ Params: { id: string } }>('/api/quotations/:id/share', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.view');
    const q = await loadQuote(ctx, request.params.id);
    if (q.status === 'draft') throw badRequest('Mark the quotation as sent before sharing it with the client.');
    let token = q.shareToken;
    if (!token) {
      token = randomBytes(18).toString('base64url');
      await db.update(quotation).set({ shareToken: token }).where(eq(quotation.id, q.id));
    }
    return { token, phone: q.clientPhone };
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
    const rates = firmGstRates(ctx.workspace);
    const badRate = items.findIndex((i) => !rates.includes(i.gstRate));
    if (badRate >= 0) throw badRequest(`Item ${badRate + 1}: your firm uses GST rates ${rates.join(', ')}%. Change the rate, or turn the rate on in Firm settings.`);
    await db.update(quotation).set(header).where(eq(quotation.id, q.id));
    const totals = await saveItems(q.id, items, ctx.workspace.state, header.placeOfSupply ?? null);
    return { totals };
  });

  app.post<{ Params: { id: string } }>('/api/quotations/:id/status', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.edit');
    const q = await loadQuote(ctx, request.params.id);
    const { status, updateDealValue } = z
      .object({ status: z.enum(['sent', 'accepted', 'rejected', 'draft']), updateDealValue: z.boolean().default(false) })
      .parse(request.body);
    const allowed: Record<string, string[]> = { draft: ['sent'], sent: ['accepted', 'rejected', 'draft'], accepted: ['sent'], rejected: ['sent'], superseded: [] };
    if (!allowed[q.status]?.includes(status)) throw badRequest(`A ${q.status} quotation cannot be marked ${status}.`);
    if (status === 'sent') {
      const [count] = await db.select({ n: sql<number>`count(*)::int` }).from(quotationItem).where(eq(quotationItem.quotationId, q.id));
      if (q.total <= 0 || !count?.n) throw badRequest('Add items with rates before sending the quotation.');
    }
    const [updated] = await db
      .update(quotation)
      .set({ status, ...(status === 'sent' ? { sentAt: now() } : {}), ...(status === 'accepted' || status === 'rejected' ? { decidedAt: now() } : { decidedAt: null }) })
      .where(eq(quotation.id, q.id))
      .returning();
    if (status === 'accepted' || status === 'rejected') {
      const [d] = q.dealId ? await db.select({ ownerId: deal.ownerId }).from(deal).where(eq(deal.id, q.dealId)) : [];
      await notify([q.createdBy, d?.ownerId], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, channel: 'watching', kind: status, action: status === 'accepted' ? 'marked accepted' : 'marked rejected', recordType: 'quotation', recordLabel: `${quoteNumber(q.number, q.version)} ${q.title}`, link: `/app/quotations/${q.id}`, snippet: `₹${q.total.toLocaleString('en-IN')} · ${q.clientName}` });
    }
    // Only one version can be the client's agreed price: accepting one supersedes the others.
    if (status === 'accepted') {
      await db
        .update(quotation)
        .set({ status: 'superseded' })
        .where(and(eq(quotation.workspaceId, ctx.workspace.id), eq(quotation.number, q.number), ne(quotation.id, q.id), sql`${quotation.status} in ('draft','sent','accepted')`));
    }
    if (q.dealId && status !== 'draft') {
      const label = { sent: 'sent to the client', accepted: 'accepted by the client', rejected: 'rejected by the client' }[status];
      await db.insert(dealActivity).values({ workspaceId: ctx.workspace.id, dealId: q.dealId, type: 'note', body: `Quotation ${quoteNumber(q.number, q.version)} ${label} (₹${q.total.toLocaleString('en-IN')})`, createdBy: ctx.user.id });
      const [d] = await db.select().from(deal).where(eq(deal.id, q.dealId));
      if (d) {
        const stages = await db.select().from(pipelineStage).where(eq(pipelineStage.pipelineId, d.pipelineId)).orderBy(asc(pipelineStage.position));
        const current = stages.find((st) => st.id === d.stageId);
        const changes: Partial<typeof deal.$inferInsert> = {};
        // Sending moves an open deal forward to "Quotation sent"; it never moves a deal back.
        const sentStage = stages.find((st) => st.name.toLowerCase() === 'quotation sent');
        if (status === 'sent' && sentStage && current?.kind === 'open' && current.position < sentStage.position) changes.stageId = sentStage.id;
        // The client's yes sets the deal value to the accepted total (the booking advance can't exceed it).
        // Firms choose once whether deal values include GST (Firm settings); the default is before GST.
        if (status === 'accepted' && updateDealValue) {
          const value = Math.round(ctx.workspace.dealValueIncludesGst ? q.total : q.taxable);
          if (d.advanceAmount && d.advanceAmount > value) throw badRequest('The booking advance on the deal is more than this quotation. Change the advance first.');
          changes.value = value;
        }
        if (Object.keys(changes).length) await db.update(deal).set(changes).where(eq(deal.id, d.id));
      }
    }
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
        .values({ ...rest, version: (latest?.version ?? q.version) + 1, status: 'draft', quoteDate: today(), validUntil: addDays(today(), 15), createdBy: ctx.user.id })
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

  app.delete<{ Params: { id: string } }>('/api/quotations/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.delete');
    const q = await loadQuote(ctx, request.params.id);
    if (q.status !== 'draft') throw badRequest('Only drafts can be deleted. Sent quotations are kept for the record.');
    await db.delete(quotation).where(eq(quotation.id, q.id));
    return reply.code(204).send();
  });
}

/** Everything the quotation page, print page and client link show. */
export async function quoteView(firm: Workspace, q: typeof quotation.$inferSelect) {
  const items = await db.select().from(quotationItem).where(eq(quotationItem.quotationId, q.id)).orderBy(asc(quotationItem.position));
  const { shareToken: _t, ...quote } = q;
  return {
    quotation: quote,
    items,
    interState: Boolean(firm.state && q.placeOfSupply && firm.state !== q.placeOfSupply),
    firm: firmDetails(firm),
  };
}

/** The firm's details printed on quotations, purchase orders and invoices. */
export function firmDetails(firm: Workspace) {
  return {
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
  description: z.string().trim().min(1, 'Describe the item.').max(500),
  hsnSac: z.string().trim().max(10).nullish().transform((v) => v || null),
  unit: z.enum(units.map((u) => u.key) as [string, ...string[]]),
  rate: z.number().min(0).max(1_000_000_000).default(0),
  gstRate: z.number().refine((v) => (allGstRates as readonly number[]).includes(v), 'Choose a valid GST rate.'),
});

export async function quoteLibraryRoutes(app: FastifyInstance) {
  app.get('/api/quote-items', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.view');
    const q = z.object({ q: z.string().trim().max(100).optional() }).parse(request.query);
    const items = await db
      .select()
      .from(quoteLibraryItem)
      .where(and(eq(quoteLibraryItem.workspaceId, ctx.workspace.id), q.q ? or(ilike(quoteLibraryItem.description, `%${q.q}%`), ilike(quoteLibraryItem.category, `%${q.q}%`)) : undefined))
      .orderBy(asc(quoteLibraryItem.category), asc(quoteLibraryItem.description))
      .limit(500);
    return { items };
  });

  app.post('/api/quote-items', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.create');
    const body = libraryBody.parse(request.body);
    const [row] = await db.insert(quoteLibraryItem).values({ ...body, workspaceId: ctx.workspace.id, createdBy: ctx.user.id }).returning();
    return reply.code(201).send({ item: row });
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
    const [row] = await db.update(quoteLibraryItem).set(libraryBody.parse(request.body)).where(eq(quoteLibraryItem.id, item.id)).returning();
    return { item: row };
  });

  app.delete<{ Params: { id: string } }>('/api/quote-items/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.delete');
    const item = await loadItem(ctx, request.params.id);
    await db.delete(quoteLibraryItem).where(eq(quoteLibraryItem.id, item.id));
    return reply.code(204).send();
  });
}
