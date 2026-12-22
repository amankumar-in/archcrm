import { and, asc, eq, isNull } from 'drizzle-orm';
import { fromNodeHeaders } from 'better-auth/node';
import type { FastifyRequest } from 'fastify';
import { loadOrg, type Org } from './org.js';
import { isPermission, type Permission } from '../access/permissions.js';
import { standing } from './billing.js';
import { auth } from '../auth/auth.js';
import { db } from '../db/client.js';
import { apiKey, membership, role, user, workspace } from '../db/schema/index.js';
import { sha256 } from './secrets.js';
import { supportOf, type Support } from './support.js';
import { forbidden, HttpError, unauthenticated } from './errors.js';

export type SessionUser = { id: string; name: string; email: string; image?: string | null };

export interface WorkspaceContext {
  user: SessionUser;
  workspace: typeof workspace.$inferSelect;
  membership: typeof membership.$inferSelect;
  role: typeof role.$inferSelect;
  permissions: Set<Permission>;
  /** Who reports to whom, and the teams. */
  org: Org;
  /** Everyone whose records this person sees when their role is not "all records", themselves included. */
  team: string[];
  /** Everyone who reports to this person, at every level. */
  below: string[];
  /** Set when ArchCRM support is signed in as this person. */
  support?: Support;
}

export const WORKSPACE_HEADER = 'x-workspace-id';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function requireUser(request: FastifyRequest): Promise<SessionUser> {
  const support = await supportOf(request);
  if (support) return support.user;
  const result = await auth.api.getSession({ headers: fromNodeHeaders(request.headers) });
  if (!result) throw unauthenticated();
  return result.user;
}

/**
 * Resolves the signed-in user's active membership. The web app sends the chosen workspace in the
 * x-workspace-id header; without it, the user's first workspace is used.
 */
export async function requireMember(request: FastifyRequest): Promise<WorkspaceContext> {
  // Worked out once per request: hooks that need it again (field access) reuse it.
  const memo = request as FastifyRequest & { memberCtx?: Promise<WorkspaceContext> };
  if (!memo.memberCtx) memo.memberCtx = resolveMember(request);
  return memo.memberCtx;
}

async function resolveMember(request: FastifyRequest): Promise<WorkspaceContext> {
  // Another system with an API key works as the person who made the key (Settings > API and webhooks).
  const bearer = String(request.headers.authorization ?? '');
  if (bearer.startsWith('Bearer ak_')) return keyContext(request, bearer.slice(7));
  const user = await requireUser(request);
  // Images and videos (<img>, <video>) cannot send headers, so they pass the workspace as ?ws=.
  const fromQuery = (request.query as Record<string, unknown> | undefined)?.ws;
  const header = request.headers[WORKSPACE_HEADER] ?? (typeof fromQuery === 'string' ? fromQuery : undefined);
  const workspaceId = typeof header === 'string' && uuidPattern.test(header) ? header : undefined;

  // Support opens one firm, whatever else this person belongs to.
  const support = await supportOf(request);
  if (support && workspaceId && workspaceId !== support.workspaceId) throw forbidden('This support session is for another organization.');

  const conditions = [eq(membership.userId, user.id), eq(membership.status, 'active')];
  const only = support?.workspaceId ?? workspaceId;
  if (only) conditions.push(eq(membership.workspaceId, only));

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
      ? forbidden('You are not a member of this organization.')
      : new HttpError(403, 'no_workspace', 'Create or join an organization to continue.');
  }
  // A firm paused by ArchCRM can't be opened until it is reinstated.
  if (row.workspace.suspendedAt) throw new HttpError(403, 'suspended', 'This organization’s ArchCRM account is paused. Contact ArchCRM support to restore it.');
  // An ended trial or a long-unpaid subscription leaves the firm read-only (when billing is enforced): records stay
  // visible and exportable, and Plan and billing still works so the firm can pay.
  if (request.method !== 'GET' && !request.url.startsWith('/api/billing') && standing(row.workspace).blocked) {
    throw new HttpError(402, 'billing', 'Your ArchCRM trial or subscription has ended. Choose a plan in Settings > Plan and billing to keep making changes.');
  }

  return {
    user,
    workspace: row.workspace,
    membership: row.membership,
    role: row.role,
    permissions: new Set(row.role.permissions.filter(isPermission)),
    ...(support ? { support } : {}),
    ...(await reach(row.workspace.id, user.id, row.role.recordAccess)),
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
  return { user: row.user, workspace: row.workspace, membership: row.membership, role: row.role, permissions: new Set(row.role.permissions.filter(isPermission)), ...(await reach(workspaceId, userId, row.role.recordAccess)) };
}

export function assertCan(ctx: WorkspaceContext, permission: Permission): void {
  if (!ctx.permissions.has(permission)) throw forbidden();
}

/** Whose records the person reaches, and who reports to them. */
async function reach(workspaceId: string, userId: string, access: 'own' | 'team' | 'branch' | 'all'): Promise<Pick<WorkspaceContext, 'org' | 'team' | 'below'>> {
  const org = await loadOrg(workspaceId);
  const below = org.below(userId);
  return { org, below, team: [...new Set([userId, ...below, ...(access === 'team' ? org.teammates(userId) : access === 'branch' ? org.branchPeople(org.people.get(userId)?.branchId ?? null) : [])])] };
}

/** The member an API key stands for, with its read-only limit. Keys never manage keys or people. */
async function keyContext(request: FastifyRequest, token: string): Promise<WorkspaceContext> {
  const [key] = await db.select().from(apiKey).where(and(eq(apiKey.hash, sha256(token)), isNull(apiKey.revokedAt)));
  if (!key) throw new HttpError(401, 'bad_key', 'This API key is not valid or was revoked.');
  const ctx = await memberContext(key.userId, key.workspaceId);
  if (!ctx) throw new HttpError(401, 'bad_key', 'The person who made this API key is no longer active in the organization.');
  if (ctx.workspace.suspendedAt) throw new HttpError(403, 'suspended', 'This organization’s ArchCRM account is paused.');
  if (key.access === 'read' && request.method !== 'GET') throw forbidden('This API key can only read. Make a key with write access to change records.');
  if (/^\/api\/(api-keys|members|roles|account|billing|platform|privacy)/.test(request.url)) throw forbidden('API keys cannot manage keys, people, billing or privacy.');
  if (request.method !== 'GET' && standing(ctx.workspace).blocked) throw new HttpError(402, 'billing', 'Your ArchCRM trial or subscription has ended.');
  // Note when it was last used, at most once a minute.
  if (!key.lastUsedAt || Date.now() - key.lastUsedAt.getTime() > 60_000) await db.update(apiKey).set({ lastUsedAt: new Date() }).where(eq(apiKey.id, key.id));
  return ctx;
}
