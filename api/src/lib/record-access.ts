import { or, eq, type SQL, type AnyColumn } from 'drizzle-orm';
import type { WorkspaceContext } from './context.js';

/**
 * Row filter for the role's record access.
 * - all: every record in the firm.
 * - own: records the user owns or created.
 * - team: teams are not built yet, so this behaves like "own" (the safer choice) until they are.
 */
export function recordScope(
  ctx: WorkspaceContext,
  columns: { ownerId: AnyColumn; createdBy: AnyColumn },
): SQL | undefined {
  if (ctx.role.recordAccess === 'all') return undefined;
  return or(eq(columns.ownerId, ctx.user.id), eq(columns.createdBy, ctx.user.id));
}

export function canSeeRecord(ctx: WorkspaceContext, record: { ownerId: string | null; createdBy: string | null }) {
  return ctx.role.recordAccess === 'all' || record.ownerId === ctx.user.id || record.createdBy === ctx.user.id;
}
