import { openBranch } from '../lib/branches.js';
// Warehouses (Zoho Inventory's locations, a contractor's godown): what each holds, what came in and went out, transfers
// between a warehouse and a site, a minimum per material, and material requests met from stock instead of an order.
import { units } from '../modules/quote-math.js';
import { and, eq, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { materialRequest, project, stockLocation, stockMinimum } from '../db/schema/index.js';
import { now } from '../lib/clock.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, forbidden, notFound } from '../lib/errors.js';
import { notify } from '../lib/notify.js';
import { firmMember, loadLocation, moveStock, placeMoves, placeStock, warehouseRates } from '../lib/stock.js';
import { loadProject } from './projects.js';

const istToday = () => new Date(now().getTime() + 330 * 60_000).toISOString().slice(0, 10);
const r2 = (n: number) => Math.round(n * 100) / 100;
const office = (ctx: WorkspaceContext) => {
  assertCan(ctx, 'purchase.edit');
  if (!ctx.permissions.has('costs.view')) throw forbidden('The office sets up warehouses.');
};

const locationBody = z.object({
  name: z.string().trim().min(1, 'Name the warehouse.').max(120),
  address: z.string().trim().max(500).nullish().transform((v) => v || null),
  keeperId: z.string().nullish().transform((v) => v || null),
  /** Left out, it is the keeper's branch. */
  branchId: z.uuid().optional(),
});

export async function stockRoutes(app: FastifyInstance) {
  /** Every warehouse with how many materials it holds, how many are low and, for people who see costs, what they are worth. */
  app.get('/api/stock/locations', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.view');
    const list = await db
      .select({ l: stockLocation, keeperName: sql<string | null>`(select name from "user" where id = "stock_location"."keeper_id")` })
      .from(stockLocation)
      .where(eq(stockLocation.workspaceId, ctx.workspace.id))
      .orderBy(stockLocation.name);
    const seeCosts = ctx.permissions.has('costs.view');
    const locations = await Promise.all(
      list.map(async ({ l, keeperName }) => {
        const [stock, rates, mins] = await Promise.all([placeStock({ locationId: l.id }), warehouseRates(l.id), db.select().from(stockMinimum).where(eq(stockMinimum.locationId, l.id))]);
        const have = (m: string, u: string) => stock.find((s) => s.material.toLowerCase() === m.toLowerCase() && s.unit === u)?.inStock ?? 0;
        return { ...l, keeperName, materials: stock.filter((s) => s.inStock > 0).length, low: mins.filter((m) => have(m.material, m.unit) < m.minimum).length, value: seeCosts ? r2(stock.reduce((s, x) => s + x.inStock * (rates.get(`${x.material.toLowerCase()}|${x.unit}`)?.rate ?? 0), 0)) : null };
      }),
    );
    return { locations };
  });

  app.post('/api/stock/locations', async (request, reply) => {
    const ctx = await requireMember(request);
    office(ctx);
    const b = locationBody.parse(request.body);
    if (b.keeperId) await firmMember(ctx, b.keeperId);
    if (b.branchId) await openBranch(ctx, b.branchId);
    const [row] = await db.insert(stockLocation).values({ ...b, workspaceId: ctx.workspace.id }).returning();
    return reply.code(201).send({ location: row });
  });

  app.patch<{ Params: { id: string } }>('/api/stock/locations/:id', async (request) => {
    const ctx = await requireMember(request);
    office(ctx);
    const l = await loadLocation(ctx, request.params.id, false);
    const b = locationBody.partial().extend({ closed: z.boolean().optional() }).parse(request.body);
    if (b.keeperId) await firmMember(ctx, b.keeperId);
    if (b.branchId) await openBranch(ctx, b.branchId);
    if (b.closed && (await placeStock({ locationId: l.id })).some((s) => s.inStock > 0.0005)) throw badRequest('Send or count out what is left before closing this warehouse.');
    const raw = request.body as Record<string, unknown>;
    const [row] = await db
      .update(stockLocation)
      .set({ name: b.name ?? l.name, address: 'address' in raw ? b.address : l.address, keeperId: 'keeperId' in raw ? b.keeperId : l.keeperId, branchId: b.branchId ?? l.branchId, closedAt: b.closed === undefined ? l.closedAt : b.closed ? now() : null })
      .where(eq(stockLocation.id, l.id))
      .returning();
    return { location: row };
  });

  app.get<{ Params: { id: string } }>('/api/stock/locations/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.view');
    const l = await loadLocation(ctx, request.params.id, false);
    const [stock, moves, rates, mins, orders] = await Promise.all([
      placeStock({ locationId: l.id }),
      placeMoves({ locationId: l.id }),
      warehouseRates(l.id),
      db.select().from(stockMinimum).where(eq(stockMinimum.locationId, l.id)),
      db.execute(sql`select id, number, vendor_name as "vendorName", expected_date::text as "expectedDate" from purchase_order where location_id = ${l.id} and status in ('sent', 'partly_received') order by expected_date nulls last`),
    ]);
    const seeCosts = ctx.permissions.has('costs.view');
    const rows = stock.map((s) => {
      const rate = rates.get(`${s.material.toLowerCase()}|${s.unit}`)?.rate ?? null;
      const minimum = mins.find((m) => m.material.toLowerCase() === s.material.toLowerCase() && m.unit === s.unit)?.minimum ?? null;
      return { ...s, minimum, low: minimum !== null && s.inStock < minimum, rate: seeCosts ? rate : null, value: seeCosts && rate !== null ? r2(rate * s.inStock) : null };
    });
    return { location: l, stock: rows, moves: moves.map((m) => ({ ...m, charge: seeCosts ? m.charge : null })), incoming: orders.rows };
  });

  /** Material used, sent to a site or another warehouse, a count correction, or stock already there. */
  app.post<{ Params: { id: string } }>('/api/stock/locations/:id/moves', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.edit');
    const l = await loadLocation(ctx, request.params.id);
    const b = moveBody.parse(request.body);
    const to = await destination(ctx, b, { locationId: l.id });
    if (b.charge != null && !ctx.permissions.has('costs.view')) b.charge = null;
    const move = await moveStock(ctx, { locationId: l.id, name: l.name }, to, { ...b, date: b.date ?? istToday() });
    return reply.code(201).send({ move, stock: await placeStock({ locationId: l.id }) });
  });

  app.put<{ Params: { id: string } }>('/api/stock/locations/:id/minimum', async (request) => {
    const ctx = await requireMember(request);
    office(ctx);
    const l = await loadLocation(ctx, request.params.id);
    const b = z.object({ material: z.string().trim().min(1).max(300), unit: z.string().trim().max(20), minimum: z.number().min(0).max(10_000_000).nullable() }).parse(request.body);
    await db.delete(stockMinimum).where(and(eq(stockMinimum.locationId, l.id), sql`lower(${stockMinimum.material}) = ${b.material.toLowerCase()}`, eq(stockMinimum.unit, b.unit)));
    if (b.minimum) await db.insert(stockMinimum).values({ workspaceId: ctx.workspace.id, locationId: l.id, material: b.material, unit: b.unit, minimum: b.minimum });
    return { ok: true };
  });

  /** Meet a material request from a warehouse: what is sent leaves it and reaches the site; the rest can still be ordered. */
  app.post<{ Params: { id: string } }>('/api/material-requests/:id/issue', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.edit');
    const id = z.uuid().safeParse(request.params.id);
    const [mr] = id.success ? await db.select().from(materialRequest).where(and(eq(materialRequest.id, id.data), eq(materialRequest.workspaceId, ctx.workspace.id))) : [];
    if (!mr) throw notFound('Material request');
    if (mr.status !== 'approved') throw badRequest('Approve the request before sending material for it.');
    const p = await loadProject(ctx, mr.projectId);
    const b = z.object({ locationId: z.uuid(), items: z.array(z.object({ index: z.number().int().min(0), material: z.string().trim().min(1).max(300), quantity: z.number().positive('Enter how much is sent.') })).min(1, 'Choose at least one item to send.').max(100) }).parse(request.body);
    const l = await loadLocation(ctx, b.locationId);
    const stock = await placeStock({ locationId: l.id });
    const items = mr.items.map((x) => ({ ...x }));
    const wanted = new Map<string, number>();
    for (const x of b.items) {
      const it = items[x.index];
      if (!it) throw badRequest('That item is not on the request.');
      const left = r2(it.quantity - (it.sent ?? 0));
      if (x.quantity > left + 0.0005) throw badRequest(`${it.description}: only ${left} ${it.unit} is still asked for.`);
      const key = x.material.toLowerCase();
      wanted.set(key, (wanted.get(key) ?? 0) + x.quantity);
      const have = stock.filter((s) => s.material.toLowerCase() === key && s.unit === it.unit).reduce((s, y) => s + y.inStock, 0);
      if (wanted.get(key)! > have + 0.0005) throw badRequest(`Only ${have} ${it.unit} of ${x.material} is in ${l.name}.`);
      it.sent = r2((it.sent ?? 0) + x.quantity);
    }
    const note = `Material request MR-${String(mr.number).padStart(4, '0')}`;
    for (const x of b.items) await moveStock(ctx, { locationId: l.id, name: l.name }, { projectId: p.id, name: p.name }, { kind: 'transfer_out', date: istToday(), material: x.material, unit: items[x.index]!.unit, quantity: x.quantity, note });
    const done = items.every((x) => (x.sent ?? 0) >= x.quantity - 0.0005);
    const [row] = await db.update(materialRequest).set({ items, status: done ? 'issued' : 'approved' }).where(eq(materialRequest.id, mr.id)).returning();
    await notify([mr.requestedBy], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'assigned', action: `sent material to ${p.name}`, recordType: 'project', recordLabel: `MR-${String(mr.number).padStart(4, '0')} ${p.name}`, link: `/app/projects/${p.id}/materials`, snippet: b.items.map((x) => `${x.quantity} ${items[x.index]!.unit} ${x.material}`).join(', ') });
    return { request: row };
  });
}

export const moveBody = z.object({
  kind: z.enum(['used', 'transfer_out', 'adjust', 'opening']),
  date: z.iso.date().refine((d) => d <= istToday(), 'The date cannot be in the future.').optional(),
  material: z.string().trim().min(1, 'Choose the material.').max(300),
  // The units a purchase order takes, so what runs short can be ordered.
  unit: z.enum(units.map((u) => u.key) as [string, ...string[]], 'Choose one of the units.').default('nos'),
  quantity: z.number().refine((n) => n !== 0, 'Enter the quantity.').refine((n) => Math.abs(n) <= 10_000_000, 'That is too much.'),
  otherProjectId: z.uuid().nullish(),
  otherLocationId: z.uuid().nullish(),
  charge: z.number().min(0).max(1_000_000_000).nullish(),
  note: z.string().trim().max(500).nullish(),
});

/** Where a transfer goes: a site the person can open, or a warehouse. */
export async function destination(ctx: WorkspaceContext, b: z.infer<typeof moveBody>, from: { projectId?: string; locationId?: string }) {
  if (b.kind !== 'transfer_out') return null;
  if (b.otherProjectId) {
    if (b.otherProjectId === from.projectId) throw badRequest('Choose another site.');
    // From a warehouse the office may send to any site; from a site, only to one the person works on.
    const [p] = from.locationId && ctx.permissions.has('costs.view') ? await db.select().from(project).where(and(eq(project.id, b.otherProjectId), eq(project.workspaceId, ctx.workspace.id))) : [await loadProject(ctx, b.otherProjectId)];
    if (!p) throw notFound('Project');
    return { projectId: p.id, name: p.name };
  }
  if (b.otherLocationId) {
    if (b.otherLocationId === from.locationId) throw badRequest('Choose another warehouse.');
    const l = await loadLocation(ctx, b.otherLocationId);
    return { locationId: l.id, name: l.name };
  }
  throw badRequest('Choose the site or warehouse it goes to.');
}
