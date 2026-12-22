import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, firmWithMember, freshApp } from './helpers.js';

// Someone given a task or a visit can open the job it is on, and nothing else of anybody's.
describe('work given to someone opens its job', () => {
  let app: FastifyInstance;
  beforeAll(async () => {
    app = await freshApp();
  });
  afterAll(() => app.close());

  it('opens the project and the lead a task is on, lists them, and hides prices', async () => {
    const { owner, member } = await firmWithMember(app, 'designer');
    const me = (await call(app, owner, 'GET', '/api/members')).json().members.find((m: { email: string }) => m.email === 'designer@example.com').userId;
    const project = async (name: string) => (await call(app, owner, 'POST', '/api/projects', { name, clientName: name, contractValue: 500000 })).json().project;
    const mine = await project('Kothrud flat');
    const other = await project('Baner villa');
    const lead = async (name: string, phone: string) => (await call(app, owner, 'POST', '/api/leads', { name, phone, source: 'referral' })).json().lead;
    const l1 = await lead('Asha Rao', '9876500011');
    const l2 = await lead('Vikram Shah', '9876500012');
    for (const id of [mine.id, other.id]) expect((await call(app, member, 'GET', `/api/projects/${id}`)).statusCode).toBe(404);

    expect((await call(app, owner, 'POST', '/api/tasks', { title: '3D views', projectId: mine.id, assignedTo: me })).statusCode).toBe(201);
    expect((await call(app, owner, 'POST', '/api/tasks', { title: 'Mood board', leadId: l1.id, assignedTo: me })).statusCode).toBe(201);

    const open = await call(app, member, 'GET', `/api/projects/${mine.id}`);
    expect(open.statusCode).toBe(200);
    expect(open.json().project.contractValue).toBeNull();
    expect((await call(app, member, 'GET', `/api/projects/${other.id}`)).statusCode).toBe(404);
    expect((await call(app, member, 'GET', '/api/projects')).json().projects.map((p: { name: string }) => p.name)).toEqual(['Kothrud flat']);
    expect((await call(app, member, 'GET', `/api/leads/${l1.id}`)).statusCode).toBe(200);
    expect((await call(app, member, 'GET', `/api/leads/${l2.id}`)).statusCode).toBe(404);
  });
});
