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

const boundary = '----archcrmsnag';
const form = (fields: Record<string, string>, file?: { name: string; type: string; body: Buffer }) =>
  Buffer.concat([
    ...Object.entries(fields).map(([k, v]) => Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`)),
    ...(file ? [Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${file.name}"\r\nContent-Type: ${file.type}\r\n\r\n`), file.body, Buffer.from('\r\n')] : []),
    Buffer.from(`--${boundary}--\r\n`),
  ]);
const post = (url: string, payload: Buffer, client?: Client) =>
  app.inject({ method: 'POST', url, payload, headers: { ...(client ? { cookie: client.cookie, 'x-workspace-id': client.workspaceId! } : {}), 'content-type': `multipart/form-data; boundary=${boundary}` } });

describe('contractor snag link', () => {
  it('shows a contractor only their snags, and lets them mark one fixed with a photo', async () => {
    const { owner } = await firmWithMember(app, 'designer');
    const pr = (await call(app, owner, 'POST', '/api/projects', { name: 'Nair flat', clientName: 'Mr. Nair', jobType: 'custom', startDate: '2027-03-01', contractValue: 0 })).json().project;
    const carpenter = (await call(app, owner, 'POST', '/api/contacts', { type: 'vendor', name: 'Ravi Carpentry', phone: '9822077001' })).json().contact;
    const painter = (await call(app, owner, 'POST', '/api/contacts', { type: 'vendor', name: 'Sunil Painters', phone: '9822077002' })).json().contact;
    const before = await post(`/api/projects/${pr.id}/photos`, form({}, { name: 'gap.jpg', type: 'image/jpeg', body: Buffer.from('jpeg-before') }), owner);
    expect(before.statusCode).toBe(201);
    const mine = (await call(app, owner, 'POST', `/api/projects/${pr.id}/punch`, { title: 'Wardrobe shutter gap', location: 'Master bedroom', vendorId: carpenter.id, photoId: before.json().photo.id })).json().item;
    await call(app, owner, 'POST', `/api/projects/${pr.id}/punch`, { title: 'Paint patch near switch', vendorId: painter.id });
    const link = (await call(app, owner, 'POST', `/api/projects/${pr.id}/punch/share`, { vendorId: carpenter.id })).json().link as string;
    // The same link each time for the same contractor and project.
    expect((await call(app, owner, 'POST', `/api/projects/${pr.id}/punch/share`, { vendorId: carpenter.id })).json().link).toBe(link);
    const token = link.split('/snags/')[1]!;

    const page = (await app.inject({ method: 'GET', url: `/api/public/snags/${token}` })).json();
    expect(page).toMatchObject({ project: 'Nair flat', contractor: 'Ravi Carpentry' });
    expect(page.items.map((i: { title: string }) => i.title)).toEqual(['Wardrobe shutter gap']);
    expect((await app.inject({ method: 'GET', url: `/api/public/snags/${token}/photos/${before.json().photo.id}` })).body).toBe('jpeg-before');

    expect((await post(`/api/public/snags/${token}/items/${mine.id}/fixed`, form({ note: 'Hinge adjusted' }))).statusCode).toBe(400);
    const done = await post(`/api/public/snags/${token}/items/${mine.id}/fixed`, form({ note: 'Hinge adjusted' }, { name: 'fixed.jpg', type: 'image/jpeg', body: Buffer.from('jpeg-after') }));
    expect(done.statusCode).toBe(201);
    const item = (await call(app, owner, 'GET', `/api/projects/${pr.id}/tools`)).json().punch.find((x: { id: string }) => x.id === mine.id);
    expect(item).toMatchObject({ status: 'ready_for_review', fixedNote: 'Hinge adjusted', vendorName: 'Ravi Carpentry' });
    expect((await app.inject({ method: 'GET', url: `/api/public/snags/${token}/photos/${item.fixPhotoId}` })).body).toBe('jpeg-after');
    expect((await app.inject({ method: 'GET', url: '/api/public/snags/not-a-real-token-123456' })).statusCode).toBe(404);
  });
});
