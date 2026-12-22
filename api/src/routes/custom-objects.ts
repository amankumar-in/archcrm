// The firm's own objects (Salesforce and HubSpot custom objects): Settings defines the object and its fields; each
// object gets a list, a record page, and a list on the project, contact, deal or lead its records link to.
// Anyone in the firm can see records; people who can edit contacts or projects can add and change them.
import { and, asc, desc, eq, ilike, isNull, sql, type SQL } from 'drizzle-orm';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { contact, customObject, customRecord, deal, lead, project, user } from '../db/schema/index.js';
import { now } from '../lib/clock.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { cleanCustom, customBody, keyFromLabel } from '../lib/custom-fields.js';
import { badRequest, forbidden, notFound } from '../lib/errors.js';

const linkKinds = ['project', 'contact', 'deal', 'lead'] as const;
const optUuid = z.uuid().nullish().transform((v) => v ?? null);

const objectBody = z.object({
  label: z.string().trim().min(1, 'Name the object, such as Material sample.').max(60),
  labelPlural: z.string().trim().min(1, 'Give the plural, such as Material samples.').max(60),
  description: z.string().trim().max(300).nullish().transform((v) => v || null),
  links: z.array(z.enum(linkKinds)).max(4).default([]),
});

const canEdit = (ctx: WorkspaceContext) => ctx.permissions.has('contacts.edit') || ctx.permissions.has('projects.edit');
const canDelete = (ctx: WorkspaceContext) => ctx.permissions.has('contacts.delete') || ctx.permissions.has('projects.delete');

async function loadObject(ctx: WorkspaceContext, key: string) {
  const [o] = await db.select().from(customObject).where(and(eq(customObject.workspaceId, ctx.workspace.id), eq(customObject.key, key), isNull(customObject.archivedAt)));
  if (!o) throw notFound('Record type');
  return o;
}

/** Each link must be the firm's record of a kind the object links to. */
async function checkLinks(ctx: WorkspaceContext, o: typeof customObject.$inferSelect, b: { projectId?: string | null; contactId?: string | null; dealId?: string | null; leadId?: string | null }) {
  const ws = ctx.workspace.id;
  const checks: Array<[keyof typeof b, 'project' | 'contact' | 'deal' | 'lead', () => Promise<unknown[]>]> = [
    ['projectId', 'project', () => db.select({ id: project.id }).from(project).where(and(eq(project.id, b.projectId!), eq(project.workspaceId, ws)))],
    ['contactId', 'contact', () => db.select({ id: contact.id }).from(contact).where(and(eq(contact.id, b.contactId!), eq(contact.workspaceId, ws)))],
    ['dealId', 'deal', () => db.select({ id: deal.id }).from(deal).where(and(eq(deal.id, b.dealId!), eq(deal.workspaceId, ws)))],
    ['leadId', 'lead', () => db.select({ id: lead.id }).from(lead).where(and(eq(lead.id, b.leadId!), eq(lead.workspaceId, ws)))],
  ];
  for (const [field, kind, find] of checks) {
    if (!b[field]) continue;
    if (!o.links.includes(kind)) throw badRequest(`${o.labelPlural} don't link to a ${kind}.`);
    if (!(await find()).length) throw badRequest(`That ${kind} does not exist.`);
  }
}

/** Records with the names of what they link to, for lists and the record page. */
async function recordsWith(where: SQL | undefined, limit = 500) {
  return db
    .select({
      r: customRecord,
      projectName: project.name,
      contactName: sql<string | null>`coalesce(${contact.company}, ${contact.name})`,
      dealName: deal.name,
      leadName: lead.name,
      ownerName: user.name,
    })
    .from(customRecord)
    .leftJoin(project, eq(project.id, customRecord.projectId))
    .leftJoin(contact, eq(contact.id, customRecord.contactId))
    .leftJoin(deal, eq(deal.id, customRecord.dealId))
    .leftJoin(lead, eq(lead.id, customRecord.leadId))
    .leftJoin(user, eq(user.id, customRecord.ownerId))
    .where(where)
    .orderBy(desc(customRecord.number))
    .limit(limit);
}
const flat = (x: Awaited<ReturnType<typeof recordsWith>>[number]) => ({ ...x.r, projectName: x.projectName, contactName: x.contactName, dealName: x.dealName, leadName: x.leadName, ownerName: x.ownerName });

export async function customObjectRoutes(app: FastifyInstance) {
  // ---------- Objects (Settings) ----------
  app.get('/api/custom-objects', async (request) => {
    const ctx = await requireMember(request);
    const rows = await db
      .select({ o: customObject, count: sql<number>`(select count(*)::int from custom_record r where r.object_id = "custom_object"."id")` })
      .from(customObject)
      .where(and(eq(customObject.workspaceId, ctx.workspace.id), isNull(customObject.archivedAt)))
      .orderBy(asc(customObject.position), asc(customObject.createdAt));
    return { objects: rows.map(({ o, count }) => ({ ...o, count })) };
  });

  app.post('/api/custom-objects', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const body = objectBody.parse(request.body);
    const base = `x_${keyFromLabel(body.label).slice(0, 38)}`;
    const taken = new Set((await db.select({ key: customObject.key }).from(customObject).where(eq(customObject.workspaceId, ctx.workspace.id))).map((x) => x.key));
    let key = base;
    for (let i = 2; taken.has(key); i++) key = `${base}_${i}`;
    const [pos] = await db.select({ n: sql<number>`coalesce(max(${customObject.position}), -1)::int + 1` }).from(customObject).where(eq(customObject.workspaceId, ctx.workspace.id));
    const [row] = await db.insert(customObject).values({ ...body, key, workspaceId: ctx.workspace.id, position: pos?.n ?? 0, createdBy: ctx.user.id }).returning();
    return reply.code(201).send({ object: row });
  });

  app.put<{ Params: { key: string } }>('/api/custom-objects/:key', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const o = await loadObject(ctx, request.params.key);
    const body = objectBody.parse(request.body);
    const [row] = await db.update(customObject).set(body).where(eq(customObject.id, o.id)).returning();
    return { object: row };
  });

  /** Archive an object: it leaves the menu; its records and fields are kept and come back if it is restored. */
  app.delete<{ Params: { key: string } }>('/api/custom-objects/:key', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const o = await loadObject(ctx, request.params.key);
    await db.update(customObject).set({ archivedAt: now() }).where(eq(customObject.id, o.id));
    return reply.code(204).send();
  });

  // ---------- Records ----------
  app.get<{ Params: { key: string } }>('/api/custom-objects/:key/records', async (request) => {
    const ctx = await requireMember(request);
    const o = await loadObject(ctx, request.params.key);
    const q = z.object({ q: z.string().trim().max(100).optional(), projectId: z.uuid().optional(), contactId: z.uuid().optional(), dealId: z.uuid().optional(), leadId: z.uuid().optional() }).parse(request.query);
    const filters: (SQL | undefined)[] = [eq(customRecord.objectId, o.id), eq(customRecord.workspaceId, ctx.workspace.id)];
    if (q.projectId) filters.push(eq(customRecord.projectId, q.projectId));
    if (q.contactId) filters.push(eq(customRecord.contactId, q.contactId));
    if (q.dealId) filters.push(eq(customRecord.dealId, q.dealId));
    if (q.leadId) filters.push(eq(customRecord.leadId, q.leadId));
    if (q.q) filters.push(ilike(customRecord.name, `%${q.q}%`));
    return { object: o, records: (await recordsWith(and(...filters))).map(flat) };
  });

  const recordBody = z.object({ name: z.string().trim().min(1, 'Give it a name.').max(200), projectId: optUuid, contactId: optUuid, dealId: optUuid, leadId: optUuid, ownerId: z.string().max(64).nullish().transform((v) => v ?? null), custom: customBody });

  app.post<{ Params: { key: string } }>('/api/custom-objects/:key/records', async (request, reply) => {
    const ctx = await requireMember(request);
    if (!canEdit(ctx)) throw forbidden();
    const o = await loadObject(ctx, request.params.key);
    const body = recordBody.parse(request.body);
    await checkLinks(ctx, o, body);
    const custom = await cleanCustom(ctx.workspace.id, o.key as `x_${string}`, body.custom, null);
    const row = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`xrec:${o.id}`}))`);
      const [max] = await tx.select({ n: sql<number>`coalesce(max(${customRecord.number}), 0)::int` }).from(customRecord).where(eq(customRecord.objectId, o.id));
      const [r] = await tx.insert(customRecord).values({ ...body, custom, ownerId: body.ownerId ?? ctx.user.id, workspaceId: ctx.workspace.id, objectId: o.id, number: (max?.n ?? 0) + 1, createdBy: ctx.user.id }).returning();
      return r!;
    });
    return reply.code(201).send({ record: row });
  });

  const loadRecord = async (ctx: WorkspaceContext, id: string) => {
    const parsed = z.uuid().safeParse(id);
    const [r] = parsed.success ? await recordsWith(and(eq(customRecord.id, parsed.data), eq(customRecord.workspaceId, ctx.workspace.id)), 1) : [];
    if (!r) throw notFound('Record');
    const [o] = await db.select().from(customObject).where(eq(customObject.id, r.r.objectId));
    return { record: flat(r), object: o! };
  };

  app.get<{ Params: { id: string } }>('/api/custom-records/:id', async (request) => {
    const ctx = await requireMember(request);
    return loadRecord(ctx, request.params.id);
  });

  const updateRecord = async (request: FastifyRequest<{ Params: { id: string } }>) => {
    const ctx = await requireMember(request);
    if (!canEdit(ctx)) throw forbidden();
    const { record, object: o } = await loadRecord(ctx, request.params.id);
    const body = recordBody.partial().parse(request.body);
    await checkLinks(ctx, o, body);
    const custom = body.custom ? await cleanCustom(ctx.workspace.id, o.key as `x_${string}`, body.custom, record.custom) : undefined;
    const [row] = await db
      .update(customRecord)
      .set({ ...body, ...(custom ? { custom } : {}), updatedAt: now() })
      .where(eq(customRecord.id, record.id))
      .returning();
    return { record: row };
  };
  // PATCH for one field from the record page, PUT for the whole form.
  app.put<{ Params: { id: string } }>('/api/custom-records/:id', updateRecord);
  app.patch<{ Params: { id: string } }>('/api/custom-records/:id', updateRecord);

  app.delete<{ Params: { id: string } }>('/api/custom-records/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    if (!canDelete(ctx)) throw forbidden();
    const { record } = await loadRecord(ctx, request.params.id);
    await db.delete(customRecord).where(eq(customRecord.id, record.id));
    return reply.code(204).send();
  });

  /** Every object linked to one record, with its records there: the lists on a project, contact, deal or lead. */
  app.get<{ Params: { kind: string; id: string } }>('/api/custom-objects/related/:kind/:id', async (request) => {
    const ctx = await requireMember(request);
    const p = z.object({ kind: z.enum(linkKinds), id: z.uuid() }).parse(request.params);
    const objects = (await db.select().from(customObject).where(and(eq(customObject.workspaceId, ctx.workspace.id), isNull(customObject.archivedAt))).orderBy(asc(customObject.position))).filter((o) => o.links.includes(p.kind));
    const col = { project: customRecord.projectId, contact: customRecord.contactId, deal: customRecord.dealId, lead: customRecord.leadId }[p.kind];
    const out = [];
    for (const o of objects) out.push({ object: o, records: (await recordsWith(and(eq(customRecord.objectId, o.id), eq(col, p.id)), 100)).map(flat) });
    return { related: out };
  });
}

