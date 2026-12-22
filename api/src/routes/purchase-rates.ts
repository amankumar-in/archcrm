// Vendor rate comparison (Zoho Inventory's item purchase history, a builder's rate register): for each material, what
// every vendor charged on purchase orders, the last and the lowest rate, so the next order goes to the right vendor.
import { and, asc, eq, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { contact, vendorRate } from '../db/schema/index.js';
import { now } from '../lib/clock.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { forbidden, notFound } from '../lib/errors.js';
import { allGstRates, units } from '../modules/quote-math.js';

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

const istToday = () => new Date(now().getTime() + 330 * 60_000).toISOString().slice(0, 10);
const text = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null);
const rateBody = z
  .object({
    description: z.string().trim().min(2, 'Name the material.').max(500),
    hsnSac: text(8),
    unit: z.enum(units.map((u) => u.key) as [string, ...string[]]),
    rate: z.number().positive('Enter the agreed rate.').max(100_000_000),
    gstRate: z.number().refine((v) => (allGstRates as readonly number[]).includes(v), 'Choose a valid GST rate.').default(18),
    minQty: z.number().positive().max(10_000_000).nullish().transform((v) => v ?? null),
    validFrom: z.iso.date().optional(),
    validTo: z.iso.date().nullish().transform((v) => v ?? null),
    note: text(300),
  })
  .refine((b) => !b.validTo || b.validTo >= (b.validFrom ?? istToday()), { path: ['validTo'], message: 'The end date is before the start.' });

interface Agreed { id: string; key: string; vendorId: string; vendorName: string; description: string; hsnSac: string | null; unit: string; rate: number; gstRate: number; minQty: number | null; validTo: string | null }

/** Rates agreed with vendors that hold today. */
async function agreedRates(ctx: WorkspaceContext, keys?: string[]) {
  const day = istToday();
  return (
    await db.execute(sql`
      select v.id, lower(regexp_replace(trim(v.description), '\\s+', ' ', 'g')) || '|' || v.unit as key, v.vendor_id as "vendorId", coalesce(c.company, c.name) as "vendorName", v.description, v.hsn_sac as "hsnSac", v.unit,
        v.rate::float as rate, v.gst_rate::float as "gstRate", v.min_qty::float as "minQty", v.valid_to::text as "validTo"
      from vendor_rate v join contact c on c.id = v.vendor_id
      where v.workspace_id = ${ctx.workspace.id} and v.valid_from <= ${day} and (v.valid_to is null or v.valid_to >= ${day})
        ${keys ? sql`and lower(regexp_replace(trim(v.description), '\\s+', ' ', 'g')) || '|' || v.unit in (${sql.join(keys.map((k) => sql`${k}`), sql`, `)})` : sql``}
      order by v.rate`)
  ).rows as unknown as Agreed[];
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
    // Agreed rates sit beside what was paid; a material with only an agreed rate is listed too.
    const agreed = (await agreedRates(ctx)).filter((a) => !q.q || a.description.toLowerCase().includes(q.q.toLowerCase()));
    const known = new Set(items.map((i) => i.key));
    const only = [...new Set(agreed.map((a) => a.key))].filter((k) => !known.has(k)).map((key) => { const a = agreed.find((x) => x.key === key)!; return { key, description: a.description, unit: a.unit, orders: 0, vendors: [], best: null, last: null, spread: null }; });
    return { items: [...items, ...only].map((i) => ({ ...i, agreed: agreed.filter((a) => a.key === i.key) })) };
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
    const agreed = await agreedRates(ctx, keys);
    const found = new Map<string, { best: unknown; last: unknown; vendors: number; agreed: Agreed[] }>(out.map((x) => [x.key, { best: x.best, last: x.last, vendors: x.vendors.length, agreed: [] }]));
    for (const a of agreed) {
      const x = found.get(a.key) ?? { best: null, last: null, vendors: 0, agreed: [] };
      x.agreed.push(a);
      found.set(a.key, x);
    }
    return { items: Object.fromEntries(found) };
  });

  // ---------- A vendor's rate card ----------
  const vendor = async (ctx: WorkspaceContext, id: string) => {
    assertCan(ctx, 'purchase.view');
    if (!ctx.permissions.has('costs.view')) throw forbidden('Rates are for people who can see cost prices.');
    const [c] = z.uuid().safeParse(id).success ? await db.select({ id: contact.id }).from(contact).where(and(eq(contact.id, id), eq(contact.workspaceId, ctx.workspace.id))) : [];
    if (!c) throw notFound('Vendor');
    return c;
  };

  app.get<{ Params: { id: string } }>('/api/vendors/:id/rates', async (request) => {
    const ctx = await requireMember(request);
    const v = await vendor(ctx, request.params.id);
    const day = istToday();
    const rows = await db.select().from(vendorRate).where(and(eq(vendorRate.workspaceId, ctx.workspace.id), eq(vendorRate.vendorId, v.id))).orderBy(asc(vendorRate.description), asc(vendorRate.minQty));
    return { rates: rows.map((r) => ({ ...r, state: r.validTo && r.validTo < day ? 'ended' : r.validFrom > day ? 'later' : 'current' })) };
  });

  /** Add rates, one or a pasted list. The same material again replaces its rate from the new start date; the old one stays on record, ended. */
  app.post<{ Params: { id: string } }>('/api/vendors/:id/rates', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.edit');
    const v = await vendor(ctx, request.params.id);
    const { rates } = z.object({ rates: z.array(rateBody).min(1, 'Add at least one rate.').max(1000) }).parse(request.body);
    await db.transaction(async (tx) => {
      for (const r of rates) {
        const from = r.validFrom ?? istToday();
        const same = and(eq(vendorRate.vendorId, v.id), eq(vendorRate.unit, r.unit), sql`lower(regexp_replace(trim(${vendorRate.description}), '\\s+', ' ', 'g')) = ${itemKey(r.description, '').slice(0, -1)}`, sql`${vendorRate.minQty} is not distinct from ${r.minQty}`);
        await tx.delete(vendorRate).where(and(same, sql`${vendorRate.validFrom} >= ${from}`, r.validTo ? sql`${vendorRate.validFrom} <= ${r.validTo}` : undefined));
        await tx.update(vendorRate).set({ validTo: sql`${from}::date - 1` }).where(and(same, sql`(${vendorRate.validTo} is null or ${vendorRate.validTo} >= ${from})`, sql`${vendorRate.validFrom} < ${from}`));
        await tx.insert(vendorRate).values({ ...r, validFrom: from, workspaceId: ctx.workspace.id, vendorId: v.id, createdBy: ctx.user.id });
      }
    });
    return reply.code(201).send({ added: rates.length });
  });

  app.put<{ Params: { id: string } }>('/api/vendor-rates/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.edit');
    const r = await one(ctx, request.params.id);
    const b = rateBody.parse(request.body);
    const [row] = await db.update(vendorRate).set({ ...b, validFrom: b.validFrom ?? r.validFrom }).where(eq(vendorRate.id, r.id)).returning();
    return { rate: row };
  });

  app.delete<{ Params: { id: string } }>('/api/vendor-rates/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.edit');
    await db.delete(vendorRate).where(eq(vendorRate.id, (await one(ctx, request.params.id)).id));
    return reply.code(204).send();
  });

  const one = async (ctx: WorkspaceContext, id: string) => {
    if (!ctx.permissions.has('costs.view')) throw forbidden('Rates are for people who can see cost prices.');
    const [r] = z.uuid().safeParse(id).success ? await db.select().from(vendorRate).where(and(eq(vendorRate.id, id), eq(vendorRate.workspaceId, ctx.workspace.id))) : [];
    if (!r) throw notFound('Rate');
    return r;
  };
}
