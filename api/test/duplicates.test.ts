import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
let owner: Client;
beforeAll(async () => {
  app = await freshApp();
  ({ owner } = await firmWithMember(app, 'sales'));
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});
const make = async (name: string, extra: Record<string, unknown>) => (await call(app, owner, 'POST', '/api/contacts', { name, type: 'client', allowDuplicate: true, ...extra })).json().contact;

describe('duplicates manager', () => {
  it('lists pairs by phone, e-mail or name in the same city, and hides rejected pairs until undone', async () => {
    const a = await make('Kavya Iyer', { phone: '9822000001', city: 'Pune' });
    const b = await make('Kavya I', { phone: '9822000001' });
    const c = await make('Sameer Khan', { email: 'sameer@example.com' });
    const d = await make('S Khan', { email: 'SAMEER@example.com' });
    const e = await make('Neha Rao', { city: 'Goa' });
    const f = await make('neha rao', { city: 'goa' });
    let pairs = (await call(app, owner, 'GET', '/api/contacts/duplicates')).json().pairs;
    const has = (x: string, y: string) => pairs.some((p: { aId: string; bId: string }) => [p.aId, p.bId].sort().join() === [x, y].sort().join());
    expect(has(a.id, b.id) && has(c.id, d.id) && has(e.id, f.id)).toBe(true);

    await call(app, owner, 'POST', '/api/contacts/duplicates/reject', { pairs: [{ aId: e.id, bId: f.id }] });
    pairs = (await call(app, owner, 'GET', '/api/contacts/duplicates')).json().pairs;
    expect(has(e.id, f.id)).toBe(false);
    const history = (await call(app, owner, 'GET', '/api/contacts/duplicates/history')).json().history;
    const rej = history.find((h: { kind: string; canUndo: boolean }) => h.kind === 'rejected');
    expect(rej.canUndo).toBe(true);
    expect((await call(app, owner, 'DELETE', `/api/contacts/duplicates/history/${rej.id}`)).statusCode).toBe(204);
    pairs = (await call(app, owner, 'GET', '/api/contacts/duplicates')).json().pairs;
    expect(has(e.id, f.id)).toBe(true);
  });

  it('merges with a value picked per field, keeps the losing phone, and finds the record by the merged number', async () => {
    const keep = await make('Arjun Mehta', { phone: '9822000011', city: 'Mumbai' });
    const other = await make('Arjun M. (Mehta Homes)', { phone: '9822000012', email: 'arjun@mehtahomes.in', company: 'Mehta Homes', city: 'Thane' });
    const res = await call(app, owner, 'POST', `/api/contacts/${keep.id}/merge`, { otherId: other.id, values: { city: 'other' } });
    expect(res.statusCode).toBe(200);
    const merged = (await call(app, owner, 'GET', `/api/contacts/${keep.id}`)).json().contact;
    expect(merged).toMatchObject({ name: 'Arjun Mehta', phone: '+919822000011', altPhone: '+919822000012', email: 'arjun@mehtahomes.in', company: 'Mehta Homes', city: 'Thane' });
    expect(merged.mergedNumbers).toContain(other.number);
    const found = (await call(app, owner, 'GET', `/api/contacts?q=C-${String(other.number).padStart(4, '0')}`)).json().contacts;
    expect(found.map((x: { id: string }) => x.id)).toContain(keep.id);
  });

  it('bulk merge keeps the record the criteria pick', async () => {
    const older = await make('Ishaan Bose', { phone: '9822000021' });
    await new Promise((r) => setTimeout(r, 20));
    const newer = await make('Ishaan B', { phone: '9822000021' });
    const res = (await call(app, owner, 'POST', '/api/contacts/duplicates/merge-all', { pairs: [{ aId: older.id, bId: newer.id }], criteria: 'created_first' })).json();
    expect(res.merged).toBe(1);
    expect((await call(app, owner, 'GET', `/api/contacts/${older.id}`)).json().contact.archivedAt).toBeNull();
    expect((await call(app, owner, 'GET', `/api/contacts/${newer.id}`)).json().contact.archivedAt).not.toBeNull();
  });

  it('logs a call with its outcome on a contact, shows it on the timeline, and moves it with a merge', async () => {
    const x = await make('Pooja Nair', { phone: '9822000031' });
    const y = await make('Pooja N', { phone: '9822000031' });
    const res = await call(app, owner, 'POST', `/api/contacts/${y.id}/activities`, { type: 'call', outcome: 'no_answer', body: 'Will try after 6' });
    expect(res.statusCode).toBe(201);
    expect((await call(app, owner, 'POST', `/api/contacts/${y.id}/activities`, { type: 'note', body: '' })).statusCode).toBe(400);
    await call(app, owner, 'POST', `/api/contacts/${x.id}/merge`, { otherId: y.id });
    const detail = (await call(app, owner, 'GET', `/api/contacts/${x.id}`)).json();
    expect(detail.activity.some((a: { type: string; body: string }) => a.type === 'call' && a.body.includes('Will try after 6'))).toBe(true);
    const list = (await call(app, owner, 'GET', '/api/contacts?q=Pooja')).json().contacts;
    expect(list.find((c: { id: string }) => c.id === x.id).lastActivityAt).not.toBeNull();
  });
});
