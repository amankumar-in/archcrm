import { createHash, timingSafeEqual } from 'node:crypto';
import { env } from '../env.js';
import { decrypt } from './secrets.js';

/**
 * PayU hosted checkout (PayU India): we post a signed form to PayU, the payer pays by UPI, card or net banking on
 * PayU's page, and PayU posts the result back to us, signed with the same salt. The salt never leaves the server.
 */

export type PayuAccount = { key: string; salt: string; mode: 'live' | 'test' };

export type PayuRequest = {
  txnid: string;
  amount: number;
  productinfo: string;
  firstname: string;
  email: string;
  phone?: string | null;
  /** udf1 says what is being paid (invoice or billing), udf2 which record, udf3 extra detail. */
  udf1?: string;
  udf2?: string;
  udf3?: string;
  udf4?: string;
  udf5?: string;
  surl: string;
  furl: string;
};

const sha512 = (s: string) => createHash('sha512').update(s).digest('hex');

export const payuAction = (mode: 'live' | 'test') => (mode === 'test' ? 'https://test.payu.in/_payment' : 'https://secure.payu.in/_payment');

/** ArchCRM's own PayU account, for firms paying for ArchCRM. */
export function platformPayu(): PayuAccount | null {
  if (!env.PAYU_KEY || !env.PAYU_SALT) return null;
  return { key: env.PAYU_KEY, salt: env.PAYU_SALT, mode: env.PAYU_MODE };
}

/** A firm's own PayU account, for its clients paying its invoices (the salt is kept encrypted). */
export function firmPayu(ws: { payuKey: string | null; payuSalt: string | null; payuMode: string }): PayuAccount | null {
  if (!ws.payuKey || !ws.payuSalt) return null;
  return { key: ws.payuKey, salt: decrypt(ws.payuSalt), mode: ws.payuMode === 'test' ? 'test' : 'live' };
}

/** Everything the browser posts to PayU, including the request hash. */
export function payuForm(acct: PayuAccount, r: PayuRequest): { action: string; fields: Record<string, string> } {
  const f = {
    key: acct.key,
    txnid: r.txnid,
    amount: r.amount.toFixed(2),
    productinfo: r.productinfo.replace(/\|/g, ' ').slice(0, 100),
    firstname: r.firstname.replace(/\|/g, ' ').slice(0, 60) || 'Customer',
    // PayU needs an e-mail; without the client's, the platform's sender address (from settings).
    email: r.email || (/<([^>]+)>/.exec(env.MAIL_FROM ?? '')?.[1] ?? env.MAIL_FROM ?? 'noreply@example.com'),
    udf1: r.udf1 ?? '',
    udf2: r.udf2 ?? '',
    udf3: r.udf3 ?? '',
    udf4: r.udf4 ?? '',
    udf5: r.udf5 ?? '',
  };
  // sha512(key|txnid|amount|productinfo|firstname|email|udf1|udf2|udf3|udf4|udf5||||||SALT)
  const hash = sha512([f.key, f.txnid, f.amount, f.productinfo, f.firstname, f.email, f.udf1, f.udf2, f.udf3, f.udf4, f.udf5, '', '', '', '', '', acct.salt].join('|'));
  return {
    action: payuAction(acct.mode),
    fields: { ...f, phone: (r.phone ?? '').replace(/\D/g, '').slice(-10) || '9999999999', surl: r.surl, furl: r.furl, hash },
  };
}

/**
 * Check what PayU posted back: sha512([additional_charges|]SALT|status||||||udf5|udf4|udf3|udf2|udf1|email|firstname|productinfo|amount|txnid|key).
 */
export function payuVerify(acct: PayuAccount, b: Record<string, string | undefined>): boolean {
  const parts = [acct.salt, b.status ?? '', '', '', '', '', '', b.udf5 ?? '', b.udf4 ?? '', b.udf3 ?? '', b.udf2 ?? '', b.udf1 ?? '', b.email ?? '', b.firstname ?? '', b.productinfo ?? '', b.amount ?? '', b.txnid ?? '', acct.key];
  if (b.additionalCharges || b.additional_charges) parts.unshift(b.additionalCharges ?? b.additional_charges ?? '');
  const expected = Buffer.from(sha512(parts.join('|')));
  const given = Buffer.from(String(b.hash ?? '').toLowerCase());
  return b.key === acct.key && expected.length === given.length && timingSafeEqual(expected, given);
}
