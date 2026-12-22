import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sql } from 'drizzle-orm';
import { db, pool } from '../src/db/client.js';
import { CONTACT_LINKS } from '../src/routes/contacts.js';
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

  it('moves every kind of record that names a contact, so a new one cannot be forgotten', async () => {
    const fks = (await db.execute(sql`select c.conrelid::regclass::text as t, a.attname as col from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any(c.conkey) where c.contype = 'f' and c.confrelid = 'contact'::regclass`)).rows as Array<{ t: string; col: string }>;
    const handled = new Set([...CONTACT_LINKS.map((x) => x.join('.')), 'contact_tag_link.contact_id', 'contact_relation.from_id', 'contact_relation.to_id', 'vendor_profile.contact_id']);
    expect(fks.map((x) => `${x.t}.${x.col}`).filter((x) => !handled.has(x))).toEqual([]);
  });

  it("keeps a merged vendor's warranties, bank details and both clients' links", async () => {
    const x = await make('Sharma Modulars', { type: 'vendor', phone: '9822000041' });
    const y = await make('Sharma Modular Works', { type: 'vendor', phone: '9822000041' });
    const p = (await call(app, owner, 'POST', '/api/projects', { name: 'Merge flat', clientName: 'Asha', jobType: 'custom', startDate: '2026-03-01', contractValue: 0 })).json().project;
    expect((await call(app, owner, 'POST', `/api/projects/${p.id}/warranties`, { item: 'Modular woodwork', months: 60, startsOn: '2026-03-01', vendorId: y.id })).statusCode).toBe(201);
    const links = [];
    for (const c of [x, y]) links.push((await call(app, owner, 'POST', `/api/contacts/${c.id}/portal`, { enabled: true })).json().token);
    await db.execute(sql`insert into vendor_profile (workspace_id, contact_id, pan) select workspace_id, id, null from contact where id = ${x.id}`);
    await db.execute(sql`insert into vendor_profile (workspace_id, contact_id, pan, upi_id) select workspace_id, id, 'ABCDE1234F', 'sharma@upi' from contact where id = ${y.id}`);
    expect((await call(app, owner, 'POST', `/api/contacts/${x.id}/merge`, { otherId: y.id })).statusCode).toBe(200);
    const d = (await call(app, owner, 'GET', `/api/contacts/${x.id}`)).json();
    expect(d.warranties).toHaveLength(1);
    expect(d.warranties[0]).toMatchObject({ item: 'Modular woodwork', projectName: 'Merge flat', openClaims: 0 });
    for (const t of links) expect((await call(app, owner, 'GET', `/api/public/portal/${t}`)).statusCode).toBe(200);
    const prof = (await db.execute(sql`select pan, upi_id from vendor_profile where contact_id = ${x.id}`)).rows;
    expect(prof).toEqual([{ pan: 'ABCDE1234F', upi_id: 'sharma@upi' }]);
  });
});
