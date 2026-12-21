// Comments & History for purchase records (Zoho's timeline on orders, bills and payments), and the owners to ask
// when an order needs approval.
import { and, asc, eq } from 'drizzle-orm';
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
