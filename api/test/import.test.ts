import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { call, firmWithMember, freshApp, signUp, type Client } from './helpers.js';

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

type Check = { heading: number; columns: Array<{ heading: string; field: string }>; left: unknown[]; groups: Array<{ field: string; word: string; key: string; rows: number; value: string; guess: boolean }>; rows: Array<{ i: number; state: string; choice: string; texts: Record<string, string>; marks: Record<string, string>; stop?: string; same?: number; here?: { id: string; name: string; canOpen: boolean; adds: string[] } }> };
const check = async (object: string, cells: string[][], more: object = {}, who = owner) => (await call(app, who, 'POST', `/api/import/${object}/check`, { cells, ...more })).json() as Check;
const run = async (object: string, cells: string[][], more: object = {}, who = owner) => (await call(app, who, 'POST', `/api/import/${object}`, { cells, name: 'Enquiries.xlsx', ...more })).json() as { id: string; created: Array<{ id: string; name: string }>; updated: Array<{ id: string }> };
const lead = async (id: string) => (await call(app, owner, 'GET', `/api/leads/${id}`)).json().lead;
const undo = (id: string, who = owner) => call(app, who, 'POST', `/api/import/undo/${id}`);

describe('importing a spreadsheet', () => {
  it('keeps budget, service, source and the client’s own words', async () => {
    const cells = [['Name', 'Phone', 'Source', 'Requirement', 'Budget'], ['Meera Joshi', '98111 00001', 'Instagram ad', 'Modular kitchen and wardrobes', '12 lakh'], ['Ravi Kulkarni', '9811100002', 'Hoarding at Baner', 'Vastu consultation', 'As discussed']];
    const seen = await check('leads', cells);
    expect(seen.columns.map((c) => c.field)).toEqual(['name', 'phone', 'source', 'service', 'budget']);
    expect(seen.rows[0]!.texts).toMatchObject({ budget: '₹10–20 lakh', service: 'Modular kitchen', source: 'Instagram', sourceDetail: 'Instagram ad', requirements: 'Modular kitchen and wardrobes\nBudget: 12 lakh' });
    // What fits no choice is named before anything is saved.
    expect(seen.groups.map((g) => [g.field, g.word, g.value])).toEqual([['source', 'Hoarding at Baner', ''], ['service', 'Vastu consultation', ''], ['budget', 'As discussed', '']]);

    const done = await run('leads', cells);
    expect(done.created).toHaveLength(2);
    expect(await lead(done.created[0]!.id)).toMatchObject({ budget: '10_20l', service: 'modular_kitchen', source: 'instagram', sourceDetail: 'Instagram ad', requirements: 'Modular kitchen and wardrobes\nBudget: 12 lakh' });
    expect(await lead(done.created[1]!.id)).toMatchObject({ budget: null, service: null, source: 'other', sourceDetail: 'Hoarding at Baner', requirements: 'Vastu consultation\nBudget: As discussed' });
    expect((await undo(done.id)).json()).toMatchObject({ removed: 2, kept: [] });
    expect((await call(app, owner, 'GET', '/api/leads')).json().total).toBe(0);
    expect((await call(app, owner, 'GET', '/api/contacts')).json().contacts).toHaveLength(0);
    expect((await undo(done.id)).statusCode).toBe(400);
  });

  it('uses what the person says a word stands for, in every row that has it', async () => {
    const cells = [['Name', 'Phone', 'Budget', 'Service'], ['A One', '9811100011', '12', 'Vastu'], ['B Two', '9811100012', '12', 'vastu ']];
    const seen = await check('leads', cells);
    expect(seen.groups).toEqual(expect.arrayContaining([expect.objectContaining({ field: 'budget', word: '12', rows: 2, value: '10_20l', guess: true })]));
    // A column of words that are none of the choices is a note, not a service.
    expect(seen.columns[3]!.field).toBe('requirements');
    const chosen = await check('leads', cells, { columns: ['name', 'phone', 'budget', 'service'], words: { service: { vastu: 'architecture' }, budget: { '12': '' } } });
    expect(chosen.rows.map((r) => r.texts.service)).toEqual(['Architecture design', 'Architecture design']);
    expect(chosen.rows[1]!.texts).toMatchObject({ requirements: 'Service: vastu\nBudget: 12' });
    expect(chosen.rows[1]!.texts.budget).toBeUndefined();
  });

  it('reads a messy register: title row, blank rows, Hindi, mixed dates, repeats, unknown columns', async () => {
    const cells = [
      ['Enquiry register 2026', '', '', '', '', ''], ['', '', '', '', '', ''],
      ['S.No', 'नाम', 'Mobile No', 'Enquiry Date', 'Follow up', 'Flat no'],
      ['1', 'आशा पाटिल', '९८१११ ०००२१', '5/11/2026', '28-12-2026 4:30 pm', 'B-204'],
      ['', '', '', '', '', ''],
      ['2', 'Sunil Rao', '98111 00022 / 98111 00023', '12 Nov 26', 'next week', ''],
      ['3', 'Asha Patil', '9811100021', '', '', 'B-204, Tower 3'],
      ['4', 'No number', '98111', '', '', ''],
      ['5', '', '9811100024', '', '', ''],
    ];
    const seen = await check('leads', cells);
    expect(seen.heading).toBe(2);
    expect(seen.left).toEqual([{ row: 1, text: 'Enquiry register 2026' }]);
    expect(seen.columns.map((c) => c.field)).toEqual(['skip', 'name', 'phone', 'createdAt', 'nextFollowUpAt', 'keep']);
    const [asha, sunil, again, short, nameless] = seen.rows;
    expect(asha!.texts).toMatchObject({ name: 'आशा पाटिल', phone: '+91 98111 00021', createdAt: '5 Nov 2026' });
    expect(asha!.texts.requirements).toContain('Flat no: B-204, Tower 3');
    expect(asha!.texts.requirements).toContain('Name (row 7): Asha Patil');
    expect(sunil!.texts).toMatchObject({ phone: '+91 98111 00022', altPhone: '+91 98111 00023', requirements: 'Follow up: next week' });
    expect(sunil!.marks.nextFollowUpAt).toContain('Not a date');
    expect(again).toMatchObject({ state: 'same', choice: 'join', same: 3 });
    expect(short).toMatchObject({ state: 'stop', stop: 'Needs a phone number or an email.' });
    expect(nameless).toMatchObject({ state: 'stop', stop: 'Needs a name.' });

    // Filled in on the screen, both can be saved.
    const done = await run('leads', cells, { edits: { '7:phone': '98111 00025', '8:name': 'Mrs Iyer' } });
    expect(done.created.map((c) => c.name)).toEqual(['आशा पाटिल', 'Sunil Rao', 'No number', 'Mrs Iyer']);
    const first = await lead(done.created[0]!.id);
    expect(first.createdAt.slice(0, 10)).toBe('2026-11-05');
    expect(first.nextFollowUpAt).toBe('2026-12-28T11:00:00.000Z');
    await undo(done.id);
  });

  it('adds what is new to a lead that is here, and undo puts it back', async () => {
    const here = (await call(app, owner, 'POST', '/api/leads', { name: 'Kiran Shah', phone: '9811100031', source: 'website', city: 'Pune' })).json().lead;
    const cells = [['Name', 'Phone', 'Email', 'City', 'Budget'], ['Kiran S', '9811100031', 'kiran@example.com', 'Mumbai', '8 lakh']];
    const seen = await check('leads', cells);
    expect(seen.rows[0]).toMatchObject({ state: 'here', choice: 'add', here: { id: here.id, name: 'Kiran Shah', canOpen: true, adds: ['Email', 'Budget', 'Requirements', 'a note'] } });
    const done = await run('leads', cells);
    expect(done).toMatchObject({ created: [], updated: [{ id: here.id }] });
    const got = (await call(app, owner, 'GET', `/api/leads/${here.id}`)).json();
    expect(got.lead).toMatchObject({ name: 'Kiran Shah', city: 'Pune', email: 'kiran@example.com', budget: '5_10l' });
    expect(got.activities[0].body).toBe('From Enquiries.xlsx, row 2:\nName: Kiran S\nCity: Mumbai');
    expect((await undo(done.id)).json()).toMatchObject({ restored: 1 });
    const back = (await call(app, owner, 'GET', `/api/leads/${here.id}`)).json();
    expect(back.lead).toMatchObject({ email: null, budget: null, requirements: null, city: 'Pune' });
    expect(back.activities).toHaveLength(1);
    expect((await check('leads', cells, { all: { here: 'new' } })).rows[0]).toMatchObject({ state: 'here', choice: 'new' });
  });

  it('two imports can be undone one after the other', async () => {
    const first = await run('leads', [['Name', 'Phone'], ['Twice', '9811100061']]);
    const second = await run('leads', [['Name', 'Phone', 'City'], ['Twice', '9811100061', 'Pune']]);
    expect(second).toMatchObject({ created: [], updated: [{ id: first.created[0]!.id }] });
    // The same file again has nothing new to say.
    expect((await call(app, owner, 'POST', '/api/import/leads', { cells: [['Name', 'Phone', 'City'], ['Twice', '9811100061', 'Pune']] })).statusCode).toBe(400);
    expect((await undo(second.id)).json()).toMatchObject({ removed: 0, restored: 1 });
    expect((await undo(first.id)).json()).toMatchObject({ removed: 1, kept: [] });
  });

  it('undo leaves a lead someone has worked on', async () => {
    const done = await run('leads', [['Name', 'Phone'], ['Worked On', '9811100041'], ['Untouched', '9811100042']]);
    await call(app, owner, 'POST', `/api/leads/${done.created[0]!.id}/activities`, { type: 'note', body: 'Spoke to them' });
    expect((await undo(done.id)).json()).toMatchObject({ removed: 1, kept: [{ id: done.created[0]!.id, name: 'Worked On' }] });
  });

  it('imports vendors with GSTIN, bank details and the firm’s own fields', async () => {
    const f = await call(app, owner, 'POST', '/api/custom-fields', { object: 'contact', label: 'Grade', type: 'select', options: [{ label: 'Gold' }, { label: 'Silver' }] });
    expect(f.statusCode).toBeLessThan(300);
    const cells = [['Vendor Name', 'Contact Person', 'Phone', 'GST No', 'Bank A/c No', 'IFSC Code', 'Credit days', 'Grade'], ['Ravi Traders', 'Ravi', '020 2567 1234', '27AAPFU0939F1ZV', '1234 5678 901', 'hdfc0001234', '30 days', 'gold'], ['Shree Ply', 'Mohan', '020 2567 1234', '27ABCDE1234F1Z5', '', '', '', 'Bronze']];
    const seen = await check('contacts', cells, { type: 'vendor' });
    expect(seen.columns.map((c) => c.field)).toEqual(['company', 'name', 'phone', 'gstin', 'bankAccountNumber', 'bankIfsc', 'paymentTermsDays', 'custom.grade']);
    // Two people on one office number are two contacts; a wrong GSTIN and an unknown grade are named and kept.
    expect(seen.rows[1]).toMatchObject({ state: 'same', choice: 'new', marks: { gstin: 'Not a valid GSTIN. Kept in Notes.' } });
    expect(seen.rows[1]!.texts.notes).toBe('GST No: 27ABCDE1234F1Z5\nGrade: Bronze');
    expect(seen.groups).toMatchObject([{ field: 'custom.grade', word: 'Bronze', value: '' }]);
    const done = await run('contacts', cells, { type: 'vendor' });
    const saved = (await call(app, owner, 'GET', `/api/contacts/${done.created[0]!.id}`)).json().contact;
    expect(saved).toMatchObject({ type: 'vendor', company: 'Ravi Traders', name: 'Ravi', phone: '+912025671234', gstin: '27AAPFU0939F1ZV' });
    expect(Object.values(saved.custom)).toEqual(['gold']);
    const rows = (await pool.query('select bank_account_number, bank_ifsc, payment_terms_days from vendor_profile where contact_id = $1', [saved.id])).rows;
    expect(rows).toEqual([{ bank_account_number: '12345678901', bank_ifsc: 'HDFC0001234', payment_terms_days: 30 }]);
    expect((await undo(done.id)).json()).toMatchObject({ removed: 2 });
  });

  it('gives each kind of organization its own choices', async () => {
    const arch = await signUp(app, 'Arjun', 'arjun-import@example.com');
    arch.workspaceId = (await call(app, arch, 'POST', '/api/workspaces', { name: 'Arjun Architects', firmType: 'architecture' })).json().workspace.id;
    const seen = await check('leads', [['Name', 'Phone', 'Requirement', 'Budget (in lakhs)', 'Building'], ['Asha', '9811100051', 'Interior', '150', 'Bungalow']], {}, arch);
    expect(seen.rows[0]!.texts).toMatchObject({ service: 'Interior design', budget: '₹1–2 crore', propertyType: 'Independent house' });
  });

  it('takes 500 rows, and lists them to undo', async () => {
    const cells = [['Name', 'Phone', 'Budget', 'Source'], ...Array.from({ length: 500 }, (_, n) => [`Client ${n}`, `97000${String(n).padStart(5, '0')}`, `${(n % 60) + 1} lakh`, n % 2 ? 'Insta' : 'Referral'])];
    const done = await run('leads', cells);
    expect(done.created).toHaveLength(500);
    const recent = (await call(app, owner, 'GET', '/api/import/leads/recent')).json().imports;
    expect(recent[0]).toMatchObject({ id: done.id, name: 'Enquiries.xlsx', created: 500, updated: 0 });
    const log = (await call(app, owner, 'GET', '/api/audit')).json().entries.find((e: { action: string }) => e.action === 'import.post');
    expect(log.detail).toEqual({});
    expect((await undo(done.id)).json()).toMatchObject({ removed: 500 });
  });

  it('needs the Import data permission, and shows nobody another person’s lead', async () => {
    const { owner: boss, member } = await firmWithMember(app, 'designer');
    const cells = [['Name', 'Phone'], ['x', '9811100003']];
    expect((await call(app, member, 'POST', '/api/import/leads', { cells })).statusCode).toBeGreaterThanOrEqual(400);
    expect((await call(app, member, 'POST', '/api/import/leads/check', { cells })).statusCode).toBeGreaterThanOrEqual(400);
    const done = await run('leads', cells, {}, boss);
    expect((await undo(done.id)).statusCode).toBe(404);
  });
});
