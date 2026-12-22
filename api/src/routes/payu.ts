import formbody from '@fastify/formbody';
import { eq } from 'drizzle-orm';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { invoice, invoicePayment, projectPayment, workspace } from '../db/schema/index.js';
import { env } from '../env.js';
import { couponFor, quote, recordCharge } from '../lib/billing.js';
import { now } from '../lib/clock.js';
import { assertCan, requireMember } from '../lib/context.js';
import { badRequest, forbidden } from '../lib/errors.js';
import { notify } from '../lib/notify.js';
import { firmPayu, payuForm, payuVerify, platformPayu, type PayuAccount } from '../lib/payu.js';
import { ownerIds, logPurchase } from '../lib/purchase-log.js';
import { encrypt } from '../lib/secrets.js';
import { OWNER_ROLE_KEY } from '../access/default-roles.js';
import { recordInvoicePayment } from './invoices.js';
import { plans, type Plan } from '../lib/features.js';

const r2 = (n: number) => Math.round(n * 100) / 100;
const rupees = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const apiBase = () => (env.PUBLIC_API_URL ?? env.BETTER_AUTH_URL).replace(/\/$/, '');
const webBase = () => env.WEB_ORIGINS[0] ?? '';
const txnid = (prefix: string) => `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`.slice(0, 25);

/** The checkout form for what is due on a shared invoice, on the firm's own PayU account. */
export async function invoiceCheckout(inv: typeof invoice.$inferSelect, ws: typeof workspace.$inferSelect, balance: number) {
  const acct = firmPayu(ws);
  if (!acct) return null;
  return payuForm(acct, {
    txnid: txnid('INV'),
    amount: balance,
    productinfo: `${ws.legalName || ws.name} invoice ${inv.number ?? ''}`,
    firstname: inv.clientName,
    email: inv.clientEmail ?? '',
    phone: inv.clientPhone,
    udf1: 'invoice',
    udf2: inv.id,
    surl: `${apiBase()}/api/public/payu/return`,
    furl: `${apiBase()}/api/public/payu/return`,
  });
}

type Outcome = { ok: boolean; redirect: string };

/** One handler for PayU's browser return and its server-to-server webhook: check the hash, then record once. */
async function settlePayu(b: Record<string, string | undefined>, log: FastifyRequest['log']): Promise<Outcome> {
  const kind = b.udf1;
  const id = b.udf2 ?? '';
  if (!z.uuid().safeParse(id).success) return { ok: false, redirect: `${webBase()}/` };
  const success = b.status === 'success';
  const paymentId = b.mihpayid ?? b.txnid ?? '';
  const amount = r2(Number(b.amount ?? 0));

  if (kind === 'invoice') {
    const [row] = await db.select({ inv: invoice, w: workspace }).from(invoice).innerJoin(workspace, eq(workspace.id, invoice.workspaceId)).where(eq(invoice.id, id));
    if (!row) return { ok: false, redirect: `${webBase()}/` };
    const back = `${webBase()}/inv/${row.inv.shareToken}`;
    const acct = firmPayu(row.w);
    if (!acct || !payuVerify(acct, b)) {
      log.warn({ invoiceId: id }, 'PayU result with a bad hash');
      return { ok: false, redirect: `${back}?paid=failed` };
    }
    if (!success || !paymentId || amount <= 0) return { ok: false, redirect: `${back}?paid=failed` };
    // PayU can send the same payment by redirect and by webhook: record it once.
    const [seenI] = await db.select({ id: invoicePayment.id }).from(invoicePayment).where(eq(invoicePayment.gatewayPaymentId, paymentId));
    const [seenP] = await db.select({ id: projectPayment.id }).from(projectPayment).where(eq(projectPayment.reference, paymentId));
    if (!seenI && !seenP) {
      const inv = row.inv;
      const day = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
      await recordInvoicePayment(inv.workspaceId, null, inv, { amount: inv.projectId ? Math.round(amount) : amount, tds: 0, bankCharges: 0, receivedOn: day, mode: 'online', reference: paymentId, note: `PayU ${b.mode ?? ''}`.trim(), gatewayPaymentId: paymentId });
      await logPurchase(inv.workspaceId, 'invoice', inv.id, `Paid online: ${rupees(amount)} (PayU ${paymentId})`, null);
      await notify([inv.createdBy, ...(await ownerIds(inv.workspaceId))], { workspaceId: inv.workspaceId, actorId: null, kind: 'payment', action: `${inv.clientName} paid ${rupees(amount)} online`, recordType: 'invoice', recordLabel: `${inv.number} ${inv.clientName}`, link: `/app/invoices/${inv.id}`, snippet: `Invoice ${inv.number}` });
    }
    return { ok: true, redirect: `${back}?paid=1` };
  }

  if (kind === 'billing') {
    const back = `${webBase()}/app/settings/billing`;
    const acct = platformPayu();
    if (!acct || !payuVerify(acct, b)) {
      log.warn({ workspaceId: id }, 'PayU billing result with a bad hash');
      return { ok: false, redirect: `${back}?paid=failed` };
    }
    if (!success || !paymentId) return { ok: false, redirect: `${back}?paid=failed` };
    const [ws] = await db.select().from(workspace).where(eq(workspace.id, id));
    if (!ws) return { ok: false, redirect: back };
    const [plan, cycle, seats, coupon] = (b.udf3 ?? '').split(':');
    const c = cycle === 'yearly' ? 'yearly' : 'monthly';
    // A renewal starts where the paid period ends; a new or lapsed plan starts today.
    const start = ws.billingStatus === 'active' && ws.currentPeriodEnd && ws.currentPeriodEnd > now() ? ws.currentPeriodEnd : now();
    const end = new Date(start);
    if (c === 'yearly') end.setFullYear(end.getFullYear() + 1);
    else end.setMonth(end.getMonth() + 1);
    await recordCharge({ workspaceId: ws.id, plan: plan ?? 'standard', cycle: c, seats: Math.max(1, Number(seats) || 1), paymentId, amountPaise: Math.round(amount * 100), periodStart: start, periodEnd: end, coupon: coupon || null });
    return { ok: true, redirect: `${back}?paid=1` };
  }
  return { ok: false, redirect: `${webBase()}/` };
}

export async function payuRoutes(app: FastifyInstance) {
  /** The firm's own PayU account (owners). The salt is write-only: it is never sent back. */
  app.get('/api/payment-gateway/payu', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.view');
    return { key: ctx.workspace.payuKey, mode: ctx.workspace.payuMode, saltSet: Boolean(ctx.workspace.payuSalt) };
  });

  app.put('/api/payment-gateway/payu', async (request) => {
    const ctx = await requireMember(request);
    if (ctx.role.key !== OWNER_ROLE_KEY) throw forbidden('Only an owner can change online payment.');
    const b = z
      .object({ key: z.string().trim().max(40).nullable(), salt: z.string().trim().max(200).optional(), mode: z.enum(['live', 'test']).default('live') })
      .parse(request.body);
    if (b.key && !ctx.workspace.payuSalt && !b.salt) throw badRequest('Enter the salt from PayU too.');
    const set = b.key
      ? { payuKey: b.key, payuMode: b.mode, ...(b.salt ? { payuSalt: encrypt(b.salt) } : {}) }
      : { payuKey: null, payuSalt: null };
    await db.update(workspace).set(set).where(eq(workspace.id, ctx.workspace.id));
    return { key: b.key, mode: b.mode, saltSet: Boolean(b.key) };
  });

  /** ArchCRM's own billing: pay for a plan on PayU (one payment per month or year). */
  app.post('/api/billing/payu', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const acct: PayuAccount | null = platformPayu();
    if (!acct) throw badRequest('Online payment for ArchCRM is not set up yet.');
    const paid = plans.filter((p): p is Exclude<Plan, 'trial'> => p !== 'trial');
    const b = z.object({ plan: z.enum(paid as [Exclude<Plan, 'trial'>, ...Array<Exclude<Plan, 'trial'>>]), cycle: z.enum(['monthly', 'yearly']), seats: z.number().int().min(1).max(1000), coupon: z.string().max(40).nullish() }).parse(request.body);
    let c: Awaited<ReturnType<typeof couponFor>>;
    try {
      c = await couponFor(b.coupon);
    } catch (e) {
      throw badRequest((e as Error).message);
    }
    const q = quote(b.plan, b.cycle, b.seats, c?.percentOff ?? 0);
    return payuForm(acct, {
      txnid: txnid('ARC'),
      amount: q.total,
      productinfo: `ArchCRM ${b.plan} ${b.cycle} ${b.seats} seats`,
      firstname: ctx.user.name,
      email: ctx.user.email,
      phone: ctx.workspace.phone,
      udf1: 'billing',
      udf2: ctx.workspace.id,
      udf3: `${b.plan}:${b.cycle}:${b.seats}:${c?.code ?? ''}`,
      surl: `${apiBase()}/api/public/payu/return`,
      furl: `${apiBase()}/api/public/payu/return`,
    });
  });

  // PayU posts form fields, so these two routes read url-encoded bodies.
  await app.register(async (scoped) => {
    await scoped.register(formbody);
    scoped.post('/api/public/payu/return', async (request, reply) => {
      const out = await settlePayu((request.body ?? {}) as Record<string, string>, request.log);
      return reply.code(303).redirect(out.redirect);
    });
    scoped.post('/api/public/payu/webhook', async (request) => {
      const out = await settlePayu((request.body ?? {}) as Record<string, string>, request.log);
      return { ok: out.ok };
    });
  });
}

