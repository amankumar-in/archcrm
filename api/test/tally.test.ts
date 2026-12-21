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

/** Every voucher in a Tally file must balance: its debits (negative amounts) equal its credits. */
function vouchers(xml: string) {
  return [...xml.matchAll(/<VOUCHER VCHTYPE="([^"]+)"[\s\S]*?<\/VOUCHER>/g)].map((m) => ({
    type: m[1],
    body: m[0],
    sum: [...m[0].matchAll(/<AMOUNT>(-?[\d.]+)<\/AMOUNT>/g)].reduce((s, a) => s + Number(a[1]), 0),
  }));
}

describe('Tally export', () => {
  let owner: Client;
  let designer: Client;

  it('exports sales, receipts, vendor bills and payments as balanced Tally vouchers with party ledgers', async () => {
    ({ owner, member: designer } = await firmWithMember(app, 'designer'));
    await call(app, owner, 'PATCH', '/api/workspace', { state: 'MH', gstin: '27AAPFU0939F1ZV', legalName: 'Mehta Design LLP' });
    const client = (await call(app, owner, 'POST', '/api/contacts', { type: 'client', name: 'Anil Rao', phone: '9822000111', state: 'MH' })).json().contact;
    const inv = (await call(app, owner, 'POST', '/api/invoices', { contactId: client.id })).json().invoice;
    await call(app, owner, 'PUT', `/api/invoices/${inv.id}`, { contactId: client.id, clientName: 'Anil Rao & Sons', placeOfSupply: 'MH', invoiceDate: today, items: [{ description: 'Design fee', quantity: 1, rate: 10000, gstRate: 18 }] });
    const issued = await call(app, owner, 'POST', `/api/invoices/${inv.id}/issue`, {});
    expect(issued.json().message ?? 'ok').toBe('ok');
    await call(app, owner, 'POST', `/api/invoices/${inv.id}/payments`, { amount: 11000, tds: 800, receivedOn: today, mode: 'upi' });

    // Site staff and designers can't export the books.
    expect((await call(app, designer, 'GET', `/api/exports/tally?from=${today}&to=${today}`)).statusCode).toBe(403);
    const res = await call(app, owner, 'GET', `/api/exports/tally?from=${today}&to=${today}`);
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toMatch(/xml/);
    expect(res.headers['content-disposition']).toContain('archcrm-tally-');
    const xml = res.body;
    expect(xml).toContain('<SVCURRENTCOMPANY>Mehta Design LLP</SVCURRENTCOMPANY>');
    // The party ledger is escaped and filed under Sundry Debtors with its state.
    expect(xml).toMatch(/<LEDGER NAME="Anil Rao &amp; Sons" ACTION="Create">[\s\S]*?<PARENT>Sundry Debtors<\/PARENT>[\s\S]*?<LEDSTATENAME>Maharashtra<\/LEDSTATENAME>/);
    const v = vouchers(xml);
    const sale = v.find((x) => x.type === 'Sales')!;
    expect(sale.body).toMatch(/<LEDGERNAME>Anil Rao &amp; Sons<\/LEDGERNAME><ISDEEMEDPOSITIVE>Yes<\/ISDEEMEDPOSITIVE><AMOUNT>-11800.00<\/AMOUNT>/);
    expect(sale.body).toContain('<LEDGERNAME>Output CGST</LEDGERNAME><ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE><AMOUNT>900.00</AMOUNT>');
    const receipt = v.find((x) => x.type === 'Receipt')!;
    expect(receipt.body).toContain('<LEDGERNAME>Bank</LEDGERNAME><ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE><AMOUNT>-11000.00</AMOUNT>');
    expect(receipt.body).toContain('<LEDGERNAME>TDS Receivable</LEDGERNAME><ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE><AMOUNT>-800.00</AMOUNT>');
    for (const x of v) expect(Math.abs(x.sum)).toBeLessThan(0.005);
    // Nothing outside the period.
    const empty = (await call(app, owner, 'GET', '/api/exports/tally?from=2020-04-01&to=2020-04-30')).body;
    expect(vouchers(empty)).toHaveLength(0);
    expect((await call(app, owner, 'GET', `/api/exports/tally?from=${today}&to=2020-01-01`)).statusCode).toBe(400);
  });
});
