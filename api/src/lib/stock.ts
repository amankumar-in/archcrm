// Stock in one place: material on a site (project) or in the firm's warehouse. Deliveries on purchase orders come in
// where the order is delivered; everything else is a movement. Sites and warehouses share the same moves, so a transfer
// always leaves one place and reaches the other.
import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import { db } from '../db/client.js';
import { membership, role, siteStockMove, stockLocation, user } from '../db/schema/index.js';
import type { WorkspaceContext } from './context.js';
import { badRequest, notFound } from './errors.js';
import { notify } from './notify.js';
import { ownerIds } from './purchase-log.js';

export type Place = { projectId: string; locationId?: undefined } | { locationId: string; projectId?: undefined };
export interface StockRow { material: string; unit: string; received: number; movedIn: number; used: number; movedOut: number; inStock: number }

const r2 = (n: number) => Math.round(n * 100) / 100;
const atOrder = (p: Place) => (p.projectId ? sql`o.project_id = ${p.projectId} and o.location_id is null` : sql`o.location_id = ${p.locationId}`);
const atMove = (p: Place) => (p.projectId ? sql`project_id = ${p.projectId}` : sql`location_id = ${p.locationId}`);

/** What a place holds: delivered on purchase orders (accepted quantity), plus moves in, less material used or sent away. */
export async function placeStock(place: Place): Promise<StockRow[]> {
  // The same material typed with other capitals is one line.
  const rows = await db.execute(sql`
    with received as (
      select min(i.description) as material, i.unit, sum((l->>'quantity')::numeric) as qty
      from purchase_receipt r
      join purchase_order o on o.id = r.order_id
      cross join lateral jsonb_array_elements(r.lines) l
      join purchase_order_item i on i.id = (l->>'itemId')::uuid
      where ${atOrder(place)} and o.status <> 'cancelled'
      group by lower(i.description), i.unit
    ), moved as (
      select min(material) as material, unit, sum(quantity) filter (where quantity > 0) as qin, -sum(quantity) filter (where kind = 'used') as used, -sum(quantity) filter (where quantity < 0 and kind <> 'used') as qout
      from site_stock_move where ${atMove(place)} group by lower(material), unit
    )
    select coalesce(r.material, m.material) as material, coalesce(r.unit, m.unit) as unit,
      coalesce(r.qty, 0)::float as received, coalesce(m.qin, 0)::float as "movedIn", coalesce(m.used, 0)::float as used, coalesce(m.qout, 0)::float as "movedOut",
      (coalesce(r.qty, 0) + coalesce(m.qin, 0) - coalesce(m.used, 0) - coalesce(m.qout, 0))::float as "inStock"
    from received r full join moved m on lower(m.material) = lower(r.material) and m.unit = r.unit
    order by 1`);
  return rows.rows as unknown as StockRow[];
}

export async function loadLocation(ctx: WorkspaceContext, id: string, open = true) {
  const [l] = /^[0-9a-f-]{36}$/i.test(id) ? await db.select().from(stockLocation).where(and(eq(stockLocation.id, id), eq(stockLocation.workspaceId, ctx.workspace.id))) : [];
  if (!l) throw notFound('Warehouse');
  if (open && l.closedAt) throw badRequest(`${l.name} is closed. Reopen it first.`);
  return l;
}

/** What each material in a warehouse last cost, before GST, and whether that order was already charged to a project. */
export async function warehouseRates(locationId: string) {
  const rows = (
    await db.execute(sql`
      select distinct on (lower(i.description), i.unit) lower(i.description) as material, i.unit, (i.rate * (1 - i.discount_percent / 100))::float as rate, o.project_id is not null as charged
      from purchase_receipt r join purchase_order o on o.id = r.order_id
      cross join lateral jsonb_array_elements(r.lines) l
      join purchase_order_item i on i.id = (l->>'itemId')::uuid
      where o.location_id = ${locationId} and o.status <> 'cancelled' and (l->>'quantity')::numeric > 0
      order by lower(i.description), i.unit, r.received_on desc, r.created_at desc`)
  ).rows as Array<{ material: string; unit: string; rate: number; charged: boolean }>;
  return new Map(rows.map((r) => [`${r.material}|${r.unit}`, r]));
}

/** Cost that moves with a transfer: warehouse stock bought for no project is charged to the site it reaches, and what comes back is taken off again. */
async function transferCharge(from: Place, to: Place, material: string, unit: string, qty: number) {
  if (from.locationId && to.projectId) {
    const r = (await warehouseRates(from.locationId)).get(`${material.toLowerCase()}|${unit}`);
    return r && !r.charged ? r2(r.rate * qty) : 0;
  }
  if (from.projectId && to.locationId) {
    const [r] = (await db.execute(sql`select sum(charge)::float as charge, sum(quantity)::float as qty from site_stock_move where project_id = ${from.projectId} and lower(material) = ${material.toLowerCase()} and unit = ${unit} and location_id is null and other_location_id is not null`)).rows as Array<{ charge: number | null; qty: number | null }>;
    return r?.charge && r.qty && r.qty > 0 ? r2(Math.min(r.charge, (r.charge / r.qty) * qty)) : 0;
  }
  return 0;
}

export interface MoveInput {
  kind: 'used' | 'transfer_out' | 'adjust' | 'opening';
  date: string;
  material: string;
  unit: string;
  quantity: number;
  note?: string | null;
  /** What the site is charged, when the person who sends it knows better than the last order's rate. */
  charge?: number | null;
}

/** Record material used, sent to another place, counted again or already there. A transfer also reaches the other place. */
export async function moveStock(ctx: WorkspaceContext, from: Place & { name: string }, to: (Place & { name: string }) | null, b: MoveInput) {
  // Used and sent away take stock out; a count correction can go either way; opening stock comes in.
  const signed = b.kind === 'used' || b.kind === 'transfer_out' ? -Math.abs(b.quantity) : b.kind === 'opening' ? Math.abs(b.quantity) : b.quantity;
  const charge = b.kind === 'transfer_out' && to ? (b.charge ?? (await transferCharge(from, to, b.material, b.unit, Math.abs(b.quantity)))) : 0;
  const row = await db.transaction(async (tx) => {
    // One movement at a time per place, so two people cannot both take the last sheet.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`stock:${from.projectId ?? from.locationId}`}))`);
    if (signed < 0) {
      const have = (await placeStock(from)).find((s) => s.material.toLowerCase() === b.material.toLowerCase() && s.unit === b.unit)?.inStock ?? 0;
      if (have + signed < -0.0005) throw badRequest(`Only ${have} ${b.unit} of ${b.material} is ${from.projectId ? 'on this site' : `in ${from.name}`}.`);
    }
    const base = { workspaceId: ctx.workspace.id, date: b.date, material: b.material, unit: b.unit, note: b.note ?? null, createdBy: ctx.user.id };
    const [made] = await tx
      .insert(siteStockMove)
      .values({ ...base, projectId: from.projectId ?? null, locationId: from.locationId ?? null, quantity: signed, kind: b.kind, otherProjectId: to?.projectId ?? null, otherLocationId: to?.locationId ?? null, charge: from.projectId && to?.locationId ? -charge : 0 })
      .returning();
    if (b.kind === 'transfer_out' && to)
      await tx.insert(siteStockMove).values({ ...base, projectId: to.projectId ?? null, locationId: to.locationId ?? null, quantity: Math.abs(b.quantity), kind: 'transfer_in', otherProjectId: from.projectId ?? null, otherLocationId: from.locationId ?? null, charge: from.locationId && to.projectId ? charge : 0 });
    return made!;
  });
  if (from.locationId && signed < 0) await warnLow(ctx, from.locationId, from.name, b.material, b.unit, signed);
  return row;
}

/** Tell the owners and the keeper once, when a move takes a material below its minimum. */
async function warnLow(ctx: WorkspaceContext, locationId: string, name: string, material: string, unit: string, change: number) {
  const [min] = (await db.execute(sql`select minimum::float as minimum from stock_minimum where location_id = ${locationId} and lower(material) = ${material.toLowerCase()} and unit = ${unit}`)).rows as Array<{ minimum: number }>;
  if (!min) return;
  const left = (await placeStock({ locationId })).find((s) => s.material.toLowerCase() === material.toLowerCase() && s.unit === unit)?.inStock ?? 0;
  if (left >= min.minimum || left - change < min.minimum) return;
  const [loc] = await db.select({ keeperId: stockLocation.keeperId }).from(stockLocation).where(eq(stockLocation.id, locationId));
  await notify([...(await ownerIds(ctx.workspace.id)), loc?.keeperId], { workspaceId: ctx.workspace.id, actorId: null, kind: 'assigned', action: `${material} is running low: ${left} ${unit} left in ${name}`, recordType: 'stock', recordLabel: material, link: `/app/purchase/stock?place=${locationId}`, snippet: `Minimum ${min.minimum} ${unit}` });
}

/** The latest movements of a place, with who recorded them and the other end of a transfer. */
export async function placeMoves(place: Place, limit = 200) {
  const rows = await db
    .select({ m: siteStockMove, byName: user.name, otherName: sql<string | null>`coalesce((select name from project where id = ${siteStockMove.otherProjectId}), (select name from stock_location where id = ${siteStockMove.otherLocationId}))` })
    .from(siteStockMove)
    .leftJoin(user, eq(user.id, siteStockMove.createdBy))
    .where(place.projectId ? eq(siteStockMove.projectId, place.projectId) : eq(siteStockMove.locationId, place.locationId!))
    .orderBy(desc(siteStockMove.date), desc(siteStockMove.createdAt))
    .limit(limit);
  return rows.map((x) => ({ ...x.m, byName: x.byName, otherName: x.otherName }));
}

export const openLocations = (workspaceId: string) => db.select().from(stockLocation).where(and(eq(stockLocation.workspaceId, workspaceId), isNull(stockLocation.closedAt))).orderBy(stockLocation.name);

/** People in the firm, for a warehouse's keeper or a cash advance. */
export async function firmMember(ctx: WorkspaceContext, userId: string) {
  const [m] = await db.select({ id: user.id, name: user.name }).from(membership).innerJoin(user, eq(user.id, membership.userId)).where(and(eq(membership.workspaceId, ctx.workspace.id), eq(membership.userId, userId)));
  if (!m) throw badRequest('That person is not in this organization.');
  return m;
}

/** Everyone who can see money and change purchases: they decide on expenses. */
export async function moneyPeople(workspaceId: string) {
  const rows = await db.select({ id: membership.userId, key: role.key, permissions: role.permissions }).from(membership).innerJoin(role, eq(role.id, membership.roleId)).where(eq(membership.workspaceId, workspaceId));
  return rows.filter((r) => r.key === 'owner' || ((r.permissions as string[]).includes('costs.view') && (r.permissions as string[]).includes('purchase.edit'))).map((r) => r.id);
}
