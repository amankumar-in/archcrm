// Saved list views, shared by every list screen: private, for everyone, or for chosen teams and people (HubSpot, Zoho CRM).
import { and, asc, eq, inArray, or, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { savedView, user } from '../db/schema/index.js';
import { requireMember, type WorkspaceContext } from '../lib/context.js';
import { forbidden, notFound } from '../lib/errors.js';
import { dealsView, leadsView, stageNames } from '../lib/old-views.js';
import { loadOrg } from '../lib/org.js';

/** Any list's id (leads, purchase-bills, payments-received, expenses...): every list screen can save views. */
const listId = z.string().regex(/^[a-z][a-z0-9-]{0,39}$/, 'Unknown list.');
const choice = z.string().max(80);
const fields = {
  name: z.string().trim().min(1, 'Name the view.').max(60),
  query: z.string().max(4000),
  shared: z.boolean(),
  sharedWith: z.array(choice).max(100),
};

/** Showing a view to the whole organization takes the settings permission; to a team or a person, none. */
function assertShare(ctx: WorkspaceContext, shared?: boolean) {
  if (shared && !ctx.permissions.has('settings.workspace')) throw forbidden('Only people who manage settings can share a view with everyone. Choose teams or people instead.');
}

export async function viewRoutes(app: FastifyInstance) {
  app.get('/api/views', async (request) => {
    const ctx = await requireMember(request);
    const { module } = z.object({ module: listId }).parse(request.query);
    const rows = await db
      .select({ view: savedView, by: user.name })
      .from(savedView)
      .leftJoin(user, eq(user.id, savedView.userId))
      .where(and(eq(savedView.workspaceId, ctx.workspace.id), module === 'leads' ? inArray(savedView.module, ['leads', 'deals']) : eq(savedView.module, module), or(eq(savedView.userId, ctx.user.id), eq(savedView.shared, true), sql`cardinality(${savedView.sharedWith}) > 0`)))
      .orderBy(asc(savedView.name));
    // Leads and Deals are one list now, so the views people kept on either are here.
    const stages = module === 'leads' && rows.length ? await stageNames(ctx.workspace.id) : null;
    const queryOf = (v: typeof savedView.$inferSelect) => (!stages ? v.query : v.module === 'deals' ? dealsView(v.query, stages) : leadsView(v.query, stages));
    const org = rows.some((r) => r.view.sharedWith.length) ? await loadOrg(ctx.workspace.id) : null;
    const manages = ctx.permissions.has('settings.workspace');
    return {
      views: rows
        .filter(({ view: v }) => v.userId === ctx.user.id || v.shared || v.sharedWith.some((c) => org!.includes(c, ctx.user.id)))
        .map(({ view: v, by }) => ({ ...v, query: queryOf(v), by, mine: v.userId === ctx.user.id, canEdit: v.userId === ctx.user.id || manages })),
    };
  });

  app.post('/api/views', async (request, reply) => {
    const ctx = await requireMember(request);
    const body = z
      .object({ module: listId, ...fields, columns: z.array(z.string().max(40)).max(30).nullish(), shared: fields.shared.default(false), sharedWith: fields.sharedWith.default([]) })
      .parse(request.body);
    assertShare(ctx, body.shared);
    const [row] = await db.insert(savedView).values({ ...body, sharedWith: body.shared ? [] : body.sharedWith, columns: body.columns ?? null, workspaceId: ctx.workspace.id, userId: ctx.user.id }).returning();
    return reply.code(201).send({ view: row });
  });

  const own = async (ctx: WorkspaceContext, id: string) => {
    const [v] = await db.select().from(savedView).where(and(eq(savedView.id, z.uuid().parse(id)), eq(savedView.workspaceId, ctx.workspace.id)));
    if (!v) throw notFound('View');
    if (v.userId !== ctx.user.id && !ctx.permissions.has('settings.workspace')) throw forbidden();
    return v;
  };

  app.patch<{ Params: { id: string } }>('/api/views/:id', async (request) => {
    const ctx = await requireMember(request);
    const v = await own(ctx, request.params.id);
    const body = z.object(fields).partial().parse(request.body);
    if (!v.shared) assertShare(ctx, body.shared);
    const [row] = await db
      .update(savedView)
      // Saved again, an old Deals view is a Leads view from here on.
      .set({ ...body, ...(body.query !== undefined && v.module === 'deals' ? { module: 'leads' } : {}), ...(body.shared ? { sharedWith: [] } : {}) })
      .where(eq(savedView.id, v.id))
      .returning();
    return { view: row };
  });

  app.delete<{ Params: { id: string } }>('/api/views/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    const v = await own(ctx, request.params.id);
    await db.delete(savedView).where(eq(savedView.id, v.id));
    return reply.code(204).send();
  });
}
