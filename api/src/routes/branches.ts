import { and, asc, eq, ne, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { branch, deal, dealActivity, invoice, invoiceItem, lead, leadActivity, project, purchaseBill, purchaseOrder, quotation } from '../db/schema/index.js';
import { branchTables, firmAt, openBranch } from '../lib/branches.js';
import { now } from '../lib/clock.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, conflict, notFound } from '../lib/errors.js';
import { normalizePhone } from '../lib/phone.js';
import { logPurchase } from '../lib/purchase-log.js';
import { GSTIN_PATTERN, indianStates, isValidGstin, PINCODE_PATTERN, stateKeys } from '../modules/india.js';
import { quoteTotals } from '../modules/quote-math.js';
import { loadDeal } from './deals.js';
import { loadInvoice, saveItems } from './invoices.js';
import { loadLead } from './leads.js';
import { loadProject } from './projects.js';
import { loadBill } from './purchase-bills.js';
import { loadOrder } from './purchase.js';
import { loadQuote, recalcQuote } from './quotations.js';

const text = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null);
const fields = {
  name: z.string().trim().min(1, 'Name the branch.').max(80),
  code: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .refine((v) => /^[A-Z0-9]{2,3}$/.test(v), 'Use 2 or 3 letters or digits, such as BLR.'),
  addressLine: text(300),
  city: text(80),
  state: z.enum(stateKeys, 'Choose the state.'),
  pincode: text(6).refine((v) => !v || PINCODE_PATTERN.test(v), 'Enter a 6-digit PIN code.'),
  phone: text(20).transform((v, c) => {
    if (!v) return null;
    const p = normalizePhone(v);
    if (!p) c.addIssue({ code: 'custom', message: 'Enter a valid phone number.' });
    return p;
  }),
  email: z.email('Enter a valid email.').nullish().or(z.literal('')).transform((v) => v || null),
  gstin: text(15)
    .transform((v) => (v ? v.toUpperCase() : null))
    .refine((v) => !v || (GSTIN_PATTERN.test(v) && isValidGstin(v)), 'Enter a valid GSTIN.'),
};
const body = z.object(fields);

/** A GSTIN starts with the code of the state it is registered in. */
function checkGstin(gstin: string | null, state: string) {
  const s = indianStates.find((x) => x.key === state);
  if (gstin && s && !gstin.startsWith(s.code)) throw badRequest(`This GSTIN is not from ${s.label}. One registered there starts with ${s.code}.`);
}

/** What a branch's details are worked out from, so the settings page shows what will print. */
async function list(ctx: WorkspaceContext) {
  const rows = await db.select().from(branch).where(eq(branch.workspaceId, ctx.workspace.id)).orderBy(sql`${branch.isPrimary} desc`, sql`${branch.closedAt} is not null`, asc(branch.name));
  const people = [...ctx.org.people.values()].filter((p) => p.active);
  return Promise.all(
    rows.map(async (b) => {
      const at = await firmAt(ctx.workspace, b.id);
      return { ...b, addressLine: at.addressLine, city: at.city, state: at.state, pincode: at.pincode, phone: b.isPrimary ? at.phone : b.phone, email: b.isPrimary ? at.email : b.email, printsGstin: at.gstin, people: people.filter((p) => p.branchId === b.id).length };
    }),
  );
}

const recordCount = async (id: string) => {
  const parts = branchTables.map((t) => sql`(select count(*) from ${sql.identifier(t)} where branch_id = ${id})`);
  return Number((await db.execute(sql`select (${sql.join(parts, sql` + `)})::int as n`)).rows[0]!.n);
};

/** Each kind of record that belongs to a branch: who may move it, and what moving it changes. */
const movable = {
  lead: { edit: 'leads.edit', table: lead, load: loadLead },
  deal: { edit: 'deals.edit', table: deal, load: loadDeal },
  project: { edit: 'projects.edit', table: project, load: loadProject },
  quotation: { edit: 'quotations.edit', table: quotation, load: loadQuote },
  invoice: { edit: 'invoices.edit', table: invoice, load: loadInvoice },
  order: { edit: 'purchase.edit', table: purchaseOrder, load: loadOrder },
  bill: { edit: 'purchase.edit', table: purchaseBill, load: loadBill },
} as const;
const kinds = Object.keys(movable) as Array<keyof typeof movable>;

/** Settings > Branches (Zoho Books' Locations), and moving a record to another branch. */
export async function branchRoutes(app: FastifyInstance) {
  app.get('/api/branches', async (request) => ({ branches: await list(await requireMember(request)) }));

  app.post('/api/branches', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const b = body.parse(request.body);
    checkGstin(b.gstin, b.state);
    const made = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`branch:${ctx.workspace.id}`}))`);
      const all = await tx.select().from(branch).where(eq(branch.workspaceId, ctx.workspace.id));
      if (all.some((x) => x.code === b.code)) throw conflict(`${b.code} is already used by another branch.`);
      // The first branch added is really the second office: the firm so far becomes the head office, with all its records.
      if (!all.length) {
        const [main] = await tx.insert(branch).values({ workspaceId: ctx.workspace.id, name: 'Head office', isPrimary: true }).returning();
        for (const t of branchTables) await tx.execute(sql`update ${sql.identifier(t)} set branch_id = ${main!.id} where workspace_id = ${ctx.workspace.id} and branch_id is null`);
      }
      const [row] = await tx.insert(branch).values({ ...b, workspaceId: ctx.workspace.id }).returning();
      return row!;
    });
    return reply.code(201).send({ branch: made });
  });

  app.patch<{ Params: { id: string } }>('/api/branches/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const id = z.uuid().parse(request.params.id);
    const [cur] = await db.select().from(branch).where(and(eq(branch.id, id), eq(branch.workspaceId, ctx.workspace.id)));
    if (!cur) throw notFound('Branch');
    const raw = z.object({ closed: z.boolean().optional() }).parse(request.body);
    if (raw.closed !== undefined) {
      if (cur.isPrimary) throw badRequest('The head office cannot be closed.');
      if (raw.closed && ctx.org.branchPeople(id).some((p) => ctx.org.people.get(p)?.active)) throw badRequest('People still work from this branch. Give them another branch first, in Users and teams.');
      const [row] = await db.update(branch).set({ closedAt: raw.closed ? now() : null }).where(eq(branch.id, id)).returning();
      return { branch: row };
    }
    // The head office prints the organization's own details, so only its name is its own.
    if (cur.isPrimary) {
      const { name } = z.object({ name: fields.name }).parse(request.body);
      const [row] = await db.update(branch).set({ name }).where(eq(branch.id, id)).returning();
      return { branch: row };
    }
    const b = body.parse(request.body);
    checkGstin(b.gstin, b.state);
    const [clash] = await db.select({ id: branch.id }).from(branch).where(and(eq(branch.workspaceId, ctx.workspace.id), eq(branch.code, b.code), ne(branch.id, id)));
    if (clash) throw conflict(`${b.code} is already used by another branch.`);
    if (b.code !== cur.code) {
      const [used] = await db.select({ n: invoice.number }).from(invoice).where(and(eq(invoice.workspaceId, ctx.workspace.id), eq(invoice.series, cur.code), sql`${invoice.number} is not null`)).limit(1);
      if (used) throw badRequest(`The code cannot change: invoice ${used.n} already uses it.`);
    }
    // An issued invoice's tax was worked out from this state and GSTIN.
    if (b.state !== cur.state) {
      const [used] = await db.select({ n: invoice.number }).from(invoice).where(and(eq(invoice.branchId, id), sql`${invoice.number} is not null`)).limit(1);
      if (used) throw badRequest(`The state cannot change: invoice ${used.n} was issued from it. Add a new branch instead.`);
    }
    const [row] = await db.update(branch).set(b).where(eq(branch.id, id)).returning();
    return { branch: row };
  });

  app.delete<{ Params: { id: string } }>('/api/branches/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const id = z.uuid().parse(request.params.id);
    const [cur] = await db.select().from(branch).where(and(eq(branch.id, id), eq(branch.workspaceId, ctx.workspace.id)));
    if (!cur) throw notFound('Branch');
    if (cur.isPrimary) {
      const [others] = await db.select({ id: branch.id }).from(branch).where(and(eq(branch.workspaceId, ctx.workspace.id), ne(branch.id, id))).limit(1);
      if (others) throw badRequest('The head office cannot be deleted while there are other branches.');
    } else if (await recordCount(id)) throw badRequest('This branch has people or records. Close it instead, so they keep it.');
    await db.delete(branch).where(eq(branch.id, id));
    return reply.code(204).send();
  });

  /** Move a record to another branch. A draft's tax is worked out again; an issued document stays with the GSTIN it was issued under. */
  app.put<{ Params: { kind: string; id: string } }>('/api/branches/of/:kind/:id', async (request) => {
    const ctx = await requireMember(request);
    const kind = z.enum(kinds as [keyof typeof movable, ...Array<keyof typeof movable>]).parse(request.params.kind);
    assertCan(ctx, movable[kind].edit);
    const to = await openBranch(ctx, z.object({ branchId: z.uuid() }).parse(request.body).branchId);
    const rec = await movable[kind].load(ctx, request.params.id);
    if (rec.branchId === to.id) return { ok: true };
    if ((kind === 'quotation' || kind === 'invoice' || kind === 'order') && (rec as { status: string }).status !== 'draft') throw badRequest('Only a draft can move to another branch, because its number and tax come from the branch.');
    if (kind === 'bill' && (rec as { status: string }).status === 'void') throw badRequest('A void bill cannot be changed.');
    const table = movable[kind].table;
    await db.update(table).set({ branchId: to.id }).where(eq(table.id, rec.id));
    if (kind === 'quotation') await recalcQuote(ctx.workspace, (await db.select().from(quotation).where(eq(quotation.id, rec.id)))[0]!);
    if (kind === 'invoice') {
      const inv = (await db.select().from(invoice).where(eq(invoice.id, rec.id)))[0]!;
      const items = await db.select().from(invoiceItem).where(eq(invoiceItem.invoiceId, inv.id)).orderBy(asc(invoiceItem.position));
      if (items.length) await saveItems(inv, items.map(({ id: _id, invoiceId: _v, position: _p, amount: _a, ...i }) => i), ctx.workspace);
    }
    if (kind === 'order' || kind === 'bill') {
      const { state } = await firmAt(ctx.workspace, to.id);
      const r = rec as { vendorState: string | null };
      const items = (await db.execute(kind === 'order' ? sql`select quantity::float, rate::float, discount_percent::float as "discountPercent", gst_rate::float as "gstRate" from purchase_order_item where order_id = ${rec.id}` : sql`select quantity::float, rate::float, discount_percent::float as "discountPercent", gst_rate::float as "gstRate" from purchase_bill_item where bill_id = ${rec.id}`)).rows as Array<{ quantity: number; rate: number; discountPercent: number; gstRate: number }>;
      const { cgst, sgst, igst } = quoteTotals(items, state, r.vendorState);
      const target = kind === 'order' ? purchaseOrder : purchaseBill;
      await db.update(target).set({ cgst, sgst, igst }).where(eq(target.id, rec.id));
    }
    const note = `Moved to ${to.name}`;
    // A lead and its deal are one thing to the people who use them, so they stay in one branch.
    if (kind === 'lead') await db.update(deal).set({ branchId: to.id }).where(eq(deal.leadId, rec.id));
    if (kind === 'deal' && (rec as { leadId?: string | null }).leadId) await db.update(lead).set({ branchId: to.id }).where(eq(lead.id, (rec as { leadId: string }).leadId));
    if (kind === 'lead') await db.insert(leadActivity).values({ workspaceId: ctx.workspace.id, leadId: rec.id, type: 'owner', body: note, createdBy: ctx.user.id });
    else if (kind === 'deal') await db.insert(dealActivity).values({ workspaceId: ctx.workspace.id, dealId: rec.id, type: 'owner', body: note, createdBy: ctx.user.id });
    else if (kind !== 'project') await logPurchase(ctx.workspace.id, kind, rec.id, note, ctx.user.id);
    return { ok: true };
  });
}
