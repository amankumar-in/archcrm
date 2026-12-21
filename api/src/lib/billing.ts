import { createHmac, timingSafeEqual } from 'node:crypto';
import { and, eq, sql } from 'drizzle-orm';
import { db } from '../db/client.js';
import { membership, saasCoupon, saasInvoice, workspace } from '../db/schema/index.js';
import { env } from '../env.js';
import { now } from './clock.js';
import { planPrice, planSeats, plans, type Plan } from './features.js';

/**
 * Our own subscriptions (plan section 5: per-seat pricing, Razorpay subscriptions, GST invoices, coupons, trials,
 * dunning). Prices come from the pricing page. Razorpay calls go through `razorpay`, which tests replace.
 */

type Fetch = (path: string, body?: unknown) => Promise<Record<string, unknown>>;
let razorpay: Fetch = async (path, body) => {
  if (!env.BILLING_RAZORPAY_KEY_ID || !env.BILLING_RAZORPAY_KEY_SECRET) throw new Error('Online payment is not set up yet. Contact ArchCRM to subscribe.');
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { authorization: `Basic ${Buffer.from(`${env.BILLING_RAZORPAY_KEY_ID}:${env.BILLING_RAZORPAY_KEY_SECRET}`).toString('base64')}`, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15_000),
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) throw new Error(((json.error as { description?: string } | undefined)?.description) ?? `Razorpay answered ${res.status}`);
  return json;
};
export const setRazorpay = (f: Fetch) => {
  razorpay = f;
};

export const GST_RATE = 18;
export const billingConfigured = () => Boolean(env.BILLING_RAZORPAY_KEY_ID && env.BILLING_RAZORPAY_KEY_SECRET);

export async function seatsUsed(workspaceId: string) {
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(membership).where(and(eq(membership.workspaceId, workspaceId), eq(membership.status, 'active')));
  return r?.n ?? 0;
}

/** What a plan costs for a number of seats: per month, before and after GST, with a coupon if any. */
export function quote(plan: Exclude<Plan, 'trial'>, cycle: 'monthly' | 'yearly', seats: number, percentOff = 0) {
  const perSeatMonth = planPrice[plan][cycle];
  const months = cycle === 'yearly' ? 12 : 1;
  const gross = perSeatMonth * seats * months;
  const taxable = Math.round(gross * (1 - percentOff / 100));
  const gst = Math.round((taxable * GST_RATE) / 100);
  return { perSeatMonth, months, gross, discount: gross - taxable, taxable, gst, total: taxable + gst };
}

export async function couponFor(code: string | null | undefined) {
  if (!code) return null;
  const [c] = await db.select().from(saasCoupon).where(eq(saasCoupon.code, code.trim().toUpperCase()));
  if (!c) throw new Error('That code is not valid.');
  if (c.validUntil && c.validUntil < now()) throw new Error('That code has expired.');
  if (c.maxUses != null && c.uses >= c.maxUses) throw new Error('That code has been used up.');
  return c;
}

/**
 * Starts a Razorpay subscription for the firm: a Razorpay plan per (plan, cycle, coupon) at the per-seat price,
 * quantity = seats. Returns what Razorpay Checkout needs.
 */
export async function startSubscription(ws: typeof workspace.$inferSelect, input: { plan: Exclude<Plan, 'trial'>; cycle: 'monthly' | 'yearly'; seats: number; coupon?: string | null }) {
  const coupon = await couponFor(input.coupon);
  const q = quote(input.plan, input.cycle, 1, coupon?.percentOff ?? 0);
  const rpPlan = await razorpay('/plans', {
    period: input.cycle === 'yearly' ? 'yearly' : 'monthly',
    interval: 1,
    item: { name: `ArchCRM ${input.plan} (${input.cycle}) per seat`, amount: q.total * 100, currency: 'INR', description: 'Per seat, GST included' },
    notes: { plan: input.plan, cycle: input.cycle, coupon: coupon?.code ?? '' },
  });
  const sub = await razorpay('/subscriptions', {
    plan_id: rpPlan.id,
    quantity: input.seats,
    total_count: input.cycle === 'yearly' ? 10 : 120,
    customer_notify: 1,
    notes: { workspaceId: ws.id, plan: input.plan, cycle: input.cycle, seats: String(input.seats), coupon: coupon?.code ?? '' },
  });
  await db.update(workspace).set({ razorpaySubscriptionId: String(sub.id), billingCycle: input.cycle }).where(eq(workspace.id, ws.id));
  if (coupon) await db.update(saasCoupon).set({ uses: coupon.uses + 1 }).where(eq(saasCoupon.id, coupon.id));
  return { subscriptionId: String(sub.id), keyId: env.BILLING_RAZORPAY_KEY_ID ?? '', shortUrl: (sub.short_url as string | undefined) ?? null };
}

export function verifyWebhook(raw: string, signature: string | undefined) {
  if (!env.BILLING_RAZORPAY_WEBHOOK_SECRET || !signature) return false;
  const expected = createHmac('sha256', env.BILLING_RAZORPAY_WEBHOOK_SECRET).update(raw).digest('hex');
  return expected.length === signature.length && timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}

const fy = (d: Date) => {
  const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
  return `${y}-${String((y + 1) % 100).padStart(2, '0')}`;
};

/** A subscription charge: mark the firm active for the period and issue our GST invoice (once per payment). */
export async function recordCharge(event: { workspaceId: string; plan: string; cycle: 'monthly' | 'yearly'; seats: number; paymentId: string; amountPaise: number; periodStart: Date | null; periodEnd: Date | null; coupon?: string | null }) {
  const [ws] = await db.select().from(workspace).where(eq(workspace.id, event.workspaceId));
  if (!ws) return null;
  const plan = (plans as readonly string[]).includes(event.plan) ? event.plan : ws.plan;
  await db.update(workspace).set({ plan, seats: event.seats, billingStatus: 'active', billingCycle: event.cycle, currentPeriodEnd: event.periodEnd, pastDueSince: null }).where(eq(workspace.id, ws.id));
  const total = event.amountPaise / 100;
  const taxable = Math.round((total / (1 + GST_RATE / 100)) * 100) / 100;
  const tax = Math.round((total - taxable) * 100) / 100;
  const sameState = (ws.state ?? env.SELLER_STATE) === env.SELLER_STATE;
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('saas_invoice'))`);
    const series = `ARC/${fy(now())}/`;
    const [last] = (await tx.execute(sql`select coalesce(max(substring(number from '([0-9]+)$')::int), 0) as n from saas_invoice where number like ${`${series}%`}`)).rows as Array<{ n: number }>;
    const [row] = await tx
      .insert(saasInvoice)
      .values({
        workspaceId: ws.id,
        number: `${series}${String(Number(last?.n ?? 0) + 1).padStart(4, '0')}`,
        plan,
        cycle: event.cycle,
        seats: event.seats,
        buyerName: ws.legalName || ws.name,
        buyerGstin: ws.gstin,
        buyerState: ws.state,
        taxable,
        cgst: sameState ? Math.round((tax / 2) * 100) / 100 : 0,
        sgst: sameState ? Math.round((tax / 2) * 100) / 100 : 0,
        igst: sameState ? 0 : tax,
        total,
        couponCode: event.coupon || null,
        razorpayPaymentId: event.paymentId,
        periodStart: event.periodStart,
        periodEnd: event.periodEnd,
      })
      .onConflictDoNothing()
      .returning();
    return row ?? null;
  });
}

/** Where the firm stands: trial days left, whether it may still make changes, and seats used. */
export function standing(ws: typeof workspace.$inferSelect) {
  const t = now().getTime();
  const trialDaysLeft = ws.trialEndsAt ? Math.max(0, Math.ceil((ws.trialEndsAt.getTime() - t) / 86_400_000)) : null;
  const trialOver = ws.billingStatus === 'trialing' && ws.trialEndsAt != null && ws.trialEndsAt.getTime() < t;
  const longPastDue = ws.billingStatus === 'past_due' && ws.pastDueSince != null && t - ws.pastDueSince.getTime() > 7 * 86_400_000;
  const blocked = env.BILLING_ENFORCED === 'true' && (trialOver || longPastDue || ws.billingStatus === 'cancelled' || ws.billingStatus === 'expired');
  return { trialDaysLeft, trialOver, pastDue: ws.billingStatus === 'past_due', blocked, includedSeats: ws.seats ?? planSeats[(plans as readonly string[]).includes(ws.plan) ? (ws.plan as Plan) : 'trial'] };
}
