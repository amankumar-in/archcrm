import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { call, firmWithMember, freshApp } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

it('holds a file back while a colleague checks it, and takes one answer from the client for a set', async () => {
  const { owner, member } = await firmWithMember(app, 'designer');
  const lead = (await call(app, owner, 'POST', '/api/leads', { name: 'Set Client', phone: '9811100077', source: 'walk_in' })).json();
  const leadId = lead.lead?.id ?? lead.id;
  const upload = async (title: string) => {
    const boundary = 'x-boundary';
    const payload = `--${boundary}\r\nContent-Disposition: form-data; name="title"\r\n\r\n${title}\r\n--${boundary}\r\nContent-Disposition: form-data; name="category"\r\n\r\ndrawing\r\n--${boundary}\r\nContent-Disposition: form-data; name="leadId"\r\n\r\n${leadId}\r\n--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="a.pdf"\r\nContent-Type: application/pdf\r\n\r\n%PDF-1.4\r\n--${boundary}--\r\n`;
    const res = await app.inject({ method: 'POST', url: '/api/documents', headers: { cookie: owner.cookie, origin: 'http://localhost:5173', 'content-type': `multipart/form-data; boundary=${boundary}` }, payload });
    expect(res.statusCode, res.body).toBeLessThan(300);
    const body = res.json();
    return (body.document?.id ?? body.id) as string;
  };
  const a = await upload('Kitchen elevation');
  const b = await upload('Wardrobe elevation');
  const reviewerId = (await call(app, owner, 'GET', '/api/members')).json().members.find((m: { roleKey: string }) => m.roleKey === 'designer').userId;
  expect((await call(app, owner, 'POST', `/api/documents/${a}/ask-review`, { reviewerId })).statusCode).toBe(200);
  const held = await call(app, owner, 'POST', '/api/design-sets', { documentIds: [a, b] });
  expect(held.statusCode).toBe(400);
  // The design tab leaves a file being checked out of what can be sent.
  const listed = (await call(app, owner, 'GET', `/api/documents?leadId=${leadId}`)).json().documents;
  expect(listed.find((d: { id: string }) => d.id === a).reviewStatus).toBe('waiting');
  expect((await call(app, member, 'POST', `/api/documents/${a}/review`, { decision: 'changes' })).statusCode).toBe(400);
  expect((await call(app, member, 'POST', `/api/documents/${a}/review`, { decision: 'ok' })).statusCode).toBe(200);

  const set = (await call(app, owner, 'POST', '/api/design-sets', { documentIds: [a, b] })).json();
  const url = `/api/public/design-sets/${set.token}`;
  expect((await app.inject({ method: 'GET', url })).statusCode).toBe(404);
  expect((await call(app, owner, 'POST', `/api/design-sets/${set.id}/mark-sent`)).statusCode).toBe(200);
  expect((await app.inject({ method: 'GET', url })).json().files.map((f: { status: string }) => f.status)).toEqual(['for_approval', 'for_approval']);
  const answer = (phoneLast4: string) => app.inject({ method: 'POST', url: `${url}/respond`, payload: { decision: 'approved', name: 'Set Client', phoneLast4 } });
  expect((await answer('0000')).statusCode).toBe(400);
  expect((await answer('0077')).statusCode).toBe(200);
  for (const id of [a, b]) expect((await call(app, owner, 'GET', `/api/documents/${id}`)).json().document.status).toBe('approved');
});
