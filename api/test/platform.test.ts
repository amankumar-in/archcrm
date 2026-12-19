import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db, pool } from '../src/db/client.js';
import { platformAdmin } from '../src/db/schema/index.js';
import { hashPassword, verifyPassword } from '../src/lib/password.js';
import { call, firmWithMember, freshApp } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
  await db.insert(platformAdmin).values({ email: 'staff@archcrm.test', name: 'Staff', passwordHash: await hashPassword('correct horse battery') });
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

const login = (email: string, password: string) =>
  app.inject({ method: 'POST', url: '/api/platform/login', payload: { email, password } });

describe('platform admin', () => {
  it('hashes and verifies passwords', async () => {
    const h = await hashPassword('abc12345');
    expect(await verifyPassword('abc12345', h)).toBe(true);
    expect(await verifyPassword('abc12346', h)).toBe(false);
  });

  it('refuses CRM users and anonymous requests', async () => {
    const { owner } = await firmWithMember(app, 'sales');
    expect((await call(app, owner, 'GET', '/api/platform/overview')).statusCode).toBe(401);
    expect((await app.inject({ method: 'GET', url: '/api/platform/firms' })).statusCode).toBe(401);
  });

  it('logs in with the right password and lists firms and users', async () => {
    expect((await login('staff@archcrm.test', 'wrong')).statusCode).toBe(401);
    const res = await login('STAFF@archcrm.test', 'correct horse battery');
    expect(res.statusCode).toBe(200);
    const cookie = String(res.headers['set-cookie']).split(';')[0]!;
    const overview = await app.inject({ method: 'GET', url: '/api/platform/overview', headers: { cookie } });
    expect(overview.json()).toMatchObject({ firms: 1, users: 2 });
    const firms = await app.inject({ method: 'GET', url: '/api/platform/firms', headers: { cookie } });
    expect(firms.json().firms[0]).toMatchObject({ name: 'Rao Interiors', users: 2, owner: 'owner-sales@example.com' });
    const users = await app.inject({ method: 'GET', url: '/api/platform/users', headers: { cookie } });
    expect(users.json().users).toHaveLength(2);
    expect(users.json().users[0].firms).toBe('Rao Interiors');

    const out = await app.inject({ method: 'POST', url: '/api/platform/logout', headers: { cookie } });
    expect(out.statusCode).toBe(200);
    expect((await app.inject({ method: 'GET', url: '/api/platform/me', headers: { cookie } })).statusCode).toBe(401);
  });

  it('locks out after repeated failures', async () => {
    for (let i = 0; i < 5; i++) await login('locked@archcrm.test', 'nope');
    expect((await login('locked@archcrm.test', 'nope')).statusCode).toBe(429);
  });
});
