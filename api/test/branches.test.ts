import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db, pool } from '../src/db/client.js';
import { invoice, workspace } from '../src/db/schema/index.js';
import { call, firmWithMember, freshApp } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

const line = { description: 'Interior design fee', unit: 'lumpsum', quantity: 1, rate: 1000, discountPercent: 0, gstRate: 18 };
const today = new Date().toISOString().slice(0, 10);

describe('branches', () => {
  it('a second office gets its own address, GSTIN, tax and invoice numbers, and records follow it', async () => {
    const { owner, member } = await firmWithMember(app, 'accounts');
    const ws = owner.workspaceId!;
    await db.update(workspace).set({ state: 'MH', gstin: '27AAPFU0939F1ZV', city: 'Pune' }).where(eq(workspace.id, ws));
    const memberId = (await call(app, member, 'GET', '/api/me')).json().user.id;
    const before = (await call(app, owner, 'POST', '/api/leads', { name: 'Before', phone: '9811100001', source: 'referral' })).json().lead;
    expect(before.branchId).toBeNull();
    expect((await call(app, owner, 'GET', '/api/branches')).json().branches).toEqual([]);

    // A GSTIN from another state, or a person who can't change settings, is refused.
    expect((await call(app, member, 'POST', '/api/branches', { name: 'Bengaluru', code: 'BLR', state: 'KA' })).statusCode).toBe(403);
    expect((await call(app, owner, 'POST', '/api/branches', { name: 'Bengaluru', code: 'BLR', state: 'KA', gstin: '27AAPFU0939F1ZV' })).statusCode).toBe(400);
    const made = await call(app, owner, 'POST', '/api/branches', { name: 'Bengaluru', code: 'blr', state: 'KA', city: 'Bengaluru', addressLine: '12 MG Road' });
    expect(made.statusCode, made.body).toBe(201);
    const blr = made.json().branch.id as string;
    const all = (await call(app, owner, 'GET', '/api/branches')).json().branches;
    expect(all.map((b: { name: string; isPrimary: boolean; printsGstin: string | null }) => [b.name, b.isPrimary, b.printsGstin])).toEqual([['Head office', true, '27AAPFU0939F1ZV'], ['Bengaluru', false, null]]);
    const main = all[0].id as string;

    // What the firm already had belongs to the head office.
    expect((await call(app, owner, 'GET', `/api/leads/${before.id}`)).json().lead.branchId).toBe(main);
    expect((await call(app, owner, 'POST', '/api/branches', { name: 'Again', code: 'BLR', state: 'KA' })).statusCode).toBe(409);

    // A person's new records start at their branch, and what grows out of them stays there.
    const people = (await call(app, owner, 'GET', '/api/members')).json().members as Array<{ id: string; userId: string; branchId: string }>;
    const m = people.find((x) => x.userId === memberId)!;
    expect(m.branchId).toBe(main);
    expect((await call(app, owner, 'PATCH', `/api/members/${m.id}`, { branchId: blr })).statusCode).toBe(200);
    const lead = (await call(app, owner, 'POST', '/api/leads', { name: 'South', phone: '9811100002', source: 'referral', ownerId: memberId })).json().lead;
    expect(lead.branchId).toBe(blr);
    const deal = (await call(app, owner, 'POST', `/api/leads/${lead.id}/convert`, {})).json().deal;
    expect(deal.branchId).toBe(blr);
    const project = (await call(app, owner, 'POST', '/api/projects', { dealId: deal.id })).json().project;
    expect(project.branchId).toBe(blr);
    // A lead nobody owns goes to the branch in its city.
    const free = (await call(app, owner, 'POST', '/api/leads', { name: 'City', phone: '9811100003', source: 'referral', ownerId: null, city: 'bengaluru' })).json().lead;
    expect(free.branchId).toBe(blr);
    expect((await call(app, owner, 'GET', `/api/leads?status=all&branch=${blr}`)).json().leads.map((l: { name: string }) => l.name).sort()).toEqual(['City', 'South']);

    // The same client state is CGST and SGST from Bengaluru, and IGST from Pune.
    const draft = async (projectId?: string) => {
      const inv = (await call(app, owner, 'POST', '/api/invoices', { kind: 'tax', ...(projectId ? { projectId } : { clientName: 'Rao' }) })).json().invoice;
      const put = await call(app, owner, 'PUT', `/api/invoices/${inv.id}`, { clientName: 'Rao', projectId: projectId ?? null, placeOfSupply: 'KA', invoiceDate: today, items: [line] });
      expect(put.statusCode, put.body).toBe(200);
      return inv.id as string;
    };
    const a = await draft(project.id);
    const view = async (id: string) => (await call(app, owner, 'GET', `/api/invoices/${id}`)).json();
    const va = await view(a);
    expect([va.interState, Number(va.invoice.cgst), Number(va.invoice.igst), va.firm.addressLine, va.firm.branchName]).toEqual([false, 90, 0, '12 MG Road', 'Bengaluru']);
    // It cannot bill GST before it has its own GSTIN.
    const refused = await call(app, owner, 'POST', `/api/invoices/${a}/issue`, {});
    expect(refused.statusCode).toBe(400);
    expect(refused.json().message).toContain('Bengaluru');
    const gstin = '29AAGCB7383J1Z4';
    const saved = await call(app, owner, 'PATCH', `/api/branches/${blr}`, { name: 'Bengaluru', code: 'BLR', state: 'KA', city: 'Bengaluru', addressLine: '12 MG Road', gstin });
    expect(saved.statusCode, saved.body).toBe(200);
    const issued = await call(app, owner, 'POST', `/api/invoices/${a}/issue`, {});
    expect(issued.statusCode, issued.body).toBe(200);
    expect(issued.json().invoice.number).toMatch(/^BLR-IN\/\d{4}\/0001$/);
    expect(issued.json().invoice.number.length).toBeLessThanOrEqual(16);

    const b = await draft();
    const vb = await view(b);
    expect([vb.interState, Number(vb.invoice.igst), vb.firm.gstin]).toEqual([true, 180, '27AAPFU0939F1ZV']);
    // Moving a draft works its tax out again; an issued one stays.
    expect((await call(app, owner, 'PUT', `/api/branches/of/invoice/${b}`, { branchId: blr })).statusCode).toBe(200);
    expect(Number((await view(b)).invoice.cgst)).toBe(90);
    expect((await call(app, owner, 'PUT', `/api/branches/of/invoice/${b}`, { branchId: main })).statusCode).toBe(200);
    expect((await call(app, owner, 'POST', `/api/invoices/${b}/issue`, {})).json().invoice.number).toMatch(/^INV\/\d{4}-\d{2}\/0001$/);
    expect((await call(app, owner, 'PUT', `/api/branches/of/invoice/${a}`, { branchId: main })).statusCode).toBe(400);

    // The sales register can be cut to one branch, for its own GST return.
    const register = await call(app, owner, 'GET', `/api/invoices/export?from=${today}&to=${today}&branch=${blr}`);
    expect(register.body).toContain(gstin);
    expect(register.body).not.toContain('INV/');
    expect((await call(app, owner, 'GET', `/api/exports/tally?from=${today}&to=${today}&branch=${blr}`)).body).toContain('BLR-IN/');

    // The code and state of a branch that has billed are fixed, and it closes only once nobody works there.
    expect((await call(app, owner, 'PATCH', `/api/branches/${blr}`, { name: 'Bengaluru', code: 'BNG', state: 'KA', gstin })).statusCode).toBe(400);
    expect((await call(app, owner, 'DELETE', `/api/branches/${blr}`)).statusCode).toBe(400);
    expect((await call(app, owner, 'PATCH', `/api/branches/${blr}`, { closed: true })).statusCode).toBe(400);
    expect((await call(app, owner, 'PATCH', `/api/members/${m.id}`, { branchId: main })).statusCode).toBe(200);
    expect((await call(app, owner, 'PATCH', `/api/branches/${blr}`, { closed: true })).statusCode).toBe(200);
    expect((await call(app, owner, 'PUT', `/api/branches/of/lead/${before.id}`, { branchId: blr })).statusCode).toBe(400);
    const [row] = await db.select().from(invoice).where(eq(invoice.id, a));
    expect(row!.series).toBe('BLR');
  });

  it('"Branch records" sees what the people of that branch own, and one firm never reaches another’s branches', async () => {
    const { owner, member } = await firmWithMember(app, 'sales');
    const roles = (await call(app, owner, 'GET', '/api/roles')).json().roles as Array<{ id: string; key: string }>;
    expect((await call(app, owner, 'PATCH', `/api/roles/${roles.find((r) => r.key === 'sales')!.id}`, { recordAccess: 'branch' })).statusCode).toBe(200);
    const blr = (await call(app, owner, 'POST', '/api/branches', { name: 'Bengaluru', code: 'BLR', state: 'KA' })).json().branch.id;
    const lead = (await call(app, owner, 'POST', '/api/leads', { name: 'Shared', phone: '9811100009', source: 'referral' })).json().lead;
    expect((await call(app, member, 'GET', `/api/leads/${lead.id}`)).statusCode).toBe(200);
    const people = (await call(app, owner, 'GET', '/api/members')).json().members as Array<{ id: string; roleKey: string }>;
    await call(app, owner, 'PATCH', `/api/members/${people.find((x) => x.roleKey === 'sales')!.id}`, { branchId: blr });
    expect((await call(app, member, 'GET', `/api/leads/${lead.id}`)).statusCode).toBe(404);
    const other = (await firmWithMember(app, 'designer')).owner;
    expect((await call(app, other, 'PATCH', `/api/branches/${blr}`, { closed: true })).statusCode).toBe(404);
    const theirs = (await call(app, other, 'POST', '/api/leads', { name: 'X', phone: '9811100010', source: 'referral' })).json().lead;
    expect((await call(app, other, 'PUT', `/api/branches/of/lead/${theirs.id}`, { branchId: blr })).statusCode).toBe(400);
  });
});
