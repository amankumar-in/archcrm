import { writeFileSync } from 'node:fs';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db, pool } from '../src/db/client.js';
import { document, workspace } from '../src/db/schema/index.js';
import { indianWords, unknownFields } from '../src/lib/contract-fields.js';
import { contractPdf, parseContract } from '../src/lib/contract-pdf.js';
import { contractStarters } from '../src/modules/contract-starters.js';
import { call, firmWithMember, freshApp } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

describe('contract templates', () => {
  it('writes amounts in Indian words and reads the simple formatting', () => {
    expect(indianWords(1234567)).toBe('Twelve Lakh Thirty Four Thousand Five Hundred Sixty Seven');
    expect(indianWords(1_50_00_000)).toBe('One Crore Fifty Lakh');
    expect(parseContract('# A\n\nHello **you**\n- one')).toEqual([
      { kind: 'h1', runs: [{ text: 'A', bold: false }] },
      { kind: 'p', runs: [{ text: 'Hello ', bold: false }, { text: 'you', bold: true }] },
      { kind: 'bullet', runs: [{ text: 'one', bold: false }] },
    ]);
    for (const s of contractStarters) expect(unknownFields(s.body), s.name).toEqual([]);
  });

  it('fills a template from the project, saves a PDF, and edits it into a new revision', async () => {
    const { owner } = await firmWithMember(app, 'admin');
    const p = (await call(app, owner, 'POST', '/api/projects', { name: 'Deshpande 3BHK', clientName: 'Rohit Deshpande', contractValue: 1250000, siteAddress: 'Baner, Pune' })).json().project;
    expect((await call(app, owner, 'POST', '/api/contract-templates', { name: 'Bad', body: 'Hi {{clientname}}' })).json().message).toContain('{{clientname}}');
    const t = (await call(app, owner, 'POST', '/api/contract-templates', { name: 'Our agreement', body: '# Agreement\n\n**{{client_name}}** pays {{contract_value}} ({{contract_value_words}}) for {{site_address}}. GSTIN {{client_gstin}}' })).json().template;
    const f = (await call(app, owner, 'POST', '/api/contracts/fill', { templateId: t.id, projectId: p.id })).json();
    expect(f.text).toContain('**Rohit Deshpande** pays ₹12,50,000 (Rupees Twelve Lakh Fifty Thousand Only) for Baner, Pune.');
    expect(f.missing).toEqual([{ key: 'client_gstin', label: 'Client GSTIN' }]);
    const doc = (await call(app, owner, 'POST', '/api/contracts', { title: f.title, text: f.text, projectId: p.id })).json().document;
    expect(doc).toMatchObject({ category: 'agreement', projectId: p.id });
    const file = await call(app, owner, 'GET', `/api/documents/${doc.id}/revisions/0/file`);
    expect(file.headers['content-type']).toContain('application/pdf');
    expect(file.rawPayload.subarray(0, 5).toString()).toBe('%PDF-');
    expect((await call(app, owner, 'PUT', `/api/contracts/${doc.id}`, { text: `${f.text}\n\nChanged.` })).json().revision).toBe(1);
    expect((await call(app, owner, 'GET', `/api/documents/${doc.id}`)).json().document.currentRevision).toBe(1);
  });

  it('lays out a long contract in Hindi and English without stray pages', async () => {
    const pdf = await contractPdf({ title: 'Agreement', body: `${contractStarters[0].body}\n\nकुल राशि ₹12,50,000`, firm: 'Rao Interiors', firmLine: 'Baner, Pune', client: 'Rohit Deshpande' });
    if (process.env.PDF_OUT) writeFileSync(process.env.PDF_OUT, pdf);
    expect(pdf.toString('latin1').match(/\/Type \/Page\b(?!s)/g)!.length).toBeLessThanOrEqual(3);
  });

  it('ends a document link on its date and stops uploads when storage is full', async () => {
    const { owner } = await firmWithMember(app, 'designer');
    const p = (await call(app, owner, 'POST', '/api/projects', { name: 'Link check', clientName: 'A Client', clientPhone: '9822044444' })).json().project;
    const doc = (await call(app, owner, 'POST', '/api/contracts', { title: 'Letter', text: 'Hello', projectId: p.id })).json().document;
    const { token } = (await call(app, owner, 'POST', `/api/documents/${doc.id}/request-approval`, {})).json();
    await call(app, owner, 'POST', `/api/documents/${doc.id}/mark-sent`, {});
    const open = () => app.inject({ method: 'GET', url: `/api/public/documents/${token}` });
    expect((await open()).statusCode).toBe(200);
    await call(app, owner, 'PATCH', `/api/documents/${doc.id}`, { shareExpiresOn: '2020-01-01' });
    expect((await open()).statusCode).toBe(410);
    expect((await app.inject({ method: 'GET', url: `/api/public/documents/${token}/file/0` })).statusCode).toBe(410);

    await db.update(workspace).set({ storageGb: 0 }).where(eq(workspace.id, owner.workspaceId!));
    const boundary = 'x';
    const up = await app.inject({ method: 'POST', url: '/api/documents', headers: { cookie: owner.cookie, 'x-workspace-id': owner.workspaceId!, 'content-type': `multipart/form-data; boundary=${boundary}` }, payload: `--x\r\nContent-Disposition: form-data; name="file"; filename="a.pdf"\r\nContent-Type: application/pdf\r\n\r\n%PDF\r\n--x--\r\n` });
    expect(up.json()).toMatchObject({ code: 'storage_full' });
    expect(await db.select().from(document).where(eq(document.workspaceId, owner.workspaceId!))).toHaveLength(1);
  });
});
