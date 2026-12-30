import { randomInt } from 'node:crypto';
import { firmAt, firmFor, seriesOf } from '../lib/branches.js';
import { approvesFor, askedFor, visiblePeople } from '../lib/record-access.js';
import { invoiceLines } from '../lib/quote-lines.js';
import { tallyExport } from '../lib/tally.js';
import { recordNumber } from '../lib/search.js';
// Invoices: GST tax invoices and proforma invoices for clients. A draft gets its number only when it is
// issued, so numbers run without gaps inside each financial year (GST rule 46). Payments on a project's
// invoice are recorded in the project's payments, so the project page, reports and the invoice agree.
import { randomBytes } from 'node:crypto';
import { createReadStream } from 'node:fs';
import path from 'node:path';
import { and, asc, desc, eq, ilike, inArray, or, sql, type SQL } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { invoiceFigures, onAccount, projectFigures, projectReceipts, schedule, scheduleDues } from '../lib/figures.js';
import { stepDues } from '../lib/milestones.js';
import { env } from '../env.js';
import { emailEnabled, sendMail, simpleEmail } from '../lib/mail.js';
import { branch, contact, customerAdvance, expense, invoice, invoiceItem, invoicePayment, project, projectMilestone, projectPayment, quotation, user, workspace } from '../db/schema/index.js';
import { logPurchase, nextReceiptNumber, ownerIds, purchaseHistory, rupees } from '../lib/purchase-log.js';
import { notify } from '../lib/notify.js';
import { OWNER_ROLE_KEY } from '../access/default-roles.js';
import { now } from '../lib/clock.js';
import { normalizePhone } from '../lib/phone.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, forbidden, HttpError, notFound } from '../lib/errors.js';
import { isValidGstin, stateKeys } from '../modules/india.js';
import { receivedBetween } from '../lib/refunds.js';
import { clientDues } from '../lib/client-money.js';
import { assertPlace, jobPlace, placeConflicts, quotePlace, stateOfContact } from '../lib/place-of-supply.js';
import { allGstRates, lineAmount, quoteTotals, units } from '../modules/quote-math.js';
import { filePath } from './media.js';
import { firmDetails, quoteNumber } from './quotations.js';
import { assertNotBilled, invoiceFor, startedFrom } from '../lib/already-billed.js';

export type Invoice = typeof invoice.$inferSelect;
const paymentModes = ['upi', 'neft', 'rtgs', 'imps', 'cheque', 'cash', 'card'] as const;
const text = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null);
const istToday = () => new Date(now().getTime() + 330 * 60_000).toISOString().slice(0, 10);
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const inr = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

/** Indian financial year (April to March) of a date, as 2026-27. */
export function financialYear(isoDate: string) {
  const [y, m] = isoDate.split('-').map(Number) as [number, number];
  const start = m >= 4 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}
type Kind = 'tax' | 'proforma' | 'credit_note' | 'debit_note' | 'retainer';
/** Documents the client pays: tax invoices and debit notes (a debit note is collected like an invoice). */
const payable = (k: string) => k === 'tax' || k === 'debit_note';
const numberStart: Record<Kind, [string, string]> = { tax: ['INV', 'IN'], proforma: ['PI', 'PI'], retainer: ['RET', 'RT'], debit_note: ['DN', 'DN'], credit_note: ['CN', 'CN'] };
/**
 * INV/2026-27/0001, or BLR-IN/2627/0001 from a branch. GST allows 16 characters and any number of series, as long as each
 * number is used once in the year (CGST Rule 46), so a branch's own series is written shorter.
 */
export const invoiceNumber = (kind: Kind, fy: string, seq: number, series = '') => {
  const n = String(seq).padStart(4, '0');
  const short = `${fy.slice(2, 4)}${fy.slice(5)}`;
  return series ? `${series}-${numberStart[kind][1]}/${short}/${n}` : `${numberStart[kind][0]}/${short}/${n}`;
};

/** Where an organization's count begins: chosen once, five digits (four in a branch series, to stay within GST's 16). */
async function startNumber(tx: Parameters<Parameters<typeof db.transaction>[0]>[0], workspaceId: string, series: string) {
  const chosen = 10_000 + randomInt(50_000);
  const [w] = await tx.update(workspace).set({ invoiceStart: sql`coalesce(${workspace.invoiceStart}, ${chosen})` }).where(eq(workspace.id, workspaceId)).returning({ start: workspace.invoiceStart });
  return series ? 1000 + (w!.start! % 8000) : w!.start!;
}

export const defaultInvoiceTerms = ['Payment is due by the date shown above.', 'Please quote the invoice number when you pay.'].join('\n');

const itemBody = z.object({
  description: z.string().trim().min(1, 'Describe each item.').max(1000),
  hsnSac: text(10),
  unit: z.enum(units.map((u) => u.key) as [string, ...string[]]).default('nos'),
  quantity: z.number().positive('Quantity must be more than 0.').max(10_000_000),
  rate: z.number().min(0).max(1_000_000_000),
  discountPercent: z.number().min(0).max(100).default(0),
  discountAmount: z.number().min(0).max(100_000_000_000).nullish().transform((v) => v || null),
  gstRate: z.number().refine((v) => (allGstRates as readonly number[]).includes(v), 'Choose a valid GST rate.'),
});

const headerBody = z.object({
  contactId: z.uuid().nullish(),
  projectId: z.uuid().nullish(),
  clientName: z.string().trim().min(1, 'Enter the client’s name.').max(160),
  clientAddress: text(500),
  // Kept as +91…, however it was typed or shown.
  clientPhone: text(20).transform((v) => (v ? (normalizePhone(v) ?? v) : null)),
  clientEmail: z.email('Enter a valid email.').nullish().or(z.literal('')).transform((v) => v || null),
  clientGstin: text(15)
    .transform((v) => (v ? v.toUpperCase() : null))
    .refine((v) => !v || isValidGstin(v), 'Enter a valid GSTIN for the client.'),
  placeOfSupply: z.enum(stateKeys).nullish(),
  invoiceDate: z.iso.date(),
  dueDate: z.iso.date().nullish(),
  notes: text(4000),
  terms: text(4000),
  creditReason: z.enum(['discount', 'return', 'deficiency', 'short_billed', 'extra_work', 'rate_change', 'other']).nullish(),
});

/** Money received against an invoice, from both payment tables. */
export async function paidByInvoice(ids: string[], on: Pick<typeof db, 'execute'> = db) {
  // What has settled each invoice (money, TDS, bank charges and credit notes), from the one source of figures.
  const f = await invoiceFigures(ids, on);
  return new Map([...f.values()].map((x) => [x.id, x.received + x.credited]));
}

/** Who may see an invoice: everyone with invoices.view and all records, else invoices they made or on their projects. */
function scope(ctx: WorkspaceContext): SQL | undefined {
  const people = visiblePeople(ctx);
  return people ? or(inArray(invoice.createdBy, people), sql`${invoice.projectId} in (select id from project where ${inArray(sql`manager_id`, people)})`) : undefined;
}

/**
 * What a paper made from another takes from it: whom it is for, where, and which job. Named one by one, so what happened
 * to the first (sent, seen, chased, approved, registered for e-invoicing, its payment link) never shows on the new one.
 */
const paperFor = (inv: Invoice) => ({
  workspaceId: inv.workspaceId, branchId: inv.branchId, series: inv.series, contactId: inv.contactId, projectId: inv.projectId, dealId: inv.dealId, quotationId: inv.quotationId,
  clientName: inv.clientName, clientAddress: inv.clientAddress, siteAddress: inv.siteAddress, clientGstin: inv.clientGstin, clientPhone: inv.clientPhone, clientEmail: inv.clientEmail,
  placeOfSupply: inv.placeOfSupply, terms: inv.terms,
});

export async function loadInvoice(ctx: WorkspaceContext, id: string) {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) throw notFound('Invoice');
  const [row] = await db.select().from(invoice).where(and(eq(invoice.id, parsed.data), eq(invoice.workspaceId, ctx.workspace.id), scope(ctx)));
  if (!row) throw notFound('Invoice');
  return row;
}

/** Save the lines and work out the tax, from the state of the branch that bills. */
export async function saveItems(inv: Invoice, raw: Array<Omit<z.infer<typeof itemBody>, 'discountAmount'> & { discountAmount?: number | null }>, firm: typeof workspace.$inferSelect) {
  const firmState = (await firmAt(firm, inv.branchId)).state;
  const items = raw.map((i) => ({ ...i, discountAmount: i.discountAmount ?? null }));
  const totals = quoteTotals(items, firmState, inv.placeOfSupply);
  await db.transaction(async (tx) => {
    await tx.delete(invoiceItem).where(eq(invoiceItem.invoiceId, inv.id));
    if (items.length) await tx.insert(invoiceItem).values(items.map((i, position) => ({ ...i, invoiceId: inv.id, position, amount: lineAmount(i) })));
    const { interState: _i, taxBreakup: _b, docDiscount: _d, adjustment: _a, shipping: _s, ...stored } = totals;
    await tx.update(invoice).set(stored).where(eq(invoice.id, inv.id));
  });
  return totals;
}

/** Status after payments: paid in full, part paid, or issued. */
export async function settle(inv: Invoice, on: Pick<typeof db, 'execute' | 'update'> = db) {
  if (inv.status === 'draft' || inv.status === 'void' || inv.status === 'written_off' || (!payable(inv.kind) && inv.kind !== 'retainer')) return;
  const settled = (await paidByInvoice([inv.id], on)).get(inv.id) ?? 0;
  const [cr] = (await on.execute(sql`select coalesce(sum(total), 0)::float as credited from invoice where credit_for_id = ${inv.id} and kind = 'credit_note' and status not in ('draft', 'void')`)).rows as Array<{ credited: number }>;
  const cash = settled - Number(cr?.credited ?? 0);
  // Paid once money and credit notes cover it; part paid only when real money has come in.
  const status = settled + 0.005 >= Number(inv.total) ? 'paid' : cash > 0.005 ? 'partly_paid' : 'issued';
  if (status !== inv.status) await on.update(invoice).set({ status }).where(eq(invoice.id, inv.id));
}

/**
 * Items for billing one payment-schedule step. With an accepted quotation, the step's share is split by
 * GST rate so each line carries the right tax; otherwise one line at 18%.
 */
async function stepLines(p: typeof project.$inferSelect, m: typeof projectMilestone.$inferSelect) {
  const pct = Number(m.percent);
  const label = `${m.label} (${pct}% of the contract for ${p.name})`;
  const [accepted] = await db.select().from(quotation).where(and(eq(quotation.workspaceId, p.workspaceId), startedFrom(p), eq(quotation.status, 'accepted'))).orderBy(desc(quotation.version)).limit(1);
  if (accepted) {
    // The lines as the client agreed them, after the quotation's discount and with its transport and adjustment.
    const byRate = new Map<number, { taxable: number; hsn: Set<string> }>();
    for (const i of await invoiceLines(accepted)) {
      const g = byRate.get(i.gstRate) ?? { taxable: 0, hsn: new Set<string>() };
      g.taxable += lineAmount(i);
      if (i.hsnSac) g.hsn.add(i.hsnSac);
      byRate.set(i.gstRate, g);
    }
    // Scale to the contract value in case it differs from the quotation.
    const scale = p.contractValue && accepted.total ? p.contractValue / Number(accepted.total) : 1;
    return [...byRate.entries()].map(([gstRate, g]) => ({
      description: byRate.size > 1 ? `${label}: items at ${gstRate}% GST` : label,
      hsnSac: g.hsn.size === 1 ? [...g.hsn][0]! : null,
      unit: 'lumpsum',
      quantity: 1,
      rate: Math.round(((g.taxable * scale * pct) / 100) * 100) / 100,
      discountPercent: 0,
      gstRate,
    }));
  }
  const due = p.contractValue ? (p.contractValue * pct) / 100 : 0;
  return [{ description: label, hsnSac: '998391' as string | null, unit: 'lumpsum', quantity: 1, rate: Math.round((due / 1.18) * 100) / 100, discountPercent: 0, gstRate: 18 }];
}

/** The same lines, made to come to exactly what the schedule says the step is: a rupee lost in rounding would leave it part paid. */
async function milestoneItems(p: typeof project.$inferSelect, m: typeof projectMilestone.$inferSelect, firmState: string | null, place: string | null) {
  const items = await stepLines(p, m);
  const steps = await db.select().from(projectMilestone).where(eq(projectMilestone.projectId, p.id)).orderBy(asc(projectMilestone.position));
  const due = stepDues(p.contractValue, steps)[steps.findIndex((s) => s.id === m.id)] ?? null;
  const big = [...items].sort((a, b) => b.rate - a.rate)[0];
  for (let turn = 0; due !== null && big && turn < 3; turn++) {
    const off = due - quoteTotals(items.map((i) => ({ ...i, discountAmount: null })), firmState, place).total;
    if (Math.abs(off) < 0.005 || Math.abs(off) > 5) break;
    big.rate = Math.round((big.rate + off / (1 + big.gstRate / 100)) * 100) / 100;
  }
  return items;
}

/** Client details for an invoice on a project: from the project, its contact, and the accepted quotation. */
async function projectClient(p: typeof project.$inferSelect) {
  const [c] = p.contactId ? await db.select().from(contact).where(eq(contact.id, p.contactId)) : [];
  let values: Partial<typeof invoice.$inferInsert> = {
    projectId: p.id,
    dealId: p.dealId,
    contactId: p.contactId,
    clientName: p.clientName,
    clientPhone: p.clientPhone ?? c?.phone ?? null,
    clientEmail: c?.email ?? null,
    clientGstin: c?.gstin ?? null,
    // Billed where the client asked to be billed on the quotation; the site is printed beside it when it is another place.
    clientAddress: p.siteAddress,
    siteAddress: p.siteAddress,
    placeOfSupply: await jobPlace(p),
  };
  if (p.dealId) {
    const [q] = await db.select({ gstin: quotation.clientGstin, addr: quotation.clientAddress, site: quotation.siteAddress }).from(quotation).where(and(eq(quotation.dealId, p.dealId), eq(quotation.status, 'accepted'))).orderBy(desc(quotation.version)).limit(1);
    if (q) values = { ...values, clientGstin: values.clientGstin ?? q.gstin, clientAddress: q.addr && q.site && q.addr !== q.site ? q.addr : (values.clientAddress ?? q.addr) };
  }
  return values;
}

export async function invoiceView(org: typeof workspace.$inferSelect, inv: Invoice) {
  const firm = await firmAt(org, inv.branchId);
  const [items, projectPays, ownPays, proj] = await Promise.all([
    db.select().from(invoiceItem).where(eq(invoiceItem.invoiceId, inv.id)).orderBy(asc(invoiceItem.position)),
    db.select({ id: projectPayment.id, number: projectPayment.number, src: sql<'p'>`'p'`, amount: projectPayment.amount, tds: projectPayment.tds, bankCharges: projectPayment.bankCharges, depositTo: projectPayment.depositTo, receivedOn: projectPayment.receivedOn, mode: projectPayment.mode, reference: projectPayment.reference, byName: user.name }).from(projectPayment).leftJoin(user, eq(user.id, projectPayment.createdBy)).where(eq(projectPayment.invoiceId, inv.id)),
    db.select({ id: invoicePayment.id, number: invoicePayment.number, src: sql<'i'>`'i'`, amount: invoicePayment.amount, tds: invoicePayment.tds, bankCharges: invoicePayment.bankCharges, depositTo: invoicePayment.depositTo, receivedOn: invoicePayment.receivedOn, mode: invoicePayment.mode, reference: invoicePayment.reference, byName: user.name }).from(invoicePayment).leftJoin(user, eq(user.id, invoicePayment.createdBy)).where(eq(invoicePayment.invoiceId, inv.id)),
    inv.projectId ? db.select({ id: project.id, name: project.name, number: project.number, contactId: project.contactId, siteAddress: project.siteAddress }).from(project).where(eq(project.id, inv.projectId)) : Promise.resolve([]),
  ]);
  const payments = [...projectPays, ...ownPays].map((x) => ({ ...x, amount: Number(x.amount), tds: Number(x.tds), bankCharges: Number(x.bankCharges) })).sort((a, b) => b.receivedOn.localeCompare(a.receivedOn));
  const [credits, debits, related] = await Promise.all([
    db.select({ id: invoice.id, number: invoice.number, total: invoice.total, status: invoice.status, invoiceDate: invoice.invoiceDate }).from(invoice).where(and(eq(invoice.creditForId, inv.id), eq(invoice.kind, 'credit_note'))),
    db.select({ id: invoice.id, number: invoice.number, total: invoice.total, status: invoice.status, invoiceDate: invoice.invoiceDate }).from(invoice).where(and(eq(invoice.creditForId, inv.id), eq(invoice.kind, 'debit_note'))),
    // A proforma's tax invoice, a tax invoice's proforma, or a credit note's invoice.
    db
      .select({ id: invoice.id, number: invoice.number, kind: invoice.kind, status: invoice.status, invoiceDate: invoice.invoiceDate })
      .from(invoice)
      .where(or(and(eq(invoice.proformaId, inv.id), sql`${invoice.status} <> 'void'`), inv.proformaId ? eq(invoice.id, inv.proformaId) : undefined, inv.creditForId ? eq(invoice.id, inv.creditForId) : undefined)),
  ]);
  // The booking retainer nobody paid: billing the same work on a tax invoice would ask the client for it twice.
  const unpaidRetainers =
    inv.kind === 'tax' && inv.status !== 'void' && (inv.quotationId || inv.projectId)
      ? await db
          .select({ id: invoice.id, number: invoice.number, total: invoice.total })
          .from(invoice)
          .where(and(eq(invoice.workspaceId, inv.workspaceId), eq(invoice.kind, 'retainer'), eq(invoice.status, 'issued'), or(inv.quotationId ? eq(invoice.quotationId, inv.quotationId) : undefined, inv.projectId ? eq(invoice.projectId, inv.projectId) : undefined)))
      : [];
  // Received, credited and still due come from the one source of figures, so every page shows the same numbers.
  const fig = (await invoiceFigures([inv.id])).get(inv.id);
  const credited = fig?.credited ?? 0;
  const paid = fig?.received ?? 0;
  // How much of the project's contract is already billed, so a new invoice can warn before going past it.
  let projectBilling: { contract: number | null; invoicedOther: number; received: number; unapplied: number; held: Array<{ label: string | null; amount: number }> } | null = null;
  if (inv.projectId) {
    // From the one source of figures: the project's contract, what else is billed on it, and money not yet on an invoice.
    const pf = (await projectFigures([inv.projectId])).get(inv.projectId);
    const own = fig && inv.kind === 'tax' ? fig.billed - fig.credited : 0;
    const pb = pf ? { contract: pf.contract, invoiced_other: pf.billed - pf.credited - own, received: pf.received, unapplied: pf.unapplied } : null;
    if (pb) projectBilling = { contract: pb.contract == null ? null : Number(pb.contract), invoicedOther: Number(pb.invoiced_other), received: Number(pb.received), unapplied: Number(pb.unapplied), held: pf && pf.unapplied > 0 ? await heldOn(inv.projectId) : [] };
  }
  const { shareToken: _t, ...rest } = inv;
  const totals = quoteTotals(
    items.map((i) => ({ quantity: Number(i.quantity), rate: Number(i.rate), discountPercent: Number(i.discountPercent), discountAmount: i.discountAmount === null ? null : Number(i.discountAmount), gstRate: Number(i.gstRate) })),
    firm.state,
    inv.placeOfSupply,
  );
  return {
    invoice: { ...rest, shared: Boolean(inv.shareToken) },
    items,
    payments,
    credits,
    debits,
    related,
    unpaidRetainers: unpaidRetainers.map((r) => ({ ...r, total: Number(r.total) })),
    projectBilling,
    paid,
    credited,
    balance: fig?.due ?? 0,
    /** What the client is asked for, on the page, the print, the QR code and every message. */
    ask: await askOn(inv, fig, inv.contactId ?? proj[0]?.contactId ?? null),
    overdue: Boolean(fig?.overdue),
    taxBreakup: totals.taxBreakup,
    interState: totals.interState,
    project: proj[0] ? { id: proj[0].id, name: proj[0].name, number: proj[0].number } : null,
    firm: firmDetails(firm),
  };
}

/** Give an invoice the next number in its series for the financial year, and issue it. */
export async function numberAndIssue(workspaceId: string, inv: Invoice) {
  const fy = financialYear(inv.invoiceDate);
  const series = await seriesOf(inv.branchId);
  const row = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`invoice:${workspaceId}:${inv.kind}:${series}:${fy}`}))`);
    const [max] = await tx
      .select({ v: sql<number>`coalesce(max(${invoice.seq}), 0)::int` })
      .from(invoice)
      .where(and(eq(invoice.workspaceId, workspaceId), eq(invoice.kind, inv.kind), eq(invoice.series, series), eq(invoice.fy, fy)));
    // Consecutive within the year, as GST asks, but each organization starts high, so the number doesn't say how many there have been.
    const seq = max?.v ? max.v + 1 : await startNumber(tx, workspaceId, series);
    const [r] = await tx.update(invoice).set({ status: 'issued', series, fy, seq, number: invoiceNumber(inv.kind, fy, seq, series), issuedAt: now() }).where(eq(invoice.id, inv.id)).returning();
    return r!;
  });
  // Money the client already paid for what this invoice bills goes on it straight away.
  if (row.kind === 'tax' && row.projectId) {
    await applyProjectCredits(row.projectId, { invoiceId: row.id });
    return (await db.select().from(invoice).where(eq(invoice.id, row.id)))[0]!;
  }
  return row;
}

export interface PaymentInput {
  amount: number;
  tds: number;
  bankCharges: number;
  receivedOn: string;
  mode: string;
  reference: string | null;
  note?: string | null;
  depositTo?: string | null;
  gatewayPaymentId?: string | null;
}

/** Record money received on an issued invoice: on the project for project invoices, else on the invoice. A paid
 *  retainer becomes an advance the client can draw on later invoices. Used by the form and the payment gateway. */
export async function recordInvoicePayment(workspaceId: string, userId: string | null, inv: Invoice, body: PaymentInput) {
  const receiptNumber = await nextReceiptNumber(workspaceId);
  if (!payable(inv.kind) && inv.kind !== 'retainer') throw badRequest('Record payments on the tax invoice. Turn this proforma into a tax invoice first.');
  if (inv.status === 'draft' || inv.status === 'pending_approval' || inv.status === 'void') throw badRequest('Issue the invoice before recording a payment.');
    const paid = (await paidByInvoice([inv.id])).get(inv.id) ?? 0;
  const left = Math.round((Number(inv.total) - paid) * 100) / 100;
  if (body.amount + body.tds + body.bankCharges > left + 0.005) throw badRequest(left > 0 ? `Only ${inr(left)} is still due on this invoice.` : 'This invoice is already paid in full.');
  if (inv.projectId && inv.kind === 'tax') {
    if (!Number.isInteger(body.amount) || !Number.isInteger(body.tds)) throw badRequest('Enter the amount in whole rupees.');
    // The project can't take more than its contract, unless more than that has been invoiced (extra work).
    const [pb] = (
      await db.execute(sql`
        select f.contract::float as contract, f.received::float as received,
          coalesce((select sum(i.total) from invoice i where i.project_id = p.id and i.kind = 'tax' and i.status not in ('draft', 'void')), 0)::float as invoiced
        from project p join figures_project f on f.id = p.id where p.id = ${inv.projectId}`)
    ).rows as Array<{ contract: number | null; received: number; invoiced: number }>;
    const cap = Math.max(Number(pb?.contract ?? 0), Number(pb?.invoiced ?? 0));
    if (pb?.contract != null && Number(pb.received) + body.amount + body.tds > cap + 0.5) {
      const room = Math.max(0, cap - Number(pb.received));
      throw badRequest(room > 0 ? `The project can only take ${inr(room)} more: its contract is ${inr(Number(pb.contract))} and ${inr(Number(pb.received))} is already received.` : `This project is already paid in full (${inr(Number(pb.received))} received on a ${inr(Number(pb.contract))} contract). Raise a credit note or record a refund instead.`);
    }
    await db.insert(projectPayment).values({ number: receiptNumber, projectId: inv.projectId, milestoneId: inv.milestoneId, invoiceId: inv.id, amount: body.amount, tds: body.tds, bankCharges: Math.round(body.bankCharges), depositTo: body.depositTo, receivedOn: body.receivedOn, mode: body.mode, reference: body.reference, note: body.note ?? `Against ${inv.number}`, createdBy: userId });
  } else {
    const { note, ...rest } = body;
    await db.insert(invoicePayment).values({ ...rest, number: receiptNumber, note: note ?? null, invoiceId: inv.id, createdBy: userId });
  }
  if (inv.kind === 'retainer') {
    // The retainer's money is held as an advance, to be used on the tax invoices that follow.
    await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`advance:${workspaceId}`}))`);
      const [max] = await tx.select({ n: sql<number>`coalesce(max(${customerAdvance.number}), 0)::int` }).from(customerAdvance).where(eq(customerAdvance.workspaceId, workspaceId));
      await tx.insert(customerAdvance).values({ workspaceId, number: (max?.n ?? 0) + 1, contactId: inv.contactId, clientName: inv.clientName, projectId: inv.projectId, retainerId: inv.id, receivedOn: body.receivedOn, amount: body.amount + body.tds + body.bankCharges, mode: body.mode, reference: body.reference, depositTo: body.depositTo ?? null, placeOfSupply: inv.placeOfSupply, description: `Advance ${inv.number ?? ''}`.trim(), createdBy: userId });
    });
  }
  await settle(inv);
  // Paid after the step was billed: the step's tax invoice takes it.
  if (inv.kind === 'retainer' && inv.projectId) await applyProjectCredits(inv.projectId);
  await logPurchase(workspaceId, 'invoice', inv.id, `Payment PR-${String(receiptNumber).padStart(4, '0')} of ₹${body.amount.toLocaleString('en-IN')} received (${body.mode.toUpperCase()}${body.reference ? `, ${body.reference}` : ''})${body.tds ? `, TDS ₹${body.tds.toLocaleString('en-IN')}` : ''}${body.bankCharges ? `, bank charges ₹${body.bankCharges.toLocaleString('en-IN')}` : ''}`, userId);
  // Money in is news for the owners; an online payment has its own notice.
  if (userId) await notify(await ownerIds(workspaceId), { workspaceId, actorId: userId, kind: 'payment', action: `recorded ${rupees(body.amount)} received from ${inv.clientName}`, recordType: 'invoice', recordLabel: `${inv.number} ${inv.clientName}`, link: `/app/invoices/${inv.id}`, snippet: `Invoice ${inv.number} · ${body.mode.toUpperCase()}` });
}

/**
 * A retainer's payment is also held as the client's advance, so a change to one changes the other. Pass null when the
 * payment is removed. Refused when more than the new amount is already used on invoices or refunded.
 */
export async function changeRetainerPayment(inv: Invoice, paymentId: string, next: Pick<PaymentInput, 'amount' | 'tds' | 'bankCharges' | 'receivedOn' | 'mode' | 'reference' | 'depositTo'> | null) {
  const [pay] = await db.select().from(invoicePayment).where(and(eq(invoicePayment.id, paymentId), eq(invoicePayment.invoiceId, inv.id)));
  if (!pay) return;
  const value = Number(pay.amount) + Number(pay.tds) + Number(pay.bankCharges);
  const held = (await db.select().from(customerAdvance).where(and(eq(customerAdvance.retainerId, inv.id), eq(customerAdvance.receivedOn, pay.receivedOn))))
    .filter((a) => Math.abs(Number(a.amount) - value) < 0.005)
    .sort((a, b) => Math.abs(+a.createdAt - +pay.createdAt) - Math.abs(+b.createdAt - +pay.createdAt))[0];
  if (!held) return;
  const [b] = (await db.execute(sql`select (used + refunded)::float as taken from advance_balance where id = ${held.id}`)).rows as Array<{ taken: number }>;
  const taken = Number(b?.taken ?? 0);
  const amount = next ? next.amount + next.tds + next.bankCharges : 0;
  if (taken > amount + 0.005) throw badRequest(`${inr(taken)} of this payment is already used on an invoice or refunded (ADV-${String(held.number).padStart(4, '0')}). Remove it there first.`);
  if (!next) await db.delete(customerAdvance).where(eq(customerAdvance.id, held.id));
  else await db.update(customerAdvance).set({ amount, receivedOn: next.receivedOn, mode: next.mode, reference: next.reference, depositTo: next.depositTo ?? null }).where(eq(customerAdvance.id, held.id));
}

/** The money a project holds that an invoice on it would take, and how much of it. */
async function creditsFor(tx: Pick<typeof db, 'execute' | 'select'>, p: typeof project.$inferSelect, steps: Array<typeof projectMilestone.$inferSelect>, inv: Invoice, due: number, received: number, choose = false) {
  const what = await invoiceFor(tx, p, inv);
  let left = Math.round(due * 100) / 100;
  if (what === 'step' && !choose) {
    const receipts = await projectReceipts(p.id, tx);
    const step = (await schedule(p, receipts, tx)).find((s) => s.id === inv.milestoneId);
    // A step with no amount of its own (no contract value) holds what was marked for it.
    const holds = step?.due == null ? receipts.filter((r) => r.milestoneId === inv.milestoneId).reduce((sum, r) => sum + r.value, 0) : step.received;
    left = Math.min(left, Math.round((holds - received) * 100) / 100);
  }
  // An invoice that names no step takes only money that names none either.
  const unnamed = what === 'other' && steps.length > 0 && !choose;
  if (left <= 0) return { what, left: 0, sources: [] };
  const free = what === 'extra' && !choose ? [] : await tx.select().from(projectPayment).where(and(eq(projectPayment.projectId, p.id), sql`${projectPayment.invoiceId} is null and ${projectPayment.advanceId} is null`)).orderBy(asc(projectPayment.receivedOn), asc(projectPayment.createdAt));
  // Advances held for this job. One paid on an advance invoice for extra work is kept for that work.
  const held = (
    await tx.execute(sql`select a.id, a.number, a.mode, b.balance::float as balance, coalesce(quotation_began(q.workspace_id, q.number) > ${p.createdAt.toISOString()}::timestamptz, false) as extra, q.number as quote
      from customer_advance a join advance_balance b on b.id = a.id left join invoice r on r.id = a.retainer_id left join quotation q on q.id = r.quotation_id
      where coalesce(a.project_id, r.project_id) = ${p.id} and b.balance > 0.005 order by a.received_on, a.created_at`)
  ).rows as Array<{ id: string; number: number | null; mode: string; balance: number; extra: boolean; quote: number | null }>;
  const [forQuote] = what === 'extra' ? await tx.select({ number: quotation.number }).from(quotation).where(eq(quotation.id, inv.quotationId!)) : [];
  const advances = unnamed ? [] : held.filter((a) => (what === 'extra' ? a.extra && a.quote === forQuote?.number : !a.extra));
  const rank = (x: { milestoneId: string | null }) => (x.milestoneId && x.milestoneId === inv.milestoneId ? 0 : x.milestoneId ? 3 : 1);
  const sources = [...free.filter((pay) => !unnamed || !pay.milestoneId).map((pay) => ({ rank: rank(pay), pay, adv: null })), ...advances.map((adv) => ({ rank: 2, pay: null, adv }))].sort((a, b) => a.rank - b.rank);
  return { what, left, sources };
}

/**
 * Puts money already received on a project on its open tax invoices, as an accountant keeps it: money received for one
 * payment step belongs to that step until the step is billed. So a step's invoice takes only what the schedule says that
 * step has received (its own payments, and what an earlier step was overpaid by); an invoice for another step stays
 * unpaid. An invoice that names no step takes only money that names none. An invoice for the whole job, or a job with no payment steps, takes what is held. Extra work takes only the
 * advance paid for it. With `choose`, someone pressed "Use advances": the money moves to this invoice and its step.
 * A payment bigger than what is needed is split, cash first, then TDS and bank charges. Returns the amount applied.
 */
export async function applyProjectCredits(projectId: string, only?: { invoiceId: string; choose?: boolean }) {
  const logs: Array<{ inv: Invoice; amount: number }> = [];
  await db.transaction(async (tx) => {
    // Two invoices issued together must not both take the same money.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`credits:${projectId}`}))`);
    const [p] = await tx.select().from(project).where(eq(project.id, projectId));
    if (!p) return;
    const steps = await tx.select().from(projectMilestone).where(eq(projectMilestone.projectId, projectId)).orderBy(asc(projectMilestone.position));
    const open = (
      await tx
        .select()
        .from(invoice)
        .where(and(eq(invoice.projectId, projectId), eq(invoice.kind, 'tax'), inArray(invoice.status, ['issued', 'partly_paid']), only ? eq(invoice.id, only.invoiceId) : undefined))
        .orderBy(asc(invoice.invoiceDate), asc(invoice.createdAt))
    ).sort((a, b) => (steps.findIndex((s) => s.id === a.milestoneId) + 1 || 99) - (steps.findIndex((s) => s.id === b.milestoneId) + 1 || 99));
    for (const inv of open) {
      const fig = (await invoiceFigures([inv.id], tx)).get(inv.id);
      const { what, left: wanted, sources } = await creditsFor(tx, p, steps, inv, fig?.due ?? 0, fig?.received ?? 0, only?.choose);
      if (wanted <= 0) continue;
      let left = wanted;
      for (const { pay, adv } of sources) {
        if (left <= 0.005) break;
        if (adv) {
          const amount = Math.round(Math.min(left, adv.balance) * 100) / 100;
          await tx.insert(invoicePayment).values({ invoiceId: inv.id, amount, tds: 0, receivedOn: istToday(), mode: adv.mode, reference: `ADV-${String(adv.number ?? 0).padStart(4, '0')}`, note: 'From advance', advanceId: adv.id, createdBy: inv.createdBy });
          left = Math.round((left - amount) * 100) / 100;
          continue;
        }
        if (!pay || Math.floor(left) <= 0) continue;
        // The money now belongs to what it paid for, so the schedule and the invoice say the same.
        const goes = { invoiceId: inv.id, milestoneId: what === 'step' ? inv.milestoneId : what === 'extra' ? null : pay.milestoneId };
        // Money already returned to the client is not there to use.
        const value = pay.amount + pay.tds + pay.bankCharges - pay.refunded;
        if (value <= 0) continue;
        const take = Math.min(Math.floor(left), value);
        // A part of the same payment already on this invoice takes the new money, so one payment stays one row.
        const [same] = pay.number ? await tx.select().from(projectPayment).where(and(eq(projectPayment.invoiceId, inv.id), eq(projectPayment.projectId, projectId), eq(projectPayment.number, pay.number))) : [];
        if (value <= take && !pay.refunded) {
          if (same) {
            await tx.update(projectPayment).set({ amount: same.amount + pay.amount, tds: same.tds + pay.tds, bankCharges: same.bankCharges + pay.bankCharges }).where(eq(projectPayment.id, same.id));
            await tx.delete(projectPayment).where(eq(projectPayment.id, pay.id));
          } else await tx.update(projectPayment).set(goes).where(eq(projectPayment.id, pay.id));
          left -= value;
        } else {
          const cashPart = Math.min(pay.amount - pay.refunded, take);
          const tdsPart = Math.min(pay.tds, take - cashPart);
          const chargesPart = take - cashPart - tdsPart;
          const { id: _i, createdAt: _c, number: _n, ...rest } = pay;
          await tx.update(projectPayment).set({ amount: pay.amount - cashPart, tds: pay.tds - tdsPart, bankCharges: pay.bankCharges - chargesPart }).where(eq(projectPayment.id, pay.id));
          if (same) await tx.update(projectPayment).set({ amount: same.amount + cashPart, tds: same.tds + tdsPart, bankCharges: same.bankCharges + chargesPart }).where(eq(projectPayment.id, same.id));
          else await tx.insert(projectPayment).values({ ...rest, ...goes, amount: cashPart, tds: tdsPart, bankCharges: chargesPart, refunded: 0, number: pay.number });
          left -= take;
        }
      }
      const amount = Math.round((wanted - left) * 100) / 100;
      if (amount <= 0) continue;
      await settle(inv, tx);
      logs.push({ inv, amount });
    }
  });
  for (const { inv, amount } of logs) await logPurchase(inv.workspaceId, 'invoice', inv.id, only?.choose ? `${inr(amount)} used from advances held on the project` : `${inr(amount)} already received on the project was applied to this invoice`, null);
  return Math.round(logs.reduce((sum, x) => sum + x.amount, 0) * 100) / 100;
}

/**
 * What the client is asked to pay on an invoice: its balance less money they have on account. A draft counts the money it
 * will take from the project when it is issued, so the message sent with it never asks for that again.
 */
export async function askOn(inv: Invoice, fig: { due: number } | undefined, contactId: string | null) {
  if (inv.status === 'draft') {
    let due = Number(inv.total);
    if (inv.kind === 'tax' && inv.projectId) {
      const [p] = await db.select().from(project).where(eq(project.id, inv.projectId));
      const steps = p ? await db.select().from(projectMilestone).where(eq(projectMilestone.projectId, p.id)).orderBy(asc(projectMilestone.position)) : [];
      if (p) {
        const { left, sources } = await creditsFor(db, p, steps, inv, due, 0);
        due = Math.max(0, due - Math.min(left, sources.reduce((n, x) => n + (x.adv ? x.adv.balance : x.pay!.amount + x.pay!.tds + x.pay!.bankCharges - x.pay!.refunded), 0)));
      }
    }
    const others = contactId && inv.kind !== 'credit_note' ? await clientDues(contactId) : null;
    const free = others ? ((await onAccount([contactId!])).get(contactId!) ?? 0) - [...others.values()].reduce((n, x) => n + x.account, 0) : 0;
    const account = Math.round(Math.min(due, Math.max(0, free)) * 100) / 100;
    return { due: Math.round((due - account) * 100) / 100, account };
  }
  if (inv.kind === 'proforma') return { due: inv.status === 'void' ? 0 : Number(inv.total), account: 0 };
  const due = fig?.due ?? 0;
  if (due <= 0 || !contactId) return { due, account: 0 };
  return (await clientDues(contactId)).get(inv.id) ?? { due, account: 0 };
}

/** The client an invoice is on, its own or its project's. */
export const billedTo = async (inv: Invoice) => inv.contactId ?? (inv.projectId ? ((await db.select({ id: project.contactId }).from(project).where(eq(project.id, inv.projectId)))[0]?.id ?? null) : null);

/** Money held on a project and what each part is held for, shown on an invoice that could use it. */
async function heldOn(projectId: string) {
  const held = await db.select({ milestoneId: projectPayment.milestoneId, label: projectMilestone.label, amount: sql<number>`(${projectPayment.amount} + ${projectPayment.tds} + ${projectPayment.bankCharges} - ${projectPayment.refunded})::float` }).from(projectPayment).leftJoin(projectMilestone, eq(projectMilestone.id, projectPayment.milestoneId)).where(and(eq(projectPayment.projectId, projectId), sql`${projectPayment.invoiceId} is null and ${projectPayment.advanceId} is null`));
  const by = new Map<string | null, number>();
  for (const h of held) by.set(h.label, (by.get(h.label) ?? 0) + Number(h.amount));
  return [...by].filter(([, amount]) => amount > 0).map(([label, amount]) => ({ label, amount }));
}

/** Its invoice voided or deleted, a quotation can be converted again. */
async function unbillQuotation(inv: Invoice) {
  if (inv.kind === 'tax' && inv.quotationId) await db.update(quotation).set({ invoicedAt: null }).where(eq(quotation.id, inv.quotationId));
}

/** A draft invoice for a project's payment stage, a quotation or a contact. */
export async function createInvoice(ctx: WorkspaceContext, input: unknown) {
  const body = z
    .object({ kind: z.enum(['tax', 'proforma', 'retainer']).default('tax'), projectId: z.uuid().optional(), quotationId: z.uuid().optional(), milestoneId: z.uuid().optional(), contactId: z.uuid().optional(), clientName: z.string().trim().max(160).optional() })
    .parse(input ?? {});
  const date = istToday();
  let values: Partial<typeof invoice.$inferInsert> = {};
  let items: Array<Omit<z.infer<typeof itemBody>, 'discountAmount'> & { discountAmount?: number | null }> = [];
  let once: Parameters<typeof assertNotBilled>[2] | null = null;
  if (body.projectId || body.milestoneId) {
    const [m] = body.milestoneId ? await db.select().from(projectMilestone).where(eq(projectMilestone.id, body.milestoneId)) : [];
    const projectId = body.projectId ?? m?.projectId;
    const [p] = projectId ? await db.select().from(project).where(and(eq(project.id, projectId), eq(project.workspaceId, ctx.workspace.id))) : [];
    if (!p || (m && m.projectId !== p.id)) throw badRequest('That project does not exist.');
    values = { ...(await projectClient(p)), milestoneId: m?.id ?? null };
    if (m) {
      items = await milestoneItems(p, m, (await firmFor(ctx, p.id)).state, values.placeOfSupply ?? null);
      once = { project: p, milestone: m };
    }
  } else if (body.quotationId) {
    const [q] = await db.select().from(quotation).where(and(eq(quotation.id, body.quotationId), eq(quotation.workspaceId, ctx.workspace.id)));
    if (!q) throw badRequest('That quotation does not exist.');
    if (body.kind === 'tax' && q.total <= 0) throw badRequest('This quotation has no items with rates, so there is nothing to bill.');
    if (body.kind === 'tax' && q.status !== 'accepted' && q.status !== 'sent') throw badRequest('Send the quotation, or mark it accepted, before invoicing it.');
    once = { quote: q, quoteLabel: quoteNumber(q.number, q.version, ctx.workspace.quotePrefix) };
    const [p] = q.projectId || q.dealId ? await db.select({ id: project.id }).from(project).where(q.projectId ? eq(project.id, q.projectId) : eq(project.dealId, q.dealId!)) : [];
    values = { quotationId: q.id, dealId: q.dealId, contactId: q.contactId, projectId: p?.id ?? null, clientName: q.clientName, clientAddress: q.clientAddress, siteAddress: q.siteAddress, clientPhone: q.clientPhone, clientGstin: q.clientGstin, placeOfSupply: await quotePlace(q) };
    items = await invoiceLines(q);
  } else if (body.contactId) {
    const [c] = await db.select().from(contact).where(and(eq(contact.id, body.contactId), eq(contact.workspaceId, ctx.workspace.id)));
    if (!c) throw badRequest('That contact does not exist.');
    values = { contactId: c.id, clientName: c.company ?? c.name, clientPhone: c.phone, clientEmail: c.email, clientGstin: c.gstin, placeOfSupply: stateOfContact(c) };
  }
  const [row] = await db.transaction(async (tx) => {
    if (once && body.kind === 'tax') await assertNotBilled(tx, ctx.workspace.id, once);
    return tx
    .insert(invoice)
    .values({
      clientName: body.clientName ?? '',
      ...values,
      workspaceId: ctx.workspace.id,
      kind: body.kind,
      invoiceDate: date,
      dueDate: addDays(date, body.kind === 'tax' ? 15 : 7),
      terms: defaultInvoiceTerms,
      createdBy: ctx.user.id,
    })
    .returning();
  });
  if (items.length) await saveItems(row!, items, ctx.workspace);
  await logPurchase(ctx.workspace.id, 'invoice', row!.id, 'Draft created', ctx.user.id);
  return row!;
}

export const gstOf = (x: { cgst: number; sgst: number; igst: number }) => Number(x.cgst) + Number(x.sgst) + Number(x.igst);

/** The project's money on an invoice: its payments and the advances used on it. Newest first. */
const projectMoneyOn = async (inv: Invoice) => ({
  pays: inv.projectId ? await db.select().from(projectPayment).where(eq(projectPayment.invoiceId, inv.id)).orderBy(desc(projectPayment.receivedOn), desc(projectPayment.createdAt)) : [],
  used: await db.select().from(invoicePayment).where(and(eq(invoicePayment.invoiceId, inv.id), sql`${invoicePayment.advanceId} is not null`)).orderBy(desc(invoicePayment.createdAt)),
});

/** A credit note for more than is unpaid sets free money already received. `over` is how much, `held` how much can go back to the client's account. */
async function freedBy(note: Invoice, orig: Invoice) {
  const settled = (await paidByInvoice([orig.id])).get(orig.id) ?? 0;
  const over = Math.round((Number(note.total) - (Number(orig.total) - settled)) * 100) / 100;
  const { pays, used } = await projectMoneyOn(orig);
  return { over, held: pays.reduce((n, p) => n + p.amount + p.tds + p.bankCharges, 0) + used.reduce((n, p) => n + Number(p.amount), 0) };
}

/** After a credit note: money the invoice no longer needs is held on the project again, to use on other work or refund. Returns how much. */
async function freeCredited(orig: Invoice) {
  const settled = (await paidByInvoice([orig.id])).get(orig.id) ?? 0;
  let over = Math.floor(settled - Number(orig.total) + 0.005);
  const start = over;
  if (over <= 0) return 0;
  const { pays, used } = await projectMoneyOn(orig);
  await db.transaction(async (tx) => {
    for (const u of used) {
      if (over <= 0) return;
      const take = Math.min(over, Number(u.amount));
      if (take >= Number(u.amount)) await tx.delete(invoicePayment).where(eq(invoicePayment.id, u.id));
      else await tx.update(invoicePayment).set({ amount: Number(u.amount) - take }).where(eq(invoicePayment.id, u.id));
      over -= take;
    }
    for (const p of pays) {
      if (over <= 0) return;
      const value = p.amount + p.tds + p.bankCharges;
      if (value <= over) {
        await tx.update(projectPayment).set({ invoiceId: null }).where(eq(projectPayment.id, p.id));
        over -= value;
        continue;
      }
      const cash = Math.min(p.amount, over);
      const tds = Math.min(p.tds, over - cash);
      const charges = over - cash - tds;
      const { id: _i, createdAt: _c, ...rest } = p;
      await tx.update(projectPayment).set({ amount: p.amount - cash, tds: p.tds - tds, bankCharges: p.bankCharges - charges }).where(eq(projectPayment.id, p.id));
      await tx.insert(projectPayment).values({ ...rest, invoiceId: null, amount: cash, tds, bankCharges: charges, refunded: 0 });
      over = 0;
    }
  });
  return start - over;
}

/** Gives a draft its number, or sends it to an owner when it is above the firm's limit. */
export async function issueInvoice(ctx: WorkspaceContext, id: string) {
  const inv = await loadInvoice(ctx, id);
  if (inv.status !== 'draft') throw badRequest('This invoice has already been issued.');
  const [count] = await db.select({ n: sql<number>`count(*)::int` }).from(invoiceItem).where(eq(invoiceItem.invoiceId, inv.id));
  if (!count?.n || Number(inv.total) <= 0) throw badRequest('Add items with amounts before issuing the invoice.');
  if (inv.kind !== 'credit_note' && inv.kind !== 'debit_note') assertPlace((await firmAt(ctx.workspace, inv.branchId)).state, inv.placeOfSupply, gstOf(inv));
  if (inv.kind === 'credit_note' && !inv.creditReason) throw badRequest('Choose the reason for the credit note.');
  if (inv.kind === 'debit_note') {
    if (!inv.creditReason) throw badRequest('Choose the reason for the debit note.');
    const [orig] = inv.creditForId ? await db.select().from(invoice).where(eq(invoice.id, inv.creditForId)) : [];
    if (!orig || orig.status === 'void' || orig.status === 'draft') throw badRequest('The invoice this debit note adds to is no longer active.');
  }
  if (inv.kind === 'credit_note') {
    const [orig] = inv.creditForId ? await db.select().from(invoice).where(eq(invoice.id, inv.creditForId)) : [];
    if (!orig || orig.status === 'void' || orig.status === 'draft') throw badRequest('The invoice this credit note reduces is no longer active.');
    const { over, held } = await freedBy(inv, orig);
    if (over > held + 0.005) throw badRequest(`This credit note is more than the ${inr(Math.max(0, Number(inv.total) - over + held))} still open on ${orig.number}.${held > 0 ? '' : ' Remove a payment from the invoice first.'}`);
  }
  if (inv.kind !== 'proforma' && Number(inv.cgst) + Number(inv.sgst) + Number(inv.igst) > 0) {
    const at = await firmAt(ctx.workspace, inv.branchId);
    if (!at.gstin) throw badRequest(at.gstin === null && ctx.workspace.gstin ? `Add the GSTIN of ${at.branchName} in Settings > Branches before issuing a tax invoice with GST.` : 'Add your organization’s GSTIN in Settings before issuing a tax invoice with GST.');
  };
  if (inv.invoiceDate > istToday()) throw badRequest('A tax invoice cannot be dated in the future.');
  // Approvals: an invoice above the firm's limit goes to an owner before it gets a number (Zoho's Submit for Approval).
  const limit = ctx.workspace.invoiceApprovalLimit;
  if (limit !== null && inv.kind === 'tax' && Number(inv.total) > limit && !approvesFor(ctx, inv.submittedBy, 'invoices.edit') && !inv.approvedAt) {
    const [held] = await db.update(invoice).set({ status: 'pending_approval', submittedBy: ctx.user.id }).where(eq(invoice.id, inv.id)).returning();
    await logPurchase(ctx.workspace.id, 'invoice', inv.id, `Submitted for approval (₹${Number(inv.total).toLocaleString('en-IN')} is above the ₹${limit.toLocaleString('en-IN')} limit)`, ctx.user.id);
    await notify(await askedFor(ctx, 'invoices.edit'), { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'assigned', action: `asks you to approve the ₹${Number(inv.total).toLocaleString('en-IN')} invoice to ${inv.clientName}`, recordType: 'invoice', recordLabel: `${inv.clientName} ₹${Number(inv.total).toLocaleString('en-IN')}`, link: `/app/invoices/${inv.id}` });
    return { invoice: held, pendingApproval: true };
  }
  const row = await numberAndIssue(ctx.workspace.id, inv);
  if (inv.kind === 'credit_note' && inv.creditForId) {
    const [orig] = await db.select().from(invoice).where(eq(invoice.id, inv.creditForId));
    if (orig) {
      const freed = await freeCredited(orig);
      await settle(orig);
      if (freed) await logPurchase(ctx.workspace.id, 'invoice', orig.id, `${inr(freed)} taken off this invoice by ${row.number} is held for the client`, ctx.user.id);
    }
  }
  await logPurchase(ctx.workspace.id, 'invoice', inv.id, `Issued as ${row.number}`, ctx.user.id);
  return { invoice: row };
}

/** Kinds a client can owe money on. */
const owing: Array<typeof invoice.$inferSelect['kind']> = ['tax', 'debit_note', 'retainer'];

export async function invoiceRoutes(app: FastifyInstance) {
  app.get('/api/invoices', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.view');
    const q = z
      .object({
        tab: z.enum(['all', 'draft', 'pending_approval', 'unpaid', 'partly_paid', 'overdue', 'viewed', 'paid', 'written_off', 'retainer', 'credit', 'void']).default('all'),
        kind: z.enum(['tax', 'proforma', 'credit_note', 'debit_note', 'retainer']).optional(),
        q: z.string().trim().max(100).optional(),
        projectId: z.uuid().optional(),
      })
      .parse(request.query);
    const today = istToday();
    const filters: (SQL | undefined)[] = [eq(invoice.workspaceId, ctx.workspace.id), scope(ctx)];
    if (q.kind) filters.push(eq(invoice.kind, q.kind));
    if (q.projectId) filters.push(eq(invoice.projectId, q.projectId));
    if (q.tab === 'draft') filters.push(eq(invoice.status, 'draft'));
    // What a client can owe on: the same kinds the tiles, the ageing and the client's page add up (figures_invoice). A
    // proforma is a request until it becomes a tax invoice.
    if (q.tab === 'unpaid') filters.push(inArray(invoice.kind, owing), inArray(invoice.status, ['issued', 'partly_paid']));
    if (q.tab === 'overdue') filters.push(inArray(invoice.kind, owing), inArray(invoice.status, ['issued', 'partly_paid']), sql`${invoice.dueDate} < ${today}`);
    if (q.tab === 'paid') filters.push(eq(invoice.status, 'paid'));
    if (q.tab === 'partly_paid') filters.push(eq(invoice.status, 'partly_paid'));
    if (q.tab === 'written_off') filters.push(eq(invoice.status, 'written_off'));
    if (q.tab === 'viewed') filters.push(sql`${invoice.viewedAt} is not null`, inArray(invoice.status, ['issued', 'partly_paid']));
    if (q.tab === 'void') filters.push(eq(invoice.status, 'void'));
    if (q.tab === 'credit') filters.push(inArray(invoice.kind, ['credit_note', 'debit_note']));
    if (q.tab === 'retainer') filters.push(eq(invoice.kind, 'retainer'));
    if (q.tab === 'pending_approval') filters.push(eq(invoice.status, 'pending_approval'));
    if (q.q) {
      const term = `%${q.q.replace(/[%_\\]/g, '\\$&')}%`;
      // "INV/2026-27/0004", "inv 4", "0004" and "4" all find the same invoice.
      const n = recordNumber(q.q, 'INV|PI|CN|DN');
      const bare = q.q.replace(/[^a-z0-9]/gi, '');
      filters.push(
        or(
          ilike(invoice.clientName, term),
          ilike(invoice.number, term),
          bare.length >= 3 ? sql`regexp_replace(${invoice.number}, '[^a-zA-Z0-9]', '', 'g') ilike ${`%${bare}%`}` : undefined,
          n ? eq(invoice.seq, n) : undefined,
          ilike(project.name, term),
        ),
      );
    }
    const rows = await db
      .select({ inv: invoice, projectName: project.name })
      .from(invoice)
      .leftJoin(project, eq(project.id, invoice.projectId))
      .where(and(...filters))
      .orderBy(desc(invoice.invoiceDate), desc(invoice.createdAt))
      .limit(500);
    const figures = await invoiceFigures(rows.map((r) => r.inv.id));
    const invoices = rows.map(({ inv, projectName }) => {
      const f = figures.get(inv.id);
      const open = Boolean(f && f.due > 0);
      return {
        id: inv.id,
        kind: inv.kind,
        branchId: inv.branchId,
        number: inv.number,
        status: inv.status,
        clientName: inv.clientName,
        projectId: inv.projectId,
        projectName,
        invoiceDate: inv.invoiceDate,
        dueDate: inv.dueDate,
        total: Number(inv.total),
        paid: f?.received ?? 0,
        credited: f?.credited ?? 0,
        balance: f?.due ?? 0,
        overdue: open && Boolean(inv.dueDate && inv.dueDate < today),
        overdueDays: open && inv.dueDate && inv.dueDate < today ? Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${inv.dueDate}T00:00:00Z`)) / 86_400_000) : 0,
        dueToday: open && inv.dueDate === today,
        viewedAt: inv.viewedAt,
        writeOffAmount: inv.writeOffAmount === null ? null : Number(inv.writeOffAmount),
      };
    });
    // Firm-wide money at a glance (not limited by the tab).
    // From the one source of figures (figures_invoice), so Home, Reports and the contact show the same amounts.
    const [sum] = (
      await db.execute(sql`
        select coalesce(sum(f.due), 0)::float as outstanding,
          coalesce(sum(f.due) filter (where f.overdue), 0)::float as overdue,
          count(*) filter (where f.overdue)::int as overdue_count,
          coalesce(sum(f.due) filter (where f.due_date = ${today}), 0)::float as due_today,
          coalesce(sum(f.due) filter (where f.due_date > ${today} and f.due_date <= ${today}::date + 30), 0)::float as due_30
        from figures_invoice f where f.workspace_id = ${ctx.workspace.id} and f.due > 0`)
    ).rows as Array<{ outstanding: number; overdue: number; overdue_count: number; due_today: number; due_30: number }>;
    // Average days from invoice date to the payment that settled it, over the last year (Zoho's days for getting paid).
    const [speed] = (
      await db.execute(sql`
        select avg(paid_on - inv.invoice_date)::float as days from invoice inv
        join lateral (select max(received_on) as paid_on from (select received_on from project_payment where invoice_id = inv.id union all select received_on from invoice_payment where invoice_id = inv.id) x) p on true
        where inv.workspace_id = ${ctx.workspace.id} and inv.kind = 'tax' and inv.status = 'paid' and inv.invoice_date >= ${today}::date - 365 and p.paid_on is not null`)
    ).rows as Array<{ days: number | null }>;
    const month = await receivedBetween(ctx.workspace.id, `${today.slice(0, 7)}-01`, today);
    const scheduled = (await scheduleDues(ctx.workspace.id)).open.reduce((s, r) => s + r.balance, 0);
    return { invoices, summary: { scheduledDue: scheduled, outstanding: Number(sum?.outstanding ?? 0), overdue: Number(sum?.overdue ?? 0), overdueCount: Number(sum?.overdue_count ?? 0), dueToday: Number(sum?.due_today ?? 0), dueIn30: Number(sum?.due_30 ?? 0), avgDaysToPay: speed?.days == null ? null : Math.round(Number(speed.days)), receivedThisMonth: month } };
  });

  /** New draft: blank, from an accepted quotation, or billing one step of a project's payment schedule. */
  app.post('/api/invoices', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.create');
    return reply.code(201).send({ invoice: await createInvoice(ctx, request.body) });
  });

  /** Client details to fill in when a project or contact is picked on a draft. */
  app.get('/api/invoices/client-details', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.view');
    const q = z.object({ projectId: z.uuid().optional(), contactId: z.uuid().optional() }).parse(request.query);
    if (q.projectId) {
      const [p] = await db.select().from(project).where(and(eq(project.id, q.projectId), eq(project.workspaceId, ctx.workspace.id)));
      if (!p) throw notFound('Project');
      return { client: await projectClient(p) };
    }
    if (q.contactId) {
      const [c] = await db.select().from(contact).where(and(eq(contact.id, q.contactId), eq(contact.workspaceId, ctx.workspace.id)));
      if (!c) throw notFound('Contact');
      return { client: { contactId: c.id, clientName: c.company ?? c.name, clientPhone: c.phone, clientEmail: c.email, clientGstin: c.gstin, clientAddress: c.address, placeOfSupply: stateOfContact(c) } };
    }
    throw badRequest('Choose a project or a contact.');
  });

  app.get<{ Params: { id: string } }>('/api/invoices/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.view');
    const inv = await loadInvoice(ctx, request.params.id);
    const [view, history, unbilled] = await Promise.all([
      invoiceView(ctx.workspace, inv),
      purchaseHistory('invoice', inv.id),
      // Billable expenses on the same project not yet on an invoice (Zoho's "Unbilled Expenses available").
      inv.projectId && inv.status === 'draft'
        ? db.select({ id: expense.id, number: expense.number, date: expense.date, description: expense.description, costCode: expense.costCode, amount: expense.amount, taxable: expense.taxable, gstRate: expense.gstRate }).from(expense).where(and(eq(expense.projectId, inv.projectId), eq(expense.billable, true), eq(expense.approval, 'approved'), sql`${expense.invoiceId} is null`))
        : Promise.resolve([]),
    ]);
    return { ...view, place: inv.status === 'void' ? null : await placeConflicts(inv), canApprove: approvesFor(ctx, inv.submittedBy, 'invoices.edit'), history, unbilledExpenses: unbilled };
  });

  app.put<{ Params: { id: string } }>('/api/invoices/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.edit');
    const inv = await loadInvoice(ctx, request.params.id);
    // Issued invoices can be edited too (Zoho's Edit on every state); the change is kept in the history.
    if (inv.status === 'void' || inv.status === 'written_off' || inv.status === 'pending_approval') throw badRequest('A void, written-off or held invoice cannot be changed.');
    const body = headerBody.extend({ items: z.array(itemBody).max(500) }).parse(request.body);
    if (inv.status !== 'draft' && payable(inv.kind) && body.invoiceDate > istToday()) throw badRequest('A tax invoice cannot be dated in the future.');
    if (inv.status !== 'draft' && !body.items.length) throw badRequest('An issued invoice needs at least one line. Void it instead.');
    if (body.dueDate && body.dueDate < body.invoiceDate) throw badRequest('The due date is before the invoice date.');
    if (body.projectId) {
      const [p] = await db.select({ id: project.id }).from(project).where(and(eq(project.id, body.projectId), eq(project.workspaceId, ctx.workspace.id)));
      if (!p) throw badRequest('That project does not exist.');
    }
    const { items, ...header } = body;
    // Left empty, it is read from the project's site, or from the GSTIN or address on this invoice.
    if (inv.status === 'draft' && !header.placeOfSupply) {
      const [p] = header.projectId ? await db.select().from(project).where(eq(project.id, header.projectId)) : [];
      header.placeOfSupply = p ? await jobPlace(p) : stateOfContact({ gstin: header.clientGstin, state: null, address: header.clientAddress, city: null });
    }
    if (inv.status !== 'draft') {
      // An invoice cannot drop below what was already received on it.
      const paid = (await paidByInvoice([inv.id])).get(inv.id) ?? 0;
      const preview = quoteTotals(items, (await firmAt(ctx.workspace, inv.branchId)).state, header.placeOfSupply ?? null);
      if (preview.total + 0.005 < paid) throw badRequest(`The invoice cannot be less than the ${inr(paid)} already received. Remove a payment or raise a credit note.`);
    }
    const [row] = await db.update(invoice).set({ ...header, placeOfSupply: header.placeOfSupply ?? null }).where(eq(invoice.id, inv.id)).returning();
    // The state its site address does not say, answered here, is the project's answer: the next invoice does not ask again.
    if (header.placeOfSupply && row!.projectId) {
      const [p] = await db.select().from(project).where(eq(project.id, row!.projectId));
      if (p && !(await jobPlace(p))) await db.update(project).set({ placeOfSupply: header.placeOfSupply }).where(eq(project.id, p.id));
    }
    const totals = await saveItems(row!, items, ctx.workspace);
    if (inv.status !== 'draft') {
      const paid = (await paidByInvoice([inv.id])).get(inv.id) ?? 0;
      const [fresh] = await db.select().from(invoice).where(eq(invoice.id, inv.id));
      if (fresh) await settle(fresh);
      if (fresh?.projectId) await applyProjectCredits(fresh.projectId, { invoiceId: fresh.id });
      await logPurchase(ctx.workspace.id, 'invoice', inv.id, Math.abs(Number(inv.total) - totals.total) > 0.005 ? `Edited after issue: total ${inr(Number(inv.total))} → ${inr(totals.total)}` : 'Edited after issue', ctx.user.id);
    }
    return { invoice: row, totals };
  });

  /** Email the invoice to the client with the link to view and pay (Zoho's Send Email). */
  app.post<{ Params: { id: string } }>('/api/invoices/:id/email', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.view');
    if (!emailEnabled()) throw new HttpError(503, 'no_email', 'Email is not set up for ArchCRM yet. Share the invoice on WhatsApp instead.');
    const inv = await loadInvoice(ctx, request.params.id);
    if (inv.status === 'draft' || inv.status === 'pending_approval' || inv.status === 'void') throw badRequest('Issue the invoice before emailing it.');
    const body = z.object({ to: z.array(z.email()).min(1).max(10), cc: z.array(z.email()).max(10).default([]), subject: z.string().trim().min(1).max(200), message: z.string().trim().min(1).max(5000) }).parse(request.body);
    let token = inv.shareToken;
    if (!token) {
      token = randomBytes(18).toString('base64url');
      await db.update(invoice).set({ shareToken: token }).where(eq(invoice.id, inv.id));
    }
    const mail = simpleEmail({ greeting: `Dear ${inv.clientName},`, body: body.message, action: (await askOn(inv, (await invoiceFigures([inv.id])).get(inv.id), await billedTo(inv))).due > 0 ? 'View and pay the invoice' : 'View the invoice', url: `${env.WEB_ORIGINS[0] ?? ''}/inv/${token}`, footer: ctx.workspace.legalName || ctx.workspace.name });
    for (const to of [...body.to, ...body.cc]) await sendMail({ to, subject: body.subject, text: mail.text, html: mail.html });
    await logPurchase(ctx.workspace.id, 'invoice', inv.id, `Emailed to ${body.to.join(', ')}`, ctx.user.id);
    return { ok: true };
  });

  /** Give the draft its number (next in this financial year) and lock it. */
  app.post<{ Params: { id: string } }>('/api/invoices/:id/issue', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.edit');
    return issueInvoice(ctx, request.params.id);
  });

  /** Void an issued invoice (its number stays used, as GST requires). Not once money is recorded against it. */
  app.post<{ Params: { id: string } }>('/api/invoices/:id/void', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.edit');
    const inv = await loadInvoice(ctx, request.params.id);
    const { reason } = z.object({ reason: z.string().trim().min(3, 'Say why the invoice is being voided.').max(300) }).parse(request.body);
    if (inv.status === 'draft') throw badRequest('Delete a draft instead of voiding it.');
    if (inv.status === 'void') throw badRequest('This invoice is already void.');
    if (payable(inv.kind) && (await paidByInvoice([inv.id])).get(inv.id)) throw badRequest('Remove the payments and credit notes recorded against this invoice before voiding it.');
    const [row] = await db.update(invoice).set({ status: 'void', voidedAt: now(), voidReason: reason }).where(eq(invoice.id, inv.id)).returning();
    await unbillQuotation(inv);
    // Expenses billed on it become unbilled again, ready for the next invoice.
    await db.update(expense).set({ invoiceId: null }).where(eq(expense.invoiceId, inv.id));
    await logPurchase(ctx.workspace.id, 'invoice', inv.id, `Invoice voided: ${reason}`, ctx.user.id);
    if (inv.kind === 'credit_note' && inv.creditForId) {
      const [orig] = await db.select().from(invoice).where(eq(invoice.id, inv.creditForId));
      if (orig) await settle(orig);
    }
    return { invoice: row };
  });

  app.delete<{ Params: { id: string } }>('/api/invoices/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.delete');
    const inv = await loadInvoice(ctx, request.params.id);
    if (inv.status !== 'draft') throw badRequest('Only drafts can be deleted. Void an issued invoice instead.');
    await db.update(expense).set({ invoiceId: null }).where(eq(expense.invoiceId, inv.id));
    await db.delete(invoice).where(eq(invoice.id, inv.id));
    await unbillQuotation(inv);
    return reply.code(204).send();
  });

  /** Turn an issued proforma into a tax invoice draft with the same client and items. */
  app.post<{ Params: { id: string } }>('/api/invoices/:id/convert', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.create');
    const inv = await loadInvoice(ctx, request.params.id);
    if (inv.kind !== 'proforma' || inv.status === 'draft' || inv.status === 'void') throw badRequest('Only an issued proforma can be turned into a tax invoice.');
    const [existing] = await db.select({ id: invoice.id }).from(invoice).where(and(eq(invoice.proformaId, inv.id), sql`${invoice.status} <> 'void'`));
    if (existing) return reply.code(200).send({ invoice: existing, existing: true });
    const { subtotal, discountTotal, taxable, cgst, sgst, igst, roundOff, total, notes, milestoneId } = inv;
    const rest = { ...paperFor(inv), subtotal, discountTotal, taxable, cgst, sgst, igst, roundOff, total, notes, milestoneId };
    const date = istToday();
    const [q] = inv.quotationId ? await db.select().from(quotation).where(eq(quotation.id, inv.quotationId)) : [];
    const [m] = inv.milestoneId ? await db.select().from(projectMilestone).where(eq(projectMilestone.id, inv.milestoneId)) : [];
    const [p] = m ? await db.select().from(project).where(eq(project.id, m.projectId)) : [];
    const [row] = await db.transaction(async (tx) => {
      if (q || m) await assertNotBilled(tx, ctx.workspace.id, { quote: q, quoteLabel: q && quoteNumber(q.number, q.version, ctx.workspace.quotePrefix), project: p, milestone: m });
      return tx.insert(invoice).values({ ...rest, kind: 'tax', proformaId: inv.id, invoiceDate: date, dueDate: addDays(date, 15), createdBy: ctx.user.id }).returning();
    });
    const items = await db.select().from(invoiceItem).where(eq(invoiceItem.invoiceId, inv.id));
    if (items.length) await db.insert(invoiceItem).values(items.map(({ id: _x, invoiceId: _y, ...i }) => ({ ...i, invoiceId: row!.id })));
    return reply.code(201).send({ invoice: row });
  });

  /**
   * "Use advances": put money held on the project, whatever step it was received for, on this invoice.
   * A payment larger than what is left is split, so the rest stays free for the next invoice.
   */
  app.post<{ Params: { id: string } }>('/api/invoices/:id/apply-payments', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.edit');
    const inv = await loadInvoice(ctx, request.params.id);
    if (inv.kind !== 'tax' || inv.status === 'draft' || inv.status === 'void' || !inv.projectId) throw badRequest('Issue a tax invoice on a project before applying its payments.');
    const applied = await applyProjectCredits(inv.projectId, { invoiceId: inv.id, choose: true });
    if (!applied) throw badRequest('There are no project payments left to apply, or the invoice is settled.');
    return { applied };
  });

  /** A credit note against an issued tax invoice (a reduction after issue, as GST requires). Starts as a copy to edit down. */
  app.post<{ Params: { id: string } }>('/api/invoices/:id/credit-note', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.create');
    const inv = await loadInvoice(ctx, request.params.id);
    if (inv.kind !== 'tax' || inv.status === 'draft' || inv.status === 'void') throw badRequest('Raise a credit note against an issued tax invoice.');
    const [draft] = await db.select({ id: invoice.id }).from(invoice).where(and(eq(invoice.creditForId, inv.id), eq(invoice.status, 'draft')));
    if (draft) return reply.code(200).send({ invoice: draft, existing: true });
    const rest = paperFor(inv);
    const date = istToday();
    const [row] = await db
      .insert(invoice)
      .values({ ...rest, kind: 'credit_note', creditForId: inv.id, milestoneId: null, invoiceDate: date, dueDate: null, notes: null, terms: null, createdBy: ctx.user.id })
      .returning();
    const items = await db.select().from(invoiceItem).where(eq(invoiceItem.invoiceId, inv.id));
    if (items.length) await db.insert(invoiceItem).values(items.map(({ id: _x, invoiceId: _y, ...i }) => ({ ...i, invoiceId: row!.id })));
    await saveItems(row!, items.map((i) => ({ description: i.description, hsnSac: i.hsnSac, unit: i.unit, quantity: Number(i.quantity), rate: Number(i.rate), discountPercent: Number(i.discountPercent), discountAmount: i.discountAmount === null ? null : Number(i.discountAmount), gstRate: Number(i.gstRate) })), ctx.workspace);
    return reply.code(201).send({ invoice: row });
  });

  /**
   * A debit note against an issued tax invoice: the client owes more than was billed (short billing, extra work, a
   * rate change), as GST allows instead of re-issuing the invoice (Zoho Books' Debit Note). Collected like an invoice.
   */
  app.post<{ Params: { id: string } }>('/api/invoices/:id/debit-note', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.create');
    const inv = await loadInvoice(ctx, request.params.id);
    if (inv.kind !== 'tax' || inv.status === 'draft' || inv.status === 'void') throw badRequest('Raise a debit note against an issued tax invoice.');
    const [draft] = await db.select({ id: invoice.id }).from(invoice).where(and(eq(invoice.creditForId, inv.id), eq(invoice.kind, 'debit_note'), eq(invoice.status, 'draft')));
    if (draft) return reply.code(200).send({ invoice: draft, existing: true });
    const rest = paperFor(inv);
    const date = istToday();
    const [row] = await db
      .insert(invoice)
      .values({ ...rest, kind: 'debit_note', creditForId: inv.id, creditReason: null, milestoneId: null, invoiceDate: date, dueDate: addDays(date, 15), notes: null, createdBy: ctx.user.id, subtotal: 0, taxable: 0, cgst: 0, sgst: 0, igst: 0, roundOff: 0, total: 0 })
      .returning();
    return reply.code(201).send({ invoice: row });
  });

  const paymentBody = z.object({
    amount: z.number().positive('Enter the amount received.').max(100_000_000_000),
    tds: z.number().min(0).max(100_000_000_000).default(0),
    receivedOn: z.iso.date(),
    mode: z.enum(paymentModes),
    reference: text(80),
    note: text(500),
    bankCharges: z.number().min(0).max(1_000_000).default(0),
    depositTo: text(60),
  });

  app.post<{ Params: { id: string } }>('/api/invoices/:id/payments', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.edit');
    const inv = await loadInvoice(ctx, request.params.id);
    const body = paymentBody.parse(request.body);
    if (body.receivedOn > istToday()) throw badRequest('A payment cannot be in the future.');
    await recordInvoicePayment(ctx.workspace.id, ctx.user.id, inv, body);
    return reply.code(201).send({ ok: true });
  });

  app.delete<{ Params: { id: string; paymentId: string } }>('/api/invoices/:id/payments/:paymentId', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.edit');
    const inv = await loadInvoice(ctx, request.params.id);
    const pid = z.uuid().parse(request.params.paymentId);
    if (inv.kind === 'retainer') await changeRetainerPayment(inv, pid, null);
    await db.delete(projectPayment).where(and(eq(projectPayment.id, pid), eq(projectPayment.invoiceId, inv.id)));
    await db.delete(invoicePayment).where(and(eq(invoicePayment.id, pid), eq(invoicePayment.invoiceId, inv.id)));
    await settle(inv);
    return reply.code(204).send();
  });

  /** Write off what is left (Zoho's Write Off): a date and a reason; Cancel Write Off reopens the balance. */
  app.post<{ Params: { id: string } }>('/api/invoices/:id/write-off', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.edit');
    const inv = await loadInvoice(ctx, request.params.id);
    const body = z.object({ cancel: z.boolean().default(false), date: z.iso.date().optional(), reason: text(500) }).parse(request.body ?? {});
    if (body.cancel) {
      if (inv.status !== 'written_off') throw badRequest('This invoice is not written off.');
      const [r] = await db.update(invoice).set({ status: 'issued', writtenOffOn: null, writeOffAmount: null, writeOffReason: null }).where(eq(invoice.id, inv.id)).returning();
      await settle(r!);
      await logPurchase(ctx.workspace.id, 'invoice', inv.id, 'Write-off cancelled: the balance is due again', ctx.user.id);
      return { ok: true };
    }
    if (!payable(inv.kind) || (inv.status !== 'issued' && inv.status !== 'partly_paid')) throw badRequest('Only an unpaid tax invoice can be written off.');
    if (!body.date || !body.reason) throw badRequest('Enter the date and the reason for the write-off.');
    if (body.date > istToday()) throw badRequest('The write-off date cannot be in the future.');
    const paid = (await paidByInvoice([inv.id])).get(inv.id) ?? 0;
    const left = Math.round((Number(inv.total) - paid) * 100) / 100;
    await db.update(invoice).set({ status: 'written_off', writtenOffOn: body.date, writeOffAmount: left, writeOffReason: body.reason }).where(eq(invoice.id, inv.id));
    await logPurchase(ctx.workspace.id, 'invoice', inv.id, `₹${left.toLocaleString('en-IN')} written off: ${body.reason}`, ctx.user.id);
    return { ok: true, amount: left };
  });

  /** A new draft with the same client, project and lines, dated today (Zoho's Clone). */
  app.post<{ Params: { id: string } }>('/api/invoices/:id/clone', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.create');
    const inv = await loadInvoice(ctx, request.params.id);
    if (inv.kind === 'credit_note' || inv.kind === 'debit_note') throw badRequest('Credit and debit notes cannot be copied.');
    const date = istToday();
    const items = await db.select().from(invoiceItem).where(eq(invoiceItem.invoiceId, inv.id)).orderBy(asc(invoiceItem.position));
    const [row] = await db
      .insert(invoice)
      .values({ workspaceId: ctx.workspace.id, kind: inv.kind, contactId: inv.contactId, projectId: inv.projectId, dealId: inv.dealId, clientName: inv.clientName, clientAddress: inv.clientAddress, siteAddress: inv.siteAddress, clientGstin: inv.clientGstin, clientPhone: inv.clientPhone, clientEmail: inv.clientEmail, placeOfSupply: inv.placeOfSupply, invoiceDate: date, dueDate: addDays(date, 15), notes: inv.notes, terms: inv.terms, createdBy: ctx.user.id })
      .returning();
    if (items.length) await saveItems(row!, items.map((i) => ({ description: i.description, hsnSac: i.hsnSac, unit: i.unit, quantity: Number(i.quantity), rate: Number(i.rate), discountPercent: Number(i.discountPercent), discountAmount: i.discountAmount === null ? null : Number(i.discountAmount), gstRate: Number(i.gstRate) })), ctx.workspace);
    await logPurchase(ctx.workspace.id, 'invoice', row!.id, `Copied from ${inv.number ?? 'a draft'}`, ctx.user.id);
    const [fresh] = await db.select().from(invoice).where(eq(invoice.id, row!.id));
    return reply.code(201).send({ invoice: fresh });
  });

  /** When the client says they will pay, with a note (Zoho's Expected Payment Date). */
  app.post<{ Params: { id: string } }>('/api/invoices/:id/expected-payment', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.edit');
    const inv = await loadInvoice(ctx, request.params.id);
    const body = z.object({ date: z.iso.date(), note: z.string().trim().min(1, 'Add a note.').max(500) }).parse(request.body);
    await db.update(invoice).set({ expectedPaymentDate: body.date }).where(eq(invoice.id, inv.id));
    await logPurchase(ctx.workspace.id, 'invoice', inv.id, `Expected payment date set to ${body.date}: ${body.note}`, ctx.user.id);
    return { ok: true };
  });

  /** A payment reminder sent from the phone on WhatsApp: the text says how late, the number, due date and amount. */
  app.post<{ Params: { id: string } }>('/api/invoices/:id/reminder', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.view');
    const inv = await loadInvoice(ctx, request.params.id);
    if (!payable(inv.kind) || (inv.status !== 'issued' && inv.status !== 'partly_paid')) throw badRequest('Only an unpaid invoice needs a reminder.');
    let token = inv.shareToken;
    if (!token) {
      token = randomBytes(18).toString('base64url');
      await db.update(invoice).set({ shareToken: token }).where(eq(invoice.id, inv.id));
    }
    const { due: left } = await askOn(inv, (await invoiceFigures([inv.id])).get(inv.id), await billedTo(inv));
    if (left <= 0) throw badRequest('The client’s advance covers this invoice. Use the advance on it instead.');
    const today = istToday();
    const late = inv.dueDate && inv.dueDate < today ? Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${inv.dueDate}T00:00:00Z`)) / 86_400_000) : 0;
    await db.update(invoice).set({ reminderSentAt: now() }).where(eq(invoice.id, inv.id));
    await logPurchase(ctx.workspace.id, 'invoice', inv.id, late ? `Payment reminder sent (${late} days overdue)` : 'Payment reminder sent', ctx.user.id);
    return { token, phone: inv.clientPhone, balance: left, daysLate: late, number: inv.number, dueDate: inv.dueDate };
  });

  /** Add the project's unbilled billable expenses to a draft invoice as lines (Zoho's "Include Unbilled Items"). */
  app.post<{ Params: { id: string } }>('/api/invoices/:id/add-expenses', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.edit');
    const inv = await loadInvoice(ctx, request.params.id);
    if (inv.status !== 'draft' || !inv.projectId) throw badRequest('Expenses can be added to a draft project invoice.');
    const { ids } = z.object({ ids: z.array(z.uuid()).min(1).max(200) }).parse(request.body);
    const rows = await db.select().from(expense).where(and(inArray(expense.id, ids), eq(expense.projectId, inv.projectId), eq(expense.billable, true), eq(expense.approval, 'approved'), sql`${expense.invoiceId} is null`));
    if (!rows.length) throw badRequest('These expenses are already billed.');
    const existing = await db.select().from(invoiceItem).where(eq(invoiceItem.invoiceId, inv.id)).orderBy(asc(invoiceItem.position));
    const lines = [
      ...existing.map((i) => ({ description: i.description, hsnSac: i.hsnSac, unit: i.unit, quantity: Number(i.quantity), rate: Number(i.rate), discountPercent: Number(i.discountPercent), discountAmount: i.discountAmount === null ? null : Number(i.discountAmount), gstRate: Number(i.gstRate) })),
      ...rows.map((e) => ({ description: `${e.description} (${e.costCode}, ${e.date})`, hsnSac: null, unit: 'lumpsum', quantity: 1, rate: Number(e.taxable), discountPercent: 0, gstRate: Number(e.gstRate) })),
    ];
    await saveItems(inv, lines, ctx.workspace);
    await db.update(expense).set({ invoiceId: inv.id }).where(inArray(expense.id, rows.map((r) => r.id)));
    await logPurchase(ctx.workspace.id, 'invoice', inv.id, `${rows.length} unbilled ${rows.length === 1 ? 'expense' : 'expenses'} added`, ctx.user.id);
    return { added: rows.length };
  });

  /** Receivables ageing by client (Zoho's Aging Summary): current, 1–15, 16–30, 31–45 and over 45 days past due. */
  app.get('/api/invoices/ageing', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.view');
    const today = istToday();
    const rows = (
      await db.execute(sql`
        with i as (
          -- What is due comes from the one source of figures (figures_invoice).
          select inv.client_name, coalesce(inv.contact_id, p.contact_id) as contact_id, f.due::float as due,
            greatest(0, ${today}::date - coalesce(inv.due_date, inv.invoice_date)) as late
          from invoice inv join figures_invoice f on f.id = inv.id left join project p on p.id = inv.project_id where inv.workspace_id = ${ctx.workspace.id} and f.due > 0.005
        )
        select max(client_name) as "clientName", contact_id as "contactId",
          coalesce(sum(due) filter (where late = 0), 0)::float as current,
          coalesce(sum(due) filter (where late between 1 and 15), 0)::float as d15,
          coalesce(sum(due) filter (where late between 16 and 30), 0)::float as d30,
          coalesce(sum(due) filter (where late between 31 and 45), 0)::float as d45,
          coalesce(sum(due) filter (where late > 45), 0)::float as over45,
          coalesce(sum(due), 0)::float as total
        from i group by contact_id, case when contact_id is null then client_name end order by total desc`)
    ).rows as Array<{ clientName: string; contactId: string | null; current: number; d15: number; d30: number; d45: number; over45: number; total: number }>;
    // Money a client paid that is not on an invoice yet (project money, unused advances) stands beside what they owe. It is
    // held for work still to be billed, so it is not taken off.
    const credits = (
      await db.execute(sql`
        select f.id, (f.advance_unused + f.unapplied)::float as credit
        from figures_contact f
        where f.workspace_id = ${ctx.workspace.id} and f.advance_unused + f.unapplied > 0.005`)
    ).rows as Array<{ id: string; credit: number }>;
    return { rows: rows.map((r) => ({ ...r, credit: Number(credits.find((c) => c.id === r.contactId)?.credit ?? 0) })) };
  });

  /** View-only link for the client (WhatsApp), with UPI and bank details for paying. */
  app.post<{ Params: { id: string } }>('/api/invoices/:id/share', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.view');
    const inv = await loadInvoice(ctx, request.params.id);
    if (inv.status === 'draft') throw badRequest('Issue the invoice before sharing it with the client.');
    let token = inv.shareToken;
    if (!token) {
      token = randomBytes(18).toString('base64url');
      await db.update(invoice).set({ shareToken: token }).where(eq(invoice.id, inv.id));
    }
    return { token, phone: inv.clientPhone };
  });

  const shared = async (token: string) => {
    if (!/^[A-Za-z0-9_-]{20,40}$/.test(token)) throw notFound('Invoice');
    const [row] = await db.select({ inv: invoice, w: workspace }).from(invoice).innerJoin(workspace, eq(workspace.id, invoice.workspaceId)).where(eq(invoice.shareToken, token));
    if (!row || row.inv.status === 'draft' || row.inv.status === 'void') throw notFound('Invoice');
    return row;
  };

  app.get<{ Params: { token: string } }>('/api/public/invoices/:token', async (request, reply) => {
    const { inv, w } = await shared(request.params.token);
    if (!inv.viewedAt) {
      await db.update(invoice).set({ viewedAt: now() }).where(eq(invoice.id, inv.id));
      await logPurchase(inv.workspaceId, 'invoice', inv.id, 'Client opened the invoice link', null);
    }
    reply.header('Cache-Control', 'no-store');
    reply.header('X-Robots-Tag', 'noindex');
    const view = await invoiceView(w, inv);
    const { createdBy: _c, contactId: _ct, dealId: _d, workspaceId: _w, projectId: _p, quotationId: _q, milestoneId: _m, proformaId: _pf, ...rest } = view.invoice;
    return { ...view, projectBilling: null, unpaidRetainers: [], invoice: rest, payments: view.payments.map(({ byName: _b, ...p }) => p), project: null, online: Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET) || Boolean(w.payuKey && w.payuSalt) };
  });

  app.get<{ Params: { token: string } }>('/api/public/invoices/:token/logo', async (request, reply) => {
    const { w } = await shared(request.params.token);
    if (!w.logoKey) throw notFound('Logo');
    const full = filePath(w.logoKey);
    const ext = path.extname(full).slice(1);
    reply.header('Content-Type', ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg');
    reply.header('Cache-Control', 'private, max-age=300');
    return reply.send(createReadStream(full));
  });

  /** TallyPrime import file for a period: party ledgers and the sales, credit note, purchase, receipt and payment vouchers. */
  app.get('/api/exports/tally', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.view');
    if (!ctx.permissions.has('data.export') || !ctx.permissions.has('costs.view')) throw forbidden('Your role cannot export the books. Ask the owner.');
    const { from, to, branch: at } = z.object({ from: z.iso.date(), to: z.iso.date(), branch: z.uuid().optional() }).refine((x) => x.from <= x.to, 'The start date is after the end date.').parse(request.query);
    const firm = await firmAt(ctx.workspace, at);
    const { xml } = await tallyExport(ctx.workspace.id, firm.legalName || firm.name, firm.state, from, to, at);
    reply.header('Content-Type', 'application/xml; charset=utf-8');
    reply.header('Content-Disposition', `attachment; filename="archcrm-tally-${from}-to-${to}.xml"`);
    return reply.send(xml);
  });

  /** Sales register for the accountant: one row per issued tax invoice, with GST split (GSTR-1 style). */
  app.get('/api/invoices/export', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.view');
    if (!ctx.permissions.has('data.export')) throw badRequest('Your role cannot export data. Ask the owner to allow "Export data".');
    const { from, to, branch: at } = z.object({ from: z.iso.date(), to: z.iso.date(), branch: z.uuid().optional() }).parse(request.query);
    const branches = await db.select().from(branch).where(eq(branch.workspaceId, ctx.workspace.id));
    const billedBy = new Map(await Promise.all(branches.map(async (b) => [b.id, await firmAt(ctx.workspace, b.id)] as const)));
    const rows = await db
      .select()
      .from(invoice)
      .where(and(eq(invoice.workspaceId, ctx.workspace.id), inArray(invoice.kind, ['tax', 'credit_note', 'debit_note']), sql`${invoice.status} <> 'draft'`, at ? eq(invoice.branchId, at) : undefined, sql`${invoice.invoiceDate} between ${from}::date and ${to}::date`))
      .orderBy(asc(invoice.fy), asc(invoice.series), asc(invoice.seq));
    const cell = (v: unknown) => {
      const s = String(v ?? '');
      const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
      return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
    };
    const head = ['Invoice number', 'Invoice date', 'Status', 'Client', 'Client GSTIN', 'Place of supply', 'Taxable value', 'CGST', 'SGST', 'IGST', 'Round off', 'Invoice total', 'Type', ...(branches.length ? ['Branch', 'Our GSTIN'] : [])];
    const lines = rows.map((r) =>
      {
        const sign = r.kind === 'credit_note' ? -1 : 1;
        const money = (v: number) => (sign * Number(v)).toFixed(2);
        return [r.number, r.invoiceDate, r.status === 'void' ? 'Cancelled' : 'Active', r.clientName, r.clientGstin, r.placeOfSupply, money(r.taxable), money(r.cgst), money(r.sgst), money(r.igst), money(r.roundOff), money(r.total), r.kind === 'credit_note' ? (r.clientGstin ? 'Credit note B2B' : 'Credit note B2C') : r.kind === 'debit_note' ? (r.clientGstin ? 'Debit note B2B' : 'Debit note B2C') : r.clientGstin ? 'B2B' : 'B2C', ...(branches.length ? [billedBy.get(r.branchId ?? '')?.branchName, billedBy.get(r.branchId ?? '')?.gstin] : [])]
          .map(cell)
          .join(',');
      },
    );
    reply.header('Content-Type', 'text/csv; charset=utf-8');
    reply.header('Content-Disposition', `attachment; filename="sales-register-${from}-to-${to}.csv"`);
    return `\uFEFF${[head.join(','), ...lines].join('\r\n')}`;
  });
}
