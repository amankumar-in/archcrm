// Purchase orders: what was ordered from which vendor for which project, at what rate and GST,
// and what has reached site (goods received against each line).
import { and, asc, desc, eq, ilike, inArray, ne, or, sql, type SQL } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { costHeadFor } from './project-tools.js';
import { db } from '../db/client.js';
import { contact, project, purchaseOrder, purchaseOrderItem, purchaseReceipt, projectPhoto, quotation, quotationItem, quoteLibraryItem, user } from '../db/schema/index.js';
import { now } from '../lib/clock.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, forbidden, notFound } from '../lib/errors.js';
import { normalizePhone } from '../lib/phone.js';
import { isValidGstin, stateKeys } from '../modules/india.js';
import { allGstRates, lineAmount, quoteTotals, units } from '../modules/quote-math.js';
import { firmDetails } from './quotations.js';

export const poNumber = (n: number) => `PO-${String(n).padStart(4, '0')}`;
const istToday = () => new Date(now().getTime() + 330 * 60_000).toISOString().slice(0, 10);
export const defaultPoTerms = [
  'Deliver to the site address above between 10 am and 6 pm; call the site supervisor before arriving.',
  'Material must match the approved sample, brand and finish.',
  'Send the tax invoice and delivery challan with the material.',
  'Payment within 15 days of complete delivery.',
].join('\n');

type Order = typeof purchaseOrder.$inferSelect;

async function canSee(ctx: WorkspaceContext, o: Order) {
  if (ctx.role.recordAccess === 'all' || o.createdBy === ctx.user.id) return true;
  if (!o.projectId) return false;
  const [p] = await db.select({ m: project.managerId, s: project.supervisorId }).from(project).where(eq(project.id, o.projectId));
  return p?.m === ctx.user.id || p?.s === ctx.user.id;
}

/** The vendor contact with this phone (or name), or a new vendor contact. */
async function vendorContact(ctx: WorkspaceContext, v: { name: string; phone: string | null; gstin: string | null; state: string | null }) {
  const [found] = await db
    .select({ id: contact.id })
    .from(contact)
    .where(and(eq(contact.workspaceId, ctx.workspace.id), v.phone ? or(eq(contact.phone, v.phone), ilike(contact.name, v.name)) : ilike(contact.name, v.name)))
    .limit(1);
  if (found) return found.id;
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`contacts:${ctx.workspace.id}`}))`);
    const [max] = await tx.select({ n: sql<number>`coalesce(max(${contact.number}), 0)::int` }).from(contact).where(eq(contact.workspaceId, ctx.workspace.id));
    const [row] = await tx
      .insert(contact)
      .values({ workspaceId: ctx.workspace.id, number: (max?.n ?? 0) + 1, type: 'vendor', name: v.name, phone: v.phone, gstin: v.gstin, state: v.state, ownerId: ctx.user.id, createdBy: ctx.user.id })
      .returning({ id: contact.id });
    return row!.id;
  });
}

async function loadOrder(ctx: WorkspaceContext, id: string) {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) throw notFound('Purchase order');
  const [row] = await db.select().from(purchaseOrder).where(and(eq(purchaseOrder.id, parsed.data), eq(purchaseOrder.workspaceId, ctx.workspace.id)));
  if (!row || !(await canSee(ctx, row))) throw notFound('Purchase order');
  return row;
}

const text = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null);
const itemBody = z.object({
  id: z.uuid().optional(),
  description: z.string().trim().min(1, 'Describe the item.').max(500),
  hsnSac: text(10),
  unit: z.enum(units.map((u) => u.key) as [string, ...string[]]),
  quantity: z.number().positive('Quantity must be more than 0.').max(10_000_000),
  rate: z.number().min(0).max(1_000_000_000),
  discountPercent: z.number().min(0).max(100).default(0),
  gstRate: z.number().refine((v) => (allGstRates as readonly number[]).includes(v), 'Choose a valid GST rate.'),
  quotationItemId: z.uuid().nullish().transform((v) => v || null),
});
const orderBody = z.object({
  projectId: z.uuid().nullish(),
  vendorId: z.uuid().nullish(),
  vendorName: z.string().trim().min(1, 'Enter the vendor’s name.').max(160),
  vendorGstin: text(15)
    .transform((v) => (v ? v.toUpperCase() : null))
    .refine((v) => !v || isValidGstin(v), 'Enter a valid GSTIN for the vendor.'),
  vendorPhone: z
    .string()
    .trim()
    .nullish()
    .transform((v, c) => {
      if (!v) return null;
      const n = normalizePhone(v);
      if (!n) {
        c.addIssue({ code: 'custom', message: 'Enter a valid phone number.' });
        return z.NEVER;
      }
      return n;
    }),
  vendorState: z.enum(stateKeys).nullish(),
  orderDate: z.iso.date(),
  expectedDate: z.iso.date().nullish(),
  deliveryAddress: text(500),
  costCode: text(80),
  notes: text(2000),
  terms: text(2000),
  items: z.array(itemBody).max(300),
});

async function checkLinks(ctx: WorkspaceContext, body: { projectId?: string | null; vendorId?: string | null }) {
  if (body.projectId) {
    const [p] = await db.select({ id: project.id }).from(project).where(and(eq(project.id, body.projectId), eq(project.workspaceId, ctx.workspace.id)));
    if (!p) throw badRequest('That project does not exist.');
  }
  if (body.vendorId) {
    const [c] = await db.select({ id: contact.id }).from(contact).where(and(eq(contact.id, body.vendorId), eq(contact.workspaceId, ctx.workspace.id)));
    if (!c) throw badRequest('That vendor does not exist.');
  }
}

export async function purchaseRoutes(app: FastifyInstance) {
  app.get('/api/purchase-orders', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.view');
    const q = z.object({ q: z.string().trim().max(100).optional(), status: z.string().optional(), projectId: z.uuid().optional(), vendorId: z.uuid().optional() }).parse(request.query);
    const filters: (SQL | undefined)[] = [eq(purchaseOrder.workspaceId, ctx.workspace.id)];
    if (ctx.role.recordAccess !== 'all') filters.push(or(eq(purchaseOrder.createdBy, ctx.user.id), eq(project.managerId, ctx.user.id), eq(project.supervisorId, ctx.user.id)));
    if (q.status === 'open') filters.push(sql`${purchaseOrder.status} in ('draft','sent','partly_received')`);
    else if (q.status) filters.push(eq(purchaseOrder.status, q.status as Order['status']));
    if (q.projectId) filters.push(eq(purchaseOrder.projectId, q.projectId));
    if (q.vendorId) filters.push(eq(purchaseOrder.vendorId, q.vendorId));
    if (q.q) {
      const n = Number(q.q.replace(/^PO-?/i, ''));
      filters.push(or(ilike(purchaseOrder.vendorName, `%${q.q}%`), ilike(project.name, `%${q.q}%`), Number.isInteger(n) && n > 0 ? eq(purchaseOrder.number, n) : undefined));
    }
    const rows = await db
      .select({
        id: purchaseOrder.id,
        number: purchaseOrder.number,
        vendorName: purchaseOrder.vendorName,
        projectId: purchaseOrder.projectId,
        projectName: project.name,
        status: purchaseOrder.status,
        orderDate: purchaseOrder.orderDate,
        expectedDate: purchaseOrder.expectedDate,
        total: purchaseOrder.total,
        taxable: purchaseOrder.taxable,
      })
      .from(purchaseOrder)
      .leftJoin(project, eq(project.id, purchaseOrder.projectId))
      .where(and(...filters))
      .orderBy(desc(purchaseOrder.number))
      .limit(300);
    // Rates and totals are cost prices: only roles that may see costs get them.
    const seeCosts = ctx.permissions.has('costs.view');
    const committed = rows.filter((r) => r.status !== 'cancelled' && r.status !== 'draft').reduce((s, r) => s + r.taxable, 0);
    return {
      orders: rows.map((r) => (seeCosts ? r : { ...r, total: null, taxable: null })),
      committed: seeCosts ? Math.round(committed) : null,
    };
  });

  /** New draft, usually from a project: delivery address and project filled in; vendor details from the contact. */
  app.post('/api/purchase-orders', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.create');
    // A purchase order is priced, so only people who can see cost prices raise one.
    if (!ctx.permissions.has('costs.view')) throw forbidden('Purchase orders are raised by people who can see cost prices. Ask the office to raise this one; you can record deliveries against it.');
    const body = z
      .object({
        projectId: z.uuid().optional(),
        vendorId: z.uuid().optional(),
        /** Create PO from BOQ: lines of the accepted quotation to order, with the quantity still to order. */
        fromQuote: z.array(z.object({ quotationItemId: z.uuid(), quantity: z.number().positive().max(10_000_000) })).max(300).optional(),
        /** A new vendor typed in the picker ("Add vendor"): saved to Contacts and used on the order. */
        newVendor: z.object({ name: z.string().trim().min(1, 'Enter the vendor name.').max(160), phone: z.string().trim().max(20).nullish() }).optional(),
      })
      .parse(request.body ?? {});
    if (body.newVendor) body.vendorId = await vendorContact(ctx, { name: body.newVendor.name, phone: body.newVendor.phone ? normalizePhone(body.newVendor.phone) : null, gstin: null, state: null });
    // An order from the BOQ needs its vendor: never a "Vendor" order at ₹0.
    if (body.fromQuote?.length && !body.vendorId) throw badRequest('Choose the vendor for this order.');
    await checkLinks(ctx, body);
    const [p] = body.projectId ? await db.select().from(project).where(eq(project.id, body.projectId)) : [];
    const [v] = body.vendorId ? await db.select().from(contact).where(eq(contact.id, body.vendorId)) : [];
    const created = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`po:${ctx.workspace.id}`}))`);
      const [max] = await tx.select({ value: sql<number>`coalesce(max(${purchaseOrder.number}), 0)::int` }).from(purchaseOrder).where(eq(purchaseOrder.workspaceId, ctx.workspace.id));
      const [row] = await tx
        .insert(purchaseOrder)
        .values({
          workspaceId: ctx.workspace.id,
          number: (max?.value ?? 0) + 1,
          projectId: body.projectId ?? null,
          vendorId: body.vendorId ?? null,
          vendorName: v ? (v.company ?? v.name) : 'Vendor',
          vendorGstin: v?.gstin ?? null,
          vendorPhone: v?.phone ?? null,
          vendorState: v?.state ?? ctx.workspace.state,
          orderDate: istToday(),
          deliveryAddress: p?.siteAddress ?? null,
          terms: defaultPoTerms,
          createdBy: ctx.user.id,
        })
        .returning();
      if (body.fromQuote?.length) {
        const ids = body.fromQuote.map((x) => x.quotationItemId);
        const lines = await tx
          .select({ i: quotationItem, purchaseRate: quoteLibraryItem.purchaseRate, category: quoteLibraryItem.category })
          .from(quotationItem)
          .innerJoin(quotation, eq(quotation.id, quotationItem.quotationId))
          .leftJoin(quoteLibraryItem, eq(quoteLibraryItem.id, quotationItem.libraryItemId))
          .where(and(eq(quotation.workspaceId, ctx.workspace.id), inArray(quotationItem.id, ids)));
        if (lines.length !== new Set(ids).size) throw badRequest('Some quotation lines were not found.');
        const estimated: string[] = [];
        const items = body.fromQuote.map((x, position) => {
          const l = lines.find((r) => r.i.id === x.quotationItemId)!;
          // What the firm pays: the catalogue purchase rate when known, else the quoted rate less the usual 25% margin
          // (the same estimate the budget uses), flagged in the PO's notes so the buyer confirms it with the vendor.
          const rate = l.purchaseRate !== null ? Number(l.purchaseRate) : Math.round(Number(l.i.rate) * 0.75);
          if (l.purchaseRate === null) estimated.push(l.i.description);
          const item = { description: l.i.brand && !l.i.description.includes(l.i.brand) ? `${l.i.description}, ${l.i.brand}` : l.i.description, hsnSac: l.i.hsnSac, unit: l.i.unit, quantity: x.quantity, rate, discountPercent: 0, gstRate: Number(l.i.gstRate), quotationItemId: l.i.id };
          return { ...item, orderId: row!.id, position, amount: lineAmount(item) };
        });
        await tx.insert(purchaseOrderItem).values(items);
        const totals = quoteTotals(items, ctx.workspace.state, row!.vendorState);
        const { interState: _i, taxBreakup: _b, docDiscount: _d, adjustment: _a, ...stored } = totals;
        const first = lines.find((r) => r.i.id === body.fromQuote![0]!.quotationItemId)!;
        const notes = estimated.length ? [row!.notes, `Estimated at the quoted rate less 25% (no purchase rate in the catalogue): ${estimated.join('; ')}. Confirm with the vendor.`].filter(Boolean).join('\n') : row!.notes;
        await tx.update(purchaseOrder).set({ ...stored, notes, costCode: costHeadFor(first.category, first.i.section, first.i.description) }).where(eq(purchaseOrder.id, row!.id));
      }
      return row!;
    });
    return reply.code(201).send({ order: created });
  });

  app.get<{ Params: { id: string } }>('/api/purchase-orders/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.view');
    const o = await loadOrder(ctx, request.params.id);
    const photos = await db.select({ id: projectPhoto.id, receiptId: projectPhoto.receiptId }).from(projectPhoto).where(sql`${projectPhoto.receiptId} in (select id from purchase_receipt where order_id = ${o.id})`);
    const [items, receipts, [proj]] = await Promise.all([
      db.select().from(purchaseOrderItem).where(eq(purchaseOrderItem.orderId, o.id)).orderBy(asc(purchaseOrderItem.position)),
      db
        .select({ r: purchaseReceipt, byName: user.name })
        .from(purchaseReceipt)
        .leftJoin(user, eq(user.id, purchaseReceipt.createdBy))
        .where(eq(purchaseReceipt.orderId, o.id))
        .orderBy(desc(purchaseReceipt.receivedOn)),
      o.projectId ? db.select({ id: project.id, name: project.name, number: project.number }).from(project).where(eq(project.id, o.projectId)) : Promise.resolve([]),
    ]);
    // Rates are cost prices: roles without "See cost prices" get quantities only (enough to receive goods).
    const seeCosts = ctx.permissions.has('costs.view');
    const money = ['subtotal', 'discountTotal', 'taxable', 'cgst', 'sgst', 'igst', 'roundOff', 'total'] as const;
    return {
      order: seeCosts ? o : { ...o, ...Object.fromEntries(money.map((k) => [k, null])) },
      items: seeCosts ? items : items.map((i) => ({ ...i, rate: null, amount: null, discountPercent: null })),
      receipts: receipts.map(({ r, byName }) => ({ ...r, byName, photos: photos.filter((ph) => ph.receiptId === r.id).map((ph) => ph.id) })),
      project: proj ?? null,
      firm: firmDetails(ctx.workspace),
      interState: Boolean(ctx.workspace.state && o.vendorState && ctx.workspace.state !== o.vendorState),
      seeCosts,
    };
  });

  /** Save a draft (header and lines). Once sent, only goods received can be recorded. */
  app.put<{ Params: { id: string } }>('/api/purchase-orders/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.edit');
    const o = await loadOrder(ctx, request.params.id);
    if (o.status !== 'draft') throw badRequest('Only a draft can be changed. Cancel it and make a new order if needed.');
    if (!ctx.permissions.has('costs.view')) throw badRequest('Ask someone who can see cost prices to prepare the order.');
    const body = orderBody.parse(request.body);
    if (body.expectedDate && body.expectedDate < body.orderDate) throw badRequest('Expected delivery must be on or after the order date.');
    await checkLinks(ctx, body);
    const { items, ...header } = body;
    // A vendor typed on the order is saved to Contacts (Zoho adds the vendor), so the next order can pick them.
    if (!header.vendorId && header.vendorName && header.vendorName.trim().toLowerCase() !== 'vendor') {
      header.vendorId = await vendorContact(ctx, { name: header.vendorName.trim(), phone: header.vendorPhone ?? null, gstin: header.vendorGstin ?? null, state: header.vendorState ?? null });
    }
    const totals = quoteTotals(items, ctx.workspace.state, header.vendorState ?? null);
    const { interState: _i, taxBreakup: _b, docDiscount: _d, adjustment: _a, ...stored } = totals;
    await db.transaction(async (tx) => {
      await tx.update(purchaseOrder).set({ ...header, ...stored }).where(eq(purchaseOrder.id, o.id));
      await tx.delete(purchaseOrderItem).where(eq(purchaseOrderItem.orderId, o.id));
      if (items.length) {
        await tx.insert(purchaseOrderItem).values(items.map(({ id: _id, ...i }, position) => ({ ...i, orderId: o.id, position, amount: lineAmount(i) })));
      }
    });
    return { totals };
  });

  app.post<{ Params: { id: string } }>('/api/purchase-orders/:id/status', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.edit');
    const o = await loadOrder(ctx, request.params.id);
    const { status } = z.object({ status: z.enum(['sent', 'cancelled']) }).parse(request.body);
    // Sending and cancelling a vendor order are purchase decisions, for people who can see its prices.
    if (!ctx.permissions.has('costs.view')) throw forbidden('Only people who can see prices can send or cancel a vendor order.');
    if (status === 'sent') {
      if (o.status !== 'draft') throw badRequest('This order has already been sent.');
      const [count] = await db.select({ n: sql<number>`count(*)::int` }).from(purchaseOrderItem).where(eq(purchaseOrderItem.orderId, o.id));
      if (!count?.n || o.total <= 0) throw badRequest('Add items with rates before sending the order.');
    }
    if (status === 'cancelled' && o.status === 'received') throw badRequest('A fully received order cannot be cancelled.');
    const [row] = await db
      .update(purchaseOrder)
      .set({ status, ...(status === 'sent' ? { sentAt: now() } : {}) })
      .where(eq(purchaseOrder.id, o.id))
      .returning();
    return { order: row };
  });

  /** Record a delivery on site. Quantities cannot exceed what is still due on each line. */
  app.post<{ Params: { id: string } }>('/api/purchase-orders/:id/receipts', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.edit');
    const o = await loadOrder(ctx, request.params.id);
    if (o.status !== 'sent' && o.status !== 'partly_received') throw badRequest('Send the order before recording deliveries.');
    const body = z
      .object({
        receivedOn: z.iso.date(),
        challanNumber: text(60),
        notes: text(1000),
        lines: z.array(z.object({ itemId: z.uuid(), quantity: z.number().min(0), rejected: z.number().min(0).default(0) })).min(1),
      })
      .parse(request.body);
    if (body.receivedOn > istToday()) throw badRequest('A delivery cannot be in the future.');
    const items = await db.select().from(purchaseOrderItem).where(eq(purchaseOrderItem.orderId, o.id));
    const lines = body.lines.filter((l) => l.quantity > 0 || l.rejected > 0);
    if (!lines.length) throw badRequest('Enter the quantity received for at least one item.');
    for (const l of lines) {
      const item = items.find((i) => i.id === l.itemId);
      if (!item) throw badRequest('That item is not on this order.');
      const due = Number(item.quantity) - Number(item.receivedQty);
      if (l.quantity + l.rejected > due + 1e-9) throw badRequest(`"${item.description}": only ${due} ${item.unit} still due (accepted plus rejected). If the vendor sent extra, ask the office to add it to the order first.`);
    }
    const receipt = await db.transaction(async (tx) => {
      const [r] = await tx.insert(purchaseReceipt).values({ ...body, lines, orderId: o.id, createdBy: ctx.user.id }).returning();
      for (const l of lines) {
        await tx
          .update(purchaseOrderItem)
          .set({ receivedQty: sql`${purchaseOrderItem.receivedQty} + ${l.quantity}` })
          .where(eq(purchaseOrderItem.id, l.itemId));
      }
      const after = await tx.select().from(purchaseOrderItem).where(eq(purchaseOrderItem.orderId, o.id));
      const complete = after.every((i) => Number(i.receivedQty) + 1e-9 >= Number(i.quantity));
      await tx.update(purchaseOrder).set({ status: complete ? 'received' : 'partly_received' }).where(eq(purchaseOrder.id, o.id));
      return r!;
    });
    return reply.code(201).send({ receipt });
  });

  app.delete<{ Params: { id: string } }>('/api/purchase-orders/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.delete');
    const o = await loadOrder(ctx, request.params.id);
    if (o.status !== 'draft') throw badRequest('Only drafts can be deleted. Cancel a sent order instead.');
    await db.delete(purchaseOrder).where(and(eq(purchaseOrder.id, o.id), ne(purchaseOrder.status, 'sent')));
    return reply.code(204).send();
  });
}
