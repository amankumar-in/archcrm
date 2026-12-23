import { firmAt } from '../lib/branches.js';
// Payment detail pages (Zoho's Payments Received receipt and Payments Made page): one payment with its number, what it
// paid, the receipt, Edit, Delete, Refund of money not yet on an invoice, and Email. Client payments live on projects
// (project_payment) or invoices (invoice_payment); vendor payments on bills (purchase_bill_payment).
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { customerAdvance, invoice, invoicePayment, project, projectPayment, purchaseBill, purchaseBillPayment, user, workspace } from '../db/schema/index.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, forbidden, HttpError, notFound } from '../lib/errors.js';
import { emailEnabled, sendMail } from '../lib/mail.js';
import { logPurchase, paymentMadeNo, purchaseHistory, receiptNo, rupees } from '../lib/purchase-log.js';
import { applyProjectCredits, changeRetainerPayment, paidByInvoice, settle } from './invoices.js';
import { paymentModes } from './projects.js';
import { firmDetails } from './quotations.js';
import { assertAboveRefund, refundPayment, refundsOf, removeRefund } from '../lib/refunds.js';
import { paidThroughOptions } from '../lib/purchase-credits.js';
import { settle as settleBill } from './purchase-bills.js';

const r2 = (n: number) => Math.round(n * 100) / 100;
const text = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null);
const istToday = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
const editBody = z.object({
  amount: z.number().min(0).max(100_000_000_000),
  tds: z.number().min(0).max(100_000_000_000).default(0),
  bankCharges: z.number().min(0).max(1_000_000).default(0),
  receivedOn: z.iso.date(),
  mode: z.enum(paymentModes),
  reference: text(80),
  depositTo: text(60),
  note: text(500),
});

type Receipt = {
  src: 'p' | 'i';
  id: string;
  number: string | null;
  amount: number;
  tds: number;
  bankCharges: number;
  receivedOn: string;
  mode: string;
  reference: string | null;
  depositTo: string | null;
  note: string | null;
  refunded: number;
  clientName: string;
  invoiceId: string | null;
  invoiceNumber: string | null;
  projectId: string | null;
  projectName: string | null;
  byName: string | null;
};

async function loadReceipt(ctx: WorkspaceContext, src: string, id: string): Promise<Receipt> {
  const pid = z.uuid().safeParse(id);
  if (!pid.success || (src !== 'p' && src !== 'i')) throw notFound('Payment');
  if (src === 'p') {
    const [r] = await db
      .select({ pay: projectPayment, p: project, inv: { id: invoice.id, number: invoice.number }, byName: user.name })
      .from(projectPayment)
      .innerJoin(project, eq(project.id, projectPayment.projectId))
      .leftJoin(invoice, eq(invoice.id, projectPayment.invoiceId))
      .leftJoin(user, eq(user.id, projectPayment.createdBy))
      .where(and(eq(projectPayment.id, pid.data), eq(project.workspaceId, ctx.workspace.id)));
    if (!r) throw notFound('Payment');
    const x = r.pay;
    return { src: 'p', id: x.id, number: receiptNo(x.number), amount: x.amount, tds: x.tds, bankCharges: x.bankCharges, receivedOn: x.receivedOn, mode: x.mode, reference: x.reference, depositTo: x.depositTo, note: x.note, refunded: x.refunded, clientName: r.p.clientName, invoiceId: r.inv?.id ?? null, invoiceNumber: r.inv?.number ?? null, projectId: r.p.id, projectName: r.p.name, byName: r.byName };
  }
  const [r] = await db
    .select({ pay: invoicePayment, inv: invoice, byName: user.name })
    .from(invoicePayment)
    .innerJoin(invoice, eq(invoice.id, invoicePayment.invoiceId))
    .leftJoin(user, eq(user.id, invoicePayment.createdBy))
    .where(and(eq(invoicePayment.id, pid.data), eq(invoice.workspaceId, ctx.workspace.id)));
  if (!r) throw notFound('Payment');
  const x = r.pay;
  return { src: 'i', id: x.id, number: receiptNo(x.number), amount: x.amount, tds: x.tds, bankCharges: x.bankCharges, receivedOn: x.receivedOn, mode: x.mode, reference: x.reference, depositTo: x.depositTo, note: x.note, refunded: 0, clientName: r.inv.clientName, invoiceId: r.inv.id, invoiceNumber: r.inv.number, projectId: r.inv.projectId, projectName: null, byName: r.byName };
}

/** Every part of one payment: money split over several invoices keeps one number. A payment that is not split is its only part. */
async function partsOf(r: Receipt) {
  const alone = [{ id: r.id, amount: r.amount, tds: r.tds, bankCharges: r.bankCharges, refunded: r.refunded, invoiceId: r.invoiceId, invoiceNumber: r.invoiceNumber }];
  if (r.src !== 'p' || !r.number) return alone;
  const rows = await db
    .select({ id: projectPayment.id, amount: projectPayment.amount, tds: projectPayment.tds, bankCharges: projectPayment.bankCharges, refunded: projectPayment.refunded, invoiceId: invoice.id, invoiceNumber: invoice.number })
    .from(projectPayment)
    .leftJoin(invoice, eq(invoice.id, projectPayment.invoiceId))
    .where(and(eq(projectPayment.projectId, r.projectId!), eq(projectPayment.number, Number(r.number.slice(3)))))
    .orderBy(projectPayment.createdAt, projectPayment.id);
  return rows.length ? rows : alone;
}
type Part = Awaited<ReturnType<typeof partsOf>>[number];
/** The payment as the client made it: what the page, the receipt and the email say, whichever part was opened. */
const wholeOf = (r: Receipt, parts: Part[]): Receipt => {
  const sum = (k: 'amount' | 'tds' | 'bankCharges' | 'refunded') => r2(parts.reduce((n, p) => n + Number(p[k]), 0));
  return { ...r, amount: sum('amount'), tds: sum('tds'), bankCharges: sum('bankCharges'), refunded: sum('refunded'), invoiceNumber: parts.map((p) => p.invoiceNumber).filter(Boolean).join(', ') || null };
};

async function invoiceRow(id: string | null) {
  if (!id) return null;
  const [inv] = await db.select().from(invoice).where(eq(invoice.id, id));
  return inv ?? null;
}

export async function paymentRoutes(app: FastifyInstance) {
  // ---------- Payments received ----------
  /** Payments already recorded with this UTR or cheque number, so a form can warn before the same money is typed twice. */
  app.get('/api/receipts/same-reference', async (request) => {
    const ctx = await requireMember(request);
    if (!ctx.permissions.has('costs.view') && !ctx.permissions.has('invoices.view')) throw forbidden('Payments are for people who can see money.');
    const { reference } = z.object({ reference: z.string().trim().min(4).max(80) }).parse(request.query);
    const found = (
      await db.execute(sql`
        select r.src, r.number, r.received_on::text as "receivedOn", sum(r.amount)::float as amount, coalesce(max(i.number), max(p.name)) as "on", coalesce(max(c.company), max(c.name), max(i.client_name), max(p.client_name)) as "clientName"
        from client_receipt r left join invoice i on i.id = r.invoice_id left join project p on p.id = r.project_id left join contact c on c.id = r.contact_id
        where r.workspace_id = ${ctx.workspace.id} and r.amount > 0 and lower(trim(r.reference)) = lower(${reference})
        group by r.src, r.number, r.received_on order by r.received_on desc limit 5`)
    ).rows as Array<{ src: string; number: number | null; receivedOn: string; amount: number; on: string | null; clientName: string | null }>;
    return { payments: found.map(({ src, number, ...x }) => ({ ...x, amount: Number(x.amount), number: number ? `${src === 'a' ? 'ADV' : 'PR'}-${String(number).padStart(4, '0')}` : null })) };
  });

  app.get<{ Params: { src: string; id: string } }>('/api/receipts/:src/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.view');
    if (!ctx.permissions.has('costs.view')) throw forbidden('Payments are for people who can see money.');
    const r = await loadReceipt(ctx, request.params.src, request.params.id);
    const [at] = (await db.execute(sql`select coalesce((select branch_id from invoice where id = ${r.invoiceId}::uuid), (select branch_id from project where id = ${r.projectId}::uuid)) as id`)).rows as Array<{ id: string | null }>;
    const parts = await partsOf(r);
    // Only this payment's own events: by its number, or (for lines logged before numbers) by its amount.
    const amountText = rupees(r.amount);
    const history = r.invoiceId ? (await purchaseHistory('invoice', r.invoiceId)).filter((h) => (r.number && h.text.includes(r.number)) || (!/PR-\d{4}/.test(h.text) && h.text.includes(amountText) && /payment|receipt|refund/i.test(h.text))) : [];
    const refunds = r.src === 'p' ? (await Promise.all(parts.map((p) => refundsOf({ paymentId: p.id })))).flat() : [];
    return { receipt: wholeOf(r, parts), refunds, parts: parts.map((p) => ({ ...p, total: r2(p.amount + p.tds + p.bankCharges) })), history, firm: firmDetails(await firmAt(ctx.workspace, at?.id)), emailOn: emailEnabled() };
  });

  /** Edit a payment (Zoho's Edit on a payment): amount, TDS, charges, date, mode and reference, within what is due. */
  app.put<{ Params: { src: string; id: string } }>('/api/receipts/:src/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.edit');
    const r = await loadReceipt(ctx, request.params.src, request.params.id);
    const body = editBody.parse(request.body);
    if (body.receivedOn > istToday()) throw badRequest('A payment cannot be in the future.');
    if (body.amount + body.tds + body.bankCharges <= 0) throw badRequest('Enter the amount received.');
    const inv = await invoiceRow(r.invoiceId);
    if (inv) {
      const paid = (await paidByInvoice([inv.id])).get(inv.id) ?? 0;
      const room = r2(Number(inv.total) - paid + r.amount + r.tds + r.bankCharges);
      if (body.amount + body.tds + body.bankCharges > room + 0.005) throw badRequest(`Only ${rupees(room)} can go on ${inv.number}.`);
    }
    if (r.src === 'p') {
      if (!Number.isInteger(body.amount) || !Number.isInteger(body.tds) || !Number.isInteger(body.bankCharges)) throw badRequest('Enter the amount in whole rupees.');
      assertAboveRefund(r, body.amount);
      await db.update(projectPayment).set(body).where(eq(projectPayment.id, r.id));
      // The day, the way it came and its reference belong to the whole payment, not to one part of it.
      const { amount: _a, tds: _t, bankCharges: _b, ...shared } = body;
      const others = (await partsOf(r)).filter((p) => p.id !== r.id).map((p) => p.id);
      if (others.length) await db.update(projectPayment).set(shared).where(inArray(projectPayment.id, others));
    } else {
      if (inv?.kind === 'retainer') await changeRetainerPayment(inv, r.id, body);
      await db.update(invoicePayment).set(body).where(eq(invoicePayment.id, r.id));
    }
    if (inv) {
      await settle(inv);
      await logPurchase(ctx.workspace.id, 'invoice', inv.id, `Payment ${r.number ?? ''} edited: ${rupees(r.amount)} → ${rupees(body.amount)}`.replace('  ', ' '), ctx.user.id);
    }
    if (r.src === 'p' && r.projectId) await applyProjectCredits(r.projectId);
    return { ok: true };
  });

  app.delete<{ Params: { src: string; id: string } }>('/api/receipts/:src/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.edit');
    const r = await loadReceipt(ctx, request.params.src, request.params.id);
    // Deleting a payment deletes all of it, whichever of its invoices it was opened from.
    const parts = await partsOf(r);
    for (const p of parts) assertAboveRefund(p, 0);
    for (const p of parts) {
      const inv = await invoiceRow(p.invoiceId);
      if (r.src === 'i' && inv?.kind === 'retainer') await changeRetainerPayment(inv, p.id, null);
      if (r.src === 'p') await db.delete(projectPayment).where(eq(projectPayment.id, p.id));
      else await db.delete(invoicePayment).where(eq(invoicePayment.id, p.id));
      if (inv) {
        await settle(inv);
        await logPurchase(ctx.workspace.id, 'invoice', inv.id, `Payment ${r.number ?? ''} of ${rupees(p.amount)} deleted`, ctx.user.id);
      }
    }
    return reply.code(204).send();
  });

  /** Refund money received on a project that is not on any invoice (Zoho's Refund on an unused payment). */
  app.post<{ Params: { src: string; id: string } }>('/api/receipts/:src/:id/refund', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.edit');
    const r = await loadReceipt(ctx, request.params.src, request.params.id);
    if (r.src !== 'p' || r.invoiceId) throw badRequest('Only money not yet used on an invoice can be refunded. Raise a credit note for an invoice.');
    const [held] = await db.select({ number: customerAdvance.number }).from(projectPayment).innerJoin(customerAdvance, eq(customerAdvance.id, projectPayment.advanceId)).where(eq(projectPayment.id, r.id));
    if (held) throw badRequest(`This is the same money as advance ADV-${String(held.number).padStart(4, '0')}. Refund it from there.`);
    return { ok: true, refund: await refundPayment(ctx, r.id, request.body) };
  });

  /** A refund recorded by mistake is taken back. */
  app.delete<{ Params: { id: string } }>('/api/refunds/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.edit');
    await removeRefund(ctx, request.params.id);
    return reply.code(204).send();
  });

  /** Email the payment receipt to the client. */
  app.post<{ Params: { src: string; id: string } }>('/api/receipts/:src/:id/email', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.view');
    if (!emailEnabled()) throw new HttpError(503, 'no_email', 'Email is not set up for ArchCRM yet. Share the receipt on WhatsApp instead.');
    const one = await loadReceipt(ctx, request.params.src, request.params.id);
    const r = wholeOf(one, await partsOf(one));
    const body = z.object({ to: z.array(z.email()).min(1).max(10), cc: z.array(z.email()).max(10).default([]), subject: z.string().trim().min(1).max(200), message: z.string().trim().min(1).max(5000) }).parse(request.body);
    const total = r.amount + r.tds + r.bankCharges;
    const facts = [`Receipt ${r.number ?? ''}`, `Received ${rupees(total)} on ${r.receivedOn} (${r.mode.toUpperCase()}${r.reference ? `, ref ${r.reference}` : ''})${r.invoiceNumber ? ` against ${r.invoiceNumber}` : ''}`, ctx.workspace.legalName || ctx.workspace.name];
    for (const to of [...body.to, ...body.cc]) await sendMail({ to, subject: body.subject, text: [body.message, '', ...facts].join('\n') });
    const to = body.to.join(', ');
    if (r.invoiceId) await logPurchase(ctx.workspace.id, 'invoice', r.invoiceId, `Receipt ${r.number ?? ''} emailed to ${to}`, ctx.user.id);
    return { ok: true };
  });

  // ---------- Payments made (to vendors) ----------
  app.get('/api/payments-made', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.view');
    if (!ctx.permissions.has('costs.view')) throw forbidden('Payments are for people who can see cost prices.');
    const rows = await db
      .select({ p: purchaseBillPayment, b: { id: purchaseBill.id, number: purchaseBill.number, vendorName: purchaseBill.vendorName, vendorId: purchaseBill.vendorId, vendorBillNumber: purchaseBill.vendorBillNumber } })
      .from(purchaseBillPayment)
      .innerJoin(purchaseBill, eq(purchaseBill.id, purchaseBillPayment.billId))
      .where(eq(purchaseBill.workspaceId, ctx.workspace.id))
      .orderBy(desc(purchaseBillPayment.paidOn), desc(purchaseBillPayment.createdAt))
      .limit(500);
    return {
      payments: rows.map(({ p, b }) => ({ id: p.id, number: paymentMadeNo(p.number), paidOn: p.paidOn, vendorName: b.vendorName, vendorId: b.vendorId, billId: b.id, billNumber: `BILL-${String(b.number).padStart(4, '0')}`, vendorBillNumber: b.vendorBillNumber, mode: p.mode, paidThrough: p.paidThrough, reference: p.reference, amount: p.amount, tds: p.tds, fromCredit: Boolean(p.creditId) })),
    };
  });

  const loadMade = async (ctx: WorkspaceContext, id: string) => {
    const pid = z.uuid().safeParse(id);
    if (!pid.success) throw notFound('Payment');
    const [r] = await db.select({ p: purchaseBillPayment, b: purchaseBill, byName: user.name }).from(purchaseBillPayment).innerJoin(purchaseBill, eq(purchaseBill.id, purchaseBillPayment.billId)).leftJoin(user, eq(user.id, purchaseBillPayment.createdBy)).where(and(eq(purchaseBillPayment.id, pid.data), eq(purchaseBill.workspaceId, ctx.workspace.id)));
    if (!r) throw notFound('Payment');
    return r;
  };

  app.get<{ Params: { id: string } }>('/api/payments-made/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.view');
    if (!ctx.permissions.has('costs.view')) throw forbidden('Payments are for people who can see cost prices.');
    const { p, b, byName } = await loadMade(ctx, request.params.id);
    const [firm] = await db.select().from(workspace).where(eq(workspace.id, ctx.workspace.id));
    return { payment: { ...p, label: paymentMadeNo(p.number), byName }, bill: { id: b.id, number: b.number, label: `BILL-${String(b.number).padStart(4, '0')}`, vendorName: b.vendorName, vendorId: b.vendorId, vendorBillNumber: b.vendorBillNumber, total: b.total, balance: r2(b.total - b.tdsAmount - b.paid) }, paidThrough: await paidThroughOptions(ctx.workspace.id), firm: firmDetails(firm!) };
  });

  app.delete<{ Params: { id: string } }>('/api/payments-made/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.delete');
    const { p, b } = await loadMade(ctx, request.params.id);
    await db.delete(purchaseBillPayment).where(eq(purchaseBillPayment.id, p.id));
    await settleBill(b.id);
    await logPurchase(ctx.workspace.id, 'bill', b.id, `Payment ${paymentMadeNo(p.number) ?? ''} of ${rupees(p.amount)} deleted`, ctx.user.id);
    return reply.code(204).send();
  });

  app.put<{ Params: { id: string } }>('/api/payments-made/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.edit');
    const { p, b } = await loadMade(ctx, request.params.id);
    if (p.creditId) throw badRequest('This was paid from an advance or credit. Take it off the bill and use the credit again instead.');
    const body = z.object({ amount: z.number().positive(), tds: z.number().min(0).default(0), paidOn: z.iso.date(), mode: z.enum(paymentModes), paidThrough: text(60), reference: text(80), note: text(500) }).parse(request.body);
    const room = r2(b.total - b.tdsAmount - b.paid + p.amount + p.tds);
    if (body.amount + body.tds > room + 0.5) throw badRequest(`Only ${rupees(room)} can go on this bill.`);
    await db.update(purchaseBillPayment).set(body).where(eq(purchaseBillPayment.id, p.id));
    await settleBill(b.id);
    await logPurchase(ctx.workspace.id, 'bill', b.id, `Payment ${paymentMadeNo(p.number) ?? ''} edited: ${rupees(p.amount)} → ${rupees(body.amount)}`, ctx.user.id);
    return { ok: true };
  });

}
