import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { normalizePhone } from '../src/lib/phone.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

describe('phone numbers', () => {
  it('normalizes Indian numbers', () => {
    expect(normalizePhone('98765 43210')).toBe('+919876543210');
    expect(normalizePhone('+91-98765-43210')).toBe('+919876543210');
    expect(normalizePhone('09876543210')).toBe('+919876543210');
    expect(normalizePhone('919876543210')).toBe('+919876543210');
    expect(normalizePhone('020 2612 3456')).toBe('+912026123456');
    expect(normalizePhone('+1 415 555 0100')).toBe('+14155550100');
    expect(normalizePhone('12345')).toBeNull();
    expect(normalizePhone('5876543210')).toBeNull();
  });
});

describe('leads', () => {
  let owner: Client;
  let sales: Client;
  let ownerLeadId: string;

  it('creates leads with a firm-wide number and a timeline entry', async () => {
    ({ owner, member: sales } = await firmWithMember(app, 'sales'));
    const res = await call(app, owner, 'POST', '/api/leads', {
      name: 'Rohan Mehta',
      phone: '98765 43210',
      source: 'instagram',
      configuration: '3bhk',
      budget: '20_35l',
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().lead).toMatchObject({ number: 1, phone: '+919876543210', status: 'new', priority: 'warm' });
    ownerLeadId = res.json().lead.id;

    const detail = await call(app, owner, 'GET', `/api/leads/${ownerLeadId}`);
    expect(detail.json().activities[0]).toMatchObject({ type: 'created', body: 'Added from Instagram' });
  });

  it('flags duplicates by phone and allows saving anyway', async () => {
    const dup = await call(app, sales, 'POST', '/api/leads', { name: 'R. Mehta', phone: '+91 98765 43210', source: 'referral' });
    expect(dup.statusCode).toBe(409);
    // Sales cannot open the owner's lead, so the name is hidden.
    expect(dup.json().duplicates[0]).toMatchObject({ number: 1, name: null, canOpen: false });
    const forced = await call(app, sales, 'POST', '/api/leads', { name: 'R. Mehta', phone: '9876543210', source: 'referral', allowDuplicate: true });
    expect(forced.statusCode).toBe(201);
    expect(forced.json().lead.number).toBe(2);
  });

  it('limits Sales to their own leads', async () => {
    const list = await call(app, sales, 'GET', '/api/leads');
    expect(list.json().total).toBe(1);
    expect((await call(app, sales, 'GET', `/api/leads/${ownerLeadId}`)).statusCode).toBe(404);
    expect((await call(app, sales, 'PATCH', `/api/leads/${ownerLeadId}`, { name: 'x' })).statusCode).toBe(404);
    expect((await call(app, owner, 'GET', '/api/leads')).json().total).toBe(2);
  });

  it('requires a reason to mark a lead unqualified and logs status changes', async () => {
    const noReason = await call(app, owner, 'PATCH', `/api/leads/${ownerLeadId}`, { status: 'unqualified' });
    expect(noReason.statusCode).toBe(400);
    const ok = await call(app, owner, 'PATCH', `/api/leads/${ownerLeadId}`, { status: 'unqualified', unqualifiedReason: 'budget' });
    expect(ok.statusCode).toBe(200);
    const detail = (await call(app, owner, 'GET', `/api/leads/${ownerLeadId}`)).json();
    expect(detail.activities[0].body).toBe('Moved from New to Lost (Budget too low)');
  });

  it('keeps what was typed about why in the history', async () => {
    const made = (await call(app, owner, 'POST', '/api/leads', { name: 'Why Test', phone: '9800012321', source: 'walk_in' })).json().lead;
    const ok = await call(app, owner, 'PATCH', `/api/leads/${made.id}`, { status: 'not_now', reengageOn: '2099-03-01', closeNote: 'Possession later' });
    expect(ok.statusCode).toBe(200);
    const detail = (await call(app, owner, 'GET', `/api/leads/${made.id}`)).json();
    expect(detail.activities[0].body).toBe('Moved from New to Not now until 1 Mar 2099. Possession later');
  });

  it('searches by name, phone digits and lead number, and filters open leads', async () => {
    const byPhone = await call(app, owner, 'GET', '/api/leads?q=43210');
    expect(byPhone.json().total).toBe(2);
    expect((await call(app, owner, 'GET', '/api/leads?q=L-2')).json().leads[0].number).toBe(2);
    expect((await call(app, owner, 'GET', '/api/leads?status=open')).json().total).toBe(1);
  });

  it('rejects bad input and non-member owners', async () => {
    expect((await call(app, owner, 'POST', '/api/leads', { name: 'X', phone: '123', source: 'website' })).statusCode).toBe(400);
    expect((await call(app, owner, 'POST', '/api/leads', { name: 'X', phone: '9123456780', source: 'website', ownerId: 'nobody' })).statusCode).toBe(400);
  });

  it('requires a lead source', async () => {
    const res = await call(app, owner, 'POST', '/api/leads', { name: 'No Source', phone: '9000000001' });
    expect(res.statusCode).toBe(400);
  });

  it('moves a new lead along when a call is logged and sets the next follow-up', async () => {
    const created = await call(app, owner, 'POST', '/api/leads', { name: 'Call Me', phone: '9000000002', source: 'website' });
    const id = created.json().lead.id;
    const when = new Date(Date.now() + 86_400_000).toISOString();
    const noAnswer = await call(app, owner, 'POST', `/api/leads/${id}/activities`, { type: 'call', outcome: 'no_answer', nextFollowUpAt: when });
    expect(noAnswer.json().status).toBe('attempting');
    const connected = await call(app, owner, 'POST', `/api/leads/${id}/activities`, { type: 'call', outcome: 'connected', body: 'Wants 3 BHK quote' });
    expect(connected.json().status).toBe('contacted');
    const detail = (await call(app, owner, 'GET', `/api/leads/${id}`)).json();
    expect(detail.lead.nextFollowUpAt).toBe(when);
    expect(detail.activities.map((a: { body: string }) => a.body)).toContain('Spoke: Wants 3 BHK quote');
    expect((await call(app, owner, 'POST', `/api/leads/${id}/activities`, { type: 'call' })).statusCode).toBe(400);
  });

  it('only lets roles with delete permission delete', async () => {
    const mine = (await call(app, sales, 'GET', '/api/leads')).json().leads[0].id;
    expect((await call(app, sales, 'DELETE', `/api/leads/${mine}`)).statusCode).toBe(403);
    expect((await call(app, owner, 'DELETE', `/api/leads/${mine}`)).statusCode).toBe(204);
  });
});

describe('phone numbers with +91 landlines', () => {
  it('accepts a +91 landline it produced itself', () => {
    expect(normalizePhone('+912025671234')).toBe('+912025671234');
  });
});
