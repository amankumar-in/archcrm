import { sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { expect } from 'vitest';
import { buildApp } from '../src/app.js';
import { db } from '../src/db/client.js';
import { runMigrations } from '../src/db/migrate.js';

export const ORIGIN = 'http://localhost:5173';
export type Client = { cookie: string; workspaceId?: string };

export async function freshApp(): Promise<FastifyInstance> {
  await db.execute(sql`drop owned by current_user cascade`); // test database only
  await runMigrations();
  return buildApp();
}

export async function signUp(app: FastifyInstance, name: string, email: string): Promise<Client> {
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

export function call(
  app: FastifyInstance,
  client: Client,
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  url: string,
  payload?: object,
) {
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

/** Owner with a firm, plus a second user invited with the given role. */
export async function firmWithMember(app: FastifyInstance, roleKey: string) {
  const owner = await signUp(app, 'Asha Rao', `owner-${roleKey}@example.com`);
  const created = await call(app, owner, 'POST', '/api/workspaces', { name: 'Rao Interiors', firmType: 'interior_design' });
  owner.workspaceId = created.json().workspace.id;
  const roles = (await call(app, owner, 'GET', '/api/roles')).json().roles as Array<{ id: string; key: string }>;
  const roleId = roles.find((r) => r.key === roleKey)!.id;
  const email = `${roleKey}@example.com`;
  const invite = await call(app, owner, 'POST', '/api/invitations', { email, roleId });
  const member = await signUp(app, `Member ${roleKey}`, email);
  const accepted = await call(app, member, 'POST', `/api/invitations/by-token/${invite.json().invitation.token}/accept`);
  member.workspaceId = accepted.json().workspaceId;
  return { owner, member };
}

/**
 * The stages the older behaviour tests were written against (Site visit, Design brief, Quotation sent, Negotiation,
 * Booked, Lost), put in place of the starting ones for that organization. The starting stages have their own test.
 */
export async function classicStages(workspaceId: string) {
  const { db } = await import('../src/db/client.js');
  const { sql } = await import('drizzle-orm');
  await db.execute(sql`update pipeline_stage set name = 'Quotation sent' where name = 'Quotation' and pipeline_id in (select id from pipeline where workspace_id = ${workspaceId})`);
  await db.execute(sql`update pipeline_stage set name = 'Booked' where kind = 'won' and pipeline_id in (select id from pipeline where workspace_id = ${workspaceId})`);
  await db.execute(sql`delete from pipeline_stage where name = 'Prospect' and pipeline_id in (select id from pipeline where workspace_id = ${workspaceId})`);
  await db.execute(sql`update pipeline_stage set probability = 10, position = 0 where name = 'Site visit' and pipeline_id in (select id from pipeline where workspace_id = ${workspaceId})`);
  await db.execute(sql`update pipeline_stage set position = 2 where name = 'Quotation sent' and pipeline_id in (select id from pipeline where workspace_id = ${workspaceId})`);
  await db.execute(sql`update pipeline_stage set position = position + 1 where kind <> 'open' and pipeline_id in (select id from pipeline where workspace_id = ${workspaceId})`);
  await db.execute(sql`insert into pipeline_stage (pipeline_id, name, probability, kind, position) select p.id, x.name, x.probability, 'open', x.position from pipeline p cross join (values ('Design brief', 25, 1), ('Negotiation', 75, 3)) as x(name, probability, position) where p.workspace_id = ${workspaceId}`);
}
