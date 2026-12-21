import { createHmac } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db, pool } from '../src/db/client.js';
import { saasCoupon } from '../src/db/schema/index.js';
import { env } from '../src/env.js';
import { setRazorpay } from '../src/lib/billing.js';
import { call, firmWithMember, freshApp } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

describe('our subscriptions', () => {
  it('new firms get a 14-day trial; checkout makes a Razorpay subscription; a signed charge activates the firm and issues a GST invoice', async () => {
    const { owner } = await firmWithMember(app, 'sales');
    const b = (await call(app, owner, 'GET', '/api/billing')).json();
    expect(b.status).toBe('trialing');
    expect(b.trialDaysLeft).toBe(14);
    expect(b.seatsUsed).toBe(2);

    await db.insert(saasCoupon).values({ code: 'LAUNCH20', percentOff: 20 });
    const q = (await call(app, owner, 'GET', '/api/billing/quote?plan=professional&cycle=yearly&seats=3&coupon=launch20')).json();
    // ₹1,499 × 3 seats × 12 months = ₹53,964; 20% off = ₹43,171; GST 18% = ₹7,771.
    expect(q.quote).toMatchObject({ gross: 53964, taxable: 43171, gst: 7771, total: 50942 });

    const calls: string[] = [];
    setRazorpay(async (path) => {
      calls.push(path);
      return path === '/plans' ? { id: 'plan_test' } : { id: 'sub_test', short_url: 'https://rzp.io/i/x' };
    });
    expect((await call(app, owner, 'POST', '/api/billing/checkout', { plan: 'professional', cycle: 'yearly', seats: 1 })).statusCode).toBe(400);
    const co = await call(app, owner, 'POST', '/api/billing/checkout', { plan: 'professional', cycle: 'yearly', seats: 3, coupon: 'LAUNCH20' });
    expect(co.statusCode).toBe(200);
    expect(co.json().subscriptionId).toBe('sub_test');
    expect(calls).toEqual(['/plans', '/subscriptions']);

    (env as Record<string, unknown>).BILLING_RAZORPAY_WEBHOOK_SECRET = 'whsec';
    const event = JSON.stringify({ event: 'subscription.charged', payload: { subscription: { entity: { id: 'sub_test', quantity: 3, current_start: 1798000000, current_end: 1829536000, notes: { workspaceId: owner.workspaceId, plan: 'professional', cycle: 'yearly', coupon: 'LAUNCH20' } } }, payment: { entity: { id: 'pay_1', amount: 5094200 } } } });
    const bad = await app.inject({ method: 'POST', url: '/api/billing/webhook', headers: { 'content-type': 'application/json', 'x-razorpay-signature': 'nope' }, payload: event });
    expect(bad.statusCode).toBe(401);
    const sig = createHmac('sha256', 'whsec').update(event).digest('hex');
    const ok = await app.inject({ method: 'POST', url: '/api/billing/webhook', headers: { 'content-type': 'application/json', 'x-razorpay-signature': sig }, payload: event });
    expect(ok.statusCode).toBe(200);
    // Razorpay retries: the same payment never makes a second invoice.
    await app.inject({ method: 'POST', url: '/api/billing/webhook', headers: { 'content-type': 'application/json', 'x-razorpay-signature': sig }, payload: event });
    const after = (await call(app, owner, 'GET', '/api/billing')).json();
    expect(after).toMatchObject({ status: 'active', plan: 'professional', cycle: 'yearly' });
    expect(after.invoices).toHaveLength(1);
    expect(after.invoices[0]).toMatchObject({ total: 50942, taxable: 43171.19, seats: 3 });
    expect(after.invoices[0].number).toMatch(/^ARC\/\d{4}-\d{2}\/0001$/);
  });

  it('an ended trial leaves the firm read-only when billing is enforced, but Plan and billing still works', async () => {
    const { owner } = await firmWithMember(app, 'designer');
    await pool.query(`update workspace set trial_ends_at = now() - interval '1 day' where id = $1`, [owner.workspaceId]);
    (env as Record<string, unknown>).BILLING_ENFORCED = 'true';
    try {
      const blocked = await call(app, owner, 'POST', '/api/leads', { name: 'After trial', phone: '9844400999', source: 'walk_in' });
      expect(blocked.statusCode).toBe(402);
      expect((await call(app, owner, 'GET', '/api/leads')).statusCode).toBe(200);
      expect((await call(app, owner, 'GET', '/api/billing')).json().blocked).toBe(true);
    } finally {
      (env as Record<string, unknown>).BILLING_ENFORCED = 'false';
    }
  });
});
