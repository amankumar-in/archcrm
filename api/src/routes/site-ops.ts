// Site operations on a project (Powerplay and Onsite, for an interior site): material requests from site that the office
// approves and orders, stock on site (deliveries in, material used or moved out), and daily labour attendance whose
// cost counts in the project's margin.
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { contact, labourAttendance, materialRequest, project, siteStockMove, user } from '../db/schema/index.js';
import { now } from '../lib/clock.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, forbidden, notFound } from '../lib/errors.js';
import { notify } from '../lib/notify.js';
import { loadProject } from './projects.js';

const istToday = () => new Date(now().getTime() + 330 * 60_000).toISOString().slice(0, 10);
const r2 = (n: number) => Math.round(n * 100) / 100;

export const trades = ['carpenter', 'mason', 'painter', 'polisher', 'electrician', 'plumber', 'fabricator', 'tiler', 'false_ceiling', 'helper', 'supervisor', 'other'] as const;

const requestItems = z
  .array(z.object({ description: z.string().trim().min(1, 'Write what is needed.').max(300), unit: z.string().trim().max(20).default('nos'), quantity: z.number().positive('Enter how much is needed.').max(10_000_000) }))
  .min(1, 'Add at least one item.')
  .max(100);

async function loadRequest(ctx: WorkspaceContext, id: string) {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) throw notFound('Material request');
  const [row] = await db.select().from(materialRequest).where(and(eq(materialRequest.id, parsed.data), eq(materialRequest.workspaceId, ctx.workspace.id)));
  if (!row) throw notFound('Material request');
  await loadProject(ctx, row.projectId);
  return row;
}

/** Stock on a site: delivered on purchase orders (accepted quantity), plus moves in, less material used or sent away. */
export async function siteStock(projectId: string) {
  const rows = await db.execute(sql`
    with received as (
      select i.description as material, i.unit, sum((l->>'quantity')::numeric) as qty
      from purchase_receipt r
      join purchase_order o on o.id = r.order_id
      cross join lateral jsonb_array_elements(r.lines) l
      join purchase_order_item i on i.id = (l->>'itemId')::uuid
      where o.project_id = ${projectId} and o.status <> 'cancelled'
      group by i.description, i.unit
    ), moved as (
      select material, unit, sum(quantity) filter (where quantity > 0) as qin, -sum(quantity) filter (where kind = 'used') as used, -sum(quantity) filter (where quantity < 0 and kind <> 'used') as qout
      from site_stock_move where project_id = ${projectId} group by material, unit
    )
    select coalesce(r.material, m.material) as material, coalesce(r.unit, m.unit) as unit,
      coalesce(r.qty, 0)::float as received, coalesce(m.qin, 0)::float as "movedIn", coalesce(m.used, 0)::float as used, coalesce(m.qout, 0)::float as "movedOut",
      (coalesce(r.qty, 0) + coalesce(m.qin, 0) - coalesce(m.used, 0) - coalesce(m.qout, 0))::float as "inStock"
    from received r full join moved m on lower(m.material) = lower(r.material) and m.unit = r.unit
    order by 1`);
  return rows.rows as Array<{ material: string; unit: string; received: number; movedIn: number; used: number; movedOut: number; inStock: number }>;
}

export async function siteOpsRoutes(app: FastifyInstance) {
  // ---------- Material requests ----------
  app.get('/api/material-requests', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.view');
    const q = z.object({ projectId: z.uuid().optional(), status: z.enum(['requested', 'approved', 'ordered', 'rejected', 'open']).optional() }).parse(request.query);
    const filters = [eq(materialRequest.workspaceId, ctx.workspace.id)];
    if (q.projectId) filters.push(eq(materialRequest.projectId, (await loadProject(ctx, q.projectId)).id));
    if (q.status === 'open') filters.push(inArray(materialRequest.status, ['requested', 'approved']));
    else if (q.status) filters.push(eq(materialRequest.status, q.status));
    const rows = await db
      .select({ r: materialRequest, projectName: project.name, projectNumber: project.number, byName: user.name })
      .from(materialRequest)
      .innerJoin(project, eq(project.id, materialRequest.projectId))
      .leftJoin(user, eq(user.id, materialRequest.requestedBy))
      .where(and(...filters))
      .orderBy(desc(materialRequest.number))
      .limit(300);
    return { requests: rows.map((x) => ({ ...x.r, projectName: x.projectName, projectNumber: x.projectNumber, byName: x.byName })) };
  });

  app.post('/api/material-requests', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const b = z.object({ projectId: z.uuid(), neededBy: z.iso.date().nullish(), items: requestItems, note: z.string().trim().max(1000).nullish() }).parse(request.body);
    const p = await loadProject(ctx, b.projectId);
    const row = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`mr:${ctx.workspace.id}`}))`);
      const [max] = await tx.select({ n: sql<number>`coalesce(max(${materialRequest.number}), 0)::int` }).from(materialRequest).where(eq(materialRequest.workspaceId, ctx.workspace.id));
      const [created] = await tx
        .insert(materialRequest)
        .values({ workspaceId: ctx.workspace.id, projectId: p.id, number: (max?.n ?? 0) + 1, neededBy: b.neededBy ?? null, items: b.items, note: b.note ?? null, requestedBy: ctx.user.id })
        .returning();
      return created!;
    });
    // The people who buy hear about it, as Powerplay pings the purchase team.
    const buyers = await db.execute(sql`select m.user_id from membership m join role r on r.id = m.role_id where m.workspace_id = ${ctx.workspace.id} and m.status = 'active' and (r.key = 'owner' or ('purchase.create' = any(r.permissions) and 'costs.view' = any(r.permissions)))`);
    await notify(
      (buyers.rows as Array<{ user_id: string }>).map((x) => x.user_id).filter((id) => id !== ctx.user.id),
      { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'assigned', action: 'asked for material', recordType: 'project', recordLabel: `MR-${String(row.number).padStart(4, '0')} ${p.name}`, link: `/app/projects/${p.id}?tab=site` },
    ).catch(() => undefined);
    return reply.code(201).send({ request: row });
  });

  /** Approve or reject (the office), or edit while it is still a request (the person who asked). */
  app.patch<{ Params: { id: string } }>('/api/material-requests/:id', async (request) => {
    const ctx = await requireMember(request);
    const current = await loadRequest(ctx, request.params.id);
    const b = z
      .object({ action: z.enum(['approve', 'reject', 'edit']), reason: z.string().trim().max(300).nullish(), items: requestItems.optional(), neededBy: z.iso.date().nullish(), note: z.string().trim().max(1000).nullish() })
      .parse(request.body);
    if (b.action === 'edit') {
      assertCan(ctx, 'projects.edit');
      if (current.status !== 'requested') throw badRequest('Only a request that is not decided yet can be changed.');
      const [row] = await db.update(materialRequest).set({ items: b.items ?? current.items, neededBy: b.neededBy === undefined ? current.neededBy : b.neededBy, note: b.note === undefined ? current.note : b.note }).where(eq(materialRequest.id, current.id)).returning();
      return { request: row };
    }
    // Deciding to buy belongs to the people who raise purchase orders (they see cost prices), not to site staff.
    assertCan(ctx, 'purchase.create');
    if (!ctx.permissions.has('costs.view')) throw forbidden('The office approves material requests.');
    if (current.status !== 'requested' && !(b.action === 'reject' && current.status === 'approved')) throw badRequest('This request is already decided.');
    if (b.action === 'reject' && !b.reason) throw badRequest('Say why it is rejected, so the site knows.');
    const [row] = await db
      .update(materialRequest)
      .set(b.action === 'approve' ? { status: 'approved', decidedBy: ctx.user.id } : { status: 'rejected', rejectReason: b.reason ?? null, decidedBy: ctx.user.id })
      .where(eq(materialRequest.id, current.id))
      .returning();
    if (current.requestedBy && current.requestedBy !== ctx.user.id)
      await notify([current.requestedBy], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'assigned', action: b.action === 'approve' ? 'approved your material request' : 'rejected your material request', recordType: 'project', recordLabel: `MR-${String(current.number).padStart(4, '0')}`, link: `/app/projects/${current.projectId}?tab=site`, snippet: b.reason ?? undefined }).catch(() => undefined);
    return { request: row };
  });

  app.delete<{ Params: { id: string } }>('/api/material-requests/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const current = await loadRequest(ctx, request.params.id);
    if (current.status === 'ordered') throw badRequest('This request is on a purchase order. Cancel the order instead.');
    await db.delete(materialRequest).where(eq(materialRequest.id, current.id));
    return { ok: true };
  });

  // ---------- Stock on site ----------
  app.get<{ Params: { id: string } }>('/api/projects/:id/stock', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.view');
    const p = await loadProject(ctx, request.params.id);
    const moves = await db
      .select({ m: siteStockMove, byName: user.name, otherName: sql<string | null>`(select name from project where id = ${siteStockMove.otherProjectId})` })
      .from(siteStockMove)
      .leftJoin(user, eq(user.id, siteStockMove.createdBy))
      .where(eq(siteStockMove.projectId, p.id))
      .orderBy(desc(siteStockMove.date), desc(siteStockMove.createdAt))
      .limit(200);
    return { stock: await siteStock(p.id), moves: moves.map((x) => ({ ...x.m, byName: x.byName, otherName: x.otherName })) };
  });

  /** Record material used, sent to another site, or a count correction. A transfer also brings it into the other site. */
  app.post<{ Params: { id: string } }>('/api/projects/:id/stock', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const p = await loadProject(ctx, request.params.id);
    const b = z
      .object({
        kind: z.enum(['used', 'transfer_out', 'adjust', 'opening']),
        date: z.iso.date().optional(),
        material: z.string().trim().min(1, 'Choose the material.').max(300),
        unit: z.string().trim().max(20).default('nos'),
        quantity: z.number().refine((n) => n !== 0, 'Enter the quantity.').refine((n) => Math.abs(n) <= 10_000_000, 'That is too much.'),
        otherProjectId: z.uuid().nullish(),
        note: z.string().trim().max(500).nullish(),
      })
      .parse(request.body);
    if (b.kind === 'transfer_out' && !b.otherProjectId) throw badRequest('Choose the site it goes to.');
    const other = b.otherProjectId ? await loadProject(ctx, b.otherProjectId) : null;
    if (other?.id === p.id) throw badRequest('Choose another site.');
    // Used and sent away take stock out; a count correction can go either way; opening stock comes in.
    const signed = b.kind === 'used' || b.kind === 'transfer_out' ? -Math.abs(b.quantity) : b.kind === 'opening' ? Math.abs(b.quantity) : b.quantity;
    if (signed < 0) {
      const have = (await siteStock(p.id)).find((s) => s.material.toLowerCase() === b.material.toLowerCase() && s.unit === b.unit)?.inStock ?? 0;
      if (have + signed < -0.0005) throw badRequest(`Only ${have} ${b.unit} of ${b.material} is on this site.`);
    }
    const date = b.date ?? istToday();
    const rows = await db.transaction(async (tx) => {
      const made = await tx.insert(siteStockMove).values({ workspaceId: ctx.workspace.id, projectId: p.id, date, material: b.material, unit: b.unit, quantity: signed, kind: b.kind, otherProjectId: other?.id ?? null, note: b.note ?? null, createdBy: ctx.user.id }).returning();
      if (b.kind === 'transfer_out' && other)
        await tx.insert(siteStockMove).values({ workspaceId: ctx.workspace.id, projectId: other.id, date, material: b.material, unit: b.unit, quantity: Math.abs(b.quantity), kind: 'transfer_in', otherProjectId: p.id, note: b.note ?? null, createdBy: ctx.user.id });
      return made;
    });
    return reply.code(201).send({ move: rows[0], stock: await siteStock(p.id) });
  });

  // ---------- Labour attendance ----------
  app.get<{ Params: { id: string } }>('/api/projects/:id/labour', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.view');
    const p = await loadProject(ctx, request.params.id);
    const q = z.object({ from: z.iso.date().optional(), to: z.iso.date().optional() }).parse(request.query);
    const filters = [eq(labourAttendance.projectId, p.id)];
    if (q.from) filters.push(sql`${labourAttendance.date} >= ${q.from}`);
    if (q.to) filters.push(sql`${labourAttendance.date} <= ${q.to}`);
    const rows = await db
      .select({ a: labourAttendance, contractorName: sql<string | null>`coalesce(${contact.company}, ${contact.name})` })
      .from(labourAttendance)
      .leftJoin(contact, eq(contact.id, labourAttendance.contractorId))
      .where(and(...filters))
      .orderBy(desc(labourAttendance.date), asc(labourAttendance.trade))
      .limit(500);
    // Wages are costs: only roles that see costs get rates and amounts.
    const seeCosts = ctx.permissions.has('costs.view');
    const list = rows.map((x) => ({ ...x.a, contractorName: x.contractorName, ...(seeCosts ? {} : { dailyRate: null, amount: null }) }));
    const manDays = r2(rows.reduce((s, x) => s + x.a.workers + x.a.halfDays / 2, 0));
    const byContractor = new Map<string, { name: string; manDays: number; amount: number }>();
    for (const x of rows) {
      const k = x.a.contractorId ?? 'own';
      const cur = byContractor.get(k) ?? { name: x.contractorName ?? 'Own workers', manDays: 0, amount: 0 };
      cur.manDays = r2(cur.manDays + x.a.workers + x.a.halfDays / 2);
      cur.amount = r2(cur.amount + x.a.amount);
      byContractor.set(k, cur);
    }
    return {
      trades,
      attendance: list,
      manDays,
      total: seeCosts ? r2(rows.reduce((s, x) => s + x.a.amount, 0)) : null,
      contractors: [...byContractor.entries()].map(([id, v]) => ({ id: id === 'own' ? null : id, ...v, amount: seeCosts ? v.amount : null })),
    };
  });

  const labourBody = z.object({
    date: z.iso.date(),
    trade: z.enum(trades),
    contractorId: z.uuid().nullish(),
    workers: z.number().int().min(0).max(500),
    halfDays: z.number().int().min(0).max(500).default(0),
    overtimeHours: z.number().min(0).max(5000).default(0),
    dailyRate: z.number().min(0).max(100_000).default(0),
    note: z.string().trim().max(300).nullish(),
  });
  /** Daily wage for full days, half for half days, overtime at the hourly share of an 8-hour day. */
  const wage = (b: z.infer<typeof labourBody>) => r2(b.workers * b.dailyRate + (b.halfDays * b.dailyRate) / 2 + (b.overtimeHours * b.dailyRate) / 8);

  async function checkContractor(ctx: WorkspaceContext, id: string | null | undefined) {
    if (!id) return;
    const [c] = await db.select({ id: contact.id }).from(contact).where(and(eq(contact.id, id), eq(contact.workspaceId, ctx.workspace.id)));
    if (!c) throw badRequest('That contractor is not in Contacts.');
  }

  app.post<{ Params: { id: string } }>('/api/projects/:id/labour', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const p = await loadProject(ctx, request.params.id);
    const b = labourBody.parse(request.body);
    if (!b.workers && !b.halfDays) throw badRequest('Enter how many workers came.');
    if (b.date > istToday()) throw badRequest('Attendance is for today or an earlier day.');
    await checkContractor(ctx, b.contractorId);
    // Site staff don't see wages: the rate is the last one used for this trade and contractor, for the office to check.
    if (!ctx.permissions.has('costs.view')) {
      const [last] = await db
        .select({ rate: labourAttendance.dailyRate })
        .from(labourAttendance)
        .where(and(eq(labourAttendance.workspaceId, ctx.workspace.id), eq(labourAttendance.trade, b.trade), b.contractorId ? eq(labourAttendance.contractorId, b.contractorId) : sql`${labourAttendance.contractorId} is null`))
        .orderBy(desc(labourAttendance.date))
        .limit(1);
      b.dailyRate = last?.rate ?? 0;
    }
    const [row] = await db.insert(labourAttendance).values({ ...b, contractorId: b.contractorId ?? null, note: b.note ?? null, amount: wage(b), workspaceId: ctx.workspace.id, projectId: p.id, createdBy: ctx.user.id }).returning();
    return reply.code(201).send({ attendance: row });
  });

  app.put<{ Params: { id: string; entryId: string } }>('/api/projects/:id/labour/:entryId', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const p = await loadProject(ctx, request.params.id);
    const eid = z.uuid().safeParse(request.params.entryId);
    if (!eid.success) throw notFound('Attendance');
    const b = labourBody.parse(request.body);
    await checkContractor(ctx, b.contractorId);
    // People who can't see costs keep the rate already set.
    const [cur] = await db.select().from(labourAttendance).where(and(eq(labourAttendance.id, eid.data), eq(labourAttendance.projectId, p.id)));
    if (!cur) throw notFound('Attendance');
    const rate = ctx.permissions.has('costs.view') ? b.dailyRate : cur.dailyRate;
    const [row] = await db.update(labourAttendance).set({ ...b, dailyRate: rate, contractorId: b.contractorId ?? null, note: b.note ?? null, amount: wage({ ...b, dailyRate: rate }) }).where(eq(labourAttendance.id, cur.id)).returning();
    return { attendance: row };
  });

  app.delete<{ Params: { id: string; entryId: string } }>('/api/projects/:id/labour/:entryId', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const p = await loadProject(ctx, request.params.id);
    const eid = z.uuid().safeParse(request.params.entryId);
    if (!eid.success) throw notFound('Attendance');
    await db.delete(labourAttendance).where(and(eq(labourAttendance.id, eid.data), eq(labourAttendance.projectId, p.id)));
    return { ok: true };
  });
}

