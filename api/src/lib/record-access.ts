import { inArray, or, eq, type SQL, type AnyColumn } from 'drizzle-orm';
import type { WorkspaceContext } from './context.js';

/**
 * Row filter for the role's record access.
 * - all: every record in the firm.
 * - team: records owned or created by anyone on the user's teams (Settings > Teams), the user included.
 * - own: records the user owns or created.
 */
export function recordScope(
  ctx: WorkspaceContext,
  columns: { ownerId: AnyColumn; createdBy: AnyColumn },
): SQL | undefined {
  if (ctx.role.recordAccess === 'all') return undefined;
  if (ctx.role.recordAccess === 'team' && ctx.team.length > 1) return or(inArray(columns.ownerId, ctx.team), inArray(columns.createdBy, ctx.team));
  return or(eq(columns.ownerId, ctx.user.id), eq(columns.createdBy, ctx.user.id));
}

/** The people whose records the user may see: null for everyone, else the user (and teammates for team access). */
export function visiblePeople(ctx: WorkspaceContext): string[] | null {
  if (ctx.role.recordAccess === 'all') return null;
  return ctx.role.recordAccess === 'team' && ctx.team.length ? ctx.team : [ctx.user.id];
}

export function canSeeRecord(ctx: WorkspaceContext, record: { ownerId: string | null; createdBy: string | null }) {
  const people = visiblePeople(ctx);
  return people === null || (record.ownerId !== null && people.includes(record.ownerId)) || (record.createdBy !== null && people.includes(record.createdBy));
}
