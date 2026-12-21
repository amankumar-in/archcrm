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

const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

describe('report builder', () => {
  let owner: Client;
  let sales: Client;

  it('groups and counts records, labels the groups, and saves the report for the firm', async () => {
    ({ owner, member: sales } = await firmWithMember(app, 'sales'));
    await call(app, owner, 'POST', '/api/leads', { name: 'One', phone: '9800000101', source: 'instagram' });
    await call(app, owner, 'POST', '/api/leads', { name: 'Two', phone: '9800000102', source: 'instagram' });
    await call(app, owner, 'POST', '/api/leads', { name: 'Three', phone: '9800000103', source: 'referral' });
    const cat = (await call(app, owner, 'GET', '/api/report-builder')).json().catalogue as Array<{ key: string; measures: Array<{ key: string }> }>;
    expect(cat.map((c) => c.key)).toEqual(expect.arrayContaining(['lead', 'deal', 'project', 'invoice', 'task', 'visit']));
    const config = { source: 'lead', measure: 'count', groupBy: 'source', chart: 'bar' };
    const r = (await call(app, owner, 'POST', '/api/report-builder/preview', { config, from: today, to: today })).json();
    expect(r.rows[0]).toMatchObject({ group: 'Instagram', value: 2 });
    expect(r.rows[1]).toMatchObject({ group: 'Referral', value: 1 });
    expect(r.kpis[0]).toMatchObject({ value: 3 });
    // Fields come from a fixed list: anything else is refused.
    expect((await call(app, owner, 'POST', '/api/report-builder/preview', { config: { ...config, groupBy: 'name; drop table lead' }, from: today, to: today })).statusCode).toBe(400);
    expect((await call(app, owner, 'POST', '/api/report-builder/preview', { config: { ...config, measure: 'value' }, from: today, to: today })).statusCode).toBe(400);

    const saved = (await call(app, owner, 'POST', '/api/saved-reports', { name: 'Leads by source', config })).json().report;
    const run = (await call(app, owner, 'GET', `/api/reports/custom/${saved.id}?from=${today}&to=${today}`)).json();
    expect(run).toMatchObject({ name: 'Leads by source' });
    expect(run.rows).toHaveLength(2);
  });

  it('shows people who see only their own records just their own, and hides money they may not see', async () => {
    const mine = (await call(app, sales, 'POST', '/api/report-builder/preview', { config: { source: 'lead', measure: 'count', groupBy: 'source', chart: 'table' }, from: today, to: today })).json();
    expect(mine.kpis[0].value).toBe(0);
    const cat = (await call(app, sales, 'GET', '/api/report-builder')).json().catalogue as Array<{ key: string; measures: Array<{ key: string }> }>;
    const proj = cat.find((c) => c.key === 'project');
    if (proj) expect(proj.measures.map((m) => m.key)).not.toContain('margin');
    const saved = (await call(app, owner, 'GET', '/api/report-builder')).json().saved[0];
    expect((await call(app, sales, 'DELETE', `/api/saved-reports/${saved.id}`)).statusCode).toBe(403);
    expect((await call(app, owner, 'DELETE', `/api/saved-reports/${saved.id}`)).statusCode).toBe(200);
  });
});
