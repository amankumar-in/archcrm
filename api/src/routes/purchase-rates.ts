// Vendor rate comparison (Zoho Inventory's item purchase history, a builder's rate register): for each material, what
// every vendor charged on purchase orders, the last and the lowest rate, so the next order goes to the right vendor.
import { sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { forbidden } from '../lib/errors.js';

/** The same material written a little differently ("Plywood 18mm  BWP" and "plywood 18mm bwp") is one item. */
export const itemKey = (description: string, unit: string) => `${description.trim().toLowerCase().replace(/\s+/g, ' ')}|${unit}`;

interface Line { key: string; description: string; unit: string; vendor_id: string | null; vendor_name: string; rate: number; order_date: string; order_id: string; number: number | null }

/** Every priced line on orders that went to the vendor (not drafts or cancelled), newest first. Rates are after discount. */
async function lines(ctx: WorkspaceContext, filter: { q?: string; keys?: string[]; excludeOrderId?: string; days: number }) {
  return (
    await db.execute(sql`
      select lower(regexp_replace(trim(i.description), '\\s+', ' ', 'g')) || '|' || i.unit as key, i.description, i.unit,
        o.vendor_id, o.vendor_name, round(i.rate * (1 - i.discount_percent / 100), 2)::float as rate, o.order_date::text as order_date, o.id as order_id, o.number
      from purchase_order_item i join purchase_order o on o.id = i.order_id
      where o.workspace_id = ${ctx.workspace.id} and o.status not in ('draft', 'cancelled') and i.rate > 0 and not i.rate_estimated
        and o.order_date >= (now() at time zone 'Asia/Kolkata')::date - ${filter.days}::int
        ${filter.q ? sql`and i.description ilike ${`%${filter.q.replace(/[%_\\]/g, '\\$&')}%`}` : sql``}
        ${filter.keys ? sql`and lower(regexp_replace(trim(i.description), '\\s+', ' ', 'g')) || '|' || i.unit in (${sql.join(filter.keys.map((k) => sql`${k}`), sql`, `)})` : sql``}
        ${filter.excludeOrderId ? sql`and o.id <> ${filter.excludeOrderId}` : sql``}
      order by o.order_date desc, o.created_at desc
      limit 5000`)
  ).rows as unknown as Line[];
}

/** Per item: each vendor's last and lowest rate, and the best and last across vendors. */
function compare(rows: Line[]) {
  const items = new Map<string, { key: string; description: string; unit: string; orders: number; vendors: Map<string, { vendorId: string | null; vendorName: string; lastRate: number; lastDate: string; lastOrderId: string; lastOrderNumber: number | null; lowestRate: number; orders: number }> }>();
  for (const r of rows) {
    const it = items.get(r.key) ?? { key: r.key, description: r.description, unit: r.unit, orders: 0, vendors: new Map() };
    it.orders++;
    const vk = r.vendor_id ?? r.vendor_name.toLowerCase();
    const v = it.vendors.get(vk);
    // Rows come newest first, so the first one seen for a vendor is its last rate.
    if (!v) it.vendors.set(vk, { vendorId: r.vendor_id, vendorName: r.vendor_name, lastRate: r.rate, lastDate: r.order_date, lastOrderId: r.order_id, lastOrderNumber: r.number, lowestRate: r.rate, orders: 1 });
    else {
      v.orders++;
      v.lowestRate = Math.min(v.lowestRate, r.rate);
    }
    items.set(r.key, it);
  }
  return [...items.values()].map((it) => {
    const vendors = [...it.vendors.values()].sort((a, b) => a.lastRate - b.lastRate);
    const latest = [...it.vendors.values()].sort((a, b) => b.lastDate.localeCompare(a.lastDate))[0]!;
    const hi = Math.max(...vendors.map((v) => v.lastRate));
    const lo = vendors[0]!.lastRate;
    return {
      key: it.key,
      description: it.description,
      unit: it.unit,
      orders: it.orders,
      vendors,
      best: { vendorName: vendors[0]!.vendorName, rate: lo, date: vendors[0]!.lastDate },
      last: { vendorName: latest.vendorName, rate: latest.lastRate, date: latest.lastDate },
      // How much dearer the dearest vendor's last rate is than the cheapest's.
      spread: vendors.length > 1 && lo > 0 ? Math.round(((hi - lo) / lo) * 1000) / 10 : null,
    };
  });
}

export async function purchaseRateRoutes(app: FastifyInstance) {
  app.get('/api/purchase/rates', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.view');
    if (!ctx.permissions.has('costs.view')) throw forbidden('Rates are for people who can see cost prices.');
    const q = z.object({ q: z.string().trim().max(100).optional(), days: z.coerce.number().int().min(7).max(3650).default(365) }).parse(request.query);
    const items = compare(await lines(ctx, { q: q.q, days: q.days })).sort((a, b) => b.orders - a.orders).slice(0, 300);
    return { items };
  });

  /** For the lines of an order being written: what each item last cost and the lowest rate from any vendor. */
  app.post('/api/purchase/rates/lookup', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.view');
    if (!ctx.permissions.has('costs.view')) return { items: {} };
    const b = z.object({ items: z.array(z.object({ description: z.string().max(500), unit: z.string().max(20) })).max(200), excludeOrderId: z.uuid().optional() }).parse(request.body);
    const keys = [...new Set(b.items.filter((i) => i.description.trim().length >= 3).map((i) => itemKey(i.description, i.unit)))];
    if (!keys.length) return { items: {} };
    const out = compare(await lines(ctx, { keys, excludeOrderId: b.excludeOrderId, days: 730 }));
    return { items: Object.fromEntries(out.map((x) => [x.key, { best: x.best, last: x.last, vendors: x.vendors.length }])) };
  });
}
