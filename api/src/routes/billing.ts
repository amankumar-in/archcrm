import { platformPayu } from '../lib/payu.js';
import { desc, eq } from 'drizzle-orm';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { saasInvoice, workspace } from '../db/schema/index.js';
import { billingConfigured, couponFor, quote, recordCharge, seatsUsed, standing, startSubscription, verifyWebhook } from '../lib/billing.js';
import { now } from '../lib/clock.js';
import { assertCan, requireMember } from '../lib/context.js';
import { badRequest } from '../lib/errors.js';
import { featuresOf, planPrice, plans, type Plan } from '../lib/features.js';

const paid = plans.filter((p): p is Exclude<Plan, 'trial'> => p !== 'trial');

/** Settings > Plan and billing, Razorpay checkout and its webhook (plan section 5: our SaaS billing). */
export async function billingRoutes(app: FastifyInstance) {
  // Razorpay signs the raw body, so keep it for the webhook.
  app.removeContentTypeParser('application/json');
  app.addContentTypeParser('application/json', { parseAs: 'string', bodyLimit: 1024 * 1024 }, (request, body, done) => {
    (request as FastifyRequest & { rawBody?: string }).rawBody = body as string;
    if (!body) return done(null, undefined);
    try {
      done(null, JSON.parse(body as string));
    } catch {
      done(null, undefined);
    }
  });

  app.get('/api/billing', async (request) => {
    const ctx = await requireMember(request);
    const ws = ctx.workspace;
    const invoices = ctx.permissions.has('settings.workspace') ? await db.select().from(saasInvoice).where(eq(saasInvoice.workspaceId, ws.id)).orderBy(desc(saasInvoice.createdAt)).limit(50) : [];
    return {
      plan: ws.plan,
      status: ws.billingStatus,
      cycle: ws.billingCycle,
      currentPeriodEnd: ws.currentPeriodEnd,
      trialEndsAt: ws.trialEndsAt,
      seatsUsed: await seatsUsed(ws.id),
      ...standing(ws),
      features: featuresOf(ws),
      prices: planPrice,
      online: billingConfigured() || Boolean(platformPayu()),
      gateway: platformPayu() ? 'payu' : billingConfigured() ? 'razorpay' : null,
      invoices,
    };
  });

  /** The price for a choice, before paying (the plan picker shows it live). */
  app.get('/api/billing/quote', async (request) => {
    await requireMember(request);
    const q = z.object({ plan: z.enum(paid), cycle: z.enum(['monthly', 'yearly']), seats: z.coerce.number().int().min(1).max(1000), coupon: z.string().max(40).optional() }).parse(request.query);
    let percentOff = 0;
    if (q.coupon) {
      try {
        percentOff = (await couponFor(q.coupon))?.percentOff ?? 0;
      } catch (e) {
        throw badRequest((e as Error).message);
      }
    }
    return { quote: quote(q.plan, q.cycle, q.seats, percentOff), percentOff };
  });

  app.post('/api/billing/checkout', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const b = z.object({ plan: z.enum(paid), cycle: z.enum(['monthly', 'yearly']), seats: z.number().int().min(1).max(1000), coupon: z.string().max(40).nullish() }).parse(request.body);
    const used = await seatsUsed(ctx.workspace.id);
    if (b.seats < used) throw badRequest(`Your organization has ${used} active people. Choose at least ${used} seats, or deactivate someone first.`);
    try {
      return await startSubscription(ctx.workspace, b);
    } catch (e) {
      throw badRequest((e as Error).message);
    }
  });

  /** Razorpay's subscription events: charged → active with our GST invoice; failed or halted → past due; cancelled. */
  app.post('/api/billing/webhook', async (request, reply) => {
    const raw = (request as FastifyRequest & { rawBody?: string }).rawBody ?? '';
    if (!verifyWebhook(raw, request.headers['x-razorpay-signature'] as string | undefined)) return reply.code(401).send({ message: 'Bad signature.' });
    const body = request.body as { event?: string; payload?: Record<string, { entity?: Record<string, unknown> }> };
    const sub = body.payload?.subscription?.entity ?? {};
    const payment = body.payload?.payment?.entity ?? {};
    const notes = (sub.notes ?? {}) as Record<string, string>;
    const workspaceId = notes.workspaceId;
    if (!workspaceId || !z.uuid().safeParse(workspaceId).success) return { ok: true };
    const at = (s: unknown) => (typeof s === 'number' ? new Date(s * 1000) : null);
    switch (body.event) {
      case 'subscription.charged':
        await recordCharge({ workspaceId, plan: notes.plan ?? 'standard', cycle: notes.cycle === 'yearly' ? 'yearly' : 'monthly', seats: Number(sub.quantity ?? notes.seats ?? 1), paymentId: String(payment.id ?? ''), amountPaise: Number(payment.amount ?? 0), periodStart: at(sub.current_start), periodEnd: at(sub.current_end), coupon: notes.coupon });
        break;
      case 'subscription.pending':
      case 'subscription.halted':
      case 'payment.failed':
        await db.update(workspace).set({ billingStatus: 'past_due', pastDueSince: now() }).where(eq(workspace.id, workspaceId));
        break;
      case 'subscription.cancelled':
      case 'subscription.completed':
        await db.update(workspace).set({ billingStatus: 'cancelled' }).where(eq(workspace.id, workspaceId));
        break;
    }
    return { ok: true };
  });
}
