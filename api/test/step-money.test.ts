// Money received for one payment step belongs to that step until it is billed, or someone uses it elsewhere. After every
// move, the schedule, the invoices, the client's page, the statement, receivables, ageing and Tally must tell one story.
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { db, pool } from '../src/db/client.js';
import { invoice, projectPayment } from '../src/db/schema/index.js';
import { env } from '../src/env.js';
import { sendDueReminders } from '../src/lib/payment-reminders.js';
import { repairStepMoney } from '../src/lib/repair-step-money.js';
import { logPurchase } from '../src/lib/purchase-log.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
let owner: Client;
let won: string;
let phone = 9812400100;
const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
const get = async (url: string) => (await call(app, owner, 'GET', url)).json();
const post = async (url: string, body: object = {}) => {
  const r = await call(app, owner, 'POST', url, body);
  expect(r.statusCode, `${url} ${r.body}`).toBeLessThan(300);
  return r.statusCode === 204 ? null : r.json();
};

beforeAll(async () => {
  app = await freshApp();
  ({ owner } = await firmWithMember(app, 'accounts'));
  await call(app, owner, 'PATCH', '/api/workspace', { state: 'MH', gstin: '27AAPFU0939F1ZV' });
  won = (await get('/api/pipelines')).pipelines[0].stages.find((s: { kind: string }) => s.kind === 'won').id;
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

interface Step { id: string; label: string; due: number; received: number; isDue: boolean; canBill: boolean; stageId: string | null; invoice: { id: string; number: string | null; status: string; kind: string } | null }
interface Job { id: string; contactId: string; name: string; steps: () => Promise<Step[]> }

/** A quotation accepted and booked with this advance; the schedule is 50/40/10 unless told otherwise. */
async function book(name: string, advance: number, { rate = 423032.2, terms = '50% advance\n40% when materials reach site\n10% on handover' } = {}): Promise<Job> {
  const l = (await post('/api/leads', { name, phone: String(++phone), source: 'referral', city: 'Pune' })).lead;
  const d = (await post(`/api/leads/${l.id}/convert`)).deal;
  const q = (await post('/api/quotations', { dealId: d.id })).quotation;
  const put = await call(app, owner, 'PUT', `/api/quotations/${q.id}`, { ...q, paymentTerms: terms, items: [{ section: 'Home', description: 'Interiors', unit: 'nos', quantity: 1, rate, gstRate: 18 }] });
  expect(put.statusCode, put.body).toBe(200);
  await post(`/api/quotations/${q.id}/status`, { status: 'sent' });
  await post(`/api/quotations/${q.id}/status`, { status: 'accepted', advanceReceived: true });
  const res = await call(app, owner, 'PATCH', `/api/deals/${d.id}`, { stageId: won, value: Math.round(rate), advanceAmount: advance, bookedOn: today, startProject: { startDate: today, mode: 'upi', reference: `UTR-${name}` } });
  expect(res.statusCode, res.body).toBe(200);
  const id = res.json().project.id as string;
  const p = await get(`/api/projects/${id}`);
  return { id, name, contactId: p.project.contactId, steps: async () => (await get(`/api/projects/${id}`)).milestones };
}
const finishStages = async (job: Job) => {
  for (const s of (await get(`/api/projects/${job.id}`)).stages) await call(app, owner, 'PATCH', `/api/projects/${job.id}/stages/${s.id}`, { name: s.name, status: 'done', plannedStart: s.plannedStart, plannedEnd: s.plannedEnd });
};
const bill = async (job: Job, stepId: string) => {
  const inv = (await post('/api/invoices', { projectId: job.id, milestoneId: stepId })).invoice;
  await post(`/api/invoices/${inv.id}/issue`);
  return inv.id as string;
};
const pay = (invoiceId: string, amount: number, reference = 'UTR-P') => post(`/api/invoices/${invoiceId}/payments`, { amount, receivedOn: today, mode: 'neft', reference });

/** Reads the same money everywhere and compares. Returns what the client owes and what is held for them. */
async function oneStory(job: Job, when: string) {
  const p = await get(`/api/projects/${job.id}`);
  const steps = p.milestones as Step[];
  const list = ((await get(`/api/invoices?projectId=${job.id}`)).invoices as Array<{ id: string; kind: string; status: string; total: number; paid: number; balance: number }>).filter((i) => i.kind === 'tax' && !['draft', 'void'].includes(i.status));
  const money = (await get(`/api/contacts/${job.contactId}`)).money;
  const st = await get(`/api/contacts/${job.contactId}/statement?from=2026-04-01&to=2030-03-31`);
  const aged = ((await get('/api/invoices/ageing')).rows as Array<{ contactId: string; total: number }>).find((r) => r.contactId === job.contactId)?.total ?? 0;
  const sum = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) * 100) / 100;
  const near = (a: number, b: number, what: string) => expect(Math.abs(a - b), `${when}: ${what}: ${a} and ${b}`).toBeLessThan(0.51);
  for (const m of steps) {
    const inv = list.find((i) => i.id === m.invoice?.id);
    if (!inv) continue;
    const page = await get(`/api/invoices/${inv.id}`);
    near(page.paid, inv.paid, `${m.label} received, invoice and list`);
    near(page.balance, inv.balance, `${m.label} balance, invoice and list`);
    near(inv.paid, m.received, `${m.label} received, invoice and schedule`);
    near(inv.balance, m.due - m.received, `${m.label} balance, invoice and schedule`);
    expect(inv.status, `${when}: ${m.label}`).toBe(inv.balance <= 0 ? 'paid' : inv.paid > 0 ? 'partly_paid' : 'issued');
  }
  const due = sum(list.map((i) => i.balance));
  near(money.due, due, 'receivable and invoices');
  near(aged, due, 'ageing and invoices');
  near(p.figures.due, due, 'project and invoices');
  near(money.received, p.received, 'client and project received');
  near(p.received, sum(p.payments.map((x: { value: number }) => x.value)), 'payments listed and received');
  near(money.advanceUnused, p.received - sum(list.map((i) => i.paid)), 'held and not on an invoice');
  near(st.closing, money.invoiced - money.received, 'statement');
  near(st.closing, due - money.advanceUnused, 'statement, receivable and advance');
  near(st.unpaid, due, 'statement, unpaid invoices');
  near(st.advance, money.advanceUnused, 'statement, advance');
  if (steps.length) near(money.dueNotBilled, sum(steps.filter((m) => m.isDue && !list.some((i) => i.id === m.invoice?.id)).map((m) => Math.max(0, m.due - m.received))), 'due, not billed');
  // Tally: the client's ledger closes on the same figure, and one payment is one receipt.
  const xml = (await call(app, owner, 'GET', `/api/exports/tally?from=2026-04-01&to=2030-03-31`)).body;
  const mine = xml.split('<TALLYMESSAGE').filter((v) => v.includes(`<PARTYLEDGERNAME>${job.name}</PARTYLEDGERNAME>`));
  const ledger = mine.map((v) => Number(new RegExp(`<LEDGERNAME>${job.name}</LEDGERNAME>[\\s\\S]*?<AMOUNT>(-?[\\d.]+)</AMOUNT>`).exec(v)?.[1] ?? 0));
  near(Math.abs(sum(ledger)), Math.abs(st.closing), 'Tally ledger and statement');
  const receipts = mine.filter((v) => v.includes('VCHTYPE="Receipt"')).map((v) => /<VOUCHERNUMBER>([^<]*)</.exec(v)?.[1]);
  expect(new Set(receipts).size, `${when}: receipts ${receipts.join()}`).toBe(receipts.length);
  return { due, held: money.advanceUnused as number, notBilled: money.dueNotBilled as number, steps };
}

describe('the money of each payment step', () => {
  it('a client’s whole story: 50% advance, later steps billed and paid, the advance billed last', async () => {
    const job = await book('Story Client', 249589);
    let [a, b, c] = await job.steps();
    expect([a!.due, b!.due, c!.due]).toEqual([249589, 199671, 49918]);
    expect(a).toMatchObject({ received: 249589, canBill: true, invoice: null });
    expect(await oneStory(job, 'booked')).toMatchObject({ due: 0, held: 249589, notBilled: 0 });
    await finishStages(job);
    expect(await oneStory(job, 'work done')).toMatchObject({ notBilled: 249589 });

    // The second step's invoice stays unpaid: the advance is not its money.
    const second = await bill(job, b!.id);
    expect((await get(`/api/invoices/${second}`)).invoice).toMatchObject({ status: 'issued', total: 199671 });
    expect((await get(`/api/invoices/${second}`)).projectBilling.held).toEqual([{ label: 'Advance', amount: 249589 }]);
    expect(await oneStory(job, 'second billed')).toMatchObject({ due: 199671, held: 249589, notBilled: 49918 });
    // The client's own page asks for it, and for the last step, which has fallen due too.
    const { token } = await post(`/api/contacts/${job.contactId}/portal`, { enabled: true });
    expect((await app.inject({ method: 'GET', url: `/api/public/portal/${token}` })).json()).toMatchObject({ payable: 249589, credit: 0 });

    await pay(second, 199671);
    expect(await oneStory(job, 'second paid')).toMatchObject({ due: 0, held: 249589 });
    const third = await bill(job, c!.id);
    expect(await oneStory(job, 'last billed')).toMatchObject({ due: 49918, held: 249589, notBilled: 0 });
    await pay(third, 20000, 'UTR-3A');
    expect(await oneStory(job, 'last part paid')).toMatchObject({ due: 29918 });
    await pay(third, 29918, 'UTR-3B');
    // Billed last, the advance step takes its own money.
    const first = await bill(job, a!.id);
    expect((await get(`/api/invoices/${first}`)).invoice.status).toBe('paid');
    [a, b, c] = await job.steps();
    expect([a, b, c].map((m) => m!.received)).toEqual([249589, 199671, 49918]);
    expect(await oneStory(job, 'all billed and paid')).toMatchObject({ due: 0, held: 0, notBilled: 0 });
  });

  it('a part advance leaves the rest of its own step to pay, and nothing for the next', async () => {
    const job = await book('Part Client', 100000);
    await finishStages(job);
    const [a, b] = await job.steps();
    const second = await bill(job, b!.id);
    expect(await oneStory(job, 'second billed')).toMatchObject({ due: 199671, held: 100000, notBilled: 149589 + 49918 });
    const first = await bill(job, a!.id);
    expect(await get(`/api/invoices/${first}`)).toMatchObject({ paid: 100000, balance: 149589 });
    expect(await oneStory(job, 'both billed')).toMatchObject({ due: 199671 + 149589, held: 0, notBilled: 49918 });
    // Money typed on the project for a step goes to that step's invoice only.
    await post(`/api/projects/${job.id}/payments`, { milestoneId: b!.id, amount: 50000, receivedOn: today, mode: 'upi', reference: 'UTR-B' });
    expect((await get(`/api/invoices/${second}`)).paid).toBe(50000);
    await oneStory(job, 'second part paid');
    // Marked for another step by mistake and corrected: both invoices follow.
    const p = (await get(`/api/projects/${job.id}`)).payments.find((x: { reference: string }) => x.reference === 'UTR-B');
    expect((await call(app, owner, 'PATCH', `/api/projects/${job.id}/payments/${p.id}`, { milestoneId: a!.id, amount: 50000, receivedOn: today, mode: 'upi', reference: 'UTR-B' })).statusCode).toBe(200);
    expect((await get(`/api/invoices/${second}`)).paid).toBe(0);
    expect((await get(`/api/invoices/${first}`)).paid).toBe(150000);
    await oneStory(job, 'payment moved to its step');
    expect((await call(app, owner, 'DELETE', `/api/projects/${job.id}/payments/${p.id}`)).statusCode).toBe(204);
    expect((await get(`/api/invoices/${first}`)).paid).toBe(100000);
    await oneStory(job, 'payment removed');
  });

  it('an advance larger than the first step carries the extra to the next step, once', async () => {
    const job = await book('Large Client', 300000);
    const [a, b] = await job.steps();
    expect([a!.received, b!.received]).toEqual([249589, 50411]);
    const second = await bill(job, b!.id);
    expect(await get(`/api/invoices/${second}`)).toMatchObject({ paid: 50411, balance: 149260 });
    expect(await oneStory(job, 'second billed')).toMatchObject({ due: 149260, held: 249589 });
    const first = await bill(job, a!.id);
    expect((await get(`/api/invoices/${first}`)).balance).toBe(0);
    const s = await oneStory(job, 'both billed');
    expect(s).toMatchObject({ due: 149260, held: 0 });
    // One transfer from the client is one payment in the lists.
    expect((await get(`/api/projects/${job.id}`)).payments).toHaveLength(1);
  });

  it('a person can use the advance on another step; that step is then paid and the first one is not', async () => {
    const job = await book('Choice Client', 249589);
    const [a, b] = await job.steps();
    const second = await bill(job, b!.id);
    await post(`/api/invoices/${second}/apply-payments`);
    const s = await oneStory(job, 'advance used');
    expect(s).toMatchObject({ due: 0, held: 49918 });
    expect(s.steps.map((m) => m.received)).toEqual([49918, 199671, 0]);
    expect(s.notBilled).toBe(249589 - 49918);
    const first = await bill(job, a!.id);
    expect(await get(`/api/invoices/${first}`)).toMatchObject({ paid: 49918, balance: 199671 });
    await oneStory(job, 'first billed');
  });

  it('a project with no payment schedule puts what it holds on its invoice', async () => {
    const c = (await post('/api/contacts', { type: 'client', name: 'Plain Client', phone: String(++phone) })).contact;
    const pr = (await post('/api/projects', { name: 'Plain job', clientName: 'Plain Client', jobType: 'custom', withStages: false, contractValue: 118000 })).project;
    await pool.query('update project set contact_id = $1 where id = $2', [c.id, pr.id]);
    expect((await get(`/api/projects/${pr.id}`)).milestones).toHaveLength(0);
    const job: Job = { id: pr.id, name: 'Plain Client', contactId: c.id, steps: async () => [] };
    await post(`/api/projects/${pr.id}/payments`, { amount: 40000, receivedOn: today, mode: 'cash' });
    await oneStory(job, 'advance');
    const inv = (await post('/api/invoices', { projectId: pr.id })).invoice;
    await call(app, owner, 'PUT', `/api/invoices/${inv.id}`, { projectId: pr.id, contactId: c.id, clientName: 'Plain Client', invoiceDate: today, items: [{ description: 'Work', quantity: 1, rate: 100000, gstRate: 18 }], placeOfSupply: 'MH' });
    await post(`/api/invoices/${inv.id}/issue`);
    expect(await get(`/api/invoices/${inv.id}`)).toMatchObject({ paid: 40000, balance: 78000 });
    expect(await oneStory(job, 'billed')).toMatchObject({ due: 78000, held: 0 });
  });

  it('a paid advance invoice settles the advance step, not another', async () => {
    const job = await book('Asked Client', 0);
    const ret = (await post('/api/invoices', { kind: 'retainer', projectId: job.id })).invoice;
    await call(app, owner, 'PUT', `/api/invoices/${ret.id}`, { projectId: job.id, contactId: job.contactId, clientName: job.name, invoiceDate: today, items: [{ description: 'Advance', quantity: 1, rate: 249589, gstRate: 0 }], placeOfSupply: 'MH' });
    await post(`/api/invoices/${ret.id}/issue`);
    await pay(ret.id, 249589, 'UTR-RET');
    const [a, b] = await job.steps();
    expect([a!.received, b!.received]).toEqual([249589, 0]);
    const second = await bill(job, b!.id);
    expect((await get(`/api/invoices/${second}`)).paid).toBe(0);
    expect(await oneStory(job, 'second billed')).toMatchObject({ due: 199671, held: 249589 });
    const first = await bill(job, a!.id);
    expect((await get(`/api/invoices/${first}`)).balance).toBe(0);
    expect(await oneStory(job, 'first billed')).toMatchObject({ due: 199671, held: 0 });
  });

  it('extra work is billed and paid on its own, outside the schedule', async () => {
    const job = await book('Extra Client', 249589);
    const q = (await post('/api/quotations', { projectId: job.id })).quotation;
    await call(app, owner, 'PUT', `/api/quotations/${q.id}`, { ...q, items: [{ section: 'Extra', description: 'Loft', unit: 'nos', quantity: 1, rate: 10000, gstRate: 18 }] });
    await post(`/api/quotations/${q.id}/status`, { status: 'sent' });
    await post(`/api/quotations/${q.id}/status`, { status: 'accepted', advanceReceived: true });
    const inv = (await post(`/api/quotations/${q.id}/invoice`)).invoice;
    await post(`/api/invoices/${inv.id}/issue`);
    expect((await get(`/api/invoices/${inv.id}`)).paid).toBe(0);
    await pay(inv.id, 11800, 'UTR-X');
    const s = await oneStory(job, 'extra paid');
    expect(s.steps.map((m) => m.received)).toEqual([249589, 0, 0]);
    expect(s).toMatchObject({ due: 0, held: 249589 });
  });

  it('every step’s invoice comes to exactly the step, whatever the rounding', async () => {
    for (const [i, rate] of [123456.78, 99999.99, 333333.33].entries()) {
      const job = await book(`Round Client ${i}`, 0, { rate, terms: '33% advance\n33% midway\n34% on handover' });
      const steps = await job.steps();
      expect(steps.reduce((s, m) => s + m.due, 0)).toBe((await get(`/api/projects/${job.id}`)).project.contractValue);
      for (const m of steps) {
        const id = await bill(job, m.id);
        expect((await get(`/api/invoices/${id}`)).invoice.total).toBe(m.due);
      }
    }
  });
});

describe('payment reminders', () => {
  it('ask for what is unpaid on an invoice, and never for one its own money or money on account has paid', async () => {
    const job = await book('Remind Client', 249589);
    const [a, b] = await job.steps();
    const first = await bill(job, a!.id);
    const second = await bill(job, b!.id);
    const c = (await post('/api/contacts', { type: 'client', name: 'Account Client', phone: String(++phone) })).contact;
    const own = (await post('/api/invoices', { contactId: c.id })).invoice;
    await call(app, owner, 'PUT', `/api/invoices/${own.id}`, { contactId: c.id, clientName: 'Account Client', invoiceDate: today, items: [{ description: 'Fee', quantity: 1, rate: 5000, gstRate: 0 }] });
    await post(`/api/invoices/${own.id}/issue`);
    await post('/api/customer-advances', { contactId: c.id, receivedOn: today, amount: 6000, mode: 'upi' });
    await call(app, owner, 'PATCH', '/api/workspace', { reminderDays: [0] });
    for (const [id, email] of [[first, 'first@example.com'], [second, 'second@example.com'], [own.id, 'account@example.com']] as const) await db.update(invoice).set({ clientEmail: email, dueDate: today }).where(eq(invoice.id, id));
    const to: string[] = [];
    const bodies: string[] = [];
    const real = globalThis.fetch;
    const saved = { ZEPTOMAIL_TOKEN: env.ZEPTOMAIL_TOKEN, MAIL_FROM: env.MAIL_FROM };
    Object.assign(env, { ZEPTOMAIL_TOKEN: 'test', MAIL_FROM: 'ArchCRM <noreply@example.com>' });
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
      if (!String(url).includes('/v1.1/email')) return real(url, init);
      const m = JSON.parse(String(init?.body));
      to.push(m.to[0].email_address.address);
      bodies.push(m.textbody);
      return new Response('{}', { status: 200 });
    });
    try {
      await sendDueReminders();
    } finally {
      vi.unstubAllGlobals();
      Object.assign(env, saved);
      await call(app, owner, 'PATCH', '/api/workspace', { reminderDays: [] });
    }
    expect(to.filter((x) => ['first@example.com', 'second@example.com', 'account@example.com'].includes(x))).toEqual(['second@example.com']);
    expect(bodies.join()).toContain('1,99,671');
  });
});

describe('putting back money that was moved before', () => {
  it('returns what the app moved by itself, lists what a person has to decide, and can run twice', async () => {
    const job = await book('Repair Client', 249589);
    const [a, b, c] = await job.steps();
    const second = await bill(job, b!.id);
    const third = await bill(job, c!.id);
    // As it was recorded before: the advance split over the two later invoices.
    const [row] = await db.select().from(projectPayment).where(eq(projectPayment.projectId, job.id));
    const { id: _i, createdAt: _c, ...rest } = row!;
    await db.update(projectPayment).set({ amount: 49918, invoiceId: third }).where(eq(projectPayment.id, row!.id));
    await db.insert(projectPayment).values({ ...rest, amount: 199671, invoiceId: second });
    await db.update(invoice).set({ status: 'paid' }).where(eq(invoice.id, second));
    await db.update(invoice).set({ status: 'paid' }).where(eq(invoice.id, third));
    const ws = row && (await db.select({ w: invoice.workspaceId }).from(invoice).where(eq(invoice.id, second)))[0]!.w;
    for (const id of [second, third]) await logPurchase(ws!, 'invoice', id, '₹1 already received on the project was applied to this invoice', null);
    // One moved by a person has no such note.
    const other = await book('Person Client', 249589);
    const theirs = await bill(other, (await other.steps())[1]!.id);
    await db.update(projectPayment).set({ invoiceId: theirs }).where(eq(projectPayment.projectId, other.id));

    const dry = await repairStepMoney({ apply: false });
    expect(dry.returned.map((x) => x.amount).sort()).toEqual([199671, 49918]);
    expect(dry.needsAPerson).toHaveLength(1);
    expect((await get(`/api/invoices/${second}`)).invoice.status).toBe('paid');
    await repairStepMoney({ apply: true });
    const s = await oneStory(job, 'repaired');
    expect(s).toMatchObject({ due: 199671 + 49918, held: 249589 });
    expect((await repairStepMoney({ apply: true })).returned).toEqual([]);
    await bill(job, a!.id);
    expect(await oneStory(job, 'advance billed')).toMatchObject({ due: 199671 + 49918, held: 0 });
  });
});

describe('an invoice that names no payment step', () => {
  it('takes only money that names none, never makes a billed step look paid, and is not chased while money is held', async () => {
    const job = await book('General Client', 249589);
    const [a, b] = await job.steps();
    const inv = (await post('/api/invoices', { projectId: job.id })).invoice;
    await call(app, owner, 'PUT', `/api/invoices/${inv.id}`, { projectId: job.id, contactId: job.contactId, clientName: job.name, clientEmail: 'general@example.com', invoiceDate: today, dueDate: today, items: [{ description: 'Site work', quantity: 1, rate: 50000, gstRate: 0 }], placeOfSupply: 'MH' });
    await post(`/api/invoices/${inv.id}/issue`);
    expect((await get(`/api/invoices/${inv.id}`)).paid).toBe(0);
    await oneStory(job, 'general invoice');
    await pay(inv.id, 50000, 'UTR-G');
    // Counted towards the next step until that step is billed on its own.
    expect((await job.steps())[1]!.received).toBe(50000);
    const second = await bill(job, b!.id);
    expect((await get(`/api/invoices/${second}`)).paid).toBe(0);
    await oneStory(job, 'second billed');
    const first = await bill(job, a!.id);
    expect((await get(`/api/invoices/${first}`)).balance).toBe(0);
    await oneStory(job, 'first billed');
  });
});
