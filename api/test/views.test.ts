import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { call, firmWithMember, freshApp, classicStages } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

describe('shared list views', () => {
  it('shows a view to its maker, everyone, or the teams and people it is shared with', async () => {
    const { owner, member: sales } = await firmWithMember(app, 'sales');
    await classicStages(owner.workspaceId!);
    const me = (await call(app, sales, 'GET', '/api/me')).json().user.id as string;
    const seen = async (who: typeof owner) => (await call(app, who, 'GET', '/api/views?module=leads')).json().views as Array<{ id: string; name: string; mine: boolean; canEdit: boolean; by: string }>;
    const make = async (who: typeof owner, body: object) => (await call(app, who, 'POST', '/api/views', { module: 'leads', query: 'v=1', ...body })).json().view as { id: string };

    const secret = await make(owner, { name: 'Only me' });
    expect(await seen(sales)).toEqual([]);
    await make(owner, { name: 'Everyone', shared: true });
    const [forAll] = await seen(sales);
    expect(forAll).toMatchObject({ name: 'Everyone', mine: false, canEdit: false });
    expect(forAll!.by).toBeTruthy();
    expect((await call(app, sales, 'PATCH', `/api/views/${forAll!.id}`, { name: 'Mine now' })).statusCode).toBe(403);
    expect((await call(app, sales, 'DELETE', `/api/views/${forAll!.id}`)).statusCode).toBe(403);

    // A team: only while the person is on it.
    const team = (await call(app, owner, 'POST', '/api/teams', { name: 'Pune sales', members: [me] })).json().team.id as string;
    await call(app, owner, 'PATCH', `/api/views/${secret.id}`, { name: 'Pune team', sharedWith: [`team:${team}`] });
    expect((await seen(sales)).map((v) => v.name)).toEqual(['Everyone', 'Pune team']);
    await call(app, owner, 'DELETE', `/api/teams/${team}`);
    expect((await seen(sales)).map((v) => v.name)).toEqual(['Everyone']);
    await call(app, owner, 'PATCH', `/api/views/${secret.id}`, { sharedWith: [me] });
    expect((await seen(sales)).map((v) => v.name)).toEqual(['Everyone', 'Pune team']);

    // Someone without the settings permission shares with people, not with everyone.
    expect((await call(app, sales, 'POST', '/api/views', { module: 'leads', name: 'Mine', query: 'v=2', shared: true })).statusCode).toBe(403);
    const own = await make(sales, { name: 'Mine' });
    expect((await call(app, sales, 'PATCH', `/api/views/${own.id}`, { shared: true })).statusCode).toBe(403);
    expect((await call(app, sales, 'PATCH', `/api/views/${own.id}`, { query: 'v=3', name: 'My hot leads' })).json().view).toMatchObject({ query: 'v=3', name: 'My hot leads' });
    expect((await seen(owner)).map((v) => v.name)).not.toContain('My hot leads');
  });

  it('shows views kept on the old Deals list on Leads, in the words of the one list, without rewriting them', async () => {
    const { owner } = await firmWithMember(app, 'designer');
    await classicStages(owner.workspaceId!);
    await call(app, owner, 'GET', '/api/pipelines');
    const state = (v: object) => `v=${encodeURIComponent(JSON.stringify(v))}`;
    const make = (module: string, name: string, v: object) => call(app, owner, 'POST', '/api/views', { module, name, query: state(v) });
    await make('deals', 'Quoted', { filters: [{ col: 'stage', op: 'in', value: 'Quotation sent|Lost' }, { col: 'weighted', op: 'gt', value: '5' }], match: 'all', sort: { key: 'close', dir: 1 }, cols: ['client', 'stage', 'value', 'weighted', 'cf.finish'] });
    await make('deals', 'Mine', { filters: [{ col: 'owner', op: 'in', value: 'me' }], match: 'all', sort: { key: 'age', dir: -1 }, cols: null });
    await make('leads', 'Old open', { filters: [{ col: 'status', op: 'in', value: 'New|Attempting contact|Contacted|Qualified' }], match: 'all', sort: null, cols: null });
    const views = async () => Object.fromEntries(((await call(app, owner, 'GET', '/api/views?module=leads')).json().views as Array<{ id: string; name: string; query: string }>).map((v) => [v.name, { id: v.id, ...JSON.parse(new URLSearchParams(v.query).get('v')!) }]));
    const now = await views();
    expect(now.Quoted).toMatchObject({ filters: [{ col: 'status', op: 'in', value: 'Quotation sent|Lost' }], sort: { key: 'close', dir: 1 }, cols: ['status', 'value', 'd.cf.finish'] });
    // The Deals list held only what was in the pipeline, so the view still does.
    expect(now.Mine.filters[1]).toMatchObject({ col: 'status', op: 'in', value: 'Site visit|Design brief|Quotation sent|Negotiation' });
    expect(now.Mine.sort).toBeNull();
    expect(now['Old open'].filters[0].value).toBe('New|No reply yet|Contacted');
    // Changed and saved, it is a Leads view like any other, and reads back as it was saved.
    const next = { filters: [{ col: 'followState', op: 'in', value: 'Overdue' }], match: 'all', sort: null, cols: null };
    await call(app, owner, 'PATCH', `/api/views/${now.Mine.id}`, { query: state(next) });
    expect((await views()).Mine).toMatchObject(next);
  });
});
