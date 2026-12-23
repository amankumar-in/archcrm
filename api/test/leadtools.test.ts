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

describe('lead list tools', () => {
  let owner: Client;
  let sales: Client;
  let salesId: string;

  it('starts with two leads', async () => {
    ({ owner, member: sales } = await firmWithMember(app, 'sales'));
    const members = (await call(app, owner, 'GET', '/api/members')).json().members as Array<{ userId: string; roleKey: string }>;
    salesId = members.find((m) => m.roleKey === 'sales')!.userId;
    for (const x of [{ name: 'Rohan Mehta', phone: '98220 41000', city: 'Pune', source: 'instagram', service: 'modular_kitchen' }, { name: 'Kavya Iyer', phone: '9986012000', city: 'Bengaluru', source: 'walk_in' }]) expect((await call(app, owner, 'POST', '/api/leads', x)).statusCode).toBe(201);
  });

  it('changes many leads at once and exports CSV', async () => {
    const ids = (await call(app, owner, 'GET', '/api/leads')).json().leads.map((l: { id: string }) => l.id);
    expect((await call(app, owner, 'POST', '/api/leads/bulk', { ids, action: 'owner', value: salesId })).json().updated).toBe(2);
    expect((await call(app, owner, 'POST', '/api/leads/bulk', { ids, action: 'priority', value: 'hot' })).json().updated).toBe(2);
    expect((await call(app, sales, 'GET', '/api/leads?priority=hot')).json().total).toBe(2);
    expect((await call(app, owner, 'POST', '/api/leads/bulk', { ids, action: 'status', value: 'converted' })).statusCode).toBe(400);
    const csv = await app.inject({ method: 'GET', url: '/api/leads/export?status=open', headers: { cookie: owner.cookie, 'x-workspace-id': owner.workspaceId! } });
    expect(csv.statusCode).toBe(200);
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.body).toContain('Rohan Mehta');
    expect(csv.body.split('\r\n')).toHaveLength(3);
  });

  it('saves views, private unless the owner shares them', async () => {
    await call(app, sales, 'POST', '/api/views', { module: 'leads', name: 'My hot leads', query: 'priority=hot&owner=me' });
    await call(app, owner, 'POST', '/api/views', { module: 'leads', name: 'Pune', query: 'city=pune', shared: true });
    const salesViews = (await call(app, sales, 'GET', '/api/views?module=leads')).json().views.map((v: { name: string; shared: boolean }) => `${v.name}:${v.shared}`);
    expect(salesViews.sort()).toEqual(['My hot leads:false', 'Pune:true']);
    const ownerViews = (await call(app, owner, 'GET', '/api/views?module=leads')).json().views.map((v: { name: string }) => v.name);
    expect(ownerViews).toEqual(['Pune']);
  });
});
