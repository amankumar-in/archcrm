import { and, asc, desc, eq, ilike, ne, or, sql, type SQL } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { contact, deal, dealActivity, lead, quotation, quotationItem, siteRoom, siteVisit, user } from '../db/schema/index.js';
import { now } from '../lib/clock.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, notFound } from '../lib/errors.js';
import { isValidGstin, stateKeys } from '../modules/india.js';
import { gstRates, lineAmount, quoteTotals, units } from '../modules/quote-math.js';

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
  gstRate: z.number().refine((v) => (gstRates as readonly number[]).includes(v), 'Choose a GST rate: 0, 5, 12, 18 or 28%.'),
});

const text = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null);
const headerBody = z.object({
  title: z.string().trim().min(1, 'Enter a title.').max(160),
  quoteDate: z.iso.date(),
  validUntil: z.iso.date().nullish(),
  placeOfSupply: z.enum(stateKeys).nullish(),
  clientName: z.string().trim().min(1, 'Enter the client’s name.').max(160),
  clientAddress: text(500),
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
    const { interState: _inter, ...stored } = totals;
    await tx.update(quotation).set(stored).where(eq(quotation.id, quoteId));
  });
  return totals;
}

export async function quotationRoutes(app: FastifyInstance) {
  app.get('/api/quotations/options', async (request) => {
    await requireMember(request);
    return { units, gstRates, defaultTerms, defaultPaymentTerms };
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
    if (q.q) filters.push(or(ilike(quotation.title, `%${q.q}%`), ilike(quotation.clientName, `%${q.q}%`), /^\d+$/.test(q.q.replace(/^Q-?/i, '')) ? eq(quotation.number, Number(q.q.replace(/^Q-?/i, ''))) : undefined));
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
    let placeOfSupply: string | null = ctx.workspace.state;
    let contactId = body.contactId ?? null;
    let title = body.title ?? '';
    if (body.dealId) {
      const [d] = await db.select().from(deal).where(and(eq(deal.id, body.dealId), eq(deal.workspaceId, ctx.workspace.id)));
      if (!d) throw badRequest('That deal does not exist.');
      contactId = contactId ?? d.contactId;
      title = title || d.name;
      if (!contactId && d.leadId) {
        const [l] = await db.select().from(lead).where(eq(lead.id, d.leadId));
        clientName = l?.name ?? '';
        clientAddress = [l?.locality, l?.city].filter(Boolean).join(', ') || null;
      }
    }
    if (contactId) {
      const [c] = await db.select().from(contact).where(and(eq(contact.id, contactId), eq(contact.workspaceId, ctx.workspace.id)));
      if (!c) throw badRequest('That contact does not exist.');
      clientName = c.company ? `${c.name}, ${c.company}` : c.name;
      clientAddress = [c.address, c.city].filter(Boolean).join(', ') || null;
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
    const [items, versions, rooms, [author]] = await Promise.all([
      db.select().from(quotationItem).where(eq(quotationItem.quotationId, q.id)).orderBy(asc(quotationItem.position)),
      db
        .select({ id: quotation.id, version: quotation.version, status: quotation.status, total: quotation.total, updatedAt: quotation.updatedAt })
        .from(quotation)
        .where(and(eq(quotation.workspaceId, ctx.workspace.id), eq(quotation.number, q.number)))
        .orderBy(asc(quotation.version)),
      // Room names (and areas) measured at site visits for this deal's lead, as section suggestions.
      q.dealId
        ? db
            .select({ name: siteRoom.name, lengthFt: siteRoom.lengthFt, widthFt: siteRoom.widthFt })
            .from(siteRoom)
            .innerJoin(siteVisit, eq(siteVisit.id, siteRoom.visitId))
            .innerJoin(deal, eq(deal.id, q.dealId))
            .where(or(eq(siteVisit.dealId, q.dealId), and(sql`${deal.leadId} is not null`, eq(siteVisit.leadId, deal.leadId))))
        : Promise.resolve([]),
      q.createdBy ? db.select({ name: user.name }).from(user).where(eq(user.id, q.createdBy)) : Promise.resolve([]),
    ]);
    const firm = ctx.workspace;
    return {
      quotation: { ...q, createdByName: author?.name ?? null },
      items,
      versions,
      rooms,
      interState: Boolean(firm.state && q.placeOfSupply && firm.state !== q.placeOfSupply),
      firm: {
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
        bank: { name: firm.bankAccountName, number: firm.bankAccountNumber, ifsc: firm.bankIfsc, bank: firm.bankName, branch: firm.bankBranch, upi: firm.upiId },
      },
    };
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
    await db.update(quotation).set(header).where(eq(quotation.id, q.id));
    const totals = await saveItems(q.id, items, ctx.workspace.state, header.placeOfSupply ?? null);
    return { totals };
  });

  app.post<{ Params: { id: string } }>('/api/quotations/:id/status', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.edit');
    const q = await loadQuote(ctx, request.params.id);
    const { status } = z.object({ status: z.enum(['sent', 'accepted', 'rejected', 'draft']) }).parse(request.body);
    const allowed: Record<string, string[]> = { draft: ['sent'], sent: ['accepted', 'rejected', 'draft'], accepted: ['sent'], rejected: ['sent'], superseded: [] };
    if (!allowed[q.status]?.includes(status)) throw badRequest(`A ${q.status} quotation cannot be marked ${status}.`);
    if (status === 'sent' && q.total <= 0) throw badRequest('Add items with rates before sending the quotation.');
    const [updated] = await db
      .update(quotation)
      .set({ status, ...(status === 'sent' ? { sentAt: now() } : {}), ...(status === 'accepted' || status === 'rejected' ? { decidedAt: now() } : { decidedAt: null }) })
      .where(eq(quotation.id, q.id))
      .returning();
    if (q.dealId && status !== 'draft') {
      const label = { sent: 'sent to the client', accepted: 'accepted by the client', rejected: 'rejected by the client' }[status];
      await db.insert(dealActivity).values({ workspaceId: ctx.workspace.id, dealId: q.dealId, type: 'note', body: `Quotation ${quoteNumber(q.number, q.version)} ${label} (₹${q.total.toLocaleString('en-IN')})`, createdBy: ctx.user.id });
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
    const { id: _id, createdAt: _c, updatedAt: _u, sentAt: _s, decidedAt: _d, ...rest } = q;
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
