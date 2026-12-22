// Money returned to a client. One record for every way in (a payment on a project, an advance, a project's credit balance):
// how much, when, how and its reference, like money received. What was received stays as it was.
import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/client.js';
import { clientRefund, customerAdvance, projectPayment } from '../db/schema/index.js';
import { paymentModes } from '../routes/projects.js';
import { now } from './clock.js';
import type { WorkspaceContext } from './context.js';
import { badRequest, notFound } from './errors.js';
import { projectFigures } from './figures.js';
import { rupees } from './purchase-log.js';

const r2 = (n: number) => Math.round(n * 100) / 100;
const istToday = () => new Date(now().getTime() + 330 * 60_000).toISOString().slice(0, 10);
export const refundNo = (n: number) => `RF-${String(n).padStart(4, '0')}`;
type On = Pick<typeof db, 'execute' | 'select' | 'insert' | 'update' | 'delete'>;
interface Source { paymentId?: string; advanceId?: string; free: number }

// Read when it is used: projects.ts, which holds the payment modes, also reads this file.
const refundBody = () => z.object({
  amount: z.number().positive('Enter the amount refunded.').max(100_000_000_000),
  refundedOn: z.iso.date(),
  mode: z.enum(paymentModes),
  reference: z.string().trim().max(80).nullish().transform((v) => v || null),
});

/** Cash held on a project that is on no invoice, newest first: that is what goes back. TDS and bank charges never reached the firm. */
async function heldOn(tx: On, projectId: string): Promise<Source[]> {
  const pays = await tx.select().from(projectPayment).where(and(eq(projectPayment.projectId, projectId), sql`${projectPayment.invoiceId} is null and ${projectPayment.advanceId} is null and ${projectPayment.amount} > ${projectPayment.refunded}`));
  const advances = (await tx.execute(sql`select a.id, a.received_on::text as on, a.created_at, b.balance::float as balance from customer_advance a join advance_balance b on b.id = a.id left join invoice r on r.id = a.retainer_id
    where coalesce(a.project_id, r.project_id) = ${projectId} and b.balance > 0.005`)).rows as Array<{ id: string; on: string; created_at: string | Date; balance: number }>;
  return [
    ...pays.map((p) => ({ paymentId: p.id, free: p.amount - p.refunded, at: `${p.receivedOn}${p.createdAt.toISOString()}` })),
    ...advances.map((a) => ({ advanceId: a.id, free: r2(Number(a.balance)), at: `${a.on.slice(0, 10)}${new Date(a.created_at).toISOString()}` })),
  ].sort((a, b) => b.at.localeCompare(a.at));
}

/** What can be returned on a project: its credit balance, as far as the money is not on an invoice. */
export async function refundable(projectId: string, on: On = db): Promise<number> {
  const credit = Math.max(0, -((await projectFigures([projectId], on)).get(projectId)?.balance ?? 0));
  if (credit <= 0) return 0;
  return Math.floor(Math.min(credit, (await heldOn(on, projectId)).reduce((n, x) => n + x.free, 0)));
}

/** Records a refund from one source, or spread over several, under one number. */
async function record(ctx: WorkspaceContext, input: unknown, pick: (tx: On) => Promise<{ from: Source[]; most: number }>) {
  const body = refundBody().parse(input);
  if (body.refundedOn > istToday()) throw badRequest('A refund cannot be in the future.');
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`refunds:${ctx.workspace.id}`}))`);
    const { from, most } = await pick(tx);
    if (body.amount > most + 0.005) throw badRequest(most > 0 ? `Only ${rupees(most)} can be refunded.` : 'There is no money to refund. Money on an invoice is refunded after a credit note.');
    if (from.some((x) => x.paymentId) && !Number.isInteger(body.amount)) throw badRequest('Enter the amount in whole rupees.');
    const [max] = await tx.select({ n: sql<number>`coalesce(max(${clientRefund.number}), 0)::int` }).from(clientRefund).where(eq(clientRefund.workspaceId, ctx.workspace.id));
    const number = (max?.n ?? 0) + 1;
    let left = body.amount;
    for (const x of from) {
      const amount = r2(Math.min(left, x.free));
      if (amount <= 0) continue;
      await tx.insert(clientRefund).values({ workspaceId: ctx.workspace.id, number, paymentId: x.paymentId ?? null, advanceId: x.advanceId ?? null, amount, refundedOn: body.refundedOn, mode: body.mode, reference: body.reference, createdBy: ctx.user.id });
      if (x.paymentId) await tx.update(projectPayment).set({ refunded: sql`${projectPayment.refunded} + ${amount}` }).where(eq(projectPayment.id, x.paymentId));
      else await tx.update(customerAdvance).set({ refunded: sql`${customerAdvance.refunded} + ${amount}` }).where(eq(customerAdvance.id, x.advanceId!));
      left = r2(left - amount);
    }
    return { number: refundNo(number), amount: body.amount, left: r2(most - body.amount) };
  });
}

export const refundProject = (ctx: WorkspaceContext, projectId: string, input: unknown) => record(ctx, input, async (tx) => ({ from: await heldOn(tx, projectId), most: await refundable(projectId, tx) }));

export const refundPayment = (ctx: WorkspaceContext, id: string, input: unknown) =>
  record(ctx, input, async (tx) => {
    const [p] = await tx.select().from(projectPayment).where(eq(projectPayment.id, id));
    if (!p) throw notFound('Payment');
    const free = p.amount - p.refunded;
    return { from: [{ paymentId: id, free }], most: free };
  });

export const refundAdvance = (ctx: WorkspaceContext, id: string, input: unknown) =>
  record(ctx, input, async (tx) => {
    const [b] = (await tx.execute(sql`select balance::float as balance from advance_balance where id = ${id}`)).rows as Array<{ balance: number }>;
    const free = r2(Number(b?.balance ?? 0));
    return { from: [{ advanceId: id, free }], most: free };
  });

export interface Refund {
  id: string;
  number: string;
  amount: number;
  refundedOn: string;
  mode: string;
  reference: string | null;
  byName: string | null;
}

/** Refunds on a project, a client, one payment or one advance, newest first. One paid from several payments is one refund. */
export async function refundsOf(of: { projectId?: string; contactId?: string; paymentId?: string; advanceId?: string }): Promise<Refund[]> {
  const where = of.paymentId ? sql`f.payment_id = ${of.paymentId}` : of.advanceId ? sql`f.advance_id = ${of.advanceId}` : of.projectId ? sql`c.project_id = ${of.projectId}` : sql`c.contact_id = ${of.contactId ?? null}`;
  const { rows } = await db.execute(sql`select min(f.id::text) as id, f.number, sum(f.amount)::float as amount, f.refunded_on::text as "refundedOn", f.mode, f.reference, max(u.name) as "byName"
    from client_refund f join client_receipt c on (c.src = 'p' and c.id = f.payment_id) or (c.src = 'a' and c.id = f.advance_id) left join "user" u on u.id = f.created_by
    where ${where} group by f.workspace_id, f.number, f.refunded_on, f.mode, f.reference order by f.refunded_on desc, f.number desc`);
  return (rows as unknown as Array<Omit<Refund, 'number'> & { number: number }>).map((r) => ({ ...r, number: refundNo(r.number), amount: Number(r.amount) }));
}

/** A refund typed by mistake: the money is held again. */
export async function removeRefund(ctx: WorkspaceContext, id: string) {
  const parsed = z.uuid().safeParse(id);
  const [one] = parsed.success ? await db.select().from(clientRefund).where(and(eq(clientRefund.id, parsed.data), eq(clientRefund.workspaceId, ctx.workspace.id))) : [];
  if (!one) throw notFound('Refund');
  await db.transaction(async (tx) => {
    const gone = await tx.delete(clientRefund).where(and(eq(clientRefund.workspaceId, ctx.workspace.id), eq(clientRefund.number, one.number))).returning();
    for (const f of gone) {
      if (f.paymentId) await tx.update(projectPayment).set({ refunded: sql`${projectPayment.refunded} - ${f.amount}` }).where(eq(projectPayment.id, f.paymentId));
      else await tx.update(customerAdvance).set({ refunded: sql`${customerAdvance.refunded} - ${f.amount}` }).where(eq(customerAdvance.id, f.advanceId!));
    }
  });
}

/** A payment with money already returned cannot be made smaller than that, or removed. */
export function assertAboveRefund(pay: { refunded: number }, cash: number) {
  if (cash < pay.refunded) throw badRequest(`${rupees(pay.refunded)} of this payment is refunded. Remove the refund first.`);
}

/** Clients' receipts between two days, less what was returned in those days. */
export async function receivedBetween(workspaceId: string, from: string, to: string, managers?: ReturnType<typeof sql>): Promise<number> {
  const { rows } = await db.execute(sql`select
    (select coalesce(sum(c.amount + c.refunded), 0) from client_receipt c left join project pr on pr.id = c.project_id where c.workspace_id = ${workspaceId} and c.received_on between ${from}::date and ${to}::date ${managers ?? sql``})
    - (select coalesce(sum(f.amount), 0) from client_refund f join client_receipt c on (c.src = 'p' and c.id = f.payment_id) or (c.src = 'a' and c.id = f.advance_id) left join project pr on pr.id = c.project_id where f.workspace_id = ${workspaceId} and f.refunded_on between ${from}::date and ${to}::date ${managers ?? sql``}) as n`);
  return Number((rows[0] as { n: string }).n);
}

