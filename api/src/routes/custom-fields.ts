import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { customField, customFieldObjects, customFieldTypes } from '../db/schema/index.js';
import { assertFeature } from '../lib/features.js';
import { assertCan, requireMember } from '../lib/context.js';
import { keyFromLabel } from '../lib/custom-fields.js';
import { badRequest, notFound } from '../lib/errors.js';

const optionList = z
  .array(z.object({ key: z.string().trim().max(80).optional(), label: z.string().trim().min(1, 'Name each option.').max(120) }))
  .max(200)
  .optional();
const fieldBody = z.object({
  label: z.string().trim().min(1, 'Name the field.').max(80),
  type: z.enum(customFieldTypes),
  options: optionList,
  groupName: z.string().trim().max(60).optional(),
  description: z.string().trim().max(500).nullish(),
  required: z.boolean().optional(),
  showOnCreate: z.boolean().optional(),
});
const withKeys = (opts: Array<{ key?: string; label: string }> | undefined) => {
  const seen = new Set<string>();
  return (opts ?? []).map((o) => {
    let k = o.key || keyFromLabel(o.label);
    while (seen.has(k)) k = `${k}_2`;
    seen.add(k);
    return { key: k, label: o.label };
  });
};

/** Settings > Fields (HubSpot's Properties): list, create, edit, reorder and archive a firm's custom fields. */
export async function customFieldRoutes(app: FastifyInstance) {
  app.get('/api/custom-fields', async (request) => {
    const ctx = await requireMember(request);
    const q = z.object({ object: z.enum(customFieldObjects).optional(), archived: z.enum(['0', '1']).default('0') }).parse(request.query);
    const rows = await db
      .select()
      .from(customField)
      .where(and(eq(customField.workspaceId, ctx.workspace.id), q.object ? eq(customField.object, q.object) : undefined, q.archived === '1' ? sql`${customField.archivedAt} is not null` : isNull(customField.archivedAt)))
      .orderBy(asc(customField.object), asc(customField.position), asc(customField.createdAt));
    return { fields: rows };
  });

  app.post('/api/custom-fields', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    assertFeature(ctx, 'customFields');
    const body = fieldBody.extend({ object: z.enum(customFieldObjects) }).parse(request.body);
    if ((body.type === 'select' || body.type === 'multi_select') && !body.options?.length) throw badRequest('Add at least one option.');
    let key = keyFromLabel(body.label);
    const taken = new Set((await db.select({ key: customField.key }).from(customField).where(and(eq(customField.workspaceId, ctx.workspace.id), eq(customField.object, body.object)))).map((r) => r.key));
    for (let i = 2; taken.has(key); i++) key = `${keyFromLabel(body.label)}_${i}`;
    const [{ pos } = { pos: 0 }] = await db.select({ pos: sql<number>`coalesce(max(${customField.position}), -1)::int + 1` }).from(customField).where(and(eq(customField.workspaceId, ctx.workspace.id), eq(customField.object, body.object)));
    const [row] = await db
      .insert(customField)
      .values({ workspaceId: ctx.workspace.id, object: body.object, key, label: body.label, type: body.type, options: withKeys(body.options), groupName: body.groupName || 'Details', description: body.description ?? null, required: body.required ?? false, showOnCreate: (body.showOnCreate ?? false) || (body.required ?? false), position: pos, createdBy: ctx.user.id })
      .returning();
    return reply.code(201).send({ field: row });
  });

  const load = async (workspaceId: string, id: string) => {
    if (!z.uuid().safeParse(id).success) throw notFound('Field');
    const [f] = await db.select().from(customField).where(and(eq(customField.id, id), eq(customField.workspaceId, workspaceId)));
    if (!f) throw notFound('Field');
    return f;
  };

  app.patch<{ Params: { id: string } }>('/api/custom-fields/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const f = await load(ctx.workspace.id, request.params.id);
    const body = fieldBody.partial().extend({ restore: z.boolean().optional() }).parse(request.body);
    // The type can't change once records hold values of the old type (HubSpot limits this too).
    if (body.type && body.type !== f.type) {
      const [used] = (await db.execute(sql`select count(*)::int as n from ${sql.raw(f.object === 'site_visit' ? 'site_visit' : f.object)} where workspace_id = ${ctx.workspace.id} and custom ? ${f.key}`)).rows as Array<{ n: number }>;
      if (Number(used?.n ?? 0) > 0) throw badRequest('Records already have values in this field, so its type can’t change. Make a new field instead.');
    }
    const options = body.options ? withKeys(body.options.map((o) => ({ ...o, key: o.key || f.options.find((x) => x.label === o.label)?.key }))) : undefined;
    const [row] = await db
      .update(customField)
      .set({
        ...(body.label ? { label: body.label } : {}),
        ...(body.type ? { type: body.type } : {}),
        ...(options ? { options } : {}),
        ...(body.groupName !== undefined ? { groupName: body.groupName || 'Details' } : {}),
        ...(body.description !== undefined ? { description: body.description ?? null } : {}),
        ...(body.required !== undefined ? { required: body.required } : {}),
        ...(body.showOnCreate !== undefined ? { showOnCreate: body.showOnCreate } : {}),
        ...(body.restore ? { archivedAt: null } : {}),
      })
      .where(eq(customField.id, f.id))
      .returning();
    return { field: row };
  });

  app.post('/api/custom-fields/reorder', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const body = z.object({ ids: z.array(z.uuid()).max(500) }).parse(request.body);
    await db.transaction(async (tx) => {
      for (const [i, id] of body.ids.entries()) await tx.update(customField).set({ position: i }).where(and(eq(customField.id, id), eq(customField.workspaceId, ctx.workspace.id)));
    });
    return { ok: true };
  });

  /** Archive (HubSpot): the field leaves records and forms; values stay and come back if it's restored. */
  app.delete<{ Params: { id: string } }>('/api/custom-fields/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const f = await load(ctx.workspace.id, request.params.id);
    await db.update(customField).set({ archivedAt: new Date() }).where(eq(customField.id, f.id));
    return reply.code(204).send();
  });
}
