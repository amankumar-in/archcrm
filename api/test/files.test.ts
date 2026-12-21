// Documents: bin and restore, star, revision labels, and every file of the firm in one list.
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
let owner: Client;
beforeAll(async () => {
  app = await freshApp();
  ({ owner } = await firmWithMember(app, 'designer'));
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

async function upload(fields: Record<string, string>, name: string) {
  const boundary = 'X-BOUNDARY';
  const parts = Object.entries(fields).map(([k, v]) => `--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`);
  const body = Buffer.concat([Buffer.from(parts.join('')), Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\nContent-Type: application/pdf\r\n\r\n%PDF-1.4 test\r\n--${boundary}--\r\n`)]);
  return app.inject({ method: 'POST', url: '/api/documents', payload: body, headers: { cookie: owner.cookie, origin: 'http://localhost:5173', 'x-workspace-id': owner.workspaceId!, 'content-type': `multipart/form-data; boundary=${boundary}` } });
}

describe('documents', () => {
  it('labels revisions, stars, bins and restores, and lists every file in one place', async () => {
    const res = await upload({ title: 'Kitchen elevation', category: 'drawing', label: 'R0 – For client approval' }, 'kitchen.pdf');
    expect(res.statusCode).toBe(201);
    const id = res.json().document.id;
    let list = (await call(app, owner, 'GET', '/api/documents')).json().documents;
    expect(list[0]).toMatchObject({ id, revisionLabel: 'R0 – For client approval', starred: false });
    await call(app, owner, 'PATCH', `/api/documents/${id}`, { starred: true });
    expect((await call(app, owner, 'GET', '/api/documents?view=starred')).json().documents).toHaveLength(1);
    expect((await call(app, owner, 'DELETE', `/api/documents/${id}`)).statusCode).toBe(204);
    expect((await call(app, owner, 'GET', '/api/documents')).json().documents).toHaveLength(0);
    expect((await call(app, owner, 'GET', '/api/documents?view=bin')).json().documents).toHaveLength(1);
    await call(app, owner, 'POST', `/api/documents/${id}/restore`, {});
    list = (await call(app, owner, 'GET', '/api/documents')).json().documents;
    expect(list).toHaveLength(1);
    const files = (await call(app, owner, 'GET', '/api/files')).json().files;
    expect(files[0]).toMatchObject({ source: 'document', name: 'kitchen.pdf', link: `/app/documents/${id}` });
    const storage = (await call(app, owner, 'GET', '/api/files/storage')).json();
    expect(storage.totalBytes).toBeGreaterThan(0);
  });
});
