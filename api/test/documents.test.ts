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

const boundary = '----archcrmdocs';
function form(fields: Record<string, string>, file: { name: string; type: string; body: Buffer }) {
  const parts = Object.entries(fields).map(([k, v]) => Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`));
  return Buffer.concat([
    ...parts,
    Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${file.name}"\r\nContent-Type: ${file.type}\r\n\r\n`),
    file.body,
    Buffer.from(`\r\n--${boundary}--\r\n`),
  ]);
}
const upload = (client: Client, url: string, payload: Buffer) =>
  app.inject({ method: 'POST', url, payload, headers: { cookie: client.cookie, 'x-workspace-id': client.workspaceId!, 'content-type': `multipart/form-data; boundary=${boundary}` } });

describe('documents', () => {
  let owner: Client;
  let sales: Client;
  let docId: string;
  let leadId: string;

  it('uploads a drawing for a lead, lists it on the lead and keeps it private from other own-records users', async () => {
    ({ owner, member: sales } = await firmWithMember(app, 'sales'));
    leadId = (await call(app, owner, 'POST', '/api/leads', { name: 'Neha Joshi', phone: '9822001122', source: 'website' })).json().lead.id;
    const res = await upload(owner, '/api/documents', form({ title: 'Kitchen layout', category: 'drawing', leadId }, { name: 'kitchen.pdf', type: 'application/pdf', body: Buffer.from('%PDF-1.4 test') }));
    expect(res.statusCode).toBe(201);
    docId = res.json().document.id;
    const list = (await call(app, owner, 'GET', `/api/documents?leadId=${leadId}`)).json().documents;
    expect(list[0]).toMatchObject({ title: 'Kitchen layout', category: 'drawing', currentRevision: 0, fileName: 'kitchen.pdf', leadName: 'Neha Joshi' });
    expect((await call(app, sales, 'GET', `/api/documents/${docId}`)).statusCode).toBe(404);
    const bad = await upload(owner, '/api/documents', form({ title: 'Virus', category: 'other' }, { name: 'run.exe', type: 'application/octet-stream', body: Buffer.from('MZ') }));
    expect(bad.statusCode).toBe(400);
  });

  it('serves the file, adds revisions and resets approval', async () => {
    const file = await app.inject({ method: 'GET', url: `/api/documents/${docId}/revisions/0/file`, headers: { cookie: owner.cookie, 'x-workspace-id': owner.workspaceId! } });
    expect(file.statusCode).toBe(200);
    expect(file.headers['content-type']).toBe('application/pdf');
    expect(file.body).toContain('%PDF');
    const rev = await upload(owner, `/api/documents/${docId}/revisions`, form({ note: 'Moved the sink to the window' }, { name: 'kitchen-r1.pdf', type: 'application/pdf', body: Buffer.from('%PDF-1.4 r1') }));
    expect(rev.json().revision).toBe(1);
    const detail = (await call(app, owner, 'GET', `/api/documents/${docId}`)).json();
    expect(detail.revisions.map((r: { revision: number }) => r.revision)).toEqual([1, 0]);
    expect(detail.revisions[0].note).toBe('Moved the sink to the window');
  });

  it('lets the client approve or ask for changes through the link, and a new revision needs approval again', async () => {
    const { token } = (await call(app, owner, 'POST', `/api/documents/${docId}/request-approval`, {})).json();
    const pub = await app.inject({ method: 'GET', url: `/api/public/documents/${token}` });
    expect(pub.json()).toMatchObject({ document: { title: 'Kitchen layout', status: 'for_approval', revision: 1 }, file: { fileName: 'kitchen-r1.pdf' } });
    const noNote = await app.inject({ method: 'POST', url: `/api/public/documents/${token}/respond`, payload: { decision: 'changes_requested', name: 'Neha Joshi' } });
    expect(noNote.statusCode).toBe(400);
    await app.inject({ method: 'POST', url: `/api/public/documents/${token}/respond`, payload: { decision: 'changes_requested', name: 'Neha Joshi', note: 'Need a tall unit for the fridge' } });
    expect((await call(app, owner, 'GET', `/api/documents/${docId}`)).json().document).toMatchObject({ status: 'changes_requested', clientResponseNote: 'Need a tall unit for the fridge' });
    await upload(owner, `/api/documents/${docId}/revisions`, form({}, { name: 'kitchen-r2.pdf', type: 'application/pdf', body: Buffer.from('%PDF r2') }));
    await call(app, owner, 'POST', `/api/documents/${docId}/request-approval`, {});
    await app.inject({ method: 'POST', url: `/api/public/documents/${token}/respond`, payload: { decision: 'approved', name: 'Neha Joshi' } });
    expect((await call(app, owner, 'GET', `/api/documents/${docId}`)).json().document).toMatchObject({ status: 'approved', currentRevision: 2, clientResponseBy: 'Neha Joshi' });
    expect((await app.inject({ method: 'GET', url: `/api/public/documents/${token}/file` })).body).toContain('r2');
  });

  it('deletes a document with its files', async () => {
    expect((await call(app, owner, 'DELETE', `/api/documents/${docId}`)).statusCode).toBe(204);
    expect((await call(app, owner, 'GET', `/api/documents/${docId}`)).statusCode).toBe(404);
  });
});
