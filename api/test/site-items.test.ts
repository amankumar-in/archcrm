import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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

describe('items on a site visit', () => {
  it('keeps what is made in each room, with its size and material, for the quotation to take', async () => {
    const { owner } = await firmWithMember(app, 'sales');
    const lead = (await call(app, owner, 'POST', '/api/leads', { name: 'Item Lead', phone: '9811100099', source: 'walk_in' })).json();
    const leadId = lead.lead?.id ?? lead.id;
    const visit = (await call(app, owner, 'POST', '/api/site-visits', { leadId, scheduledAt: new Date().toISOString() })).json();
    const visitId = visit.visit.id;
    const room = (await call(app, owner, 'POST', `/api/site-visits/${visitId}/rooms`, { name: 'Master bedroom', lengthFt: 12, widthFt: 10 })).json().room;
    const path = `/api/site-visits/${visitId}/rooms/${room.id}/items`;
    const made = await call(app, owner, 'POST', path, { name: 'Wardrobe', material: '18mm MR ply, matt laminate', heightFt: 7, widthFt: 6 });
    expect(made.statusCode, made.body).toBe(201);
    const item = made.json().item;
    expect((await call(app, owner, 'PATCH', `${path}/${item.id}`, { brand: 'Century' })).json().item.brand).toBe('Century');
    const read = (await call(app, owner, 'GET', `/api/site-visits/measurements?leadId=${leadId}`)).json();
    expect(read.visits[0].rooms[0].items[0]).toMatchObject({ name: 'Wardrobe', heightFt: 7, widthFt: 6, count: 1, brand: 'Century' });
    expect((await call(app, owner, 'GET', `/api/site-visits/${visitId}`)).json().rooms[0].items).toHaveLength(1);
    expect((await call(app, owner, 'DELETE', `${path}/${item.id}`)).statusCode).toBe(204);
    expect((await call(app, owner, 'GET', `/api/site-visits/${visitId}`)).json().rooms[0].items).toHaveLength(0);
  });
});
