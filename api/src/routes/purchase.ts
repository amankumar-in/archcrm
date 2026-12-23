import { firmAt, firmFor } from '../lib/branches.js';
// Purchase orders: what was ordered from which vendor for which project, at what rate and GST,
// and what has reached site (goods received against each line).
import { among, approvesFor, askedFor, sees } from '../lib/record-access.js';
import { and, asc, desc, eq, ilike, inArray, ne, or, sql, type SQL } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { costHeadFor } from './project-tools.js';
import { db } from '../db/client.js';
import { contact, materialRequest, project, purchaseBill, purchaseOrder, purchaseOrderItem, purchaseReceipt, projectPhoto, quotation, quotationItem, quoteLibraryItem, stockLocation, user, vendorCredit } from '../db/schema/index.js';
import { OWNER_ROLE_KEY } from '../access/default-roles.js';
import { notify } from '../lib/notify.js';
import { emailEnabled, sendMail, simpleEmail } from '../lib/mail.js';
import { env } from '../env.js';
import { randomBytes } from 'node:crypto';
import { logPurchase, ownerIds, purchaseHistory, rupees } from '../lib/purchase-log.js';
import { now } from '../lib/clock.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, forbidden, HttpError, notFound } from '../lib/errors.js';
import { normalizePhone } from '../lib/phone.js';
import { isValidGstin, stateKeys } from '../modules/india.js';
import { allGstRates, lineAmount, quoteTotals, units } from '../modules/quote-math.js';
import { firmDetails } from './quotations.js';
import { loadLocation } from '../lib/stock.js';
import { vendorUpdates } from '../lib/portal.js';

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
  // A warehouse serves every site, so what is coming to it is open to everyone who can receive goods.
  if (o.locationId || sees(ctx, o.createdBy)) return true;
  if (!o.projectId) return false;
  const [p] = await db.select({ m: project.managerId, s: project.supervisorId }).from(project).where(eq(project.id, o.projectId));
  return sees(ctx, p?.m, p?.s);
}

/** The vendor contact with this phone (or name), or a new vendor contact. */
export async function vendorContact(ctx: WorkspaceContext, v: { name: string; phone: string | null; gstin: string | null; state: string | null }) {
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

export async function loadOrder(ctx: WorkspaceContext, id: string) {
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
  rateEstimated: z.boolean().default(false),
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
  referenceNumber: text(60),
  orderDate: z.iso.date(),
  expectedDate: z.iso.date().nullish(),
  deliveryAddress: text(500),
  /** A warehouse of the firm, when it is not going to the site. */
  locationId: z.uuid().nullish(),
  costCode: text(80),
  notes: text(2000),
  terms: text(2000),
  items: z.array(itemBody).max(300),
});

async function checkLinks(ctx: WorkspaceContext, body: { projectId?: string | null; vendorId?: string | null; locationId?: string | null }) {
  if (body.locationId) await loadLocation(ctx, body.locationId, false);
  if (body.projectId) {
    const [p] = await db.select({ id: project.id }).from(project).where(and(eq(project.id, body.projectId), eq(project.workspaceId, ctx.workspace.id)));
    if (!p) throw badRequest('That project does not exist.');
  }
  if (body.vendorId) {
    const [c] = await db.select({ id: contact.id }).from(contact).where(and(eq(contact.id, body.vendorId), eq(contact.workspaceId, ctx.workspace.id)));
    if (!c) throw badRequest('That vendor does not exist.');
  }
}

/** The header and lines of an order, checked and stored: the first save of a new one and every save after. */
async function writeOrder(ctx: WorkspaceContext, o: Order, body: z.output<typeof orderBody>) {
  if (o.status === 'cancelled' || o.status === 'received' || o.status === 'pending_approval') throw badRequest('A cancelled, fully received or held order cannot be changed.');
  if (!ctx.permissions.has('costs.view')) throw badRequest('Ask someone who can see cost prices to prepare the order.');
  // A sent order can be corrected (Zoho's Edit), but no line can go below what has already arrived or been billed.
  const before = o.status === 'draft' ? [] : await db.select().from(purchaseOrderItem).where(eq(purchaseOrderItem.orderId, o.id));
  for (const old of before) {
    const done = Math.max(Number(old.receivedQty), Number(old.billedQty));
    if (done <= 0) continue;
    const kept = body.items.find((i) => i.id === old.id);
    if (!kept) throw badRequest(`"${old.description}" has deliveries or bills against it and cannot be removed.`);
    if (kept.quantity + 1e-9 < done) throw badRequest(`"${old.description}": ${done} ${old.unit} already arrived or billed, so the quantity cannot go below that.`);
  }
  if (body.expectedDate && body.expectedDate < body.orderDate) throw badRequest('Expected delivery must be on or after the order date.');
  await checkLinks(ctx, body);
  // Stock already received is counted where the order was delivered, so that stays put.
  if (body.locationId !== undefined && (body.locationId ?? null) !== o.locationId && before.some((i) => Number(i.receivedQty) > 0)) throw badRequest('Material has already been received on this order, so where it is delivered cannot change. Send the stock across instead.');
  const { items, ...header } = body;
  // A vendor typed on the order is saved to Contacts (Zoho adds the vendor), so the next order can pick them.
  if (!header.vendorId && header.vendorName && header.vendorName.trim().toLowerCase() !== 'vendor') {
    header.vendorId = await vendorContact(ctx, { name: header.vendorName.trim(), phone: header.vendorPhone ?? null, gstin: header.vendorGstin ?? null, state: header.vendorState ?? null });
  }
  const totals = quoteTotals(items, (await firmAt(ctx.workspace, o.branchId)).state, header.vendorState ?? null);
  const { interState: _i, taxBreakup: _b, docDiscount: _d, adjustment: _a, shipping: _s, ...stored } = totals;
  await db.transaction(async (tx) => {
    await tx.update(purchaseOrder).set({ ...header, ...stored }).where(eq(purchaseOrder.id, o.id));
    if (o.status === 'draft') {
      await tx.delete(purchaseOrderItem).where(eq(purchaseOrderItem.orderId, o.id));
      if (items.length) await tx.insert(purchaseOrderItem).values(items.map(({ id: _id, ...i }, position) => ({ ...i, orderId: o.id, position, amount: lineAmount(i) })));
    } else {
      // Keep line ids (deliveries and bills point at them): update kept lines, add new ones, drop removed ones.
      const keep = new Set(items.map((i) => i.id).filter(Boolean));
      for (const old of before) if (!keep.has(old.id)) await tx.delete(purchaseOrderItem).where(eq(purchaseOrderItem.id, old.id));
      for (const [position, { id, ...i }] of items.entries()) {
        if (id && before.some((b) => b.id === id)) await tx.update(purchaseOrderItem).set({ ...i, position, amount: lineAmount(i) }).where(eq(purchaseOrderItem.id, id));
        else await tx.insert(purchaseOrderItem).values({ ...i, orderId: o.id, position, amount: lineAmount(i) });
      }
    }
  });
  if (o.status !== 'draft') {
    await logPurchase(ctx.workspace.id, 'order', o.id, Math.abs((o.total ?? 0) - totals.total) > 0.005 ? `Order edited after sending: total ${rupees(o.total)} → ${rupees(totals.total)}` : 'Order edited after sending', ctx.user.id);
    const after = await db.select().from(purchaseOrderItem).where(eq(purchaseOrderItem.orderId, o.id));
    const complete = after.every((i) => Number(i.receivedQty) + Number(i.cancelledQty) + 1e-9 >= Number(i.quantity));
    const any = after.some((i) => Number(i.receivedQty) > 0);
    await db.update(purchaseOrder).set({ status: complete && any ? 'received' : any ? 'partly_received' : 'sent' }).where(eq(purchaseOrder.id, o.id));
  }
  return { totals };
}

export async function purchaseRoutes(app: FastifyInstance) {
  app.get('/api/purchase-orders', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.view');
    const q = z.object({ q: z.string().trim().max(100).optional(), status: z.string().optional(), projectId: z.uuid().optional(), vendorId: z.uuid().optional() }).parse(request.query);
    const filters: (SQL | undefined)[] = [eq(purchaseOrder.workspaceId, ctx.workspace.id)];
    const mine = among(ctx, purchaseOrder.createdBy, project.managerId, project.supervisorId);
    if (mine) filters.push(or(mine, sql`${purchaseOrder.locationId} is not null`));
    // Zoho's views: by order status, and by how much has been billed (Billed / Partially Billed).
    const billedSql = sql`(select case when coalesce(sum(i.billed_qty), 0) <= 0 then 'unbilled' when sum(i.billed_qty) + 0.0005 >= sum(i.quantity - i.cancelled_qty) then 'billed' else 'partly' end from purchase_order_item i where i.order_id = "purchase_order"."id")`;
    // Open means sent and still to arrive; drafts have their own view (Zoho keeps them apart).
    if (q.status === 'open') filters.push(sql`${purchaseOrder.status} in ('sent','partly_received')`);
    // Still to bill (offered when a bill is entered for the vendor): sent or received, not fully billed.
    else if (q.status === 'to_bill') filters.push(sql`${purchaseOrder.status} in ('sent','partly_received','received') and ${billedSql} <> 'billed'`);
    else if (q.status === 'billed') filters.push(sql`${billedSql} = 'billed' and ${purchaseOrder.status} <> 'cancelled'`);
    else if (q.status === 'partly_billed') filters.push(sql`${billedSql} = 'partly' and ${purchaseOrder.status} <> 'cancelled'`);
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
        branchId: purchaseOrder.branchId,
        number: purchaseOrder.number,
        vendorName: purchaseOrder.vendorName,
        projectId: purchaseOrder.projectId,
        projectName: project.name,
        status: purchaseOrder.status,
        orderDate: purchaseOrder.orderDate,
        expectedDate: purchaseOrder.expectedDate,
        vendorDeliveryDate: purchaseOrder.vendorDeliveryDate,
        declinedAt: purchaseOrder.declinedAt,
        percent: sql<number | null>`(select u.percent from vendor_update u where u.order_id = "purchase_order"."id" order by u.created_at desc limit 1)`,
        referenceNumber: purchaseOrder.referenceNumber,
        // What is on it, so an order can be recognised without opening it: the first line, and how many more.
        itemSummary: sql<string | null>`(select (array_agg(i.description order by i.position))[1] || case when count(*) > 1 then ' +' || (count(*) - 1) else '' end from purchase_order_item i where i.order_id = "purchase_order"."id")`,
        billedStatus: sql<'unbilled' | 'partly' | 'billed'>`(select case when coalesce(sum(i.billed_qty), 0) <= 0 then 'unbilled' when sum(i.billed_qty) + 0.0005 >= sum(i.quantity - i.cancelled_qty) then 'billed' else 'partly' end from purchase_order_item i where i.order_id = "purchase_order"."id")`,
        total: purchaseOrder.total,
        taxable: purchaseOrder.taxable,
        // What has arrived, at the order's rates before GST.
        receivedValue: sql<number>`(select coalesce(sum(i.received_qty * i.rate), 0)::float8 from purchase_order_item i where i.order_id = "purchase_order"."id")`,
      })
      .from(purchaseOrder)
      .leftJoin(project, eq(project.id, purchaseOrder.projectId))
      .where(and(...filters))
      .orderBy(desc(purchaseOrder.number))
      .limit(300);
    // Rates and totals are cost prices: only roles that may see costs get them.
    const seeCosts = ctx.permissions.has('costs.view');
    const committed = rows.filter((r) => r.status !== 'cancelled' && r.status !== 'draft').reduce((s, r) => s + r.taxable, 0);
    const received = rows.filter((r) => r.status !== 'cancelled' && r.status !== 'draft').reduce((n, r) => n + Number(r.receivedValue), 0);
    return {
      orders: rows.map((r) => (seeCosts ? r : { ...r, total: null, taxable: null, receivedValue: null })),
      committed: seeCosts ? Math.round(committed) : null,
      received: seeCosts ? Math.round(received) : null,
    };
  });

  /** What a new order starts with. Nothing is stored and no number is used until it is first saved. */
  app.get('/api/purchase-orders/new', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.create');
    if (!ctx.permissions.has('costs.view')) throw forbidden('Purchase orders are raised by people who can see cost prices. Ask for the material from the project instead.');
    const q = z.object({ projectId: z.uuid().optional(), vendorId: z.uuid().optional() }).parse(request.query);
    await checkLinks(ctx, q);
    const [p] = q.projectId ? await db.select().from(project).where(eq(project.id, q.projectId)) : [];
    const [v] = q.vendorId ? await db.select().from(contact).where(eq(contact.id, q.vendorId)) : [];
    const at = await firmFor(ctx, q.projectId);
    const vendorState = v?.state ?? at.state;
    return {
      order: {
        id: '', number: 0, status: 'draft', projectId: q.projectId ?? null, vendorId: q.vendorId ?? null, vendorName: v ? (v.company ?? v.name) : '',
        vendorGstin: v?.gstin ?? null, vendorPhone: v?.phone ?? null, vendorState, orderDate: istToday(), expectedDate: null,
        deliveryAddress: p?.siteAddress ?? null, locationId: null, notes: null, terms: defaultPoTerms,
        subtotal: 0, discountTotal: 0, taxable: 0, cgst: 0, sgst: 0, igst: 0, roundOff: 0, total: 0,
      },
      items: [], receipts: [], updates: [], bills: [], advances: [], history: [], location: null,
      project: p ? { id: p.id, name: p.name, number: p.number } : null,
      firm: firmDetails(at),
      interState: Boolean(at.state && vendorState && at.state !== vendorState),
      seeCosts: true,
      vendorEmail: v?.email ?? null,
      approval: { limit: ctx.workspace.poApprovalLimit, approvedByName: null, canApprove: approvesFor(ctx, ctx.user.id, 'purchase.edit') },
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
        /** Order an approved material request from site: its items become the order's lines, priced by the buyer. */
        fromRequest: z.uuid().optional(),
        /** Deliver to a warehouse, with these lines to order (what is below its minimum). */
        locationId: z.uuid().optional(),
        items: z.array(z.object({ description: z.string().trim().min(1).max(500), unit: z.enum(units.map((u) => u.key) as [string, ...string[]]), quantity: z.number().positive().max(10_000_000) })).max(300).optional(),
        /** A new vendor typed in the picker ("Add vendor"): saved to Contacts and used on the order. */
        newVendor: z.object({ name: z.string().trim().min(1, 'Enter the vendor name.').max(160), phone: z.string().trim().max(20).nullish() }).optional(),
        /** The first save of an order typed on the new-order page. */
        draft: orderBody.optional(),
      })
      .parse(request.body ?? {});
    if (body.newVendor) body.vendorId = await vendorContact(ctx, { name: body.newVendor.name, phone: body.newVendor.phone ? normalizePhone(body.newVendor.phone) : null, gstin: null, state: null });
    // An order from the BOQ needs its vendor: never a "Vendor" order at ₹0.
    if (body.fromQuote?.length && !body.vendorId) throw badRequest('Choose the vendor for this order.');
    const [mr] = body.fromRequest ? await db.select().from(materialRequest).where(and(eq(materialRequest.id, body.fromRequest), eq(materialRequest.workspaceId, ctx.workspace.id))) : [];
    if (body.fromRequest) {
      if (!mr) throw notFound('Material request');
      // Ordering it is the buyer's approval: the same people may do both.
      if (mr.status !== 'approved' && mr.status !== 'requested') throw badRequest(mr.status === 'ordered' ? 'This request is already on a purchase order.' : 'This request was rejected or sent from the warehouse.');
      body.projectId = mr.projectId;
    }
    // Checked before the row is made, so a refused first save uses no number.
    if (body.draft) {
      if (body.draft.expectedDate && body.draft.expectedDate < body.draft.orderDate) throw badRequest('Expected delivery must be on or after the order date.');
      await checkLinks(ctx, body.draft);
      body.projectId = body.draft.projectId ?? undefined;
      body.vendorId = body.draft.vendorId ?? undefined;
    }
    await checkLinks(ctx, body);
    const [p] = body.projectId ? await db.select().from(project).where(eq(project.id, body.projectId)) : [];
    const [v] = body.vendorId ? await db.select().from(contact).where(eq(contact.id, body.vendorId)) : [];
    const loc = body.locationId ? await loadLocation(ctx, body.locationId) : null;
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
          vendorState: v?.state ?? (await firmFor(ctx, body.projectId)).state,
          orderDate: istToday(),
          deliveryAddress: loc ? [loc.name, loc.address].filter(Boolean).join(', ') : (p?.siteAddress ?? null),
          locationId: loc?.id ?? null,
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
          const item = { description: l.i.brand && !l.i.description.includes(l.i.brand) ? `${l.i.description}, ${l.i.brand}` : l.i.description, hsnSac: l.i.hsnSac, unit: l.i.unit, quantity: x.quantity, rate, discountPercent: 0, gstRate: v && !v.gstin ? 0 : Number(l.i.gstRate), quotationItemId: l.i.id, rateEstimated: l.purchaseRate === null };
          return { ...item, orderId: row!.id, position, amount: lineAmount(item) };
        });
        await tx.insert(purchaseOrderItem).values(items);
        const totals = quoteTotals(items, (await firmAt(ctx.workspace, row!.branchId)).state, row!.vendorState);
        const { interState: _i, taxBreakup: _b, docDiscount: _d, adjustment: _a, shipping: _s, ...stored } = totals;
        const first = lines.find((r) => r.i.id === body.fromQuote![0]!.quotationItemId)!;
        const notes = estimated.length ? [row!.notes, `Estimated at the quoted rate less 25% (no purchase rate in the catalogue): ${estimated.join('; ')}. Confirm with the vendor.`].filter(Boolean).join('\n') : row!.notes;
        await tx.update(purchaseOrder).set({ ...stored, notes, costCode: costHeadFor(first.category, first.i.section, first.i.description) }).where(eq(purchaseOrder.id, row!.id));
      }
      if (body.items?.length) await tx.insert(purchaseOrderItem).values(body.items.map((it, position) => ({ ...it, orderId: row!.id, position, rate: 0, discountPercent: 0, gstRate: v?.gstin ? 18 : 0, amount: 0, rateEstimated: true })));
      if (mr) {
        // The buyer prices each line with the vendor; the request's quantities carry over.
        await tx.insert(purchaseOrderItem).values(mr.items.map((it) => ({ ...it, quantity: Math.round((it.quantity - (it.sent ?? 0)) * 1000) / 1000 })).filter((it) => it.quantity > 0).map((it, position) => ({ orderId: row!.id, position, description: it.description, unit: it.unit, quantity: it.quantity, rate: 0, discountPercent: 0, gstRate: v?.gstin ? 18 : 0, amount: 0, rateEstimated: true })));
        await tx.update(purchaseOrder).set({ expectedDate: mr.neededBy ?? null }).where(eq(purchaseOrder.id, row!.id));
        await tx.update(materialRequest).set({ status: 'ordered', purchaseOrderId: row!.id, decidedBy: mr.decidedBy ?? ctx.user.id }).where(eq(materialRequest.id, mr.id));
      }
      return row!;
    });
    await logPurchase(ctx.workspace.id, 'order', created.id, body.fromQuote?.length ? 'Purchase order created from the quotation (BOQ)' : mr ? `Purchase order created from material request MR-${String(mr.number).padStart(4, '0')}` : 'Purchase order created', ctx.user.id);
    if (body.draft) await writeOrder(ctx, created, body.draft);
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
    const [location] = o.locationId ? await db.select({ id: stockLocation.id, name: stockLocation.name }).from(stockLocation).where(eq(stockLocation.id, o.locationId)) : [];
    const [history, bills, advances, [approver]] = await Promise.all([
      purchaseHistory('order', o.id),
      db.select({ id: purchaseBill.id, number: purchaseBill.number, vendorBillNumber: purchaseBill.vendorBillNumber, billDate: purchaseBill.billDate, status: purchaseBill.status, total: purchaseBill.total, paid: purchaseBill.paid, tdsAmount: purchaseBill.tdsAmount }).from(purchaseBill).where(eq(purchaseBill.orderId, o.id)).orderBy(asc(purchaseBill.number)),
      db
        .select({ id: vendorCredit.id, number: vendorCredit.number, date: vendorCredit.date, amount: vendorCredit.amount, mode: vendorCredit.mode, reference: vendorCredit.reference, voidedAt: vendorCredit.voidedAt, refunded: vendorCredit.refunded, used: sql<number>`coalesce((select sum(p.amount) from purchase_bill_payment p where p.credit_id = "vendor_credit"."id"), 0)::float` })
        .from(vendorCredit)
        .where(and(eq(vendorCredit.orderId, o.id), eq(vendorCredit.kind, 'advance'))),
      o.approvedBy ? db.select({ name: user.name }).from(user).where(eq(user.id, o.approvedBy)) : Promise.resolve([]),
    ]);
    const at = await firmAt(ctx.workspace, o.branchId);
    // Rates are cost prices: roles without "See cost prices" get quantities only (enough to receive goods).
    const seeCosts = ctx.permissions.has('costs.view');
    const money = ['subtotal', 'discountTotal', 'taxable', 'cgst', 'sgst', 'igst', 'roundOff', 'total'] as const;
    return {
      order: seeCosts ? o : { ...o, ...Object.fromEntries(money.map((k) => [k, null])) },
      items: seeCosts ? items : items.map((i) => ({ ...i, rate: null, amount: null, discountPercent: null })),
      receipts: receipts.map(({ r, byName }) => ({ ...r, byName, photos: photos.filter((ph) => ph.receiptId === r.id).map((ph) => ph.id) })),
      updates: await vendorUpdates(o.id),
      project: proj ?? null,
      location: location ?? null,
      firm: firmDetails(at),
      interState: Boolean(at.state && o.vendorState && at.state !== o.vendorState),
      seeCosts,
      vendorEmail: o.vendorId ? ((await db.select({ email: contact.email }).from(contact).where(eq(contact.id, o.vendorId)))[0]?.email ?? null) : null,
      history,
      bills: seeCosts ? bills : [],
      advances: seeCosts ? advances.filter((a) => !a.voidedAt) : [],
      approval: { limit: ctx.workspace.poApprovalLimit, approvedByName: approver?.name ?? null, canApprove: approvesFor(ctx, o.createdBy, 'purchase.edit') },
    };
  });

  /** Save a draft (header and lines). Once sent, only goods received can be recorded. */
  app.put<{ Params: { id: string } }>('/api/purchase-orders/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.edit');
    const o = await loadOrder(ctx, request.params.id);
    return writeOrder(ctx, o, orderBody.parse(request.body));
  });

  /** Send or cancel. An order above the firm's approval limit goes to the owners first (Zoho's Simple Approval);
   *  an owner sending it approves it on the way. */
  app.post<{ Params: { id: string } }>('/api/purchase-orders/:id/status', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.edit');
    const o = await loadOrder(ctx, request.params.id);
    const { status } = z.object({ status: z.enum(['sent', 'cancelled']) }).parse(request.body);
    // Sending and cancelling a vendor order are purchase decisions, for people who can see its prices.
    if (!ctx.permissions.has('costs.view')) throw forbidden('Only people who can see prices can send or cancel a vendor order.');
    let next: Order['status'] = status;
    const isOwner = ctx.role.key === OWNER_ROLE_KEY;
    if (status === 'sent') {
      if (o.status !== 'draft' && o.status !== 'pending_approval') throw badRequest('This order has already been sent.');
      const [count] = await db.select({ n: sql<number>`count(*)::int` }).from(purchaseOrderItem).where(eq(purchaseOrderItem.orderId, o.id));
      if (!count?.n || o.total <= 0) throw badRequest('Add items with rates before sending the order.');
      const [guess] = await db.select({ n: sql<number>`count(*)::int` }).from(purchaseOrderItem).where(and(eq(purchaseOrderItem.orderId, o.id), eq(purchaseOrderItem.rateEstimated, true)));
      if (guess?.n) throw badRequest(`${guess.n === 1 ? 'One rate is' : `${guess.n} rates are`} only an estimate. Confirm the vendor's rate on each marked line before sending.`);
      const limit = ctx.workspace.poApprovalLimit;
      if (limit !== null && o.total > limit && !o.approvedAt && !isOwner) {
        if (o.status === 'pending_approval') throw badRequest('This order is waiting for approval.');
        next = 'pending_approval';
      }
    }
    if (status === 'cancelled' && o.status === 'received') throw badRequest('A fully received order cannot be cancelled.');
    if (status === 'cancelled' && o.status === 'cancelled') throw badRequest('This order is already cancelled.');
    const approveNow = next === 'sent' && isOwner && !o.approvedAt && ctx.workspace.poApprovalLimit !== null && o.total > ctx.workspace.poApprovalLimit;
    const [row] = await db
      .update(purchaseOrder)
      .set({ status: next, ...(next === 'sent' ? { sentAt: now() } : {}), ...(approveNow ? { approvedAt: now(), approvedBy: ctx.user.id } : {}) })
      .where(eq(purchaseOrder.id, o.id))
      .returning();
    const label = `${poNumber(o.number)} ${o.vendorName}`;
    if (next === 'pending_approval') {
      await logPurchase(ctx.workspace.id, 'order', o.id, `Submitted for approval (${rupees(o.total)} is above the ${rupees(ctx.workspace.poApprovalLimit ?? 0)} limit)`, ctx.user.id);
      await notify(await askedFor(ctx, 'purchase.edit'), { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'assigned', action: `asks you to approve order ${label}, ${rupees(o.total)}`, recordType: 'purchase order', recordLabel: label, link: `/app/purchase/${o.id}` });
    } else {
      await logPurchase(ctx.workspace.id, 'order', o.id, next === 'sent' ? (approveNow ? 'Approved and sent to the vendor' : 'Sent to the vendor') : 'Order cancelled', ctx.user.id);
    }
    return { order: row };
  });

  /** An owner approves an order waiting for approval (it is then sent), or sends it back to draft with a reason. */
  app.post<{ Params: { id: string } }>('/api/purchase-orders/:id/approval', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.edit');
    const o = await loadOrder(ctx, request.params.id);
    if (!approvesFor(ctx, o.createdBy, 'purchase.edit')) throw forbidden('This order is approved by the manager of the person who made it, or an owner.');
    if (o.status !== 'pending_approval') throw badRequest('This order is not waiting for approval.');
    const body = z.object({ decision: z.enum(['approve', 'reject']), reason: text(500) }).parse(request.body);
    if (body.decision === 'reject' && !body.reason) throw badRequest('Say why, so the buyer can change the order.');
    const [row] = await db
      .update(purchaseOrder)
      .set(body.decision === 'approve' ? { status: 'sent', sentAt: now(), approvedAt: now(), approvedBy: ctx.user.id } : { status: 'draft' })
      .where(eq(purchaseOrder.id, o.id))
      .returning();
    await logPurchase(ctx.workspace.id, 'order', o.id, body.decision === 'approve' ? 'Approved and sent to the vendor' : `Sent back to draft: ${body.reason}`, ctx.user.id);
    await notify([o.createdBy], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: body.decision === 'approve' ? 'accepted' : 'rejected', action: `${body.decision === 'approve' ? 'approved' : 'sent back'} order ${poNumber(o.number)} to ${o.vendorName}`, recordType: 'purchase order', recordLabel: `${poNumber(o.number)} ${o.vendorName}`, link: `/app/purchase/${o.id}`, snippet: body.reason });
    return { order: row };
  });

  /** A new draft with the same vendor, project and lines (Zoho's Clone). */
  app.post<{ Params: { id: string } }>('/api/purchase-orders/:id/clone', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.create');
    if (!ctx.permissions.has('costs.view')) throw forbidden('Only people who can see prices can copy a vendor order.');
    const o = await loadOrder(ctx, request.params.id);
    const items = await db.select().from(purchaseOrderItem).where(eq(purchaseOrderItem.orderId, o.id)).orderBy(asc(purchaseOrderItem.position));
    const created = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`po:${ctx.workspace.id}`}))`);
      const [max] = await tx.select({ n: sql<number>`coalesce(max(${purchaseOrder.number}), 0)::int` }).from(purchaseOrder).where(eq(purchaseOrder.workspaceId, ctx.workspace.id));
      const { id: _id, number: _n, status: _s, shareToken: _t, sentAt: _sa, acknowledgedAt: _aa, acknowledgedBy: _ab, vendorDeliveryDate: _vd, declinedAt: _da, declineReason: _dr, approvedAt: _pa, approvedBy: _pb, createdAt: _c, updatedAt: _u, referenceNumber: _r, ...rest } = o;
      const [row] = await tx.insert(purchaseOrder).values({ ...rest, number: (max?.n ?? 0) + 1, status: 'draft', orderDate: istToday(), expectedDate: null, createdBy: ctx.user.id }).returning();
      if (items.length) await tx.insert(purchaseOrderItem).values(items.map(({ id: _i, orderId: _o, receivedQty: _r2, billedQty: _b, cancelledQty: _cq, ...i }) => ({ ...i, orderId: row!.id })));
      return row!;
    });
    await logPurchase(ctx.workspace.id, 'order', created.id, `Copied from ${poNumber(o.number)}`, ctx.user.id);
    return reply.code(201).send({ order: created });
  });

  /** Cancel part of what is still due on lines (Zoho's Cancel Items); an order with nothing left due is closed. */
  app.post<{ Params: { id: string } }>('/api/purchase-orders/:id/cancel-items', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.edit');
    if (!ctx.permissions.has('costs.view')) throw forbidden('Only people who can see prices can change a vendor order.');
    const o = await loadOrder(ctx, request.params.id);
    if (o.status !== 'sent' && o.status !== 'partly_received') throw badRequest('Only items on an open order can be cancelled.');
    const body = z.object({ lines: z.array(z.object({ itemId: z.uuid(), quantity: z.number().positive() })).min(1), reason: text(500) }).parse(request.body);
    const items = await db.select().from(purchaseOrderItem).where(eq(purchaseOrderItem.orderId, o.id));
    for (const l of body.lines) {
      const it = items.find((i) => i.id === l.itemId);
      if (!it) throw badRequest('That item is not on this order.');
      const due = Number(it.quantity) - Number(it.cancelledQty) - Math.max(Number(it.receivedQty), Number(it.billedQty));
      if (l.quantity > due + 1e-9) throw badRequest(`"${it.description}": only ${Math.max(0, due)} ${it.unit} can still be cancelled.`);
    }
    await db.transaction(async (tx) => {
      for (const l of body.lines) await tx.update(purchaseOrderItem).set({ cancelledQty: sql`${purchaseOrderItem.cancelledQty} + ${l.quantity}` }).where(eq(purchaseOrderItem.id, l.itemId));
      const after = await tx.select().from(purchaseOrderItem).where(eq(purchaseOrderItem.orderId, o.id));
      const complete = after.every((i) => Number(i.receivedQty) + Number(i.cancelledQty) + 1e-9 >= Number(i.quantity));
      const nothingCame = after.every((i) => Number(i.receivedQty) <= 0);
      if (complete) await tx.update(purchaseOrder).set({ status: nothingCame ? 'cancelled' : 'received' }).where(eq(purchaseOrder.id, o.id));
    });
    const what = body.lines.map((l) => { const it = items.find((i) => i.id === l.itemId)!; return `${l.quantity} ${it.unit} ${it.description}`; }).join('; ');
    await logPurchase(ctx.workspace.id, 'order', o.id, `Items cancelled: ${what}${body.reason ? ` (${body.reason})` : ''}`, ctx.user.id);
    return { ok: true };
  });

  /** Email the order to the vendor with the link to view and acknowledge it (Zoho's Send Email). */
  app.post<{ Params: { id: string } }>('/api/purchase-orders/:id/email', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.edit');
    if (!ctx.permissions.has('costs.view')) throw forbidden('Only people who can see prices can send a vendor order.');
    if (!emailEnabled()) throw new HttpError(503, 'no_email', 'Email is not set up for ArchCRM yet. Share the order on WhatsApp instead.');
    const o = await loadOrder(ctx, request.params.id);
    if (o.status === 'draft' || o.status === 'pending_approval' || o.status === 'cancelled') throw badRequest('Send the order before emailing it.');
    const body = z.object({ to: z.array(z.email()).min(1).max(10), subject: z.string().trim().min(1).max(200), message: z.string().trim().min(1).max(5000) }).parse(request.body);
    let token = o.shareToken;
    if (!token) {
      token = randomBytes(18).toString('base64url');
      await db.update(purchaseOrder).set({ shareToken: token }).where(eq(purchaseOrder.id, o.id));
    }
    const mail = simpleEmail({ greeting: `Dear ${o.vendorName},`, body: body.message, action: 'View and acknowledge the order', url: `${env.WEB_ORIGINS[0] ?? ''}/po/${token}`, footer: ctx.workspace.legalName || ctx.workspace.name });
    for (const to of body.to) await sendMail({ to, subject: body.subject, text: mail.text, html: mail.html });
    await logPurchase(ctx.workspace.id, 'order', o.id, `Emailed to ${body.to.join(', ')}`, ctx.user.id);
    return { ok: true };
  });

  /** Move the expected delivery date, with a note saying why (kept in the history). */
  app.post<{ Params: { id: string } }>('/api/purchase-orders/:id/expected-date', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.edit');
    const o = await loadOrder(ctx, request.params.id);
    if (o.status === 'cancelled' || o.status === 'received') throw badRequest('This order is closed.');
    const body = z.object({ date: z.iso.date(), note: z.string().trim().min(1, 'Add a note on why the date moved.').max(500) }).parse(request.body);
    if (body.date < o.orderDate) throw badRequest('Expected delivery must be on or after the order date.');
    await db.update(purchaseOrder).set({ expectedDate: body.date }).where(eq(purchaseOrder.id, o.id));
    await logPurchase(ctx.workspace.id, 'order', o.id, `Expected delivery set to ${body.date}: ${body.note}`, ctx.user.id);
    return { ok: true };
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
        vehicleNumber: text(20).transform((v) => (v ? v.toUpperCase().replace(/\s+/g, ' ') : null)),
        ewayBillNumber: text(20).refine((v) => !v || /^\d{12}$/.test(v.replace(/\s/g, '')), 'An e-way bill number has 12 digits.'),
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
      const due = Number(item.quantity) - Number(item.cancelledQty) - Number(item.receivedQty);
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
      const complete = after.every((i) => Number(i.receivedQty) + Number(i.cancelledQty) + 1e-9 >= Number(i.quantity));
      await tx.update(purchaseOrder).set({ status: complete ? 'received' : 'partly_received' }).where(eq(purchaseOrder.id, o.id));
      return r!;
    });
    const got = lines.map((l) => { const it = items.find((i) => i.id === l.itemId)!; return `${l.quantity} ${it.unit} ${it.description}${l.rejected ? ` (${l.rejected} rejected)` : ''}`; }).join('; ');
    await logPurchase(ctx.workspace.id, 'order', o.id, `Received ${o.locationId ? 'in the warehouse' : 'on site'}${body.challanNumber ? `, challan ${body.challanNumber}` : ''}: ${got}`, ctx.user.id);
    // The office hears it without being rung: what came, what was sent back and what is still to come.
    const left = (await db.select().from(purchaseOrderItem).where(eq(purchaseOrderItem.orderId, o.id)))
      .map((i) => ({ i, due: Math.round((Number(i.quantity) - Number(i.cancelledQty) - Number(i.receivedQty)) * 1000) / 1000 }))
      .filter((x) => x.due > 0)
      .map(({ i, due }) => `${due} ${i.unit} ${i.description}`);
    const [site] = o.projectId ? await db.select({ manager: project.managerId }).from(project).where(eq(project.id, o.projectId)) : [];
    await notify([o.createdBy, site?.manager], {
      workspaceId: ctx.workspace.id,
      actorId: ctx.user.id,
      kind: 'assigned',
      action: `recorded ${left.length ? 'a short' : 'the full'} delivery from ${o.vendorName} on order ${poNumber(o.number)}`,
      recordType: 'purchase order',
      recordLabel: `${poNumber(o.number)} ${o.vendorName}`,
      link: `/app/purchase/${o.id}`,
      snippet: [left.length ? `Still to come: ${left.join('; ')}` : `Received: ${got}`, body.notes].filter(Boolean).join('. '),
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
