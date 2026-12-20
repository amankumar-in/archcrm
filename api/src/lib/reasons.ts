import { and, asc, eq } from 'drizzle-orm';
import { db } from '../db/client.js';
import { closeReason } from '../db/schema/index.js';

/** The firm's reasons for unqualified leads or lost deals (Settings), in their order, without archived ones. */
export async function reasonsFor(workspaceId: string, kind: 'unqualified' | 'lost') {
  const rows = await db
    .select({ key: closeReason.key, label: closeReason.label })
    .from(closeReason)
    .where(and(eq(closeReason.workspaceId, workspaceId), eq(closeReason.kind, kind), eq(closeReason.archived, false)))
    .orderBy(asc(closeReason.position));
  return rows;
}

export async function reasonLabel(workspaceId: string, kind: 'unqualified' | 'lost', key: string | null | undefined) {
  if (!key) return null;
  const [row] = await db.select({ label: closeReason.label }).from(closeReason).where(and(eq(closeReason.workspaceId, workspaceId), eq(closeReason.kind, kind), eq(closeReason.key, key)));
  return row?.label ?? key;
}
