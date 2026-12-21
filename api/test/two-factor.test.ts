import { createHmac } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { ORIGIN, freshApp, signUp } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

/** RFC 6238 TOTP (30 s, 6 digits, SHA-1) from a base32 secret, as an authenticator app computes it. */
function totp(secret: string, at = Date.now()) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const c of secret.replace(/=+$/, '').toUpperCase()) bits += alphabet.indexOf(c).toString(2).padStart(5, '0');
  const key = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 30_000)));
  const h = createHmac('sha1', key).update(counter).digest();
  const o = h[h.length - 1]! & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

describe('two-step sign-in', () => {
  it('turning it on asks for an authenticator code at the next sign-in', async () => {
    const client = await signUp(app, 'Two Step', 'two.step@example.com');
    const headers = { cookie: client.cookie, origin: ORIGIN };
    const enable = await app.inject({ method: 'POST', url: '/api/auth/two-factor/enable', headers, payload: { password: 'password123' } });
    expect(enable.statusCode).toBe(200);
    const { totpURI, backupCodes } = enable.json();
    expect(backupCodes.length).toBeGreaterThan(5);
    const secret = new URL(totpURI).searchParams.get('secret')!;
    const verify = await app.inject({ method: 'POST', url: '/api/auth/two-factor/verify-totp', headers, payload: { code: totp(secret) } });
    expect(verify.statusCode).toBe(200);
    const signIn = await app.inject({ method: 'POST', url: '/api/auth/sign-in/email', headers: { origin: ORIGIN }, payload: { email: 'two.step@example.com', password: 'password123' } });
    expect(signIn.json().twoFactorRedirect).toBe(true);
  });
});
