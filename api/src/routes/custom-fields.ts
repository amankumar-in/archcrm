import { evaluate, formulaRefs } from '../lib/formula.js';
import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { customField, customFieldTypes, linkObjects, type LinkObjectKey } from '../db/schema/index.js';
import { assertFeature } from '../lib/features.js';
import { linkFieldsTo, relink, tableOfObject } from '../lib/field-links.js';
import { assertCan, requireMember } from '../lib/context.js';
import { assertObject, fieldObjectSchema, forgetHiddenFields, hiddenFieldKeys, keyFromLabel, stripHidden } from '../lib/custom-fields.js';
import { badRequest, forbidden, notFound } from '../lib/errors.js';
import { visiblePeople } from '../lib/record-access.js';
import { recordOf, rowOf } from '../lib/validation.js';
import type { Permission } from '../access/permissions.js';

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
  dependsOn: z.object({ field: z.string().max(80), map: z.record(z.string(), z.array(z.string()).max(200)) }).nullish(),
  formula: z.string().trim().max(500).nullish(),
  formulaFormat: z.enum(['number', 'currency']).nullish(),
  linkObject: z.union([z.enum(linkObjects), fieldObjectSchema]).nullish(),
  hiddenFromRoles: z.array(z.string().max(60)).max(30).optional(),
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


/** A link field points to a lead, contact, deal, project or one of the firm's own live kinds of record. */
async function linkFor(workspaceId: string, type: string, target: string | null | undefined): Promise<LinkObjectKey | null> {
  if (type !== 'link') return null;
  if (!target || !((linkObjects as readonly string[]).includes(target) || target.startsWith('x_'))) throw badRequest('Choose what this field links to.');
  await assertObject(workspaceId, target as LinkObjectKey);
  return target as LinkObjectKey;
}

/** A formula may use only the same record's number, money or other formula fields, and must work out. */
async function checkRules(workspaceId: string, object: string, key: string | null, body: { type?: string; formula?: string | null; dependsOn?: { field: string; map: Record<string, string[]> } | null; options?: Array<{ key: string; label: string }> }) {
  const others = (await db.select().from(customField).where(and(eq(customField.workspaceId, workspaceId), eq(customField.object, object as never)))).filter((x) => x.key !== key && !x.archivedAt);
  if (body.type === 'formula') {
    if (!body.formula?.trim()) throw badRequest('Write the formula, for example {area} * {rate}.');
    let refs: string[];
    try {
      refs = formulaRefs(body.formula);
      const sample = Object.fromEntries(refs.map((r) => [r, 1]));
      if (evaluate(body.formula, sample) === undefined) throw new Error('bad');
    } catch (e) {
      throw badRequest(`Formula: ${(e as Error).message}`);
    }
    for (const r of refs) {
      const f = others.find((x) => x.key === r);
      if (!f || !['number', 'currency', 'formula'].includes(f.type)) throw badRequest(`Formula: {${r}} is not a number or money field on this record.`);
    }
  }
  if (body.dependsOn) {
    const parent = others.find((x) => x.key === body.dependsOn!.field);
    if (!parent || parent.type !== 'select') throw badRequest('Choices can depend only on another single-choice field.');
    const mine = new Set((body.options ?? []).map((o) => o.key));
    for (const [pk, list] of Object.entries(body.dependsOn.map)) {
      if (!parent.options.some((o) => o.key === pk)) throw badRequest(`${parent.label} has no choice “${pk}”.`);
      if (mine.size && list.some((k) => !mine.has(k))) throw badRequest('Pick only this field’s own choices for each.');
    }
  }
}

/** Settings > Fields (HubSpot's Properties): list, create, edit, reorder and archive a firm's custom fields. */
/** Field-level access, on every route: a role never receives a field hidden from it, and can't write to one. */
export function fieldAccessHooks(app: FastifyInstance) {
  app.addHook('preHandler', async (request) => {
    if (request.method !== 'POST' && request.method !== 'PATCH' && request.method !== 'PUT') return;
    const custom = (request.body as { custom?: Record<string, unknown> } | null)?.custom;
    if (!custom || typeof custom !== 'object' || !request.url.startsWith('/api/')) return;
    const ctx = await requireMember(request).catch(() => null);
    if (!ctx || ctx.role.key === 'owner') return;
    const hidden = await hiddenFieldKeys(ctx.workspace.id, ctx.role.key);
    if (Object.keys(custom).some((k) => hidden.has(k))) throw forbidden('Your role can’t change one of these fields.');
  });
  app.addHook('onSend', async (request, reply, payload) => {
    if (typeof payload !== 'string' || !payload.includes('"custom"') || !request.url.startsWith('/api/') || request.url.startsWith('/api/public')) return payload;
    const ctx = await requireMember(request).catch(() => null);
    if (!ctx || ctx.role.key === 'owner') return payload;
    const hidden = await hiddenFieldKeys(ctx.workspace.id, ctx.role.key);
    if (!hidden.size) return payload;
    try {
      return JSON.stringify(stripHidden(JSON.parse(payload), hidden));
    } catch {
      return payload;
    }
  });
}

const renamed: Array<[RegExp, string]> = [
  [/^\/api\/leads\/([0-9a-f-]{36})$/, 'lead'],
  [/^\/api\/contacts\/([0-9a-f-]{36})$/, 'contact'],
  [/^\/api\/deals\/([0-9a-f-]{36})$/, 'deal'],
  [/^\/api\/projects\/([0-9a-f-]{36})$/, 'project'],
  [/^\/api\/custom-records\/([0-9a-f-]{36})$/, 'x_'],
];

/** Links to a record show its new name as soon as it is renamed. */
export function linkNameHooks(app: FastifyInstance) {
  app.addHook('onSend', async (request, reply, payload) => {
    if ((request.method !== 'PATCH' && request.method !== 'PUT') || reply.statusCode !== 200 || !(request.body as { name?: unknown } | null)?.name) return payload;
    const path = request.url.split('?')[0]!;
    const hit = renamed.find(([re]) => re.test(path));
    if (!hit) return payload;
    const ctx = await requireMember(request).catch(() => null);
    const id = hit[0].exec(path)![1]!;
    const row = ctx && (await recordOf(ctx.workspace.id, hit[1], id));
    if (!row) return payload;
    const object = hit[1] === 'x_' ? String((await rowOf('custom_object', String(row.objectId)))?.key) : hit[1];
    await relink(db, ctx.workspace.id, object, id, { id, label: String(row.name) });
    return payload;
  });
}

/** Where a record that has a link field lives, who may see it, and how it is named. */
const linkingRecords: Record<string, { permission: Permission; people: string[]; title: ReturnType<typeof sql>; path: string }> = {
  lead: { permission: 'leads.view', people: ['owner_id', 'created_by'], title: sql`name`, path: '/app/leads/' },
  contact: { permission: 'contacts.view', people: ['owner_id', 'created_by'], title: sql`name`, path: '/app/contacts/' },
  deal: { permission: 'deals.view', people: ['owner_id', 'created_by'], title: sql`name`, path: '/app/pipeline/' },
  project: { permission: 'projects.view', people: ['manager_id', 'supervisor_id', 'created_by'], title: sql`name`, path: '/app/projects/' },
  task: { permission: 'tasks.view', people: ['assigned_to', 'created_by'], title: sql`title`, path: '/app/tasks?task=' },
  site_visit: { permission: 'site_visits.view', people: ['assigned_to', 'created_by'], title: sql`'SV-' || lpad(number::text, 4, '0') || coalesce(' ' || contact_name, '')`, path: '/app/site-visits/' },
};

export async function customFieldRoutes(app: FastifyInstance) {
  /** The other side of a link: every record whose link field points to this one (Salesforce's related lists). */
  app.get<{ Params: { object: string; id: string } }>('/api/custom-fields/linked/:object/:id', async (request) => {
    const ctx = await requireMember(request);
    const p = z.object({ object: fieldObjectSchema, id: z.uuid() }).parse(request.params);
    const out = [];
    for (const f of await linkFieldsTo(ctx.workspace.id, p.object)) {
      if (f.hiddenFromRoles.includes(ctx.role.key)) continue;
      const own = f.object.startsWith('x_');
      const from = linkingRecords[f.object];
      if (!own && (!from || !ctx.permissions.has(from.permission))) continue;
      const people = visiblePeople(ctx);
      const rows = (
        await db.execute(sql`select id, ${own ? sql`name` : from!.title} as title, count(*) over ()::int as total from ${sql.identifier(tableOfObject(f.object))}
          where workspace_id = ${ctx.workspace.id} and custom -> ${f.key} ->> 'id' = ${p.id}
          ${own ? sql`and object_id in (select id from custom_object where workspace_id = ${ctx.workspace.id} and key = ${f.object} and archived_at is null)` : sql``}
          ${['lead', 'contact', 'deal', 'project'].includes(f.object) ? sql`and archived_at is null` : sql``}
          ${!own && people ? sql`and (${sql.join(from!.people.map((c) => sql`${sql.identifier(c)} = any(${sql.param(people)}::text[])`), sql` or `)})` : sql``}
          order by created_at desc limit 20`)
      ).rows as Array<{ id: string; title: string; total: number }>;
      if (rows.length) out.push({ field: { id: f.id, label: f.label, object: f.object }, total: rows[0]!.total, records: rows.map((r) => ({ id: r.id, title: r.title, to: own ? `/app/x/${f.object}/${r.id}` : `${from!.path}${r.id}` })) });
    }
    return { linked: out };
  });

  app.get('/api/custom-fields', async (request) => {
    const ctx = await requireMember(request);
    const q = z.object({ object: fieldObjectSchema.optional(), archived: z.enum(['0', '1']).default('0') }).parse(request.query);
    const rows = await db
      .select()
      .from(customField)
      .where(and(eq(customField.workspaceId, ctx.workspace.id), q.object ? eq(customField.object, q.object) : undefined, q.archived === '1' ? sql`${customField.archivedAt} is not null` : isNull(customField.archivedAt)))
      .orderBy(asc(customField.object), asc(customField.position), asc(customField.createdAt));
    // People who manage fields see them all; everyone else doesn't see fields hidden from their role.
    return { fields: ctx.permissions.has('settings.workspace') || ctx.role.key === 'owner' ? rows : rows.filter((f) => !f.hiddenFromRoles.includes(ctx.role.key)) };
  });

  app.post('/api/custom-fields', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    assertFeature(ctx, 'customFields');
    const body = fieldBody.extend({ object: fieldObjectSchema }).parse(request.body);
    await assertObject(ctx.workspace.id, body.object);
    if ((body.type === 'select' || body.type === 'multi_select') && !body.options?.length) throw badRequest('Add at least one option.');
    await checkRules(ctx.workspace.id, body.object, null, { ...body, options: withKeys(body.options) });
    const linkObject = await linkFor(ctx.workspace.id, body.type, body.linkObject);
    let key = keyFromLabel(body.label);
    const taken = new Set((await db.select({ key: customField.key }).from(customField).where(and(eq(customField.workspaceId, ctx.workspace.id), eq(customField.object, body.object)))).map((r) => r.key));
    for (let i = 2; taken.has(key); i++) key = `${keyFromLabel(body.label)}_${i}`;
    const [{ pos } = { pos: 0 }] = await db.select({ pos: sql<number>`coalesce(max(${customField.position}), -1)::int + 1` }).from(customField).where(and(eq(customField.workspaceId, ctx.workspace.id), eq(customField.object, body.object)));
    const [row] = await db
      .insert(customField)
      .values({ workspaceId: ctx.workspace.id, object: body.object, key, label: body.label, type: body.type, options: withKeys(body.options), groupName: body.groupName || 'Details', description: body.description ?? null, showOnCreate: body.type === 'formula' ? false : (body.showOnCreate ?? false) || (body.required ?? false), dependsOn: body.type === 'select' ? (body.dependsOn ?? null) : null, formula: body.type === 'formula' ? body.formula! : null, formulaFormat: body.type === 'formula' ? (body.formulaFormat ?? 'number') : null, linkObject, hiddenFromRoles: (body.hiddenFromRoles ?? []).filter((r) => r !== 'owner'), required: body.type === 'formula' ? false : (body.required ?? false), position: pos, createdBy: ctx.user.id })
      .returning();
    forgetHiddenFields(ctx.workspace.id);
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
    const type = body.type ?? f.type;
    const linkObject = await linkFor(ctx.workspace.id, type, body.linkObject === undefined ? f.linkObject : body.linkObject);
    if (type !== f.type || (f.type === 'link' && linkObject !== f.linkObject)) {
      const [used] = (await db.execute(sql`select count(*)::int as n from ${sql.identifier(tableOfObject(f.object))} where workspace_id = ${ctx.workspace.id} ${f.object.startsWith('x_') ? sql`and object_id in (select id from custom_object where workspace_id = ${ctx.workspace.id} and key = ${f.object})` : sql``} and custom ? ${f.key}`)).rows as Array<{ n: number }>;
      if (Number(used?.n ?? 0) > 0) throw badRequest('Records already have values in this field, so what it holds can’t change. Make a new field instead.');
    }
    const options = body.options ? withKeys(body.options.map((o) => ({ ...o, key: o.key || f.options.find((x) => x.label === o.label)?.key }))) : undefined;
    await checkRules(ctx.workspace.id, f.object, f.key, { type, formula: body.formula !== undefined ? body.formula : f.formula, dependsOn: body.dependsOn !== undefined ? body.dependsOn : f.dependsOn, options: options ?? f.options });
    const [row] = await db
      .update(customField)
      .set({
        ...(body.label ? { label: body.label } : {}),
        ...(body.type ? { type: body.type } : {}),
        linkObject,
        ...(options ? { options } : {}),
        ...(body.groupName !== undefined ? { groupName: body.groupName || 'Details' } : {}),
        ...(body.description !== undefined ? { description: body.description ?? null } : {}),
        ...(body.required !== undefined ? { required: body.required } : {}),
        ...(body.showOnCreate !== undefined ? { showOnCreate: body.showOnCreate } : {}),
        ...(body.dependsOn !== undefined ? { dependsOn: body.dependsOn ?? null } : {}),
        ...(body.formula !== undefined ? { formula: body.formula ?? null } : {}),
        ...(body.formulaFormat !== undefined ? { formulaFormat: body.formulaFormat ?? null } : {}),
        // Owners always see every field.
        ...(body.hiddenFromRoles !== undefined ? { hiddenFromRoles: body.hiddenFromRoles.filter((r) => r !== 'owner') } : {}),
        ...(body.restore ? { archivedAt: null } : {}),
      })
      .where(eq(customField.id, f.id))
      .returning();
    forgetHiddenFields(ctx.workspace.id);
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
