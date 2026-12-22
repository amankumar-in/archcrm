import { firmAt, firmFor } from '../lib/branches.js';
// Vendor bills and payments made (Zoho Books Bills and Payments Made): convert a purchase order into the
// vendor's bill for what was received, pay it in parts with TDS, and see what is owed to whom.
import { randomBytes, randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import multipart from '@fastify/multipart';
import { and, asc, desc, eq, ilike, or, sql, type SQL } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { contact, project, purchaseBill, vendorBillUpload, purchaseBillItem, purchaseBillPayment, purchaseOrder, purchaseOrderItem, user, vendorCredit, vendorProfile, workspace } from '../db/schema/index.js';
import { logPurchase, nextPaymentMadeNumber, purchaseHistory, rupees } from '../lib/purchase-log.js';
import { emailEnabled, sendMail } from '../lib/mail.js';
import { billFigures, payables } from '../lib/figures.js';
import { addCredit, creditNumber, openCredits, paidThroughOptions } from '../lib/purchase-credits.js';
import { isValidGstin, stateKeys } from '../modules/india.js';
import { costCodes } from './project-tools.js';
import { vendorContact } from './purchase.js';
import { now } from '../lib/clock.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, forbidden, HttpError, notFound } from '../lib/errors.js';
import { brand, vendorUpdates } from '../lib/portal.js';
import { notify } from '../lib/notify.js';
import { rateLimit } from './public.js';
import { filePath } from './media.js';
import { allGstRates, lineAmount, quoteTotals, units } from '../modules/quote-math.js';
import { paymentModes } from './projects.js';
import { firmDetails } from './quotations.js';

export const billNumber = (n: number) => `BILL-${String(n).padStart(4, '0')}`;
const istToday = () => new Date(now().getTime() + 330 * 60_000).toISOString().slice(0, 10);
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const r2 = (n: number) => Math.round(n * 100) / 100;
const text = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null);

function money(ctx: WorkspaceContext) {
  if (!ctx.permissions.has('costs.view')) throw forbidden('Vendor bills are for people who can see cost prices.');
}

export async function loadBill(ctx: WorkspaceContext, id: string) {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) throw notFound('Bill');
  const [row] = await db.select().from(purchaseBill).where(and(eq(purchaseBill.id, parsed.data), eq(purchaseBill.workspaceId, ctx.workspace.id)));
  if (!row) throw notFound('Bill');
  return row;
}

/** Recompute paid and status from the payments on a bill. */
export async function settle(billId: string) {
  const [b] = await db.select().from(purchaseBill).where(eq(purchaseBill.id, billId));
  if (!b || b.status === 'void') return b;
  const [p] = await db.select({ sum: sql<number>`coalesce(sum(${purchaseBillPayment.amount} + ${purchaseBillPayment.tds}), 0)::float` }).from(purchaseBillPayment).where(eq(purchaseBillPayment.billId, billId));
  const paid = r2(Number(p?.sum ?? 0));
  // TDS deducted on the bill is paid to the government, not the vendor: the vendor is owed the total less it.
  const status = paid <= 0 ? 'open' : paid + b.tdsAmount + 0.5 >= b.total ? 'paid' : 'partially_paid';
  const [row] = await db.update(purchaseBill).set({ paid, status }).where(eq(purchaseBill.id, billId)).returning();
  return row;
}

/** Billed quantity on each order line, from every bill that is not void. */
async function syncBilled(orderId: string) {
  await db.execute(sql`
    update purchase_order_item i set billed_qty = coalesce((
      select sum(bi.quantity) from purchase_bill_item bi join purchase_bill b on b.id = bi.bill_id
      where bi.order_item_id = i.id and b.status <> 'void'), 0)
    where i.order_id = ${orderId}`);
}

const itemBody = z.object({
  orderItemId: z.uuid().nullish().transform((v) => v || null),
  description: z.string().trim().min(1, 'Describe the item.').max(500),
  hsnSac: text(10),
  unit: z.enum(units.map((u) => u.key) as [string, ...string[]]),
  quantity: z.number().positive('Quantity must be more than 0.').max(10_000_000),
  rate: z.number().min(0).max(1_000_000_000),
  discountPercent: z.number().min(0).max(100).default(0),
  gstRate: z.number().refine((v) => (allGstRates as readonly number[]).includes(v), 'Choose a valid GST rate.'),
  itcEligible: z.boolean().default(true),
  costCode: z.enum(costCodes).nullish().transform((v) => v ?? null),
});
const billBody = z.object({
  vendorBillNumber: text(40),
  vendorName: z.string().trim().min(1, 'Enter the vendor.').max(160),
  vendorGstin: text(15)
    .transform((v) => (v ? v.toUpperCase() : null))
    .refine((v) => !v || isValidGstin(v), 'Enter a valid GSTIN for the vendor.'),
  /** Source of supply: the vendor's state decides CGST + SGST or IGST. */
  vendorState: z.enum(stateKeys).nullish().transform((v) => v ?? null),
  billDate: z.iso.date(),
  paymentTermsDays: z.number().int().min(0).max(365).nullish().transform((v) => v ?? null),
  dueDate: z.iso.date().nullish(),
  costCode: text(80),
  reverseCharge: z.boolean().default(false),
  tdsSection: text(40),
  tdsRate: z.number().min(0).max(30).nullish().transform((v) => v ?? null),
  /** Set to change the TDS worked out from the rate (Zoho's pencil on the TDS amount). */
  tdsAmount: z.number().min(0).nullish(),
  notes: text(2000),
  items: z.array(itemBody).min(1, 'Add at least one line.').max(300),
});
type BillBody = z.infer<typeof billBody>;

/** Due date from payment terms (Net 15 → 15 days after the bill date) unless one was typed. */
function dueFor(h: { billDate: string; paymentTermsDays: number | null; dueDate?: string | null }) {
  if (h.paymentTermsDays !== null) return addDays(h.billDate, h.paymentTermsDays);
  return h.dueDate ?? null;
}

/** Totals for a bill, and the TDS on its value before GST (how TDS is worked out when GST is shown separately). */
function billTotals(items: BillBody['items'], firmState: string | null, vendorState: string | null, h: Pick<BillBody, 'tdsRate' | 'tdsAmount'>) {
  const totals = quoteTotals(items, firmState, vendorState);
  const { interState: _i, taxBreakup: _b, docDiscount: _d, adjustment: _a, shipping: _s, ...stored } = totals;
  const tdsAmount = h.tdsAmount !== null && h.tdsAmount !== undefined ? r2(h.tdsAmount) : h.tdsRate ? Math.round((stored.taxable * h.tdsRate) / 100) : 0;
  if (tdsAmount > stored.total) throw badRequest('TDS cannot be more than the bill.');
  return { totals, stored: { ...stored, tdsAmount } };
}

/** What the firm usually agrees with this vendor: payment terms and the TDS to deduct. */
async function vendorTerms(vendorId: string | null) {
  if (!vendorId) return null;
  const [v] = await db.select().from(vendorProfile).where(eq(vendorProfile.contactId, vendorId));
  return v ?? null;
}

/** Days past due (0 when not overdue), and for MSME vendors the days left of the 45 the law allows. */
function ageing(b: { status: string; dueDate: string | null; billDate: string; total: number; paid: number; tdsAmount: number }, msme: boolean, today: string) {
  const open = b.status === 'open' || b.status === 'partially_paid';
  const days = (a: string, z2: string) => Math.round((Date.parse(`${z2}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
  return {
    balance: open ? r2(b.total - b.tdsAmount - b.paid) : 0,
    overdueDays: open && b.dueDate && b.dueDate < today ? days(b.dueDate, today) : 0,
    msmeDaysLeft: open && msme ? 45 - days(b.billDate, today) : null,
  };
}

const ATTACH_MAX = 20 * 1024 * 1024;
const attachTypes: Record<string, string> = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic' };

/** Advances paid against an order go towards its new bill. */
async function applyAdvances(ctx: WorkspaceContext, bill: typeof purchaseBill.$inferSelect, orderId: string) {
  const advances = await openCredits(ctx.workspace.id, { orderId, kind: 'advance' });
  let due = r2(bill.total - bill.tdsAmount);
  for (const a of advances) {
    if (due <= 0) break;
    const use = r2(Math.min(a.balance, due));
    await db.insert(purchaseBillPayment).values({ billId: bill.id, amount: use, tds: 0, paidOn: bill.billDate, mode: 'advance', creditId: a.id, reference: `Advance ${creditNumber(a.number)}`, createdBy: ctx.user.id });
    due = r2(due - use);
    await logPurchase(ctx.workspace.id, 'bill', bill.id, `${rupees(use)} of advance ${creditNumber(a.number)} applied`, ctx.user.id);
  }
  if (advances.length) await settle(bill.id);
}

/** A vendor's invoice is entered once: the same number from the same vendor again is the same paper. */
async function notEnteredTwice(workspaceId: string, vendorId: string | null, vendorBillNumber: string | null, billId?: string) {
  if (!vendorId || !vendorBillNumber) return;
  const [same] = await db
    .select({ number: purchaseBill.number })
    .from(purchaseBill)
    .where(and(eq(purchaseBill.workspaceId, workspaceId), eq(purchaseBill.vendorId, vendorId), sql`lower(${purchaseBill.vendorBillNumber}) = ${vendorBillNumber.toLowerCase()}`, sql`${purchaseBill.status} <> 'void'`, billId ? sql`${purchaseBill.id} <> ${billId}` : undefined))
    .limit(1);
  if (same) throw badRequest(`${billNumber(same.number)} already has this vendor's bill ${vendorBillNumber}.`);
}

/** Convert to bill: the received (or else ordered) quantities not yet billed, at the order's rates. The vendor's
 *  usual terms and TDS apply, and advances paid against the order are used up first (Zoho: apply advance to bill).
 *  A bill the vendor sent from their link brings its number, date and file. */
export async function billFromOrder(ctx: WorkspaceContext, orderId: string, opts: { billDate?: string; vendorBillNumber?: string; attachment?: { attachmentKey: string; attachmentName: string; attachmentType: string; attachmentSize: number | null } } = {}) {
    const [o] = await db.select().from(purchaseOrder).where(and(eq(purchaseOrder.id, orderId), eq(purchaseOrder.workspaceId, ctx.workspace.id)));
    if (!o) throw notFound('Purchase order');
    if (o.status === 'draft' || o.status === 'pending_approval' || o.status === 'cancelled') throw badRequest('Send the order before billing it.');
    const lines = await db.select().from(purchaseOrderItem).where(eq(purchaseOrderItem.orderId, o.id)).orderBy(asc(purchaseOrderItem.position));
    const anyReceived = lines.some((l) => Number(l.receivedQty) > 0);
    const items = lines
      .map((l) => ({ l, qty: r2((anyReceived ? Number(l.receivedQty) : Number(l.quantity) - Number(l.cancelledQty)) - Number(l.billedQty)) }))
      .filter((x) => x.qty > 0)
      .map(({ l, qty }) => ({ orderItemId: l.id, description: l.description, hsnSac: l.hsnSac, unit: l.unit, quantity: qty, rate: l.rate, discountPercent: Number(l.discountPercent), gstRate: Number(l.gstRate), itcEligible: true, costCode: (costCodes as readonly string[]).includes(o.costCode ?? '') ? (o.costCode as (typeof costCodes)[number]) : null }));
    if (!items.length) throw badRequest('Everything on this order has already been billed.');
    const terms = await vendorTerms(o.vendorId);
    const { stored } = billTotals(items, (await firmAt(ctx.workspace, o.branchId)).state, o.vendorState, { tdsRate: terms?.tdsRate ?? null, tdsAmount: null });
    const date = opts.billDate ?? istToday();
    const termsDays = terms?.paymentTermsDays ?? 15;
    const created = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`bill:${ctx.workspace.id}`}))`);
      const [max] = await tx.select({ n: sql<number>`coalesce(max(${purchaseBill.number}), 0)::int` }).from(purchaseBill).where(eq(purchaseBill.workspaceId, ctx.workspace.id));
      const [b] = await tx
        .insert(purchaseBill)
        .values({ workspaceId: ctx.workspace.id, number: (max?.n ?? 0) + 1, orderId: o.id, projectId: o.projectId, vendorId: o.vendorId, vendorName: o.vendorName, vendorGstin: o.vendorGstin, vendorState: o.vendorState, costCode: o.costCode, billDate: date, vendorBillNumber: opts.vendorBillNumber ?? null, ...(opts.attachment ?? {}), paymentTermsDays: termsDays, dueDate: addDays(date, termsDays), tdsSection: terms?.tdsSection ?? null, tdsRate: terms?.tdsRate ?? null, reverseCharge: terms?.gstTreatment === 'unregistered', ...stored, createdBy: ctx.user.id })
        .returning();
      await tx.insert(purchaseBillItem).values(items.map((i, position) => ({ ...i, billId: b!.id, position, amount: lineAmount(i) })));
      return b!;
    });
    await syncBilled(o.id);
    await logPurchase(ctx.workspace.id, 'bill', created.id, `Bill created from ${`PO-${String(o.number).padStart(4, '0')}`}`, ctx.user.id);
    await logPurchase(ctx.workspace.id, 'order', o.id, `Converted to ${billNumber(created.number)}`, ctx.user.id);
    await applyAdvances(ctx, created, o.id);
    return created;
}

/** Records a bill from a vendor. Used by the bill form and by commission owed to a referrer. */
export async function createBill(ctx: WorkspaceContext, raw: unknown, extra: { vendorId?: string | null; projectId?: string | null; orderId?: string | null }) {
  const body = billBody.parse(raw);
  // Billed against an order: its vendor and project, and each line tied to the line it bills.
  let order: typeof purchaseOrder.$inferSelect | undefined;
  let orderLines = new Set<string>();
  if (extra.orderId) {
    [order] = await db.select().from(purchaseOrder).where(and(eq(purchaseOrder.id, extra.orderId), eq(purchaseOrder.workspaceId, ctx.workspace.id)));
    if (!order) throw badRequest('That purchase order does not exist.');
    if (order.status === 'draft' || order.status === 'pending_approval' || order.status === 'cancelled') throw badRequest('Send the order before billing it.');
    extra.vendorId = order.vendorId ?? extra.vendorId;
    extra.projectId = extra.projectId ?? order.projectId;
    orderLines = new Set((await db.select({ id: purchaseOrderItem.id }).from(purchaseOrderItem).where(eq(purchaseOrderItem.orderId, order.id))).map((l) => l.id));
  }
  if (extra.vendorId) {
    const [c] = await db.select({ id: contact.id }).from(contact).where(and(eq(contact.id, extra.vendorId), eq(contact.workspaceId, ctx.workspace.id)));
    if (!c) throw badRequest('That vendor does not exist.');
  }
  if (extra.projectId) {
    const [pr] = await db.select({ id: project.id }).from(project).where(and(eq(project.id, extra.projectId), eq(project.workspaceId, ctx.workspace.id)));
    if (!pr) throw badRequest('That project does not exist.');
  }
  // A bill typed with a vendor name still hangs off a vendor record (Zoho adds the vendor), so lists and statements add up.
  if (!extra.vendorId && body.vendorName.trim()) extra.vendorId = await vendorContact(ctx, { name: body.vendorName.trim(), phone: null, gstin: body.vendorGstin ?? null, state: body.vendorState ?? null });
  const terms = await vendorTerms(extra.vendorId ?? null);
  const header = { ...body, paymentTermsDays: body.paymentTermsDays ?? (body.dueDate ? null : (terms?.paymentTermsDays ?? null)), tdsSection: body.tdsSection ?? terms?.tdsSection ?? null, tdsRate: body.tdsRate ?? terms?.tdsRate ?? null };
  const dueDate = dueFor(header);
  if (dueDate && dueDate < header.billDate) throw badRequest('The due date must be on or after the bill date.');
  await notEnteredTwice(ctx.workspace.id, extra.vendorId ?? null, header.vendorBillNumber);
  const { items, tdsAmount: _t, ...fields } = header;
  const { totals, stored } = billTotals(items, order ? (await firmAt(ctx.workspace, order.branchId)).state : (await firmFor(ctx, extra.projectId)).state, header.vendorState, header);
  const created = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`bill:${ctx.workspace.id}`}))`);
    const [max] = await tx.select({ n: sql<number>`coalesce(max(${purchaseBill.number}), 0)::int` }).from(purchaseBill).where(eq(purchaseBill.workspaceId, ctx.workspace.id));
    const [b] = await tx
      .insert(purchaseBill)
      .values({ ...fields, dueDate, workspaceId: ctx.workspace.id, number: (max?.n ?? 0) + 1, orderId: order?.id ?? null, vendorId: extra.vendorId ?? null, projectId: extra.projectId ?? null, costCode: fields.costCode ?? items.find((i) => i.costCode)?.costCode ?? null, ...stored, createdBy: ctx.user.id })
      .returning();
    await tx.insert(purchaseBillItem).values(items.map((i, position) => ({ ...i, orderItemId: i.orderItemId && orderLines.has(i.orderItemId) ? i.orderItemId : null, billId: b!.id, position, amount: lineAmount(i) })));
    return b!;
  });
  await logPurchase(ctx.workspace.id, 'bill', created.id, `Bill created for ${rupees(totals.total)}`, ctx.user.id);
  if (order) {
    await syncBilled(order.id);
    await logPurchase(ctx.workspace.id, 'order', order.id, `Billed as ${billNumber(created.number)}`, ctx.user.id);
    await applyAdvances(ctx, created, order.id);
  }
  return created;
}

export async function purchaseBillRoutes(app: FastifyInstance) {
  await app.register(multipart, { limits: { fileSize: ATTACH_MAX, files: 1, fields: 2 } });

  /** The vendor's invoice (PDF or photo) on the bill, needed to claim input GST. Replaces any earlier file. */
  app.post<{ Params: { id: string } }>('/api/purchase-bills/:id/attachment', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.edit');
    money(ctx);
    const b = await loadBill(ctx, request.params.id);
    const file = await request.file();
    if (!file) throw badRequest('Choose the vendor\'s invoice.');
    const ext = attachTypes[file.mimetype];
    if (!ext) {
      file.file.resume();
      throw badRequest('Attach a PDF or a photo (JPG, PNG, WebP, HEIC).');
    }
    const key = path.join(ctx.workspace.id, 'bills', `${randomUUID()}.${ext}`);
    const target = filePath(key);
    await mkdir(path.dirname(target), { recursive: true });
    await pipeline(file.file, createWriteStream(target));
    const { size } = await stat(target);
    if (file.file.truncated || size > ATTACH_MAX) {
      await rm(target, { force: true });
      throw new HttpError(413, 'too_large', 'Files can be up to 20 MB.');
    }
    if (b.attachmentKey) await rm(filePath(b.attachmentKey), { force: true });
    await db.update(purchaseBill).set({ attachmentKey: key, attachmentName: file.filename.slice(0, 200) || `bill.${ext}`, attachmentType: file.mimetype, attachmentSize: size }).where(eq(purchaseBill.id, b.id));
    return { ok: true };
  });

  app.get<{ Params: { id: string } }>('/api/purchase-bills/:id/attachment', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.view');
    money(ctx);
    const b = await loadBill(ctx, request.params.id);
    if (!b.attachmentKey) throw notFound('Attachment');
    reply.header('Content-Type', b.attachmentType ?? 'application/octet-stream');
    reply.header('Content-Disposition', `inline; filename="${(b.attachmentName ?? 'bill').replace(/"/g, '')}"`);
    return reply.send(createReadStream(filePath(b.attachmentKey)));
  });

  /** Zoho's Bills list: views (All, Open, Overdue, Unpaid, Partially Paid, Paid, Void), sortable columns, balance due,
   *  days overdue, and for MSME vendors the days left of the 45 the law allows. */
  app.get('/api/purchase-bills', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.view');
    money(ctx);
    const q = z
      .object({
        q: z.string().trim().max(100).optional(),
        projectId: z.uuid().optional(),
        orderId: z.uuid().optional(),
        vendorId: z.uuid().optional(),
        view: z.enum(['all', 'open', 'overdue', 'unpaid', 'partially_paid', 'paid', 'void']).default('all'),
        sort: z.enum(['date', 'number', 'vendor', 'due', 'amount', 'balance']).default('date'),
        dir: z.enum(['asc', 'desc']).default('desc'),
      })
      .parse(request.query);
    const today = istToday();
    const filters: (SQL | undefined)[] = [eq(purchaseBill.workspaceId, ctx.workspace.id)];
    if (q.projectId) filters.push(eq(purchaseBill.projectId, q.projectId));
    if (q.orderId) filters.push(eq(purchaseBill.orderId, q.orderId));
    if (q.vendorId) filters.push(eq(purchaseBill.vendorId, q.vendorId));
    if (q.q) {
      const n = Number(q.q.replace(/^BILL-?/i, ''));
      filters.push(or(ilike(purchaseBill.vendorName, `%${q.q}%`), ilike(purchaseBill.vendorBillNumber, `%${q.q}%`), Number.isInteger(n) && n > 0 ? eq(purchaseBill.number, n) : undefined));
    }
    if (q.view === 'open') filters.push(sql`${purchaseBill.status} in ('open','partially_paid')`);
    else if (q.view === 'overdue') filters.push(sql`${purchaseBill.status} in ('open','partially_paid') and ${purchaseBill.dueDate} < ${today}`);
    else if (q.view === 'unpaid') filters.push(eq(purchaseBill.status, 'open'));
    else if (q.view !== 'all') filters.push(eq(purchaseBill.status, q.view));
    const balanceSql = sql`case when ${purchaseBill.status} in ('open','partially_paid') then ${purchaseBill.total} - ${purchaseBill.tdsAmount} - ${purchaseBill.paid} else 0 end`;
    const col = { date: purchaseBill.billDate, number: purchaseBill.number, vendor: purchaseBill.vendorName, due: purchaseBill.dueDate, amount: purchaseBill.total, balance: balanceSql }[q.sort];
    const rows = await db
      .select({
        id: purchaseBill.id,
        branchId: purchaseBill.branchId,
        number: purchaseBill.number,
        vendorBillNumber: purchaseBill.vendorBillNumber,
        vendorId: purchaseBill.vendorId,
        vendorName: purchaseBill.vendorName,
        billDate: purchaseBill.billDate,
        dueDate: purchaseBill.dueDate,
        status: purchaseBill.status,
        total: purchaseBill.total,
        paid: purchaseBill.paid,
        tdsAmount: purchaseBill.tdsAmount,
        reverseCharge: purchaseBill.reverseCharge,
        orderId: purchaseBill.orderId,
        orderNumber: purchaseOrder.number,
        orderReference: purchaseOrder.referenceNumber,
        projectId: purchaseBill.projectId,
        projectName: project.name,
        msme: vendorProfile.msme,
        hasAttachment: sql<boolean>`${purchaseBill.attachmentKey} is not null`,
      })
      .from(purchaseBill)
      .leftJoin(purchaseOrder, eq(purchaseOrder.id, purchaseBill.orderId))
      .leftJoin(project, eq(project.id, purchaseBill.projectId))
      .leftJoin(vendorProfile, eq(vendorProfile.contactId, purchaseBill.vendorId))
      .where(and(...filters))
      .orderBy(q.dir === 'asc' ? asc(col) : desc(col), desc(purchaseBill.number))
      .limit(500);
    const due = await billFigures(rows.map((b) => b.id));
    const bills = rows.map((b) => ({ ...b, msme: Boolean(b.msme), ...ageing(b, Boolean(b.msme), today), balance: due.get(b.id)?.due ?? 0 }));
    // The summary covers every open bill, whatever view is shown, from the one source of figures (figures_bill).
    const sum = await payables(ctx.workspace.id, { projectId: q.projectId, vendorId: q.vendorId });
    return { bills, owed: sum.owed, overdue: sum.overdue, dueWeek: sum.dueWeek };
  });

  /** A bill typed in from the vendor's invoice, with or without an order (Zoho's New Bill). */
  app.post('/api/purchase-bills', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.create');
    money(ctx);
    const extra = z.object({ vendorId: z.uuid().nullish(), projectId: z.uuid().nullish(), orderId: z.uuid().nullish() }).parse(request.body);
    return reply.code(201).send({ bill: await createBill(ctx, request.body, extra) });
  });

  app.post<{ Params: { id: string } }>('/api/purchase-orders/:id/bill', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.create');
    money(ctx);
    const parsed = z.uuid().safeParse(request.params.id);
    if (!parsed.success) throw notFound('Purchase order');
    return reply.code(201).send({ bill: await billFromOrder(ctx, parsed.data) });
  });

  app.get<{ Params: { id: string } }>('/api/purchase-bills/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.view');
    money(ctx);
    const b = await loadBill(ctx, request.params.id);
    const [items, payments, [order], [proj], history, [profile], credits] = await Promise.all([
      db.select().from(purchaseBillItem).where(eq(purchaseBillItem.billId, b.id)).orderBy(asc(purchaseBillItem.position)),
      db.select({ p: purchaseBillPayment, byName: user.name }).from(purchaseBillPayment).leftJoin(user, eq(user.id, purchaseBillPayment.createdBy)).where(eq(purchaseBillPayment.billId, b.id)).orderBy(desc(purchaseBillPayment.paidOn)),
      b.orderId ? db.select({ id: purchaseOrder.id, number: purchaseOrder.number, referenceNumber: purchaseOrder.referenceNumber }).from(purchaseOrder).where(eq(purchaseOrder.id, b.orderId)) : Promise.resolve([]),
      b.projectId ? db.select({ id: project.id, name: project.name }).from(project).where(eq(project.id, b.projectId)) : Promise.resolve([]),
      purchaseHistory('bill', b.id),
      b.vendorId ? db.select({ msme: vendorProfile.msme, gstTreatment: vendorProfile.gstTreatment }).from(vendorProfile).where(eq(vendorProfile.contactId, b.vendorId)) : Promise.resolve([]),
      b.vendorId && (b.status === 'open' || b.status === 'partially_paid') ? openCredits(ctx.workspace.id, { vendorId: b.vendorId }) : Promise.resolve([]),
    ]);
    const today = istToday();
    // Reverse charge: the firm owes the GST itself, shown by component as Zoho's Reverse Charge Summary.
    const { state } = await firmAt(ctx.workspace, b.branchId);
    const interState = Boolean(state && b.vendorState && state !== b.vendorState);
    // A vendor with no GSTIN who is not marked registered has charged nothing that can be claimed (unless the firm pays it itself).
    const claims = Boolean(b.vendorGstin) || b.reverseCharge || profile?.gstTreatment === 'registered';
    const blockedItc = r2(items.filter((i) => !claims || !i.itcEligible).reduce((s, i) => s + (i.amount * Number(i.gstRate)) / 100, 0));
    return {
      bill: b,
      items,
      payments: payments.map(({ p, byName }) => ({ ...p, byName })),
      order: order ?? null,
      orderLines: b.orderId ? await db.select({ id: purchaseOrderItem.id, rate: purchaseOrderItem.rate, quantity: purchaseOrderItem.quantity, receivedQty: purchaseOrderItem.receivedQty, billedQty: purchaseOrderItem.billedQty }).from(purchaseOrderItem).where(eq(purchaseOrderItem.orderId, b.orderId)) : [],
      project: proj ?? null,
      interState,
      paymentModes,
      history,
      vendor: { msme: Boolean(profile?.msme), gstTreatment: profile?.gstTreatment ?? null },
      vendorEmail: b.vendorId ? ((await db.select({ email: contact.email }).from(contact).where(eq(contact.id, b.vendorId)))[0]?.email ?? null) : null,
      credits: credits.map((c) => ({ id: c.id, number: c.number, kind: c.kind, date: c.date, balance: c.balance })),
      itc: { claimable: r2(b.cgst + b.sgst + b.igst - blockedItc), blocked: blockedItc },
      ...ageing(b, Boolean(profile?.msme), today),
      balance: (await billFigures([b.id])).get(b.id)?.due ?? 0,
      paidThrough: await paidThroughOptions(ctx.workspace.id),
    };
  });

  app.put<{ Params: { id: string } }>('/api/purchase-bills/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.edit');
    money(ctx);
    const b = await loadBill(ctx, request.params.id);
    if (b.status === 'void') throw badRequest('A void bill cannot be changed.');
    const body = billBody.parse(request.body);
    const dueDate = dueFor(body);
    if (dueDate && dueDate < body.billDate) throw badRequest('The due date must be on or after the bill date.');
    await notEnteredTwice(ctx.workspace.id, b.vendorId, body.vendorBillNumber, b.id);
    const { items, tdsAmount: _t, ...header } = body;
    const { totals, stored } = billTotals(items, (await firmAt(ctx.workspace, b.branchId)).state, header.vendorState, body);
    // A bill with payments can still be corrected, but not below what has been paid on it.
    if (b.paid > 0 && stored.total - stored.tdsAmount + 0.5 < b.paid) throw badRequest(`The bill cannot be less than the ${rupees(b.paid)} already paid. Delete a payment first.`);
    await db.transaction(async (tx) => {
      await tx.update(purchaseBill).set({ ...header, dueDate, ...stored }).where(eq(purchaseBill.id, b.id));
      await tx.delete(purchaseBillItem).where(eq(purchaseBillItem.billId, b.id));
      await tx.insert(purchaseBillItem).values(items.map((i, position) => ({ ...i, billId: b.id, position, amount: lineAmount(i) })));
    });
    if (b.orderId) await syncBilled(b.orderId);
    await settle(b.id);
    await logPurchase(ctx.workspace.id, 'bill', b.id, Math.abs(totals.total - b.total) > 0.005 ? `Bill edited: total ${rupees(b.total)} → ${rupees(totals.total)}` : 'Bill edited', ctx.user.id);
    return { totals, tdsAmount: stored.tdsAmount };
  });

  /** Record a payment (Zoho's "Payment for BILL-…"). Paying more than is due keeps the excess as an advance with the
   *  vendor, as Zoho's Excess Payment does, but only when asked to. */
  app.post<{ Params: { id: string } }>('/api/purchase-bills/:id/payments', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.edit');
    money(ctx);
    const b = await loadBill(ctx, request.params.id);
    if (b.status === 'void') throw badRequest('This bill is void.');
    const body = z
      .object({ amount: z.number().positive('Enter the amount paid.').max(10_000_000_000), tds: z.number().min(0).max(10_000_000_000).default(0), paidOn: z.iso.date(), mode: z.enum(paymentModes), paidThrough: text(60), reference: text(80), note: text(500), keepExcess: z.boolean().default(false) })
      .parse(request.body);
    if (body.paidOn > istToday()) throw badRequest('A payment cannot be in the future.');
    const balance = r2(b.total - b.tdsAmount - b.paid);
    let excess = r2(body.amount + body.tds - balance);
    if (excess > 0.5 && !body.keepExcess) throw new HttpError(409, 'excess_payment', `Only ${rupees(balance)} is due on this bill. The extra ${rupees(excess)} can be kept as an advance with the vendor.`);
    if (excess <= 0.5) excess = 0;
    const { keepExcess: _k, ...pay } = body;
    const [row] = await db.insert(purchaseBillPayment).values({ ...pay, number: await nextPaymentMadeNumber(ctx.workspace.id), amount: r2(body.amount - excess), billId: b.id, createdBy: ctx.user.id }).returning();
    await settle(b.id);
    await logPurchase(ctx.workspace.id, 'bill', b.id, `Payment of ${rupees(row!.amount)} recorded (${body.mode.toUpperCase()}${body.reference ? `, ${body.reference}` : ''})`, ctx.user.id);
    if (excess > 0) {
      const credit = await addCredit(ctx, { kind: 'advance', vendorId: b.vendorId, vendorName: b.vendorName, orderId: b.orderId, projectId: b.projectId, date: body.paidOn, amount: excess, mode: body.mode, paidThrough: body.paidThrough, reference: body.reference, note: `Excess paid on ${billNumber(b.number)}` });
      await logPurchase(ctx.workspace.id, 'bill', b.id, `Extra ${rupees(excess)} kept as advance ${creditNumber(credit.number)}`, ctx.user.id);
    }
    return reply.code(201).send({ payment: row, excess });
  });

  /** Pay several bills at once (Zoho's Record Bulk Payment): one mode and account, an amount per bill. */
  app.post('/api/purchase-bills/bulk-payment', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.edit');
    money(ctx);
    const body = z
      .object({ paidOn: z.iso.date(), mode: z.enum(paymentModes), paidThrough: text(60), note: text(500), lines: z.array(z.object({ billId: z.uuid(), amount: z.number().min(0), reference: text(80) })).min(1).max(200) })
      .parse(request.body);
    if (body.paidOn > istToday()) throw badRequest('A payment cannot be in the future.');
    const lines = body.lines.filter((l) => l.amount > 0);
    if (!lines.length) throw badRequest('Enter an amount for at least one bill.');
    const bills = await Promise.all(lines.map((l) => loadBill(ctx, l.billId)));
    lines.forEach((l, i) => {
      const b = bills[i]!;
      if (b.status === 'void' || b.status === 'paid') throw badRequest(`${billNumber(b.number)} has nothing left to pay.`);
      const balance = r2(b.total - b.tdsAmount - b.paid);
      if (l.amount > balance + 0.5) throw badRequest(`Only ${rupees(balance)} is due on ${billNumber(b.number)} (${b.vendorName}).`);
    });
    await db.transaction(async (tx) => {
      let n = await nextPaymentMadeNumber(ctx.workspace.id);
      for (const l of lines) await tx.insert(purchaseBillPayment).values({ number: n++, billId: l.billId, amount: r2(l.amount), tds: 0, paidOn: body.paidOn, mode: body.mode, paidThrough: body.paidThrough, reference: l.reference, note: body.note, createdBy: ctx.user.id });
    });
    for (const [i, l] of lines.entries()) {
      await settle(l.billId);
      await logPurchase(ctx.workspace.id, 'bill', bills[i]!.id, `Payment of ${rupees(l.amount)} recorded in a bulk payment (${body.mode.toUpperCase()})`, ctx.user.id);
    }
    return reply.code(201).send({ paid: lines.length, total: r2(lines.reduce((s, l) => s + l.amount, 0)) });
  });

  /** Use advances and vendor credits on a bill (Zoho's Use Credits). */
  app.post<{ Params: { id: string } }>('/api/purchase-bills/:id/apply-credits', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.edit');
    money(ctx);
    const b = await loadBill(ctx, request.params.id);
    if (b.status !== 'open' && b.status !== 'partially_paid') throw badRequest('This bill has nothing left to pay.');
    const body = z.object({ lines: z.array(z.object({ creditId: z.uuid(), amount: z.number().min(0) })).min(1) }).parse(request.body);
    const lines = body.lines.filter((l) => l.amount > 0);
    if (!lines.length) throw badRequest('Enter the amount to use from at least one credit.');
    const open = b.vendorId ? await openCredits(ctx.workspace.id, { vendorId: b.vendorId }) : [];
    let balance = r2(b.total - b.tdsAmount - b.paid);
    const total = r2(lines.reduce((s, l) => s + l.amount, 0));
    if (total > balance + 0.5) throw badRequest(`Only ${rupees(balance)} is due on this bill.`);
    for (const l of lines) {
      const c = open.find((x) => x.id === l.creditId);
      if (!c) throw badRequest('That credit is not available for this vendor.');
      if (l.amount > c.balance + 0.005) throw badRequest(`Only ${rupees(c.balance)} is left on ${creditNumber(c.number)}.`);
    }
    const today = istToday();
    for (const l of lines) {
      const c = open.find((x) => x.id === l.creditId)!;
      await db.insert(purchaseBillPayment).values({ billId: b.id, amount: r2(l.amount), tds: 0, paidOn: today, mode: c.kind === 'advance' ? 'advance' : 'credit', creditId: c.id, reference: creditNumber(c.number), createdBy: ctx.user.id });
      balance = r2(balance - l.amount);
      await logPurchase(ctx.workspace.id, 'bill', b.id, `${rupees(l.amount)} used from ${c.kind === 'advance' ? 'advance' : 'vendor credit'} ${creditNumber(c.number)}`, ctx.user.id);
    }
    await settle(b.id);
    return { ok: true, balance };
  });

  app.delete<{ Params: { id: string; paymentId: string } }>('/api/purchase-bills/:id/payments/:paymentId', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.delete');
    money(ctx);
    const b = await loadBill(ctx, request.params.id);
    const pid = z.uuid().safeParse(request.params.paymentId);
    if (!pid.success) throw notFound('Payment');
    const [gone] = await db.delete(purchaseBillPayment).where(and(eq(purchaseBillPayment.id, pid.data), eq(purchaseBillPayment.billId, b.id))).returning();
    await settle(b.id);
    if (gone) await logPurchase(ctx.workspace.id, 'bill', b.id, gone.creditId ? `${rupees(gone.amount)} credit taken off the bill` : `Payment of ${rupees(gone.amount)} deleted`, ctx.user.id);
    return reply.code(204).send();
  });

  /** When the firm plans to pay (Zoho's Expected Payment Date), with a note. */
  app.post<{ Params: { id: string } }>('/api/purchase-bills/:id/expected-payment', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.edit');
    money(ctx);
    const b = await loadBill(ctx, request.params.id);
    const body = z.object({ date: z.iso.date(), note: z.string().trim().min(1, 'Add a note.').max(500) }).parse(request.body);
    await db.update(purchaseBill).set({ expectedPaymentDate: body.date }).where(eq(purchaseBill.id, b.id));
    await logPurchase(ctx.workspace.id, 'bill', b.id, `Expected payment date set to ${body.date}: ${body.note}`, ctx.user.id);
    return { ok: true };
  });

  /** A new bill with the same vendor and lines, dated today (Zoho's Clone). */
  app.post<{ Params: { id: string } }>('/api/purchase-bills/:id/clone', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.create');
    money(ctx);
    const b = await loadBill(ctx, request.params.id);
    const items = await db.select().from(purchaseBillItem).where(eq(purchaseBillItem.billId, b.id)).orderBy(asc(purchaseBillItem.position));
    const date = istToday();
    const created = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`bill:${ctx.workspace.id}`}))`);
      const [max] = await tx.select({ n: sql<number>`coalesce(max(${purchaseBill.number}), 0)::int` }).from(purchaseBill).where(eq(purchaseBill.workspaceId, ctx.workspace.id));
      const { id: _i, number: _n, vendorBillNumber: _v, orderId: _o, attachmentKey: _ak, attachmentName: _an, attachmentType: _at, attachmentSize: _as, status: _s, paid: _p, expectedPaymentDate: _e, voidReason: _vr, createdAt: _c, updatedAt: _u, billDate: _bd, dueDate: _dd, ...rest } = b;
      const [row] = await tx.insert(purchaseBill).values({ ...rest, number: (max?.n ?? 0) + 1, billDate: date, dueDate: addDays(date, b.paymentTermsDays ?? 15), status: 'open', paid: 0, createdBy: ctx.user.id }).returning();
      await tx.insert(purchaseBillItem).values(items.map(({ id: _x, billId: _y, orderItemId: _z, ...i }) => ({ ...i, billId: row!.id })));
      return row!;
    });
    await logPurchase(ctx.workspace.id, 'bill', created.id, `Copied from ${billNumber(b.number)}`, ctx.user.id);
    return reply.code(201).send({ bill: created });
  });

  /** Delete a bill with no payments (Zoho's Delete). Its order's lines count as unbilled again. */
  app.delete<{ Params: { id: string } }>('/api/purchase-bills/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.delete');
    money(ctx);
    const b = await loadBill(ctx, request.params.id);
    if (b.paid > 0) throw badRequest('Delete the payments and credits on this bill before deleting it.');
    await db.delete(purchaseBill).where(eq(purchaseBill.id, b.id));
    if (b.attachmentKey) await rm(filePath(b.attachmentKey), { force: true });
    if (b.orderId) {
      await syncBilled(b.orderId);
      await logPurchase(ctx.workspace.id, 'order', b.orderId, `${billNumber(b.number)} deleted`, ctx.user.id);
    }
    return reply.code(204).send();
  });

  /** Email the bill's details (to the vendor to confirm, or to the accountant). */
  app.post<{ Params: { id: string } }>('/api/purchase-bills/:id/email', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.view');
    money(ctx);
    if (!emailEnabled()) throw new HttpError(503, 'no_email', 'Email is not set up for ArchCRM yet.');
    const b = await loadBill(ctx, request.params.id);
    const body = z.object({ to: z.array(z.email()).min(1).max(10), subject: z.string().trim().min(1).max(200), message: z.string().trim().min(1).max(5000) }).parse(request.body);
    const items = await db.select().from(purchaseBillItem).where(eq(purchaseBillItem.billId, b.id)).orderBy(asc(purchaseBillItem.position));
    const lines = items.map((i) => `• ${i.description}: ${Number(i.quantity)} ${i.unit} × ${rupees(i.rate)} = ${rupees(i.amount)} (GST ${Number(i.gstRate)}%)`);
    const text = [body.message, '', `${billNumber(b.number)}${b.vendorBillNumber ? ` (vendor invoice ${b.vendorBillNumber})` : ''}, dated ${b.billDate}`, ...lines, '', `Taxable ${rupees(b.taxable)} · GST ${rupees(b.cgst + b.sgst + b.igst)} · Total ${rupees(b.total)}${b.tdsAmount ? ` · TDS ${rupees(b.tdsAmount)}` : ''} · Balance due ${rupees(b.total - b.tdsAmount - b.paid)}`, '', ctx.workspace.legalName || ctx.workspace.name].join('\n');
    for (const to of body.to) await sendMail({ to, subject: body.subject, text });
    await logPurchase(ctx.workspace.id, 'bill', b.id, `Emailed to ${body.to.join(', ')}`, ctx.user.id);
    return { ok: true };
  });

  app.post<{ Params: { id: string } }>('/api/purchase-bills/:id/void', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.edit');
    money(ctx);
    const b = await loadBill(ctx, request.params.id);
    if (b.paid > 0) throw badRequest('Delete the payments and credits on this bill before voiding it.');
    const { reason } = z.object({ reason: z.string().trim().min(1, 'Say why the bill is void.').max(500) }).parse(request.body ?? {});
    const [row] = await db.update(purchaseBill).set({ status: 'void', voidReason: reason }).where(eq(purchaseBill.id, b.id)).returning();
    if (b.orderId) await syncBilled(b.orderId);
    await logPurchase(ctx.workspace.id, 'bill', b.id, `Bill voided: ${reason}`, ctx.user.id);
    return { bill: row };
  });

  // ---------- Vendor's view of an order (shared on WhatsApp) ----------
  /** Share link for the vendor. Sharing a draft sends it, as on quotations (the app asks first). */
  app.post<{ Params: { id: string } }>('/api/purchase-orders/:id/share', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.edit');
    money(ctx);
    const parsed = z.uuid().safeParse(request.params.id);
    if (!parsed.success) throw notFound('Purchase order');
    let [o] = await db.select().from(purchaseOrder).where(and(eq(purchaseOrder.id, parsed.data), eq(purchaseOrder.workspaceId, ctx.workspace.id)));
    if (!o) throw notFound('Purchase order');
    if (o.status === 'cancelled') throw badRequest('This order is cancelled.');
    if (o.status === 'pending_approval') throw badRequest('This order is waiting for an owner to approve it.');
    if (o.status === 'draft') {
      const [count] = await db.select({ n: sql<number>`count(*)::int` }).from(purchaseOrderItem).where(eq(purchaseOrderItem.orderId, o.id));
      if (!count?.n || o.total <= 0) throw badRequest('Add items with rates before sending the order.');
      const [guess] = await db.select({ n: sql<number>`count(*)::int` }).from(purchaseOrderItem).where(and(eq(purchaseOrderItem.orderId, o.id), eq(purchaseOrderItem.rateEstimated, true)));
      if (guess?.n) throw badRequest('Some rates are only estimates. Confirm the vendor\'s rate on each marked line before sending.');
      const limit = ctx.workspace.poApprovalLimit;
      if (limit !== null && o.total > limit && !o.approvedAt && ctx.role.key !== 'owner') throw badRequest('This order is above the approval limit. Submit it for approval first.');
      [o] = await db.update(purchaseOrder).set({ status: 'sent', sentAt: now() }).where(eq(purchaseOrder.id, o.id)).returning();
    }
    let token = o!.shareToken;
    if (!token) {
      token = randomBytes(18).toString('base64url');
      await db.update(purchaseOrder).set({ shareToken: token }).where(eq(purchaseOrder.id, o!.id));
    }
    return { token, phone: o!.vendorPhone };
  });

  // ---------- Bills sent by the vendor from their link (vendor portal) ----------
  app.post<{ Params: { token: string } }>('/api/public/purchase-orders/:token/bills', async (request, reply) => {
    rateLimit(`vbill:${request.ip}`, 10);
    if (!/^[A-Za-z0-9_-]{20,40}$/.test(request.params.token)) throw notFound('Purchase order');
    const [o] = await db.select().from(purchaseOrder).where(eq(purchaseOrder.shareToken, request.params.token));
    if (!o || o.status === 'draft' || o.status === 'cancelled' || o.status === 'pending_approval') throw notFound('Purchase order');
    const file = await request.file({ limits: { fileSize: ATTACH_MAX, files: 1, fields: 6 } });
    if (!file) throw badRequest('Attach your bill.');
    const ext = attachTypes[file.mimetype];
    if (!ext) {
      file.file.resume();
      throw badRequest('Attach a PDF or a photo (JPG, PNG, WebP, HEIC).');
    }
    const key = path.join(o.workspaceId, 'vendor-bills', `${randomUUID()}.${ext}`);
    const target = filePath(key);
    await mkdir(path.dirname(target), { recursive: true });
    await pipeline(file.file, createWriteStream(target));
    const { size } = await stat(target);
    if (file.file.truncated || size > ATTACH_MAX) {
      await rm(target, { force: true });
      throw new HttpError(413, 'too_large', 'Files can be up to 20 MB.');
    }
    const field = (k: string) => {
      const f = file.fields[k] as { value?: unknown } | undefined;
      return typeof f?.value === 'string' ? f.value : '';
    };
    const parsed = z
      .object({
        name: z.string().trim().min(1, 'Enter your name.').max(120),
        billNumber: z.string().trim().min(1, 'Enter the bill number.').max(60),
        billDate: z.iso.date('Enter the bill date.'),
        amount: z.coerce.number().positive('Enter the bill amount.').max(1_000_000_000),
      })
      .safeParse({ name: field('name'), billNumber: field('billNumber'), billDate: field('billDate'), amount: field('amount') });
    if (!parsed.success) {
      await rm(target, { force: true });
      throw badRequest(parsed.error.issues[0]?.message ?? 'Check the bill details.');
    }
    const b = parsed.data;
    const [row] = await db
      .insert(vendorBillUpload)
      .values({ workspaceId: o.workspaceId, orderId: o.id, billNumber: b.billNumber, billDate: b.billDate, amount: b.amount, fileKey: key, fileName: file.filename.slice(0, 200) || `bill.${ext}`, fileType: file.mimetype, fileSize: size, submittedBy: b.name })
      .returning();
    await logPurchase(o.workspaceId, 'order', o.id, `Vendor sent bill ${b.billNumber} for ${rupees(b.amount)}`, null);
    await notify([o.createdBy], { workspaceId: o.workspaceId, actorId: null, kind: 'payment', action: `${o.vendorName} sent a bill of ${rupees(b.amount)}`, recordType: 'purchase order', recordLabel: `PO-${String(o.number).padStart(4, '0')} ${o.vendorName}`, link: `/app/purchase/${o.id}`, snippet: `${b.billNumber}, order PO-${String(o.number).padStart(4, '0')}` }).catch(() => undefined);
    return reply.code(201).send({ ok: true, id: row!.id });
  });

  app.get<{ Params: { id: string } }>('/api/purchase-orders/:id/vendor-bills', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.view');
    money(ctx);
    const parsed = z.uuid().safeParse(request.params.id);
    if (!parsed.success) throw notFound('Purchase order');
    const rows = await db.select().from(vendorBillUpload).where(and(eq(vendorBillUpload.orderId, parsed.data), eq(vendorBillUpload.workspaceId, ctx.workspace.id))).orderBy(desc(vendorBillUpload.createdAt));
    return { bills: rows.map(({ fileKey: _k, ...r }) => r) };
  });

  const loadUpload = async (ctx: WorkspaceContext, orderId: string, uploadId: string) => {
    if (!z.uuid().safeParse(orderId).success || !z.uuid().safeParse(uploadId).success) throw notFound('Bill');
    const [u] = await db.select().from(vendorBillUpload).where(and(eq(vendorBillUpload.id, uploadId), eq(vendorBillUpload.orderId, orderId), eq(vendorBillUpload.workspaceId, ctx.workspace.id)));
    if (!u) throw notFound('Bill');
    return u;
  };

  app.get<{ Params: { id: string; uploadId: string } }>('/api/purchase-orders/:id/vendor-bills/:uploadId/file', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.view');
    money(ctx);
    const u = await loadUpload(ctx, request.params.id, request.params.uploadId);
    reply.header('Content-Type', u.fileType);
    reply.header('Content-Disposition', `inline; filename="${u.fileName.replace(/"/g, '')}"`);
    return reply.send(createReadStream(filePath(u.fileKey)));
  });

  /** Record the vendor's bill: a bill from the order's quantities with the vendor's number, date and file. */
  app.post<{ Params: { id: string; uploadId: string } }>('/api/purchase-orders/:id/vendor-bills/:uploadId/record', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.create');
    money(ctx);
    const u = await loadUpload(ctx, request.params.id, request.params.uploadId);
    if (u.status !== 'new') throw badRequest('This bill was already handled.');
    const bill = await billFromOrder(ctx, u.orderId, { billDate: u.billDate, vendorBillNumber: u.billNumber, attachment: { attachmentKey: u.fileKey, attachmentName: u.fileName, attachmentType: u.fileType, attachmentSize: u.fileSize } });
    await db.update(vendorBillUpload).set({ status: 'recorded', billId: bill.id }).where(eq(vendorBillUpload.id, u.id));
    // The vendor's total and ours should match; a difference is for the office to check on the bill.
    return reply.code(201).send({ bill, difference: r2(u.amount - bill.total) });
  });

  app.post<{ Params: { id: string; uploadId: string } }>('/api/purchase-orders/:id/vendor-bills/:uploadId/reject', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.edit');
    money(ctx);
    const u = await loadUpload(ctx, request.params.id, request.params.uploadId);
    const { reason } = z.object({ reason: z.string().trim().min(1, 'Say why, for the vendor.').max(300) }).parse(request.body);
    await db.update(vendorBillUpload).set({ status: 'rejected', rejectReason: reason }).where(eq(vendorBillUpload.id, u.id));
    await logPurchase(ctx.workspace.id, 'order', u.orderId, `Vendor bill ${u.billNumber} sent back: ${reason}`, ctx.user.id);
    return { ok: true };
  });

  /** The vendor acknowledges the order on their link and commits a delivery date. */
  app.post<{ Params: { token: string } }>('/api/public/purchase-orders/:token/acknowledge', async (request) => {
    if (!/^[A-Za-z0-9_-]{20,40}$/.test(request.params.token)) throw notFound('Purchase order');
    const [o] = await db.select().from(purchaseOrder).where(eq(purchaseOrder.shareToken, request.params.token));
    if (!o || o.status === 'draft' || o.status === 'cancelled') throw notFound('Purchase order');
    const body = z.object({ name: z.string().trim().min(1, 'Enter your name.').max(120), deliveryDate: z.iso.date() }).parse(request.body);
    if (body.deliveryDate < istToday()) throw badRequest('Choose a delivery date from today on.');
    await db.update(purchaseOrder).set({ acknowledgedAt: now(), acknowledgedBy: body.name, vendorDeliveryDate: body.deliveryDate, declinedAt: null, declineReason: null }).where(eq(purchaseOrder.id, o.id));
    await notify([o.createdBy], { workspaceId: o.workspaceId, actorId: null, kind: 'accepted', action: `${o.vendorName} accepted order PO-${String(o.number).padStart(4, '0')}, delivery ${body.deliveryDate.split('-').reverse().join('/')}`, recordType: 'purchase order', recordLabel: `PO-${String(o.number).padStart(4, '0')} ${o.vendorName}`, link: `/app/purchase/${o.id}`, snippet: body.name });
    return { ok: true };
  });

  app.get<{ Params: { token: string } }>('/api/public/purchase-orders/:token', async (request, reply) => {
    if (!/^[A-Za-z0-9_-]{20,40}$/.test(request.params.token)) throw notFound('Purchase order');
    const [row] = await db.select({ o: purchaseOrder, w: workspace }).from(purchaseOrder).innerJoin(workspace, eq(workspace.id, purchaseOrder.workspaceId)).where(eq(purchaseOrder.shareToken, request.params.token));
    if (!row || row.o.status === 'draft') throw notFound('Purchase order');
    reply.header('Cache-Control', 'no-store');
    reply.header('X-Robots-Tag', 'noindex');
    const items = await db.select().from(purchaseOrderItem).where(eq(purchaseOrderItem.orderId, row.o.id)).orderBy(asc(purchaseOrderItem.position));
    const at = await firmAt(row.w, row.o.branchId);
    const { createdBy: _c, workspaceId: _w, shareToken: _t, projectId: _p, ...order } = row.o;
    return { order, hasProject: Boolean(row.o.projectId), brand: brand(row.w, true), updates: await vendorUpdates(row.o.id), items: items.map(({ quotationItemId: _q, ...i }) => i), firm: firmDetails(at), interState: Boolean(at.state && row.o.vendorState && at.state !== row.o.vendorState) };
  });

}
