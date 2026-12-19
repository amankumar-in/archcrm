import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { defaultRoles } from '../src/access/default-roles.js';
import { allPermissions, isPermission } from '../src/access/permissions.js';
import { pool } from '../src/db/client.js';
import { freshApp } from './helpers.js';

const ORIGIN = 'http://localhost:5173';
let app: FastifyInstance;

type Client = { cookie: string; workspaceId?: string };

async function signUp(name: string, email: string): Promise<Client> {
  const res = await app.inject({
    method: 'POST',
    url: '/api/auth/sign-up/email',
    headers: { origin: ORIGIN },
    payload: { name, email, password: 'password123' },
  });
  expect(res.statusCode).toBe(200);
  const raw = res.headers['set-cookie'];
  const cookie = (Array.isArray(raw) ? raw : [raw]).map((c) => String(c).split(';')[0]).join('; ');
  return { cookie };
}

function call(client: Client, method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, payload?: object) {
  return app.inject({
    method,
    url,
    headers: {
      cookie: client.cookie,
      origin: ORIGIN,
      ...(client.workspaceId ? { 'x-workspace-id': client.workspaceId } : {}),
    },
    ...(payload ? { payload } : {}),
  });
}

beforeAll(async () => {
  app = await freshApp();
});

afterAll(async () => {
  await app?.close();
  await pool.end();
});

describe('permission catalog', () => {
  it('default roles only use known permissions', () => {
    for (const role of defaultRoles) {
      for (const p of role.permissions) expect(isPermission(p), `${role.key}: ${p}`).toBe(true);
    }
    expect(new Set(allPermissions).size).toBe(allPermissions.length);
  });
});

describe('workspaces, roles and invitations', () => {
  const owner: Client = { cookie: '' };
  const sales: Client = { cookie: '' };
  let rolesByKey: Record<string, { id: string }> = {};

  it('rejects anonymous requests', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/me' });
    expect(res.statusCode).toBe(401);
  });

  it('creates a workspace and makes the creator its owner', async () => {
    Object.assign(owner, await signUp('Asha Rao', 'asha@example.com'));
    const noWs = await call(owner, 'GET', '/api/workspace');
    expect(noWs.json().code).toBe('no_workspace');

    const created = await call(owner, 'POST', '/api/workspaces', {
      name: 'Rao Interiors',
      firmType: 'interior_design',
      city: 'Pune',
    });
    expect(created.statusCode).toBe(201);
    owner.workspaceId = created.json().workspace.id;

    const ws = await call(owner, 'GET', '/api/workspace');
    expect(ws.json().role.key).toBe('owner');
    expect(ws.json().permissions).toHaveLength(allPermissions.length);

    const roles = await call(owner, 'GET', '/api/roles');
    rolesByKey = Object.fromEntries(roles.json().roles.map((r: { key: string; id: string }) => [r.key, r]));
    expect(Object.keys(rolesByKey)).toEqual(defaultRoles.map((r) => r.key));
    expect(roles.json().roles.find((r: { key: string }) => r.key === 'owner').memberCount).toBe(1);
  });

  it('invites a user who accepts with the matching email only', async () => {
    const invite = await call(owner, 'POST', '/api/invitations', {
      email: 'Ravi@Example.com',
      roleId: rolesByKey.sales!.id,
    });
    expect(invite.statusCode).toBe(201);
    const token = invite.json().invitation.token as string;

    const preview = await app.inject({ method: 'GET', url: `/api/invitations/by-token/${token}` });
    expect(preview.json()).toMatchObject({ email: 'ravi@example.com', roleName: 'Sales', status: 'pending' });

    const stranger = await signUp('Someone Else', 'someone@example.com');
    expect((await call(stranger, 'POST', `/api/invitations/by-token/${token}/accept`)).statusCode).toBe(403);

    Object.assign(sales, await signUp('Ravi Nair', 'ravi@example.com'));
    const accepted = await call(sales, 'POST', `/api/invitations/by-token/${token}/accept`);
    expect(accepted.statusCode).toBe(200);
    sales.workspaceId = accepted.json().workspaceId;

    const ws = await call(sales, 'GET', '/api/workspace');
    expect(ws.json().role.key).toBe('sales');
  });

  it('blocks a Sales user from managing users and roles', async () => {
    expect((await call(sales, 'GET', '/api/members')).statusCode).toBe(200);
    expect((await call(sales, 'GET', '/api/invitations')).statusCode).toBe(403);
    expect(
      (await call(sales, 'PATCH', `/api/roles/${rolesByKey.sales!.id}`, { permissions: [] })).statusCode,
    ).toBe(403);
  });

  it('keeps at least one owner and protects the Owner role', async () => {
    const members = (await call(owner, 'GET', '/api/members')).json().members as Array<{
      id: string;
      roleKey: string;
    }>;
    const me = members.find((m) => m.roleKey === 'owner')!;
    const demote = await call(owner, 'PATCH', `/api/members/${me.id}`, { roleId: rolesByKey.admin!.id });
    expect(demote.statusCode).toBe(409);

    const editOwner = await call(owner, 'PATCH', `/api/roles/${rolesByKey.owner!.id}`, { permissions: [] });
    expect(editOwner.statusCode).toBe(403);
  });

  it('lets the owner create a custom role', async () => {
    const res = await call(owner, 'POST', '/api/roles', {
      name: 'Pre-sales',
      recordAccess: 'own',
      permissions: ['leads.view', 'leads.create'],
    });
    expect(res.statusCode).toBe(201);
    const duplicate = await call(owner, 'POST', '/api/roles', { name: 'pre-sales', recordAccess: 'own', permissions: ['leads.view'] });
    expect(duplicate.statusCode).toBe(409);
    const empty = await call(owner, 'POST', '/api/roles', { name: 'Nothing', recordAccess: 'own', permissions: ['leads.edit'] });
    expect(empty.statusCode).toBe(400); // edit without view is dropped, leaving no permissions
    const bad = await call(owner, 'POST', '/api/roles', {
      name: 'Broken',
      recordAccess: 'own',
      permissions: ['leads.fly'],
    });
    expect(bad.statusCode).toBe(400);
  });

  it('refuses a workspace the user does not belong to', async () => {
    const outsider = await signUp('Outsider', 'outsider@example.com');
    outsider.workspaceId = owner.workspaceId;
    expect((await call(outsider, 'GET', '/api/workspace')).statusCode).toBe(403);
  });
});

describe('firm details', () => {
  it('validates GSTIN, PAN, state and PIN code', async () => {
    const owner = await (await import('./helpers.js')).signUp(app, 'Firm Owner', 'firm-owner@example.com');
    const created = await call(owner, 'POST', '/api/workspaces', { name: 'GST Studio', firmType: 'architecture' });
    owner.workspaceId = created.json().workspace.id;
    const bad = await call(owner, 'PATCH', '/api/workspace', { gstin: '27ABCDE1234F1Z5', state: 'KA', pan: 'ZZZZZ9999Z', pincode: '12345' });
    expect(bad.statusCode).toBe(400);
    const paths = [...new Set(bad.json().fields.map((f: { path: string }) => f.path))].sort();
    expect(paths).toEqual(['gstin', 'pan', 'pincode']);
    const typo = await call(owner, 'PATCH', '/api/workspace', { gstin: '27AAPFU0939F1ZW', state: 'MH' });
    expect(typo.json().fields[0].message).toMatch(/typo/);
    const ok = await call(owner, 'PATCH', '/api/workspace', { gstin: '27aapfu0939f1zv', state: 'MH', pan: 'AAPFU0939F', pincode: '411045', phone: '020 2567 1234' });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().workspace).toMatchObject({ gstin: '27AAPFU0939F1ZV', phone: '+912025671234' });
    // Sending one field keeps the others.
    const partial = await call(owner, 'PATCH', '/api/workspace', { upiId: 'gststudio@okhdfcbank' });
    expect(partial.json().workspace).toMatchObject({ gstin: '27AAPFU0939F1ZV', pincode: '411045', upiId: 'gststudio@okhdfcbank', name: 'GST Studio' });
    expect((await call(owner, 'PATCH', '/api/workspace', { bankIfsc: 'HDFC1234567' })).statusCode).toBe(400);
  });
});

describe('password reset by an admin', () => {
  it('gives a temporary password that works and logs the user out elsewhere', async () => {
    const { firmWithMember, call: c, signUp } = await import('./helpers.js');
    void signUp;
    const { owner, member } = await firmWithMember(app, 'designer');
    const members = (await c(app, owner, 'GET', '/api/members')).json().members as Array<{ id: string; roleKey: string; email: string }>;
    const target = members.find((m) => m.roleKey === 'designer')!;
    const res = await c(app, owner, 'POST', `/api/members/${target.id}/reset-password`);
    expect(res.statusCode).toBe(200);
    const pw = res.json().temporaryPassword as string;
    expect(pw).toHaveLength(10);
    expect((await c(app, member, 'GET', '/api/me')).statusCode).toBe(401);
    const login = await app.inject({ method: 'POST', url: '/api/auth/sign-in/email', headers: { origin: 'http://localhost:5173' }, payload: { email: target.email, password: pw } });
    expect(login.statusCode).toBe(200);
    const self = members.find((m) => m.roleKey === 'owner')!;
    expect((await c(app, owner, 'POST', `/api/members/${self.id}/reset-password`)).statusCode).toBe(400);
  });
});
