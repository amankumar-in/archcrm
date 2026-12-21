// Advances and vendor credits: what is left on each, adding one, and the accounts money is paid from.
import { and, eq, isNull, sql, type SQL } from 'drizzle-orm';
import { db } from '../db/client.js';
import { expense, purchaseBillPayment, vendorCredit } from '../db/schema/index.js';
import type { WorkspaceContext } from './context.js';

export const creditNumber = (n: number) => `VC-${String(n).padStart(4, '0')}`;
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Credits with something left on them, oldest first, so the oldest advance is used first. */
export async function openCredits(workspaceId: string, by: { vendorId?: string; orderId?: string; kind?: 'advance' | 'credit_note' }) {
  const filters: (SQL | undefined)[] = [eq(vendorCredit.workspaceId, workspaceId), isNull(vendorCredit.voidedAt)];
  if (by.vendorId) filters.push(eq(vendorCredit.vendorId, by.vendorId));
  if (by.orderId) filters.push(eq(vendorCredit.orderId, by.orderId));
  if (by.kind) filters.push(eq(vendorCredit.kind, by.kind));
  const rows = await db
    .select({ c: vendorCredit, used: sql<number>`coalesce((select sum(p.amount) from purchase_bill_payment p where p.credit_id = "vendor_credit"."id"), 0)::float` })
    .from(vendorCredit)
    .where(and(...filters))
    .orderBy(vendorCredit.date, vendorCredit.number);
  return rows.map(({ c, used }) => ({ ...c, used: r2(used), balance: r2(c.amount - used - c.refunded) })).filter((c) => c.balance > 0.005);
}

export async function addCredit(
  ctx: WorkspaceContext,
  v: { kind: 'advance' | 'credit_note'; vendorId: string | null; vendorName: string; orderId: string | null; projectId: string | null; date: string; amount: number; mode: string | null; paidThrough: string | null; reference: string | null; note: string | null } & Partial<Pick<typeof vendorCredit.$inferInsert, 'billId' | 'reason' | 'items' | 'taxable' | 'cgst' | 'sgst' | 'igst'>>,
) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`vcredit:${ctx.workspace.id}`}))`);
    const [max] = await tx.select({ n: sql<number>`coalesce(max(${vendorCredit.number}), 0)::int` }).from(vendorCredit).where(eq(vendorCredit.workspaceId, ctx.workspace.id));
    const [row] = await tx
      .insert(vendorCredit)
      .values({ ...v, amount: r2(v.amount), workspaceId: ctx.workspace.id, number: (max?.n ?? 0) + 1, createdBy: ctx.user.id })
      .returning();
    return row!;
  });
}

/** Accounts money leaves from: the usual three, plus any the firm has typed before (a named bank, a site's petty cash). */
export async function paidThroughOptions(workspaceId: string) {
  const used = await db.execute<{ name: string }>(sql`
    select distinct paid_through as name from ${expense} where workspace_id = ${workspaceId} and paid_through is not null
    union select distinct p.paid_through from ${purchaseBillPayment} p join purchase_bill b on b.id = p.bill_id where b.workspace_id = ${workspaceId} and p.paid_through is not null
    union select distinct paid_through from ${vendorCredit} where workspace_id = ${workspaceId} and paid_through is not null`);
  const names = new Set(['Bank account', 'Cash', 'Petty cash']);
  for (const r of used.rows) if (r.name) names.add(r.name);
  return [...names];
}
