// The money at the moment of booking: one meaning for a lead's value, nothing billed unasked, and nothing billed twice.
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
let owner: Client;
let won: string;
beforeAll(async () => {
  app = await freshApp();
  ({ owner } = await firmWithMember(app, 'accounts'));
  await call(app, owner, 'PATCH', '/api/workspace', { state: 'MH', gstin: '27AAPFU0939F1ZV' });
  won = (await call(app, owner, 'GET', '/api/pipelines')).json().pipelines[0].stages.find((s: { kind: string }) => s.kind === 'won').id;
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

let phone = 9812300100;
const get = async (url: string) => (await call(app, owner, 'GET', url)).json();
const post = (url: string, body: object = {}) => call(app, owner, 'POST', url, body);
const newLead = async (name: string) => {
  const l = (await post('/api/leads', { name, phone: String(++phone), source: 'referral', city: 'Pune' })).json().lead;
  const d = (await post(`/api/leads/${l.id}/convert`, {})).json().deal;
  return { leadId: l.id as string, dealId: d.id as string };
};
const quoteFor = async (from: Record<string, unknown>, status: 'draft' | 'sent' | 'accepted' = 'accepted', extra: Record<string, unknown> = {}) => {
  const q = (await post('/api/quotations', from)).json().quotation;
  const put = await call(app, owner, 'PUT', `/api/quotations/${q.id}`, { ...q, paymentTerms: '40% advance\n60% on handover', items: [{ section: 'Kitchen', description: 'Cabinets', unit: 'nos', quantity: 1, rate: 100000, gstRate: 18 }], ...extra });
  expect(put.statusCode, put.body).toBe(200);
  if (status !== 'draft') await post(`/api/quotations/${q.id}/status`, { status: 'sent' });
  if (status === 'accepted') expect((await post(`/api/quotations/${q.id}/status`, { status: 'accepted' })).statusCode).toBe(200);
  return q as { id: string; number: number };
};
const book = async (dealId: string, value: number, advanceAmount: number) => {
  const res = await call(app, owner, 'PATCH', `/api/deals/${dealId}`, { stageId: won, value, advanceAmount, bookedOn: '2026-12-20', startProject: { startDate: '2026-12-21', mode: 'upi', reference: 'UTR-BOOK-1' } });
  expect(res.statusCode, res.body).toBe(200);
  return res.json().project.id as string;
};
const invoicesOf = async (projectId: string) => (await get(`/api/invoices?projectId=${projectId}`)).invoices as Array<{ id: string; kind: string; status: string; number: string | null }>;

describe('booking from a lead with only an empty draft quotation', () => {
  it('adds GST to a value kept before GST, records the advance and bills nothing', async () => {
    const { dealId } = await newLead('Hetal Shah');
    const draft = (await post('/api/quotations', { dealId })).json().quotation;
    const projectId = await book(dealId, 1_200_000, 100_000);
    const p = await get(`/api/projects/${projectId}`);
    const contactId = p.project.contactId as string;
    expect(p.project.contractValue).toBe(1_416_000);
    expect(p.figures).toMatchObject({ contract: 1_416_000, contractBeforeGst: 1_200_000, received: 100_000, billed: 0, unapplied: 100_000 });
    expect(p.milestones.reduce((s: number, m: { due: number }) => s + m.due, 0)).toBe(1_416_000);
    expect(p.milestones[0]).toMatchObject({ label: 'Advance', due: 141_600, received: 100_000, invoice: null, canBill: true });
    expect(await invoicesOf(projectId)).toEqual([]);
    // The lead keeps its own value, and the reports agree with it.
    expect((await get(`/api/deals/${dealId}`)).deal.value).toBe(1_200_000);
    // The client's page says what is billed and what is due but not billed.
    expect((await get(`/api/contacts/${contactId}`)).money).toMatchObject({ due: 0, dueNotBilled: 41_600, received: 100_000, advanceUnused: 100_000 });
    // An empty draft can't be billed or accepted.
    expect((await post('/api/invoices', { quotationId: draft.id })).statusCode).toBe(400);
    expect((await post(`/api/quotations/${draft.id}/invoice`)).statusCode).toBe(400);

    // The step is billed when someone asks, once, and takes the advance.
    const made = await post('/api/invoices', { projectId, milestoneId: p.milestones[0].id });
    expect(made.statusCode, made.body).toBe(201);
    const inv = made.json().invoice;
    const twice = await post('/api/invoices', { projectId, milestoneId: p.milestones[0].id });
    expect(twice.statusCode).toBe(409);
    expect(twice.json().message).toContain('already has a draft invoice');
    expect((await post(`/api/invoices/${inv.id}/issue`)).statusCode).toBe(200);
    const after = await get(`/api/projects/${projectId}`);
    expect(after.milestones[0]).toMatchObject({ received: 100_000, canBill: false, invoice: { id: inv.id, status: 'partly_paid', kind: 'tax' } });
    expect((await get(`/api/invoices/${inv.id}`)).balance).toBeCloseTo(41_600, 0);
    const money = (await get(`/api/contacts/${contactId}`)).money;
    expect(money.due).toBeCloseTo(41_600, 0);
    expect(money.dueNotBilled).toBeLessThan(1);
    expect(money.received).toBe(100_000);
    const st = await get(`/api/contacts/${contactId}/statement?from=2026-04-01&to=2027-03-31`);
    expect(st.closing).toBeCloseTo(41_600, 0);
    // The next step is billed on its own.
    expect((await post('/api/invoices', { projectId, milestoneId: p.milestones[1].id })).statusCode).toBe(201);
  });

  it('keeps a value that is already with GST as the contract', async () => {
    await call(app, owner, 'PATCH', '/api/workspace', { dealValueIncludesGst: true });
    const { dealId } = await newLead('With Gst');
    const p = await get(`/api/projects/${await book(dealId, 1_200_000, 50_000)}`);
    expect(p.project.contractValue).toBe(1_200_000);
    await call(app, owner, 'PATCH', '/api/workspace', { dealValueIncludesGst: false });
  });

  it('takes an advance up to the value with GST, and no more', async () => {
    const { dealId } = await newLead('Full Advance');
    const over = await call(app, owner, 'PATCH', `/api/deals/${dealId}`, { stageId: won, value: 100_000, advanceAmount: 118_001 });
    expect(over.statusCode).toBe(400);
    expect((await call(app, owner, 'PATCH', `/api/deals/${dealId}`, { stageId: won, value: 100_000, advanceAmount: 118_000 })).statusCode).toBe(200);
  });
});

describe('one job is billed once', () => {
  it('refuses a second invoice for a quotation, whoever asks and however fast', async () => {
    const c = (await post('/api/contacts', { type: 'client', name: 'Twice Client', city: 'Pune', phone: String(++phone) })).json().contact;
    const q = await quoteFor({ contactId: c.id });
    const both = await Promise.all([post(`/api/quotations/${q.id}/invoice`), post(`/api/quotations/${q.id}/invoice`), post('/api/invoices', { quotationId: q.id })]);
    expect(both.filter((r) => r.statusCode < 300)).toHaveLength(1);
    expect(both.filter((r) => r.statusCode === 409)).toHaveLength(2);
    const made = both.find((r) => r.statusCode < 300)!.json().invoice;
    // A project started from it knows the invoice covers every step.
    const project = (await post('/api/projects', { setUp: true, quotationId: q.id, name: 'Twice', clientName: 'Twice Client' })).json().project;
    const p = await get(`/api/projects/${project.id}`);
    for (const m of p.milestones) expect(m).toMatchObject({ canBill: false, invoice: { id: made.id } });
    expect((await post('/api/invoices', { projectId: project.id, milestoneId: p.milestones[0].id })).statusCode).toBe(409);
    expect((await invoicesOf(project.id)).map((i) => i.id)).toEqual([made.id]);
    // Deleted, the quotation can be converted again.
    expect((await call(app, owner, 'DELETE', `/api/invoices/${made.id}`)).statusCode).toBe(204);
    expect((await get(`/api/quotations/${q.id}`)).quotation.invoicedAt).toBeNull();
    // Billed by a step first, the whole quotation is refused.
    expect((await post('/api/invoices', { projectId: project.id, milestoneId: p.milestones[0].id })).statusCode).toBe(201);
    expect((await post(`/api/quotations/${q.id}/invoice`)).statusCode).toBe(409);
  });

  it('shows an advance invoice raised before the project on the first step, with its money', async () => {
    const { dealId } = await newLead('Asked First');
    const q = await quoteFor({ dealId }, 'accepted', { retainerPercent: 40 });
    const ret = (await get('/api/invoices?tab=retainer')).invoices.find((i: { clientName: string }) => i.clientName === 'Asked First');
    expect(ret.total).toBe(47_200);
    const project = (await post('/api/projects', { setUp: true, dealId })).json().project;
    let p = await get(`/api/projects/${project.id}`);
    expect(p.project.contractValue).toBe(118_000);
    expect(p.milestones[0]).toMatchObject({ due: 47_200, received: 0, canBill: false, invoice: { id: ret.id, kind: 'retainer' } });
    expect((await post(`/api/invoices/${ret.id}/payments`, { amount: 47200, receivedOn: '2026-12-21', mode: 'upi', reference: 'UTR-ASKED' })).statusCode).toBe(201);
    p = await get(`/api/projects/${project.id}`);
    expect(p.milestones[0]).toMatchObject({ received: 47_200, canBill: true });
    expect(p.figures).toMatchObject({ received: 47_200, billed: 0 });
    expect(q.id).toBeTruthy();
  });

  it('puts an advance taken at booking on the advance invoice that asked for it', async () => {
    const { dealId } = await newLead('Asked Then Paid');
    const q = await quoteFor({ dealId }, 'accepted', { retainerPercent: 40 });
    const projectId = await book(dealId, 100_000, 50_000);
    const p = await get(`/api/projects/${projectId}`);
    // ₹47,200 on the advance invoice, the rest on the project: ₹50,000 in all, and nothing left unpaid.
    expect(p.received).toBe(50_000);
    expect(p.figures).toMatchObject({ received: 50_000, due: 0, billed: 0 });
    const ret = (await invoicesOf(projectId))[0]!;
    expect(ret).toMatchObject({ kind: 'retainer', status: 'paid' });
    const money = (await get(`/api/contacts/${p.project.contactId}`)).money;
    expect(money).toMatchObject({ received: 50_000, due: 0, advanceUnused: 50_000 });
    expect((await get(`/api/contacts/${p.project.contactId}/statement?from=2026-04-01&to=2027-03-31`)).closing).toBe(-50_000);
    expect(q.id).toBeTruthy();
  });
});
