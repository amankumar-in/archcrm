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

describe('custom fields', () => {
  it('a firm adds fields to leads; values are checked, required on create, kept on edit, and only owners manage fields', async () => {
    const { owner, member } = await firmWithMember(app, 'sales');
    const shape = (await call(app, owner, 'POST', '/api/custom-fields', { object: 'lead', label: 'Kitchen shape', type: 'select', options: [{ label: 'L-shape' }, { label: 'U-shape' }], required: true })).json().field;
    expect(shape.key).toBe('kitchen_shape');
    expect(shape.options.map((o: { key: string }) => o.key)).toEqual(['l_shape', 'u_shape']);
    const budget = (await call(app, owner, 'POST', '/api/custom-fields', { object: 'lead', label: 'Loan approved', type: 'checkbox' })).json().field;
    expect((await call(app, member, 'POST', '/api/custom-fields', { object: 'lead', label: 'X', type: 'text' })).statusCode).toBe(403);

    const missing = await call(app, owner, 'POST', '/api/leads', { name: 'Custom One', phone: '9844400001', source: 'walk_in' });
    expect(missing.statusCode).toBe(400);
    expect(missing.json().message).toContain('Kitchen shape');
    const bad = await call(app, owner, 'POST', '/api/leads', { name: 'Custom One', phone: '9844400001', source: 'walk_in', custom: { kitchen_shape: 'round' } });
    expect(bad.statusCode).toBe(400);
    const ok = await call(app, owner, 'POST', '/api/leads', { name: 'Custom One', phone: '9844400001', source: 'walk_in', custom: { kitchen_shape: 'u_shape' } });
    expect(ok.statusCode).toBe(201);
    const leadId = ok.json().lead.id;
    await call(app, owner, 'PATCH', `/api/leads/${leadId}`, { custom: { [budget.key]: true } });
    const got = (await call(app, owner, 'GET', `/api/leads/${leadId}`)).json().lead;
    expect(got.custom).toEqual({ kitchen_shape: 'u_shape', loan_approved: true });
    // A required field can't be cleared.
    expect((await call(app, owner, 'PATCH', `/api/leads/${leadId}`, { custom: { kitchen_shape: null } })).statusCode).toBe(400);
    // Archived fields leave the list but keep their values.
    await call(app, owner, 'DELETE', `/api/custom-fields/${budget.id}`);
    const list = (await call(app, owner, 'GET', '/api/custom-fields?object=lead')).json().fields;
    expect(list.map((f: { key: string }) => f.key)).toEqual(['kitchen_shape']);
  });
});

describe('stage rules', () => {
  it('a deal cannot enter a stage until its required fields are filled', async () => {
    const { owner } = await firmWithMember(app, 'designer');
    const field = (await call(app, owner, 'POST', '/api/custom-fields', { object: 'deal', label: 'Site measured on', type: 'date' })).json().field;
    const pipes = (await call(app, owner, 'GET', '/api/pipelines')).json().pipelines;
    const p = pipes[0];
    const stages = p.stages.map((s: { id: string; name: string; probability: number; kind: string; rottingDays: number | null }, i: number) => ({ id: s.id, name: s.name, probability: s.probability, kind: s.kind, rottingDays: s.rottingDays, requiredFields: i === 1 ? ['value', field.key] : [] }));
    const saved = await call(app, owner, 'PUT', `/api/pipelines/${p.id}`, { name: p.name, stages });
    expect(saved.statusCode).toBeLessThan(300);
    const deal = (await call(app, owner, 'POST', '/api/deals', { name: 'Rule deal', stageId: p.stages[0].id, contact: { name: 'Rule Client', phone: '9855500011', source: 'walk_in' } })).json().deal;
    const blocked = await call(app, owner, 'PATCH', `/api/deals/${deal.id}`, { stageId: p.stages[1].id });
    expect(blocked.statusCode).toBe(400);
    expect(blocked.json().message).toContain('Deal value');
    expect(blocked.json().message).toContain('Site measured on');
    const moved = await call(app, owner, 'PATCH', `/api/deals/${deal.id}`, { stageId: p.stages[1].id, value: 450000, custom: { [field.key]: '2026-12-20' } });
    expect(moved.statusCode).toBe(200);
  });
});
