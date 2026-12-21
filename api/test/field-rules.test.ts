import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { evaluate } from '../src/lib/formula.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

describe('formula fields and dependent choices', () => {
  let owner: Client;

  it('works out arithmetic with brackets, and gives nothing when a field is empty or it divides by zero', () => {
    expect(evaluate('{area} * {rate}', { area: 1200, rate: 1500 })).toBe(1800000);
    expect(evaluate('({a} + {b}) / 2', { a: 3, b: 4 })).toBe(3.5);
    expect(evaluate('-{a} + 10', { a: 3 })).toBe(7);
    expect(evaluate('{a} * {b}', { a: 3 })).toBeNull();
    expect(evaluate('{a} / {b}', { a: 3, b: 0 })).toBeNull();
    expect(() => evaluate('{a} ; drop', { a: 1 })).toThrow();
  });

  it('keeps a formula field in step with the fields it uses, and refuses a formula on fields that aren’t numbers', async () => {
    ({ owner } = await firmWithMember(app, 'designer'));
    await call(app, owner, 'POST', '/api/custom-fields', { object: 'lead', label: 'Carpet area', type: 'number' });
    await call(app, owner, 'POST', '/api/custom-fields', { object: 'lead', label: 'Rate per sq ft', type: 'currency' });
    await call(app, owner, 'POST', '/api/custom-fields', { object: 'lead', label: 'Notes field', type: 'text' });
    expect((await call(app, owner, 'POST', '/api/custom-fields', { object: 'lead', label: 'Bad', type: 'formula', formula: '{notes_field} * 2' })).statusCode).toBe(400);
    expect((await call(app, owner, 'POST', '/api/custom-fields', { object: 'lead', label: 'Bad 2', type: 'formula', formula: '{carpet_area} *' })).statusCode).toBe(400);
    const f = await call(app, owner, 'POST', '/api/custom-fields', { object: 'lead', label: 'Estimate', type: 'formula', formula: '{carpet_area} * {rate_per_sq_ft}', formulaFormat: 'currency' });
    expect(f.statusCode).toBe(201);
    const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Formula Lead', phone: '9876590001', source: 'referral', custom: { carpet_area: 1200, rate_per_sq_ft: 1500, estimate: 1 } })).json().lead;
    expect(l.custom.estimate).toBe(1800000);
    const up = (await call(app, owner, 'PATCH', `/api/leads/${l.id}`, { custom: { carpet_area: 1000 } })).json().lead;
    expect(up.custom.estimate).toBe(1500000);
    const cleared = (await call(app, owner, 'PATCH', `/api/leads/${l.id}`, { custom: { rate_per_sq_ft: null } })).json().lead;
    expect(cleared.custom.estimate).toBeUndefined();
  });

  it('allows only the choices that fit the other field’s choice', async () => {
    const parent = (await call(app, owner, 'POST', '/api/custom-fields', { object: 'lead', label: 'Home type', type: 'select', options: [{ label: 'Flat' }, { label: 'Villa' }] })).json().field;
    expect((await call(app, owner, 'POST', '/api/custom-fields', { object: 'lead', label: 'Layout', type: 'select', options: [{ label: '2 BHK' }, { label: '3 BHK' }, { label: 'Duplex' }], dependsOn: { field: 'home_type', map: { mansion: ['duplex'] } } })).statusCode).toBe(400);
    const child = await call(app, owner, 'POST', '/api/custom-fields', { object: 'lead', label: 'Layout', type: 'select', options: [{ label: '2 BHK', key: '2_bhk' }, { label: '3 BHK', key: '3_bhk' }, { label: 'Duplex', key: 'duplex' }], dependsOn: { field: 'home_type', map: { flat: ['2_bhk', '3_bhk'], villa: ['duplex'] } } });
    expect(child.statusCode).toBe(201);
    expect(parent.options.map((o: { key: string }) => o.key)).toEqual(['flat', 'villa']);
    const bad = await call(app, owner, 'POST', '/api/leads', { name: 'Dep Lead', phone: '9876590002', source: 'referral', custom: { home_type: 'flat', layout: 'duplex' } });
    expect(bad.statusCode).toBe(400);
    expect(bad.json().message).toMatch(/doesn’t go with the Home type/);
    expect((await call(app, owner, 'POST', '/api/leads', { name: 'Dep Lead', phone: '9876590002', source: 'referral', custom: { home_type: 'villa', layout: 'duplex' } })).statusCode).toBe(201);
  });
});
