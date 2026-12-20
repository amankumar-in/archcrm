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
import { project, purchaseBill, purchaseBillItem, purchaseBillPayment, purchaseOrder, purchaseOrderItem, user, workspace } from '../db/schema/index.js';
import { now } from '../lib/clock.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, forbidden, HttpError, notFound } from '../lib/errors.js';
import { notify } from '../lib/notify.js';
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

async function loadBill(ctx: WorkspaceContext, id: string) {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) throw notFound('Bill');
  const [row] = await db.select().from(purchaseBill).where(and(eq(purchaseBill.id, parsed.data), eq(purchaseBill.workspaceId, ctx.workspace.id)));
  if (!row) throw notFound('Bill');
  return row;
}

/** Recompute paid and status from the payments on a bill. */
async function settle(billId: string) {
  const [b] = await db.select().from(purchaseBill).where(eq(purchaseBill.id, billId));
  if (!b || b.status === 'void') return b;
  const [p] = await db.select({ sum: sql<number>`coalesce(sum(${purchaseBillPayment.amount} + ${purchaseBillPayment.tds}), 0)::float` }).from(purchaseBillPayment).where(eq(purchaseBillPayment.billId, billId));
  const paid = r2(Number(p?.sum ?? 0));
  const status = paid <= 0 ? 'open' : paid + 0.5 >= b.total ? 'paid' : 'partially_paid';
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
});
const billBody = z.object({
  vendorBillNumber: text(40),
  vendorName: z.string().trim().min(1, 'Enter the vendor.').max(160),
  vendorGstin: text(15),
  billDate: z.iso.date(),
  dueDate: z.iso.date().nullish(),
  costCode: text(80),
  notes: text(2000),
  items: z.array(itemBody).min(1, 'Add at least one line.').max(300),
});

const ATTACH_MAX = 20 * 1024 * 1024;
const attachTypes: Record<string, string> = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic' };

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
    await db.update(purchaseBill).set({ attachmentKey: key, attachmentName: file.filename.slice(0, 200) || `bill.${ext}`, attachmentType: file.mimetype }).where(eq(purchaseBill.id, b.id));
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

  app.get('/api/purchase-bills', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.view');
    money(ctx);
    const q = z.object({ q: z.string().trim().max(100).optional(), projectId: z.uuid().optional(), orderId: z.uuid().optional() }).parse(request.query);
    const filters: (SQL | undefined)[] = [eq(purchaseBill.workspaceId, ctx.workspace.id)];
    if (q.projectId) filters.push(eq(purchaseBill.projectId, q.projectId));
    if (q.orderId) filters.push(eq(purchaseBill.orderId, q.orderId));
    if (q.q) filters.push(or(ilike(purchaseBill.vendorName, `%${q.q}%`), ilike(purchaseBill.vendorBillNumber, `%${q.q}%`)));
    const bills = await db
      .select({
        id: purchaseBill.id,
        number: purchaseBill.number,
        vendorBillNumber: purchaseBill.vendorBillNumber,
        vendorName: purchaseBill.vendorName,
        billDate: purchaseBill.billDate,
        dueDate: purchaseBill.dueDate,
        status: purchaseBill.status,
        total: purchaseBill.total,
        paid: purchaseBill.paid,
        orderId: purchaseBill.orderId,
        orderNumber: purchaseOrder.number,
        projectId: purchaseBill.projectId,
        projectName: project.name,
      })
      .from(purchaseBill)
      .leftJoin(purchaseOrder, eq(purchaseOrder.id, purchaseBill.orderId))
      .leftJoin(project, eq(project.id, purchaseBill.projectId))
      .where(and(...filters))
      .orderBy(desc(purchaseBill.number))
      .limit(500);
    const owed = bills.filter((b) => b.status !== 'void').reduce((s, b) => s + (b.total - b.paid), 0);
    return { bills, owed: r2(owed) };
  });

  /** Convert to bill: the received (or else ordered) quantities not yet billed, at the order's rates. */
  app.post<{ Params: { id: string } }>('/api/purchase-orders/:id/bill', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.create');
    money(ctx);
    const parsed = z.uuid().safeParse(request.params.id);
    if (!parsed.success) throw notFound('Purchase order');
    const [o] = await db.select().from(purchaseOrder).where(and(eq(purchaseOrder.id, parsed.data), eq(purchaseOrder.workspaceId, ctx.workspace.id)));
    if (!o) throw notFound('Purchase order');
    if (o.status === 'draft' || o.status === 'cancelled') throw badRequest('Send the order before billing it.');
    const lines = await db.select().from(purchaseOrderItem).where(eq(purchaseOrderItem.orderId, o.id)).orderBy(asc(purchaseOrderItem.position));
    const anyReceived = lines.some((l) => Number(l.receivedQty) > 0);
    const items = lines
      .map((l) => ({ l, qty: r2((anyReceived ? Number(l.receivedQty) : Number(l.quantity)) - Number(l.billedQty)) }))
      .filter((x) => x.qty > 0)
      .map(({ l, qty }) => ({ orderItemId: l.id, description: l.description, hsnSac: l.hsnSac, unit: l.unit, quantity: qty, rate: l.rate, discountPercent: Number(l.discountPercent), gstRate: Number(l.gstRate) }));
    if (!items.length) throw badRequest('Everything on this order has already been billed.');
    const totals = quoteTotals(items, ctx.workspace.state, o.vendorState);
    const { interState: _i, taxBreakup: _b, docDiscount: _d, adjustment: _a, ...stored } = totals;
    const created = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`bill:${ctx.workspace.id}`}))`);
      const [max] = await tx.select({ n: sql<number>`coalesce(max(${purchaseBill.number}), 0)::int` }).from(purchaseBill).where(eq(purchaseBill.workspaceId, ctx.workspace.id));
      const date = istToday();
      const [b] = await tx
        .insert(purchaseBill)
        .values({ workspaceId: ctx.workspace.id, number: (max?.n ?? 0) + 1, orderId: o.id, projectId: o.projectId, vendorId: o.vendorId, vendorName: o.vendorName, vendorGstin: o.vendorGstin, vendorState: o.vendorState, costCode: o.costCode, billDate: date, dueDate: addDays(date, 15), ...stored, createdBy: ctx.user.id })
        .returning();
      await tx.insert(purchaseBillItem).values(items.map((i, position) => ({ ...i, billId: b!.id, position, amount: lineAmount(i) })));
      return b!;
    });
    await syncBilled(o.id);
    return reply.code(201).send({ bill: created });
  });

  app.get<{ Params: { id: string } }>('/api/purchase-bills/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.view');
    money(ctx);
    const b = await loadBill(ctx, request.params.id);
    const [items, payments, [order], [proj]] = await Promise.all([
      db.select().from(purchaseBillItem).where(eq(purchaseBillItem.billId, b.id)).orderBy(asc(purchaseBillItem.position)),
      db.select({ p: purchaseBillPayment, byName: user.name }).from(purchaseBillPayment).leftJoin(user, eq(user.id, purchaseBillPayment.createdBy)).where(eq(purchaseBillPayment.billId, b.id)).orderBy(desc(purchaseBillPayment.paidOn)),
      b.orderId ? db.select({ id: purchaseOrder.id, number: purchaseOrder.number }).from(purchaseOrder).where(eq(purchaseOrder.id, b.orderId)) : Promise.resolve([]),
      b.projectId ? db.select({ id: project.id, name: project.name }).from(project).where(eq(project.id, b.projectId)) : Promise.resolve([]),
    ]);
    return { bill: b, items, payments: payments.map(({ p, byName }) => ({ ...p, byName })), order: order ?? null, project: proj ?? null, interState: Boolean(ctx.workspace.state && b.vendorState && ctx.workspace.state !== b.vendorState), paymentModes };
  });

  app.put<{ Params: { id: string } }>('/api/purchase-bills/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.edit');
    money(ctx);
    const b = await loadBill(ctx, request.params.id);
    if (b.status !== 'open') throw badRequest('A bill with payments, or a void bill, cannot be changed.');
    const { items, ...header } = billBody.parse(request.body);
    if (header.dueDate && header.dueDate < header.billDate) throw badRequest('The due date must be on or after the bill date.');
    const totals = quoteTotals(items, ctx.workspace.state, b.vendorState);
    const { interState: _i, taxBreakup: _b, docDiscount: _d, adjustment: _a, ...stored } = totals;
    await db.transaction(async (tx) => {
      await tx.update(purchaseBill).set({ ...header, ...stored }).where(eq(purchaseBill.id, b.id));
      await tx.delete(purchaseBillItem).where(eq(purchaseBillItem.billId, b.id));
      await tx.insert(purchaseBillItem).values(items.map((i, position) => ({ ...i, billId: b.id, position, amount: lineAmount(i) })));
    });
    if (b.orderId) await syncBilled(b.orderId);
    return { totals };
  });

  app.post<{ Params: { id: string } }>('/api/purchase-bills/:id/payments', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.edit');
    money(ctx);
    const b = await loadBill(ctx, request.params.id);
    if (b.status === 'void') throw badRequest('This bill is void.');
    const body = z
      .object({ amount: z.number().positive('Enter the amount paid.').max(10_000_000_000), tds: z.number().min(0).max(10_000_000_000).default(0), paidOn: z.iso.date(), mode: z.enum(paymentModes), reference: text(80), note: text(500) })
      .parse(request.body);
    if (body.amount + body.tds > b.total - b.paid + 0.5) throw badRequest(`Only ₹${r2(b.total - b.paid).toLocaleString('en-IN')} is still due on this bill.`);
    const [row] = await db.insert(purchaseBillPayment).values({ ...body, billId: b.id, createdBy: ctx.user.id }).returning();
    await settle(b.id);
    return reply.code(201).send({ payment: row });
  });

  app.delete<{ Params: { id: string; paymentId: string } }>('/api/purchase-bills/:id/payments/:paymentId', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.delete');
    money(ctx);
    const b = await loadBill(ctx, request.params.id);
    const pid = z.uuid().safeParse(request.params.paymentId);
    if (!pid.success) throw notFound('Payment');
    await db.delete(purchaseBillPayment).where(and(eq(purchaseBillPayment.id, pid.data), eq(purchaseBillPayment.billId, b.id)));
    await settle(b.id);
    return reply.code(204).send();
  });

  app.post<{ Params: { id: string } }>('/api/purchase-bills/:id/void', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.edit');
    money(ctx);
    const b = await loadBill(ctx, request.params.id);
    if (b.paid > 0) throw badRequest('Delete the payments on this bill before voiding it.');
    const [row] = await db.update(purchaseBill).set({ status: 'void' }).where(eq(purchaseBill.id, b.id)).returning();
    if (b.orderId) await syncBilled(b.orderId);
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
    if (o.status === 'draft') {
      const [count] = await db.select({ n: sql<number>`count(*)::int` }).from(purchaseOrderItem).where(eq(purchaseOrderItem.orderId, o.id));
      if (!count?.n || o.total <= 0) throw badRequest('Add items with rates before sending the order.');
      [o] = await db.update(purchaseOrder).set({ status: 'sent', sentAt: now() }).where(eq(purchaseOrder.id, o.id)).returning();
    }
    let token = o!.shareToken;
    if (!token) {
      token = randomBytes(18).toString('base64url');
      await db.update(purchaseOrder).set({ shareToken: token }).where(eq(purchaseOrder.id, o!.id));
    }
    return { token, phone: o!.vendorPhone };
  });

  /** The vendor acknowledges the order on their link and commits a delivery date. */
  app.post<{ Params: { token: string } }>('/api/public/purchase-orders/:token/acknowledge', async (request) => {
    if (!/^[A-Za-z0-9_-]{20,40}$/.test(request.params.token)) throw notFound('Purchase order');
    const [o] = await db.select().from(purchaseOrder).where(eq(purchaseOrder.shareToken, request.params.token));
    if (!o || o.status === 'draft' || o.status === 'cancelled') throw notFound('Purchase order');
    const body = z.object({ name: z.string().trim().min(1, 'Enter your name.').max(120), deliveryDate: z.iso.date() }).parse(request.body);
    if (body.deliveryDate < istToday()) throw badRequest('Choose a delivery date from today on.');
    await db.update(purchaseOrder).set({ acknowledgedAt: now(), acknowledgedBy: body.name, vendorDeliveryDate: body.deliveryDate }).where(eq(purchaseOrder.id, o.id));
    await notify([o.createdBy], { workspaceId: o.workspaceId, actorId: null, channel: 'watching', kind: 'accepted', action: 'acknowledged by the vendor', recordType: 'purchase order', recordLabel: `PO-${String(o.number).padStart(4, '0')} ${o.vendorName}`, link: `/app/purchase/${o.id}`, snippet: `${body.name}, delivery ${body.deliveryDate}` });
    return { ok: true };
  });

  app.get<{ Params: { token: string } }>('/api/public/purchase-orders/:token', async (request, reply) => {
    if (!/^[A-Za-z0-9_-]{20,40}$/.test(request.params.token)) throw notFound('Purchase order');
    const [row] = await db.select({ o: purchaseOrder, w: workspace }).from(purchaseOrder).innerJoin(workspace, eq(workspace.id, purchaseOrder.workspaceId)).where(eq(purchaseOrder.shareToken, request.params.token));
    if (!row || row.o.status === 'draft') throw notFound('Purchase order');
    reply.header('Cache-Control', 'no-store');
    reply.header('X-Robots-Tag', 'noindex');
    const items = await db.select().from(purchaseOrderItem).where(eq(purchaseOrderItem.orderId, row.o.id)).orderBy(asc(purchaseOrderItem.position));
    const { createdBy: _c, workspaceId: _w, shareToken: _t, projectId: _p, ...order } = row.o;
    return { order, items: items.map(({ quotationItemId: _q, ...i }) => i), firm: firmDetails(row.w), interState: Boolean(row.w.state && row.o.vendorState && row.w.state !== row.o.vendorState) };
  });

}
