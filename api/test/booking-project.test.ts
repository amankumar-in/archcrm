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

type Stage = { id: string; name: string; kind: string; probability: number; rottingDays: number | null; requiredFields: string[]; approverIds: string[] };
const newDeal = async (who: Client, name: string, phone: string, extra: Record<string, unknown> = {}) => {
  const l = (await call(app, who, 'POST', '/api/leads', { name, phone, source: 'referral', ...extra })).json().lead;
  const d = (await call(app, who, 'POST', `/api/leads/${l.id}/convert`, {})).json().deal;
  return { lead: l, deal: d };
};
const acceptedQuote = async (who: Client, dealId: string) => {
  const q = (await call(app, who, 'POST', '/api/quotations', { dealId })).json().quotation;
  const put = await call(app, who, 'PUT', `/api/quotations/${q.id}`, { ...q, paymentTerms: '40% booking advance\n50% before installation\n10% on handover', items: [{ section: 'Kitchen', description: 'Base cabinets', unit: 'sqft', quantity: 100, rate: 1500, gstRate: 18 }] });
  expect(put.statusCode, put.body).toBe(200);
  await call(app, who, 'POST', `/api/quotations/${q.id}/status`, { status: 'sent' });
  expect((await call(app, who, 'POST', `/api/quotations/${q.id}/status`, { status: 'accepted' })).statusCode).toBe(200);
  return q.id as string;
};

describe('booking a deal starts its project', () => {
  let owner: Client;
  let designer: Client;
  let won: Stage;
  let pipeline: { id: string; name: string; stages: Stage[] };

  beforeAll(async () => {
    ({ owner, member: designer } = await firmWithMember(app, 'sales'));
    await call(app, owner, 'PATCH', '/api/workspace', { state: 'MH', gstin: '27AAPFU0939F1ZV' });
    pipeline = (await call(app, owner, 'GET', '/api/pipelines')).json().pipelines[0];
    won = pipeline.stages.find((s) => s.kind === 'won')!;
  });

  it('uses the accepted quotation for stages, payment plan and tasks, records the advance and bills it', async () => {
    const { deal, lead } = await newDeal(owner, 'Kavya Iyer', '9812345601');
    await acceptedQuote(owner, deal.id);
    const res = await call(app, owner, 'PATCH', `/api/deals/${deal.id}`, { stageId: won.id, value: 150000, advanceAmount: 70800, bookedOn: '2026-12-20', startProject: { startDate: '2027-01-04', mode: 'upi', reference: 'UTR1' } });
    expect(res.statusCode, res.body).toBe(200);
    const projectId = res.json().project.id;
    const p = (await call(app, owner, 'GET', `/api/projects/${projectId}`)).json();
    expect(p.project.startDate).toBe('2027-01-04');
    expect(p.stages.length).toBeGreaterThan(3);
    expect(p.milestones.map((m: { percent: number }) => Number(m.percent))).toEqual([40, 50, 10]);
    expect(p.payments).toHaveLength(1);
    expect(p.payments[0]).toMatchObject({ amount: 70800, mode: 'upi', reference: 'UTR1' });
    const tasks = (await call(app, owner, 'GET', `/api/tasks?projectId=${projectId}&assigned=all`)).json();
    expect(tasks.tasks[0].title).toBe('Carpentry: Kavya Iyer');
    // Due by the end of the day, so it is not overdue that morning.
    expect(tasks.tasks[0].dueAt).toMatch(/T18:29:00/);
    const inv = (await call(app, owner, 'GET', '/api/invoices')).json().invoices.filter((i: { projectId: string }) => i.projectId === projectId);
    expect(inv).toHaveLength(1);
    expect(inv[0].status).toBe('paid');
    // Pressing it again opens the same project, with one payment and one invoice.
    const again = await call(app, owner, 'POST', '/api/projects', { dealId: deal.id, setUp: true });
    expect(again.json()).toMatchObject({ existing: true, project: { id: projectId } });
    expect((await call(app, owner, 'GET', `/api/projects/${projectId}`)).json().payments).toHaveLength(1);
    // The lead shows the project it became.
    expect((await call(app, owner, 'GET', `/api/leads/${lead.id}`)).json().project.id).toBe(projectId);
  });

  it('books without a project when asked, and starts one later with the usual stages', async () => {
    const { deal } = await newDeal(owner, 'Arjun Kapoor', '9812345602');
    const res = await call(app, owner, 'PATCH', `/api/deals/${deal.id}`, { stageId: won.id, value: 500000, advanceAmount: 50000 });
    expect(res.json().project).toBeNull();
    expect((await call(app, owner, 'GET', `/api/projects?dealId=${deal.id}`)).json().projects).toHaveLength(0);
    const made = await call(app, owner, 'POST', '/api/projects', { dealId: deal.id, setUp: true, startDate: '2027-01-04' });
    expect(made.statusCode, made.body).toBe(201);
    const p = (await call(app, owner, 'GET', `/api/projects/${made.json().project.id}`)).json();
    expect(p.payments[0].amount).toBe(50000);
    expect(p.stages.length).toBeGreaterThan(3);
  });

  it('starts a project from a quotation with no deal, with its advance', async () => {
    const c = (await call(app, owner, 'POST', '/api/contacts', { type: 'client', name: 'Direct Client', phone: '9812345603' })).json().contact;
    const q = (await call(app, owner, 'POST', '/api/quotations', { contactId: c.id })).json().quotation;
    await call(app, owner, 'PUT', `/api/quotations/${q.id}`, { ...q, items: [{ section: 'Kitchen', description: 'Shutters', unit: 'sqft', quantity: 10, rate: 1000, gstRate: 18 }] });
    await call(app, owner, 'POST', `/api/quotations/${q.id}/status`, { status: 'sent' });
    await call(app, owner, 'POST', `/api/quotations/${q.id}/status`, { status: 'accepted' });
    const made = await call(app, owner, 'POST', '/api/projects', { setUp: true, quotationId: q.id, name: 'Direct job', clientName: 'Direct Client', contractValue: 11800, advance: 5000, receivedOn: '2026-12-20', mode: 'cash' });
    expect(made.statusCode, made.body).toBe(201);
    const p = (await call(app, owner, 'GET', `/api/projects/${made.json().project.id}`)).json();
    // Split between the first payment's invoice and what is left for the next one.
    expect(p.payments.reduce((n: number, x: { amount: number }) => n + x.amount, 0)).toBe(5000);
    expect(p.payments[0].mode).toBe('cash');
    const twice = await call(app, owner, 'POST', '/api/projects', { setUp: true, quotationId: q.id, name: 'Direct job', clientName: 'Direct Client' });
    expect(twice.json()).toMatchObject({ existing: true, project: { id: made.json().project.id } });
  });

  it('holds a stage that needs approval, lists it for the approver, and starts the project once approved', async () => {
    const me = (await call(app, owner, 'GET', '/api/me')).json().user.id;
    const put = await call(app, owner, 'PUT', `/api/pipelines/${pipeline.id}`, { name: pipeline.name, stages: pipeline.stages.map((s) => ({ id: s.id, name: s.name, probability: s.probability, kind: s.kind, rottingDays: s.rottingDays, requiredFields: s.requiredFields, ...(s.id === won.id ? { approverIds: [me] } : {}) })) });
    expect(put.statusCode, put.body).toBe(200);
    const { deal } = await newDeal(owner, 'Held Client', '9812345604');
    const people = (await call(app, owner, 'GET', '/api/members')).json().members as Array<{ userId: string }>;
    await call(app, owner, 'PATCH', `/api/deals/${deal.id}`, { ownerId: people.find((m) => m.userId !== me)!.userId });
    const body = { stageId: won.id, value: 300000, advanceAmount: 30000 };
    const held = await call(app, designer, 'PATCH', `/api/deals/${deal.id}`, body);
    expect(held.statusCode, held.body).toBe(202);
    expect(held.json().held).toContain('Asha Rao');
    expect((await call(app, designer, 'GET', `/api/deals/${deal.id}`)).json()).toMatchObject({ deal: { stageId: deal.stageId }, approval: { stageName: won.name, mine: true, canDecide: false } });
    // Starting the project does not go round the approval.
    const round = await call(app, designer, 'POST', '/api/projects', { dealId: deal.id });
    expect(round.statusCode).toBeGreaterThanOrEqual(400);
    expect((await call(app, designer, 'POST', `/api/deals/${deal.id}/approval`, { decision: 'approve' })).statusCode).toBe(403);
    expect((await call(app, designer, 'GET', '/api/approvals')).json().approvals).toEqual([]);
    const mine = (await call(app, owner, 'GET', '/api/approvals')).json().approvals;
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ kind: 'deal', id: deal.id, detail: won.name });
    expect((await call(app, owner, 'GET', '/api/dashboard/home')).json().attention[0]).toMatchObject({ kind: 'approval', id: deal.id });
    // Sent back, then asked again and approved.
    expect((await call(app, owner, 'POST', `/api/deals/${deal.id}/approval`, { decision: 'reject', note: 'Collect 50% first' })).statusCode).toBe(200);
    expect((await call(app, owner, 'GET', `/api/deals/${deal.id}`)).json()).toMatchObject({ approval: null, deal: { stageId: deal.stageId } });
    await call(app, designer, 'PATCH', `/api/deals/${deal.id}`, { ...body, advanceAmount: 150000 });
    const ok = await call(app, owner, 'POST', `/api/deals/${deal.id}/approval`, { decision: 'approve' });
    expect(ok.statusCode, ok.body).toBe(200);
    expect(ok.json().deal).toMatchObject({ stageId: won.id, advanceAmount: 150000 });
    expect((await call(app, owner, 'GET', '/api/approvals')).json().approvals).toEqual([]);
    // An owner moves deals in without asking.
    const { deal: d2 } = await newDeal(owner, 'Owner Client', '9812345605');
    const direct = await call(app, owner, 'PATCH', `/api/deals/${d2.id}`, { ...body, startProject: { startDate: '2027-02-01' } });
    expect(direct.statusCode).toBe(200);
    expect(direct.json().project.id).toBeTruthy();
  });

  it('works out referral commission on a booked deal and records it as a bill once', async () => {
    const partner = (await call(app, owner, 'POST', '/api/contacts', { type: 'channel_partner', name: 'Skyline Builders', phone: '9811100000', commissionPercent: 5 })).json().contact;
    const { deal } = await newDeal(owner, 'Referred Client', '9812345606', { referredById: partner.id });
    const get = async () => (await call(app, owner, 'GET', `/api/commissions?dealId=${deal.id}`)).json().commissions[0];
    expect((await get()).status).toBe('expected');
    expect((await call(app, owner, 'POST', `/api/commissions/${deal.id}/bill`)).statusCode).toBe(400);
    await acceptedQuote(owner, deal.id);
    await call(app, owner, 'PATCH', `/api/deals/${deal.id}`, { stageId: won.id, value: 150000, advanceAmount: 10000, startProject: {} });
    expect(await get()).toMatchObject({ status: 'due', percent: 5, base: 150000, amount: 7500 });
    expect((await call(app, designer, 'GET', '/api/commissions')).statusCode).toBe(403);
    await call(app, owner, 'PUT', `/api/commissions/${deal.id}`, { percent: 20, base: 150000 });
    const made = await call(app, owner, 'POST', `/api/commissions/${deal.id}/bill`);
    expect(made.statusCode, made.body).toBe(201);
    // Above ₹20,000 in the year, so 2% TDS comes off.
    expect(made.json().bill).toMatchObject({ vendorId: partner.id, taxable: 30000, tdsAmount: 600 });
    expect(made.json().bill.projectId).toBeTruthy();
    expect(made.json().commission.status).toBe('billed');
    expect((await call(app, owner, 'POST', `/api/commissions/${deal.id}/bill`)).statusCode).toBe(400);
    expect((await call(app, owner, 'PUT', `/api/commissions/${deal.id}`, { waived: true })).statusCode).toBe(400);
  });

  it('takes a lead with only an e-mail, and refuses one with neither', async () => {
    const bad = await call(app, owner, 'POST', '/api/leads', { name: 'Nobody', source: 'website' });
    expect(bad.statusCode).toBe(400);
    const l = await call(app, owner, 'POST', '/api/leads', { name: 'Mail Only', email: 'mail.only@example.com', source: 'website' });
    expect(l.statusCode, l.body).toBe(201);
    expect(l.json().lead.phone).toBeNull();
    expect((await call(app, owner, 'PATCH', `/api/leads/${l.json().lead.id}`, { email: null })).statusCode).toBe(400);
    const list = (await call(app, owner, 'GET', '/api/leads?q=Mail%20Only')).json();
    expect(JSON.stringify(list)).toContain('mail.only@example.com');
    // Becoming a deal keeps the e-mail on the client.
    const d = await call(app, owner, 'POST', `/api/leads/${l.json().lead.id}/convert`, {});
    expect(d.statusCode, d.body).toBe(201);
  });

  it('finds expenses in search by what they were for and by number', async () => {
    const e = await call(app, owner, 'POST', '/api/expenses', { date: '2026-12-20', amount: 850, description: 'Tempo for plywood', costCode: 'Carpentry', mode: 'cash', paidThrough: 'Petty cash' });
    expect(e.statusCode, e.body).toBe(201);
    for (const q of ['tempo', `EXP-${e.json().expense.number}`]) {
      const g = (await call(app, owner, 'GET', `/api/search?q=${q}`)).json().groups.find((x: { type: string }) => x.type === 'expenses');
      expect(g?.hits[0]?.id, q).toBe(e.json().expense.id);
    }
    expect((await call(app, designer, 'GET', '/api/search?q=tempo')).json().groups.some((x: { type: string }) => x.type === 'expenses')).toBe(false);
  });
});
