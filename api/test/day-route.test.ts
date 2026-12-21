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

describe('site visit day route', () => {
  let owner: Client;

  it('lists one person’s visits for one India day, in time order', async () => {
    ({ owner } = await firmWithMember(app, 'site_supervisor'));
    const members = (await call(app, owner, 'GET', '/api/members')).json().members as Array<{ userId: string; roleKey: string }>;
    const sup = members.find((m) => m.roleKey === 'site_supervisor')!.userId;
    const ist = (d: string, t: string) => new Date(`${d}T${t}:00+05:30`).toISOString();
    const day = new Date(Date.now() + 2 * 86400000 + 330 * 60_000).toISOString().slice(0, 10);
    const next = new Date(Date.now() + 3 * 86400000 + 330 * 60_000).toISOString().slice(0, 10);
    await call(app, owner, 'POST', '/api/site-visits', { contactName: 'Afternoon', scheduledAt: ist(day, '15:00'), assignedTo: sup, address: 'Baner, Pune' });
    await call(app, owner, 'POST', '/api/site-visits', { contactName: 'Morning', scheduledAt: ist(day, '10:00'), assignedTo: sup, address: 'Aundh, Pune' });
    // 11:45 pm India time is still that day, though it is the next day nowhere else would matter.
    await call(app, owner, 'POST', '/api/site-visits', { contactName: 'Late night', scheduledAt: ist(day, '23:45'), assignedTo: sup });
    await call(app, owner, 'POST', '/api/site-visits', { contactName: 'Next day', scheduledAt: ist(next, '10:00'), assignedTo: sup });
    await call(app, owner, 'POST', '/api/site-visits', { contactName: 'Someone else', scheduledAt: ist(day, '11:00') });
    const r = (await call(app, owner, 'GET', `/api/site-visits?day=${day}&person=${sup}`)).json().visits as Array<{ contactName: string }>;
    expect(r.map((v) => v.contactName)).toEqual(['Morning', 'Afternoon', 'Late night']);
  });
});
