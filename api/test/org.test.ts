import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { Org } from '../src/lib/org.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

describe('who reports to whom', () => {
  const org = new Org(
    ['boss', 'lead', 'sub', 'a', 'b', 'gone', 'under'].map((id) => ({ id, active: id !== 'gone', branchId: null, setManagerId: id === 'under' ? 'gone' : id === 'gone' ? 'lead' : null })),
    [
      { id: 'T', name: 'Sales', parentId: null, leadId: 'boss', members: ['boss'] },
      { id: 'T1', name: 'Pune', parentId: 'T', leadId: 'lead', members: ['lead', 'a'] },
      { id: 'T2', name: 'Baner', parentId: 'T1', leadId: 'sub', members: ['sub', 'b'] },
    ],
  );
  it('goes up from the team lead to the lead of the team above, past people who left', () => {
    expect(org.chain('b')).toEqual(['sub', 'lead', 'boss']);
    expect(org.chain('under')).toEqual(['lead', 'boss']);
    expect(org.managerOf('boss')).toBeNull();
    expect(org.below('lead').sort()).toEqual(['a', 'b', 'gone', 'sub', 'under']);
    expect(org.below('a')).toEqual([]);
    expect(org.teamPeople('T1').sort()).toEqual(['a', 'b', 'lead', 'sub']);
    expect(org.makesCircle('lead', 'b')).toBe(true);
    expect(org.makesCircle('a', 'sub')).toBe(false);
  });
});

describe('managers and the people under them', () => {
  let owner: Client;
  let manager: Client;
  let junior: Client;
  let ids: { owner: string; manager: string; junior: string };
  let members: Array<{ id: string; userId: string; roleKey: string; managerId: string | null; setManagerId: string | null; teamIds: string[] }>;
  const list = async () => (await call(app, owner, 'GET', '/api/members')).json().members as typeof members;

  beforeAll(async () => {
    ({ owner, member: manager } = await firmWithMember(app, 'sales'));
    const roles = (await call(app, owner, 'GET', '/api/roles')).json().roles as Array<{ id: string; key: string }>;
    const { invitation } = (await call(app, owner, 'POST', '/api/invitations', { email: 'junior@example.com', roleId: roles.find((r) => r.key === 'designer')!.id })).json();
    const up = await app.inject({ method: 'POST', url: '/api/auth/sign-up/email', payload: { name: 'Junior Person', email: 'junior@example.com', password: 'a-long-test-password-1' } });
    junior = { cookie: ([up.headers['set-cookie']].flat() as string[]).map((c) => c.split(';')[0]).join('; '), workspaceId: owner.workspaceId } as Client;
    const ok = await call(app, junior, 'POST', `/api/invitations/by-token/${invitation.token}/accept`);
    expect(ok.statusCode, ok.body).toBe(200);
    members = await list();
    ids = { owner: members.find((m) => m.roleKey === 'owner')!.userId, manager: members.find((m) => m.roleKey === 'sales')!.userId, junior: members.find((m) => m.roleKey === 'designer')!.userId };
  });
  const member = (userId: string) => members.find((m) => m.userId === userId)!.id;

  it('a manager sees what the people under them own, and not the other way round', async () => {
    const mk = async (name: string, phone: string, ownerId: string) => (await call(app, owner, 'POST', '/api/leads', { name, phone, source: 'website', ownerId })).json().lead.id as string;
    const juniors = await mk('Junior Lead', '9811122201', ids.junior);
    const managers = await mk('Manager Lead', '9811122202', ids.manager);
    expect((await call(app, manager, 'GET', `/api/leads/${juniors}`)).statusCode).toBe(404);
    expect((await call(app, manager, 'PATCH', `/api/members/${member(ids.junior)}`, { managerId: ids.manager })).statusCode).toBe(403);
    const set = await call(app, owner, 'PATCH', `/api/members/${member(ids.junior)}`, { managerId: ids.manager });
    expect(set.statusCode, set.body).toBe(200);
    expect((await list()).find((m) => m.userId === ids.junior)).toMatchObject({ managerId: ids.manager, setManagerId: ids.manager });
    expect((await call(app, manager, 'GET', `/api/leads/${juniors}`)).statusCode).toBe(200);
    expect((await call(app, junior, 'GET', `/api/leads/${managers}`)).statusCode).toBe(404);
    // Visits, projects and quotations follow the same rule, and the calendar opens.
    const v = (await call(app, owner, 'POST', '/api/site-visits', { leadId: juniors, scheduledAt: new Date(Date.now() + 86_400_000).toISOString(), assignedTo: ids.junior, address: 'Baner' })).json().visit;
    expect((await call(app, manager, 'GET', `/api/site-visits/${v.id}`)).statusCode).toBe(200);
    const p = (await call(app, owner, 'POST', '/api/projects', { name: 'Junior flat', clientName: 'X', jobType: 'custom', managerId: ids.junior })).json().project;
    expect((await call(app, manager, 'GET', `/api/projects/${p.id}`)).statusCode).toBe(200);
    // Owner filter: the manager and everyone under them.
    const names = ((await call(app, owner, 'GET', `/api/leads?owner=under:${ids.manager}`)).json().leads as Array<{ name: string }>).map((l) => l.name).sort();
    expect(names).toEqual(['Junior Lead', 'Manager Lead']);
    // No circles.
    expect((await call(app, owner, 'PATCH', `/api/members/${member(ids.manager)}`, { managerId: ids.junior })).statusCode).toBe(400);
  });

  it('teams sit under teams, and a team filter includes them', async () => {
    const top = (await call(app, owner, 'POST', '/api/teams', { name: 'Sales', members: [ids.manager] })).json().team;
    const sub = (await call(app, owner, 'POST', '/api/teams', { name: 'Pune', members: [ids.junior], parentId: top.id })).json().team;
    expect((await call(app, owner, 'PUT', `/api/teams/${top.id}`, { name: 'Sales', members: [ids.manager], parentId: sub.id })).statusCode).toBe(400);
    expect((await call(app, owner, 'GET', `/api/leads?owner=team:${top.id}`)).json().leads).toHaveLength(2);
    expect((await call(app, owner, 'GET', `/api/leads?owner=team:${sub.id}`)).json().leads).toHaveLength(1);
    // Saving the team without a word about its place keeps it.
    expect((await call(app, owner, 'PUT', `/api/teams/${sub.id}`, { name: 'Pune West', members: [ids.junior] })).json().team.parentId).toBe(top.id);
  });

  it('a stage approved by the manager goes to whoever that is', async () => {
    const pipeline = (await call(app, owner, 'GET', '/api/pipelines')).json().pipelines[0];
    const stages = pipeline.stages.map((s: Record<string, unknown>, i: number) => ({ id: s.id, name: s.name, probability: s.probability, kind: s.kind, rottingDays: s.rottingDays, requiredFields: s.requiredFields, ...(i === 1 ? { approverIds: ['manager'] } : {}) }));
    const put = await call(app, owner, 'PUT', `/api/pipelines/${pipeline.id}`, { name: pipeline.name, stages });
    expect(put.statusCode, put.body).toBe(200);
    const roles = (await call(app, owner, 'GET', '/api/roles')).json().roles as Array<{ id: string; key: string }>;
    await call(app, owner, 'PATCH', `/api/members/${member(ids.junior)}`, { roleId: roles.find((r) => r.key === 'sales')!.id });
    const l = (await call(app, junior, 'POST', '/api/leads', { name: 'Stage Lead', phone: '9811122209', source: 'website', ownerId: ids.junior })).json().lead;
    const d = (await call(app, junior, 'POST', `/api/leads/${l.id}/convert`, {})).json().deal;
    const held = await call(app, junior, 'PATCH', `/api/deals/${d.id}`, { stageId: pipeline.stages[1].id });
    expect(held.statusCode, held.body).toBe(202);
    expect((await call(app, manager, 'GET', '/api/approvals')).json().approvals).toHaveLength(1);
    expect((await call(app, junior, 'GET', '/api/approvals')).json().approvals).toHaveLength(0);
    expect((await call(app, manager, 'POST', `/api/deals/${d.id}/approval`, { decision: 'approve' })).statusCode).toBe(200);
  });

  it('a quotation above the limit is approved by the manager', async () => {
    const set = await call(app, owner, 'PUT', '/api/quote-settings', { quotePrefix: 'Q', quoteNextNumber: null, quoteValidityDays: 15, quoteClientAccept: true, quoteEditAccepted: false, quoteAutoInvoice: 'none', quoteHideZero: false, quoteTemplate: 'standard', quoteAccent: 'blue', quoteApprovalLimit: 1000, quoteMaxDiscount: null, defaultQuoteNotes: null, defaultQuoteTerms: null });
    expect(set.statusCode, set.body).toBe(200);
    const c = (await call(app, owner, 'POST', '/api/contacts', { type: 'client', name: 'Q Client', phone: '9811122210' })).json().contact;
    const q = (await call(app, junior, 'POST', '/api/quotations', { contactId: c.id })).json().quotation;
    await call(app, junior, 'PUT', `/api/quotations/${q.id}`, { ...q, items: [{ section: 'K', description: 'S', unit: 'sqft', quantity: 10, rate: 1000, gstRate: 18 }] });
    await call(app, junior, 'POST', `/api/quotations/${q.id}/status`, { status: 'sent' });
    const now = (await call(app, junior, 'GET', `/api/quotations/${q.id}`)).json().quotation;
    expect(now.status).toBe('pending_approval');
    expect((await call(app, junior, 'POST', `/api/quotations/${q.id}/approval`, { decision: 'approve' })).statusCode).toBe(403);
    expect((await call(app, manager, 'GET', '/api/approvals')).json().approvals.map((a: { kind: string }) => a.kind)).toEqual(['quotation']);
    expect((await call(app, manager, 'POST', `/api/quotations/${q.id}/approval`, { decision: 'approve' })).statusCode).toBe(200);
  });

  it('an expense above the limit is answered by the manager, never by whoever spent it', async () => {
    expect((await call(app, owner, 'PUT', '/api/purchase-settings', { poApprovalLimit: null, expenseApprovalLimit: 500 })).statusCode).toBe(200);
    const roles = (await call(app, owner, 'GET', '/api/roles')).json().roles as Array<{ id: string; key: string; name: string; description: string; recordAccess: string; permissions: string[] }>;
    const sales = roles.find((r) => r.key === 'sales')!;
    const wider = await call(app, owner, 'PATCH', `/api/roles/${sales.id}`, { permissions: [...new Set([...sales.permissions, 'purchase.view', 'purchase.create'])] });
    expect(wider.statusCode, wider.body).toBe(200);
    const made = await call(app, junior, 'POST', '/api/expenses', { date: new Date().toISOString().slice(0, 10), description: 'Tile samples', amount: 900, paidThrough: 'Cash', costCode: 'Flooring and tiling', mode: 'cash' });
    expect(made.statusCode, made.body).toBe(201);
    const id = made.json().expense.id;
    expect((await call(app, junior, 'POST', `/api/expenses/${id}/approval`, { decision: 'approve' })).statusCode).toBe(403);
    expect((await call(app, manager, 'GET', '/api/approvals')).json().approvals.map((a: { kind: string }) => a.kind)).toContain('expense');
    expect((await call(app, manager, 'POST', `/api/expenses/${id}/approval`, { decision: 'approve' })).statusCode).toBe(200);
  });

  it('an invitation can carry the manager and teams', async () => {
    const roles = (await call(app, owner, 'GET', '/api/roles')).json().roles as Array<{ id: string; key: string }>;
    const { teams } = (await call(app, owner, 'GET', '/api/members')).json() as { teams: Array<{ id: string; name: string }> };
    const pune = teams.find((t) => t.name === 'Pune West')!.id;
    const { invitation } = (await call(app, owner, 'POST', '/api/invitations', { email: 'new@example.com', roleId: roles.find((r) => r.key === 'sales')!.id, managerId: ids.manager, teamIds: [pune] })).json();
    const up = await app.inject({ method: 'POST', url: '/api/auth/sign-up/email', payload: { name: 'New Person', email: 'new@example.com', password: 'a-long-test-password-1' } });
    const fresh = { cookie: ([up.headers['set-cookie']].flat() as string[]).map((c) => c.split(';')[0]).join('; '), workspaceId: owner.workspaceId } as Client;
    expect((await call(app, fresh, 'POST', `/api/invitations/by-token/${invitation.token}/accept`)).statusCode).toBe(200);
    const added = (await list()).find((m) => m.roleKey === 'sales' && ![ids.manager, ids.junior].includes(m.userId))!;
    expect(added).toMatchObject({ setManagerId: ids.manager, teamIds: [pune] });
    // Changing someone's teams replaces them.
    expect((await call(app, owner, 'PATCH', `/api/members/${added.id}`, { teamIds: [] })).statusCode).toBe(200);
    expect((await list()).find((m) => m.id === added.id)!.teamIds).toEqual([]);
  });

  it('someone leaving hands their open work and people to another person', async () => {
    const bad = await call(app, owner, 'PATCH', `/api/members/${member(ids.manager)}`, { status: 'deactivated', handTo: ids.manager });
    expect(bad.statusCode).toBe(400);
    const ok = await call(app, owner, 'PATCH', `/api/members/${member(ids.manager)}`, { status: 'deactivated', handTo: ids.owner });
    expect(ok.statusCode, ok.body).toBe(200);
    expect((await list()).find((m) => m.userId === ids.junior)!.managerId).toBe(ids.owner);
    expect((await call(app, owner, 'GET', `/api/leads?owner=${ids.manager}`)).json().leads).toHaveLength(0);
  });
});
