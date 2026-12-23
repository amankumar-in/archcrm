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

/** One payment of ₹3,00,000 on a project: ₹1,92,400 on the first invoice, ₹1,00,000 on the second, ₹7,600 on none. */
async function split() {
  const projectId = (await call(app, owner, 'POST', '/api/projects', { name: 'Split flat', clientName: 'Priya Rao', contractValue: 900000, startDate: today, stages: [] })).json().project.id as string;
  const bill = async (rate: number) => {
    const inv = (await call(app, owner, 'POST', '/api/invoices', { kind: 'tax', projectId })).json().invoice;
    await call(app, owner, 'PUT', `/api/invoices/${inv.id}`, { ...inv, items: [{ description: 'Work', unit: 'lumpsum', quantity: 1, rate, discountPercent: 0, gstRate: 0, hsnSac: null }] });
    await call(app, owner, 'POST', `/api/invoices/${inv.id}/issue`, {});
    return inv.id as string;
  };
  const a = await bill(192400);
  const b = await bill(100000);
  const { rows } = await pool.query(
    `insert into project_payment (project_id, number, amount, tds, bank_charges, received_on, mode, reference, invoice_id)
     select $1, 71, x.amount, 0, 0, $2, 'upi', 'UTR-SPLIT', x.invoice from (values (192400, $3::uuid), (100000, $4::uuid), (7600, null::uuid)) x(amount, invoice) returning id, amount`,
    [projectId, today, a, b],
  );
  return { projectId, a, b, ids: rows.map((r) => r.id as string) };
}

it('shows the whole payment and every invoice, whichever part is opened', async () => {
  const { ids } = await split();
  for (const id of ids) {
    const r = (await call(app, owner, 'GET', `/api/receipts/p/${id}`)).json();
    expect(r.receipt.amount).toBe(300000);
    expect(r.parts.map((p: { total: number }) => p.total).sort((x: number, y: number) => x - y)).toEqual([7600, 100000, 192400]);
    expect(r.receipt.invoiceNumber.split(', ')).toHaveLength(2);
  }
});

it('changes the day and reference of the whole payment when one part is edited, and deletes all of it', async () => {
  const { projectId, ids } = await split();
  const res = await call(app, owner, 'PUT', `/api/receipts/p/${ids[1]}`, { amount: 90000, tds: 0, bankCharges: 0, receivedOn: today, mode: 'neft', reference: 'UTR-NEW' });
  expect(res.statusCode, res.body).toBe(200);
  const ways = await pool.query('select distinct mode, reference from project_payment where project_id = $1', [projectId]);
  expect(ways.rows).toEqual([{ mode: 'neft', reference: 'UTR-NEW' }]);
  const left = (await pool.query('select id from project_payment where project_id = $1 limit 1', [projectId])).rows[0].id;
  expect((await call(app, owner, 'DELETE', `/api/receipts/p/${left}`)).statusCode).toBe(204);
  expect((await pool.query('select count(*)::int as n from project_payment where project_id = $1', [projectId])).rows[0].n).toBe(0);
  expect((await pool.query("select count(*)::int as n from invoice where project_id = $1 and status in ('paid', 'partly_paid')", [projectId])).rows[0].n).toBe(0);
});
