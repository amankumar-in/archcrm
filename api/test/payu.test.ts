import { createHash } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { env } from '../src/env.js';
import { payuForm, payuVerify } from '../src/lib/payu.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

const sha512 = (s: string) => createHash('sha512').update(s).digest('hex');
const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
const acct = { key: 'TESTKEY', salt: 'testsalt', mode: 'test' as const };

/** What PayU posts back for a form we made: the reverse hash over the same fields. */
function payuReply(salt: string, f: Record<string, string>, status = 'success', mihpayid = `P${Date.now()}`) {
  const hash = sha512([salt, status, '', '', '', '', '', f.udf5, f.udf4, f.udf3, f.udf2, f.udf1, f.email, f.firstname, f.productinfo, f.amount, f.txnid, f.key].join('|'));
  return { ...f, status, mihpayid, mode: 'UPI', hash };
}
const form = (b: Record<string, string>) => new URLSearchParams(b).toString();

describe('PayU', () => {
  let owner: Client;

  it('signs the checkout form and checks the reply both ways', () => {
    const f = payuForm(acct, { txnid: 'T1', amount: 1180, productinfo: 'Invoice 1', firstname: 'Mr. Rao', email: 'rao@example.com', udf1: 'invoice', udf2: 'x', surl: 's', furl: 'f' });
    expect(f.action).toBe('https://test.payu.in/_payment');
    expect(f.fields.amount).toBe('1180.00');
    expect(f.fields.hash).toBe(sha512('TESTKEY|T1|1180.00|Invoice 1|Mr. Rao|rao@example.com|invoice|x|||||||||testsalt'));
    expect(JSON.stringify(f)).not.toContain('testsalt');
    const reply = payuReply('testsalt', f.fields);
    expect(payuVerify(acct, reply)).toBe(true);
    expect(payuVerify(acct, { ...reply, amount: '1.00' })).toBe(false);
    expect(payuVerify(acct, { ...reply, status: 'failure' })).toBe(false);
  });

  it('lets a firm pay invoices into its own PayU account and records a paid invoice once', async () => {
    ({ owner } = await firmWithMember(app, 'designer'));
    const set = await call(app, owner, 'PUT', '/api/payment-gateway/payu', { key: 'FIRMKEY', salt: 'firmsalt', mode: 'test' });
    expect(set.statusCode).toBe(200);
    // The salt is never sent back to the app.
    const ws = (await call(app, owner, 'GET', '/api/workspace')).json().workspace;
    expect(ws.payuSalt).toBeUndefined();
    expect(ws.payuOn).toBe(true);
    expect(JSON.stringify((await call(app, owner, 'GET', '/api/payment-gateway/payu')).json())).not.toContain('firmsalt');

    const inv = (await call(app, owner, 'POST', '/api/invoices', {})).json().invoice;
    await call(app, owner, 'PUT', `/api/invoices/${inv.id}`, { clientName: 'Ms. Iyer', clientEmail: 'iyer@example.com', invoiceDate: today, items: [{ description: 'Design fee', quantity: 1, rate: 10000, gstRate: 0 }] });
    const issued = await call(app, owner, 'POST', `/api/invoices/${inv.id}/issue`, {});
    expect(issued.statusCode).toBe(200);
    const token = (await call(app, owner, 'POST', `/api/invoices/${inv.id}/share`, {})).json().token;
    expect((await app.inject({ method: 'GET', url: `/api/public/invoices/${token}` })).json().online).toBe(true);

    const pay = (await app.inject({ method: 'POST', url: `/api/public/invoices/${token}/pay` })).json();
    expect(pay.form.action).toBe('https://test.payu.in/_payment');
    expect(pay.form.fields).toMatchObject({ key: 'FIRMKEY', amount: '10000.00', udf1: 'invoice', udf2: inv.id });

    // A forged reply (wrong salt) records nothing.
    const forged = await app.inject({ method: 'POST', url: '/api/public/payu/return', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: form(payuReply('wrong', pay.form.fields)) });
    expect(forged.statusCode).toBe(303);
    expect(forged.headers.location).toContain('paid=failed');
    expect((await call(app, owner, 'GET', `/api/invoices/${inv.id}`)).json().paid).toBe(0);

    // The browser return and the webhook carry the same payment: it counts once.
    const ok = payuReply('firmsalt', pay.form.fields, 'success', 'PAYU123');
    const back = await app.inject({ method: 'POST', url: '/api/public/payu/return', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: form(ok) });
    expect(back.statusCode).toBe(303);
    expect(back.headers.location).toBe(`${env.WEB_ORIGINS[0]}/inv/${token}?paid=1`);
    const hook = await app.inject({ method: 'POST', url: '/api/public/payu/webhook', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: form(ok) });
    expect(hook.json()).toEqual({ ok: true });
    const d = (await call(app, owner, 'GET', `/api/invoices/${inv.id}`)).json();
    expect(d).toMatchObject({ paid: 10000, balance: 0 });
    expect(d.invoice.status).toBe('paid');
  });

  it('takes ArchCRM plan payments on the platform PayU account and extends the plan', async () => {
    const saved = { key: env.PAYU_KEY, salt: env.PAYU_SALT, mode: env.PAYU_MODE };
    Object.assign(env, { PAYU_KEY: 'ARCKEY', PAYU_SALT: 'arcsalt', PAYU_MODE: 'test' });
    try {
      const f = (await call(app, owner, 'POST', '/api/billing/payu', { plan: 'standard', cycle: 'monthly', seats: 2 })).json();
      expect(f.fields).toMatchObject({ key: 'ARCKEY', udf1: 'billing', udf3: 'standard:monthly:2:' });
      const res = await app.inject({ method: 'POST', url: '/api/public/payu/return', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: form(payuReply('arcsalt', f.fields, 'success', 'ARCPAY1')) });
      expect(res.headers.location).toContain('/app/settings/billing?paid=1');
      const b = (await call(app, owner, 'GET', '/api/billing')).json();
      expect(b).toMatchObject({ plan: 'standard', status: 'active', cycle: 'monthly', gateway: 'payu' });
      expect(b.invoices).toHaveLength(1);
      expect(new Date(b.currentPeriodEnd).getTime()).toBeGreaterThan(Date.now() + 27 * 86400000);
    } finally {
      Object.assign(env, { PAYU_KEY: saved.key, PAYU_SALT: saved.salt, PAYU_MODE: saved.mode });
    }
  });
});
