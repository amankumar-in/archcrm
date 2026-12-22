// Page layouts (Salesforce page layouts, HubSpot's record customization): owners arrange the cards and fields on the lead,
// contact, deal and project pages, for everyone or a role, and on deals for one pipeline. The page leaves fields off; the
// values stay (field-level access is what keeps values from a role).
import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { pipeline, recordLayout, role } from '../db/schema/index.js';
import { now } from '../lib/clock.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest } from '../lib/errors.js';

const layoutObjects = ['lead', 'contact', 'deal', 'project'] as const;
const fieldKey = z.string().min(1).max(90);
const params = z.object({ object: z.enum(layoutObjects), roleKey: z.string().min(1).max(60) });
const pipelineParam = z.object({ pipelineId: z.uuid().nullish() });
const layoutBody = pipelineParam.extend({
  hidden: z.array(fieldKey).max(300),
  sections: z.array(z.object({ id: z.string().min(1).max(120), title: z.string().trim().max(60).nullable(), fields: z.array(fieldKey).max(300) })).max(30).nullish(),
});

type Row = typeof recordLayout.$inferSelect;
const shape = (r: Row) => ({ roleKey: r.roleKey, pipelineId: r.pipelineId, sections: r.sections, hidden: r.hidden });

export async function layoutRoutes(app: FastifyInstance) {
  /** The signed-in person's layouts: per record, the one for all pipelines (pipelineId null) and any for one pipeline. */
  app.get('/api/layouts/mine', async (request) => {
    const ctx = await requireMember(request);
    const rows = await db.select().from(recordLayout).where(and(eq(recordLayout.workspaceId, ctx.workspace.id), inArray(recordLayout.roleKey, [ctx.role.key, '*'])));
    // A role's own layout comes before the one for everyone.
    const best = new Map<string, Row>();
    for (const r of rows) {
      const k = `${r.object}/${r.pipelineId ?? ''}`;
      if (!best.has(k) || r.roleKey !== '*') best.set(k, r);
    }
    return {
      layouts: [...best.values()].map((r) => ({ object: r.object, ...shape(r) })),
      hidden: Object.fromEntries(layoutObjects.map((o) => [o, best.get(`${o}/`)?.hidden ?? []])),
    };
  });

  app.get('/api/layouts', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const { object } = z.object({ object: z.enum(layoutObjects) }).parse(request.query);
    const rows = await db.select().from(recordLayout).where(and(eq(recordLayout.workspaceId, ctx.workspace.id), eq(recordLayout.object, object)));
    return { layouts: rows.map(shape) };
  });

  /** Checks who and what a layout is for, and gives its name for the activity log. */
  const target = async (ctx: WorkspaceContext, raw: unknown, pipelineId: string | null | undefined) => {
    assertCan(ctx, 'settings.workspace');
    const p = params.parse(raw);
    let who = 'everyone';
    if (p.roleKey !== '*') {
      const [r] = await db.select({ name: role.name }).from(role).where(and(eq(role.workspaceId, ctx.workspace.id), eq(role.key, p.roleKey)));
      if (!r) throw badRequest('That role does not exist.');
      who = r.name;
    }
    let line = '';
    if (pipelineId) {
      const [l] = await db.select({ name: pipeline.name }).from(pipeline).where(and(eq(pipeline.id, pipelineId), eq(pipeline.workspaceId, ctx.workspace.id)));
      if (!l || p.object !== 'deal') throw badRequest('That pipeline does not exist.');
      line = `, ${l.name}`;
    }
    return { ...p, name: `${p.object[0]!.toUpperCase()}${p.object.slice(1)} page for ${who}${line}` };
  };

  app.put('/api/layouts/:object/:roleKey', async (request) => {
    const ctx = await requireMember(request);
    const body = layoutBody.parse(request.body);
    const { name, object, roleKey } = await target(ctx, request.params, body.pipelineId);
    // A field shows once: in the first card that lists it, and never both on the page and off it.
    const placed = new Set<string>();
    const ids = new Set<string>();
    const sections = body.sections?.map((s) => {
      if (ids.has(s.id)) throw badRequest('Two cards on this page are the same.');
      ids.add(s.id);
      return { id: s.id, title: s.title || null, fields: s.fields.filter((f) => !placed.has(f) && placed.add(f)) };
    });
    if (sections && !ids.has('about')) throw badRequest('The first details card can’t be removed.');
    const values = { sections: sections ?? null, hidden: [...new Set(body.hidden)].filter((f) => !placed.has(f)) };
    const [row] = await db
      .insert(recordLayout)
      .values({ workspaceId: ctx.workspace.id, object, roleKey, pipelineId: body.pipelineId ?? null, ...values })
      .onConflictDoUpdate({
        target: [recordLayout.workspaceId, recordLayout.object, recordLayout.roleKey, ...(body.pipelineId ? [recordLayout.pipelineId] : [])],
        targetWhere: body.pipelineId ? sql`pipeline_id is not null` : sql`pipeline_id is null`,
        set: { ...values, updatedAt: now() },
      })
      .returning();
    return { layout: { ...shape(row!), name } };
  });

  /** Back to the layout this one stood in for. */
  app.delete('/api/layouts/:object/:roleKey', async (request) => {
    const ctx = await requireMember(request);
    const { pipelineId } = pipelineParam.parse(request.query);
    const { name, object, roleKey } = await target(ctx, request.params, pipelineId);
    await db
      .delete(recordLayout)
      .where(and(eq(recordLayout.workspaceId, ctx.workspace.id), eq(recordLayout.object, object), eq(recordLayout.roleKey, roleKey), pipelineId ? eq(recordLayout.pipelineId, pipelineId) : isNull(recordLayout.pipelineId)));
    return { layout: { name } };
  });
}
