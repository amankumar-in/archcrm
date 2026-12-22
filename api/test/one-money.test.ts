// One job, one story: the same steps, tax and "what is left to pay" on the quotation, the project, its invoices and every
// page the client opens. Nobody is asked for money that has come in.
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db, pool } from '../src/db/client.js';
import { invoice, quotation } from '../src/db/schema/index.js';
import { repairPlace } from '../src/lib/repair-place.js';
import { stateFromAddress } from '../src/modules/india.js';
import { paymentSteps } from '../src/modules/quote-math.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
let owner: Client;
let phone = 9812500100;
const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
const TERMS = '50% advance\n40% when materials reach site\n10% on handover';
const get = async (url: string) => (await call(app, owner, 'GET', url)).json();
const post = async (url: string, body: object = {}) => {
  const r = await call(app, owner, 'POST', url, body);
  expect(r.statusCode, `${url} ${r.body}`).toBeLessThan(300);
  return r.json();
};
const open = async (url: string) => (await app.inject({ method: 'GET', url })).json();

beforeAll(async () => {
  app = await freshApp();
  ({ owner } = await firmWithMember(app, 'accounts'));
  await call(app, owner, 'PATCH', '/api/workspace', { state: 'MH', gstin: '27AAPFU0939F1ZV' });
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

async function draft(name: string, siteAddress: string, rate = 339802.5, extra: object = {}) {
  const c = (await post('/api/contacts', { type: 'client', name, phone: String(++phone) })).contact;
  const q = (await post('/api/quotations', { contactId: c.id })).quotation;
  const body = { ...q, placeChosen: undefined, siteAddress, paymentTerms: TERMS, items: [{ section: 'Home', description: 'Interiors', unit: 'nos', quantity: 1, rate, gstRate: 18 }], ...extra };
  const put = await call(app, owner, 'PUT', `/api/quotations/${q.id}`, body);
  expect(put.statusCode, put.body).toBe(200);
  return { contactId: c.id as string, quoteId: q.id as string, body };
}
async function book(name: string, siteAddress: string, advance: number, rate?: number) {
  const d = await draft(name, siteAddress, rate);
  const token = (await post(`/api/quotations/${d.quoteId}/share`)).token as string;
  await post(`/api/quotations/${d.quoteId}/status`, { status: 'accepted', advanceReceived: true });
  const projectId = (await post('/api/projects', { setUp: true, quotationId: d.quoteId, name, clientName: name, contactId: d.contactId, siteAddress, contractValue: Math.round((await get(`/api/quotations/${d.quoteId}`)).quotation.total), advance: advance || null, receivedOn: today, mode: 'upi' })).project.id as string;
  return { ...d, token, projectId };
}
/** What the client is asked for on each page they can open. */
async function asked(j: { contactId: string; token: string; projectId: string }) {
  const quote = await open(`/api/public/quotations/${j.token}`);
  const page = await open(`/api/public/projects/${(await post(`/api/projects/${j.projectId}/client-link`)).token}`);
  const portal = await open(`/api/public/portal/${(await post(`/api/contacts/${j.contactId}/portal`)).token}`);
  return { quote: quote.money.due as number, page: page.payments.due as number, portal: portal.payable as number, steps: quote.money.steps as Array<{ amount: number; received: number }>, pageSteps: page.payments.schedule as Array<{ amount: number; received: number }>, payments: page.payments };
}

describe('payment steps', () => {
  it('add up to the total, whatever the rounding, and are the same rupees everywhere', async () => {
    expect(paymentSteps(TERMS, 400967).map((s) => s.amount)).toEqual([200484, 160387, 40096]);
    const j = await book('Nisha Trivedi', 'B-1204 Sun Sky Park, Bopal, Ahmedabad', 200484);
    const a = await asked(j);
    expect(a.steps.map((s) => s.amount)).toEqual([200484, 160387, 40096]);
    expect(a.pageSteps.map((s) => s.amount)).toEqual([200484, 160387, 40096]);
    expect((await get(`/api/projects/${j.projectId}`)).milestones.map((m: { due: number }) => m.due)).toEqual([200484, 160387, 40096]);
  });
});

describe('what a client is asked for', () => {
  it('nothing once the advance is in, what is left when part is in, on every page', async () => {
    const full = await book('Paid Client', 'Kharadi, Pune 411014', 200484);
    expect(await asked(full)).toMatchObject({ quote: 0, page: 0, portal: 0 });
    const part = await book('Part Client', 'Kharadi, Pune 411014', 100000);
    expect(await asked(part)).toMatchObject({ quote: 100484, page: 100484, portal: 100484 });
    // Billed: the draft already knows the advance it will use, so its message asks only for the rest.
    const step = (await get(`/api/projects/${part.projectId}`)).milestones[0];
    const inv = (await post('/api/invoices', { projectId: part.projectId, milestoneId: step.id })).invoice;
    expect((await get(`/api/invoices/${inv.id}`)).ask).toEqual({ due: 100484, account: 0 });
    await post(`/api/invoices/${inv.id}/issue`);
    expect((await get(`/api/invoices/${inv.id}`)).ask).toEqual({ due: 100484, account: 0 });
    expect(await asked(part)).toMatchObject({ quote: 100484, page: 100484, portal: 100484 });
    // Paid with more than is due: the rest belongs to the job and is counted for its next step.
    await post('/api/payments/receive', { contactId: part.contactId, amount: 110484, receivedOn: today, mode: 'neft' });
    const a = await asked(part);
    expect(a).toMatchObject({ quote: 0, page: 0, portal: 0 });
    expect(a.steps.map((s) => s.received)).toEqual([200484, 10000, 0]);
    expect((await get(`/api/projects/${part.projectId}`)).figures).toMatchObject({ received: 210484, balance: 190483 });
    expect((await call(app, owner, 'POST', `/api/invoices/${inv.id}/reminder`)).statusCode).toBe(400);
  });

  it('counts extra work with the job, without changing what the lead was booked for', async () => {
    const j = await book('Extra Client', 'Baner, Pune', 200484);
    const q = (await post('/api/quotations', { projectId: j.projectId })).quotation;
    await call(app, owner, 'PUT', `/api/quotations/${q.id}`, { ...q, paymentTerms: '100% on approval', items: [{ section: '', description: 'Loft', unit: 'nos', quantity: 1, rate: 10000, gstRate: 18 }] });
    await post(`/api/quotations/${q.id}/status`, { status: 'sent' });
    await post(`/api/quotations/${q.id}/status`, { status: 'accepted', updateDealValue: true, advanceReceived: true });
    const p = await get(`/api/projects/${j.projectId}`);
    expect(p.figures).toMatchObject({ contract: 412767, balance: 212283 });
    expect(p.extra).toEqual({ received: 0, due: 11800 });
    // The job's quotation is still the one it was booked on.
    expect(p.quote.id).toBe(j.quoteId);
    expect((await get(`/api/journey?project=${j.projectId}`)).steps.find((x: { key: string }) => x.key === 'quotation').to).toContain(j.quoteId);
    expect((await asked(j)).payments).toMatchObject({ contract: 412767, changes: 11800, due: 11800 });
    expect((await get(`/api/contacts/${j.contactId}`)).money.dueNotBilled).toBe(11800);
    const inv = (await post(`/api/quotations/${q.id}/invoice`)).invoice;
    await post(`/api/invoices/${inv.id}/issue`);
    expect(await asked(j)).toMatchObject({ page: 11800, portal: 11800 });
    expect((await get(`/api/contacts/${j.contactId}`)).money).toMatchObject({ due: 11800, dueNotBilled: 0 });
    await post(`/api/invoices/${inv.id}/payments`, { amount: 11800, receivedOn: today, mode: 'upi' });
    expect((await asked(j)).payments).toMatchObject({ due: 0, received: 212284, balance: 200483 });
  });

  it('a new version of the job’s quotation changes the contract, and is not extra work', async () => {
    const j = await book('Revised Client', 'Baner, Pune', 200484);
    const v2 = (await post(`/api/quotations/${j.quoteId}/revise`)).quotation;
    await call(app, owner, 'PUT', `/api/quotations/${v2.id}`, { ...v2, items: [{ section: 'Home', description: 'Interiors', unit: 'nos', quantity: 1, rate: 400000, gstRate: 18 }] });
    await post(`/api/quotations/${v2.id}/status`, { status: 'sent' });
    await post(`/api/quotations/${v2.id}/status`, { status: 'accepted', advanceReceived: true });
    expect((await get(`/api/projects/${j.projectId}`)).figures).toMatchObject({ contract: 472000, received: 200484 });
    expect((await get(`/api/quotations/${v2.id}`)).money.steps[0]).toMatchObject({ amount: 236000, received: 200484 });
  });

  it('a cancelled job asks for nothing and shows the advance as the client’s credit', async () => {
    const j = await book('Cancelled Client', 'Baner, Pune', 100000);
    const { project } = await get(`/api/projects/${j.projectId}`);
    await call(app, owner, 'PATCH', `/api/projects/${j.projectId}`, { ...project, status: 'cancelled' });
    expect(await asked(j)).toMatchObject({ quote: 0, page: 0, portal: 0 });
    expect((await get(`/api/projects/${j.projectId}`)).figures).toMatchObject({ balance: -100000, toBill: 0 });
  });
});

describe('refunds', () => {
  const cancel = async (id: string) => {
    const { project } = await get(`/api/projects/${id}`);
    expect((await call(app, owner, 'PATCH', `/api/projects/${id}`, { ...project, status: 'cancelled' })).statusCode).toBe(200);
  };
  const portal = async (contactId: string) => open(`/api/public/portal/${(await post(`/api/contacts/${contactId}/portal`)).token}`);

  it('returns a cancelled job’s advance, in parts, and every page shows what is left', async () => {
    const j = await book('Refund Client', 'Baner, Pune', 147500);
    // While the job runs there is nothing to return.
    expect((await get(`/api/projects/${j.projectId}`)).refundable).toBe(0);
    expect((await call(app, owner, 'POST', `/api/projects/${j.projectId}/refund`, { amount: 1000, refundedOn: today, mode: 'neft' })).statusCode).toBe(400);
    await cancel(j.projectId);
    let p = await get(`/api/projects/${j.projectId}`);
    expect(p.refundable).toBe(147500);
    expect(p.milestones.every((m: { canBill: boolean; isDue: boolean }) => !m.canBill && !m.isDue)).toBe(true);
    await post(`/api/projects/${j.projectId}/refund`, { amount: 100000, refundedOn: today, mode: 'neft', reference: 'UTR-RF1' });
    p = await get(`/api/projects/${j.projectId}`);
    expect(p.figures).toMatchObject({ received: 47500, refunded: 100000, balance: -47500, unapplied: 47500 });
    expect(p.payments[0]).toMatchObject({ amount: 147500 });
    expect(p.refunds).toMatchObject([{ number: 'RF-0001', amount: 100000, refundedOn: today, mode: 'neft', reference: 'UTR-RF1' }]);
    expect((await asked(j)).payments).toMatchObject({ received: 147500, refunded: 100000, balance: -47500, due: 0 });
    expect((await open(`/api/public/quotations/${j.token}`)).money).toMatchObject({ received: 147500, refunded: 100000, due: 0, cancelled: true });
    expect(await portal(j.contactId)).toMatchObject({ payable: 0, credit: 47500, refunds: [{ number: 'RF-0001', amount: 100000 }] });
    expect((await get(`/api/contacts/${j.contactId}`)).money).toMatchObject({ received: 147500, refunded: 100000, advanceUnused: 47500 });
    const st = await get(`/api/contacts/${j.contactId}/statement`);
    expect(st.closing).toBe(-47500);
    expect(st.rows.map((x: { kind: string; debit: number; credit: number }) => [x.kind, x.debit, x.credit])).toEqual(expect.arrayContaining([['payment', 0, 147500], ['refund', 0, -100000]]));
    // No more than is held, and the payment cannot be removed under a refund.
    expect((await call(app, owner, 'POST', `/api/projects/${j.projectId}/refund`, { amount: 47501, refundedOn: today, mode: 'upi' })).json().message).toMatch(/Only ₹47,500/);
    const pay = p.payments[0];
    expect((await call(app, owner, 'DELETE', `/api/receipts/p/${pay.id}`)).statusCode).toBe(400);
    expect((await call(app, owner, 'DELETE', `/api/projects/${j.projectId}/payments/${pay.id}`)).statusCode).toBe(400);
    await post(`/api/projects/${j.projectId}/refund`, { amount: 47500, refundedOn: today, mode: 'upi' });
    p = await get(`/api/projects/${j.projectId}`);
    expect(p).toMatchObject({ refundable: 0, figures: { received: 0, refunded: 147500, balance: 0 } });
    expect(await portal(j.contactId)).toMatchObject({ payable: 0, credit: 0 });
    // Typed by mistake: taken back.
    expect((await call(app, owner, 'DELETE', `/api/refunds/${p.refunds[0].id}`)).statusCode).toBe(204);
    expect((await get(`/api/projects/${j.projectId}`)).figures).toMatchObject({ received: 47500, balance: -47500 });
    const tally = (await call(app, owner, 'GET', `/api/exports/tally?from=${today}&to=${today}`)).body;
    expect(tally).toContain('RF-0001');
  });

  it('returns only what a client paid over the contract while the job runs', async () => {
    const j = await book('Overpaid Client', 'Baner, Pune', 0);
    await post('/api/payments/receive', { contactId: j.contactId, amount: 410967, receivedOn: today, mode: 'neft' });
    expect(await get(`/api/projects/${j.projectId}`)).toMatchObject({ refundable: 10000, figures: { balance: -10000 } });
    await post(`/api/projects/${j.projectId}/refund`, { amount: 10000, refundedOn: today, mode: 'neft' });
    const p = await get(`/api/projects/${j.projectId}`);
    expect(p).toMatchObject({ refundable: 0, figures: { balance: 0, received: 400967, refunded: 10000 } });
    expect(p.milestones.map((m: { received: number }) => m.received)).toEqual([200484, 160387, 40096]);
  });

  it('a billed and paid advance goes back through a credit note', async () => {
    const j = await book('Credited Client', 'Baner, Pune', 200484);
    const inv = (await post('/api/invoices', { projectId: j.projectId, milestoneId: (await get(`/api/projects/${j.projectId}`)).milestones[0].id })).invoice;
    await post(`/api/invoices/${inv.id}/issue`);
    await cancel(j.projectId);
    expect((await get(`/api/projects/${j.projectId}`)).refundable).toBe(0);
    const note = (await post(`/api/invoices/${inv.id}/credit-note`)).invoice;
    const seen = await get(`/api/invoices/${note.id}`);
    await call(app, owner, 'PUT', `/api/invoices/${note.id}`, { ...seen.invoice, creditReason: 'other', items: seen.items.map((i: Record<string, unknown>) => ({ ...i, quantity: Number(i.quantity), rate: Number(i.rate), discountPercent: 0, gstRate: Number(i.gstRate) })) });
    await post(`/api/invoices/${note.id}/issue`);
    expect(await get(`/api/invoices/${inv.id}`)).toMatchObject({ paid: 0, credited: 200484, balance: 0 });
    expect(await get(`/api/projects/${j.projectId}`)).toMatchObject({ refundable: 200484, figures: { balance: -200484 } });
    await post(`/api/projects/${j.projectId}/refund`, { amount: 200484, refundedOn: today, mode: 'neft' });
    expect((await get(`/api/projects/${j.projectId}`)).figures).toMatchObject({ balance: 0, received: 0, refunded: 200484 });
  });
});

describe('closing a job with money not billed', () => {
  const finish = (id: string, body: object = {}) => call(app, owner, 'POST', `/api/projects/${id}/complete`, { finishStages: true, ...body });

  it('stops, names each part with what bills it, and closes once everything is billed', async () => {
    const j = await book('Close Client', 'Baner, Pune', 400967);
    const extra = (await post('/api/quotations', { projectId: j.projectId })).quotation;
    await call(app, owner, 'PUT', `/api/quotations/${extra.id}`, { ...extra, title: 'Extra loft', paymentTerms: '100% on approval', items: [{ section: '', description: 'Loft', unit: 'nos', quantity: 1, rate: 10000, gstRate: 18 }] });
    await post(`/api/quotations/${extra.id}/status`, { status: 'sent' });
    await post(`/api/quotations/${extra.id}/status`, { status: 'accepted', advanceReceived: true });
    const steps = (await get(`/api/projects/${j.projectId}`)).milestones as Array<{ id: string }>;
    const first = (await post('/api/invoices', { projectId: j.projectId, milestoneId: steps[0]!.id })).invoice;
    await post(`/api/invoices/${first.id}/issue`);
    const second = (await post('/api/invoices', { projectId: j.projectId, milestoneId: steps[1]!.id })).invoice;
    // A draft is not billed yet: it is offered to be opened.
    expect((await get(`/api/projects/${j.projectId}/closeout`)).unbilled).toEqual({
      amount: 212283,
      received: 200483,
      items: [
        { label: 'When materials reach site', amount: 160387, milestoneId: steps[1]!.id, draftId: second.id },
        { label: 'On handover', amount: 40096, milestoneId: steps[2]!.id },
        { label: 'Extra loft', amount: 11800, quotationId: extra.id },
      ],
    });
    const stopped = await finish(j.projectId);
    expect(stopped.statusCode).toBe(400);
    expect(stopped.json().message).toContain('₹2,12,283 of this job is not billed');
    // The edit form is not a way round it, and stopping changed nothing.
    const p = await get(`/api/projects/${j.projectId}`);
    expect(p.stages.some((s: { status: string }) => s.status !== 'done')).toBe(true);
    for (const s of p.stages) await call(app, owner, 'PATCH', `/api/projects/${j.projectId}/stages/${s.id}`, { name: s.name, status: 'done', plannedStart: s.plannedStart, plannedEnd: s.plannedEnd });
    expect((await call(app, owner, 'PATCH', `/api/projects/${j.projectId}`, { ...p.project, status: 'completed' })).statusCode).toBe(400);
    await post(`/api/invoices/${second.id}/issue`);
    for (const body of [{ projectId: j.projectId, milestoneId: steps[2]!.id }, { quotationId: extra.id }]) await post(`/api/invoices/${(await post('/api/invoices', body)).invoice.id}/issue`);
    expect((await get(`/api/projects/${j.projectId}/closeout`)).unbilled).toMatchObject({ amount: 0, items: [] });
    expect((await finish(j.projectId)).statusCode).toBe(200);
  });

  it('closes when someone says it is billed elsewhere, and keeps who said it', async () => {
    const j = await book('Elsewhere Client', 'Baner, Pune', 200484);
    expect((await finish(j.projectId, { billedElsewhere: true })).statusCode).toBe(200);
    const p = await get(`/api/projects/${j.projectId}`);
    expect(p.project).toMatchObject({ status: 'completed', billedElsewhere: true });
    expect(p.project.notes).toContain('₹4,00,967 billed outside ArchCRM, confirmed by Asha Rao');
    expect((await get(`/api/projects/${j.projectId}/closeout`)).unbilled.amount).toBe(0);
  });

  it('a project with money recorded cannot be deleted', async () => {
    const j = await book('Delete Client', 'Baner, Pune', 1000);
    const no = await call(app, owner, 'DELETE', `/api/projects/${j.projectId}`);
    expect(no.statusCode).toBe(400);
    expect(no.json().message).toContain('payments recorded');
    const empty = (await post('/api/projects', { name: 'Empty', clientName: 'Empty Client' })).project;
    expect((await call(app, owner, 'DELETE', `/api/projects/${empty.id}`)).statusCode).toBe(204);
  });

  it('a payment on a project keeps TDS, bank charges and the account, like one on an invoice', async () => {
    const j = await book('Same Fields', 'Baner, Pune', 0);
    const [step] = (await get(`/api/projects/${j.projectId}`)).milestones;
    await post(`/api/projects/${j.projectId}/payments`, { milestoneId: step.id, amount: 196000, tds: 4000, bankCharges: 484, receivedOn: today, mode: 'neft', reference: 'UTR-SF', depositTo: 'HDFC current', note: 'Advance' });
    const p = await get(`/api/projects/${j.projectId}`);
    expect(p.payments[0]).toMatchObject({ amount: 196000, tds: 4000, bankCharges: 484, depositTo: 'HDFC current' });
    expect(p.milestones[0]).toMatchObject({ received: 200484 });
    expect((await call(app, owner, 'POST', `/api/projects/${j.projectId}/payments`, { milestoneId: step.id, amount: 1, receivedOn: today, mode: 'neft' })).statusCode).toBe(400);
  });
});

describe('reminders and automatic invoices', () => {
  it('a reminder can name what is asked for now, and nothing when nothing is', async () => {
    const paid = await book('Nothing Due', 'Baner, Pune', 200484);
    expect(await get(`/api/amount-due?contact=${paid.contactId}`)).toEqual({ due: 0 });
    const part = await book('Some Due', 'Baner, Pune', 100000);
    expect(await get(`/api/amount-due?contact=${part.contactId}`)).toEqual({ due: 100484 });
    const { templates } = await get('/api/message-templates');
    expect(templates.find((t: { name: string }) => t.name === 'Payment reminder').body).toContain('{{amount_due}}');
  });

  it('accepting makes one invoice: the advance when one is agreed, else the whole', async () => {
    expect((await call(app, owner, 'PUT', '/api/quote-settings', { quotePrefix: 'Q', quoteNextNumber: null, quoteValidityDays: 15, quoteClientAccept: true, quoteEditAccepted: false, quoteAutoInvoice: 'draft', quoteHideZero: false, quoteTemplate: 'standard', quoteAccent: 'blue', quoteApprovalLimit: null, quoteMaxDiscount: null, defaultQuoteNotes: null, defaultQuoteTerms: null })).statusCode).toBe(200);
    for (const [retainerPercent, kind, total] of [[50, 'retainer', 200484], [null, 'tax', 400967], [100, 'tax', 400967]] as const) {
      const d = await draft(`Auto ${retainerPercent}`, 'Baner, Pune', 339802.5, { retainerPercent });
      await post(`/api/quotations/${d.quoteId}/status`, { status: 'sent' });
      await post(`/api/quotations/${d.quoteId}/status`, { status: 'accepted' });
      const made = await db.select().from(invoice).where(eq(invoice.quotationId, d.quoteId));
      expect(made.map((i) => [i.kind, Number(i.total)])).toEqual([[kind, total]]);
    }
    expect((await call(app, owner, 'PUT', '/api/quote-settings', { quotePrefix: 'Q', quoteNextNumber: null, quoteValidityDays: 15, quoteClientAccept: true, quoteEditAccepted: false, quoteAutoInvoice: 'none', quoteHideZero: false, quoteTemplate: 'standard', quoteAccent: 'blue', quoteApprovalLimit: null, quoteMaxDiscount: null, defaultQuoteNotes: null, defaultQuoteTerms: null })).statusCode).toBe(200);
  });
});

describe('place of supply', () => {
  it('reads the state from an address, and says nothing when it is not clear', () => {
    const cases: Array<[string, string | null]> = [['Bopal, Ahmedabad', 'GJ'], ['Kakkanad, Kochi 682030', 'KL'], ['Navsari 396445', 'GJ'], ['12 Delhi Road, Meerut', 'UP'], ['Bareilly 243001', 'UP'], ['B-604, Mayur Colony, Kothrud', null], ['Between Pune and Surat', null], ['Villupuram 605602', null]];
    for (const [address, state] of cases) expect(stateFromAddress(address), address).toBe(state);
  });

  it('is the site’s on the quotation, the project and its invoices', async () => {
    const j = await book('Gujarat Client', 'Bopal, Ahmedabad', 0);
    expect((await get(`/api/quotations/${j.quoteId}`)).quotation).toMatchObject({ placeOfSupply: 'GJ', cgst: 0 });
    const p = await get(`/api/projects/${j.projectId}`);
    expect(p.placeOfSupply).toBe('GJ');
    const inv = (await post('/api/invoices', { projectId: j.projectId, milestoneId: p.milestones[0].id })).invoice;
    const seen = await get(`/api/invoices/${inv.id}`);
    expect(seen.invoice).toMatchObject({ placeOfSupply: 'GJ', cgst: 0 });
    expect(seen.place).toEqual({ billing: null, site: null, quotation: null });
    expect(Number(seen.invoice.total)).toBe(p.milestones[0].due);

    // The site moves: the draft follows with a note, and the quotation the client has stays as it was.
    const { project } = p;
    const moved = await call(app, owner, 'PATCH', `/api/projects/${j.projectId}`, { ...project, siteAddress: 'Baner, Pune 411045' });
    expect(moved.json().place).toEqual({ from: 'GJ', to: 'MH' });
    const after = await get(`/api/invoices/${inv.id}`);
    expect(after.invoice).toMatchObject({ placeOfSupply: 'MH', igst: 0 });
    expect(after.place.quotation).toMatchObject({ place: 'GJ' });
    // Billed to the site, so the bill moves with it. Billed elsewhere, the new site is printed beside that address.
    expect(after.invoice).toMatchObject({ clientAddress: 'Baner, Pune 411045', siteAddress: 'Baner, Pune 411045' });
    await call(app, owner, 'PUT', `/api/invoices/${inv.id}`, { ...after.invoice, clientAddress: 'C-4, Navrangpura, Ahmedabad', items: after.items.map((i: Record<string, unknown>) => ({ ...i, quantity: Number(i.quantity), rate: Number(i.rate), discountPercent: 0, gstRate: Number(i.gstRate) })) });
    await call(app, owner, 'PATCH', `/api/projects/${j.projectId}`, { ...project, siteAddress: 'Whitefield, Bengaluru' });
    expect((await get(`/api/invoices/${inv.id}`)).invoice).toMatchObject({ clientAddress: 'C-4, Navrangpura, Ahmedabad', siteAddress: 'Whitefield, Bengaluru', placeOfSupply: 'KA' });
    expect(after.history.map((h: { text: string }) => h.text).join()).toContain('changed from Gujarat to Maharashtra');
    expect((await get(`/api/quotations/${j.quoteId}`)).quotation.placeOfSupply).toBe('GJ');
  });

  it('is asked for when the address does not say, and the answer goes with the job', async () => {
    const d = await draft('Unclear Client', 'Villa 3, Green Acres, Wakad');
    const refused = await call(app, owner, 'POST', `/api/quotations/${d.quoteId}/status`, { status: 'sent' });
    expect(refused.statusCode).toBe(400);
    expect(refused.json().message).toMatch(/place of supply/);
    await call(app, owner, 'PUT', `/api/quotations/${d.quoteId}`, { ...d.body, placeOfSupply: 'KA', placeChosen: true });
    await post(`/api/quotations/${d.quoteId}/status`, { status: 'sent' });
    await post(`/api/quotations/${d.quoteId}/status`, { status: 'accepted', advanceReceived: true });
    const id = (await post('/api/projects', { setUp: true, quotationId: d.quoteId, name: 'Unclear', clientName: 'Unclear Client', contactId: d.contactId, siteAddress: 'Villa 3, Green Acres, Wakad' })).project.id;
    const p = await get(`/api/projects/${id}`);
    expect(p.placeOfSupply).toBe('KA');
    expect((await post('/api/invoices', { projectId: id, milestoneId: p.milestones[0].id })).invoice.placeOfSupply).toBe('KA');
  });

  it('puts old drafts right and only lists what has been sent', async () => {
    const d = await draft('Old Draft', 'Whitefield, Bengaluru');
    const j = await book('Old Sent', 'Whitefield, Bengaluru', 0);
    await db.update(quotation).set({ placeOfSupply: 'MH' }).where(eq(quotation.id, d.quoteId));
    await db.update(quotation).set({ placeOfSupply: 'MH' }).where(eq(quotation.id, j.quoteId));
    const said = await repairPlace({ apply: false });
    expect(said.fixed).toHaveLength(1);
    expect((await get(`/api/quotations/${d.quoteId}`)).quotation.placeOfSupply).toBe('MH');
    await repairPlace({ apply: true });
    expect((await get(`/api/quotations/${d.quoteId}`)).quotation).toMatchObject({ placeOfSupply: 'KA', cgst: 0 });
    expect((await get(`/api/quotations/${j.quoteId}`)).quotation.placeOfSupply).toBe('MH');
    expect((await repairPlace({ apply: true })).fixed).toHaveLength(0);
    expect(await db.select().from(invoice).where(eq(invoice.quotationId, d.quoteId))).toHaveLength(0);
  });
});
