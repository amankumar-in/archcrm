import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
let owner: Client;
const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
const item = (rate: number) => [{ description: 'Work', unit: 'lumpsum', quantity: 1, rate, discountPercent: 0, gstRate: 0, hsnSac: null }];
beforeAll(async () => {
  app = await freshApp();
  ({ owner } = await firmWithMember(app, 'accounts'));
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

async function issued(kind: 'tax' | 'proforma', rate: number, projectId?: string) {
  const inv = (await call(app, owner, 'POST', '/api/invoices', { kind, projectId, clientName: 'Priya Rao' })).json().invoice;
  await call(app, owner, 'PUT', `/api/invoices/${inv.id}`, { ...inv, clientName: 'Priya Rao', items: item(rate) });
  const res = await call(app, owner, 'POST', `/api/invoices/${inv.id}/issue`, {});
  expect(res.statusCode, res.body).toBe(200);
  // Everything that can happen to an invoice after it is made.
  await pool.query(
    `update invoice set viewed_at = now(), reminder_sent_at = now(), expected_payment_date = $2, approved_at = now(), irn = 'IRN-1', irn_ack_no = 'ACK-1', irn_qr = 'QR', pay_link_id = 'plink', pay_link_url = 'https://pay.example', write_off_reason = 'none' where id = $1`,
    [inv.id, today],
  );
  return inv.id as string;
}

it.each([['tax', 'credit-note'], ['tax', 'debit-note'], ['proforma', 'convert']] as const)('a paper made from a %s invoice (%s) carries nothing that happened to it', async (kind, how) => {
  const id = await issued(kind, 50000);
  const res = await call(app, owner, 'POST', `/api/invoices/${id}/${how}`, {});
  expect(res.statusCode, res.body).toBe(201);
  const row = (await pool.query('select * from invoice where id = $1', [res.json().invoice.id])).rows[0];
  expect(row.client_name).toBe('Priya Rao');
  expect(row.status).toBe('draft');
  for (const k of ['viewed_at', 'reminder_sent_at', 'expected_payment_date', 'approved_at', 'irn', 'irn_ack_no', 'irn_qr', 'pay_link_id', 'pay_link_url', 'write_off_reason', 'share_token', 'number', 'issued_at']) expect(row[k], k).toBeNull();
  if (how === 'convert') expect(Number(row.total)).toBe(50000);
});

it('offers no more invoices once the invoices cover what was agreed, also when they name no step', async () => {
  const projectId = (await call(app, owner, 'POST', '/api/projects', { name: 'Rao flat', clientName: 'Priya Rao', contractValue: 100000, startDate: today, stages: [] })).json().project.id as string;
  await call(app, owner, 'PUT', `/api/projects/${projectId}/milestones`, { milestones: [{ label: 'Advance', percent: 40 }, { label: 'Handover', percent: 60 }] });
  const steps = async () => ((await call(app, owner, 'GET', `/api/projects/${projectId}`)).json().milestones as Array<{ canBill: boolean }>).map((m) => m.canBill);
  expect(await steps()).toEqual([true, true]);
  await issued('tax', 40000, projectId);
  expect(await steps()).toEqual([true, true]);
  await issued('tax', 60000, projectId);
  expect(await steps()).toEqual([false, false]);
});
