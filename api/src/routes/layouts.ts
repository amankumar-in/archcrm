// Page layouts per role (Salesforce page layouts): owners choose, per role, which fields show on the lead, contact,
// deal and project pages. The page hides them; the values stay (field-level access is what keeps values from a role).
import { and, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { recordLayout, role } from '../db/schema/index.js';
import { now } from '../lib/clock.js';
import { assertCan, requireMember } from '../lib/context.js';
import { badRequest } from '../lib/errors.js';

const layoutObjects = ['lead', 'contact', 'deal', 'project'] as const;

export async function layoutRoutes(app: FastifyInstance) {
  /** The fields the signed-in person's role leaves off each record page. */
  app.get('/api/layouts/mine', async (request) => {
    const ctx = await requireMember(request);
    const rows = await db.select().from(recordLayout).where(and(eq(recordLayout.workspaceId, ctx.workspace.id), eq(recordLayout.roleKey, ctx.role.key)));
    return { hidden: Object.fromEntries(layoutObjects.map((o) => [o, rows.find((r) => r.object === o)?.hidden ?? []])) };
  });

  app.get('/api/layouts', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const { object } = z.object({ object: z.enum(layoutObjects) }).parse(request.query);
    const rows = await db.select().from(recordLayout).where(and(eq(recordLayout.workspaceId, ctx.workspace.id), eq(recordLayout.object, object)));
    return { layouts: rows.map((r) => ({ roleKey: r.roleKey, hidden: r.hidden })) };
  });

  app.put<{ Params: { object: string; roleKey: string } }>('/api/layouts/:object/:roleKey', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const p = z.object({ object: z.enum(layoutObjects), roleKey: z.string().min(1).max(60) }).parse(request.params);
    const [r] = await db.select({ id: role.id }).from(role).where(and(eq(role.workspaceId, ctx.workspace.id), eq(role.key, p.roleKey)));
    if (!r) throw badRequest('That role does not exist.');
    const { hidden } = z.object({ hidden: z.array(z.string().min(1).max(80)).max(200) }).parse(request.body);
    const clean = [...new Set(hidden)];
    await db
      .insert(recordLayout)
      .values({ workspaceId: ctx.workspace.id, object: p.object, roleKey: p.roleKey, hidden: clean })
      .onConflictDoUpdate({ target: [recordLayout.workspaceId, recordLayout.object, recordLayout.roleKey], set: { hidden: clean, updatedAt: now() } });
    return { roleKey: p.roleKey, hidden: clean };
  });
}
