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

describe('client portal messages', () => {
  let owner: Client;

  it('lets the client write on their portal and the firm reply on the contact, each marking the other’s as read', async () => {
    ({ owner } = await firmWithMember(app, 'designer'));
    const c = (await call(app, owner, 'POST', '/api/contacts', { type: 'client', name: 'Leela Menon', phone: '9876588001' })).json().contact;
    const token = (await call(app, owner, 'POST', `/api/contacts/${c.id}/portal`, { enabled: true })).json().token;
    const sent = await app.inject({ method: 'POST', url: `/api/public/portal/${token}/messages`, payload: { body: 'When will the wardrobe shutters arrive?' } });
    expect(sent.statusCode).toBe(201);
    expect((await call(app, owner, 'GET', '/api/portal-messages/unread')).json().unread).toBe(1);
    const firm = (await call(app, owner, 'GET', `/api/contacts/${c.id}/portal-messages`)).json();
    expect(firm.messages[0]).toMatchObject({ from: 'client', authorName: 'Leela Menon', body: 'When will the wardrobe shutters arrive?' });
    expect(firm.messages[0].readAt).toBeNull();
    expect((await call(app, owner, 'GET', '/api/portal-messages/unread')).json().unread).toBe(0);
    expect((await call(app, owner, 'POST', `/api/contacts/${c.id}/portal-messages`, { body: 'Thursday morning, we will call before.' })).statusCode).toBe(201);
    const client = (await app.inject({ method: 'GET', url: `/api/public/portal/${token}/messages` })).json().messages;
    expect(client.map((m: { from: string }) => m.from)).toEqual(['client', 'firm']);
    // A turned-off portal takes no messages.
    await call(app, owner, 'POST', `/api/contacts/${c.id}/portal`, { enabled: false });
    expect((await app.inject({ method: 'POST', url: `/api/public/portal/${token}/messages`, payload: { body: 'Hello?' } })).statusCode).toBe(404);
    expect((await call(app, owner, 'POST', `/api/contacts/${c.id}/portal-messages`, { body: 'x' })).statusCode).toBe(404);
  });
});
