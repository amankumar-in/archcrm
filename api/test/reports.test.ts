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
const range = `from=${today}&to=${today}`;
type Kpi = { key: string; value: number | null; prev?: number | null };
const kpi = (r: { kpis: Kpi[] }, key: string) => r.kpis.find((k) => k.key === key)?.value;

describe('reports', () => {
  let owner: Client;
  let designer: Client;

  it('builds the lead funnel, sources, team, response, won/lost, collections and margin reports', async () => {
    ({ owner, member: designer } = await firmWithMember(app, 'designer'));
    const stages = (await call(app, owner, 'GET', '/api/pipelines')).json().pipelines[0].stages as Array<{ id: string; kind: string }>;
    const won = stages.find((s) => s.kind === 'won')!.id;
    const lost = stages.find((s) => s.kind === 'lost')!.id;
    const mk = async (name: string, phone: string, source: string) => (await call(app, owner, 'POST', '/api/leads', { name, phone, source })).json().lead;
    const a = await mk('A', '9800000001', 'instagram');
    const b = await mk('B', '9800000002', 'instagram');
    await mk('C', '9800000003', 'google_ads');
    await call(app, owner, 'POST', `/api/leads/${a.id}/activities`, { type: 'call', outcome: 'connected', body: 'Spoke' });
    const da = (await call(app, owner, 'POST', `/api/leads/${a.id}/convert`, { value: 2500000 })).json().deal;
    const db_ = (await call(app, owner, 'POST', `/api/leads/${b.id}/convert`, { value: 900000 })).json().deal;
    expect((await call(app, owner, 'PATCH', `/api/deals/${da.id}`, { stageId: won, value: 2500000, advanceAmount: 250000 })).statusCode).toBe(200);
    expect((await call(app, owner, 'PATCH', `/api/deals/${db_.id}`, { stageId: lost, lostReason: 'price' })).statusCode).toBe(200);

    const f = (await call(app, owner, 'GET', `/api/reports/funnel?${range}`)).json();
    expect(f.rows.map((r: { count: number }) => r.count)).toEqual([3, 2, 2, 2, 1]);
    expect(kpi(f, 'bookedValue')).toBe(2500000);
    expect(f.previous.to < today).toBe(true);

    const s = (await call(app, owner, 'GET', `/api/reports/sources?${range}`)).json();
    expect(s.rows[0]).toMatchObject({ leads: 2, booked: 1, bookedValue: 2500000 });

    const tm = (await call(app, owner, 'GET', `/api/reports/team?${range}`)).json();
    expect(kpi(tm, 'calls')).toBe(1);
    expect(kpi(tm, 'booked')).toBe(1);

    const r = (await call(app, owner, 'GET', `/api/reports/response?${range}`)).json();
    // Status changes in the first minute (made while adding the lead) are not a response.
    expect(kpi(r, 'notContacted')).toBe(2);

    const wl = (await call(app, owner, 'GET', `/api/reports/winloss?${range}`)).json();
    expect(kpi(wl, 'winRate')).toBe(50);
    expect(wl.chart.items).toEqual([{ label: 'Price too high', value: 1 }]);

    const p = (await call(app, owner, 'GET', `/api/reports/collections?${range}`)).json();
    expect(p.kpis).toHaveLength(5);
    const m = (await call(app, owner, 'GET', `/api/reports/margin?${range}`)).json();
    expect(m.columns.map((c: { key: string }) => c.key)).toContain('contractBeforeGst');
  });

  it('hides margin without cost access and refuses bad ranges', async () => {
    expect((await call(app, designer, 'GET', `/api/reports/margin?${range}`)).statusCode).toBe(403);
    expect((await call(app, designer, 'GET', `/api/reports/collections?${range}`)).statusCode).toBe(403);
    expect((await call(app, owner, 'GET', `/api/reports/funnel?from=2026-12-10&to=2026-12-01`)).statusCode).toBe(400);
    expect((await call(app, owner, 'GET', `/api/reports/nope?${range}`)).statusCode).toBe(400);
  });
});
