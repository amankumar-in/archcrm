import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { call, firmWithMember, freshApp, signUp, classicStages, type Client } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

describe('pipeline and deals', () => {
  let owner: Client;
  let designer: Client;
  let stages: Array<{ id: string; name: string; kind: string }>;
  let dealId: string;

  it('creates default pipelines on first use', async () => {
    ({ owner, member: designer } = await firmWithMember(app, 'designer'));
    const res = (await call(app, owner, 'GET', '/api/pipelines')).json();
    expect(res.pipelines.map((p: { name: string }) => p.name)).toEqual(['Residential', 'Commercial']);
    expect(res.pipelines[0].stages.map((s: { name: string }) => s.name)).toEqual(['Prospect', 'Site visit', 'Quotation sent', 'Booked', 'Lost']);
    // The rest of these tests were written against the longer set.
    await classicStages(owner.workspaceId!);
    stages = (await call(app, owner, 'GET', '/api/pipelines')).json().pipelines[0].stages;
    expect(stages.map((s) => s.name)).toEqual(['Site visit', 'Design brief', 'Quotation sent', 'Negotiation', 'Booked', 'Lost']);
  });

  it('converts a lead once, marks it qualified and links both ways', async () => {
    const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Kavya Iyer', phone: '9812345678', source: 'google_ads' })).json().lead;
    const first = await call(app, owner, 'POST', `/api/leads/${l.id}/convert`, { value: 1200000 });
    expect(first.statusCode).toBe(201);
    dealId = first.json().deal.id;
    expect(first.json().deal).toMatchObject({ number: 1, name: 'Kavya Iyer', value: 1200000, stageId: stages[0]!.id });
    const again = await call(app, owner, 'POST', `/api/leads/${l.id}/convert`, {});
    expect(again.json()).toMatchObject({ existing: true, deal: { id: dealId } });
    const leadDetail = (await call(app, owner, 'GET', `/api/leads/${l.id}`)).json();
    expect(leadDetail.lead.status).toBe('converted');
    expect(leadDetail.lead.nextFollowUpAt).toBeNull();
    expect(leadDetail.deal.number).toBe(1);
  });

  it('moves deals between stages and needs a reason to mark lost', async () => {
    const lost = stages.find((s) => s.kind === 'lost')!;
    expect((await call(app, owner, 'PATCH', `/api/deals/${dealId}`, { stageId: lost.id })).statusCode).toBe(400);
    const moved = await call(app, owner, 'PATCH', `/api/deals/${dealId}`, { stageId: stages[3]!.id });
    expect(moved.statusCode).toBe(200);
    const lostOk = await call(app, owner, 'PATCH', `/api/deals/${dealId}`, { stageId: lost.id, lostReason: 'price' });
    expect(lostOk.json().deal.closedAt).not.toBeNull();
    const detail = (await call(app, owner, 'GET', `/api/deals/${dealId}`)).json();
    expect(detail.activities[0].body).toBe('Moved from Negotiation to Lost (Price too high)');
  });

  it('needs value and booking advance to mark booked', async () => {
    const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Arjun Kapoor', phone: '9811122233', source: 'referral' })).json().lead;
    const d = (await call(app, owner, 'POST', `/api/leads/${l.id}/convert`, {})).json().deal;
    const won = stages.find((s) => s.kind === 'won')!;
    expect((await call(app, owner, 'PATCH', `/api/deals/${d.id}`, { stageId: won.id })).json().message).toBe('Enter the value to mark it booked.');
    expect((await call(app, owner, 'PATCH', `/api/deals/${d.id}`, { stageId: won.id, value: 500000 })).json().message).toBe('Enter the advance received.');
    expect((await call(app, owner, 'PATCH', `/api/deals/${d.id}`, { stageId: won.id, value: 500000, advanceAmount: 900000 })).statusCode).toBe(400);
    const ok = await call(app, owner, 'PATCH', `/api/deals/${d.id}`, { stageId: won.id, value: 500000, advanceAmount: 50000 });
    expect(ok.json().deal).toMatchObject({ advanceAmount: 50000, value: 500000 });
    expect(ok.json().deal.bookedOn).not.toBeNull();
  });

  it('creates a deal with a new client as a lead, and refuses a deal with no client', async () => {
    expect((await call(app, owner, 'POST', '/api/deals', { name: 'No client', stageId: stages[0]!.id })).statusCode).toBe(400);
    const res = await call(app, owner, 'POST', '/api/deals', { name: 'Office fit-out', stageId: stages[0]!.id, contact: { name: 'Divya Menon', phone: '9845012345', source: 'walk_in' } });
    expect(res.statusCode).toBe(201);
    const detail = (await call(app, owner, 'GET', `/api/deals/${res.json().deal.id}`)).json();
    expect(detail.lead).toMatchObject({ name: 'Divya Menon', phone: '+919845012345' });
  });

  it('keeps designers to view only and own records', async () => {
    expect((await call(app, designer, 'GET', '/api/deals')).json().deals).toHaveLength(0);
    expect((await call(app, designer, 'GET', `/api/deals/${dealId}`)).statusCode).toBe(404);
    expect((await call(app, designer, 'POST', '/api/deals', { name: 'X', stageId: stages[0]!.id })).statusCode).toBe(403);
  });

  it('refuses stages from another firm', async () => {
    const other = await firmWithMember(app, 'sales');
    await classicStages(other.owner.workspaceId!);
    expect((await call(app, other.owner, 'POST', '/api/deals', { name: 'X', stageId: stages[0]!.id })).statusCode).toBe(400);
  });
});

describe('deal value and advance', () => {
  it('keeps the value at least the advance and lets the advance be corrected', async () => {
    const { owner } = await firmWithMember(app, 'accounts');
    await classicStages(owner.workspaceId!);
    const stages = (await call(app, owner, 'GET', '/api/pipelines')).json().pipelines[0].stages as Array<{ id: string; kind: string }>;
    const won = stages.find((s) => s.kind === 'won')!;
    const d = (await call(app, owner, 'POST', '/api/deals', { name: 'Advance test', stageId: stages[0]!.id, contact: { name: 'A', phone: '9000022222', source: 'website' } })).json().deal;
    await call(app, owner, 'PATCH', `/api/deals/${d.id}`, { stageId: won.id, value: 400000, advanceAmount: 100000 });
    expect((await call(app, owner, 'PATCH', `/api/deals/${d.id}`, { value: 50000 })).statusCode).toBe(400);
    const fixed = await call(app, owner, 'PATCH', `/api/deals/${d.id}`, { advanceAmount: 120000 });
    expect(fixed.json().deal.advanceAmount).toBe(120000);
  });
});

describe('pipeline editor (Pipedrive)', () => {
  it('turns deal probability off, duplicates a pipeline, and deletes only an empty one', async () => {
    const { owner } = await firmWithMember(app, 'site_supervisor');
    await classicStages(owner.workspaceId!);
    const first = (await call(app, owner, 'GET', '/api/pipelines')).json().pipelines[0];
    const put = await call(app, owner, 'PUT', `/api/pipelines/${first.id}`, { name: first.name, probabilityEnabled: false, stages: first.stages.map((s: { id: string; name: string; probability: number; kind: string }) => ({ id: s.id, name: s.name, probability: s.probability, kind: s.kind })) });
    expect(put.statusCode).toBe(200);
    expect(put.json().pipelines[0].probabilityEnabled).toBe(false);

    const dup = await call(app, owner, 'POST', `/api/pipelines/${first.id}/duplicate`);
    expect(dup.statusCode).toBe(201);
    const all = (await call(app, owner, 'GET', '/api/pipelines')).json().pipelines;
    const copy = all.find((p: { id: string }) => p.id === dup.json().pipeline.id);
    expect(copy.name).toBe(`${first.name} (copy)`);
    expect(copy.stages.map((s: { name: string }) => s.name)).toEqual(first.stages.map((s: { name: string }) => s.name));
    expect(copy.probabilityEnabled).toBe(false);

    // A pipeline with a deal cannot be deleted; an empty copy can; the last one never.
    const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Editor Test', phone: '9812300001', source: 'website' })).json().lead;
    await call(app, owner, 'POST', '/api/deals', { leadId: l.id, name: 'Editor deal', stageId: first.stages[0].id });
    expect((await call(app, owner, 'DELETE', `/api/pipelines/${first.id}`)).statusCode).toBe(400);
    expect((await call(app, owner, 'DELETE', `/api/pipelines/${copy.id}`)).statusCode).toBe(204);
  });

  it('Mark as lost saves the comment as a note on the deal', async () => {
    const { owner } = await firmWithMember(app, 'admin');
    await classicStages(owner.workspaceId!);
    const p = (await call(app, owner, 'GET', '/api/pipelines')).json().pipelines[0];
    const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Lost Comment', phone: '9812300002', source: 'website' })).json().lead;
    const dl = (await call(app, owner, 'POST', '/api/deals', { leadId: l.id, name: 'Lost comment deal', stageId: p.stages[0].id })).json().deal;
    const lost = p.stages.find((s: { kind: string }) => s.kind === 'lost');
    const res = await call(app, owner, 'PATCH', `/api/deals/${dl.id}`, { stageId: lost.id, lostReason: 'price', lostComment: 'Went with a cheaper local carpenter' });
    expect(res.statusCode).toBe(200);
    const detail = (await call(app, owner, 'GET', `/api/deals/${dl.id}`)).json();
    expect(detail.activities.some((a: { type: string; body: string }) => a.type === 'note' && a.body === 'Went with a cheaper local carpenter')).toBe(true);
  });

  it('archives deals out of the board, restores a deleted deal with its history, and schedules activities in bulk', async () => {
    const owner = await signUp(app, 'Restore Owner', 'restore-owner@example.com');
    owner.workspaceId = (await call(app, owner, 'POST', '/api/workspaces', { name: 'Restore Studio', firmType: 'interior_design' })).json().workspace.id;
    const p = (await call(app, owner, 'GET', '/api/pipelines')).json().pipelines[0];
    const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Archive Me', phone: '9812300003', source: 'website' })).json().lead;
    const dl = (await call(app, owner, 'POST', '/api/deals', { leadId: l.id, name: 'Archive deal', stageId: p.stages[0].id })).json().deal;
    await call(app, owner, 'POST', `/api/deals/${dl.id}/activities`, { body: 'Measured the living room' });
    const ids = (q: string) => call(app, owner, 'GET', `/api/deals?pipelineId=${p.id}${q}`).then((r) => r.json().deals.map((x: { id: string }) => x.id));

    expect((await call(app, owner, 'POST', '/api/deals/archive', { ids: [dl.id], archived: true })).statusCode).toBe(200);
    expect(await ids('')).not.toContain(dl.id);
    expect(await ids('&archived=1')).toContain(dl.id);
    await call(app, owner, 'POST', '/api/deals/archive', { ids: [dl.id], archived: false });

    const tasks = await call(app, owner, 'POST', '/api/tasks/bulk', { title: 'Send 3D views', targets: [{ dealId: dl.id }] });
    expect(tasks.json().created).toBe(1);

    expect((await call(app, owner, 'DELETE', `/api/deals/${dl.id}`)).statusCode).toBe(204);
    // With its deal gone the lead is open again, and a new deal never reuses the deleted one's number.
    const status = async () => (await call(app, owner, 'GET', `/api/leads/${l.id}`)).json().lead.status;
    expect(await status()).toBe('contacted');
    const other = (await call(app, owner, 'POST', '/api/leads', { name: 'Next One', phone: '9812300004', source: 'website' })).json().lead;
    const next = (await call(app, owner, 'POST', '/api/deals', { leadId: other.id, name: 'Next deal', stageId: p.stages[0].id })).json().deal;
    expect(next.number).toBe(dl.number + 1);
    const deleted = (await call(app, owner, 'GET', '/api/deals/deleted')).json().deals;
    expect(deleted.map((x: { id: string }) => x.id)).toContain(dl.id);
    const back = (await call(app, owner, 'POST', '/api/deals/restore', { ids: [dl.id] })).json();
    expect(back.restored).toBe(1);
    expect(await status()).toBe('converted');
    const again = (await call(app, owner, 'GET', `/api/deals/${dl.id}`)).json();
    expect(again.deal.name).toBe('Archive deal');
    expect(again.activities.some((a: { body: string }) => a.body === 'Measured the living room')).toBe(true);
  });
});
