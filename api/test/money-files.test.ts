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

const boundary = '----archcrmmoney';
const form = (name: string, type: string, body: Buffer) =>
  Buffer.concat([Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\nContent-Type: ${type}\r\n\r\n`), body, Buffer.from(`\r\n--${boundary}--\r\n`)]);
const upload = (client: Client, url: string, payload: Buffer) =>
  app.inject({ method: 'POST', url, payload, headers: { cookie: client.cookie, 'x-workspace-id': client.workspaceId!, 'content-type': `multipart/form-data; boundary=${boundary}` } });

describe('files on invoices and payments', () => {
  it('adds, lists, opens and removes a file on an invoice; another firm cannot see it', async () => {
    const { owner, member: designer } = await firmWithMember(app, 'designer');
    const other = (await firmWithMember(app, 'sales')).owner;
    const inv = (await call(app, owner, 'POST', '/api/invoices', {})).json().invoice;
    const pdf = Buffer.from('%PDF-1.4 signed work order');
    expect((await upload(designer, `/api/money-files/invoice/${inv.id}`, form('wo.pdf', 'application/pdf', pdf))).statusCode).toBe(403);
    expect((await upload(owner, `/api/money-files/invoice/${inv.id}`, form('x.exe', 'application/x-msdownload', pdf))).statusCode).toBe(400);
    const up = await upload(owner, `/api/money-files/invoice/${inv.id}`, form('Signed work order.pdf', 'application/pdf', pdf));
    expect(up.statusCode).toBe(201);
    const fileId = up.json().file.id;
    expect((await call(app, owner, 'GET', `/api/money-files/invoice/${inv.id}`)).json().files.map((f: { fileName: string }) => f.fileName)).toEqual(['Signed work order.pdf']);
    const open = await call(app, owner, 'GET', `/api/money-files/file/${fileId}`);
    expect(open.statusCode, open.body).toBe(200);
    expect(open.body).toContain('signed work order');
    expect((await call(app, other, 'GET', `/api/money-files/file/${fileId}`)).statusCode).toBe(404);
    expect((await call(app, other, 'GET', `/api/money-files/invoice/${inv.id}`)).statusCode).toBe(404);
    expect((await call(app, owner, 'DELETE', `/api/money-files/file/${fileId}`)).statusCode).toBe(204);
    expect((await call(app, owner, 'GET', `/api/money-files/invoice/${inv.id}`)).json().files).toEqual([]);
  });
});
