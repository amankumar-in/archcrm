import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { placeFrom } from '../src/lib/maps.js';
import { call, firmWithMember, freshApp, signUp, type Client } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

const firm = async (name: string) => {
  const c = await signUp(app, 'Asha Rao', `${name}@example.com`);
  c.workspaceId = (await call(app, c, 'POST', '/api/workspaces', { name, firmType: 'interior_design' })).json().workspace.id;
  return c;
};
const upload = (c: Client, fieldId: string, name = 'plan.pdf') =>
  app.inject({ method: 'POST', url: `/api/custom-files/${fieldId}`, headers: { cookie: c.cookie, 'x-workspace-id': c.workspaceId!, 'content-type': 'multipart/form-data; boundary=x' }, payload: `--x\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\nContent-Type: application/pdf\r\n\r\n%PDF\r\n--x--\r\n` });
const lead = async (c: Client, name: string, phone: string, extra: object = {}) => (await call(app, c, 'POST', '/api/leads', { name, phone, source: 'walk_in', ...extra })).json().lead;

describe('field types', () => {
  it('a place is read from an address, a pair of numbers or a Google Maps link', () => {
    expect(placeFrom('Baner Road, Pune')).toEqual({ address: 'Baner Road, Pune' });
    expect(placeFrom('18.5204, 73.8567')).toEqual({ lat: 18.5204, lng: 73.8567 });
    expect(placeFrom('12, 45')).toEqual({ address: '12, 45' });
    const url = 'https://www.google.com/maps/place/Phoenix+Mall/@18.56,73.91,17z/data=!3m1!4b1!4m6!3m5!1s0x0!8m2!3d18.5621!4d73.9167';
    expect(placeFrom(url)).toEqual({ address: 'Phoenix Mall', lat: 18.5621, lng: 73.9167, mapsUrl: url });
    expect(placeFrom('https://maps.app.goo.gl/abc')).toEqual({ mapsUrl: 'https://maps.app.goo.gl/abc' });
  });

  it('a link points to another record, follows its name and shows on the other side', async () => {
    const { owner, member } = await firmWithMember(app, 'sales');
    expect((await call(app, owner, 'POST', '/api/custom-fields', { object: 'lead', label: 'Referred by', type: 'link' })).statusCode).toBe(400);
    const field = (await call(app, owner, 'POST', '/api/custom-fields', { object: 'lead', label: 'Referred by', type: 'link', linkObject: 'contact', showOnCreate: true })).json().field;
    expect(field.linkObject).toBe('contact');
    const person = (await call(app, owner, 'POST', '/api/contacts', { name: 'Meera Broker', type: 'client', phone: '9822200001' })).json().contact;
    const l = await lead(owner, 'Linked Lead', '9822200002', { custom: { referred_by: { id: person.id } } });
    expect(l.custom.referred_by).toEqual({ id: person.id, label: 'Meera Broker' });
    // By exact name, as an import or a connected app sends it.
    const byName = await lead(owner, 'Linked By Name', '9822200003', { custom: { referred_by: 'meera broker' } });
    expect(byName.custom.referred_by.id).toBe(person.id);
    expect((await call(app, owner, 'POST', '/api/leads', { name: 'X', phone: '9822200004', source: 'walk_in', custom: { referred_by: 'Nobody Here' } })).statusCode).toBe(400);
    // Another firm's record can't be linked.
    const other = await firmWithMember(app, 'accounts');
    const theirs = (await call(app, other.owner, 'POST', '/api/contacts', { name: 'Other Firm', type: 'client', phone: '9822200009' })).json().contact;
    expect((await call(app, owner, 'PATCH', `/api/leads/${l.id}`, { custom: { referred_by: { id: theirs.id } } })).statusCode).toBe(400);
    // The name follows.
    expect((await call(app, owner, 'PATCH', `/api/contacts/${person.id}`, { name: 'Meera Shah' })).statusCode).toBe(200);
    expect((await call(app, owner, 'GET', `/api/leads/${l.id}`)).json().lead.custom.referred_by.label).toBe('Meera Shah');
    const linked = (await call(app, owner, 'GET', `/api/custom-fields/linked/contact/${person.id}`)).json().linked;
    expect(linked[0].field.label).toBe('Referred by');
    expect(linked[0].total).toBe(2);
    // Someone who sees only their own leads doesn't see these from the other side.
    expect((await call(app, member, 'GET', `/api/custom-fields/linked/contact/${person.id}`)).json().linked).toEqual([]);
    // What it links to can't change once records use it.
    expect((await call(app, owner, 'PATCH', `/api/custom-fields/${field.id}`, { linkObject: 'deal' })).statusCode).toBe(400);
    expect((await call(app, owner, 'PATCH', `/api/custom-fields/${field.id}`, { label: 'Referred by (person)' })).statusCode).toBe(200);
  });

  it('files belong to the record: added while filling it in, opened by whoever can open it', async () => {
    const { owner, member } = await firmWithMember(app, 'designer');
    const field = (await call(app, owner, 'POST', '/api/custom-fields', { object: 'lead', label: 'Floor plan', type: 'file' })).json().field;
    const f = (await upload(owner, field.id)).json().file;
    expect(f.name).toBe('plan.pdf');
    // Not on a record yet: only the person who added it can open it.
    expect((await call(app, owner, 'GET', `/api/custom-files/file/${f.id}`)).statusCode).toBe(200);
    expect((await call(app, member, 'GET', `/api/custom-files/file/${f.id}`)).statusCode).toBe(404);
    const l = await lead(owner, 'File Lead', '9822300001', { custom: { floor_plan: [{ id: f.id }] } });
    expect(l.custom.floor_plan).toEqual([{ id: f.id, name: 'plan.pdf', type: 'application/pdf', size: 4 }]);
    const got = await call(app, owner, 'GET', `/api/custom-files/file/${f.id}`);
    expect(got.statusCode).toBe(200);
    expect(got.payload).toBe('%PDF');
    expect((await call(app, member, 'GET', `/api/custom-files/file/${f.id}`)).statusCode).toBe(404);
    expect((await call(app, owner, 'PATCH', `/api/leads/${l.id}`, { custom: { floor_plan: [{ id: l.id }] } })).statusCode).toBe(400);
    // Unused files go after a day; the one on the record stays.
    const spare = (await upload(owner, field.id, 'spare.pdf')).json().file;
    await pool.query(`update custom_file set created_at = now() - interval '2 days'`);
    await upload(owner, field.id, 'next.pdf');
    const left = (await pool.query('select id from custom_file')).rows.map((r) => r.id);
    expect(left).toContain(f.id);
    expect(left).not.toContain(spare.id);
  });

  it('a location is an address, a Maps link or coordinates', async () => {
    const owner = await firm('plots');
    await call(app, owner, 'POST', '/api/custom-fields', { object: 'lead', label: 'Plot', type: 'location' });
    const l = await lead(owner, 'Plot Lead', '9822400001', { custom: { plot: { address: 'Survey 42, Mulshi', lat: 18.51, lng: 73.51 } } });
    expect(l.custom.plot).toEqual({ address: 'Survey 42, Mulshi', lat: 18.51, lng: 73.51 });
    expect((await call(app, owner, 'PATCH', `/api/leads/${l.id}`, { custom: { plot: { mapsUrl: 'https://evil.example/maps' } } })).statusCode).toBe(400);
    expect((await call(app, owner, 'PATCH', `/api/leads/${l.id}`, { custom: { plot: 'Hinjewadi Phase 2' } })).json().lead.custom.plot).toEqual({ address: 'Hinjewadi Phase 2' });
  });
});

describe('validation rules', () => {
  it('stop a save with the firm’s own message, on new records and on edits that touch the rule', async () => {
    const { owner, member } = await firmWithMember(app, 'site_supervisor');
    const deals = (await call(app, owner, 'GET', '/api/pipelines')).json().pipelines[0];
    await call(app, owner, 'POST', '/api/custom-fields', { object: 'deal', label: 'Booking amount', type: 'currency' });
    const make = (name: string, extra: object = {}) => call(app, owner, 'POST', '/api/deals', { name, stageId: deals.stages[0].id, contact: { name, phone: `98225${String(Math.floor(Math.random() * 1e5)).padStart(5, '0')}`, source: 'walk_in' }, ...extra });
    const old = (await make('Old deal', { value: 1000, custom: { booking_amount: 5000 } })).json().deal;
    const rule = { object: 'deal', name: 'Booking within value', match: 'all', tests: [{ field: 'custom.booking_amount', op: 'gt_field', value: 'value' }], message: 'The booking amount can’t be more than the deal value.' };
    expect((await call(app, member, 'POST', '/api/validation-rules', rule)).statusCode).toBe(403);
    expect((await call(app, owner, 'POST', '/api/validation-rules', { ...rule, tests: [{ field: 'custom.nothing', op: 'empty' }] })).statusCode).toBe(400);
    const made = (await call(app, owner, 'POST', '/api/validation-rules', rule)).json().rule;
    const stopped = await make('New deal', { value: 1000, custom: { booking_amount: '2,000' } });
    expect(stopped.statusCode).toBe(400);
    expect(stopped.json().message).toBe(rule.message);
    expect((await make('Good deal', { value: 1000, custom: { booking_amount: 900 } })).statusCode).toBe(201);
    // An old record that breaks the rule can still be renamed, but not made worse.
    expect((await call(app, owner, 'PATCH', `/api/deals/${old.id}`, { name: 'Old deal, renamed' })).statusCode).toBe(200);
    expect((await call(app, owner, 'PATCH', `/api/deals/${old.id}`, { value: 2000 })).statusCode).toBe(400);
    expect((await call(app, owner, 'PATCH', `/api/deals/${old.id}`, { value: 9000 })).statusCode).toBe(200);
    // Renaming the rule leaves it on; turned off, it stops nothing.
    expect((await call(app, owner, 'PATCH', `/api/validation-rules/${made.id}`, { name: 'Booking' })).json().rule.enabled).toBe(true);
    await call(app, owner, 'PATCH', `/api/validation-rules/${made.id}`, { enabled: false });
    expect((await call(app, owner, 'PATCH', `/api/deals/${old.id}`, { value: 100 })).statusCode).toBe(200);
  });

  it('apply to bulk changes and to dates, text length and either-or tests', async () => {
    const owner = await firm('rules');
    const add = async (r: object) => expect((await call(app, owner, 'POST', '/api/validation-rules', { name: 'R', match: 'all', ...r })).statusCode).toBe(201);
    await add({ object: 'lead', tests: [{ field: 'priority', op: 'is', value: 'hot' }, { field: 'budget', op: 'empty' }], message: 'Add a budget before marking a lead hot.' });
    const l = await lead(owner, 'Bulk Lead', '9822600001');
    const bulk = await call(app, owner, 'POST', '/api/leads/bulk', { ids: [l.id], action: 'priority', value: 'hot' });
    expect(bulk.statusCode).toBe(400);
    expect(bulk.json().message).toBe('Bulk Lead: Add a budget before marking a lead hot.');
    await call(app, owner, 'POST', '/api/custom-fields', { object: 'lead', label: 'Possession on', type: 'date' });
    await call(app, owner, 'POST', '/api/custom-fields', { object: 'lead', label: 'RERA number', type: 'text' });
    await add({ object: 'lead', match: 'any', tests: [{ field: 'custom.possession_on', op: 'past' }, { field: 'custom.rera_number', op: 'shorter', value: 5 }], message: 'Check possession and RERA.' });
    expect((await call(app, owner, 'PATCH', `/api/leads/${l.id}`, { custom: { possession_on: '2020-01-01' } })).json().message).toBe('Check possession and RERA.');
    expect((await call(app, owner, 'PATCH', `/api/leads/${l.id}`, { custom: { rera_number: 'P1' } })).statusCode).toBe(400);
    expect((await call(app, owner, 'PATCH', `/api/leads/${l.id}`, { custom: { possession_on: '2099-01-01', rera_number: 'P52100001' } })).statusCode).toBe(200);
  });
});
