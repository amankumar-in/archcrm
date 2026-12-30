import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { call, firmWithMember, freshApp, classicStages, type Client } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

describe('pipeline views and stage editing', () => {
  let owner: Client;
  let designer: Client;
  let pipelineId: string;
  let stages: Array<{ id: string; name: string; kind: string; probability: number }>;

  it('filters the board and shows the client, requirement and next step on cards', async () => {
    ({ owner, member: designer } = await firmWithMember(app, 'designer'));
    await classicStages(owner.workspaceId!);
    const p = (await call(app, owner, 'GET', '/api/pipelines')).json().pipelines[0];
    pipelineId = p.id;
    stages = p.stages;
    const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Rohan Mehta', phone: '9822041000', source: 'instagram', city: 'Pune', service: 'full_home' })).json().lead;
    const d1 = (await call(app, owner, 'POST', `/api/leads/${l.id}/convert`, { value: 3200000 })).json().deal;
    await call(app, owner, 'PATCH', `/api/deals/${d1.id}`, { expectedCloseDate: '2099-01-15' });
    await call(app, owner, 'POST', '/api/tasks', { title: 'Call about layout', dealId: d1.id, dueAt: '2099-01-02T05:00:00.000Z' });
    await call(app, owner, 'POST', '/api/deals', { name: 'Office Gurugram', stageId: stages[1]!.id, value: 5800000, contact: { name: 'Arjun', phone: '9810000001', source: 'google_ads' } });

    const all = (await call(app, owner, 'GET', `/api/deals?pipelineId=${pipelineId}`)).json().deals;
    expect(all).toHaveLength(2);
    const card = all.find((x: { name: string }) => x.name === 'Rohan Mehta, Full home interiors');
    expect(card).toMatchObject({ clientName: 'Rohan Mehta', city: 'Pune', source: 'instagram', service: 'full_home' });
    expect(card.nextTaskAt).toBeTruthy();
    expect((await call(app, owner, 'GET', `/api/deals?source=google_ads`)).json().deals.map((x: { name: string }) => x.name)).toEqual(['Office Gurugram']);
    expect((await call(app, owner, 'GET', `/api/deals?close=none`)).json().deals).toHaveLength(1);
    expect((await call(app, owner, 'GET', `/api/deals?q=9822041`)).json().deals).toHaveLength(1);

    const f = (await call(app, owner, 'GET', `/api/deals/forecast?pipelineId=${pipelineId}`)).json();
    expect(f.open).toHaveLength(2);
    expect(f.open.find((x: { name: string }) => x.name === 'Office Gurugram').probability).toBe(25);
  });

  it('edits stages: rename, reorder, add, and refuses to drop a stage that has deals', async () => {
    expect((await call(app, designer, 'PUT', `/api/pipelines/${pipelineId}`, { name: 'x', stages })).statusCode).toBe(403);
    const edited = [
      { id: stages[0]!.id, name: 'First site visit', probability: 15, kind: 'open' },
      { name: 'Measurement', probability: 20, kind: 'open' },
      ...stages.slice(1).map((s) => ({ id: s.id, name: s.name, probability: s.probability, kind: s.kind })),
    ];
    const res = await call(app, owner, 'PUT', `/api/pipelines/${pipelineId}`, { name: 'Residential projects', stages: edited });
    expect(res.statusCode).toBe(200);
    const p = res.json().pipelines.find((x: { id: string }) => x.id === pipelineId);
    expect(p.name).toBe('Residential projects');
    expect(p.stages.slice(0, 3).map((s: { name: string }) => s.name)).toEqual(['First site visit', 'Measurement', 'Design brief']);
    const dropUsed = edited.filter((s) => s.id !== stages[1]!.id);
    expect((await call(app, owner, 'PUT', `/api/pipelines/${pipelineId}`, { name: 'R', stages: dropUsed })).json().message).toContain('Choose the stage to use instead');
    const twoWon = edited.map((s) => (s.name === 'Negotiation' ? { ...s, kind: 'won' } : s));
    expect((await call(app, owner, 'PUT', `/api/pipelines/${pipelineId}`, { name: 'R', stages: twoWon })).statusCode).toBe(400);
    expect((await call(app, owner, 'POST', '/api/pipelines', { name: 'Turnkey' })).statusCode).toBe(201);
  });
});
