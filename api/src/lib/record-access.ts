import { and, eq, inArray, or, sql, type SQL, type AnyColumn } from 'drizzle-orm';
import { OWNER_ROLE_KEY } from '../access/default-roles.js';
import type { Permission } from '../access/permissions.js';
import { db } from '../db/client.js';
import { membership, role } from '../db/schema/index.js';
import type { WorkspaceContext } from './context.js';
import { badRequest } from './errors.js';
import { ownerIds } from './purchase-log.js';

/**
 * Whose records this person sees, from their role's record access:
 * - all: everyone's (null).
 * - branch: their own, and those of everyone who works from their branch.
 * - team: their own, those of everyone on their teams and the teams under them, and of everyone who reports to them.
 * - own: their own, and those of everyone who reports to them.
 */
export const visiblePeople = (ctx: WorkspaceContext): string[] | null => (ctx.role.recordAccess === 'all' ? null : ctx.team);

/** Row filter: any of these columns names someone whose records this person sees. */
export function among(ctx: WorkspaceContext, ...columns: Array<AnyColumn | SQL>): SQL | undefined {
  const people = visiblePeople(ctx);
  return people ? or(...columns.map((c) => inArray(c as SQL, people))) : undefined;
}

/** The same as raw SQL, to put after a where clause. */
export const andAmong = (ctx: WorkspaceContext, ...columns: Array<AnyColumn | SQL>): SQL => {
  const f = among(ctx, ...columns);
  return f ? sql`and (${f})` : sql``;
};

/** Whether any of these people is someone whose records this person sees. */
export function sees(ctx: WorkspaceContext, ...ids: Array<string | null | undefined>): boolean {
  const people = visiblePeople(ctx);
  return people === null || ids.some((id) => id != null && people.includes(id));
}

export const recordScope = (ctx: WorkspaceContext, columns: { ownerId: AnyColumn; createdBy: AnyColumn }): SQL | undefined => among(ctx, columns.ownerId, columns.createdBy);
export const canSeeRecord = (ctx: WorkspaceContext, record: { ownerId: string | null; createdBy: string | null }) => sees(ctx, record.ownerId, record.createdBy);

/**
 * The people an owner filter names: "me", a user id, "team:<id>" (the team and the teams under it), "branch:<id>" (everyone who works from it) or "under:<user id>"
 * (that person and everyone who reports to them). Undefined when there is no filter.
 */
export function peopleFor(ctx: WorkspaceContext, value: string | null | undefined): string[] | undefined {
  if (!value) return undefined;
  if (value === 'me') return [ctx.user.id];
  if (value.startsWith('team:')) {
    const id = value.slice(5);
    if (!ctx.org.teams.has(id)) throw badRequest('That team does not exist.');
    return ctx.org.teamPeople(id);
  }
  if (value.startsWith('branch:')) return ctx.org.branchPeople(value.slice(7));
  if (value.startsWith('under:')) {
    const id = value.slice(6);
    return [id, ...ctx.org.below(id)];
  }
  return [value];
}

/** Whether this person approves what the other asked for: an owner, or a manager over them who can do it themselves. */
export const approvesFor = (ctx: WorkspaceContext, askedBy: string | null, permission: Permission): boolean =>
  ctx.role.key === OWNER_ROLE_KEY || (askedBy !== null && ctx.below.includes(askedBy) && ctx.permissions.has(permission));

/** Who is asked: the nearest manager over this person who can approve it, else the owners. */
export async function askedFor(ctx: WorkspaceContext, permission: Permission): Promise<string[]> {
  const chain = ctx.org.chain(ctx.user.id);
  if (chain.length) {
    const able = (await db.select({ id: membership.userId, permissions: role.permissions }).from(membership).innerJoin(role, eq(role.id, membership.roleId)).where(and(eq(membership.workspaceId, ctx.workspace.id), inArray(membership.userId, chain)))).filter((m) => m.permissions.includes(permission));
    const first = chain.find((id) => able.some((m) => m.id === id));
    if (first) return [first];
  }
  return ownerIds(ctx.workspace.id);
}
