import { and, asc, eq, inArray } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { membership, team, teamMember } from '../db/schema/index.js';
import { assertFeature } from '../lib/features.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, notFound } from '../lib/errors.js';

const body = z.object({
  name: z.string().trim().min(1, 'Name the team.').max(80),
  leadId: z.string().nullish(),
  members: z.array(z.string()).max(500).default([]),
  /** The team this one is under. */
  parentId: z.uuid().nullish(),
});

async function assertMembers(ctx: WorkspaceContext, ids: string[]) {
  if (!ids.length) return;
  const rows = await db.select({ id: membership.userId }).from(membership).where(and(eq(membership.workspaceId, ctx.workspace.id), inArray(membership.userId, ids)));
  if (rows.length !== new Set(ids).size) throw badRequest('Choose people in your organization.');
}

/** The team above has to be another team of this firm, and not one that sits under this one. */
function assertParent(ctx: WorkspaceContext, parentId: string | null | undefined, id?: string) {
  if (!parentId) return;
  if (!ctx.org.teams.has(parentId)) throw badRequest('That team does not exist.');
  const seen = new Set<string>();
  for (let t = ctx.org.teams.get(parentId); t && !seen.has(t.id); t = t.parentId ? ctx.org.teams.get(t.parentId) : undefined) {
    seen.add(t.id);
    if (t.id === id) throw badRequest('A team cannot be under itself or a team below it.');
  }
}

/** Settings > Teams (HubSpot teams): name, lead and members; "team" record access sees the team's records. */
export async function teamRoutes(app: FastifyInstance) {
  app.get('/api/teams', async (request) => {
    const ctx = await requireMember(request);
    const teams = await db.select().from(team).where(eq(team.workspaceId, ctx.workspace.id)).orderBy(asc(team.name));
    const members = teams.length ? await db.select().from(teamMember).where(inArray(teamMember.teamId, teams.map((t) => t.id))) : [];
    return { teams: teams.map((t) => ({ ...t, members: members.filter((m) => m.teamId === t.id).map((m) => m.userId) })) };
  });

  app.post('/api/teams', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.users');
    assertFeature(ctx, 'teams');
    const b = body.parse(request.body);
    const people = [...new Set([...b.members, ...(b.leadId ? [b.leadId] : [])])];
    await assertMembers(ctx, people);
    assertParent(ctx, b.parentId);
    const row = await db.transaction(async (tx) => {
      const [t] = await tx.insert(team).values({ workspaceId: ctx.workspace.id, name: b.name, leadId: b.leadId ?? null, parentId: b.parentId ?? null }).returning();
      if (people.length) await tx.insert(teamMember).values(people.map((userId) => ({ teamId: t!.id, userId })));
      return t!;
    });
    return reply.code(201).send({ team: { ...row, members: people } });
  });

  app.put<{ Params: { id: string } }>('/api/teams/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.users');
    if (!z.uuid().safeParse(request.params.id).success) throw notFound('Team');
    const [t] = await db.select().from(team).where(and(eq(team.id, request.params.id), eq(team.workspaceId, ctx.workspace.id)));
    if (!t) throw notFound('Team');
    const b = body.parse(request.body);
    const people = [...new Set([...b.members, ...(b.leadId ? [b.leadId] : [])])];
    await assertMembers(ctx, people);
    assertParent(ctx, b.parentId, t.id);
    const parentId = b.parentId === undefined ? t.parentId : b.parentId;
    await db.transaction(async (tx) => {
      await tx.update(team).set({ name: b.name, leadId: b.leadId ?? null, parentId }).where(eq(team.id, t.id));
      await tx.delete(teamMember).where(eq(teamMember.teamId, t.id));
      if (people.length) await tx.insert(teamMember).values(people.map((userId) => ({ teamId: t.id, userId })));
    });
    return { team: { ...t, name: b.name, leadId: b.leadId ?? null, parentId, members: people } };
  });

  app.delete<{ Params: { id: string } }>('/api/teams/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.users');
    if (!z.uuid().safeParse(request.params.id).success) throw notFound('Team');
    const [t] = await db.select().from(team).where(and(eq(team.id, request.params.id), eq(team.workspaceId, ctx.workspace.id)));
    if (!t) throw notFound('Team');
    // The teams under it move up one level.
    await db.transaction(async (tx) => {
      await tx.update(team).set({ parentId: t.parentId }).where(eq(team.parentId, t.id));
      await tx.delete(team).where(eq(team.id, t.id));
    });
    return reply.code(204).send();
  });
}
