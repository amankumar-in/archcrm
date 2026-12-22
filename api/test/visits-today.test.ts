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

describe('Site visits: Today and Overdue (click-through review [29])', () => {
  it('a visit from yesterday still not done is under Overdue, not Today', async () => {
    const { owner } = await firmWithMember(app, 'designer');
    const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Visit Late', phone: '9876594701', source: 'website' })).json().lead;
    const made = await call(app, owner, 'POST', '/api/site-visits', { leadId: l.id, scheduledAt: new Date(Date.now() + 3 * 3600_000).toISOString(), siteAddress: 'Flat 1, Baner' });
    expect(made.statusCode).toBe(201);
    const id = made.json().visit.id;
    await pool.query("update site_visit set scheduled_at = now() - interval '1 day' where id = $1", [id]);
    const today = (await call(app, owner, 'GET', '/api/site-visits?range=today&assigned=all')).json().visits.map((v: { id: string }) => v.id);
    const overdue = (await call(app, owner, 'GET', '/api/site-visits?range=overdue&assigned=all')).json().visits.map((v: { id: string }) => v.id);
    expect(today).not.toContain(id);
    expect(overdue).toContain(id);
  });
});
