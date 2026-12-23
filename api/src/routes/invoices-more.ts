import { firmAt, firmFor } from '../lib/branches.js';
import { approvesFor } from '../lib/record-access.js';
// The rest of Zoho Books' sales money, for an interior firm: Payments Received (invoice payments, customer advances,
// retainers) with refunds and receipts; recurring invoices with a daily run; invoice approvals and the PDF template;
// online payment by Razorpay Payment Links (keys in env vars) with its webhook; the client portal; and GST e-invoicing
// (the IRP's JSON, and the IRN, acknowledgement and signed QR recorded on the invoice).
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { FastifyBaseLogger, FastifyInstance } from 'fastify';
import { z } from 'zod';
import { contactFigures, invoiceFigures } from '../lib/figures.js';
import { askedNow } from '../lib/client-money.js';
import { OWNER_ROLE_KEY } from '../access/default-roles.js';
import { db } from '../db/client.js';
import { clientPortal, contact, customerAdvance, invoice, invoiceItem, invoicePayment, project, projectPayment, recurringInvoice, workspace } from '../db/schema/index.js';
import { env } from '../env.js';
import { now } from '../lib/clock.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, forbidden, HttpError, notFound } from '../lib/errors.js';
import { notify } from '../lib/notify.js';
import { ownerIds, logPurchase } from '../lib/purchase-log.js';
import { step } from '../lib/recurrence.js';
import { indianStates, stateKeys } from '../modules/india.js';
import { jobPlace, placeMissing, stateOfContact } from '../lib/place-of-supply.js';
import { allGstRates, units } from '../modules/quote-math.js';
import { brand, clientDocuments, clientQuotes, shows, vendorPortal } from '../lib/portal.js';
import { invoiceCheckout } from './payu.js';
import { refundAdvance, refundsOf } from '../lib/refunds.js';
import { applyProjectCredits, askOn, billedTo, loadInvoice, numberAndIssue, paidByInvoice, recordInvoicePayment, saveItems, settle, type Invoice } from './invoices.js';
import { paymentModes } from './projects.js';
import { firmDetails } from './quotations.js';

const inr = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

/** Place of supply for money or a bill that names a project, or only a client. */
async function placeFor(of: { projectId?: string | null; contactId?: string | null }) {
  const [p] = of.projectId ? await db.select().from(project).where(eq(project.id, of.projectId)) : [];
  if (p) return jobPlace(p);
  const [c] = of.contactId ? await db.select().from(contact).where(eq(contact.id, of.contactId)) : [];
  return c ? stateOfContact(c) : null;
}

async function addAdvance(ctx: WorkspaceContext, v: Omit<typeof customerAdvance.$inferInsert, 'workspaceId' | 'number' | 'createdBy'>) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`advance:${ctx.workspace.id}`}))`);
    const [max] = await tx.select({ n: sql<number>`coalesce(max(${customerAdvance.number}), 0)::int` }).from(customerAdvance).where(eq(customerAdvance.workspaceId, ctx.workspace.id));
    const [a] = await tx.insert(customerAdvance).values({ ...v, workspaceId: ctx.workspace.id, number: (max?.n ?? 0) + 1, createdBy: ctx.user.id }).returning();
    return a!;
  });
}

/** A client's issued, unpaid tax invoices, oldest first, with what is still due on each (from the figures). */
async function openInvoices(workspaceId: string, contactId: string) {
  const rows = (
    await db.execute(sql`
      select i.id, i.number, i.invoice_date, i.due_date, i.total::float as total, f.due::float as due, i.project_id
      from invoice i join figures_invoice f on f.id = i.id left join project pr on pr.id = i.project_id
      where i.workspace_id = ${workspaceId} and coalesce(i.contact_id, pr.contact_id) = ${contactId} and f.due > 0.005
      order by coalesce(i.due_date, i.invoice_date), i.invoice_date, i.number`)
  ).rows as Array<{ id: string; number: string; invoice_date: string | Date; due_date: string | Date | null; total: number; due: number; project_id: string | null }>;
  const day = (d: string | Date | null) => (d === null ? null : typeof d === 'string' ? d.slice(0, 10) : new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 10));
  return rows.map((r) => ({ id: r.id, number: r.number, invoiceDate: day(r.invoice_date)!, dueDate: day(r.due_date), total: Number(r.total), due: r2(Number(r.due)), projectId: r.project_id }));
}

const istToday = () => new Date(now().getTime() + 330 * 60_000).toISOString().slice(0, 10);
const r2 = (n: number) => Math.round(n * 100) / 100;
const text = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null);
export const advanceNumber = (n: number) => `ADV-${String(n).padStart(4, '0')}`;
const rupees = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

/** Advances with something left on them, oldest first. */
async function openAdvances(workspaceId: string, by: { contactId?: string | null; clientName?: string; projectId?: string | null }) {
  const rows = await db
    .select({ a: customerAdvance, used: sql<number>`(select b.used from advance_balance b where b.id = "customer_advance"."id")::float` })
    .from(customerAdvance)
    .where(and(eq(customerAdvance.workspaceId, workspaceId), by.contactId ? eq(customerAdvance.contactId, by.contactId) : by.clientName ? eq(customerAdvance.clientName, by.clientName) : undefined))
    .orderBy(asc(customerAdvance.receivedOn), asc(customerAdvance.number));
  return rows.map(({ a, used }) => ({ ...a, used: r2(used), balance: r2(a.amount - used - a.refunded) })).filter((a) => a.balance > 0.005);
}


/** Make the invoice for one recurring profile, dated its next date; issue it when the profile says so. */
async function runProfile(r: typeof recurringInvoice.$inferSelect, manual: boolean) {
  const [w] = await db.select().from(workspace).where(eq(workspace.id, r.workspaceId));
  if (!w) return null;
  const date = manual ? istToday() : (r.nextOn ?? istToday());
  const [row] = await db
    .insert(invoice)
    .values({
      workspaceId: r.workspaceId,
      kind: 'tax',
      contactId: r.contactId,
      projectId: r.projectId,
      clientName: r.clientName,
      clientAddress: r.clientAddress,
      siteAddress: r.projectId ? ((await db.select({ a: project.siteAddress }).from(project).where(eq(project.id, r.projectId)))[0]?.a ?? null) : null,
      clientGstin: r.clientGstin,
      clientPhone: r.clientPhone,
      clientEmail: r.clientEmail,
      placeOfSupply: r.placeOfSupply ?? (await placeFor(r)),
      invoiceDate: date,
      dueDate: new Date(Date.parse(`${date}T00:00:00Z`) + r.paymentTermsDays * 86_400_000).toISOString().slice(0, 10),
      notes: r.notes,
      recurringId: r.id,
      createdBy: r.createdBy,
    })
    .returning();
  await saveItems(row!, r.items, w);
  let made = (await db.select().from(invoice).where(eq(invoice.id, row!.id)))[0]!;
  await logPurchase(r.workspaceId, 'invoice', made.id, `Made from the recurring invoice "${r.profileName}"${manual ? ' (made ahead of schedule)' : ''}`, null);
  // Auto-issue only when the firm can issue it (GSTIN set, nothing for an owner to approve).
  const gst = Number(made.cgst) + Number(made.sgst) + Number(made.igst);
  const needsApproval = w.invoiceApprovalLimit !== null && Number(made.total) > w.invoiceApprovalLimit;
  if (r.autoIssue && !placeMissing((await firmAt(w, made.branchId)).state, made.placeOfSupply, gst) && ((await firmAt(w, made.branchId)).gstin || gst === 0) && !needsApproval && date <= istToday()) made = await numberAndIssue(r.workspaceId, made);
  if (!manual) {
    const next = step(date, r.every, r.unit);
    const expired = r.endsOn !== null && next > r.endsOn;
    await db.update(recurringInvoice).set({ lastOn: date, nextOn: expired ? null : next, status: expired ? 'expired' : 'active' }).where(eq(recurringInvoice.id, r.id));
  } else await db.update(recurringInvoice).set({ lastOn: date }).where(eq(recurringInvoice.id, r.id));
  return made;
}

/** The daily run: every active profile whose next date has come makes its invoice. */
export async function runRecurringInvoices(log?: FastifyBaseLogger) {
  const due = await db.select().from(recurringInvoice).where(and(eq(recurringInvoice.status, 'active'), sql`${recurringInvoice.nextOn} <= ${istToday()}`));
  let made = 0;
  for (const r of due) {
    // Catch up at most a few periods if the job was off, one invoice per period.
    for (let i = 0; i < 6; i++) {
      const [cur] = await db.select().from(recurringInvoice).where(eq(recurringInvoice.id, r.id));
      if (!cur || cur.status !== 'active' || !cur.nextOn || cur.nextOn > istToday()) break;
      await runProfile(cur, false);
      made += 1;
    }
  }
  if (made) log?.info({ made }, 'Recurring invoices made');
  return made;
}

export function startRecurringInvoiceJob(log: FastifyBaseLogger) {
  const run = () => void runRecurringInvoices(log).catch((err) => log.warn({ err }, 'Recurring invoice job failed'));
  setTimeout(run, 45_000);
  const timer = setInterval(run, 60 * 60 * 1000);
  return () => clearInterval(timer);
}

const razorpayOn = () => Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);

/** A Razorpay Payment Link for what is due on an invoice (created once, then reused while the amount is the same). */
async function payLink(inv: Invoice, balance: number, firmName: string) {
  if (!razorpayOn()) throw new HttpError(503, 'no_gateway', 'Online payment is not set up. Pay by UPI or bank transfer using the details on the invoice.');
  if (inv.payLinkUrl && inv.payLinkId) return inv.payLinkUrl;
  const res = await fetch('https://api.razorpay.com/v1/payment_links', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Basic ${Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString('base64')}` },
    body: JSON.stringify({
      amount: Math.round(balance * 100),
      currency: 'INR',
      accept_partial: false,
      description: `${firmName}: invoice ${inv.number}`.slice(0, 2048),
      reference_id: `${inv.number}-${Date.now()}`.slice(0, 40),
      customer: { name: inv.clientName, ...(inv.clientPhone ? { contact: inv.clientPhone } : {}), ...(inv.clientEmail ? { email: inv.clientEmail } : {}) },
      notify: { sms: false, email: false },
      notes: { invoiceId: inv.id, workspaceId: inv.workspaceId },
    }),
  });
  const body = (await res.json().catch(() => ({}))) as { id?: string; short_url?: string; error?: { description?: string } };
  if (!res.ok || !body.id || !body.short_url) throw new HttpError(502, 'gateway_error', body.error?.description ?? 'The payment page could not be opened. Try again, or pay by UPI.');
  await db.update(invoice).set({ payLinkId: body.id, payLinkUrl: body.short_url }).where(eq(invoice.id, inv.id));
  return body.short_url;
}

/** The IRP's JSON for one tax invoice or credit note (NIC e-invoice schema 1.1). */
function einvoiceJson(w: typeof workspace.$inferSelect, inv: Invoice, items: Array<typeof invoiceItem.$inferSelect>) {
  const code = (key: string | null) => indianStates.find((s) => s.key === key)?.code ?? '';
  const uqc: Record<string, string> = { sqft: 'SQF', sqm: 'SQM', sqyd: 'SQY', rft: 'FTS', rmt: 'MTR', nos: 'NOS', set: 'SET', pair: 'PRS', kg: 'KGS', tonne: 'TON', bag: 'BAG', cft: 'CBF', cum: 'CBM', ltr: 'LTR', sheet: 'NOS', coil: 'ROL', lot: 'OTH', point: 'NOS', day: 'OTH', visit: 'OTH', month: 'OTH', lumpsum: 'OTH' };
  const dmy = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
  const inter = Boolean(w.state && inv.placeOfSupply && w.state !== inv.placeOfSupply);
  const lines = items.map((i, n) => {
    const tot = r2(Number(i.quantity) * Number(i.rate));
    const ass = Number(i.amount);
    const tax = r2((ass * Number(i.gstRate)) / 100);
    return {
      SlNo: String(n + 1),
      PrdDesc: i.description.slice(0, 300),
      IsServc: (i.hsnSac ?? '').startsWith('99') ? 'Y' : 'N',
      HsnCd: i.hsnSac ?? '',
      Qty: Number(i.quantity),
      Unit: uqc[i.unit] ?? 'OTH',
      UnitPrice: Number(i.rate),
      TotAmt: tot,
      Discount: r2(tot - ass),
      AssAmt: ass,
      GstRt: Number(i.gstRate),
      IgstAmt: inter ? tax : 0,
      CgstAmt: inter ? 0 : r2(tax / 2),
      SgstAmt: inter ? 0 : r2(tax / 2),
      TotItemVal: r2(ass + tax),
    };
  });
  return {
    Version: '1.1',
    TranDtls: { TaxSch: 'GST', SupTyp: inv.clientGstin ? 'B2B' : 'B2C', RegRev: 'N' },
    DocDtls: { Typ: inv.kind === 'credit_note' ? 'CRN' : inv.kind === 'debit_note' ? 'DBN' : 'INV', No: inv.number ?? '', Dt: dmy(inv.invoiceDate) },
    SellerDtls: { Gstin: w.gstin ?? '', LglNm: w.legalName || w.name, Addr1: (w.addressLine ?? '').slice(0, 100) || w.city || '', Loc: w.city ?? '', Pin: Number(w.pincode ?? 0), Stcd: code(w.state) },
    BuyerDtls: { Gstin: inv.clientGstin ?? 'URP', LglNm: inv.clientName, Pos: code(inv.placeOfSupply), Addr1: (inv.clientAddress ?? '').split('\n')[0]!.slice(0, 100), Loc: '', Pin: Number(/\b(\d{6})\b/.exec(inv.clientAddress ?? '')?.[1] ?? 0), Stcd: code(inv.placeOfSupply) },
    ItemList: lines,
    ValDtls: { AssVal: Number(inv.taxable), CgstVal: Number(inv.cgst), SgstVal: Number(inv.sgst), IgstVal: Number(inv.igst), RndOffAmt: Number(inv.roundOff), TotInvVal: Number(inv.total) },
  };
}

const recurringBody = z.object({
  profileName: z.string().trim().min(1, 'Name the recurring invoice.').max(120),
  contactId: z.uuid().nullish().transform((v) => v ?? null),
  projectId: z.uuid().nullish().transform((v) => v ?? null),
  clientName: z.string().trim().min(1, 'Enter the client.').max(160),
  clientAddress: text(500),
  clientGstin: text(15).transform((v) => (v ? v.toUpperCase() : null)),
  clientPhone: text(20),
  clientEmail: text(160),
  placeOfSupply: z.enum(stateKeys).nullish().transform((v) => v ?? null),
  every: z.number().int().min(1).max(24).default(1),
  unit: z.enum(['week', 'month', 'year']).default('month'),
  startOn: z.iso.date(),
  endsOn: z.iso.date().nullish().transform((v) => v ?? null),
  paymentTermsDays: z.number().int().min(0).max(120).default(15),
  autoIssue: z.boolean().default(false),
  notes: text(2000),
  items: z
    .array(
      z.object({
        description: z.string().trim().min(1).max(500),
        hsnSac: text(10),
        unit: z.enum(units.map((u) => u.key) as [string, ...string[]]).default('lumpsum'),
        quantity: z.number().positive(),
        rate: z.number().min(0),
        discountPercent: z.number().min(0).max(100).default(0),
        gstRate: z.number().refine((v) => (allGstRates as readonly number[]).includes(v), 'Choose a valid GST rate.'),
      }),
    )
    .min(1, 'Add at least one line.')
    .max(100),
});

/** Their page is a vendor's when they are filed as one, or when we order from them and never sell to them. */
async function isVendor(c: { id: string; type: string }) {
  if (c.type === 'vendor' || c.type === 'contractor') return true;
  const [r] = (await db.execute(sql`select exists (select 1 from purchase_order where vendor_id = ${c.id}) and not exists (select 1 from project where contact_id = ${c.id}) and not exists (select 1 from invoice where contact_id = ${c.id}) and not exists (select 1 from quotation where contact_id = ${c.id}) as v`)).rows as Array<{ v: boolean }>;
  return Boolean(r?.v);
}

export async function invoiceMoreRoutes(app: FastifyInstance) {
  // ---------- Payments received ----------
  /** Every payment from clients in one list (Zoho's Payments Received): invoice and project payments, advances and
   *  retainer payments, with what is still unused on each advance. */
  app.get('/api/payments-received', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.view');
    const q = z.object({ view: z.enum(['all', 'invoice', 'advance', 'retainer']).default('all') }).parse(request.query);
    const w = ctx.workspace.id;
    const rows = (
      await db.execute(sql`
        select * from (
          select r.id, case when r.src = 'a' then case when r.invoice_id is null then 'advance' else 'retainer' end when r.invoice_id is null then 'advance' when i.kind = 'retainer' then 'retainer' else 'invoice' end as type,
            r.number, r.src, r.received_on as date, r.reference, coalesce(a.client_name, i.client_name, p.client_name) as client, i.number as invoice, i.id as invoice_id, r.mode, coalesce(a.amount, r.amount + r.refunded)::float as amount, coalesce(a.refunded, r.refunded)::float as refunded,
            (case when r.src = 'a' then b.balance when r.invoice_id is null then r.amount else 0 end)::float as unused, r.created_at
          from client_receipt r left join invoice i on i.id = r.invoice_id left join project p on p.id = r.project_id
            left join customer_advance a on r.src = 'a' and a.id = r.id left join advance_balance b on b.id = a.id
          where r.workspace_id = ${w}
        ) x
        where ${q.view === 'all' ? sql`true` : sql`type = ${q.view}`}
        order by date desc, created_at desc limit 500`)
    ).rows as Array<{ id: string; type: string; number: number | null; src: string; date: string; reference: string | null; client: string; invoice: string | null; invoice_id: string | null; mode: string; amount: number; refunded: number; unused: number }>;
    // One project payment split across invoices keeps one number: show it once, with every invoice it paid.
    const merged: typeof rows = [];
    for (const r of rows) {
      const same = r.src === 'p' && r.number ? merged.find((m) => m.src === 'p' && m.number === r.number && m.client === r.client) : undefined;
      if (!same) {
        merged.push({ ...r });
        continue;
      }
      same.amount = Number(same.amount) + Number(r.amount);
      same.unused = Number(same.unused) + Number(r.unused);
      if (r.invoice) same.invoice = same.invoice ? `${same.invoice}, ${r.invoice}` : r.invoice;
      if (!same.invoice_id) same.invoice_id = r.invoice_id;
      if (same.type !== r.type) same.type = 'invoice';
    }
    return {
      payments: merged.map((r) => ({ id: r.id, src: r.src, number: r.src === 'a' ? (r.number ? advanceNumber(r.number) : null) : r.number ? `PR-${String(r.number).padStart(4, '0')}` : null, type: r.type, date: r.date, reference: r.reference, clientName: r.client, invoiceNumber: r.invoice, invoiceId: r.invoice_id, mode: r.mode, amount: Number(r.amount), unused: r2(Number(r.unused)) })),
      total: r2(rows.reduce((s, r) => s + Number(r.amount) - Number(r.refunded), 0)),
      paymentModes,
    };
  });

  /** Money received before an invoice (Zoho's Customer Advance): for any client, with what it is for. */
  app.post('/api/customer-advances', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.edit');
    const body = z
      .object({ contactId: z.uuid().nullish(), clientName: z.string().trim().max(160).optional(), projectId: z.uuid().nullish(), receivedOn: z.iso.date(), amount: z.number().positive().max(100_000_000_000), mode: z.enum(paymentModes), reference: text(80), depositTo: text(60), placeOfSupply: z.enum(stateKeys).nullish(), description: text(500) })
      .parse(request.body);
    if (body.receivedOn > istToday()) throw badRequest('A payment cannot be in the future.');
    let clientName = body.clientName ?? '';
    if (body.contactId) {
      const [c] = await db.select().from(contact).where(and(eq(contact.id, body.contactId), eq(contact.workspaceId, ctx.workspace.id)));
      if (!c) throw badRequest('That contact does not exist.');
      clientName = c.company ?? c.name;
    }
    if (!clientName) throw badRequest('Choose the client.');
    const row = await addAdvance(ctx, { contactId: body.contactId ?? null, clientName, projectId: body.projectId ?? null, receivedOn: body.receivedOn, amount: r2(body.amount), mode: body.mode, reference: body.reference, depositTo: body.depositTo, placeOfSupply: body.placeOfSupply ?? (await placeFor(body)), description: body.description });
    return reply.code(201).send({ advance: row });
  });

  /** A client's unpaid invoices, oldest first, with what is due on each (for one payment across several invoices). */
  app.get<{ Params: { id: string } }>('/api/contacts/:id/open-invoices', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.view');
    return { invoices: await openInvoices(ctx.workspace.id, z.uuid().parse(request.params.id)) };
  });

  /**
   * Receive one payment from a client across several invoices (Zoho Books' Record Payment): the amount settles the
   * invoices as split, or oldest first when no split is given, and anything left over is kept as the client's advance.
   * Every split is checked before anything is recorded.
   */
  app.post('/api/payments/receive', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.edit');
    const body = z
      .object({
        contactId: z.uuid(),
        amount: z.number().positive('Enter the amount received.').max(100_000_000_000),
        receivedOn: z.iso.date(),
        mode: z.enum(paymentModes),
        reference: text(80),
        depositTo: text(60),
        /** What the part kept as an advance is for; printed on its receipt. */
        description: text(500),
        allocations: z.array(z.object({ invoiceId: z.uuid(), amount: z.number().min(0).max(100_000_000_000) })).max(200).optional(),
      })
      .parse(request.body);
    if (body.receivedOn > istToday()) throw badRequest('A payment cannot be in the future.');
    const [c] = await db.select().from(contact).where(and(eq(contact.id, body.contactId), eq(contact.workspaceId, ctx.workspace.id)));
    if (!c) throw badRequest('That contact does not exist.');
    const open = await openInvoices(ctx.workspace.id, c.id);
    let plan: Array<{ invoiceId: string; amount: number }>;
    if (body.allocations) {
      plan = body.allocations.filter((a) => a.amount > 0).map((a) => ({ invoiceId: a.invoiceId, amount: r2(a.amount) }));
      if (new Set(plan.map((a) => a.invoiceId)).size !== plan.length) throw badRequest('Each invoice can appear once.');
    } else {
      let left = body.amount;
      plan = [];
      for (const o of open) {
        if (left <= 0.005) break;
        let amt = r2(Math.min(left, o.due));
        if (o.projectId) amt = Math.floor(amt);
        if (amt > 0) plan.push({ invoiceId: o.id, amount: amt });
        left = r2(left - amt);
      }
    }
    const applied = r2(plan.reduce((s, a) => s + a.amount, 0));
    if (applied > body.amount + 0.005) throw badRequest(`The split adds up to ${inr(applied)}, more than the ${inr(body.amount)} received.`);
    for (const a of plan) {
      const o = open.find((x) => x.id === a.invoiceId);
      if (!o) throw badRequest('One of the invoices is not an unpaid invoice of this client.');
      if (a.amount > o.due + 0.005) throw badRequest(`Only ${inr(o.due)} is due on ${o.number}.`);
      if (o.projectId && !Number.isInteger(a.amount)) throw badRequest(`Enter whole rupees for ${o.number}.`);
    }
    const note = [body.description, plan.length > 1 || applied < body.amount ? `Part of one payment of ${inr(body.amount)}` : null].filter(Boolean).join(' · ') || null;
    for (const a of plan) {
      const inv = await loadInvoice(ctx, a.invoiceId);
      await recordInvoicePayment(ctx.workspace.id, ctx.user.id, inv, { amount: a.amount, tds: 0, bankCharges: 0, receivedOn: body.receivedOn, mode: body.mode, reference: body.reference, note, depositTo: body.depositTo });
    }
    const extra = r2(body.amount - applied);
    // Money over what is billed belongs to the job it was paid for, or to the client's only running job, so the project,
    // its next invoice and the client's page count it. With several jobs it stays on the client's account.
    const jobs = new Set(plan.map((a) => open.find((o) => o.id === a.invoiceId)?.projectId ?? null));
    const running = await db.select({ id: project.id }).from(project).where(and(eq(project.workspaceId, ctx.workspace.id), eq(project.contactId, c.id), inArray(project.status, ['planning', 'in_progress', 'on_hold']))).limit(2);
    const jobId = jobs.size === 1 && [...jobs][0] ? [...jobs][0]! : jobs.size === 0 && running.length === 1 ? running[0]!.id : null;
    const advance =
      extra > 0.005
        ? await addAdvance(ctx, { contactId: c.id, clientName: c.company ?? c.name, projectId: jobId, receivedOn: body.receivedOn, amount: extra, mode: body.mode, reference: body.reference, depositTo: body.depositTo, placeOfSupply: await placeFor({ projectId: jobId, contactId: c.id }), description: body.description ?? (applied ? `Left over from one payment of ${inr(body.amount)}` : null) })
        : null;
    if (advance?.projectId && !body.allocations) await applyProjectCredits(advance.projectId);
    return reply.code(201).send({ applied: plan, advance });
  });

  app.get<{ Params: { id: string } }>('/api/customer-advances/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.view');
    const id = z.uuid().safeParse(request.params.id);
    if (!id.success) throw notFound('Payment');
    const [a] = await db.select().from(customerAdvance).where(and(eq(customerAdvance.id, id.data), eq(customerAdvance.workspaceId, ctx.workspace.id)));
    if (!a) throw notFound('Payment');
    const used = await db.select({ amount: invoicePayment.amount, receivedOn: invoicePayment.receivedOn, invoiceId: invoice.id, number: invoice.number }).from(invoicePayment).innerJoin(invoice, eq(invoice.id, invoicePayment.invoiceId)).where(eq(invoicePayment.advanceId, a.id));
    // The same transfer typed on the project too: it is counted here, and what it settled is used from this advance.
    const same = await db
      .select({ id: projectPayment.id, number: projectPayment.number, amount: projectPayment.amount, receivedOn: projectPayment.receivedOn, projectName: project.name, invoiceId: invoice.id, invoiceNumber: invoice.number })
      .from(projectPayment)
      .innerJoin(project, eq(project.id, projectPayment.projectId))
      .leftJoin(invoice, eq(invoice.id, projectPayment.invoiceId))
      .where(eq(projectPayment.advanceId, a.id));
    used.push(...same.flatMap((t) => (t.invoiceId ? [{ amount: t.amount, receivedOn: t.receivedOn, invoiceId: t.invoiceId, number: t.invoiceNumber }] : [])));
    const [left] = (await db.execute(sql`select balance::float as balance from advance_balance where id = ${a.id}`)).rows as Array<{ balance: number }>;
    const sameAs = same.map((t) => ({ id: t.id, number: t.number ? `PR-${String(t.number).padStart(4, '0')}` : null, projectName: t.projectName }));
    return { refunds: await refundsOf({ advanceId: a.id }), advance: { ...a, number: advanceNumber(a.number) }, used, sameAs, balance: r2(Number(left?.balance ?? 0)), firm: firmDetails(await firmFor(ctx, a.projectId)) };
  });

  /** Use advances on an invoice (Zoho's Credits/Retainers Available > Apply). */
  app.post<{ Params: { id: string } }>('/api/invoices/:id/apply-advances', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.edit');
    const inv = await loadInvoice(ctx, request.params.id);
    if ((inv.kind !== 'tax' && inv.kind !== 'debit_note') || (inv.status !== 'issued' && inv.status !== 'partly_paid')) throw badRequest('Advances can be used on an unpaid tax invoice.');
    const { lines } = z.object({ lines: z.array(z.object({ advanceId: z.uuid(), amount: z.number().positive() })).min(1) }).parse(request.body);
    const open = await openAdvances(ctx.workspace.id, { contactId: inv.contactId, clientName: inv.clientName });
    const paid = (await paidByInvoice([inv.id])).get(inv.id) ?? 0;
    let left = r2(Number(inv.total) - paid);
    for (const l of lines) {
      const a = open.find((x) => x.id === l.advanceId);
      if (!a) throw badRequest('That advance is not available for this client.');
      if (l.amount > a.balance + 0.005) throw badRequest(`Only ${rupees(a.balance)} is left on ${advanceNumber(a.number)}.`);
      if (l.amount > left + 0.005) throw badRequest(`Only ${rupees(left)} is due on this invoice.`);
      left = r2(left - l.amount);
    }
    for (const l of lines) {
      const a = open.find((x) => x.id === l.advanceId)!;
      await db.insert(invoicePayment).values({ invoiceId: inv.id, amount: r2(l.amount), tds: 0, receivedOn: istToday(), mode: a.mode, reference: advanceNumber(a.number), note: 'From advance', advanceId: a.id, createdBy: ctx.user.id });
      await logPurchase(ctx.workspace.id, 'invoice', inv.id, `${rupees(l.amount)} used from advance ${advanceNumber(a.number)}`, ctx.user.id);
    }
    await settle(inv);
    return { ok: true };
  });

  app.get<{ Params: { id: string } }>('/api/invoices/:id/advances', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.view');
    const inv = await loadInvoice(ctx, request.params.id);
    const open = await openAdvances(ctx.workspace.id, { contactId: inv.contactId, clientName: inv.clientName });
    return { advances: open.filter((a) => a.retainerId !== inv.id).map((a) => ({ id: a.id, number: advanceNumber(a.number), receivedOn: a.receivedOn, balance: a.balance, retainer: Boolean(a.retainerId), description: a.description })) };
  });

  /** Money returned from an unused advance (Zoho's Refund). */
  app.post<{ Params: { id: string } }>('/api/customer-advances/:id/refund', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.edit');
    const id = z.uuid().safeParse(request.params.id);
    if (!id.success) throw notFound('Payment');
    const [a] = await db.select({ id: customerAdvance.id }).from(customerAdvance).where(and(eq(customerAdvance.id, id.data), eq(customerAdvance.workspaceId, ctx.workspace.id)));
    if (!a) throw notFound('Payment');
    const done = await refundAdvance(ctx, a.id, request.body);
    return { ok: true, left: done.left };
  });

  // ---------- Recurring invoices ----------
  /** What each invoice of a profile comes to, shown in the list and on its own page. */
  const eachInvoice = (items: (typeof recurringInvoice.$inferSelect)['items']) => Math.round(items.reduce((s, i) => s + i.quantity * i.rate * (1 - i.discountPercent / 100) * (1 + i.gstRate / 100), 0));

  app.get('/api/recurring-invoices', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.view');
    const rows = await db
      .select({ r: recurringInvoice, made: sql<number>`(select count(*) from invoice i where i.recurring_id = "recurring_invoice"."id")::int` })
      .from(recurringInvoice)
      .where(eq(recurringInvoice.workspaceId, ctx.workspace.id))
      .orderBy(desc(recurringInvoice.createdAt));
    return {
      profiles: rows.map(({ r, made }) => {
        const taxable = r.items.reduce((s, i) => s + i.quantity * i.rate * (1 - i.discountPercent / 100), 0);
        return { ...r, made, taxable: r2(taxable), amount: eachInvoice(r.items) };
      }),
    };
  });

  app.get<{ Params: { id: string } }>('/api/recurring-invoices/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.view');
    const r = await loadProfile(ctx, request.params.id);
    const children = await db.select({ id: invoice.id, number: invoice.number, status: invoice.status, invoiceDate: invoice.invoiceDate, dueDate: invoice.dueDate, total: invoice.total }).from(invoice).where(eq(invoice.recurringId, r.id)).orderBy(desc(invoice.invoiceDate));
    const paid = await paidByInvoice(children.map((c) => c.id));
    return { profile: { ...r, amount: eachInvoice(r.items) }, invoices: children.map((c) => ({ ...c, total: Number(c.total), balance: c.status === 'issued' || c.status === 'partly_paid' ? r2(Number(c.total) - (paid.get(c.id) ?? 0)) : 0 })) };
  });

  app.post('/api/recurring-invoices', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.create');
    const body = recurringBody.parse(request.body);
    if (body.endsOn && body.endsOn < body.startOn) throw badRequest('The end date must be after the start date.');
    const [row] = await db
      .insert(recurringInvoice)
      .values({ ...body, placeOfSupply: body.placeOfSupply ?? (await placeFor(body)), workspaceId: ctx.workspace.id, nextOn: body.startOn, createdBy: ctx.user.id })
      .returning();
    return reply.code(201).send({ profile: row });
  });

  app.put<{ Params: { id: string } }>('/api/recurring-invoices/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.edit');
    const r = await loadProfile(ctx, request.params.id);
    const body = recurringBody.parse(request.body);
    const next = r.lastOn ? step(r.lastOn, body.every, body.unit) : body.startOn;
    const [row] = await db.update(recurringInvoice).set({ ...body, nextOn: r.status === 'active' ? next : r.nextOn }).where(eq(recurringInvoice.id, r.id)).returning();
    return { profile: row };
  });

  /** Stop or resume a profile; make the next invoice now (Zoho's Create Invoice, tagged as made ahead). */
  app.post<{ Params: { id: string } }>('/api/recurring-invoices/:id/action', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.edit');
    const r = await loadProfile(ctx, request.params.id);
    const { action } = z.object({ action: z.enum(['stop', 'resume', 'create']) }).parse(request.body);
    if (action === 'stop') await db.update(recurringInvoice).set({ status: 'stopped' }).where(eq(recurringInvoice.id, r.id));
    if (action === 'resume') {
      let next = r.nextOn ?? istToday();
      while (next < istToday()) next = step(next, r.every, r.unit);
      await db.update(recurringInvoice).set({ status: 'active', nextOn: next }).where(eq(recurringInvoice.id, r.id));
    }
    if (action === 'create') {
      const made = await runProfile(r, true);
      return { invoice: made };
    }
    return { ok: true };
  });

  app.delete<{ Params: { id: string } }>('/api/recurring-invoices/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.delete');
    const r = await loadProfile(ctx, request.params.id);
    await db.delete(recurringInvoice).where(eq(recurringInvoice.id, r.id));
    return reply.code(204).send();
  });

  // ---------- Approvals and settings ----------
  /** An owner approves an invoice waiting for approval (it is then numbered and issued), or sends it back to draft. */
  app.post<{ Params: { id: string } }>('/api/invoices/:id/approval', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.edit');
    const inv = await loadInvoice(ctx, request.params.id);
    if (!approvesFor(ctx, inv.submittedBy, 'invoices.edit')) throw forbidden('This invoice is approved by the manager of the person who sent it, or an owner.');
    if (inv.status !== 'pending_approval') throw badRequest('This invoice is not waiting for approval.');
    const body = z.object({ decision: z.enum(['approve', 'reject']), reason: text(500) }).parse(request.body);
    if (body.decision === 'reject') {
      if (!body.reason) throw badRequest('Say why, so the invoice can be changed.');
      await db.update(invoice).set({ status: 'draft' }).where(eq(invoice.id, inv.id));
      await logPurchase(ctx.workspace.id, 'invoice', inv.id, `Sent back to draft: ${body.reason}`, ctx.user.id);
      await notify([inv.submittedBy], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'rejected', action: `sent back the invoice to ${inv.clientName}`, recordType: 'invoice', recordLabel: inv.clientName, link: `/app/invoices/${inv.id}`, snippet: body.reason });
      return { ok: true };
    }
    if (inv.invoiceDate > istToday()) throw badRequest('A tax invoice cannot be dated in the future.');
    await db.update(invoice).set({ approvedAt: now(), approvedBy: ctx.user.id }).where(eq(invoice.id, inv.id));
    const row = await numberAndIssue(ctx.workspace.id, inv);
    await logPurchase(ctx.workspace.id, 'invoice', inv.id, `Approved and issued as ${row.number}`, ctx.user.id);
    await notify([inv.submittedBy], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'accepted', action: `approved invoice ${row.number} to ${inv.clientName}`, recordType: 'invoice', recordLabel: `${row.number} ${inv.clientName}`, link: `/app/invoices/${inv.id}` });
    return { invoice: row };
  });

  app.put('/api/invoice-settings', async (request) => {
    const ctx = await requireMember(request);
    if (ctx.role.key !== OWNER_ROLE_KEY) throw forbidden('Only an owner can change invoice settings.');
    const body = z.object({ invoiceApprovalLimit: z.number().int().min(0).max(1_000_000_000).nullable(), invoiceTemplate: z.enum(['standard', 'compact', 'detailed']) }).parse(request.body);
    await db.update(workspace).set(body).where(eq(workspace.id, ctx.workspace.id));
    return body;
  });

  // ---------- Online payment ----------
  app.get('/api/payment-gateway', async (request) => {
    const ctx = await requireMember(request);
    return { razorpay: razorpayOn(), payu: Boolean(ctx.workspace.payuKey && ctx.workspace.payuSalt) };
  });

  /** The client presses Pay now on the shared invoice: a Razorpay page for what is due. */
  app.post<{ Params: { token: string } }>('/api/public/invoices/:token/pay', async (request) => {
    if (!/^[A-Za-z0-9_-]{20,40}$/.test(request.params.token)) throw notFound('Invoice');
    const [row] = await db.select({ inv: invoice, w: workspace }).from(invoice).innerJoin(workspace, eq(workspace.id, invoice.workspaceId)).where(eq(invoice.shareToken, request.params.token));
    if (!row || (row.inv.status !== 'issued' && row.inv.status !== 'partly_paid')) throw notFound('Invoice');
    const { due: balance } = await askOn(row.inv, (await invoiceFigures([row.inv.id])).get(row.inv.id), await billedTo(row.inv));
    if (balance <= 0) throw badRequest('This invoice is already paid.');
    // The firm's own PayU account first (the browser posts this form to PayU), else a Razorpay link.
    const form = await invoiceCheckout(row.inv, row.w, balance);
    if (form) return { form };
    // A link asks for the amount it was made with, so once part is paid a fresh one is made.
    const whole = Math.abs(Number(row.inv.total) - balance) < 0.005;
    return { url: await payLink(whole ? row.inv : { ...row.inv, payLinkId: null, payLinkUrl: null }, balance, row.w.legalName || row.w.name) };
  });

  // Razorpay webhooks are checked against the raw body, so this one route reads JSON as text.
  await app.register(async (scoped) => {
    scoped.removeContentTypeParser('application/json');
    scoped.addContentTypeParser('application/json', { parseAs: 'string' }, (_req, raw, done) => done(null, raw));
    scoped.post('/api/public/razorpay/webhook', async (request, reply) => {
      const raw = String(request.body ?? '');
      const sig = String(request.headers['x-razorpay-signature'] ?? '');
      if (!env.RAZORPAY_WEBHOOK_SECRET) throw notFound('Webhook');
      const expected = createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET).update(raw).digest('hex');
      if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return reply.code(400).send({ ok: false });
      const event = JSON.parse(raw) as { event?: string; payload?: { payment_link?: { entity?: { notes?: { invoiceId?: string } } }; payment?: { entity?: { id?: string; amount?: number; method?: string; created_at?: number } } } };
      if (event.event !== 'payment_link.paid') return { ok: true };
      const invoiceId = event.payload?.payment_link?.entity?.notes?.invoiceId;
      const pay = event.payload?.payment?.entity;
      if (!invoiceId || !pay?.id || !pay.amount) return { ok: true };
      const [inv] = await db.select().from(invoice).where(eq(invoice.id, invoiceId));
      if (!inv) return { ok: true };
      // Webhooks can arrive twice: one payment is recorded once.
      const [seenI] = await db.select({ id: invoicePayment.id }).from(invoicePayment).where(eq(invoicePayment.gatewayPaymentId, pay.id));
      const [seenP] = await db.select({ id: projectPayment.id }).from(projectPayment).where(eq(projectPayment.reference, pay.id));
      if (seenI || seenP) return { ok: true };
      const amount = r2(pay.amount / 100);
      const day = new Date(((pay.created_at ?? Date.now() / 1000) * 1000) + 330 * 60_000).toISOString().slice(0, 10);
      await recordInvoicePayment(inv.workspaceId, null, inv, { amount: inv.projectId ? Math.round(amount) : amount, tds: 0, bankCharges: 0, receivedOn: day, mode: 'online', reference: pay.id, note: `Razorpay ${pay.method ?? ''}`.trim(), gatewayPaymentId: pay.id });
      await db.update(invoice).set({ payLinkId: null, payLinkUrl: null }).where(eq(invoice.id, inv.id));
      await logPurchase(inv.workspaceId, 'invoice', inv.id, `Paid online: ${rupees(amount)} (Razorpay ${pay.id})`, null);
      await notify([inv.createdBy, ...(await ownerIds(inv.workspaceId))], { workspaceId: inv.workspaceId, actorId: null, kind: 'payment', action: `${inv.clientName} paid ${rupees(amount)} online`, recordType: 'invoice', recordLabel: `${inv.number} ${inv.clientName}`, link: `/app/invoices/${inv.id}`, snippet: `Invoice ${inv.number}` });
      return { ok: true };
    });
  });

  // ---------- Client statement ----------
  /**
   * A client's statement (Zoho Books' customer statement): invoices and credit notes, every payment and advance, and
   * the balance after each, for a period, with the opening balance from before it. Counts what the figures count.
   */
  app.get<{ Params: { id: string } }>('/api/contacts/:id/statement', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.view');
    const id = z.uuid().safeParse(request.params.id);
    if (!id.success) throw notFound('Contact');
    const [c] = await db.select().from(contact).where(and(eq(contact.id, id.data), eq(contact.workspaceId, ctx.workspace.id)));
    if (!c) throw notFound('Contact');
    const today = istToday();
    const fy = (() => {
      const [y, m] = today.split('-').map(Number) as [number, number];
      return `${m >= 4 ? y : y - 1}-04-01`;
    })();
    const q = z.object({ from: z.iso.date().default(fy), to: z.iso.date().default(today) }).refine((x) => x.from <= x.to, 'The start date is after the end date.').parse(request.query);
    const lines = (
      await db.execute(sql`
        select * from (
          -- A retainer only asks for an advance, so it is owed until it is paid; the money then shows as the advance.
          select i.invoice_date as date, case when i.kind = 'credit_note' then 'credit' else 'invoice' end as kind, i.number as ref,
            case when i.kind = 'credit_note' then 0 when i.kind = 'retainer' then f.due else i.total end::float as debit, case when i.kind = 'credit_note' then i.total else 0 end::float as credit, i.share_token as token
          from invoice i join figures_invoice f on f.id = i.id left join project pr on pr.id = i.project_id
          where i.workspace_id = ${ctx.workspace.id} and coalesce(i.contact_id, pr.contact_id) = ${c.id} and i.kind in ('tax', 'retainer', 'credit_note', 'debit_note') and i.status not in ('draft', 'void', 'pending_approval') and (i.kind <> 'retainer' or f.due > 0)
          union all
          -- Each payment once; parts of one payment split over invoices are one line.
          select r.received_on, case when r.src = 'a' then 'advance' else 'payment' end,
            concat(case when r.src = 'a' then 'ADV-' else 'PR-' end, lpad(r.number::text, 4, '0'), ' ', upper(replace(r.mode, '_', ' ')), case when r.reference is not null then concat(', ', r.reference) end, case when r.src = 'p' and bool_or(i.id is null) then concat(' (', string_agg(i.number, ', '), case when count(i.number) > 0 then ', ' end, 'advance)') when count(i.number) > 0 then concat(' (', string_agg(i.number, ', '), ')') end), 0, sum(r.amount + r.refunded)::float, null
          from client_receipt r left join invoice i on i.id = r.invoice_id
          where r.workspace_id = ${ctx.workspace.id} and r.contact_id = ${c.id} and r.amount + r.refunded > 0
          group by r.src, coalesce(r.number::text, r.id::text), r.number, r.received_on, r.mode, r.reference
          union all
          select f.refunded_on, 'refund', concat('RF-', lpad(f.number::text, 4, '0'), ' ', upper(f.mode), case when f.reference is not null then concat(', ', f.reference) end), 0, -sum(f.amount)::float, null
          from client_refund f join client_receipt r on (r.src = 'p' and r.id = f.payment_id) or (r.src = 'a' and r.id = f.advance_id)
          where f.workspace_id = ${ctx.workspace.id} and r.contact_id = ${c.id} group by f.number, f.refunded_on, f.mode, f.reference
        ) t where t.date <= ${q.to}::date order by t.date, (t.kind = 'refund'), t.debit desc`)
    ).rows as Array<{ date: string | Date; kind: string; ref: string | null; debit: number; credit: number; token: string | null }>;
    const day = (d: string | Date) => (typeof d === 'string' ? d.slice(0, 10) : new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 10));
    const all = lines.map((l) => ({ date: day(l.date), kind: l.kind, ref: l.ref ?? '', debit: r2(Number(l.debit)), credit: r2(Number(l.credit)), token: l.token }));
    const opening = r2(all.filter((l) => l.date < q.from).reduce((s, l) => s + l.debit - l.credit, 0));
    let running = opening;
    const rows = all.filter((l) => l.date >= q.from).map((l) => ({ ...l, balance: (running = r2(running + l.debit - l.credit)) }));
    return {
      client: { id: c.id, name: c.company ?? c.name, gstin: c.gstin, address: c.address, email: c.email },
      firm: firmDetails(ctx.workspace),
      from: q.from,
      to: q.to,
      opening,
      rows,
      closing: running,
      // What makes up the balance today: bills not paid, less money held for work not billed yet.
      ...(q.to >= today ? await (async () => {
        const f = (await contactFigures([c.id])).get(c.id);
        return { unpaid: f?.due ?? 0, advance: r2((f?.advanceUnused ?? 0) + (f?.unapplied ?? 0)) };
      })() : {}),
      invoiced: r2(rows.reduce((s, l) => s + l.debit, 0)),
      received: r2(rows.reduce((s, l) => s + l.credit, 0)),
    };
  });

  // ---------- Client portal ----------
  /** The client's own link: create it, or turn it off. */
  app.post<{ Params: { id: string } }>('/api/contacts/:id/portal', async (request) => {
    const ctx = await requireMember(request);
    const id = z.uuid().safeParse(request.params.id);
    if (!id.success) throw notFound('Contact');
    const { enabled } = z.object({ enabled: z.boolean().default(true) }).parse(request.body ?? {});
    const [c] = await db.select().from(contact).where(and(eq(contact.id, id.data), eq(contact.workspaceId, ctx.workspace.id)));
    if (!c) throw notFound('Contact');
    // A vendor's page shows orders and bills; a client's, invoices.
    const vendor = await isVendor(c);
    assertCan(ctx, vendor ? 'purchase.view' : 'invoices.view');
    if (vendor && !ctx.permissions.has('costs.view')) throw forbidden('A vendor’s page shows prices, so someone who can see them has to share it.');
    const [existing] = await db.select().from(clientPortal).where(eq(clientPortal.contactId, c.id));
    if (existing) {
      const [row] = await db.update(clientPortal).set({ enabled }).where(eq(clientPortal.contactId, c.id)).returning();
      return { token: row!.token, enabled: row!.enabled, phone: c.phone, name: c.company ?? c.name };
    }
    const [row] = await db.insert(clientPortal).values({ workspaceId: ctx.workspace.id, contactId: c.id, token: randomBytes(18).toString('base64url'), enabled }).returning();
    return { token: row!.token, enabled: row!.enabled, phone: c.phone, name: c.company ?? c.name };
  });

  app.get<{ Params: { token: string } }>('/api/public/portal/:token', async (request, reply) => {
    if (!/^[A-Za-z0-9_-]{20,40}$/.test(request.params.token)) throw notFound('Page');
    const [row] = await db.select({ p: clientPortal, c: contact, w: workspace }).from(clientPortal).innerJoin(contact, eq(contact.id, clientPortal.contactId)).innerJoin(workspace, eq(workspace.id, clientPortal.workspaceId)).where(eq(clientPortal.token, request.params.token));
    if (!row || !row.p.enabled) throw notFound('Page');
    reply.header('Cache-Control', 'no-store');
    reply.header('X-Robots-Tag', 'noindex');
    // The team's own look at the page (Open the page, ?preview=1) is not the client's visit.
    if ((request.query as { preview?: string }).preview !== '1') await db.update(clientPortal).set({ lastSeenAt: now() }).where(eq(clientPortal.id, row.p.id));
    if (await isVendor(row.c)) return { kind: 'vendor' as const, firm: { ...firmDetails(row.w), bank: { name: null, number: null, ifsc: null, bank: null, branch: null, upi: null } }, brand: brand(row.w, true), client: { name: row.c.company ?? row.c.name }, vendor: await vendorPortal(row.w, row.c.id) };
    const money = shows(row.w, 'invoices');
    const invs = !money ? [] : await db
      .select()
      .from(invoice)
      .where(and(eq(invoice.workspaceId, row.w.id), eq(invoice.contactId, row.c.id), sql`${invoice.status} in ('issued', 'partly_paid', 'paid', 'written_off')`, inArray(invoice.kind, ['tax', 'retainer', 'credit_note', 'debit_note'])))
      .orderBy(desc(invoice.invoiceDate));
    // Every invoice on the page opens on its own shared link, so make one where it is missing.
    for (const i of invs) {
      if (!i.shareToken) {
        i.shareToken = randomBytes(18).toString('base64url');
        await db.update(invoice).set({ shareToken: i.shareToken }).where(and(eq(invoice.id, i.id), isNull(invoice.shareToken)));
      }
    }
    // What is asked on each is what its own page asks: the balance, less money on account.
    const asked = await askedNow(row.w.id, row.c.id);
    const { dues, used } = asked;
    const figs = await invoiceFigures(invs.map((i) => i.id));
    const list = invs.map((i) => {
      return { number: i.number, kind: i.kind, invoiceDate: i.invoiceDate, dueDate: i.dueDate, status: i.status, credited: figs.get(i.id)?.credited ?? 0, paid: figs.get(i.id)?.received ?? 0, total: Number(i.total), balance: dues.get(i.id)?.due ?? 0, token: i.shareToken };
    });
    const projects = await db.select({ id: project.id, name: project.name, status: project.status, clientToken: project.clientToken }).from(project).where(and(eq(project.workspaceId, row.w.id), eq(project.contactId, row.c.id)));
    const cf = (await contactFigures([row.c.id])).get(row.c.id);
    const credit = r2((cf?.advanceUnused ?? 0) + (cf?.unapplied ?? 0));
    const payments = !money ? [] : (
      await db.execute(sql`select case when src = 'a' then null else number end as number, received_on as date, mode, (amount + refunded)::float as amount from client_receipt where contact_id = ${row.c.id} and amount + refunded > 0 order by date desc limit 100`)
    ).rows as Array<{ number: number | null; date: string; mode: string; amount: number }>;
    // A payment split across invoices is still one payment to the client.
    for (let i = payments.length - 1; i > 0; i--) {
      const first = payments.findIndex((p) => p.number !== null && p.number === payments[i]!.number);
      if (first !== -1 && first < i) {
        payments[first]!.amount = Number(payments[first]!.amount) + Number(payments[i]!.amount);
        payments.splice(i, 1);
      }
    }
    const due = money ? asked.due : 0;
    return {
      kind: 'client' as const,
      brand: brand(row.w),
      quotes: await clientQuotes(row.w, row.c.id),
      documents: await clientDocuments(row.w, { contactId: row.c.id }),
      showsMoney: money,
      firm: firmDetails(row.w),
      client: { name: row.c.company ?? row.c.name },
      payable: !money ? 0 : due,
      // Shown only when nothing is asked: otherwise it is already counted in what is left to pay.
      credit: money && due <= 0 ? Math.max(0, r2(credit - used)) : 0,
      payments: payments.map((p) => ({ number: p.number ? `PR-${String(p.number).padStart(4, '0')}` : null, date: p.date, mode: p.mode, amount: Number(p.amount) })),
      refunds: money ? (await refundsOf({ contactId: row.c.id })).map(({ byName: _b, id: _i, ...f }) => f) : [],
      invoices: list,
      projects: projects.map((p) => ({ name: p.name, status: p.status, token: p.clientToken })),
      online: razorpayOn() || Boolean(row.w.payuKey && row.w.payuSalt),
    };
  });

  // ---------- GST e-invoicing ----------
  /** The IRP's JSON for one invoice or several (?ids=), to upload on the e-invoice portal or through a GSP. */
  app.get('/api/invoices/einvoice.json', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.view');
    const { ids } = z.object({ ids: z.string().min(1) }).parse(request.query);
    const list = ids.split(',').filter((x) => z.uuid().safeParse(x).success).slice(0, 100);
    const out = [];
    for (const id of list) {
      const inv = await loadInvoice(ctx, id);
      if (inv.status === 'draft' || inv.status === 'void' || inv.status === 'pending_approval' || (inv.kind !== 'tax' && inv.kind !== 'credit_note' && inv.kind !== 'debit_note')) continue;
      const items = await db.select().from(invoiceItem).where(eq(invoiceItem.invoiceId, inv.id)).orderBy(asc(invoiceItem.position));
      const firm = await firmAt(ctx.workspace, inv.branchId);
      if (!firm.gstin) throw badRequest(firm.branchName && ctx.workspace.gstin ? `Add the GSTIN of ${firm.branchName} in Settings > Branches first.` : 'Add your organization’s GSTIN in Settings first.');
      out.push(einvoiceJson(firm, inv, items));
    }
    if (!out.length) throw badRequest('Choose issued tax invoices or credit notes.');
    reply.header('Content-Disposition', `attachment; filename="einvoice-${istToday()}.json"`);
    return out;
  });

  /** Record the IRN, acknowledgement and signed QR the IRP returned; or mark the e-invoice cancelled. */
  app.put<{ Params: { id: string } }>('/api/invoices/:id/irn', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.edit');
    const inv = await loadInvoice(ctx, request.params.id);
    const body = z
      .object({ cancel: z.boolean().default(false), irn: z.string().trim().regex(/^[0-9a-f]{64}$/i, 'The IRN is 64 letters and digits.').optional(), ackNo: z.string().trim().regex(/^\d{10,20}$/, 'The acknowledgement number is digits.').optional(), ackDate: z.string().trim().optional(), signedQr: z.string().trim().min(20, 'Paste the signed QR code text.').max(4000).optional() })
      .parse(request.body);
    if (body.cancel) {
      if (!inv.irn) throw badRequest('This invoice has no IRN.');
      // The IRP allows cancelling within 24 hours of the acknowledgement.
      if (inv.irnAckDate && now().getTime() - inv.irnAckDate.getTime() > 24 * 3600 * 1000) throw badRequest('An e-invoice can only be cancelled within 24 hours. Raise a credit note instead.');
      await db.update(invoice).set({ irnCancelledAt: now() }).where(eq(invoice.id, inv.id));
      await logPurchase(ctx.workspace.id, 'invoice', inv.id, 'E-invoice (IRN) cancelled', ctx.user.id);
      return { ok: true };
    }
    if (inv.status === 'draft' || inv.status === 'void' || inv.status === 'pending_approval') throw badRequest('Issue the invoice first.');
    if (!body.irn || !body.ackNo || !body.signedQr) throw badRequest('Enter the IRN, acknowledgement number and signed QR code.');
    const ack = body.ackDate ? new Date(body.ackDate) : now();
    if (Number.isNaN(ack.getTime())) throw badRequest('Enter the acknowledgement date and time.');
    await db.update(invoice).set({ irn: body.irn.toLowerCase(), irnAckNo: body.ackNo, irnAckDate: ack, irnQr: body.signedQr, irnCancelledAt: null }).where(eq(invoice.id, inv.id));
    await logPurchase(ctx.workspace.id, 'invoice', inv.id, `E-invoice registered: IRN ${body.irn.slice(0, 12)}…, Ack ${body.ackNo}`, ctx.user.id);
    return { ok: true };
  });
}

async function loadProfile(ctx: WorkspaceContext, id: string) {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) throw notFound('Recurring invoice');
  const [r] = await db.select().from(recurringInvoice).where(and(eq(recurringInvoice.id, parsed.data), eq(recurringInvoice.workspaceId, ctx.workspace.id)));
  if (!r) throw notFound('Recurring invoice');
  return r;
}
