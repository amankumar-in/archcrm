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

describe('shared list views', () => {
  it('shows a view to its maker, everyone, or the teams and people it is shared with', async () => {
    const { owner, member: sales } = await firmWithMember(app, 'sales');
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
});
