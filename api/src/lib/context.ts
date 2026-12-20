import { and, asc, eq } from 'drizzle-orm';
import { fromNodeHeaders } from 'better-auth/node';
import type { FastifyRequest } from 'fastify';
import { isPermission, type Permission } from '../access/permissions.js';
import { auth } from '../auth/auth.js';
import { db } from '../db/client.js';
import { membership, role, user, workspace } from '../db/schema/index.js';
import { forbidden, HttpError, unauthenticated } from './errors.js';

export type SessionUser = { id: string; name: string; email: string; image?: string | null };

export interface WorkspaceContext {
  user: SessionUser;
  workspace: typeof workspace.$inferSelect;
  membership: typeof membership.$inferSelect;
  role: typeof role.$inferSelect;
  permissions: Set<Permission>;
}

export const WORKSPACE_HEADER = 'x-workspace-id';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function requireUser(request: FastifyRequest): Promise<SessionUser> {
  const result = await auth.api.getSession({ headers: fromNodeHeaders(request.headers) });
  if (!result) throw unauthenticated();
  return result.user;
}

/**
 * Resolves the signed-in user's active membership. The web app sends the chosen workspace in the
 * x-workspace-id header; without it, the user's first workspace is used.
 */
export async function requireMember(request: FastifyRequest): Promise<WorkspaceContext> {
  const user = await requireUser(request);
  // Images and videos (<img>, <video>) cannot send headers, so they pass the workspace as ?ws=.
  const fromQuery = (request.query as Record<string, unknown> | undefined)?.ws;
  const header = request.headers[WORKSPACE_HEADER] ?? (typeof fromQuery === 'string' ? fromQuery : undefined);
  const workspaceId = typeof header === 'string' && uuidPattern.test(header) ? header : undefined;

  const conditions = [eq(membership.userId, user.id), eq(membership.status, 'active')];
  if (workspaceId) conditions.push(eq(membership.workspaceId, workspaceId));

  const [row] = await db
    .select({ membership, role, workspace })
    .from(membership)
    .innerJoin(role, eq(role.id, membership.roleId))
    .innerJoin(workspace, eq(workspace.id, membership.workspaceId))
    .where(and(...conditions))
    .orderBy(asc(membership.createdAt))
    .limit(1);

  if (!row) {
    throw workspaceId
      ? forbidden('You are not a member of this workspace.')
      : new HttpError(403, 'no_workspace', 'Create or join a workspace to continue.');
  }

  return {
    user,
    workspace: row.workspace,
    membership: row.membership,
    role: row.role,
    permissions: new Set(row.role.permissions.filter(isPermission)),
  };
}

/** A member's context without a request, for links that sign in by secret token (calendar feed). */
export async function memberContext(userId: string, workspaceId: string): Promise<WorkspaceContext | null> {
  const [row] = await db
    .select({ membership, role, workspace, user: { id: user.id, name: user.name, email: user.email } })
    .from(membership)
    .innerJoin(role, eq(role.id, membership.roleId))
    .innerJoin(workspace, eq(workspace.id, membership.workspaceId))
    .innerJoin(user, eq(user.id, membership.userId))
    .where(and(eq(membership.userId, userId), eq(membership.workspaceId, workspaceId), eq(membership.status, 'active')));
  if (!row) return null;
  return { user: row.user, workspace: row.workspace, membership: row.membership, role: row.role, permissions: new Set(row.role.permissions.filter(isPermission)) };
}

export function assertCan(ctx: WorkspaceContext, permission: Permission): void {
  if (!ctx.permissions.has(permission)) throw forbidden();
}
