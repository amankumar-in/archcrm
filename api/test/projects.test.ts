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

describe('projects', () => {
  let owner: Client;
  let supervisor: Client;
  let supervisorId: string;
  let projectId: string;
  let dealId: string;

  it('starts a project from a booked deal with the usual stages and dates', async () => {
    ({ owner, member: supervisor } = await firmWithMember(app, 'site_supervisor'));
    const members = (await call(app, owner, 'GET', '/api/members')).json().members as Array<{ userId: string; roleKey: string }>;
    supervisorId = members.find((m) => m.roleKey === 'site_supervisor')!.userId;
    const stages = (await call(app, owner, 'GET', '/api/pipelines')).json().pipelines[0].stages;
    const d = (await call(app, owner, 'POST', '/api/deals', { name: 'Kulkarni 3 BHK', stageId: stages[0].id, value: 1800000, contact: { name: 'Asha Kulkarni', phone: '9876522222', source: 'referral' } })).json().deal;
    dealId = d.id;
    const res = await call(app, owner, 'POST', '/api/projects', { dealId, startDate: '2027-01-04', supervisorId });
    expect(res.statusCode).toBe(201);
    const p = res.json().project;
    projectId = p.id;
    expect(p).toMatchObject({ number: 1, name: 'Kulkarni 3 BHK', clientName: 'Asha Kulkarni', clientPhone: '+919876522222', contractValue: 1800000, status: 'planning', startDate: '2027-01-04' });
    const detail = (await call(app, owner, 'GET', `/api/projects/${projectId}`)).json();
    expect(detail.stages).toHaveLength(8);
    expect(detail.stages[0]).toMatchObject({ name: 'Design sign-off', plannedStart: '2027-01-04', plannedEnd: '2027-01-13', paymentPercent: 40 });
    expect(detail.project.targetDate).toBe(detail.stages[7].plannedEnd);
    // Starting again from the same deal returns the existing project.
    expect((await call(app, owner, 'POST', '/api/projects', { dealId })).json().existing).toBe(true);
  });

  it('lets the supervisor file one daily report per day and update stages', async () => {
    const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
    const stages = (await call(app, supervisor, 'GET', `/api/projects/${projectId}`)).json().stages;
    const r = await call(app, supervisor, 'POST', `/api/projects/${projectId}/reports`, {
      reportDate: today,
      stageId: stages[1].id,
      workDone: 'Broke the kitchen wall, started electrical chasing',
      manpower: [{ trade: 'Mason', count: 2 }, { trade: 'Electrician', count: 1 }, { trade: 'Helper', count: 0 }],
      materials: '20 bags cement',
    });
    expect(r.statusCode).toBe(201);
    expect(r.json().report.manpower).toEqual([{ trade: 'Mason', count: 2 }, { trade: 'Electrician', count: 1 }]);
    const again = await call(app, supervisor, 'POST', `/api/projects/${projectId}/reports`, { reportDate: today, workDone: 'Updated: chasing done in kitchen and hall' });
    expect(again.json().updated).toBe(true);
    expect((await call(app, supervisor, 'POST', `/api/projects/${projectId}/reports`, { reportDate: '2099-01-01', workDone: 'x' })).statusCode).toBe(400);
    const done = await call(app, supervisor, 'PATCH', `/api/projects/${projectId}/stages/${stages[0].id}`, { name: stages[0].name, status: 'done', plannedStart: stages[0].plannedStart, plannedEnd: stages[0].plannedEnd, paymentPercent: 40 });
    expect(done.json().stage).toMatchObject({ status: 'done', actualEnd: today });
    const detail = (await call(app, owner, 'GET', `/api/projects/${projectId}`)).json();
    expect(detail.project.status).toBe('in_progress');
    expect(detail.progress).toBe(13);
    expect(detail.reports).toHaveLength(1);
    const list = (await call(app, owner, 'GET', '/api/projects?status=active')).json().projects;
    expect(list[0]).toMatchObject({ name: 'Kulkarni 3 BHK', progress: 13, lastReport: today });
  });

  it('keeps projects private for own-records roles who are not on them', async () => {
    const { owner: o2, member: designer } = await firmWithMember(app, 'designer');
    const p = (await call(app, o2, 'POST', '/api/projects', { name: 'Shah office', clientName: 'Mr. Shah' })).json().project;
    expect((await call(app, designer, 'GET', `/api/projects/${p.id}`)).statusCode).toBe(404);
    expect((await call(app, designer, 'GET', '/api/projects')).json().projects).toHaveLength(0);
  });
});
