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

describe('page layouts per role', () => {
  it('saves which fields a role leaves off a record page and gives each person their role’s layout', async () => {
    const { owner, member: designer } = await firmWithMember(app, 'designer');
    expect((await call(app, designer, 'PUT', '/api/layouts/lead/designer', { hidden: ['budget'] })).statusCode).toBe(403);
    expect((await call(app, owner, 'PUT', '/api/layouts/lead/no_such_role', { hidden: ['budget'] })).statusCode).toBe(400);
    expect((await call(app, owner, 'PUT', '/api/layouts/lead/designer', { hidden: ['budget', 'source', 'budget'] })).json().hidden).toEqual(['budget', 'source']);
    await call(app, owner, 'PUT', '/api/layouts/project/designer', { hidden: ['contractValue'] });
    expect((await call(app, designer, 'GET', '/api/layouts/mine')).json().hidden).toEqual({ lead: ['budget', 'source'], contact: [], deal: [], project: ['contractValue'] });
    expect((await call(app, owner, 'GET', '/api/layouts/mine')).json().hidden.lead).toEqual([]);
    expect((await call(app, owner, 'GET', '/api/layouts?object=lead')).json().layouts).toEqual([{ roleKey: 'designer', hidden: ['budget', 'source'] }]);
  });
});
