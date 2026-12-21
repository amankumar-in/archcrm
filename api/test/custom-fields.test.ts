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

describe('teams', () => {
  it('a role with team access sees teammates’ leads but not others’', async () => {
    const { owner, member } = await firmWithMember(app, 'accounts');
    // Give the member's role team access.
    const roles = (await call(app, owner, 'GET', '/api/roles')).json().roles as Array<{ id: string; key: string; name: string; permissions: string[] }>;
    const r = roles.find((x) => x.key === 'accounts')!;
    const upd = await call(app, owner, 'PATCH', `/api/roles/${r.id}`, { name: r.name, permissions: [...new Set([...r.permissions, 'leads.view'])], recordAccess: 'team' });
    expect(upd.statusCode).toBeLessThan(300);
    const me = (await call(app, member, 'GET', '/api/me')).json();
    const memberId = me.user?.id ?? me.id;
    const ownerMe = (await call(app, owner, 'GET', '/api/me')).json();
    const ownerId = ownerMe.user?.id ?? ownerMe.id;
    const lead = (await call(app, owner, 'POST', '/api/leads', { name: 'Team Lead Visible', phone: '9866600001', source: 'walk_in', ownerId })).json().lead;
    const before = (await call(app, member, 'GET', '/api/leads?status=all')).json().leads.map((l: { id: string }) => l.id);
    expect(before).not.toContain(lead.id);
    const made = await call(app, owner, 'POST', '/api/teams', { name: 'Pune sales', members: [ownerId, memberId] });
    expect(made.statusCode).toBe(201);
    const after = (await call(app, member, 'GET', '/api/leads?status=all')).json().leads.map((l: { id: string }) => l.id);
    expect(after).toContain(lead.id);
  });
});

describe('form builder', () => {
  it('a website form asks extra questions on steps, checks required answers only when shown, and files answers on the lead', async () => {
    const { owner } = await firmWithMember(app, 'site_supervisor');
    const shape = (await call(app, owner, 'POST', '/api/custom-fields', { object: 'lead', label: 'Kitchen shape', type: 'select', options: [{ label: 'L-shape' }, { label: 'U-shape' }] })).json().field;
    const src = (await call(app, owner, 'POST', '/api/lead-sources', { kind: 'website_form' })).json().source;
    const saved = await call(app, owner, 'PATCH', `/api/lead-sources/${src.id}`, {
      form: {
        questions: [
          { id: 'kitchen', source: 'question', label: 'Is the kitchen part of the work?', type: 'checkbox', required: true, step: 2 },
          { id: 'shape', source: 'custom', key: shape.key, label: 'Kitchen shape', type: 'select', required: true, step: 2, showIf: { id: 'kitchen', value: 'yes' } },
          { id: 'possession', source: 'question', label: 'When do you get possession?', type: 'text', step: 2 },
        ],
        stepTitles: ['About your home'],
      },
    });
    expect(saved.statusCode).toBe(200);
    const form = (await app.inject({ method: 'GET', url: `/api/capture/forms/${src.token}` })).json().form;
    expect(form.questions.map((q: { id: string }) => q.id)).toEqual(['kitchen', 'shape', 'possession']);
    expect(form.questions[1].options).toEqual(['L-shape', 'U-shape']);
    // Shape is required only when the kitchen is part of the work.
    const missing = await app.inject({ method: 'POST', url: `/api/capture/forms/${src.token}`, payload: { name: 'Form Builder', phone: '9811100022', q_kitchen: 'yes' } });
    expect(missing.statusCode).toBe(400);
    expect(missing.json().message).toContain('Kitchen shape');
    const ok = await app.inject({ method: 'POST', url: `/api/capture/forms/${src.token}`, payload: { name: 'Form Builder', phone: '9811100022', q_kitchen: 'yes', q_shape: 'U-shape', q_possession: 'March 2027' } });
    expect(ok.statusCode).toBe(201);
    const leads = (await call(app, owner, 'GET', '/api/leads?status=all&q=Form%20Builder')).json().leads;
    const lead = (await call(app, owner, 'GET', `/api/leads/${leads[0].id}`)).json().lead;
    expect(lead.custom[shape.key]).toBe('u_shape');
    expect(lead.requirements).toContain('When do you get possession?: March 2027');
  });
});

describe('site checklists', () => {
  it('a measurement checklist shows on measurement visits, saves answers and refuses Mark done until required items are filled', async () => {
    const { owner } = await firmWithMember(app, 'admin');
    const made = await call(app, owner, 'POST', '/api/visit-checklists', { name: 'Measurement visit', purposes: ['measurement'], items: [{ id: 'h', label: 'Ceiling height', type: 'number', unit: 'ft', required: true }, { id: 'p', label: 'Plug points marked', type: 'check' }] });
    expect(made.statusCode).toBe(201);
    const list = made.json().checklist;
    const lead = (await call(app, owner, 'POST', '/api/leads', { name: 'Checklist Lead', phone: '9800099911', source: 'walk_in' })).json().lead;
    const visit = (await call(app, owner, 'POST', '/api/site-visits', { leadId: lead.id, purpose: 'measurement', scheduledAt: new Date(Date.now() + 86_400_000).toISOString(), address: 'Flat 4, Baner' })).json().visit;
    expect(visit?.id).toBeTruthy();
    const early = await call(app, owner, 'PUT', `/api/site-visits/${visit.id}/checklists/${list.id}`, { answers: { p: true }, done: true });
    expect(early.statusCode).toBe(400);
    expect(early.json().message).toContain('Ceiling height');
    const ok = await call(app, owner, 'PUT', `/api/site-visits/${visit.id}/checklists/${list.id}`, { answers: { p: true, h: '9.5' }, done: true });
    expect(ok.statusCode).toBe(200);
    const got = (await call(app, owner, 'GET', `/api/site-visits/${visit.id}`)).json().visit;
    expect(got.checklists[list.id]).toEqual({ p: true, h: 9.5, _done: true });
  });
});
