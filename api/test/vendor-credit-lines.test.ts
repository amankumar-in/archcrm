import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { call, firmWithMember, freshApp } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

describe('vendor credit notes with lines and GST', () => {
  it('works out GST on the returned lines, links the bill, and goes to Tally as a debit note', async () => {
    const { owner } = await firmWithMember(app, 'designer');
    await call(app, owner, 'PATCH', '/api/workspace', { state: 'MH' });
    const bill = (await call(app, owner, 'POST', '/api/purchase-bills', { vendorName: 'Return Ply Traders', vendorState: 'MH', billDate: today, items: [{ description: 'Ply 18 mm', unit: 'nos', quantity: 10, rate: 3000, gstRate: 18 }] })).json().bill;
    const res = await call(app, owner, 'POST', '/api/vendor-credits', { kind: 'credit_note', billId: bill.id, reason: 'returned', date: today, items: [{ description: 'Ply 18 mm returned (warped)', unit: 'nos', quantity: 2, rate: 3000, gstRate: 18 }] });
    expect(res.statusCode).toBe(201);
    expect(res.json().credit).toMatchObject({ vendorId: bill.vendorId, billId: bill.id, reason: 'returned', taxable: 6000, cgst: 540, sgst: 540, igst: 0, amount: 7080 });
    // A bill of another vendor is refused.
    const other = (await call(app, owner, 'POST', '/api/purchase-bills', { vendorName: 'Other Vendor', vendorState: 'MH', billDate: today, items: [{ description: 'X', unit: 'nos', quantity: 1, rate: 100, gstRate: 0 }] })).json().bill;
    expect((await call(app, owner, 'POST', '/api/vendor-credits', { kind: 'credit_note', vendorId: other.vendorId, billId: bill.id, date: today, items: [{ description: 'Y', unit: 'nos', quantity: 1, rate: 10, gstRate: 0 }] })).statusCode).toBe(400);
    // An amount-only credit note still works.
    expect((await call(app, owner, 'POST', '/api/vendor-credits', { kind: 'credit_note', vendorId: other.vendorId, date: today, amount: 50 })).statusCode).toBe(201);
    const xml = (await call(app, owner, 'GET', `/api/exports/tally?from=${today}&to=${today}`)).body;
    const note = xml.split('<TALLYMESSAGE').find((m) => m.includes('VCHTYPE="Debit Note"') && m.includes('Return Ply Traders'));
    expect(note).toBeTruthy();
    expect(note).toContain('<LEDGERNAME>Input CGST</LEDGERNAME><ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE><AMOUNT>540.00</AMOUNT>');
    expect(note).toContain('<LEDGERNAME>Purchase</LEDGERNAME><ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE><AMOUNT>6000.00</AMOUNT>');
  });
});
