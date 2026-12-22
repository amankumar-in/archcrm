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

describe('page layouts', () => {
  it('gives each person their role’s layout, else the one for everyone, and one pipeline its own', async () => {
    const { owner, member: designer } = await firmWithMember(app, 'designer');
    const mine = async (who: typeof owner) => (await call(app, who, 'GET', '/api/layouts/mine')).json();
    expect((await call(app, designer, 'PUT', '/api/layouts/lead/designer', { hidden: ['budget'] })).statusCode).toBe(403);
    expect((await call(app, owner, 'PUT', '/api/layouts/lead/no_such_role', { hidden: ['budget'] })).statusCode).toBe(400);

    await call(app, owner, 'PUT', '/api/layouts/lead/designer', { hidden: ['budget', 'source', 'budget'] });
    await call(app, owner, 'PUT', '/api/layouts/project/designer', { hidden: ['contractValue'] });
    expect((await mine(designer)).hidden).toEqual({ lead: ['budget', 'source'], contact: [], deal: [], project: ['contractValue'] });
    expect((await mine(owner)).hidden.lead).toEqual([]);

    // Everyone's layout: cards in order, each field once. The designer keeps their own.
    const sections = [{ id: 'site', title: 'Site', fields: ['location', 'carpetArea'] }, { id: 'about', title: null, fields: ['budget', 'location', 'custom.kitchen_shape'] }];
    const all = (await call(app, owner, 'PUT', '/api/layouts/lead/*', { sections, hidden: ['score', 'budget'] })).json().layout;
    expect(all).toMatchObject({ name: 'Lead page for everyone', hidden: ['score'], sections: [sections[0], { id: 'about', title: null, fields: ['budget', 'custom.kitchen_shape'] }] });
    expect((await mine(owner)).layouts.find((l: { object: string }) => l.object === 'lead').sections).toEqual(all.sections);
    expect((await mine(designer)).layouts.find((l: { object: string }) => l.object === 'lead')).toMatchObject({ roleKey: 'designer', sections: null });
    await call(app, owner, 'DELETE', '/api/layouts/lead/designer');
    expect((await mine(designer)).layouts.find((l: { object: string }) => l.object === 'lead').roleKey).toBe('*');
    expect((await call(app, owner, 'PUT', '/api/layouts/lead/*', { sections: [sections[0]], hidden: [] })).statusCode).toBe(400);

    // A card made from a field group carries the group's name, which can be 60 letters long.
    const long = { id: `group:${'x'.repeat(60)}`, title: null, fields: ['budget'] };
    expect((await call(app, owner, 'PUT', '/api/layouts/lead/*', { sections: [long, { id: 'about', title: null, fields: [] }], hidden: [] })).statusCode).toBe(200);

    // One pipeline beside all of them; only deals have pipelines, and only this firm's.
    const line = (await call(app, owner, 'GET', '/api/pipelines')).json().pipelines[0].id as string;
    await call(app, owner, 'PUT', '/api/layouts/deal/*', { hidden: ['money'] });
    await call(app, owner, 'PUT', '/api/layouts/deal/*', { hidden: ['advance'], pipelineId: line });
    await call(app, owner, 'PUT', '/api/layouts/deal/*', { hidden: ['value'], pipelineId: line });
    const deal = (await mine(designer)).layouts.filter((l: { object: string }) => l.object === 'deal');
    expect(deal).toHaveLength(2);
    expect(deal.find((l: { pipelineId: string | null }) => l.pipelineId === line).hidden).toEqual(['value']);
    expect(deal.find((l: { pipelineId: string | null }) => !l.pipelineId).hidden).toEqual(['money']);
    expect((await call(app, owner, 'PUT', '/api/layouts/lead/*', { hidden: [], pipelineId: line })).statusCode).toBe(400);
    await call(app, owner, 'DELETE', `/api/layouts/deal/*?pipelineId=${line}`);
    expect((await mine(owner)).layouts.filter((l: { object: string }) => l.object === 'deal')).toHaveLength(1);
  });
});
