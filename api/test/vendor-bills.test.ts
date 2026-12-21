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

const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

function form(fields: Record<string, string>, file: { name: string; type: string; body: string } | null) {
  const boundary = 'X-BOUNDARY';
  const parts = Object.entries(fields).map(([k, v]) => `--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`);
  const tail = file ? `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${file.name}"\r\nContent-Type: ${file.type}\r\n\r\n${file.body}\r\n` : '';
  return { payload: Buffer.from(parts.join('') + tail + `--${boundary}--\r\n`), headers: { 'content-type': `multipart/form-data; boundary=${boundary}` } };
}

describe('bills sent by vendors', () => {
  let owner: Client;
  let poId: string;
  let token: string;

  it('lets the vendor send their bill from the order link', async () => {
    ({ owner } = await firmWithMember(app, 'site_supervisor'));
    await call(app, owner, 'PATCH', '/api/workspace', { state: 'MH' });
    const vendor = (await call(app, owner, 'POST', '/api/contacts', { type: 'vendor', name: 'Ramesh', company: 'Shree Plywood', phone: '9822012311', state: 'MH' })).json().contact;
    poId = (await call(app, owner, 'POST', '/api/purchase-orders', { vendorId: vendor.id })).json().order.id;
    await call(app, owner, 'PUT', `/api/purchase-orders/${poId}`, { vendorId: vendor.id, vendorName: 'Shree Plywood', vendorState: 'MH', orderDate: today, items: [{ description: 'BWP plywood 18 mm', unit: 'sheet', quantity: 10, rate: 3000, gstRate: 18 }] });
    await call(app, owner, 'POST', `/api/purchase-orders/${poId}/status`, { status: 'sent' });
    token = (await call(app, owner, 'POST', `/api/purchase-orders/${poId}/share`, {})).json().token;
    // Without a file, or a file that isn't a bill, nothing is saved.
    const none = form({ name: 'Ramesh', billNumber: 'SP/101', billDate: today, amount: '35400' }, null);
    expect((await app.inject({ method: 'POST', url: `/api/public/purchase-orders/${token}/bills`, ...none })).statusCode).toBe(400);
    const exe = form({ name: 'Ramesh', billNumber: 'SP/101', billDate: today, amount: '35400' }, { name: 'bill.exe', type: 'application/x-msdownload', body: 'MZ' });
    expect((await app.inject({ method: 'POST', url: `/api/public/purchase-orders/${token}/bills`, ...exe })).statusCode).toBe(400);
    const ok = form({ name: 'Ramesh', billNumber: 'SP/101', billDate: today, amount: '35400' }, { name: 'SP-101.pdf', type: 'application/pdf', body: '%PDF-1.4 bill' });
    expect((await app.inject({ method: 'POST', url: `/api/public/purchase-orders/${token}/bills`, ...ok })).statusCode).toBe(201);
    const list = (await call(app, owner, 'GET', `/api/purchase-orders/${poId}/vendor-bills`)).json().bills;
    expect(list[0]).toMatchObject({ billNumber: 'SP/101', amount: 35400, submittedBy: 'Ramesh', status: 'new' });
    expect(list[0].fileKey).toBeUndefined();
  });

  it('records it as a bill with the vendor’s number, date and file, once', async () => {
    const u = (await call(app, owner, 'GET', `/api/purchase-orders/${poId}/vendor-bills`)).json().bills[0];
    const file = await call(app, owner, 'GET', `/api/purchase-orders/${poId}/vendor-bills/${u.id}/file`);
    expect(file.statusCode).toBe(200);
    expect(file.headers['content-type']).toBe('application/pdf');
    const rec = await call(app, owner, 'POST', `/api/purchase-orders/${poId}/vendor-bills/${u.id}/record`, {});
    expect(rec.statusCode).toBe(201);
    expect(rec.json().bill).toMatchObject({ vendorBillNumber: 'SP/101', billDate: today, total: 35400, attachmentName: 'SP-101.pdf' });
    expect(rec.json().difference).toBe(0);
    expect((await call(app, owner, 'POST', `/api/purchase-orders/${poId}/vendor-bills/${u.id}/record`, {})).statusCode).toBe(400);
    expect((await call(app, owner, 'GET', `/api/purchase-orders/${poId}/vendor-bills`)).json().bills[0]).toMatchObject({ status: 'recorded', billId: rec.json().bill.id });
  });
});
