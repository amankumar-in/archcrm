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

describe('tasks', () => {
  let owner: Client;
  let sales: Client;
  let salesUserId: string;

  it('creates tasks for yourself or a teammate, linked to a lead', async () => {
    ({ owner, member: sales } = await firmWithMember(app, 'sales'));
    const members = (await call(app, owner, 'GET', '/api/members')).json().members as Array<{ userId: string; roleKey: string }>;
    salesUserId = members.find((m) => m.roleKey === 'sales')!.userId;
    const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Sneha Patil', phone: '9822334455', source: 'facebook' })).json().lead;
    const overdue = new Date(Date.now() - 3600_000).toISOString();
    const res = await call(app, owner, 'POST', '/api/tasks', { title: 'Send revised quotation', dueAt: overdue, leadId: l.id, assignedTo: salesUserId, priority: 'high' });
    expect(res.statusCode).toBe(201);
    await call(app, owner, 'POST', '/api/tasks', { title: 'Order samples' });
    const salesView = (await call(app, sales, 'GET', '/api/tasks?view=open')).json();
    expect(salesView.tasks).toHaveLength(1);
    expect(salesView.tasks[0]).toMatchObject({ title: 'Send revised quotation', leadName: 'Sneha Patil', priority: 'high' });
    expect(salesView.counts.overdue).toBe(1);
    expect((await call(app, owner, 'GET', `/api/tasks?leadId=${l.id}`)).json().tasks).toHaveLength(1);
  });

  it('marks done and reopens', async () => {
    const t = (await call(app, sales, 'GET', '/api/tasks?view=overdue')).json().tasks[0];
    const done = await call(app, sales, 'PATCH', `/api/tasks/${t.id}`, { status: 'done' });
    expect(done.json().task.completedAt).not.toBeNull();
    expect((await call(app, sales, 'GET', '/api/tasks?view=done')).json().tasks).toHaveLength(1);
    const reopened = await call(app, sales, 'PATCH', `/api/tasks/${t.id}`, { status: 'open' });
    expect(reopened.json().task.completedAt).toBeNull();
  });

  it('keeps other people’s tasks private for own-records roles', async () => {
    const mine = (await call(app, owner, 'GET', '/api/tasks?view=open&assigned=me')).json().tasks;
    const ownerTask = mine.find((t: { title: string }) => t.title === 'Order samples');
    expect((await call(app, sales, 'PATCH', `/api/tasks/${ownerTask.id}`, { title: 'x' })).statusCode).toBe(404);
    expect((await call(app, owner, 'POST', '/api/tasks', { title: 'Bad link', leadId: '00000000-0000-4000-8000-000000000000' })).statusCode).toBe(400);
  });
});

describe('bulk Create tasks', () => {
  it('makes one task per selected lead or contact, each linked to its record', async () => {
    const { owner: o } = await firmWithMember(app, 'admin');
    const l1 = (await call(app, o, 'POST', '/api/leads', { name: 'Bulk One', phone: '9822334401', source: 'facebook' })).json().lead;
    const l2 = (await call(app, o, 'POST', '/api/leads', { name: 'Bulk Two', phone: '9822334402', source: 'facebook' })).json().lead;
    const c1 = (await call(app, o, 'POST', '/api/contacts', { name: 'Bulk Contact', phone: '9822334403', type: 'client' })).json().contact;
    const due = new Date(Date.now() + 86_400_000).toISOString();
    const res = await call(app, o, 'POST', '/api/tasks/bulk', { title: 'Call back', dueAt: due, targets: [{ leadId: l1.id }, { leadId: l2.id }, { contactId: c1.id }] });
    expect(res.statusCode).toBe(201);
    expect(res.json().created).toBe(3);
    const forLead = (await call(app, o, 'GET', `/api/tasks?leadId=${l1.id}`)).json().tasks;
    expect(forLead.map((t: { title: string }) => t.title)).toEqual(['Call back']);
    const forContact = (await call(app, o, 'GET', `/api/tasks?contactId=${c1.id}`)).json().tasks;
    expect(forContact).toHaveLength(1);
    // A task on a lead also shows on that lead's contact.
    const leadContact = (await call(app, o, 'GET', `/api/leads/${l1.id}`)).json().lead.contactId;
    expect(leadContact).toBeTruthy();
    const viaLead = (await call(app, o, 'GET', `/api/tasks?contactId=${leadContact}`)).json().tasks;
    expect(viaLead.map((t: { title: string }) => t.title)).toContain('Call back');
    const numbers = (await call(app, o, 'GET', '/api/tasks?view=open')).json().tasks.map((t: { number: number }) => t.number);
    expect(new Set(numbers).size).toBe(numbers.length);
  });

  it("refuses a record from another firm", async () => {
    const { owner: a } = await firmWithMember(app, 'accounts');
    const { owner: b } = await firmWithMember(app, 'site_supervisor');
    const other = (await call(app, b, 'POST', '/api/leads', { name: 'Not yours', phone: '9822334404', source: 'facebook' })).json().lead;
    expect((await call(app, a, 'POST', '/api/tasks/bulk', { title: 'x', targets: [{ leadId: other.id }] })).statusCode).toBe(400);
  });
});

describe('server clock running fast', () => {
  it('stores corrected times and keeps today and overdue right', async () => {
    const { setClockOffset } = await import('../src/lib/clock.js');
    const { owner } = await firmWithMember(app, 'designer');
    // Pretend the server clock is 5½ hours fast: the corrected clock subtracts it.
    setClockOffset(-330 * 60 * 1000);
    try {
      const realNow = Date.now() - 330 * 60 * 1000;
      const lead = (await call(app, owner, 'POST', '/api/leads', { name: 'Clock Test', phone: '9000011111', source: 'website' })).json().lead;
      expect(Math.abs(new Date(lead.createdAt).getTime() - realNow)).toBeLessThan(60_000);
      const inTwoHours = new Date(realNow + 2 * 3600_000).toISOString();
      await call(app, owner, 'POST', '/api/tasks', { title: 'Later today', dueAt: inTwoHours });
      const overdue = (await call(app, owner, 'GET', '/api/tasks?view=overdue')).json().tasks;
      expect(overdue.find((t: { title: string }) => t.title === 'Later today')).toBeUndefined();
    } finally {
      setClockOffset(0);
    }
  });
});
