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

describe('data and privacy', () => {
  it('exports the firm and one person, erases a person (owner only, name typed), and logs settings changes and deletions', async () => {
    const { owner, member } = await firmWithMember(app, 'sales');
    const lead = (await call(app, owner, 'POST', '/api/leads', { name: 'Privacy Person', phone: '9811177788', email: 'pp@example.com', source: 'walk_in' })).json().lead;
    await call(app, owner, 'POST', `/api/leads/${lead.id}/activities`, { type: 'note', body: 'Lives in Baner, two kids' });
    const firm = await call(app, owner, 'GET', '/api/privacy/export');
    expect(firm.statusCode).toBe(200);
    expect(firm.json().lead.some((l: { name: string }) => l.name === 'Privacy Person')).toBe(true);
    const contactId = (await call(app, owner, 'GET', `/api/leads/${lead.id}`)).json().lead.contactId;
    const person = (await call(app, owner, 'GET', `/api/privacy/contacts/${contactId}/export`)).json();
    expect(person.calls_and_notes.some((a: { body: string }) => a.body.includes('Baner'))).toBe(true);
    expect((await call(app, member, 'POST', `/api/privacy/contacts/${contactId}/erase`, { confirmName: 'Privacy Person' })).statusCode).toBe(403);
    expect((await call(app, owner, 'POST', `/api/privacy/contacts/${contactId}/erase`, { confirmName: 'someone else' })).statusCode).toBe(400);
    expect((await call(app, owner, 'POST', `/api/privacy/contacts/${contactId}/erase`, { confirmName: 'privacy person' })).statusCode).toBe(200);
    const after = (await call(app, owner, 'GET', `/api/leads/${lead.id}`)).json();
    expect(after.lead.name).toMatch(/^Erased person C-/);
    expect(after.lead.email).toBeNull();
    expect(after.activities.every((a: { body: string }) => !a.body.includes('Baner'))).toBe(true);

    // The audit log has the settings change and the erasure.
    await call(app, owner, 'POST', '/api/teams', { name: 'Audit team', members: [] });
    const log = (await call(app, owner, 'GET', '/api/audit?kind=changes')).json().entries.map((e: { action: string }) => e.action);
    expect(log).toEqual(expect.arrayContaining(['teams.post', 'privacy.post']));
    const signins = (await call(app, owner, 'GET', '/api/audit?kind=signins')).json().entries;
    expect(signins.length).toBeGreaterThan(0);
    // A deletion says what was deleted and by what name, never an address inside the app.
    expect((await call(app, owner, 'DELETE', `/api/leads/${lead.id}`)).statusCode).toBeLessThan(300);
    const gone = (await call(app, owner, 'GET', '/api/audit?kind=deletions')).json().entries;
    expect(gone[0]).toMatchObject({ action: 'leads.delete', target: expect.stringMatching(/^Erased person/) });
    expect(gone.some((e: { target: string | null }) => e.target?.startsWith('/api/'))).toBe(false);
  });
});

describe('notification channels', () => {
  it('each category has bell, push and e-mail settings with sensible defaults, and a device can subscribe to push', async () => {
    const { owner } = await firmWithMember(app, 'designer');
    const s = (await call(app, owner, 'GET', '/api/notifications/settings')).json();
    expect(s.settings.assignments).toEqual({ bell: true, push: true, email: true, whatsapp: true });
    expect(s.settings.moves).toEqual({ bell: true, push: true, email: false, whatsapp: false });
    const put = (await call(app, owner, 'PUT', '/api/notifications/settings', { 'moves:push': false, 'comments:email': true })).json();
    expect(put.settings.moves.push).toBe(false);
    expect(put.settings.comments.email).toBe(true);
    const sub = await call(app, owner, 'POST', '/api/push/subscribe', { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: 'BKey', auth: 'auth' } });
    expect(sub.statusCode).toBe(200);
  });
});
