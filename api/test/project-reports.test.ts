// Daily site reports: weather, time lost, visitors, completing a day, and sharing a report with the client.
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
let owner: Client;
let projectId: string;
beforeAll(async () => {
  app = await freshApp();
  ({ owner } = await firmWithMember(app, 'site_supervisor'));
  projectId = (await call(app, owner, 'POST', '/api/projects', { name: 'Patil flat', clientName: 'Mr. Patil', siteAddress: 'Wakad, Pune 411057' })).json().project.id;
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

describe('daily site reports', () => {
  it('keeps weather, time lost and visitors, locks a completed day, and shares chosen reports with the client', async () => {
    const res = await call(app, owner, 'POST', `/api/projects/${projectId}/reports`, {
      reportDate: today,
      workDone: 'Kitchen carcass fixed, wardrobe frames up',
      manpower: [{ trade: 'Carpenter', count: 3 }],
      weather: 'rain',
      delays: [{ reason: 'rain', hours: 2, note: 'Morning shower' }],
      visitors: 'Client and society secretary',
      sharedWithClient: true,
    });
    expect(res.statusCode).toBe(201);
    const report = res.json().report;
    expect(report).toMatchObject({ weather: 'rain', visitors: 'Client and society secretary', sharedWithClient: true });
    expect(report.delays[0]).toMatchObject({ reason: 'rain', hours: 2 });

    expect((await call(app, owner, 'POST', `/api/projects/${projectId}/reports/${report.id}/complete`, {})).json().report.completedAt).toBeTruthy();
    const again = await call(app, owner, 'POST', `/api/projects/${projectId}/reports`, { reportDate: today, workDone: 'Changed', manpower: [{ trade: 'Carpenter', count: 3 }] });
    expect(again.statusCode).toBe(400);
    expect((await call(app, owner, 'POST', `/api/projects/${projectId}/reports/${report.id}/complete`, { reopen: true })).json().report.completedAt).toBeNull();

    const { token } = (await call(app, owner, 'POST', `/api/projects/${projectId}/client-link`)).json();
    const page = (await app.inject({ method: 'GET', url: `/api/public/projects/${token}` })).json();
    expect(page.updates[0]).toMatchObject({ date: today, workDone: 'Kitchen carcass fixed, wardrobe frames up', weather: 'rain' });
  });
});
