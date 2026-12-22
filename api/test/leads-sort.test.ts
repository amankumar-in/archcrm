import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { call, firmWithMember, freshApp } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

describe('Leads list sorting (click-through review [14])', () => {
  it('sorts budget bands by amount, not by their text', async () => {
    const { owner } = await firmWithMember(app, 'designer');
    for (const [name, budget, phone] of [['Small', '5_10l', '9876594601'], ['Big', '10_20l', '9876594602'], ['Huge', 'a1cr', '9876594603'], ['Tiny', 'u5l', '9876594604']] as const) {
      expect((await call(app, owner, 'POST', '/api/leads', { name, phone, source: 'website', budget })).statusCode).toBe(201);
    }
    const desc = (await call(app, owner, 'GET', '/api/leads?sort=budget_desc')).json().leads.map((l: { name: string }) => l.name);
    expect(desc).toEqual(['Huge', 'Big', 'Small', 'Tiny']);
    const asc = (await call(app, owner, 'GET', '/api/leads?sort=budget_asc')).json().leads.map((l: { name: string }) => l.name);
    expect(asc).toEqual(['Tiny', 'Small', 'Big', 'Huge']);
  });
});
