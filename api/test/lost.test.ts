import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { runReengage } from '../src/lib/reengage.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
let owner: Client;
beforeAll(async () => {
  app = await freshApp();
  ({ owner } = await firmWithMember(app, 'sales'));
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());

describe('lost and returning leads', () => {
  it('uses the firm’s own reasons and checks them', async () => {
    const opts = (await call(app, owner, 'GET', '/api/leads/options')).json();
    expect(opts.unqualifiedReasons.length).toBeGreaterThan(5);
    const lead = (await call(app, owner, 'POST', '/api/leads', { name: 'Reason Check', phone: '9876500101', source: 'walk_in' })).json().lead;
    expect((await call(app, owner, 'PATCH', `/api/leads/${lead.id}`, { status: 'unqualified', unqualifiedReason: 'not_a_reason' })).statusCode).toBe(400);
    expect((await call(app, owner, 'PATCH', `/api/leads/${lead.id}`, { status: 'unqualified', unqualifiedReason: 'budget', closeNote: 'Wants under 5 L' })).statusCode).toBe(200);
    const added = (await call(app, owner, 'POST', '/api/close-reasons', { kind: 'unqualified', label: 'Bought a ready flat' })).json().reason;
    expect((await call(app, owner, 'PATCH', `/api/leads/${lead.id}`, { status: 'unqualified', unqualifiedReason: added.key })).statusCode).toBe(200);
  });

  it('reopens a Not now lead on its day with a Call back task', async () => {
    const lead = (await call(app, owner, 'POST', '/api/leads', { name: 'Not Now Check', phone: '9876500102', source: 'walk_in' })).json().lead;
    expect((await call(app, owner, 'PATCH', `/api/leads/${lead.id}`, { status: 'not_now' })).statusCode).toBe(400);
    expect((await call(app, owner, 'PATCH', `/api/leads/${lead.id}`, { status: 'not_now', reengageOn: today })).statusCode).toBe(200);
    // The task and the follow-up exist straight away, for My work and the Calendar.
    const before = (await call(app, owner, 'GET', `/api/leads/${lead.id}`)).json();
    expect(before.lead.nextFollowUpAt).toBeTruthy();
    const early = (await call(app, owner, 'GET', `/api/tasks?leadId=${lead.id}`)).json().tasks as Array<{ title: string }>;
    expect(early.filter((t) => t.title === 'Call back Not Now Check')).toHaveLength(1);
    await runReengage();
    const after = (await call(app, owner, 'GET', `/api/leads/${lead.id}`)).json();
    expect(after.lead.status).toBe('contacted');
    const tasks = (await call(app, owner, 'GET', `/api/tasks?leadId=${lead.id}`)).json().tasks as Array<{ title: string }>;
    expect(tasks.filter((t) => t.title === 'Call back Not Now Check')).toHaveLength(1);
  });

  it('records who a deal was lost to and when to revisit, and reports it', async () => {
    const lead = (await call(app, owner, 'POST', '/api/leads', { name: 'Lost Check', phone: '9876500103', source: 'walk_in' })).json().lead;
    const deal = (await call(app, owner, 'POST', `/api/leads/${lead.id}/convert`, { value: 300000 })).json().deal;
    const pipelines = (await call(app, owner, 'GET', '/api/pipelines')).json();
    const lost = pipelines.pipelines[0].stages.find((s: { kind: string }) => s.kind === 'lost');
    expect(pipelines.lostReasons.length).toBeGreaterThan(3);
    const res = await call(app, owner, 'PATCH', `/api/deals/${deal.id}`, { stageId: lost.id, lostReason: 'chose_other', lostTo: 'Studio Rival', revisitOn: today });
    expect(res.statusCode, res.body.slice(0, 200)).toBe(200);
    await runReengage();
    // The same question over the report's dates answers the same way; before them, nothing.
    const day = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
    const dated = (await call(app, owner, 'GET', `/api/reports/lost?from=${day}&to=${day}`)).json();
    expect(dated.byLost).toEqual((await call(app, owner, 'GET', '/api/reports/lost?days=30')).json().byLost);
    expect((await call(app, owner, 'GET', '/api/reports/lost?from=2020-01-01&to=2020-01-31')).json().byLost).toEqual([]);
    const report = (await call(app, owner, 'GET', '/api/reports/lost?days=30')).json();
    expect(report.lostTo[0].competitor).toBe('Studio Rival');
    expect(report.winBack.length).toBe(1);
  });
});
