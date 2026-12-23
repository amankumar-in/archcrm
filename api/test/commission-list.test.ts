import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
let owner: Client;
const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
beforeAll(async () => {
  app = await freshApp();
  ({ owner } = await firmWithMember(app, 'accounts'));
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

async function booked(phone: string) {
  const friend = (await call(app, owner, 'POST', '/api/contacts', { name: `Referrer ${phone}`, phone: `91${phone.slice(2)}` })).json().contact;
  const lead = (await call(app, owner, 'POST', '/api/leads', { name: 'Meera Nair', phone, source: 'referral', referredById: friend.id })).json().lead;
  const deal = (await call(app, owner, 'POST', `/api/leads/${lead.id}/convert`, {})).json().deal;
  const won = (await call(app, owner, 'GET', '/api/pipelines')).json().pipelines[0].stages.find((s: { kind: string }) => s.kind === 'won');
  const res = await call(app, owner, 'PATCH', `/api/deals/${deal.id}`, { stageId: won.id, value: 100000, advanceAmount: 10000, startProject: { startDate: today } });
  expect(res.statusCode, res.body).toBe(200);
  return { lead, deal, projectId: res.json().project.id as string };
}

it('lists a booked referral with no percentage, and drops it once the lead is no longer a referral', async () => {
  const { lead, deal } = await booked('9812300011');
  const mine = async () => ((await call(app, owner, 'GET', '/api/commissions')).json().commissions as Array<{ dealId: string; status: string }>).filter((c) => c.dealId === deal.id);
  expect(await mine()).toMatchObject([{ status: 'no_rate' }]);
  await call(app, owner, 'PUT', `/api/commissions/${deal.id}`, { percent: 2 });
  expect(await mine()).toMatchObject([{ status: 'due' }]);
  // Another change keeps the referrer; only a source that is nobody's referral drops it.
  await call(app, owner, 'PATCH', `/api/leads/${lead.id}`, { city: 'Pune' });
  expect(await mine()).toHaveLength(1);
  expect((await call(app, owner, 'PATCH', `/api/leads/${lead.id}`, { source: 'walk_in' })).statusCode).toBe(200);
  expect(await mine()).toEqual([]);
});

it('shows every payment in the lead history, adding up to what was received', async () => {
  const { deal, projectId } = await booked('9812300012');
  const inv = (await call(app, owner, 'POST', '/api/invoices', { kind: 'tax', projectId })).json().invoice;
  await call(app, owner, 'PUT', `/api/invoices/${inv.id}`, { ...inv, items: [{ description: 'Work', unit: 'lumpsum', quantity: 1, rate: 40000, discountPercent: 0, gstRate: 0, hsnSac: null }] });
  expect((await call(app, owner, 'POST', `/api/invoices/${inv.id}/issue`, {})).statusCode).toBe(200);
  await call(app, owner, 'POST', `/api/projects/${projectId}/payments`, { amount: 5000, receivedOn: today, mode: 'upi' });
  const due = (await call(app, owner, 'GET', `/api/invoices/${inv.id}`)).json().balance as number;
  expect((await call(app, owner, 'POST', `/api/invoices/${inv.id}/payments`, { amount: due, receivedOn: today, mode: 'neft', reference: 'UTR9' })).statusCode).toBe(201);
  const d = (await call(app, owner, 'GET', `/api/deals/${deal.id}`)).json();
  const lines = (d.activities as Array<{ body: string }>).map((a) => /^Payment received ₹([\d,.]+)/.exec(a.body)?.[1]).filter(Boolean).map((x) => Number(x!.replaceAll(',', '')));
  expect(lines.reduce((n, x) => n + x, 0)).toBe(d.figures.received);
});
