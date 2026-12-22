import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
let owner: Client;
let sales: Client;
beforeAll(async () => {
  app = await freshApp();
  ({ owner, member: sales } = await firmWithMember(app, 'sales'));
  await call(app, owner, 'PATCH', '/api/workspace', { state: 'MH', gstin: '27AAPFU0939F1ZV' });
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
const settings = { quotePrefix: 'Q', quoteNextNumber: 101, quoteValidityDays: 20, quoteClientAccept: true, quoteEditAccepted: false, quoteAutoInvoice: 'draft', quoteHideZero: true, quoteTemplate: 'detailed', quoteAccent: 'teal', quoteApprovalLimit: null, quoteMaxDiscount: 10, defaultQuoteNotes: 'Thank you for choosing us.', defaultQuoteTerms: 'Prices valid for 20 days.' };

describe('quotation preferences, approvals and acceptance', () => {
  it('numbers from the firm’s next number and fills its defaults', async () => {
    expect((await call(app, sales, 'PUT', '/api/quote-settings', settings)).statusCode).toBe(403);
    expect((await call(app, owner, 'PUT', '/api/quote-settings', settings)).statusCode).toBe(200);
    const q = (await call(app, sales, 'POST', '/api/quotations', { clientName: 'Rhea Kapoor' })).json().quotation;
    expect(q).toMatchObject({ number: 101, notes: 'Thank you for choosing us.', terms: 'Prices valid for 20 days.' });
  });

  it('holds a quote with too much discount for an owner, then sends it', async () => {
    const q = (await call(app, sales, 'POST', '/api/quotations', { clientName: 'Rhea Kapoor' })).json().quotation;
    const put = await call(app, sales, 'PUT', `/api/quotations/${q.id}`, {
      title: 'Living room',
      quoteDate: today,
      clientName: 'Rhea Kapoor',
      placeOfSupply: 'MH',
      discountType: 'percent',
      discountValue: 15,
      shipping: 2000,
      shippingGstRate: 18,
      retainerPercent: 40,
      items: [
        { section: 'Living', description: 'TV unit', unit: 'sqft', quantity: 40, rate: 2000, gstRate: 18, discountAmount: 1000 },
        { section: 'Living', description: 'Wall panelling', unit: 'sqft', quantity: 100, rate: 500, gstRate: 18, clientQty: true },
        { section: 'Living', description: 'Free design visit', unit: 'nos', quantity: 1, rate: 0, gstRate: 18 },
      ],
    });
    expect(put.statusCode).toBe(200);
    // TV unit 80,000 less ₹1,000; panelling 50,000; quote discount 15% of 1,29,000; transport 2,000 added after it.
    expect(put.json().totals).toMatchObject({ subtotal: 130000, taxable: 109650 + 2000, shipping: 2000 });
    const sent = (await call(app, sales, 'POST', `/api/quotations/${q.id}/status`, { status: 'sent' })).json();
    expect(sent).toMatchObject({ pendingApproval: true, quotation: { status: 'pending_approval' } });
    expect((await call(app, sales, 'POST', `/api/quotations/${q.id}/share`)).statusCode).toBe(400);
    expect((await call(app, sales, 'POST', `/api/quotations/${q.id}/approval`, { decision: 'approve' })).statusCode).toBe(403);
    expect((await call(app, owner, 'POST', `/api/quotations/${q.id}/approval`, { decision: 'approve' })).json().quotation.status).toBe('approved');
    const share = (await call(app, sales, 'POST', `/api/quotations/${q.id}/share`)).json();
    expect(share.expiresOn > today).toBe(true);
    const pub = (await app.inject({ method: 'GET', url: `/api/public/quotations/${share.token}` })).json();
    // Zero lines are hidden from the client when the firm says so.
    expect(pub.items).toHaveLength(2);
    expect(pub.canDecide).toBe(true);
    await app.inject({ method: 'POST', url: `/api/public/quotations/${share.token}/question`, payload: { name: 'Rhea', message: 'Can the panelling be teak?' } });
    // The client takes 80 sq ft of panelling instead of 100, and accepts.
    const panel = pub.items.find((i: { description: string }) => i.description === 'Wall panelling');
    const tv = pub.items.find((i: { description: string }) => i.description === 'TV unit');
    const ok = await app.inject({ method: 'POST', url: `/api/public/quotations/${share.token}/decision`, payload: { decision: 'accepted', name: 'Rhea Kapoor', quantities: { [panel.id]: 80, [tv.id]: 99 } } });
    expect(ok.statusCode).toBe(200);
    const after = (await call(app, owner, 'GET', `/api/quotations/${q.id}`)).json();
    expect(after.items.find((i: { description: string }) => i.description === 'Wall panelling').quantity).toBe(80);
    expect(after.items.find((i: { description: string }) => i.description === 'TV unit').quantity).toBe(40);
    // One paper asks for money: the 40% advance the client agreed. The whole is billed when someone presses for it.
    expect(after.quotation.invoicedAt).toBeNull();
    const invs = (await call(app, owner, 'GET', '/api/invoices')).json().invoices;
    const retainer = invs.find((i: { kind: string }) => i.kind === 'retainer');
    // Accepted on the client's link: a draft for the team to issue.
    expect(retainer).toMatchObject({ status: 'draft', number: null });
    expect(retainer.total).toBe(Math.round(after.quotation.total * 0.4));
    expect(invs.some((i: { kind: string }) => i.kind === 'tax')).toBe(false);
    const draft = (await call(app, owner, 'POST', `/api/quotations/${q.id}/invoice`)).json().invoice;
    const d = (await call(app, owner, 'GET', `/api/invoices/${draft.id}`)).json();
    expect(d.items.map((i: { description: string }) => i.description)).toContain('Transport and handling');
    expect(d.invoice.total).toBe(after.quotation.total);
    const act = (await call(app, owner, 'GET', `/api/quotations/${q.id}/activity`)).json();
    const text = act.history.map((h: { text: string }) => h.text).join(' | ');
    expect(text).toContain('Submitted for approval');
    expect(text).toContain('Client opened');
    expect(text).toContain('Accepted by Rhea Kapoor');
    expect(text).toContain('Advance invoice');
    expect(act.history.some((h: { kind: string }) => h.kind === 'client')).toBe(true);
    // Turning the link off stops it working.
    await call(app, owner, 'POST', `/api/quotations/${q.id}/link`, { disable: true });
    expect((await app.inject({ method: 'GET', url: `/api/public/quotations/${share.token}` })).statusCode).toBe(404);
  });

  it('raises no retainer invoice when the advance is already received, and a new version starts unseen', async () => {
    const make = async (name: string) => {
      const q = (await call(app, owner, 'POST', '/api/quotations', { clientName: name })).json().quotation;
      await call(app, owner, 'PUT', `/api/quotations/${q.id}`, { title: 'Kitchen', quoteDate: today, clientName: name, placeOfSupply: 'MH', retainerPercent: 50, items: [{ section: '', description: 'Kitchen', unit: 'nos', quantity: 1, rate: 100000, gstRate: 18 }] });
      await call(app, owner, 'POST', `/api/quotations/${q.id}/status`, { status: 'sent' });
      return q.id as string;
    };
    const retainers = async (id: string) => (await pool.query(`select 1 from invoice where quotation_id = $1 and kind = 'retainer'`, [id])).rowCount;
    // Advance in hand: it is recorded on the booking, so one advance is not two invoices.
    const paid = await make('Advance Paid');
    expect((await call(app, owner, 'POST', `/api/quotations/${paid}/status`, { status: 'accepted', advanceReceived: true })).statusCode).toBe(200);
    expect(await retainers(paid)).toBe(0);
    // Not received: the retainer invoice asks the client for it.
    const due = await make('Advance Due');
    await call(app, owner, 'POST', `/api/quotations/${due}/status`, { status: 'accepted' });
    expect(await retainers(due)).toBe(1);
    // A version made from one the client opened and signed is not shown as opened or signed.
    const seen = await make('Seen Client');
    await pool.query(`update quotation set viewed_at = now(), signed_name = 'Seen Client', signed_at = now() where id = $1`, [seen]);
    const v2 = (await call(app, owner, 'POST', `/api/quotations/${seen}/revise`)).json().quotation;
    expect(v2).toMatchObject({ version: 2, status: 'draft', viewedAt: null, signedName: null, signedAt: null });
  });

  it('takes up to 5 files on a quote', async () => {
    const q = (await call(app, owner, 'POST', '/api/quotations', { clientName: 'Files Test' })).json().quotation;
    const boundary = '----q';
    const payload = Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="layout.pdf"\r\nContent-Type: application/pdf\r\n\r\n%PDF x\r\n--${boundary}--\r\n`);
    const up = await app.inject({ method: 'POST', url: `/api/quotations/${q.id}/attachments`, payload, headers: { cookie: owner.cookie, 'x-workspace-id': owner.workspaceId!, 'content-type': `multipart/form-data; boundary=${boundary}` } });
    expect(up.statusCode).toBe(201);
    const act = (await call(app, owner, 'GET', `/api/quotations/${q.id}/activity`)).json();
    expect(act.attachments[0]).toMatchObject({ fileName: 'layout.pdf', shared: true });
    expect((await call(app, owner, 'GET', '/api/quotations')).json().quotations.find((x: { id: string }) => x.id === q.id).attachments).toBe(1);
  });
});
