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

const ist = new Date(Date.now() + 330 * 60_000);
const month = ist.toISOString().slice(0, 7);
const from = `${month}-01`;
const to = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);

describe('forecast and cost per lead', () => {
  let owner: Client;
  let designer: Client;

  it('forecasts open deals by close month, weighted by the stage’s win chance', async () => {
    ({ owner, member: designer } = await firmWithMember(app, 'designer'));
    await classicStages(owner.workspaceId!);
    const stages = (await call(app, owner, 'GET', '/api/pipelines')).json().pipelines[0].stages as Array<{ id: string; name: string }>;
    const neg = stages.find((s) => s.name === 'Negotiation')!;
    const visit = stages.find((s) => s.name === 'Site visit')!;
    const mk = async (name: string, phone: string, value: number, stageId: string, close: string | null) => {
      const l = (await call(app, owner, 'POST', '/api/leads', { name, phone, source: 'facebook' })).json().lead;
      const d = (await call(app, owner, 'POST', `/api/leads/${l.id}/convert`, { value, stageId, expectedCloseDate: close })).json().deal;
      return d;
    };
    await mk('A One', '9811100001', 1000000, neg.id, to);
    await mk('B Two', '9811100002', 400000, visit.id, to);
    await mk('C Three', '9811100003', 200000, visit.id, null);
    const r = (await call(app, owner, 'GET', `/api/reports/forecast?from=${from}&to=${to}`)).json();
    const k = Object.fromEntries(r.kpis.map((x: { key: string; value: number }) => [x.key, x.value]));
    // 10,00,000 × 75% + 4,00,000 × 10% = 7,90,000 weighted; commit counts stages at 70% or more.
    expect(k).toMatchObject({ weighted: 790000, commit: 1000000, openValue: 1600000, noCloseDate: 1 });
    expect(r.rows[0]).toMatchObject({ deals: 2, openValue: 1400000, weighted: 790000 });
    expect(r.rows.at(-1)).toMatchObject({ month: 'No close date', deals: 1 });
  });

  it('works out cost per lead and return from the spend entered for each source', async () => {
    expect((await call(app, designer, 'PUT', '/api/marketing-spend', { month, items: [{ source: 'facebook', amount: 30000 }] })).statusCode).toBe(403);
    expect((await call(app, owner, 'PUT', '/api/marketing-spend', { month, items: [{ source: 'facebook', amount: 30000 }, { source: 'justdial', amount: 5000 }] })).statusCode).toBe(200);
    expect((await call(app, owner, 'GET', `/api/marketing-spend?month=${month}`)).json().spend).toHaveLength(2);
    const r = (await call(app, owner, 'GET', `/api/reports/acquisition?from=${from}&to=${to}`)).json();
    const meta = r.rows.find((x: { sourceKey: string }) => x.sourceKey === 'facebook');
    expect(meta).toMatchObject({ spend: 30000, leads: 3, costPerLead: 10000 });
    const jd = r.rows.find((x: { sourceKey: string }) => x.sourceKey === 'justdial');
    expect(jd).toMatchObject({ spend: 5000, leads: 0, costPerLead: null });
    const k = Object.fromEntries(r.kpis.map((x: { key: string; value: number }) => [x.key, x.value]));
    expect(k).toMatchObject({ spend: 35000, costPerLead: Math.round(35000 / 3), leads: 3 });
    // A zero amount removes the month's entry; people without cost access can't see spend.
    await call(app, owner, 'PUT', '/api/marketing-spend', { month, items: [{ source: 'justdial', amount: 0 }] });
    expect((await call(app, owner, 'GET', `/api/marketing-spend?month=${month}`)).json().spend).toHaveLength(1);
    expect((await call(app, designer, 'GET', `/api/reports/acquisition?from=${from}&to=${to}`)).statusCode).toBe(403);
  });
});
