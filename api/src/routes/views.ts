// Saved list views, shared by every list screen.
import { and, asc, eq, or } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { savedView } from '../db/schema/index.js';
import { requireMember } from '../lib/context.js';
import { forbidden, notFound } from '../lib/errors.js';

/** Any list's id (leads, purchase-bills, payments-received, expenses...): every list screen can save views. */
const listId = z.string().regex(/^[a-z][a-z0-9-]{0,39}$/, 'Unknown list.');

export async function viewRoutes(app: FastifyInstance) {
  app.get('/api/views', async (request) => {
    const ctx = await requireMember(request);
    const { module } = z.object({ module: listId }).parse(request.query);
    const views = await db
      .select()
      .from(savedView)
      .where(and(eq(savedView.workspaceId, ctx.workspace.id), eq(savedView.module, module), or(eq(savedView.userId, ctx.user.id), eq(savedView.shared, true))))
      .orderBy(asc(savedView.name));
    return { views: views.map((v) => ({ ...v, mine: v.userId === ctx.user.id })) };
  });

  app.post('/api/views', async (request, reply) => {
    const ctx = await requireMember(request);
    const body = z
      .object({
        module: listId,
        name: z.string().trim().min(1, 'Name the view.').max(60),
        query: z.string().max(4000),
        columns: z.array(z.string().max(40)).max(30).nullish(),
        shared: z.boolean().default(false),
      })
      .parse(request.body);
    // Only people who manage the firm can share a view with everyone.
    const shared = body.shared && ctx.permissions.has('settings.workspace');
    const [row] = await db.insert(savedView).values({ ...body, columns: body.columns ?? null, shared, workspaceId: ctx.workspace.id, userId: ctx.user.id }).returning();
    return reply.code(201).send({ view: row });
  });

  app.delete<{ Params: { id: string } }>('/api/views/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    const [v] = await db.select().from(savedView).where(and(eq(savedView.id, request.params.id), eq(savedView.workspaceId, ctx.workspace.id)));
    if (!v) throw notFound('View');
    if (v.userId !== ctx.user.id && !ctx.permissions.has('settings.workspace')) throw forbidden();
    await db.delete(savedView).where(eq(savedView.id, v.id));
    return reply.code(204).send();
  });
}
