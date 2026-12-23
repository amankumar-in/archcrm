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
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
function photo(name = 'site.png', type = 'image/png') {
  const b = 'X-BOUNDARY';
  return { payload: Buffer.concat([Buffer.from(`--${b}\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\nContent-Type: ${type}\r\n\r\n`), png, Buffer.from(`\r\n--${b}--\r\n`)]), headers: { 'content-type': `multipart/form-data; boundary=${b}` } };
}
const pub = (method: 'GET' | 'POST', url: string, payload?: object) => app.inject({ method, url, ...(payload ? { payload } : {}) });
const upload = (c: Client, url: string) => {
  const f = photo();
  return app.inject({ method: 'POST', url, payload: f.payload, headers: { ...f.headers, cookie: c.cookie, 'x-workspace-id': c.workspaceId!, origin: 'http://localhost:5173' } });
};

describe('the client’s pages', () => {
  let owner: Client;
  let member: Client;
  let clientId: string;
  let projectId: string;
  let token: string;
  let projectToken: string;

  it('shows only the photos the team shared, and serves no other', async () => {
    ({ owner, member } = await firmWithMember(app, 'accounts'));
    clientId = (await call(app, owner, 'POST', '/api/contacts', { type: 'client', name: 'Leela Menon', phone: '9876588101' })).json().contact.id;
    projectId = (await call(app, owner, 'POST', '/api/projects', { name: 'Menon villa', clientName: 'Leela Menon', contractValue: 900000 })).json().project.id;
    await pool.query('update project set contact_id = $1 where id = $2', [clientId, projectId]);
    projectToken = (await call(app, owner, 'POST', `/api/projects/${projectId}/client-link`, {})).json().token;
    const a = (await upload(owner, `/api/projects/${projectId}/photos`)).json().photo;
    const b = (await upload(owner, `/api/projects/${projectId}/photos`)).json().photo;
    expect((await pub('GET', `/api/public/projects/${projectToken}`)).json().photos).toEqual([]);
    expect((await pub('GET', `/api/public/projects/${projectToken}/photos/${a.id}`)).statusCode).toBe(404);
    expect((await call(app, owner, 'POST', `/api/projects/${projectId}/photos/share`, { photoIds: [a.id], shared: true })).json().changed).toBe(1);
    const page = (await pub('GET', `/api/public/projects/${projectToken}`)).json();
    expect(page.photos.map((p: { id: string }) => p.id)).toEqual([a.id]);
    // One figure for progress: the client is not shown a different one from the team.
    expect(page.progress).toBe((await call(app, owner, 'GET', `/api/projects/${projectId}`)).json().progress);
    expect((await pub('GET', `/api/public/projects/${projectToken}/photos/${a.id}`)).headers['content-type']).toBe('image/png');
    expect((await pub('GET', `/api/public/projects/${projectToken}/photos/${b.id}`)).statusCode).toBe(404);
    const media = (await call(app, owner, 'GET', `/api/projects/${projectId}/media`)).json().items;
    expect(media.find((m: { photoId: string }) => m.photoId === a.id).shared).toBe(true);
    await call(app, owner, 'POST', `/api/projects/${projectId}/photos/share`, { photoIds: [a.id], shared: false });
    expect((await pub('GET', `/api/public/projects/${projectToken}/photos/${a.id}`)).statusCode).toBe(404);
  });

  it('lists quotations that were sent, and never a draft', async () => {
    token = (await call(app, owner, 'POST', `/api/contacts/${clientId}/portal`, {})).json().token;
    const q = (await call(app, owner, 'POST', '/api/quotations', { contactId: clientId, clientName: 'Leela Menon', title: 'Kitchen and wardrobes' })).json().quotation;
    const portal = () => pub('GET', `/api/public/portal/${token}`).then((r) => r.json());
    expect((await portal()).quotes).toEqual([]);
    await pool.query(`update quotation set status = 'sent', share_token = 'abcdefghijklmnopqrstuvwx' where id = $1`, [q.id]);
    expect((await portal()).quotes).toMatchObject([{ title: 'Kitchen and wardrobes', status: 'sent', token: 'abcdefghijklmnopqrstuvwx' }]);
    await pool.query(`update quotation set share_expires_on = '2020-01-01' where id = $1`, [q.id]);
    expect((await portal()).quotes).toEqual([]);
    await pool.query(`update quotation set share_expires_on = null where id = $1`, [q.id]);
  });

  it('lists documents sent to this client, not one sent to someone else on the project', async () => {
    const ws = (await pool.query('select workspace_id from project where id = $1', [projectId])).rows[0].workspace_id;
    const vendorId = (await call(app, owner, 'POST', '/api/contacts', { type: 'vendor', name: 'Ramesh', phone: '9876588102' })).json().contact.id;
    const add = (title: string, contactId: string | null, sent: boolean, tok: string) =>
      pool.query(`insert into document (workspace_id, title, category, project_id, contact_id, current_revision, shared_revision, share_token, status, sent_at) values ($1, $2, 'drawing', $3, $4, 1, $5, $6, 'for_approval', now())`, [ws, title, projectId, contactId, sent ? 1 : null, tok]);
    await add('Kitchen elevation', null, true, 'doc-aaaaaaaaaaaaaaaaaaaaaa');
    await add('Carpenter cutting list', vendorId, true, 'doc-bbbbbbbbbbbbbbbbbbbbbb');
    await add('Not sent yet', null, false, 'doc-cccccccccccccccccccccc');
    const titles = (r: { documents: Array<{ title: string }> }) => r.documents.map((d) => d.title);
    expect(titles((await pub('GET', `/api/public/portal/${token}`)).json())).toEqual(['Kitchen elevation']);
    expect(titles((await pub('GET', `/api/public/projects/${projectToken}`)).json())).toEqual(['Kitchen elevation']);
  });

  it('uses the firm’s colour and welcome line, and leaves off what the firm hides', async () => {
    expect((await call(app, member, 'PUT', '/api/portal-settings', { welcome: 'x' })).statusCode).toBe(403);
    expect((await call(app, owner, 'PUT', '/api/portal-settings', { accent: 'purple' })).statusCode).toBe(400);
    expect((await call(app, owner, 'PUT', '/api/portal-settings', { accent: 'teal', welcome: 'Welcome home', hide: ['quotes', 'invoices', 'value', 'documents'] })).statusCode).toBe(200);
    const p = (await pub('GET', `/api/public/portal/${token}`)).json();
    expect(p).toMatchObject({ kind: 'client', brand: { accent: 'teal', welcome: 'Welcome home', hasLogo: false }, quotes: [], documents: [], invoices: [], payments: [], payable: 0, showsMoney: false });
    expect((await pub('GET', `/api/public/projects/${projectToken}`)).json().payments).toEqual({ contract: null, received: 0, refunded: 0, balance: null, changes: 0, extra: { received: 0, due: 0 }, due: 0, schedule: [] });
  });

  it('does not count the team’s own look as the client’s visit', async () => {
    const seen = async () => (await call(app, owner, 'GET', `/api/contacts/${clientId}/portal-messages`)).json().portal.lastSeenAt;
    await pool.query('update client_portal set last_seen_at = null');
    await pub('GET', `/api/public/portal/${token}?preview=1`);
    expect(await seen()).toBeNull();
    await pub('GET', `/api/public/portal/${token}`);
    expect(await seen()).not.toBeNull();
  });
});

describe('the vendor’s pages', () => {
  let owner: Client;
  let site: Client;
  let vendorId: string;
  let projectId: string;
  let poId: string;
  let po: string;

  it('shows the vendor their orders and nothing of the client’s side', async () => {
    ({ owner, member: site } = await firmWithMember(app, 'site_supervisor'));
    await call(app, owner, 'PATCH', '/api/workspace', { state: 'MH' });
    vendorId = (await call(app, owner, 'POST', '/api/contacts', { type: 'vendor', name: 'Ramesh', company: 'Shree Plywood', phone: '9822012311', state: 'MH' })).json().contact.id;
    projectId = (await call(app, owner, 'POST', '/api/projects', { name: 'Kapoor flat', clientName: 'Mr Kapoor' })).json().project.id;
    poId = (await call(app, owner, 'POST', '/api/purchase-orders', { vendorId, projectId })).json().order.id;
    await call(app, owner, 'PUT', `/api/purchase-orders/${poId}`, { vendorId, vendorName: 'Shree Plywood', vendorState: 'MH', orderDate: today, items: [{ description: 'Wardrobe shutters', unit: 'sqft', quantity: 100, rate: 300, gstRate: 18 }] });
    expect((await call(app, site, 'POST', `/api/contacts/${vendorId}/portal`, {})).statusCode).toBe(403);
    const token = (await call(app, owner, 'POST', `/api/contacts/${vendorId}/portal`, {})).json().token;
    const page = () => pub('GET', `/api/public/portal/${token}`).then((r) => r.json());
    expect((await page()).vendor.orders).toEqual([]); // still a draft
    await call(app, owner, 'POST', `/api/purchase-orders/${poId}/status`, { status: 'sent' });
    const p = await page();
    expect(p.kind).toBe('vendor');
    expect(p.invoices).toBeUndefined();
    expect(p.firm.bank.number).toBeNull();
    expect(p.vendor.orders).toMatchObject([{ status: 'sent', total: 35400, acknowledged: false, declined: false, percent: null }]);
    po = p.vendor.orders[0].token;
  });

  it('lets the vendor decline with a reason, and accept after all', async () => {
    expect((await pub('POST', `/api/public/purchase-orders/${po}/decline`, { name: 'Ramesh', reason: '' })).statusCode).toBe(400);
    expect((await pub('POST', `/api/public/purchase-orders/${po}/decline`, { name: 'Ramesh', reason: 'No stock till March' })).statusCode).toBe(200);
    const d = (await call(app, owner, 'GET', `/api/purchase-orders/${poId}`)).json();
    expect(d.order.declineReason).toBe('No stock till March (Ramesh)');
    expect(JSON.stringify(d.history)).toContain('Declined by the vendor');
    expect((await call(app, owner, 'GET', '/api/purchase-orders')).json().orders[0].declinedAt).toBeTruthy();
    expect((await pub('POST', `/api/public/purchase-orders/${po}/acknowledge`, { name: 'Ramesh', deliveryDate: '2027-03-01' })).statusCode).toBe(200);
    expect((await call(app, owner, 'GET', `/api/purchase-orders/${poId}`)).json().order.declinedAt).toBeNull();
  });

  it('takes progress with photos, shown on the order and in the project’s photos but not to the client', async () => {
    expect((await pub('POST', `/api/public/purchase-orders/${po}/updates`, { name: 'Ramesh', percent: 120 })).statusCode).toBe(400);
    const id = (await pub('POST', `/api/public/purchase-orders/${po}/updates`, { name: 'Ramesh', percent: 60, note: 'Carcass ready' })).json().id;
    const f = photo();
    const ph = await app.inject({ method: 'POST', url: `/api/public/purchase-orders/${po}/updates/${id}/photos`, ...f });
    expect(ph.statusCode).toBe(201);
    const bad = photo('x.exe', 'application/x-msdownload');
    expect((await app.inject({ method: 'POST', url: `/api/public/purchase-orders/${po}/updates/${id}/photos`, ...bad })).statusCode).toBe(400);
    const d = (await call(app, owner, 'GET', `/api/purchase-orders/${poId}`)).json();
    expect(d.updates).toMatchObject([{ percent: 60, note: 'Carcass ready', byName: 'Ramesh', photos: [ph.json().id] }]);
    expect((await call(app, owner, 'GET', '/api/purchase-orders')).json().orders[0].percent).toBe(60);
    const media = (await call(app, owner, 'GET', `/api/projects/${projectId}/media`)).json().items;
    expect(media[0]).toMatchObject({ source: 'vendor', shared: false });
    expect((await pub('GET', `/api/public/purchase-orders/${po}/photos/${ph.json().id}`)).statusCode).toBe(200);
    // Another photo of the project is not served on the vendor's link.
    const other = (await upload(owner, `/api/projects/${projectId}/photos`)).json().photo;
    expect((await pub('GET', `/api/public/purchase-orders/${po}/photos/${other.id}`)).statusCode).toBe(404);
  });
});
