import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { runReengage } from '../src/lib/reengage.js';
import { call, firmWithMember, freshApp, classicStages, type Client } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

type Row = { id: string; leadId: string | null; dealId: string | null; to: string; ref: string; name: string; stage: string; stageName: string; kind: string; value: number | null; nextAt: string | null; ownerId: string | null };

describe('one path from the first call to the booking', () => {
  let owner: Client;
  let sales: Client;
  let stages: Array<{ id: string; name: string; kind: string }>;
  let pipelineId: string;
  const path = async (who: Client = owner) => (await call(app, who, 'GET', '/api/lead-path')).json().leads as Row[];
  const row = async (id: string, who: Client = owner) => (await path(who)).find((r) => r.leadId === id || r.dealId === id);
  const add = async (name: string, phone: string, more: object = {}) => (await call(app, owner, 'POST', '/api/leads', { name, phone, source: 'phone_call', ...more })).json().lead as { id: string };

  it('moves a lead into the pipeline and back, keeping its value and follow-up', async () => {
    ({ owner, member: sales } = await firmWithMember(app, 'accounts'));
    await classicStages(owner.workspaceId!);
    const p = (await call(app, owner, 'GET', '/api/pipelines')).json().pipelines[0];
    stages = p.stages;
    pipelineId = p.id;
    const l = await add('Kavya Iyer', '9812345678', { nextFollowUpAt: '2099-01-02T05:30:00.000Z' });
    expect(await row(l.id)).toMatchObject({ stage: 'new', stageName: 'New', kind: 'open', ref: 'L-0001', nextAt: '2099-01-02T05:30:00.000Z' });

    const made = await call(app, owner, 'POST', `/api/leads/${l.id}/convert`, { stageId: stages[2]!.id, value: 1200000 });
    expect(made.statusCode).toBe(201);
    const dealId = made.json().deal.id;
    expect(await row(l.id)).toMatchObject({ dealId, stage: stages[2]!.id, stageName: 'Quotation sent', value: 1200000, ref: 'L-0001', to: `/app/leads/${l.id}`, nextAt: '2099-01-02T05:30:00.000Z' });
    expect((await path()).length).toBe(1);

    // Undo: back before the pipeline, with its follow-up; the deal is set aside, not lost.
    expect((await call(app, owner, 'PATCH', `/api/leads/${l.id}`, { status: 'contacted' })).statusCode).toBe(200);
    expect(await row(l.id)).toMatchObject({ dealId: null, stage: 'contacted', value: null, nextAt: '2099-01-02T05:30:00.000Z' });
    const back = (await call(app, owner, 'GET', `/api/leads/${l.id}`)).json();
    expect(back.deal).toBeNull();
    expect(back.lead.nextFollowUpAt).toBe('2099-01-02T05:30:00.000Z');
    expect(back.activities[0].body).toBe('Moved from Quotation sent to Qualified / Contacted');
    expect((await call(app, owner, 'GET', `/api/deals?pipelineId=${pipelineId}`)).json().deals).toHaveLength(0);

    // Forward again: the same deal, with the value it had, in the stage asked for.
    const again = await call(app, owner, 'POST', `/api/leads/${l.id}/convert`, { stageId: stages[1]!.id });
    expect(again.json().deal.id).toBe(dealId);
    expect(await row(l.id)).toMatchObject({ dealId, stage: stages[1]!.id, value: 1200000 });
    const open = (await call(app, owner, 'GET', `/api/tasks?dealId=${dealId}`)).json().tasks.filter((t: { status: string }) => t.status === 'open');
    expect(open.map((t: { title: string }) => t.title)).toEqual(['Call Kavya Iyer']);
  });

  it('keeps one owner across both records', async () => {
    const [r] = await path();
    const members = (await call(app, owner, 'GET', '/api/members')).json().members as Array<{ userId: string; name: string }>;
    const other = members.find((m) => m.userId !== r!.ownerId)!.userId;
    await call(app, owner, 'PATCH', `/api/deals/${r!.dealId}`, { ownerId: other });
    expect((await call(app, owner, 'GET', `/api/leads/${r!.leadId}`)).json().lead.ownerId).toBe(other);
    await call(app, owner, 'PATCH', `/api/leads/${r!.leadId}`, { ownerId: r!.ownerId });
    expect((await call(app, owner, 'GET', `/api/deals/${r!.dealId}`)).json().deal.ownerId).toBe(r!.ownerId);
  });

  it('puts one on hold from the pipeline and returns it to the stage it left', async () => {
    const l = await add('Hetal Shah', '9812345000');
    await call(app, owner, 'POST', `/api/leads/${l.id}/convert`, { stageId: stages[3]!.id, value: 500000 });
    expect((await call(app, owner, 'PATCH', `/api/leads/${l.id}`, { status: 'not_now', reengageOn: '2020-01-01' })).statusCode).toBe(200);
    expect(await row(l.id)).toMatchObject({ kind: 'not_now', value: null });
    await runReengage();
    expect(await row(l.id)).toMatchObject({ kind: 'open', stage: stages[3]!.id, value: 500000 });
    // The same by hand, with Reopen.
    await call(app, owner, 'PATCH', `/api/leads/${l.id}`, { status: 'not_now', reengageOn: '2099-01-01' });
    await call(app, owner, 'PATCH', `/api/leads/${l.id}`, { status: 'contacted' });
    expect(await row(l.id)).toMatchObject({ kind: 'open', stage: stages[3]!.id });
  });

  it('will not take a booked lead back, and loses one in the pipeline only through its stage', async () => {
    const l = await add('Arjun Kapoor', '9812345001');
    const d = (await call(app, owner, 'POST', `/api/leads/${l.id}/convert`, { value: 900000 })).json().deal;
    expect((await call(app, owner, 'PATCH', `/api/leads/${l.id}`, { status: 'unqualified', unqualifiedReason: 'budget' })).statusCode).toBe(400);
    const won = stages.find((s) => s.kind === 'won')!.id;
    await call(app, owner, 'PATCH', `/api/deals/${d.id}`, { stageId: won, advanceAmount: 0 });
    const res = await call(app, owner, 'PATCH', `/api/leads/${l.id}`, { status: 'contacted' });
    expect(res.statusCode).toBe(400);
    expect(res.json().message).toContain('booked');
    expect(await row(l.id)).toMatchObject({ kind: 'won', stageName: 'Booked' });
  });

  it('asks for what a stage requires, and sends the request when it needs approval', async () => {
    const p = (await call(app, owner, 'GET', '/api/pipelines')).json().pipelines[0];
    const members = (await call(app, owner, 'GET', '/api/members')).json().members as Array<{ userId: string; roleKey?: string }>;
    await call(app, owner, 'PUT', `/api/pipelines/${p.id}`, { name: p.name, stages: p.stages.map((s: { name: string }) => ({ ...s, ...(s.name === 'Design brief' ? { requiredFields: ['value'] } : {}), ...(s.name === 'Negotiation' ? { approverIds: [members[0]!.userId] } : {}) })) });
    const l = await add('Nitin Kale', '9812345002');
    const bad = await call(app, owner, 'POST', `/api/leads/${l.id}/convert`, { stageId: stages[1]!.id });
    expect(bad.statusCode).toBe(400);
    expect(bad.json().code).toBe('stage_requirements');
    // Nothing was made by the refused move.
    expect(await row(l.id)).toMatchObject({ stage: 'new', dealId: null });
    expect((await call(app, owner, 'POST', `/api/leads/${l.id}/convert`, { stageId: stages[1]!.id, value: 700000 })).statusCode).toBe(201);
  });

  it('shows a deal that has no lead, and only what is in the pipeline to people who see deals alone', async () => {
    const l = await add('Gone Lead', '9812345003');
    const d = (await call(app, owner, 'POST', `/api/leads/${l.id}/convert`, { name: 'Office in Kharadi' })).json().deal;
    await pool.query('delete from lead where id = $1', [l.id]);
    expect(await row(d.id)).toMatchObject({ leadId: null, name: 'Office in Kharadi', ref: `D-000${d.number}`, to: `/app/pipeline/${d.id}` });
    // Accounts sees deals, not leads: nothing before the pipeline, and links that open for them.
    const early = await add('Only New', '9812345004');
    const theirs = await path(sales);
    expect(theirs.some((r) => r.name === 'Only New')).toBe(false);
    expect(theirs.length).toBeGreaterThan(0);
    expect(theirs.every((r) => r.to.startsWith('/app/pipeline/'))).toBe(true);
    expect((await call(app, sales, 'GET', '/api/search?q=Kharadi')).json().groups[0]).toMatchObject({ type: 'leads', total: 1 });
    expect(await row(early.id)).toBeTruthy();
  });

  it('archives a lead with its deal and restores both', async () => {
    const l = await add('Archive Me', '9812345005');
    await call(app, owner, 'POST', `/api/leads/${l.id}/convert`, { stageId: stages[0]!.id });
    await call(app, owner, 'DELETE', `/api/leads/${l.id}`);
    expect(await row(l.id)).toBeUndefined();
    expect((await path()).some((r) => r.name === 'Archive Me')).toBe(false);
    await call(app, owner, 'POST', '/api/records/leads/restore', { ids: [l.id] });
    expect(await row(l.id)).toMatchObject({ stage: stages[0]!.id, kind: 'open' });
  });

  it('moves along by itself when a visit is booked, and only forward', async () => {
    const l = await add('Visit Books', '9812345006');
    await call(app, owner, 'POST', '/api/site-visits', { leadId: l.id, purpose: 'measurement', scheduledAt: '2099-01-02T05:30:00.000Z' });
    expect(await row(l.id)).toMatchObject({ stageName: 'Site visit', kind: 'open' });
    // One act, one line in its history; and it stays on the map and among the open leads.
    const lines = (await call(app, owner, 'GET', `/api/leads/${l.id}`)).json().activities.map((a: { body: string }) => a.body);
    expect(lines.filter((b: string) => /Site visit/.test(b))).toHaveLength(1);
    expect((await call(app, owner, 'GET', '/api/map?kinds=lead')).json().items.find((x: { id: string }) => x.id === l.id)).toMatchObject({ statusLabel: 'Site visit' });
    expect((await call(app, owner, 'GET', '/api/leads?status=open&pageSize=200')).json().leads.some((x: { id: string }) => x.id === l.id)).toBe(true);
    await call(app, owner, 'POST', `/api/deals/${(await row(l.id))!.dealId}/activities`, { type: 'call', outcome: 'connected', body: '', nextFollowUpAt: '2099-01-01T05:30:00.000Z' });
    expect((await row(l.id))!.nextAt).toBe('2099-01-01T05:30:00.000Z');
  });

  it('goes back to Contacted when its only visit is cancelled, and stays in Site visit once one is done', async () => {
    const l = await add('Visit Falls', '9812345007');
    const v = (await call(app, owner, 'POST', '/api/site-visits', { leadId: l.id, purpose: 'measurement', scheduledAt: '2099-01-02T05:30:00.000Z' })).json().visit;
    await call(app, owner, 'PATCH', `/api/site-visits/${v.id}`, { status: 'cancelled' });
    expect(await row(l.id)).toMatchObject({ stage: 'contacted', dealId: null });
    const past = (await call(app, owner, 'POST', '/api/site-visits', { leadId: l.id, purpose: 'other', scheduledAt: new Date(Date.now() - 3_600_000).toISOString() })).json().visit;
    expect((await row(l.id))!.stage).toBe('contacted');
    expect((await call(app, owner, 'POST', `/api/site-visits/${past.id}/complete`, { result: 'measured' })).statusCode).toBe(200);
    expect(await row(l.id)).toMatchObject({ stageName: 'Site visit', kind: 'open' });
  });

  it('says who a phone number belongs to, with a project typed in by hand too', async () => {
    await call(app, owner, 'POST', '/api/projects', { name: 'Flat in Bopal', clientName: 'Mitali Desai', clientPhone: '98123 45099', withStages: false });
    const known = (await call(app, owner, 'GET', '/api/leads/known?phone=9812345099')).json();
    expect(known.person.name).toBe('Mitali Desai');
    expect(known.projects.map((p: { name: string }) => p.name)).toEqual(['Flat in Bopal']);
    const l = await add('Mitali Desai', '9812345099');
    const again = (await call(app, owner, 'GET', '/api/leads/known?phone=9812345099')).json();
    expect(again.leads.map((x: { id: string }) => x.id)).toEqual([l.id]);
    // One person: the project and the lead are under the same contact.
    const c = (await call(app, owner, 'GET', `/api/contacts/${again.person.contactId}`)).json();
    expect(c.projects).toHaveLength(1);
    expect(c.leads).toHaveLength(1);
    expect((await call(app, owner, 'GET', '/api/leads/known?phone=9000000999')).json().person).toBeNull();
  });

  it('keeps the stage and says a quotation was accepted', async () => {
    await call(app, owner, 'PATCH', '/api/workspace', { state: 'MH' });
    const l = await add('Ritu Shah', '9822000777');
    const q = (await call(app, owner, 'POST', '/api/quotations', { leadId: l.id })).json().quotation;
    await call(app, owner, 'PUT', `/api/quotations/${q.id}`, { title: 'Shah 2 BHK', quoteDate: q.quoteDate, placeOfSupply: 'MH', clientName: 'Ritu Shah', items: [{ section: '', description: 'Kitchen', unit: 'lumpsum', quantity: 1, rate: 100000, gstRate: 18 }] });
    const { token } = (await call(app, owner, 'POST', `/api/quotations/${q.id}/share`, {})).json();
    await app.inject({ method: 'POST', url: `/api/public/quotations/${token}/decision`, payload: { decision: 'accepted', name: 'Ritu Shah' } });
    expect(await row(l.id)).toMatchObject({ stageName: 'Quotation sent', quoteAccepted: true });
  });

  it('puts a lead that is still before its stages under one set of stages, the one chosen for it', async () => {
    const { owner } = await firmWithMember(app, 'designer');
    await classicStages(owner.workspaceId!);
    const made = (await call(app, owner, 'POST', '/api/pipelines', { name: 'Offices', stages: [{ name: 'Fit-out plan', kind: 'open', probability: 30 }, { name: 'Booked', kind: 'won', probability: 100 }, { name: 'Lost', kind: 'lost', probability: 0 }] })).json().pipeline;
    const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Nisha Shah', phone: '9876501234', source: 'referral' })).json().lead;
    const sets = (await call(app, owner, 'GET', '/api/pipelines')).json().pipelines as Array<{ id: string; stages: Array<{ name: string }> }>;
    expect(sets.find((x) => x.id === made.id)!.stages.map((x) => x.name)).toEqual(['Fit-out plan', 'Booked', 'Lost']);
    const row = async () => (await call(app, owner, 'GET', '/api/lead-path')).json().leads.find((x: { id: string }) => x.id === l.id);
    expect((await row()).stagesId).not.toBe(made.id);
    expect((await call(app, owner, 'PATCH', `/api/leads/${l.id}`, { pipelineId: made.id })).statusCode).toBe(200);
    expect((await row()).stagesId).toBe(made.id);
    expect((await call(app, owner, 'GET', `/api/leads/${l.id}`)).json().pipelineId).toBe(made.id);
    expect((await call(app, owner, 'PATCH', `/api/leads/${l.id}`, { pipelineId: crypto.randomUUID() })).statusCode).toBe(400);
  });

  it('asks where the leads of a removed stage go, and moves them, its automations and its history with them', async () => {
    const { owner } = await firmWithMember(app, 'sales');
    await classicStages(owner.workspaceId!);
    const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Omkar Rane', phone: '9876501235', source: 'referral' })).json().lead;
    const d = (await call(app, owner, 'POST', `/api/leads/${l.id}/convert`, {})).json().deal;
    type S = { id: string; name: string; kind: string; probability: number };
    const load = async () => ((await call(app, owner, 'GET', '/api/pipelines')).json().pipelines as Array<{ id: string; name: string; stages: S[] }>).find((x) => x.stages.some((s) => s.id === d.stageId || s.name === 'Handover'))!;
    const p = await load();
    const from = p.stages.find((s) => s.id === d.stageId)!;
    const auto = await call(app, owner, 'POST', '/api/automations', { name: 'Brief', object: 'deal', trigger: { type: 'stage_entered', stageId: from.id }, conditions: [], actions: [{ type: 'create_task', title: 'Send the brief', dueDays: 1, assignee: 'owner' }] });
    const use = (await call(app, owner, 'GET', `/api/pipelines/${p.id}/use`)).json().stages.find((x: S) => x.id === from.id);
    expect(use.leads).toBe(1);
    // The leads go to a stage that is itself new in the same save.
    const stages = [{ name: 'Handover', kind: 'open', probability: 20 }, ...p.stages.filter((s) => s.id !== from.id).map(({ id, name, kind, probability }) => ({ id, name, kind, probability }))];
    const refused = await call(app, owner, 'PUT', `/api/pipelines/${p.id}`, { name: p.name, stages });
    expect(refused.statusCode).toBe(400);
    expect(refused.json().message ?? refused.json().error).toContain('1 lead is in');
    const won = stages.findIndex((s) => s.kind === 'won');
    expect((await call(app, owner, 'PUT', `/api/pipelines/${p.id}`, { name: p.name, stages, moves: [{ from: from.id, to: won }] })).statusCode).toBe(400);
    expect((await call(app, owner, 'PUT', `/api/pipelines/${p.id}`, { name: p.name, stages, moves: [{ from: from.id, to: 0 }] })).statusCode).toBe(200);
    const now = (await load()).stages.find((s) => s.name === 'Handover')!;
    const got = (await call(app, owner, 'GET', `/api/deals/${d.id}`)).json();
    expect(got.deal.stageId).toBe(now.id);
    expect(JSON.stringify(got)).toContain(`Moved from ${from.name} to Handover (${from.name} was removed)`);
    if (auto.statusCode === 201) expect(JSON.stringify((await call(app, owner, 'GET', '/api/automations')).json())).toContain(now.id);
    else expect(auto.json()).toBe('an automation was made');
  });

  it('deletes a pipeline that has leads by moving them to another one, and adds a lead straight into a pipeline', async () => {
    const { owner } = await firmWithMember(app, 'site_supervisor');
    await classicStages(owner.workspaceId!);
    const [home] = (await call(app, owner, 'GET', '/api/pipelines')).json().pipelines as Array<{ id: string; stages: Array<{ id: string; name: string }> }>;
    const villas = (await call(app, owner, 'POST', '/api/pipelines', { name: 'Villas', stages: [{ name: 'Plot check', kind: 'open', probability: 30 }, { name: 'Negotiation', kind: 'open', probability: 60 }, { name: 'Booked', kind: 'won', probability: 100 }, { name: 'Lost', kind: 'lost', probability: 0 }] })).json().pipeline;
    const make = async (name: string, phone: string) => (await call(app, owner, 'POST', '/api/leads', { name, phone, source: 'referral', pipelineId: villas.id })).json().lead;
    const early = await make('Early Shah', '9876501236');
    const later = await make('Later Shah', '9876501237');
    expect((await call(app, owner, 'POST', '/api/leads', { name: 'X', phone: '9876501238', source: 'referral', pipelineId: crypto.randomUUID() })).statusCode).toBe(400);
    const stages = ((await call(app, owner, 'GET', '/api/pipelines')).json().pipelines as Array<{ id: string; stages: Array<{ id: string; name: string }> }>).find((x) => x.id === villas.id)!.stages;
    await call(app, owner, 'POST', `/api/leads/${later.id}/convert`, { stageId: stages[1]!.id });
    expect((await call(app, owner, 'GET', `/api/pipelines/${villas.id}/use`)).json().early).toBe(1);
    expect((await call(app, owner, 'DELETE', `/api/pipelines/${villas.id}`)).statusCode).toBe(400);
    expect((await call(app, owner, 'DELETE', `/api/pipelines/${villas.id}?to=${villas.id}`)).statusCode).toBe(400);
    expect((await call(app, owner, 'DELETE', `/api/pipelines/${villas.id}?to=${home!.id}`)).statusCode).toBe(204);
    const rows = (await call(app, owner, 'GET', '/api/lead-path')).json().leads as Array<{ id: string; name: string; dealId: string; stagesId: string; stageName: string }>;
    expect(rows.find((x) => x.name === 'Early Shah')).toMatchObject({ stagesId: home!.id });
    expect(rows.find((x) => x.name === 'Later Shah')).toMatchObject({ stagesId: home!.id, stageName: 'Negotiation' });
    const at = (await call(app, owner, 'GET', `/api/deals/${rows.find((x) => x.name === 'Later Shah')!.dealId}`)).json();
    expect(JSON.stringify(at)).toContain('pipeline (Villas was deleted)');
    expect(early.id).toBeTruthy();
  });

  it('says a WhatsApp message was only opened, not sent, when it left through the person’s own WhatsApp', async () => {
    const { owner } = await firmWithMember(app, 'admin');
    await classicStages(owner.workspaceId!);
    const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Opened Rao', phone: '9876501277', source: 'referral' })).json().lead;
    await call(app, owner, 'POST', `/api/leads/${l.id}/activities`, { type: 'whatsapp', body: 'Saturday 11 am?' });
    await call(app, owner, 'POST', `/api/leads/${l.id}/activities`, { type: 'note', body: 'Prefers mornings' });
    const { messages } = (await call(app, owner, 'GET', `/api/inbox/lead/${l.id}`)).json() as { messages: Array<{ kind: string; opened: boolean }> };
    const { channels, mayConnect } = (await call(app, owner, 'GET', '/api/inbox/channels')).json() as { mayConnect: boolean; channels: Array<{ key: string; connected: boolean }> };
    expect(mayConnect).toBe(true);
    expect(channels.map((c) => [c.key, c.connected])).toEqual([['whatsapp', false], ['instagram', false], ['messenger', false]]);
    expect(messages.map((m) => [m.kind, m.opened])).toEqual([['out', true], ['note', false]]);
  });
});
