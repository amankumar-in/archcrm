// Comments & History for purchase records (Zoho's timeline on orders, bills and payments), and the owners to ask
// when an order needs approval.
import { and, asc, eq, sql } from 'drizzle-orm';
import { OWNER_ROLE_KEY } from '../access/default-roles.js';
import { db } from '../db/client.js';
import { membership, purchaseEvent, role, user } from '../db/schema/index.js';

type Entity = (typeof purchaseEvent.$inferInsert)['entity'];

export async function logPurchase(workspaceId: string, entity: Entity, entityId: string, text: string, userId: string | null) {
  await db.insert(purchaseEvent).values({ workspaceId, entity, entityId, text: text.slice(0, 1000), userId });
}

export async function purchaseHistory(entity: Entity, entityId: string) {
  const rows = await db
    .select({ e: purchaseEvent, byName: user.name })
    .from(purchaseEvent)
    .leftJoin(user, eq(user.id, purchaseEvent.userId))
    .where(and(eq(purchaseEvent.entity, entity), eq(purchaseEvent.entityId, entityId)))
    .orderBy(asc(purchaseEvent.at));
  return rows.map(({ e, byName }) => ({ id: e.id, kind: e.kind, text: e.text, at: e.at, byName }));
}

export async function ownerIds(workspaceId: string) {
  const rows = await db
    .select({ id: membership.userId })
    .from(membership)
    .innerJoin(role, eq(role.id, membership.roleId))
    .where(and(eq(membership.workspaceId, workspaceId), eq(role.key, OWNER_ROLE_KEY)));
  return rows.map((r) => r.id);
}

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
export const rupees = (n: number) => `₹${inr.format(n)}`;

/** Next payment receipt number for a firm (PR-0001), shared by project and invoice payments. */
export async function nextReceiptNumber(workspaceId: string) {
  const rows = (
    await db.execute(sql`select greatest(
      coalesce((select max(pp.number) from project_payment pp join project p on p.id = pp.project_id where p.workspace_id = ${workspaceId}), 0),
      coalesce((select max(ip.number) from invoice_payment ip join invoice i on i.id = ip.invoice_id where i.workspace_id = ${workspaceId}), 0)) + 1 as n`)
  ).rows as Array<{ n: number }>;
  return Number(rows[0]?.n ?? 1);
}

/** Next payment-made number for a firm (PM-0001). */
export async function nextPaymentMadeNumber(workspaceId: string) {
  const rows = (await db.execute(sql`select coalesce((select max(bp.number) from purchase_bill_payment bp join purchase_bill b on b.id = bp.bill_id where b.workspace_id = ${workspaceId}), 0) + 1 as n`)).rows as Array<{ n: number }>;
  return Number(rows[0]?.n ?? 1);
}

export const receiptNo = (n: number | null) => (n ? `PR-${String(n).padStart(4, '0')}` : null);
export const paymentMadeNo = (n: number | null) => (n ? `PM-${String(n).padStart(4, '0')}` : null);
