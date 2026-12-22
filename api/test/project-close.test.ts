import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

type Row = { id: string; title: string; status: string };

describe('what booking and finishing do to the tasks', () => {
  let owner: Client;
  const tasksWhere = async (query: string) => {
    const list = async (view: string) => (await call(app, owner, 'GET', `/api/tasks?${query}&assigned=all&view=${view}`)).json().tasks as Row[];
    return [...(await list('open')), ...(await list('done'))];
  };

  beforeAll(async () => {
    ({ owner } = await firmWithMember(app, 'sales'));
    await call(app, owner, 'PATCH', '/api/workspace', { state: 'MH', gstin: '27AAPFU0939F1ZV' });
  });

  it('closes the follow-up and the quotation task at booking, and ends trade tasks with their stage', async () => {
    const lead = (await call(app, owner, 'POST', '/api/leads', { name: 'Meera Nair', phone: '9812345611', source: 'referral', city: 'Pune', nextFollowUpAt: '2027-01-02T05:30:00.000Z' })).json().lead;
    const deal = (await call(app, owner, 'POST', `/api/leads/${lead.id}/convert`, {})).json().deal;
    await call(app, owner, 'POST', '/api/tasks', { title: 'Make the quotation from these sizes', leadId: lead.id });
    await call(app, owner, 'POST', '/api/tasks', { title: 'Ask about the lift timings', leadId: lead.id });
    const q = (await call(app, owner, 'POST', '/api/quotations', { dealId: deal.id })).json().quotation;
    await call(app, owner, 'PUT', `/api/quotations/${q.id}`, { ...q, items: [{ section: 'Kitchen', description: 'Base cabinets', unit: 'sqft', quantity: 100, rate: 1500, gstRate: 18 }] });
    await call(app, owner, 'POST', `/api/quotations/${q.id}/status`, { status: 'sent' });
    expect((await tasksWhere(`leadId=${lead.id}`)).find((t) => t.title === 'Make the quotation from these sizes')?.status).toBe('done');
    await call(app, owner, 'POST', `/api/quotations/${q.id}/status`, { status: 'accepted' });

    const pipeline = (await call(app, owner, 'GET', '/api/pipelines')).json().pipelines[0];
    const won = pipeline.stages.find((s: { kind: string }) => s.kind === 'won');
    const res = await call(app, owner, 'PATCH', `/api/deals/${deal.id}`, { stageId: won.id, value: 150000, advanceAmount: 50000, startProject: { startDate: '2027-01-04' } });
    expect(res.statusCode, res.body).toBe(200);
    const projectId = res.json().project.id as string;
    const open = (await tasksWhere(`projectId=${projectId}`)).filter((t) => t.status === 'open').map((t) => t.title);
    expect(open.sort()).toEqual(['Ask about the lift timings', 'Carpentry work']);

    const stage = (await call(app, owner, 'GET', `/api/projects/${projectId}`)).json().stages.find((s: { name: string }) => s.name.startsWith('Carpentry'));
    const stageId = stage.id as string;
    expect((await call(app, owner, 'POST', '/api/tasks', { title: 'Check the handles', projectId })).statusCode).toBe(201);
    const set = async (status: string) => (await call(app, owner, 'PATCH', `/api/projects/${projectId}/stages/${stageId}`, { name: stage.name, status })).json();
    const stateOf = async (title: string) => (await tasksWhere(`projectId=${projectId}`)).find((t) => t.title === title)?.status;

    await set('done');
    expect(await stateOf('Carpentry work')).toBe('done');
    // A person's task is never closed quietly.
    expect(await stateOf('Check the handles')).toBe('open');
    await set('in_progress');
    expect(await stateOf('Carpentry work')).toBe('open');

    await call(app, owner, 'POST', `/api/projects/${projectId}/complete`, { finishStages: true, billedElsewhere: true });
    expect(await stateOf('Carpentry work')).toBe('done');
  });
});
