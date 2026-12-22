// Documents: bin and restore, star, revision labels, and every file of the firm in one list.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sql } from 'drizzle-orm';
import { db, pool } from '../src/db/client.js';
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

async function upload(fields: Record<string, string>, name: string, content: Buffer = Buffer.from('%PDF-1.4 test'), type = 'application/pdf') {
  const boundary = 'X-BOUNDARY';
  const parts = Object.entries(fields).map(([k, v]) => `--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`);
  const body = Buffer.concat([Buffer.from(parts.join('')), Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\nContent-Type: ${type}\r\n\r\n`), content, Buffer.from(`\r\n--${boundary}--\r\n`)]);
  return app.inject({ method: 'POST', url: '/api/documents', payload: body, headers: { cookie: owner.cookie, origin: 'http://localhost:5173', 'x-workspace-id': owner.workspaceId!, 'content-type': `multipart/form-data; boundary=${boundary}` } });
}

const hasConverter = (() => {
  try {
    execFileSync('dwg2dxf', ['--version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
})();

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

  it.skipIf(!hasConverter)('shows a DWG drawing as DXF, and says so when the file is not a drawing', async () => {
    const dwg = (await upload({ title: 'Plan', category: 'drawing' }, 'plan.dwg', readFileSync(new URL('./fixtures/sample.dwg', import.meta.url)), 'application/acad')).json().document;
    const both = await Promise.all([1, 2].map(() => call(app, owner, 'GET', `/api/documents/${dwg.id}/revisions/0/file?as=dxf`)));
    for (const r of both) {
      expect(r.statusCode).toBe(200);
      expect(r.body).toContain('ENTITIES');
    }
    const bad = (await upload({ title: 'Not a plan', category: 'drawing' }, 'bad.dwg', Buffer.from('not a drawing'), 'application/acad')).json().document;
    const r = await call(app, owner, 'GET', `/api/documents/${bad.id}/revisions/0/file?as=dxf`);
    expect(r.statusCode).toBe(422);
  });

  it('counts bills, receipts and invoice attachments in the storage used, and a recorded vendor bill once', async () => {
    const used = async () => (await call(app, owner, 'GET', '/api/files/storage')).json().usedBytes as number;
    const before = await used();
    const ws = owner.workspaceId!;
    await db.execute(sql`insert into money_file (workspace_id, record_type, record_id, file_key, file_name, file_type, size) values (${ws}, 'invoice', gen_random_uuid(), 'x/a.pdf', 'a.pdf', 'application/pdf', 1000)`);
    await db.execute(sql`insert into expense (workspace_id, number, date, cost_code, description, amount, taxable, mode, paid_through, receipt_key, receipt_size) values (${ws}, 1, '2026-12-01', 'travel', 'Cab', 100, 100, 'cash', 'cash', 'x/r.jpg', 300)`);
    const [po] = (await db.execute(sql`insert into purchase_order (workspace_id, number, vendor_name, order_date) values (${ws}, 900, 'V', '2026-12-01') returning id`)).rows as Array<{ id: string }>;
    await db.execute(sql`insert into vendor_bill_upload (workspace_id, order_id, bill_number, bill_date, amount, file_key, file_name, file_type, file_size, submitted_by) values (${ws}, ${po!.id}, 'B1', '2026-12-01', 5, 'x/b.pdf', 'b.pdf', 'application/pdf', 50, 'V')`);
    await db.execute(sql`insert into purchase_bill (workspace_id, number, vendor_name, bill_date, attachment_key, attachment_name, attachment_size) values (${ws}, 1, 'V', '2026-12-01', 'x/b.pdf', 'b.pdf', 50)`);
    expect((await used()) - before).toBe(1350);
  });
});
