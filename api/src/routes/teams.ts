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
});

async function assertMembers(ctx: WorkspaceContext, ids: string[]) {
  if (!ids.length) return;
  const rows = await db.select({ id: membership.userId }).from(membership).where(and(eq(membership.workspaceId, ctx.workspace.id), inArray(membership.userId, ids)));
  if (rows.length !== new Set(ids).size) throw badRequest('Choose people in your organization.');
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
    const row = await db.transaction(async (tx) => {
      const [t] = await tx.insert(team).values({ workspaceId: ctx.workspace.id, name: b.name, leadId: b.leadId ?? null }).returning();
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
    await db.transaction(async (tx) => {
      await tx.update(team).set({ name: b.name, leadId: b.leadId ?? null }).where(eq(team.id, t.id));
      await tx.delete(teamMember).where(eq(teamMember.teamId, t.id));
      if (people.length) await tx.insert(teamMember).values(people.map((userId) => ({ teamId: t.id, userId })));
    });
    return { team: { ...t, name: b.name, leadId: b.leadId ?? null, members: people } };
  });

  app.delete<{ Params: { id: string } }>('/api/teams/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.users');
    if (!z.uuid().safeParse(request.params.id).success) throw notFound('Team');
    await db.delete(team).where(and(eq(team.id, request.params.id), eq(team.workspaceId, ctx.workspace.id)));
    return reply.code(204).send();
  });
}
