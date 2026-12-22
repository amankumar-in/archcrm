// What the firm owes the people who refer clients (channel partners' brokerage in property CRMs): the referrer's percentage
// of each booked deal, on the agreed value before GST. It is worked out until someone records the bill, which then goes
// through Purchase like any vendor bill, with TDS on commission, payments and the project's costs.
import { and, desc, eq, or, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { contact, deal, lead, pipelineStage, project, purchaseBill, referralCommission } from '../db/schema/index.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, notFound } from '../lib/errors.js';
import { dealFigures } from '../lib/figures.js';
import { recordScope } from '../lib/record-access.js';
import { now } from '../lib/clock.js';
import { createBill } from './purchase-bills.js';

/** TDS on commission starts once a person is paid more than this in a financial year. */
const TDS_FROM = 20_000;
const istToday = () => new Date(now().getTime() + 330 * 60_000).toISOString().slice(0, 10);
const r2 = (n: number) => Math.round(n * 100) / 100;

export async function commissions(ctx: WorkspaceContext, only: { contactId?: string; dealId?: string }) {
  const rows = await db
    .select({
      dealId: deal.id,
      dealNumber: deal.number,
      dealName: deal.name,
      value: deal.value,
      bookedOn: deal.bookedOn,
      kind: pipelineStage.kind,
      contactId: contact.id,
      contactName: contact.name,
      gstin: contact.gstin,
      state: contact.state,
      usual: contact.commissionPercent,
      own: referralCommission,
      billId: purchaseBill.id,
      billNumber: purchaseBill.number,
      billStatus: purchaseBill.status,
      agreed: sql<number | null>`(select sum(q.taxable)::float from quotation q where q.deal_id = "deal"."id" and q.status = 'accepted')`,
      projectId: sql<string | null>`(select p.id from ${project} p where p.deal_id = "deal"."id" limit 1)`,
    })
    .from(deal)
    .innerJoin(pipelineStage, eq(pipelineStage.id, deal.stageId))
    .innerJoin(lead, eq(lead.id, deal.leadId))
    .innerJoin(contact, eq(contact.id, lead.referredById))
    .leftJoin(referralCommission, and(eq(referralCommission.dealId, deal.id), eq(referralCommission.contactId, contact.id)))
    .leftJoin(purchaseBill, and(eq(purchaseBill.id, referralCommission.billId), sql`${purchaseBill.status} <> 'void'`))
    .where(
      and(
        eq(deal.workspaceId, ctx.workspace.id),
        recordScope(ctx, deal),
        only.contactId ? eq(contact.id, only.contactId) : undefined,
        // On the deal itself the amount shows before booking too, as what will be owed.
        only.dealId ? eq(deal.id, only.dealId) : or(eq(pipelineStage.kind, 'won'), sql`${purchaseBill.id} is not null`),
      ),
    )
    .orderBy(desc(deal.bookedOn), desc(deal.number));
  const figures = await dealFigures(rows.map((r) => r.dealId));
  return rows.map((r) => {
    const percent = r.own?.percent ?? r.usual;
    const base = r2(r.own?.base ?? r.agreed ?? (ctx.workspace.dealValueIncludesGst ? (r.value ?? 0) / 1.18 : (r.value ?? 0)));
    return {
      dealId: r.dealId,
      dealNumber: r.dealNumber,
      dealName: r.dealName,
      contactId: r.contactId,
      contactName: r.contactName,
      gstin: r.gstin,
      state: r.state,
      projectId: r.projectId,
      bookedOn: r.bookedOn,
      percent,
      base,
      amount: percent == null ? 0 : Math.round((base * percent) / 100),
      note: r.own?.note ?? null,
      received: figures.get(r.dealId)?.received ?? 0,
      bill: r.billId ? { id: r.billId, number: r.billNumber!, status: r.billStatus! } : null,
      status: r.billId ? (r.billStatus === 'paid' ? ('paid' as const) : ('billed' as const)) : r.own?.waived ? ('waived' as const) : percent == null ? ('no_rate' as const) : r.kind === 'won' ? ('due' as const) : ('expected' as const),
    };
  });
}

export async function commissionRoutes(app: FastifyInstance) {
  app.get('/api/commissions', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'costs.view');
    const q = z.object({ contactId: z.uuid().optional(), dealId: z.uuid().optional() }).parse(request.query);
    const list = await commissions(ctx, q);
    const due = list.filter((c) => c.status === 'due').reduce((s, c) => s + c.amount, 0);
    return { commissions: q.contactId || q.dealId ? list : list.filter((c) => c.status !== 'no_rate'), due };
  });

  const one = async (ctx: WorkspaceContext, id: string) => {
    const parsed = z.uuid().safeParse(id);
    const [c] = parsed.success ? await commissions(ctx, { dealId: parsed.data }) : [];
    if (!c) throw notFound('Commission');
    return c;
  };

  /** Another percentage or value for this deal, or no commission at all. */
  app.put<{ Params: { dealId: string } }>('/api/commissions/:dealId', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'costs.view');
    assertCan(ctx, 'purchase.create');
    const body = z
      .object({ percent: z.number().min(0).max(100).nullish(), base: z.number().min(0).max(1_000_000_000_000).nullish(), waived: z.boolean().default(false), note: z.string().trim().max(500).nullish().transform((v) => v || null) })
      .parse(request.body);
    const c = await one(ctx, request.params.dealId);
    if (c.bill) throw badRequest('The bill for this commission is already recorded. Change the bill instead.');
    const values = { contactId: c.contactId, percent: body.percent ?? null, base: body.base ?? null, waived: body.waived, note: body.note, billId: null };
    await db.insert(referralCommission).values({ dealId: c.dealId, workspaceId: ctx.workspace.id, ...values }).onConflictDoUpdate({ target: referralCommission.dealId, set: values });
    return { commission: await one(ctx, c.dealId) };
  });

  /** Records it as a bill from the referrer: GST only if they are registered, TDS once the year's total passes the limit. */
  app.post<{ Params: { dealId: string } }>('/api/commissions/:dealId/bill', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'costs.view');
    assertCan(ctx, 'purchase.create');
    const c = await one(ctx, request.params.dealId);
    if (c.status !== 'due') throw badRequest(c.bill ? 'The bill for this commission is already recorded.' : c.status === 'expected' ? 'Commission is owed once the deal is booked.' : c.status === 'waived' ? 'This commission is marked as not payable.' : 'Set the commission percentage first.');
    if (c.amount <= 0) throw badRequest('There is nothing to pay. Check the deal’s value and the percentage.');
    const today = istToday();
    const fyStart = `${Number(today.slice(5, 7)) >= 4 ? today.slice(0, 4) : Number(today.slice(0, 4)) - 1}-04-01`;
    // Claimed first, so pressing twice never makes two bills.
    const bill = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`commission:${c.dealId}`}))`);
      if ((await one(ctx, c.dealId)).bill) throw badRequest('The bill for this commission is already recorded.');
      const [year] = await tx
        .select({ v: sql<number>`coalesce(sum(${purchaseBill.taxable}), 0)::float` })
        .from(referralCommission)
        .innerJoin(purchaseBill, eq(purchaseBill.id, referralCommission.billId))
        .where(and(eq(referralCommission.contactId, c.contactId), sql`${purchaseBill.status} <> 'void'`, sql`${purchaseBill.billDate} >= ${fyStart}`));
      const tds = (year?.v ?? 0) + c.amount > TDS_FROM;
      const made = await createBill(
        ctx,
        {
          vendorName: c.contactName,
          vendorGstin: c.gstin,
          vendorState: c.state,
          billDate: today,
          costCode: 'Other',
          ...(tds ? { tdsSection: '194H', tdsRate: 2 } : { tdsRate: 0 }),
          notes: `Referral commission, ${c.percent}% of ₹${c.base.toLocaleString('en-IN')} on D-${String(c.dealNumber).padStart(4, '0')} ${c.dealName}`,
          items: [{ description: `Referral commission for ${c.dealName} (${c.percent}%)`, unit: 'lumpsum', quantity: 1, rate: c.amount, gstRate: c.gstin ? 18 : 0, costCode: 'Other' }],
        },
        { vendorId: c.contactId, projectId: c.projectId },
      );
      const values = { contactId: c.contactId, percent: c.percent, base: c.base, waived: false, billId: made.id };
      await tx.insert(referralCommission).values({ dealId: c.dealId, workspaceId: ctx.workspace.id, ...values }).onConflictDoUpdate({ target: referralCommission.dealId, set: values });
      return made;
    });
    return reply.code(201).send({ bill, commission: await one(ctx, c.dealId) });
  });
}
