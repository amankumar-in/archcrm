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

describe('contact relationships', () => {
  let owner: Client;

  it('links two contacts and reads the link the right way round from each', async () => {
    ({ owner } = await firmWithMember(app, 'designer'));
    const client = (await call(app, owner, 'POST', '/api/contacts', { type: 'client', name: 'Neha Kapoor', phone: '9876591001' })).json().contact;
    const architect = (await call(app, owner, 'POST', '/api/contacts', { type: 'consultant', name: 'Ar. Vikram Rao', phone: '9876591002' })).json().contact;
    expect((await call(app, owner, 'POST', `/api/contacts/${client.id}/relations`, { contactId: client.id, label: 'spouse' })).statusCode).toBe(400);
    expect((await call(app, owner, 'POST', `/api/contacts/${architect.id}/relations`, { contactId: client.id, label: 'architect_for' })).statusCode).toBe(201);
    // The same link from the other side is refused.
    expect((await call(app, owner, 'POST', `/api/contacts/${client.id}/relations`, { contactId: architect.id, label: 'client_of' })).statusCode).toBe(400);
    const fromClient = (await call(app, owner, 'GET', `/api/contacts/${client.id}/relations`)).json().relations;
    expect(fromClient[0]).toMatchObject({ label: 'client_of', labelText: 'Client of', contact: { name: 'Ar. Vikram Rao' } });
    const fromArchitect = (await call(app, owner, 'GET', `/api/contacts/${architect.id}/relations`)).json().relations;
    expect(fromArchitect[0]).toMatchObject({ label: 'architect_for', labelText: 'Architect for', contact: { name: 'Neha Kapoor' } });
    expect((await call(app, owner, 'DELETE', `/api/contacts/${client.id}/relations/${fromClient[0].id}`)).statusCode).toBe(200);
    expect((await call(app, owner, 'GET', `/api/contacts/${architect.id}/relations`)).json().relations).toHaveLength(0);
  });
});
