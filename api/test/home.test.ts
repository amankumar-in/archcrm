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

describe('home and menu figures', () => {
  let owner: Client;
  let ownerId: string;

  it('lists every overdue task on Home, not only the first few', async () => {
    ({ owner } = await firmWithMember(app, 'designer'));
    const members = (await call(app, owner, 'GET', '/api/members')).json().members as Array<{ userId: string; roleKey: string }>;
    ownerId = members.find((m) => m.roleKey === 'owner')!.userId;
    const past = new Date(Date.now() - 3 * 86_400_000).toISOString();
    for (let i = 0; i < 9; i++) await call(app, owner, 'POST', '/api/tasks', { title: `Late ${i}`, dueAt: past, assignedTo: ownerId });
    const home = (await call(app, owner, 'GET', '/api/dashboard/home')).json();
    expect(home.attention.filter((a: { kind: string }) => a.kind === 'task')).toHaveLength(9);
  });

  it('counts overdue snags beside Tasks, as the Tasks page lists them', async () => {
    const lead = (await call(app, owner, 'POST', '/api/leads', { name: 'Kavita Joshi', phone: '9822000011', source: 'walk_in' })).json().lead;
    const made = await call(app, owner, 'POST', '/api/projects', { name: 'Joshi residence', leadId: lead.id, clientName: 'Kavita Joshi' });
    expect(made.statusCode, made.body).toBeLessThan(300);
    const project = made.json().project;
    const snag = await call(app, owner, 'POST', `/api/projects/${project.id}/punch`, { title: 'Shutter not aligned', assigneeId: ownerId, dueDate: '2020-01-01' });
    expect(snag.statusCode).toBe(201);
    expect((await call(app, owner, 'GET', '/api/figures/menu')).json().tasks).toBe(10);
  });

  it('totals the open deals of every pipeline', async () => {
    const pipelines = (await call(app, owner, 'GET', '/api/pipelines')).json().pipelines as Array<{ id: string; name: string; stages: Array<{ id: string; kind: string }> }>;
    const second = pipelines[1] ?? (await call(app, owner, 'POST', '/api/pipelines', { name: 'Commercial' })).json().pipeline;
    const made = await call(app, owner, 'POST', '/api/deals', { name: 'Office fit out', pipelineId: second.id, stageId: second.stages.find((x: { kind: string }) => x.kind === 'open')!.id, value: 350000, contact: { name: 'Ishaan Mehta', phone: '9822000012', source: 'walk_in' } });
    expect(made.statusCode, made.body).toBe(201);
    const dash = (await call(app, owner, 'GET', '/api/dashboard')).json();
    expect(dash.otherPipelines).toEqual([expect.objectContaining({ id: second.id, count: 1, value: 350000 })]);
  });

  it('lists a promised call in Tasks until it is logged, and counts a late one', async () => {
    const past = new Date(Date.now() - 86_400_000).toISOString();
    const made = await call(app, owner, 'POST', '/api/leads', { name: 'Hetal Shah', phone: '9822000013', source: 'walk_in', ownerId, nextFollowUpAt: past });
    const lead = made.json().lead;
    const before = (await call(app, owner, 'GET', '/api/figures/menu')).json().tasks;
    const find = async (query: string) => (await call(app, owner, 'GET', `/api/task-board?${query}`)).json().tasks.filter((x: { kind: string }) => x.kind === 'followup');
    for (const query of ['scope=mine', 'scope=all&q=hetal', 'scope=all&q=call%20hetal', 'scope=mine&due=overdue']) {
      expect(await find(query), query).toEqual([expect.objectContaining({ title: 'Call Hetal Shah', leadId: lead.id, assignedTo: ownerId })]);
    }
    expect(await find('scope=watching')).toEqual([]);
    await call(app, owner, 'POST', `/api/leads/${lead.id}/activities`, { type: 'call', outcome: 'connected', nextFollowUpAt: null });
    expect(await find('scope=mine')).toEqual([]);
    expect((await call(app, owner, 'GET', '/api/figures/menu')).json().tasks).toBe(before - 1);
  });
});

describe('client updates', () => {
  it('shows a client’s yes first, says it in words, and drops it once the job is started', async () => {
    const { owner, member } = await firmWithMember(app, 'sales');
    await call(app, owner, 'PATCH', '/api/workspace', { state: 'MH' });
    const lead = (await call(app, member, 'POST', '/api/leads', { name: 'Lakshmi Iyengar', phone: '9822000101', source: 'referral' })).json().lead;
    const q = (await call(app, member, 'POST', '/api/quotations', { leadId: lead.id })).json().quotation;
    const saved = await call(app, member, 'PUT', `/api/quotations/${q.id}`, { title: 'Iyengar 2 BHK', quoteDate: q.quoteDate, placeOfSupply: 'MH', clientName: 'Lakshmi Iyengar', items: [{ section: '', description: 'Kitchen', unit: 'lumpsum', quantity: 1, rate: 100000, gstRate: 18 }] });
    expect(saved.statusCode, saved.body).toBe(200);
    const { token } = (await call(app, member, 'POST', `/api/quotations/${q.id}/share`, {})).json();
    const said = await app.inject({ method: 'POST', url: `/api/public/quotations/${token}/decision`, payload: { decision: 'accepted', name: 'Lakshmi Iyengar' } });
    expect(said.statusCode, said.body).toBe(200);

    for (const who of [owner, member]) {
      const home = (await call(app, who, 'GET', '/api/dashboard/home')).json();
      expect(home.updates).toEqual([expect.objectContaining({ kind: 'accepted', name: 'Lakshmi Iyengar', amount: 118000, quotationId: q.id })]);
      const bell = (await call(app, who, 'GET', '/api/notifications')).json().notifications;
      const note = bell.find((n: { kind: string }) => n.kind === 'accepted');
      expect(note).toMatchObject({ action: 'Lakshmi Iyengar accepted the quotation, ₹1,18,000', actorName: null, fromClient: true, step: { kind: 'accepted', quotationId: q.id } });
    }
    // The lead keeps its stage and says the quotation is accepted; no staff name is put on what the client did.
    const row = (await call(app, member, 'GET', '/api/lead-path')).json().leads.find((r: { leadId: string }) => r.leadId === lead.id);
    expect(row).toMatchObject({ stageName: 'Quotation sent', quoteAccepted: true });
    const notes = (await pool.query(`select a.created_by from deal_activity a join deal d on d.id = a.deal_id where d.lead_id = $1 and a.body like '%accepted%'`, [lead.id])).rows;
    expect(notes).toEqual([{ created_by: null }]);

    const dealId = (await call(app, owner, 'GET', `/api/quotations/${q.id}`)).json().quotation.dealId;
    const started = await call(app, owner, 'POST', '/api/projects', { dealId });
    expect(started.statusCode, started.body).toBeLessThan(300);
    const after = (await call(app, owner, 'GET', '/api/dashboard/home')).json();
    expect(after.updates).toEqual([]);
  });

  it('keeps a client’s no on Home until someone has rung them', async () => {
    const { owner } = await firmWithMember(app, 'accounts');
    await call(app, owner, 'PATCH', '/api/workspace', { state: 'MH' });
    const lead = (await call(app, owner, 'POST', '/api/leads', { name: 'Sunita Bhosale', phone: '9822000102', source: 'referral' })).json().lead;
    const q = (await call(app, owner, 'POST', '/api/quotations', { leadId: lead.id })).json().quotation;
    await call(app, owner, 'PUT', `/api/quotations/${q.id}`, { title: 'x', quoteDate: q.quoteDate, placeOfSupply: 'MH', clientName: 'Sunita Bhosale', items: [{ section: '', description: 'Kitchen', unit: 'lumpsum', quantity: 1, rate: 100000, gstRate: 18 }] });
    const { token } = (await call(app, owner, 'POST', `/api/quotations/${q.id}/share`, {})).json();
    await app.inject({ method: 'POST', url: `/api/public/quotations/${token}/decision`, payload: { decision: 'rejected', name: 'Sunita Bhosale' } });
    const updates = async () => (await call(app, owner, 'GET', '/api/dashboard/home')).json().updates;
    expect(await updates()).toEqual([expect.objectContaining({ kind: 'declined', leadId: lead.id })]);
    await call(app, owner, 'POST', `/api/leads/${lead.id}/activities`, { type: 'call', outcome: 'connected' });
    expect(await updates()).toEqual([]);
  });
});
