import { createHash } from 'node:crypto';
import { rm } from 'node:fs/promises';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { filePath } from '../src/routes/media.js';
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

  it('finds a drawing by its title or by the name of whose it is', async () => {
    const found = async (q: string) => (await call(app, owner, 'GET', `/api/documents?q=${encodeURIComponent(q)}`)).json().documents.length;
    expect(await found('kitchen')).toBe(1);
    expect(await found('neha')).toBe(1);
    expect(await found('nobody')).toBe(0);
  });

  it('makes a contract and files for someone who is only a contact, and can send them to that person', async () => {
    const contact = (await call(app, owner, 'POST', '/api/contacts', { name: 'Only Contact', phone: '9822009988', type: 'builder' })).json().contact;
    const [starter] = (await call(app, owner, 'GET', '/api/contract-templates')).json().templates;
    const filled = await call(app, owner, 'POST', '/api/contracts/fill', { templateId: starter.id, contactId: contact.id });
    expect(filled.statusCode).toBe(200);
    expect(filled.json().title).toContain('Only Contact');
    const made = await call(app, owner, 'POST', '/api/contracts', { title: 'Work order', text: filled.json().text, contactId: contact.id });
    expect(made.statusCode).toBe(201);
    const list = (await call(app, owner, 'GET', `/api/documents?contactId=${contact.id}`)).json().documents;
    expect(list.map((d: { title: string }) => d.title)).toContain('Work order');
    expect((await call(app, owner, 'GET', `/api/documents/${made.json().document.id}`)).json()).toMatchObject({ contactName: 'Only Contact', clientPhone: expect.stringContaining('9822009988') });
    expect((await call(app, sales, 'POST', '/api/contracts/fill', { templateId: starter.id, contactId: contact.id })).statusCode).toBeGreaterThanOrEqual(403);
  });

  it('says a file is missing, with words, when storage no longer has it', async () => {
    const doc = (await upload(owner, '/api/documents', form({ title: 'Lost sheet', category: 'drawing' }, { name: 'lost.pdf', type: 'application/pdf', body: Buffer.from('%PDF-1.4 lost') }))).json().document;
    const [{ storage_key: key }] = (await pool.query('select storage_key from document_revision where document_id = $1', [doc.id])).rows;
    await rm(filePath(key));
    const res = await app.inject({ method: 'GET', url: `/api/documents/${doc.id}/revisions/0/file`, headers: { cookie: owner.cookie, 'x-workspace-id': owner.workspaceId! } });
    expect(res.statusCode).toBe(404);
    expect(res.json()).toMatchObject({ code: 'file_missing' });
    const tab = await app.inject({ method: 'GET', url: `/api/documents/${doc.id}/revisions/0/file`, headers: { cookie: owner.cookie, 'x-workspace-id': owner.workspaceId!, accept: 'text/html,application/xhtml+xml' } });
    expect(tab.headers['content-type']).toContain('text/html');
    expect(tab.body).toContain('This file is missing');
    expect((await call(app, owner, 'GET', `/api/documents/${doc.id}`)).json().revisions[0].missing).toBe(true);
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

  it('shows the client only a sent revision, checks their phone digits, keeps every answer and tells the team', async () => {
    const { token } = (await call(app, owner, 'POST', `/api/documents/${docId}/request-approval`, {})).json();
    // Nothing is visible until it is marked as sent.
    expect((await app.inject({ method: 'GET', url: `/api/public/documents/${token}` })).statusCode).toBe(404);
    await call(app, owner, 'POST', `/api/documents/${docId}/mark-sent`, {});
    const pub = await app.inject({ method: 'GET', url: `/api/public/documents/${token}` });
    expect(pub.json()).toMatchObject({ document: { title: 'Kitchen layout', status: 'for_approval', revision: 1, note: 'Moved the sink to the window' }, file: { fileName: 'kitchen-r1.pdf' } });
    const respond = (payload: object) => app.inject({ method: 'POST', url: `/api/public/documents/${token}/respond`, payload });
    expect((await respond({ decision: 'approved', name: 'Someone', phoneLast4: '0000' })).statusCode).toBe(400);
    expect((await respond({ decision: 'changes_requested', name: 'Neha Joshi', phoneLast4: '1122' })).statusCode).toBe(400);
    expect((await respond({ decision: 'changes_requested', name: 'Neha Joshi', phoneLast4: '1122', note: 'Need a tall unit for the fridge' })).statusCode).toBe(200);
    // After asking for changes, the same revision cannot be approved.
    expect((await respond({ decision: 'approved', name: 'Neha Joshi', phoneLast4: '1122' })).statusCode).toBe(400);
    expect((await call(app, owner, 'GET', `/api/documents/${docId}`)).json().document).toMatchObject({ status: 'changes_requested', clientResponseRevision: 1 });

    // A new draft revision is not shown to the client until it is sent.
    await upload(owner, `/api/documents/${docId}/revisions`, form({ note: 'Added tall unit' }, { name: 'kitchen-r2.pdf', type: 'application/pdf', body: Buffer.from('%PDF r2') }));
    expect((await app.inject({ method: 'GET', url: `/api/public/documents/${token}` })).json().document.revision).toBe(1);
    expect((await respond({ decision: 'approved', name: 'Neha Joshi', phoneLast4: '1122' })).statusCode).toBe(400);
    await call(app, owner, 'POST', `/api/documents/${docId}/mark-sent`, {});
    expect((await respond({ decision: 'approved', name: 'Neha Joshi', phoneLast4: '1122' })).statusCode).toBe(200);
    const detail = (await call(app, owner, 'GET', `/api/documents/${docId}`)).json();
    expect(detail.document).toMatchObject({ status: 'approved', currentRevision: 2, clientResponseRevision: 2, clientResponseBy: 'Neha Joshi' });
    expect(detail.responses.map((r: { revision: number; decision: string; verifiedBy: string }) => `${r.revision}:${r.decision}:${r.verifiedBy}`)).toEqual(['2:approved:phone_digits', '1:changes_requested:phone_digits']);
    // The approval certificate names the exact file approved, by its SHA-256.
    const cert = (await call(app, owner, 'GET', `/api/documents/${docId}/certificate/${detail.responses[0].id}`)).json();
    expect(cert).toMatchObject({ document: { title: 'Kitchen layout' }, revision: { revision: 2, fileName: 'kitchen-r2.pdf' }, response: { decision: 'approved', name: 'Neha Joshi', verifiedBy: 'phone_digits' }, client: { name: 'Neha Joshi', phoneEnd: '1122' } });
    expect(cert.revision.sha256).toBe(createHash('sha256').update('%PDF r2').digest('hex'));
    expect((await app.inject({ method: 'GET', url: `/api/public/documents/${token}/file/2` })).body).toContain('r2');
    expect((await app.inject({ method: 'GET', url: `/api/public/documents/${token}/file/1` })).statusCode).toBe(404);
    // A new draft after approval keeps the approval: the client still sees R2 approved.
    await upload(owner, `/api/documents/${docId}/revisions`, form({}, { name: 'kitchen-r3.pdf', type: 'application/pdf', body: Buffer.from('%PDF r3') }));
    expect((await call(app, owner, 'GET', `/api/documents/${docId}`)).json().document).toMatchObject({ status: 'approved', currentRevision: 3, sharedRevision: 2 });
    expect((await app.inject({ method: 'GET', url: `/api/public/documents/${token}` })).json().document).toMatchObject({ status: 'approved', revision: 2, clientResponseBy: 'Neha Joshi' });
    // The team hears about it: a task for the uploader and lead activity.
    const tasks = (await call(app, owner, 'GET', '/api/tasks?view=open')).json().tasks.map((x: { title: string }) => x.title);
    // The approval task was created and closed when the uploader opened the document.
    expect(tasks).not.toContain('Client approved Kitchen layout');
    expect((await call(app, owner, 'GET', '/api/tasks?view=done')).json().tasks.map((x: { title: string }) => x.title)).toContain('Client approved Kitchen layout');
    // The change request was closed when R2 was sent.
    expect(tasks).not.toContain('Revise Kitchen layout for the client');
    const leadDetail = (await call(app, owner, 'GET', `/api/leads/${leadId}`)).json();
    expect(JSON.stringify(leadDetail.activities)).toMatch(/approved \\"Kitchen layout\\" R2|approved \"Kitchen layout\" R2/);
  });

  it('locks the client link after 5 wrong mobile-digit tries', async () => {
    const res = await upload(owner, '/api/documents', form({ title: 'Agreement', category: 'agreement', leadId }, { name: 'agreement.pdf', type: 'application/pdf', body: Buffer.from('%PDF a') }));
    const id = res.json().document.id;
    const { token } = (await call(app, owner, 'POST', `/api/documents/${id}/request-approval`, {})).json();
    await call(app, owner, 'POST', `/api/documents/${id}/mark-sent`, {});
    const respond = (digits: string) =>
      app.inject({ method: 'POST', url: `/api/public/documents/${token}/respond`, payload: { decision: 'approved', name: 'Guess', phoneLast4: digits }, remoteAddress: `10.0.0.${digits.slice(-1)}` });
    for (const d of ['0001', '0002', '0003', '0004']) expect((await respond(d)).statusCode).toBe(400);
    expect((await respond('0005')).statusCode).toBe(429);
    // Even the right digits are refused while locked.
    expect((await respond('1122')).statusCode).toBe(429);
    const lead = (await call(app, owner, 'GET', `/api/leads/${leadId}`)).json();
    expect(JSON.stringify(lead.activities)).toContain('locked for 30 minutes');
    expect((await call(app, owner, 'GET', `/api/documents/${id}`)).json().document.lockedUntil).not.toBeNull();
    await call(app, owner, 'POST', `/api/documents/${id}/unlock`, {});
    expect((await respond('1122')).statusCode).toBe(200);
  });

  it('refuses to share a document that has no client phone', async () => {
    const res = await upload(owner, '/api/documents', form({ title: 'Mood board', category: '3d_view' }, { name: 'mood.png', type: 'image/png', body: Buffer.from('png') }));
    expect((await call(app, owner, 'POST', `/api/documents/${res.json().document.id}/request-approval`, {})).statusCode).toBe(400);
  });

  it('moves a deleted document to the bin, and deleting it there removes it and its files', async () => {
    expect((await call(app, owner, 'DELETE', `/api/documents/${docId}`)).statusCode).toBe(204);
    expect((await call(app, owner, 'GET', `/api/documents/${docId}`)).json().document.deletedAt).toBeTruthy();
    expect((await call(app, owner, 'DELETE', `/api/documents/${docId}`)).statusCode).toBe(204);
    expect((await call(app, owner, 'GET', `/api/documents/${docId}`)).statusCode).toBe(404);
  });

describe('document folders', () => {
  it('files documents in nested folders, moves them, refuses loops and keeps files when a folder is deleted', async () => {
    const { owner } = await firmWithMember(app, 'designer');
    const drawings = (await call(app, owner, 'POST', '/api/document-folders', { name: 'Drawings' })).json().folder;
    expect((await call(app, owner, 'POST', '/api/document-folders', { name: 'drawings' })).statusCode).toBe(400);
    const kitchen = (await call(app, owner, 'POST', '/api/document-folders', { name: 'Kitchen', parentId: drawings.id })).json().folder;
    const up = await upload(owner, '/api/documents', form({ title: 'Kitchen elevation', category: 'drawing', folderId: kitchen.id }, { name: 'k.pdf', type: 'application/pdf', body: Buffer.from('%PDF-1.4 a') }));
    expect(up.statusCode).toBe(201);
    const loose = (await upload(owner, '/api/documents', form({ title: 'Site photo', category: 'site_photo' }, { name: 's.pdf', type: 'application/pdf', body: Buffer.from('%PDF-1.4 b') }))).json().document;
    const inKitchen = (await call(app, owner, 'GET', `/api/documents?folder=${kitchen.id}`)).json().documents.map((d: { title: string }) => d.title);
    expect(inKitchen).toEqual(['Kitchen elevation']);
    expect((await call(app, owner, 'GET', '/api/documents?folder=root')).json().documents.map((d: { title: string }) => d.title)).toEqual(['Site photo']);
    // Search looks in every folder.
    expect((await call(app, owner, 'GET', '/api/documents?folder=root&q=elevation')).json().documents).toHaveLength(1);
    expect((await call(app, owner, 'POST', '/api/documents/move', { ids: [loose.id], folderId: drawings.id })).json().moved).toBe(1);
    const folders = (await call(app, owner, 'GET', '/api/document-folders')).json().folders as Array<{ name: string; files: number }>;
    expect(folders.find((f) => f.name === 'Drawings')?.files).toBe(1);
    expect((await call(app, owner, 'PATCH', `/api/document-folders/${drawings.id}`, { parentId: kitchen.id })).statusCode).toBe(400);
    // Deleting Drawings keeps its file and its Kitchen folder, one level up.
    await call(app, owner, 'DELETE', `/api/document-folders/${drawings.id}`);
    expect((await call(app, owner, 'GET', '/api/documents?folder=root')).json().documents.map((d: { title: string }) => d.title)).toEqual(['Site photo']);
    const after = (await call(app, owner, 'GET', '/api/document-folders')).json().folders as Array<{ name: string; parentId: string | null }>;
    expect(after).toEqual([expect.objectContaining({ name: 'Kitchen', parentId: null })]);
  });
});

describe('drawing markups', () => {
  it('pins comments on a revision, numbers them, threads replies, resolves, and tells the uploader', async () => {
    const { owner, member } = await firmWithMember(app, 'admin');
    const doc = (await upload(owner, '/api/documents', form({ title: 'Living room elevation', category: 'drawing' }, { name: 'lr.pdf', type: 'application/pdf', body: Buffer.from('%PDF-1.4 c') }))).json().document;
    expect((await call(app, member, 'POST', `/api/documents/${doc.id}/markups`, { revision: 3, x: 0.5, y: 0.5, body: 'x' })).statusCode).toBe(400);
    expect((await call(app, member, 'POST', `/api/documents/${doc.id}/markups`, { revision: 0, x: 1.4, y: 0.5, body: 'x' })).statusCode).toBe(400);
    const a = (await call(app, member, 'POST', `/api/documents/${doc.id}/markups`, { revision: 0, page: 1, x: 0.25, y: 0.4, body: 'TV unit 150 mm wider' })).json().pin;
    const b = (await call(app, member, 'POST', `/api/documents/${doc.id}/markups`, { revision: 0, page: 2, x: 0.7, y: 0.1, body: 'Move the switchboard left' })).json().pin;
    expect([a.number, b.number]).toEqual([1, 2]);
    await call(app, owner, 'POST', `/api/documents/${doc.id}/markups/${a.id}/replies`, { body: 'Done in R1' });
    await call(app, owner, 'PATCH', `/api/documents/${doc.id}/markups/${a.id}`, { resolved: true });
    // Only the person who placed a pin can move it.
    expect((await call(app, owner, 'PATCH', `/api/documents/${doc.id}/markups/${b.id}`, { x: 0.1 })).statusCode).toBe(403);
    const list = (await call(app, owner, 'GET', `/api/documents/${doc.id}/markups?revision=0`)).json();
    expect(list.open).toBe(1);
    expect(list.pins[0]).toMatchObject({ number: 1, body: 'TV unit 150 mm wider', replies: [expect.objectContaining({ body: 'Done in R1' })] });
    expect(list.pins[0].resolvedAt).not.toBeNull();
    const notes = (await call(app, owner, 'GET', '/api/notifications')).json();
    expect(JSON.stringify(notes)).toContain('marked up the drawing “Living room elevation”');
  });
});
});
