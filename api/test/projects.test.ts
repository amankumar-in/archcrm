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

let stageOwner: Client;
describe('projects', () => {
  let owner: Client;
  let supervisor: Client;
  let supervisorId: string;
  let projectId: string;
  let dealId: string;

  it('starts a project from a booked deal with the usual stages and dates', async () => {
    ({ owner, member: supervisor } = await firmWithMember(app, 'site_supervisor'));
    stageOwner = owner;
    const members = (await call(app, owner, 'GET', '/api/members')).json().members as Array<{ userId: string; roleKey: string }>;
    supervisorId = members.find((m) => m.roleKey === 'site_supervisor')!.userId;
    const stages = (await call(app, owner, 'GET', '/api/pipelines')).json().pipelines[0].stages;
    const d = (await call(app, owner, 'POST', '/api/deals', { name: 'Kulkarni 3 BHK', stageId: stages[0].id, value: 1525424, contact: { name: 'Asha Kulkarni', phone: '9876522222', source: 'referral' } })).json().deal;
    dealId = d.id;
    const res = await call(app, owner, 'POST', '/api/projects', { dealId, startDate: '2027-01-04', supervisorId });
    expect(res.statusCode).toBe(201);
    const p = res.json().project;
    projectId = p.id;
    // The lead's value is before GST; the contract is with it.
    expect(p).toMatchObject({ number: 1, name: 'Kulkarni 3 BHK', clientName: 'Asha Kulkarni', clientPhone: '+919876522222', contractValue: 1800000, status: 'planning', startDate: '2027-01-04' });
    const detail = (await call(app, owner, 'GET', `/api/projects/${projectId}`)).json();
    expect(detail.stages).toHaveLength(9);
    expect(detail.stages[0]).toMatchObject({ name: 'Concept and 3D', plannedStart: '2027-01-04', plannedEnd: '2027-01-13' });
    expect(detail.stages[1].name).toBe('Design sign-off');
    expect(detail.milestoneTotal).toBe(100);
    expect(detail.milestones.map((m: { label: string; due: number }) => `${m.label}:${m.due}`)).toEqual(['Advance:180000', 'On design sign-off:720000', 'On installation:720000', 'On handover:180000']);
    expect(detail.project.targetDate).toBe(detail.stages[8].plannedEnd);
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
    const again = await call(app, supervisor, 'POST', `/api/projects/${projectId}/reports`, { reportDate: today, workDone: 'Updated: chasing done in kitchen and hall', manpower: [{ trade: 'electrician', count: 2 }] });
    expect(again.json().updated).toBe(true);
    const noCrew = await call(app, supervisor, 'POST', `/api/projects/${projectId}/reports`, { reportDate: today, workDone: 'x' });
    expect(noCrew.statusCode).toBe(400);
    expect(noCrew.json().message).toMatch(/how many people worked/);
    expect((await call(app, supervisor, 'POST', `/api/projects/${projectId}/reports`, { reportDate: '2099-01-01', workDone: 'x' })).statusCode).toBe(400);
    const done = await call(app, supervisor, 'PATCH', `/api/projects/${projectId}/stages/${stages[0].id}`, { name: stages[0].name, status: 'done', plannedStart: stages[0].plannedStart, plannedEnd: stages[0].plannedEnd });
    expect(done.json().stage).toMatchObject({ status: 'done', actualEnd: today });
    const detail = (await call(app, owner, 'GET', `/api/projects/${projectId}`)).json();
    expect(detail.project.status).toBe('in_progress');
    // Reporting on stage 2 started it; progress is weighted by days (10 of 89 done, 10 days half done).
    expect(detail.stages[1].status).toBe('in_progress');
    expect(detail.progress).toBe(17);
    expect(detail.reports).toHaveLength(1);
    const list = (await call(app, owner, 'GET', '/api/projects?status=active')).json().projects;
    expect(list[0]).toMatchObject({ name: 'Kulkarni 3 BHK', progress: 17, lastReport: today });
  });

  it('records payments against milestones and keeps the schedule at 100%', async () => {
    const before = (await call(app, owner, 'GET', `/api/projects/${projectId}`)).json();
    // The 3D being done asks for nothing yet: the payment falls due when the client signs off the design.
    expect(before.milestones[1].isDue).toBe(false);
    const signOff = before.stages[1];
    await call(app, owner, 'PATCH', `/api/projects/${projectId}/stages/${signOff.id}`, { name: signOff.name, status: 'done', plannedStart: signOff.plannedStart, plannedEnd: signOff.plannedEnd });
    const detail = (await call(app, owner, 'GET', `/api/projects/${projectId}`)).json();
    const design = detail.milestones[1];
    expect(design.isDue).toBe(true);
    const pay = await call(app, owner, 'POST', `/api/projects/${projectId}/payments`, { milestoneId: design.id, amount: 500000, receivedOn: '2026-12-15', mode: 'upi', reference: 'UTR 4455' });
    expect(pay.statusCode).toBe(201);
    const after = (await call(app, owner, 'GET', `/api/projects/${projectId}`)).json();
    expect(after.received).toBe(500000);
    expect(after.milestones[1].received).toBe(500000);
    // More than is still due on the milestone is refused; payments can be corrected.
    const over = await call(app, owner, 'POST', `/api/projects/${projectId}/payments`, { milestoneId: design.id, amount: 300000, receivedOn: '2026-12-16', mode: 'neft' });
    expect(over.statusCode).toBe(400);
    expect(over.json().message).toMatch(/Only ₹2,20,000 is still due/);
    const edit = await call(app, owner, 'PATCH', `/api/projects/${projectId}/payments/${pay.json().payment.id}`, { milestoneId: design.id, amount: 720000, receivedOn: '2026-12-15', mode: 'upi', reference: 'UTR 4455' });
    expect(edit.statusCode).toBe(200);
    // A payment not marked against a milestone fills the earliest unpaid one.
    expect((await call(app, owner, 'POST', `/api/projects/${projectId}/payments`, { amount: 1000, receivedOn: '2026-12-16', mode: 'cash' })).statusCode).toBe(201);
    const spread = (await call(app, owner, 'GET', `/api/projects/${projectId}`)).json();
    expect(spread.milestones[0].received).toBe(after.milestones[0].received + 1000);
    expect(spread.milestones[1].received).toBe(720000);
    const bad = await call(app, owner, 'PUT', `/api/projects/${projectId}/milestones`, { milestones: [{ label: 'Advance', percent: 50 }, { label: 'Handover', percent: 40 }] });
    expect(bad.statusCode).toBe(400);
    expect(bad.json().message).toMatch(/add up to 90%/);
    const ok = await call(app, owner, 'PUT', `/api/projects/${projectId}/milestones`, { milestones: after.milestones.map((m: { id: string; label: string; percent: number; stageId: string | null }) => ({ id: m.id, label: m.label, percent: Number(m.percent), stageId: m.stageId })) });
    expect(ok.statusCode).toBe(200);
  });

  it('uses a modular template for a kitchen job', async () => {
    const res = await call(app, owner, 'POST', '/api/projects', { name: 'Kitchen – Wakad', clientName: 'Mrs. Rao', jobType: 'modular', startDate: '2027-02-01' });
    const d = (await call(app, owner, 'GET', `/api/projects/${res.json().project.id}`)).json();
    expect(d.stages.map((s: { name: string }) => s.name)).not.toContain('Site preparation and civil work');
    expect(d.milestoneTotal).toBe(100);
  });

  it('keeps projects private for own-records roles who are not on them', async () => {
    const { owner: o2, member: designer } = await firmWithMember(app, 'designer');
    const p = (await call(app, o2, 'POST', '/api/projects', { name: 'Shah office', clientName: 'Mr. Shah' })).json().project;
    expect((await call(app, designer, 'GET', `/api/projects/${p.id}`)).statusCode).toBe(404);
    expect((await call(app, designer, 'GET', '/api/projects')).json().projects).toHaveLength(0);
  });
});

describe('project stages', () => {
  it('fits them to the handover date, links them in order and files a new one by its date', async () => {
    const owner = stageOwner;
    const p = (await call(app, owner, 'POST', '/api/projects', { name: 'Short job', clientName: 'Short Client', setUp: true, jobType: 'architecture', startDate: '2027-01-01', targetDate: '2027-01-30' })).json().project;
    type S = { id: string; name: string; plannedStart: string; plannedEnd: string; dependsOnId: string | null };
    const read = async () => (await call(app, owner, 'GET', `/api/projects/${p.id}`)).json().stages as S[];
    const stages = await read();
    expect(stages.length).toBeGreaterThan(2);
    expect(stages[0]!.plannedStart).toBe('2027-01-01');
    expect(stages.at(-1)!.plannedEnd).toBe('2027-01-30');
    expect(stages.map((s) => s.dependsOnId)).toEqual([null, ...stages.slice(0, -1).map((s) => s.id)]);
    await call(app, owner, 'POST', `/api/projects/${p.id}/stages`, { name: 'Walkthrough', plannedStart: stages[1]!.plannedStart, status: 'not_started' });
    await call(app, owner, 'POST', `/api/projects/${p.id}/stages`, { name: 'No date yet', status: 'not_started' });
    const names = (await read()).map((s) => s.name);
    expect(names.indexOf('Walkthrough')).toBe(2);
    expect(names.at(-1)).toBe('No date yet');
  });
});

describe('a job already under way', () => {
  it('has the stages before the current one done and nothing late', async () => {
    const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
    const p = (await call(app, stageOwner, 'POST', '/api/projects', { name: 'Running flat', clientName: 'Running Client', setUp: true, jobType: 'renovation', startDate: '2026-11-01', currentStage: 2 })).json().project;
    expect(p.status).toBe('in_progress');
    const stages = (await call(app, stageOwner, 'GET', `/api/projects/${p.id}`)).json().stages as Array<{ status: string; plannedEnd: string }>;
    expect(stages.map((s) => s.status).slice(0, 4)).toEqual(['done', 'done', 'in_progress', 'not_started']);
    expect(stages.filter((s) => s.status !== 'done' && s.plannedEnd < today)).toEqual([]);
  });
});
