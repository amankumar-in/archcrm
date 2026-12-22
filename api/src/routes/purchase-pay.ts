import { firmAt } from '../lib/branches.js';
import { approvesFor } from '../lib/record-access.js';
// The rest of Zoho Books' Purchases for an interior firm: vendors with their payables and statement, advances and
// vendor credits, site expenses with their receipt (petty cash), comments on purchase records, and the approval limit.
import { randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import multipart from '@fastify/multipart';
import { and, asc, desc, eq, gte, ilike, inArray, lte, or, sql, type SQL } from 'drizzle-orm';
import type { FastifyBaseLogger, FastifyInstance } from 'fastify';
import { z } from 'zod';
import { OWNER_ROLE_KEY } from '../access/default-roles.js';
import { db } from '../db/client.js';
import { cashAdvance, contact, expense, membership, invoice, quotation, project, purchaseBill, purchaseBillPayment, purchaseEvent, purchaseOrder, recurringExpense, user, vendorCredit, vendorProfile, workspace, type ExpenseTemplate } from '../db/schema/index.js';
import { now } from '../lib/clock.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, forbidden, HttpError, notFound } from '../lib/errors.js';
import { addCredit, creditNumber, openCredits, paidThroughOptions } from '../lib/purchase-credits.js';
import { logPurchase, purchaseHistory, rupees } from '../lib/purchase-log.js';
import { notify } from '../lib/notify.js';
import { firmMember, moneyPeople } from '../lib/stock.js';
import { billFigures, payables, vendorFigures, projectCosts } from '../lib/figures.js';
import { allGstRates, quoteTotals, units } from '../modules/quote-math.js';
import { filePath } from './media.js';
import { costCodes } from './project-tools.js';
import { loadProject } from './projects.js';
import { settle as settleBill } from './purchase-bills.js';
import { paymentModes } from './projects.js';
import { step } from '../lib/recurrence.js';

const istToday = () => new Date(now().getTime() + 330 * 60_000).toISOString().slice(0, 10);
const r2 = (n: number) => Math.round(n * 100) / 100;
const text = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null);
export const expenseNumber = (n: number) => `EXP-${String(n).padStart(4, '0')}`;

function money(ctx: WorkspaceContext) {
  if (!ctx.permissions.has('costs.view')) throw forbidden('This is for people who can see cost prices.');
}

async function loadVendor(ctx: WorkspaceContext, id: string) {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) throw notFound('Vendor');
  const [c] = await db.select().from(contact).where(and(eq(contact.id, parsed.data), eq(contact.workspaceId, ctx.workspace.id)));
  if (!c) throw notFound('Vendor');
  return c;
}

/** Vendors are contacts of type vendor, or anyone the firm has ordered from or been billed by. */
const isVendorSql = sql`(${contact.type} = 'vendor' or exists (select 1 from purchase_order po where po.vendor_id = "contact"."id") or exists (select 1 from purchase_bill pb where pb.vendor_id = "contact"."id"))`;

const RECEIPT_MAX = 15 * 1024 * 1024;
const receiptTypes: Record<string, string> = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic' };

const profileBody = z.object({
  gstTreatment: z.enum(['registered', 'composition', 'unregistered', 'overseas']).default('registered'),
  pan: text(10)
    .transform((v) => (v ? v.toUpperCase() : null))
    .refine((v) => !v || /^[A-Z]{5}\d{4}[A-Z]$/.test(v), 'Enter a valid PAN (like ABCDE1234F).'),
  msme: z.boolean().default(false),
  msmeNumber: text(30),
  paymentTermsDays: z.number().int().min(0).max(365).nullish().transform((v) => v ?? null),
  tdsSection: text(40),
  tdsRate: z.number().min(0).max(30).nullish().transform((v) => v ?? null),
  bankAccountName: text(120),
  bankAccountNumber: text(30).refine((v) => !v || /^\d{6,20}$/.test(v), 'Enter the account number in digits.'),
  bankIfsc: text(11)
    .transform((v) => (v ? v.toUpperCase() : null))
    .refine((v) => !v || /^[A-Z]{4}0[A-Z0-9]{6}$/.test(v), 'Enter a valid IFSC (like HDFC0001234).'),
  bankName: text(80),
  upiId: text(80).refine((v) => !v || /^[\w.-]+@[\w.-]+$/.test(v), 'Enter a valid UPI ID.'),
});

const expenseBody = z.object({
  date: z.iso.date(),
  projectId: z.uuid().nullish().transform((v) => v ?? null),
  costCode: z.enum(costCodes),
  description: z.string().trim().min(1, 'Say what the money was spent on.').max(300),
  vendorId: z.uuid().nullish().transform((v) => v ?? null),
  vendorName: text(160),
  vendorGstin: text(15).transform((v) => (v ? v.toUpperCase() : null)),
  invoiceNumber: text(40),
  amount: z.number().positive('Enter the amount paid.').max(100_000_000),
  gstRate: z.number().refine((v) => (allGstRates as readonly number[]).includes(v), 'Choose a valid GST rate.').default(0),
  itcEligible: z.boolean().default(false),
  reverseCharge: z.boolean().default(false),
  mode: z.enum(paymentModes),
  paidThrough: z.string().trim().min(1, 'Choose where the money came from.').max(60),
  reference: text(80),
  billable: z.boolean().default(false),
  /** Paid from this person's advance or own pocket; null = straight from a firm account. */
  holderId: z.string().max(80).nullish().transform((v) => v || null),
});

/** Optional on a new expense: repeat it every week, month or year (Zoho's Make Recurring). */
const expenseCreateBody = expenseBody.extend({
  repeat: z.object({ every: z.number().int().min(1).max(12), unit: z.enum(['week', 'month', 'year']), endsOn: z.iso.date().nullish() }).nullish(),
});

const expenseTemplate = (b: z.infer<typeof expenseBody>): ExpenseTemplate => ({ projectId: b.projectId, costCode: b.costCode, description: b.description, vendorId: b.vendorId, vendorName: b.vendorName, vendorGstin: b.vendorGstin, amount: b.amount, gstRate: b.gstRate, itcEligible: b.itcEligible, reverseCharge: b.reverseCharge, mode: b.mode, paidThrough: b.paidThrough, billable: b.billable });

/** Add an expense with the firm's next number. */
export async function insertExpense(workspaceId: string, body: Omit<typeof expense.$inferInsert, 'workspaceId' | 'number' | 'taxable' | 'gst'>, userId: string | null) {
  const split = splitGst(Number(body.amount), Number(body.gstRate ?? 0));
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`expense:${workspaceId}`}))`);
    const [max] = await tx.select({ n: sql<number>`coalesce(max(${expense.number}), 0)::int` }).from(expense).where(eq(expense.workspaceId, workspaceId));
    const [e] = await tx.insert(expense).values({ ...body, ...split, workspaceId, number: (max?.n ?? 0) + 1, paidBy: body.paidBy ?? userId, createdBy: body.createdBy ?? userId }).returning();
    return e!;
  });
}

/** The daily run: each active recurring expense whose next date has come makes its expense (a few missed periods at most). */
export async function runRecurringExpenses(log?: FastifyBaseLogger) {
  let made = 0;
  const due = await db.select().from(recurringExpense).where(and(eq(recurringExpense.status, 'active'), sql`${recurringExpense.nextOn} <= ${istToday()}`));
  for (const r0 of due) {
    for (let i = 0; i < 6; i++) {
      const [r] = await db.select().from(recurringExpense).where(eq(recurringExpense.id, r0.id));
      if (!r || r.status !== 'active' || !r.nextOn || r.nextOn > istToday()) break;
      const date = r.nextOn;
      const next = step(date, r.every, r.unit);
      const expired = r.endsOn !== null && next > r.endsOn;
      // Claim this date first, so a second run can't make the same expense.
      const [claimed] = await db
        .update(recurringExpense)
        .set({ lastOn: date, nextOn: expired ? null : next, status: expired ? 'expired' : 'active' })
        .where(and(eq(recurringExpense.id, r.id), eq(recurringExpense.nextOn, date)))
        .returning({ id: recurringExpense.id });
      if (!claimed) break;
      const t = r.template;
      // Approved once, it stays approved each time it repeats; still waiting, each one waits too.
      const [ok] = await db.select({ id: expense.id }).from(expense).where(and(eq(expense.recurringId, r.id), eq(expense.approval, 'approved'))).limit(1);
      const [any] = ok ? [ok] : await db.select({ id: expense.id }).from(expense).where(eq(expense.recurringId, r.id)).limit(1);
      const row = await insertExpense(r.workspaceId, { ...t, approval: any && !ok ? 'pending' : 'approved', costCode: t.costCode as (typeof costCodes)[number], mode: t.mode as (typeof paymentModes)[number], date, recurringId: r.id, invoiceNumber: null, reference: null, paidBy: r.createdBy, createdBy: r.createdBy }, null);
      await logPurchase(r.workspaceId, 'expense', row.id, `Made by a recurring expense, every ${r.every > 1 ? `${r.every} ${r.unit}s` : r.unit}`, null);
      made++;
    }
  }
  if (made) log?.info({ made }, 'Recurring expenses made');
  return made;
}

export function startRecurringExpenseJob(log: FastifyBaseLogger) {
  const run = () => void runRecurringExpenses(log).catch((err) => log.warn({ err }, 'Recurring expense job failed'));
  setTimeout(run, 50_000);
  setInterval(run, 60 * 60 * 1000).unref();
}

export async function purchasePayRoutes(app: FastifyInstance) {
  await app.register(multipart, { limits: { fileSize: RECEIPT_MAX, files: 1, fields: 2 } });

  // ---------- Vendors ----------
  /** Zoho's Vendors list with what is owed to each, unused advances and credits, and open orders. */
  /** A project's costs as one list (date, who, what, how much); the total is the project's "cost so far". */
  app.get<{ Params: { id: string } }>('/api/projects/:id/costs', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.view');
    assertCan(ctx, 'costs.view');
    const p = await loadProject(ctx, request.params.id);
    const paths = { order: (id: string) => `/app/purchase/${id}`, bill: (id: string) => `/app/purchase/bills/${id}`, expense: (id: string) => `/app/purchase/expenses?open=${id}` };
    const costs = (await projectCosts(p.id)).map(({ sourceId, costCode: _c, ...c }) => ({ ...c, to: c.kind === 'labour' || c.kind === 'stock' ? null : paths[c.kind](sourceId) }));
    return { costs, total: Math.round(costs.reduce((s, c) => s + c.amount, 0) * 100) / 100 };
  });

  app.get('/api/vendors', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.view');
    money(ctx);
    const q = z.object({ q: z.string().trim().max(100).optional(), view: z.enum(['all', 'owed', 'msme']).default('all') }).parse(request.query);
    const filters: (SQL | undefined)[] = [eq(contact.workspaceId, ctx.workspace.id), isVendorSql, sql`${contact.archivedAt} is null`];
    if (q.q) filters.push(or(ilike(contact.name, `%${q.q}%`), ilike(contact.company, `%${q.q}%`), ilike(contact.phone, `%${q.q}%`), ilike(contact.gstin, `%${q.q}%`)));
    if (q.view === 'msme') filters.push(eq(vendorProfile.msme, true));
    // Payables, overdue, credits and open orders come from the one source of figures (figures_vendor).
    const fig = (col: string) => sql<number>`coalesce((select f.${sql.raw(col)} from figures_vendor f where f.id = "contact"."id"), 0)::float`;
    const rows = await db
      .select({
        id: contact.id,
        number: contact.number,
        name: contact.name,
        company: contact.company,
        phone: contact.phone,
        gstin: contact.gstin,
        state: contact.state,
        msme: vendorProfile.msme,
        paymentTermsDays: vendorProfile.paymentTermsDays,
        tdsSection: vendorProfile.tdsSection,
        payables: fig('payables'),
        overdue: fig('overdue'),
        credits: fig('credits'),
        openOrders: sql<number>`coalesce((select f.open_orders from figures_vendor f where f.id = "contact"."id"), 0)::int`,
        lastBill: sql<string | null>`(select max(b.bill_date)::text from purchase_bill b where b.vendor_id = "contact"."id" and b.status <> 'void')`,
      })
      .from(contact)
      .leftJoin(vendorProfile, eq(vendorProfile.contactId, contact.id))
      .where(and(...filters))
      .orderBy(asc(contact.name))
      .limit(500);
    const vendors = rows.map((r) => ({ ...r, msme: Boolean(r.msme), payables: r2(r.payables), overdue: r2(r.overdue), credits: r2(r.credits) })).filter((r) => q.view !== 'owed' || r.payables > 0);
    return { vendors, owed: (await payables(ctx.workspace.id)).owed };
  });

  /** A contractor's labour already in a job's costs from attendance, so their bill for the same work is not counted twice. */
  app.get<{ Params: { id: string } }>('/api/vendors/:id/labour', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.view');
    money(ctx);
    const c = await loadVendor(ctx, request.params.id);
    const { projectId } = z.object({ projectId: z.uuid() }).parse(request.query);
    const [r] = (await db.execute(sql`select coalesce(sum(amount), 0)::float as amount, count(distinct date)::int as days, min(date)::text as "from", max(date)::text as "to"
      from labour_attendance where workspace_id = ${ctx.workspace.id} and contractor_id = ${c.id} and project_id = ${projectId}`)).rows as Array<{ amount: number; days: number; from: string | null; to: string | null }>;
    return r!;
  });

  /** One vendor: profile, payables, orders, bills, advances and credits, and payments made. */
  app.get<{ Params: { id: string } }>('/api/vendors/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.view');
    money(ctx);
    const c = await loadVendor(ctx, request.params.id);
    const today = istToday();
    const [[profile], orders, bills, credits, payments] = await Promise.all([
      db.select().from(vendorProfile).where(eq(vendorProfile.contactId, c.id)),
      db.select({ id: purchaseOrder.id, number: purchaseOrder.number, orderDate: purchaseOrder.orderDate, status: purchaseOrder.status, total: purchaseOrder.total, projectName: project.name }).from(purchaseOrder).leftJoin(project, eq(project.id, purchaseOrder.projectId)).where(eq(purchaseOrder.vendorId, c.id)).orderBy(desc(purchaseOrder.number)).limit(100),
      db.select({ id: purchaseBill.id, number: purchaseBill.number, vendorBillNumber: purchaseBill.vendorBillNumber, billDate: purchaseBill.billDate, dueDate: purchaseBill.dueDate, status: purchaseBill.status, total: purchaseBill.total, paid: purchaseBill.paid, tdsAmount: purchaseBill.tdsAmount }).from(purchaseBill).where(eq(purchaseBill.vendorId, c.id)).orderBy(desc(purchaseBill.number)).limit(200),
      db.select({ c: vendorCredit, used: sql<number>`coalesce((select sum(p.amount) from purchase_bill_payment p where p.credit_id = "vendor_credit"."id"), 0)::float` }).from(vendorCredit).where(eq(vendorCredit.vendorId, c.id)).orderBy(desc(vendorCredit.number)),
      db
        .select({ id: purchaseBillPayment.id, billId: purchaseBill.id, billNumber: purchaseBill.number, paidOn: purchaseBillPayment.paidOn, amount: purchaseBillPayment.amount, tds: purchaseBillPayment.tds, mode: purchaseBillPayment.mode, reference: purchaseBillPayment.reference, creditId: purchaseBillPayment.creditId })
        .from(purchaseBillPayment)
        .innerJoin(purchaseBill, eq(purchaseBill.id, purchaseBillPayment.billId))
        .where(eq(purchaseBill.vendorId, c.id))
        .orderBy(desc(purchaseBillPayment.paidOn))
        .limit(200),
    ]);
    const vf = (await vendorFigures([c.id])).get(c.id);
    const bf = await billFigures(bills.map((b) => b.id));
    return {
      vendor: c,
      profile: profile ?? null,
      summary: {
        payables: vf?.payables ?? 0,
        overdue: vf?.overdue ?? 0,
        credits: vf?.credits ?? 0,
        paidThisYear: r2(payments.filter((p) => !p.creditId && p.paidOn >= fyStart(today)).reduce((s, p) => s + p.amount, 0)),
      },
      orders,
      bills: bills.map((b) => ({ ...b, balance: bf.get(b.id)?.due ?? 0 })),
      credits: credits.map(({ c: x, used }) => ({ id: x.id, number: x.number, kind: x.kind, date: x.date, amount: x.amount, used: r2(used), refunded: x.refunded, balance: x.voidedAt ? 0 : r2(x.amount - x.refunded - used), voided: Boolean(x.voidedAt), orderId: x.orderId, reference: x.reference, note: x.note })),
      payments,
    };
  });

  /** Statement of account for a period (Zoho's Statement tab): opening balance, bills and payments, running balance. */
  /**
   * Payables ageing by vendor (Zoho Books' AP Aging Summary): what the firm owes each vendor, split by how late it is,
   * from the one source of figures (figures_bill). MSME vendors are marked: the law gives them 45 days at most.
   */
  app.get('/api/purchase-bills/ageing', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.view');
    money(ctx);
    const today = istToday();
    const rows = (
      await db.execute(sql`
        with b as (
          select f.vendor_id, f.due::float as due, greatest(0, ${today}::date - coalesce(f.due_date, pb.bill_date)) as late, ${today}::date - pb.bill_date as age
          from figures_bill f join purchase_bill pb on pb.id = f.id where f.workspace_id = ${ctx.workspace.id} and f.due > 0.005
        )
        select c.id as "vendorId", coalesce(c.company, c.name) as "vendorName", coalesce(vp.msme, false) as msme,
          coalesce(sum(due) filter (where late = 0), 0)::float as current,
          coalesce(sum(due) filter (where late between 1 and 15), 0)::float as d15,
          coalesce(sum(due) filter (where late between 16 and 30), 0)::float as d30,
          coalesce(sum(due) filter (where late between 31 and 45), 0)::float as d45,
          coalesce(sum(due) filter (where late > 45), 0)::float as over45,
          coalesce(sum(due), 0)::float as total,
          max(age)::int as "oldestDays"
        from b join contact c on c.id = b.vendor_id left join vendor_profile vp on vp.contact_id = c.id
        group by c.id, c.company, c.name, vp.msme order by total desc`)
    ).rows as Array<{ vendorId: string; vendorName: string; msme: boolean; current: number; d15: number; d30: number; d45: number; over45: number; total: number; oldestDays: number }>;
    return { rows };
  });

  app.get<{ Params: { id: string } }>('/api/vendors/:id/statement', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.view');
    money(ctx);
    const c = await loadVendor(ctx, request.params.id);
    const today = istToday();
    const q = z.object({ from: z.iso.date().default(fyStart(today)), to: z.iso.date().default(today) }).parse(request.query);
    const bills = await db.select().from(purchaseBill).where(and(eq(purchaseBill.vendorId, c.id), sql`${purchaseBill.status} <> 'void'`, lte(purchaseBill.billDate, q.to)));
    const pays = bills.length
      ? await db.select().from(purchaseBillPayment).where(and(inArray(purchaseBillPayment.billId, bills.map((b) => b.id)), lte(purchaseBillPayment.paidOn, q.to)))
      : [];
    type Line = { date: string; kind: 'bill' | 'payment' | 'tds' | 'credit'; ref: string; billed: number; paid: number };
    const lines: Line[] = [];
    for (const b of bills) {
      lines.push({ date: b.billDate, kind: 'bill', ref: `${`BILL-${String(b.number).padStart(4, '0')}`}${b.vendorBillNumber ? ` (${b.vendorBillNumber})` : ''}`, billed: b.total, paid: 0 });
      if (b.tdsAmount > 0) lines.push({ date: b.billDate, kind: 'tds', ref: `TDS ${b.tdsSection ?? ''} on BILL-${String(b.number).padStart(4, '0')}`.trim(), billed: 0, paid: b.tdsAmount });
    }
    for (const p of pays) {
      const b = bills.find((x) => x.id === p.billId)!;
      lines.push({ date: p.paidOn, kind: p.creditId ? 'credit' : 'payment', ref: `${p.creditId ? 'Credit applied' : `Payment (${p.mode.toUpperCase()})`} on BILL-${String(b.number).padStart(4, '0')}${p.reference ? `, ${p.reference}` : ''}`, billed: 0, paid: r2(p.amount + p.tds) });
    }
    lines.sort((a, b) => a.date.localeCompare(b.date) || (a.kind === 'bill' ? -1 : 1));
    const before = lines.filter((l) => l.date < q.from);
    const opening = r2(before.reduce((s, l) => s + l.billed - l.paid, 0));
    let running = opening;
    const rows = lines.filter((l) => l.date >= q.from).map((l) => ({ ...l, balance: (running = r2(running + l.billed - l.paid)) }));
    const [firm] = await db.select({ name: workspace.name }).from(workspace).where(eq(workspace.id, ctx.workspace.id));
    return { vendor: { id: c.id, name: c.name, gstin: c.gstin }, firm: firm?.name ?? '', from: q.from, to: q.to, opening, rows, closing: running, billed: r2(rows.reduce((s, l) => s + l.billed, 0)), paid: r2(rows.reduce((s, l) => s + l.paid, 0)) };
  });

  app.put<{ Params: { id: string } }>('/api/vendors/:id/profile', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.edit');
    money(ctx);
    const c = await loadVendor(ctx, request.params.id);
    const body = profileBody.parse(request.body);
    if (body.tdsRate && !body.tdsSection) throw badRequest('Choose the TDS section for this rate.');
    const [row] = await db
      .insert(vendorProfile)
      .values({ ...body, workspaceId: ctx.workspace.id, contactId: c.id })
      .onConflictDoUpdate({ target: vendorProfile.contactId, set: body })
      .returning();
    return { profile: row };
  });

  // ---------- Advances and vendor credits ----------
  app.get('/api/vendor-credits', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.view');
    money(ctx);
    const q = z.object({ vendorId: z.uuid().optional(), orderId: z.uuid().optional(), open: z.enum(['1']).optional() }).parse(request.query);
    if (q.open) return { credits: await openCredits(ctx.workspace.id, { vendorId: q.vendorId, orderId: q.orderId }) };
    const filters: (SQL | undefined)[] = [eq(vendorCredit.workspaceId, ctx.workspace.id)];
    if (q.vendorId) filters.push(eq(vendorCredit.vendorId, q.vendorId));
    if (q.orderId) filters.push(eq(vendorCredit.orderId, q.orderId));
    const rows = await db
      .select({ c: vendorCredit, used: sql<number>`coalesce((select sum(p.amount) from purchase_bill_payment p where p.credit_id = "vendor_credit"."id"), 0)::float`, orderNumber: purchaseOrder.number })
      .from(vendorCredit)
      .leftJoin(purchaseOrder, eq(purchaseOrder.id, vendorCredit.orderId))
      .where(and(...filters))
      .orderBy(desc(vendorCredit.number))
      .limit(500);
    return { credits: rows.map(({ c, used, orderNumber }) => ({ ...c, orderNumber, used: r2(used), balance: c.voidedAt ? 0 : r2(c.amount - c.refunded - used) })) };
  });

  /** An advance paid to a vendor (often 30–50% on custom furniture or stone), or a credit note from them. */
  app.post('/api/vendor-credits', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.edit');
    money(ctx);
    const body = z
      .object({
        kind: z.enum(['advance', 'credit_note']),
        vendorId: z.uuid().nullish(),
        orderId: z.uuid().nullish(),
        date: z.iso.date(),
        amount: z.number().min(0).max(10_000_000_000).default(0),
        mode: z.enum(paymentModes).nullish(),
        paidThrough: text(60),
        reference: text(80),
        note: text(500),
        /** A credit note against a bill, with its lines and GST (Zoho's Vendor Credits). */
        billId: z.uuid().nullish(),
        reason: z.enum(['returned', 'rate', 'damaged', 'short', 'other']).nullish(),
        items: z
          .array(z.object({ description: z.string().trim().min(1).max(300), hsnSac: text(12), unit: z.enum(units.map((u) => u.key) as [string, ...string[]]).default('nos'), quantity: z.number().positive().max(1_000_000), rate: z.number().min(0).max(100_000_000), gstRate: z.number().refine((v) => (allGstRates as readonly number[]).includes(v), 'Choose a valid GST rate.') }))
          .max(100)
          .nullish(),
      })
      .parse(request.body);
    if (body.date > istToday()) throw badRequest('The date cannot be in the future.');
    if (body.kind === 'advance' && !body.mode) throw badRequest('Choose how the advance was paid.');
    if (body.kind === 'advance' && (body.items?.length || body.billId)) throw badRequest('Lines and a bill are for credit notes.');
    // A credit note with lines: its amount is the lines with GST, split CGST/SGST or IGST by the vendor's state.
    let gstPart: { billId: string | null; reason: typeof body.reason | null; items: NonNullable<typeof body.items> | null; taxable: number; cgst: number; sgst: number; igst: number } = { billId: null, reason: body.reason ?? null, items: null, taxable: 0, cgst: 0, sgst: 0, igst: 0 };
    if (body.kind === 'credit_note' && (body.billId || body.items?.length)) {
      let branchId: string | null = null;
      let vendorState: string | null = null;
      if (body.billId) {
        const [b] = await db.select().from(purchaseBill).where(and(eq(purchaseBill.id, body.billId), eq(purchaseBill.workspaceId, ctx.workspace.id)));
        if (!b) throw badRequest('That bill does not exist.');
        if (body.vendorId && b.vendorId && b.vendorId !== body.vendorId) throw badRequest('That bill is from another vendor.');
        body.vendorId = body.vendorId ?? b.vendorId;
        vendorState = b.vendorState;
        branchId = b.branchId;
      } else if (body.vendorId) {
        const [c] = await db.select({ state: contact.state }).from(contact).where(eq(contact.id, body.vendorId));
        vendorState = c?.state ?? null;
      }
      if (body.items?.length) {
        const lines = body.items.map((i) => ({ ...i, discountPercent: 0 }));
        const { state } = await firmAt(ctx.workspace, branchId);
        const tot = quoteTotals(lines, state, vendorState ?? state);
        body.amount = tot.total;
        gstPart = { billId: body.billId ?? null, reason: body.reason ?? null, items: body.items, taxable: tot.taxable, cgst: tot.cgst, sgst: tot.sgst, igst: tot.igst };
      } else gstPart = { ...gstPart, billId: body.billId ?? null };
    }
    if (!(body.amount > 0)) throw badRequest('Enter the amount.');
    let vendorId = body.vendorId ?? null;
    let vendorName = '';
    let projectId: string | null = null;
    if (body.orderId) {
      const [o] = await db.select().from(purchaseOrder).where(and(eq(purchaseOrder.id, body.orderId), eq(purchaseOrder.workspaceId, ctx.workspace.id)));
      if (!o) throw badRequest('That order does not exist.');
      if (o.status === 'draft' || o.status === 'pending_approval' || o.status === 'cancelled') throw badRequest('Send the order before paying an advance on it.');
      vendorId = o.vendorId;
      vendorName = o.vendorName;
      projectId = o.projectId;
    }
    if (vendorId) vendorName = vendorName || (await loadVendor(ctx, vendorId)).name;
    if (!vendorName) throw badRequest('Choose the vendor.');
    const credit = await addCredit(ctx, { kind: body.kind, vendorId, vendorName, orderId: body.orderId ?? null, projectId, date: body.date, amount: body.amount, mode: body.mode ?? null, paidThrough: body.paidThrough, reference: body.reference, note: body.note, ...gstPart });
    if (gstPart.billId) await logPurchase(ctx.workspace.id, 'bill', gstPart.billId, `Vendor credit ${creditNumber(credit.number)} of ${rupees(body.amount)} raised against this bill`, ctx.user.id);
    await logPurchase(ctx.workspace.id, 'credit', credit.id, `${body.kind === 'advance' ? 'Advance' : 'Vendor credit'} of ${rupees(body.amount)} recorded`, ctx.user.id);
    if (body.orderId) await logPurchase(ctx.workspace.id, 'order', body.orderId, `Advance ${creditNumber(credit.number)} of ${rupees(body.amount)} paid`, ctx.user.id);
    // An advance on an order that already has open bills goes on them straight away, oldest first (as on Convert to Bill).
    if (body.kind === 'advance' && body.orderId) {
      let left = body.amount;
      const bills = await db.select().from(purchaseBill).where(and(eq(purchaseBill.orderId, body.orderId), inArray(purchaseBill.status, ['open', 'partially_paid']))).orderBy(asc(purchaseBill.billDate), asc(purchaseBill.number));
      for (const b of bills) {
        const due = Math.round((b.total - b.tdsAmount - b.paid) * 100) / 100;
        const use = Math.min(left, due);
        if (use <= 0) continue;
        await db.insert(purchaseBillPayment).values({ billId: b.id, amount: use, tds: 0, paidOn: body.date, mode: 'advance', creditId: credit.id, reference: `Advance ${creditNumber(credit.number)}`, createdBy: ctx.user.id });
        await settleBill(b.id);
        await logPurchase(ctx.workspace.id, 'bill', b.id, `${rupees(use)} of advance ${creditNumber(credit.number)} applied`, ctx.user.id);
        left = Math.round((left - use) * 100) / 100;
        if (left <= 0) break;
      }
    }
    return reply.code(201).send({ credit });
  });

  /** Money the vendor returns from an unused advance or credit (Zoho's Refund on a vendor credit). */
  app.post<{ Params: { id: string } }>('/api/vendor-credits/:id/refund', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.edit');
    money(ctx);
    const id = z.uuid().safeParse(request.params.id);
    if (!id.success) throw notFound('Credit');
    const body = z.object({ amount: z.number().positive(), date: z.iso.date(), mode: z.enum(paymentModes), reference: text(80) }).parse(request.body);
    const [c] = await db.select().from(vendorCredit).where(and(eq(vendorCredit.id, id.data), eq(vendorCredit.workspaceId, ctx.workspace.id)));
    if (!c || c.voidedAt) throw notFound('Credit');
    const [open] = await openCredits(ctx.workspace.id, { vendorId: c.vendorId ?? undefined }).then((list) => list.filter((x) => x.id === c.id));
    const left = open?.balance ?? 0;
    if (body.amount > left + 0.005) throw badRequest(`Only ${rupees(left)} is left on ${creditNumber(c.number)}.`);
    await db.update(vendorCredit).set({ refunded: r2(c.refunded + body.amount) }).where(eq(vendorCredit.id, c.id));
    await logPurchase(ctx.workspace.id, 'credit', c.id, `${rupees(body.amount)} refunded by the vendor on ${body.date} (${body.mode.toUpperCase()}${body.reference ? `, ${body.reference}` : ''})`, ctx.user.id);
    return { ok: true };
  });

  app.post<{ Params: { id: string } }>('/api/vendor-credits/:id/void', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.edit');
    money(ctx);
    const id = z.uuid().safeParse(request.params.id);
    if (!id.success) throw notFound('Credit');
    const [c] = await db.select().from(vendorCredit).where(and(eq(vendorCredit.id, id.data), eq(vendorCredit.workspaceId, ctx.workspace.id)));
    if (!c) throw notFound('Credit');
    const [used] = await db.select({ n: sql<number>`count(*)::int` }).from(purchaseBillPayment).where(eq(purchaseBillPayment.creditId, c.id));
    if (used?.n || c.refunded > 0) throw badRequest('Take this credit off the bills it was used on before voiding it.');
    await db.update(vendorCredit).set({ voidedAt: now() }).where(eq(vendorCredit.id, c.id));
    await logPurchase(ctx.workspace.id, 'credit', c.id, 'Voided', ctx.user.id);
    return { ok: true };
  });

  // ---------- Site expenses ----------
  /** Expenses (Zoho's Expenses list). People without "See prices" see only what they spent themselves. */
  app.get('/api/expenses', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.view');
    const q = z
      .object({ projectId: z.uuid().optional(), from: z.iso.date().optional(), to: z.iso.date().optional(), costCode: z.string().max(80).optional(), holderId: z.string().max(80).optional(), view: z.enum(['all', 'pending', 'rejected', 'billable', 'unbilled', 'non_billable', 'invoiced']).default('all'), q: z.string().trim().max(100).optional() })
      .parse(request.query);
    const filters: (SQL | undefined)[] = [eq(expense.workspaceId, ctx.workspace.id)];
    if (!ctx.permissions.has('costs.view')) filters.push(or(eq(expense.createdBy, ctx.user.id), eq(expense.paidBy, ctx.user.id), eq(expense.holderId, ctx.user.id), ctx.below.length ? or(inArray(expense.createdBy, ctx.below), inArray(expense.holderId, ctx.below)) : undefined));
    if (q.projectId) filters.push(eq(expense.projectId, q.projectId));
    if (q.from) filters.push(gte(expense.date, q.from));
    if (q.to) filters.push(lte(expense.date, q.to));
    if (q.costCode) filters.push(eq(expense.costCode, q.costCode));
    if (q.holderId) filters.push(eq(expense.holderId, q.holderId));
    if (q.view === 'pending' || q.view === 'rejected') filters.push(eq(expense.approval, q.view));
    if (q.view === 'billable') filters.push(eq(expense.billable, true));
    if (q.view === 'unbilled') filters.push(and(eq(expense.billable, true), sql`${expense.invoiceId} is null`));
    if (q.view === 'non_billable') filters.push(eq(expense.billable, false));
    if (q.view === 'invoiced') filters.push(sql`${expense.invoiceId} is not null`);
    if (q.q) filters.push(or(ilike(expense.description, `%${q.q}%`), ilike(expense.vendorName, `%${q.q}%`), ilike(expense.reference, `%${q.q}%`)));
    const rows = await db
      .select({ e: expense, projectName: project.name, paidByName: user.name, holderName: sql<string | null>`(select name from "user" where id = ${sql.raw('"expense"."holder_id"')})` })
      .from(expense)
      .leftJoin(project, eq(project.id, expense.projectId))
      .leftJoin(user, eq(user.id, expense.paidBy))
      .where(and(...filters))
      .orderBy(desc(expense.date), desc(expense.number))
      .limit(500);
    const list = rows.map(({ e, projectName, paidByName, holderName }) => ({ ...e, receiptKey: undefined, hasReceipt: Boolean(e.receiptKey), canApprove: e.approval === 'pending' && decides(ctx, e), projectName, paidByName, holderName, status: e.invoiceId ? 'invoiced' : e.billable ? 'unbilled' : 'non_billable' }));
    // Rejected expenses are listed, and left out of the total.
    return { expenses: list, total: r2(list.filter((e) => e.approval !== 'rejected').reduce((s, e) => s + e.amount, 0)), approvalLimit: ctx.workspace.expenseApprovalLimit, costCodes, paymentModes, paidThrough: await paidThroughOptions(ctx.workspace.id) };
  });

  app.post('/api/expenses', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.create');
    const body = expenseCreateBody.parse(request.body);
    await checkExpense(ctx, body);
    const { repeat, ...fields } = body;
    const held = needsApproval(ctx, fields.amount);
    const row = await insertExpense(ctx.workspace.id, { ...fields, approval: held ? 'pending' : 'approved' }, ctx.user.id);
    await logPurchase(ctx.workspace.id, 'expense', row.id, `Expense of ${rupees(row.amount)} recorded${held ? ', waiting for approval' : ''}`, ctx.user.id);
    if (held) await askApproval(ctx, row);
    let recurring = null;
    if (repeat) {
      if (repeat.endsOn && repeat.endsOn < fields.date) throw badRequest('The end date is before the first expense.');
      const next = step(fields.date, repeat.every, repeat.unit);
      [recurring] = await db
        .insert(recurringExpense)
        .values({ workspaceId: ctx.workspace.id, every: repeat.every, unit: repeat.unit, endsOn: repeat.endsOn ?? null, nextOn: repeat.endsOn && next > repeat.endsOn ? null : next, lastOn: fields.date, status: repeat.endsOn && next > repeat.endsOn ? 'expired' : 'active', template: expenseTemplate(fields), createdBy: ctx.user.id })
        .returning();
      await db.update(expense).set({ recurringId: recurring!.id }).where(eq(expense.id, row.id));
      await logPurchase(ctx.workspace.id, 'expense', row.id, `Repeats every ${repeat.every > 1 ? `${repeat.every} ${repeat.unit}s` : repeat.unit}`, ctx.user.id);
    }
    return reply.code(201).send({ expense: row, recurring });
  });

  // ---------- Recurring expenses ----------
  app.get('/api/recurring-expenses', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.view');
    money(ctx);
    const rows = await db.select().from(recurringExpense).where(and(eq(recurringExpense.workspaceId, ctx.workspace.id), sql`${recurringExpense.status} <> 'expired'`)).orderBy(asc(recurringExpense.nextOn));
    return { recurring: rows };
  });

  /** Stop or restart a recurring expense; a restart picks up from its next date still to come. */
  app.post<{ Params: { id: string } }>('/api/recurring-expenses/:id/action', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.edit');
    const id = z.uuid().safeParse(request.params.id);
    const [r] = id.success ? await db.select().from(recurringExpense).where(and(eq(recurringExpense.id, id.data), eq(recurringExpense.workspaceId, ctx.workspace.id))) : [];
    if (!r) throw notFound('Recurring expense');
    const { action } = z.object({ action: z.enum(['stop', 'resume']) }).parse(request.body);
    // Periods missed while stopped are skipped, not made late.
    let next = r.nextOn ?? (r.lastOn ? step(r.lastOn, r.every, r.unit) : istToday());
    while (next < istToday()) next = step(next, r.every, r.unit);
    const [row] = await db.update(recurringExpense).set(action === 'stop' ? { status: 'stopped' } : { status: 'active', nextOn: next }).where(eq(recurringExpense.id, r.id)).returning();
    return { recurring: row };
  });

  app.get<{ Params: { id: string } }>('/api/expenses/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.view');
    const e = await loadExpense(ctx, request.params.id);
    const [[proj], history] = await Promise.all([e.projectId ? db.select({ id: project.id, name: project.name }).from(project).where(eq(project.id, e.projectId)) : Promise.resolve([]), purchaseHistory('expense', e.id)]);
    return { expense: { ...e, receiptKey: undefined, hasReceipt: Boolean(e.receiptKey) }, project: proj ?? null, history, costCodes, paymentModes, paidThrough: await paidThroughOptions(ctx.workspace.id) };
  });

  app.put<{ Params: { id: string } }>('/api/expenses/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.edit');
    const e = await loadExpense(ctx, request.params.id);
    if (e.invoiceId) throw badRequest('This expense is on a client invoice and cannot be changed.');
    const body = expenseBody.parse(request.body);
    if (body.holderId === null && !('holderId' in (request.body as object))) body.holderId = e.holderId;
    await checkExpense(ctx, body, e.holderId);
    // A changed amount, or one sent back and corrected, is looked at again; an approved one that stays the same is not.
    const again = needsApproval(ctx, body.amount) && (e.approval !== 'approved' || body.amount > e.amount + 0.005);
    const approval = again ? ('pending' as const) : needsApproval(ctx, body.amount) ? e.approval : ('approved' as const);
    const [row] = await db.update(expense).set({ ...body, ...splitGst(body.amount, body.gstRate), approval, ...(again ? { approvedBy: null, approvedAt: null, rejectReason: null } : approval === 'approved' ? { rejectReason: null } : {}) }).where(eq(expense.id, e.id)).returning();
    if (again && e.approval !== 'pending') {
      await logPurchase(ctx.workspace.id, 'expense', e.id, 'Sent for approval again', ctx.user.id);
      await askApproval(ctx, row!);
    }
    if (Math.abs(row!.amount - e.amount) > 0.005) await logPurchase(ctx.workspace.id, 'expense', e.id, `Amount changed: ${rupees(e.amount)} → ${rupees(row!.amount)}`, ctx.user.id);
    return { expense: row };
  });

  app.delete<{ Params: { id: string } }>('/api/expenses/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.delete');
    const e = await loadExpense(ctx, request.params.id);
    if (e.invoiceId) throw badRequest('This expense is on a client invoice.');
    await db.delete(expense).where(eq(expense.id, e.id));
    if (e.receiptKey) await rm(filePath(e.receiptKey), { force: true });
    return reply.code(204).send();
  });

  /** Approve an expense, or send it back with a reason. Nobody but an owner decides on their own. */
  app.post<{ Params: { id: string } }>('/api/expenses/:id/approval', async (request) => {
    const ctx = await requireMember(request);
    const e = await loadExpense(ctx, request.params.id);
    if (!decides(ctx, e)) throw forbidden('Expenses are approved by the person’s manager, an owner or the accounts team, never by whoever spent the money.');
    const b = z.object({ decision: z.enum(['approve', 'reject']), reason: text(300) }).parse(request.body);
    if (e.approval !== 'pending') throw badRequest('This expense is not waiting for approval.');
    if (b.decision === 'reject' && !b.reason) throw badRequest('Say why it is sent back.');
    const [row] = await db
      .update(expense)
      .set(b.decision === 'approve' ? { approval: 'approved', approvedBy: ctx.user.id, approvedAt: now(), rejectReason: null } : { approval: 'rejected', approvedBy: null, approvedAt: null, rejectReason: b.reason })
      .where(and(eq(expense.id, e.id), eq(expense.approval, 'pending')))
      .returning();
    if (!row) throw badRequest('This expense is not waiting for approval.');
    await logPurchase(ctx.workspace.id, 'expense', e.id, b.decision === 'approve' ? 'Approved' : `Sent back: ${b.reason}`, ctx.user.id);
    await notify([...new Set([e.createdBy, e.holderId])], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: b.decision === 'approve' ? 'accepted' : 'rejected', action: `${b.decision === 'approve' ? 'approved' : 'sent back'} your ${rupees(e.amount)} expense, ${e.description}`, recordType: 'expense', recordLabel: `${expenseNumber(e.number)} ${e.description}`, link: `/app/purchase/expenses?open=${e.id}`, snippet: b.decision === 'approve' ? null : b.reason });
    return { expense: row };
  });

  // ---------- Cash with people ----------
  /** What each person holds of the firm's cash: given, less returned, less what they spent. Below zero, the firm owes them. */
  app.get('/api/cash-advances', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.view');
    const all = ctx.permissions.has('costs.view');
    const me = sql`${ctx.user.id}`;
    const people = (
      await db.execute(sql`
        select u.id, u.name, coalesce(a.given, 0)::float as given, coalesce(a.returned, 0)::float as returned, coalesce(e.spent, 0)::float as spent, coalesce(e.pending, 0)::float as pending,
          (coalesce(a.given, 0) - coalesce(a.returned, 0) - coalesce(e.spent, 0) - coalesce(e.pending, 0))::float as balance
        from "user" u
        left join (select user_id, sum(amount) filter (where kind = 'given') as given, sum(amount) filter (where kind = 'returned') as returned from cash_advance where workspace_id = ${ctx.workspace.id} group by 1) a on a.user_id = u.id
        left join (select holder_id, sum(amount) filter (where approval = 'approved') as spent, sum(amount) filter (where approval = 'pending') as pending from expense where workspace_id = ${ctx.workspace.id} group by 1) e on e.holder_id = u.id
        where (a.user_id is not null or e.holder_id is not null) ${all ? sql`` : sql`and u.id = ${me}`}
        order by u.name`)
    ).rows;
    const entries = (
      await db.execute(sql`
        select c.id, c.user_id as "userId", c.kind, c.date::text as date, c.amount::float as amount, c.mode, c.paid_through as "paidThrough", c.reference, c.note, b.name as "byName"
        from cash_advance c left join "user" b on b.id = c.created_by where c.workspace_id = ${ctx.workspace.id} ${all ? sql`` : sql`and c.user_id = ${me}`} order by c.date desc, c.created_at desc limit 500`)
    ).rows;
    const members = all ? await db.select({ id: user.id, name: user.name }).from(user).innerJoin(membership, eq(membership.userId, user.id)).where(eq(membership.workspaceId, ctx.workspace.id)).orderBy(user.name) : [];
    return { people, entries, members, me: ctx.user.id, canEdit: all && ctx.permissions.has('purchase.edit') };
  });

  app.post('/api/cash-advances', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.edit');
    money(ctx);
    const b = z.object({ userId: z.string().min(1, 'Choose the person.'), kind: z.enum(['given', 'returned']), date: z.iso.date(), amount: z.number().positive('Enter the amount.').max(100_000_000), mode: z.enum(paymentModes), paidThrough: z.string().trim().min(1, 'Choose where the money came from.').max(60), reference: text(80), note: text(300) }).parse(request.body);
    if (b.date > istToday()) throw badRequest('The date cannot be in the future.');
    await firmMember(ctx, b.userId);
    const [row] = await db.insert(cashAdvance).values({ ...b, workspaceId: ctx.workspace.id, createdBy: ctx.user.id }).returning();
    await notify([b.userId], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'payment', action: b.kind === 'given' ? `gave you ${rupees(b.amount)} cash` : `recorded ${rupees(b.amount)} cash you returned`, recordType: 'cash', recordLabel: rupees(b.amount), link: '/app/purchase/expenses', snippet: [b.paidThrough, b.note].filter(Boolean).join(' · ') });
    return reply.code(201).send({ entry: row });
  });

  app.delete<{ Params: { id: string } }>('/api/cash-advances/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.delete');
    money(ctx);
    const id = z.uuid().safeParse(request.params.id);
    const [gone] = id.success ? await db.delete(cashAdvance).where(and(eq(cashAdvance.id, id.data), eq(cashAdvance.workspaceId, ctx.workspace.id))).returning({ id: cashAdvance.id }) : [];
    if (!gone) throw notFound('Entry');
    return reply.code(204).send();
  });

  /** The receipt photo or PDF (Zoho's Attach Receipt); on a phone, straight from the camera. */
  app.post<{ Params: { id: string } }>('/api/expenses/:id/receipt', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.create');
    const e = await loadExpense(ctx, request.params.id);
    const file = await request.file();
    if (!file) throw badRequest('Choose the receipt.');
    const ext = receiptTypes[file.mimetype];
    if (!ext) {
      file.file.resume();
      throw badRequest('Attach a photo (JPG, PNG, WebP, HEIC) or a PDF.');
    }
    const key = path.join(ctx.workspace.id, 'expenses', `${randomUUID()}.${ext}`);
    const target = filePath(key);
    await mkdir(path.dirname(target), { recursive: true });
    await pipeline(file.file, createWriteStream(target));
    const { size } = await stat(target);
    if (file.file.truncated || size > RECEIPT_MAX) {
      await rm(target, { force: true });
      throw new HttpError(413, 'too_large', 'Receipts can be up to 15 MB.');
    }
    if (e.receiptKey) await rm(filePath(e.receiptKey), { force: true });
    await db.update(expense).set({ receiptKey: key, receiptName: file.filename.slice(0, 200) || `receipt.${ext}`, receiptType: file.mimetype, receiptSize: size }).where(eq(expense.id, e.id));
    return { ok: true };
  });

  app.get<{ Params: { id: string } }>('/api/expenses/:id/receipt', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.view');
    const e = await loadExpense(ctx, request.params.id);
    if (!e.receiptKey) throw notFound('Receipt');
    reply.header('Content-Type', e.receiptType ?? 'application/octet-stream');
    reply.header('Content-Disposition', `inline; filename="${(e.receiptName ?? 'receipt').replace(/"/g, '')}"`);
    return reply.send(createReadStream(filePath(e.receiptKey)));
  });

  // ---------- Comments on purchase records ----------
  app.post('/api/purchase-comments', async (request, reply) => {
    const ctx = await requireMember(request);
    const body = z.object({ entity: z.enum(['order', 'bill', 'credit', 'expense', 'invoice', 'quotation']), entityId: z.uuid(), text: z.string().trim().min(1, 'Write a comment.').max(1000) }).parse(request.body);
    assertCan(ctx, body.entity === 'invoice' ? 'invoices.view' : body.entity === 'quotation' ? 'quotations.view' : 'purchase.view');
    const table = { order: purchaseOrder, bill: purchaseBill, credit: vendorCredit, expense, invoice, quotation }[body.entity];
    const [found] = await db.select({ id: table.id }).from(table).where(and(eq(table.id, body.entityId), eq(table.workspaceId, ctx.workspace.id)));
    if (!found) throw notFound('Record');
    if (body.entity === 'bill' || body.entity === 'credit') money(ctx);
    await db.insert(purchaseEvent).values({ workspaceId: ctx.workspace.id, entity: body.entity, entityId: body.entityId, kind: 'comment', text: body.text, userId: ctx.user.id });
    return reply.code(201).send({ ok: true });
  });

  // ---------- Approval limit ----------
  app.put('/api/purchase-settings', async (request) => {
    const ctx = await requireMember(request);
    if (ctx.role.key !== OWNER_ROLE_KEY) throw forbidden('Only an owner can change purchase approvals.');
    const limit = z.number().int().min(0).max(1_000_000_000).nullable().optional();
    const body = z.object({ poApprovalLimit: limit, expenseApprovalLimit: limit }).parse(request.body);
    const [w] = await db.update(workspace).set({ poApprovalLimit: body.poApprovalLimit === undefined ? ctx.workspace.poApprovalLimit : body.poApprovalLimit, expenseApprovalLimit: body.expenseApprovalLimit === undefined ? ctx.workspace.expenseApprovalLimit : body.expenseApprovalLimit }).where(eq(workspace.id, ctx.workspace.id)).returning();
    return { poApprovalLimit: w!.poApprovalLimit, expenseApprovalLimit: w!.expenseApprovalLimit };
  });
}

/** The Indian financial year this date falls in starts on 1 April. */
function fyStart(d: string) {
  const [y, m] = d.split('-').map(Number) as [number, number];
  return `${m >= 4 ? y : y - 1}-04-01`;
}

/** Amount paid includes GST: split it into the value and the GST in it. */
function splitGst(amount: number, rate: number) {
  const taxable = r2(amount / (1 + rate / 100));
  return { taxable, gst: r2(amount - taxable) };
}

async function loadExpense(ctx: WorkspaceContext, id: string) {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) throw notFound('Expense');
  const [e] = await db.select().from(expense).where(and(eq(expense.id, parsed.data), eq(expense.workspaceId, ctx.workspace.id)));
  if (!e) throw notFound('Expense');
  if (!ctx.permissions.has('costs.view') && e.createdBy !== ctx.user.id && e.paidBy !== ctx.user.id && ![e.createdBy, e.holderId].some((id) => id && ctx.below.includes(id))) throw notFound('Expense');
  return e;
}

/** Who approves expenses: an owner, or anyone who sees money and can change purchases (accounts). */
export const canDecide = (ctx: WorkspaceContext) => ctx.role.key === OWNER_ROLE_KEY || (ctx.permissions.has('costs.view') && ctx.permissions.has('purchase.edit'));

/** Whether this person answers this expense: money people, or a manager over whoever spent it. Nobody but an owner answers their own. */
export const decides = (ctx: WorkspaceContext, e: { createdBy: string | null; holderId: string | null }) =>
  ctx.role.key === OWNER_ROLE_KEY || (e.createdBy !== ctx.user.id && e.holderId !== ctx.user.id && (canDecide(ctx) || approvesFor(ctx, e.createdBy, 'purchase.view')));

/** An owner's own expense never waits; anyone else's does above the organization's limit. */
const needsApproval = (ctx: WorkspaceContext, amount: number) => ctx.role.key !== OWNER_ROLE_KEY && ctx.workspace.expenseApprovalLimit !== null && amount > ctx.workspace.expenseApprovalLimit;

async function askApproval(ctx: WorkspaceContext, e: typeof expense.$inferSelect) {
  // Their manager and the money people; whoever answers first settles it.
  const boss = ctx.org.managerOf(ctx.user.id);
  await notify([...new Set([...(boss ? [boss] : []), ...(await moneyPeople(ctx.workspace.id))])].filter((x) => x !== ctx.user.id), { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'assigned', action: `asks you to approve a ${rupees(e.amount)} expense, ${e.description}`, recordType: 'expense', recordLabel: `${expenseNumber(e.number)} ${e.description}`, link: '/app/purchase/expenses?view=pending' });
}

async function checkExpense(ctx: WorkspaceContext, body: z.infer<typeof expenseBody>, holderBefore: string | null = null) {
  if (body.holderId && body.holderId !== holderBefore) {
    if (body.holderId !== ctx.user.id && !ctx.permissions.has('costs.view')) throw forbidden('You can record only what you spent yourself.');
    await firmMember(ctx, body.holderId);
  }
  if (body.date > istToday()) throw badRequest('An expense cannot be in the future.');
  if (body.reverseCharge && !body.invoiceNumber) throw badRequest('Enter the invoice number for a reverse-charge expense.');
  if (body.projectId) {
    const [p] = await db.select({ id: project.id }).from(project).where(and(eq(project.id, body.projectId), eq(project.workspaceId, ctx.workspace.id)));
    if (!p) throw badRequest('That project does not exist.');
  }
  if (body.vendorId) {
    const [c] = await db.select({ name: contact.name, gstin: contact.gstin }).from(contact).where(and(eq(contact.id, body.vendorId), eq(contact.workspaceId, ctx.workspace.id)));
    if (!c) throw badRequest('That vendor does not exist.');
    body.vendorName = body.vendorName ?? c.name;
    body.vendorGstin = body.vendorGstin ?? c.gstin;
  }
}
