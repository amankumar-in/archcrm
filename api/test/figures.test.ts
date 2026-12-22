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

describe('one source of figures', () => {
  it('a project payment shows the same received and balance on the project, its contact, its deal and Reports', async () => {
    const { owner } = await firmWithMember(app, 'sales');
    const lead = (await call(app, owner, 'POST', '/api/leads', { name: 'Figures Client', phone: '9822211144', source: 'walk_in' })).json();
    const leadId = lead.lead?.id ?? lead.id;
    const conv = (await call(app, owner, 'POST', `/api/leads/${leadId}/convert`, { value: 423729 })).json();
    const dealId = conv.deal?.id;
    expect(dealId).toBeTruthy();
    const made = await call(app, owner, 'POST', '/api/projects', { dealId, withStages: false });
    expect([200, 201]).toContain(made.statusCode);
    const projectId = made.json().project.id;
    await call(app, owner, 'PATCH', `/api/projects/${projectId}`, { contractValue: 500000 });
    const pay = await call(app, owner, 'POST', `/api/projects/${projectId}/payments`, { amount: 120000, receivedOn: '2026-12-01', mode: 'upi' });
    expect(pay.statusCode).toBeLessThan(300);

    const f = (await call(app, owner, 'GET', `/api/figures?projects=${projectId}&deals=${dealId}`)).json();
    expect(f.projects[projectId].received).toBe(120000);
    expect(f.projects[projectId].balance).toBe(380000);
    expect(f.deals[dealId].received).toBe(120000);
    // Starting the project booked the deal.
    const deal = (await call(app, owner, 'GET', `/api/deals/${dealId}`)).json();
    expect(deal.figures.received).toBe(120000);
    expect(deal.pipeline.stages.find((s: { id: string }) => s.id === deal.deal.stageId).kind).toBe('won');
    // The project page and its contact read the same numbers.
    const page = (await call(app, owner, 'GET', `/api/projects/${projectId}`)).json();
    expect(page.received).toBe(120000);
    expect(page.figures.balance).toBe(380000);
    const contactId = deal.deal.contactId;
    if (contactId) {
      const c = (await call(app, owner, 'GET', `/api/contacts/${contactId}`)).json();
      expect(c.money.received).toBe(120000);
    }
  });
});

describe('one definition of each count', () => {
  it('a deleted lead leaves the list, Home and the Reports funnel together', async () => {
    const { owner } = await firmWithMember(app, 'designer');
    const a = (await call(app, owner, 'POST', '/api/leads', { name: 'Count One', phone: '9833300001', source: 'walk_in' })).json();
    const b = (await call(app, owner, 'POST', '/api/leads', { name: 'Count Two', phone: '9833300002', source: 'walk_in' })).json();
    const bId = b.lead?.id ?? b.id;
    void a;
    await call(app, owner, 'DELETE', `/api/leads/${bId}`);
    const list = (await call(app, owner, 'GET', '/api/leads?status=open')).json();
    const funnel = (await call(app, owner, 'GET', '/api/reports/funnel?from=2025-01-01&to=2030-12-31')).json();
    const listTotal = list.total ?? list.leads.length;
    expect(listTotal).toBe(1);
    expect(funnel.kpis.find((k: { key: string }) => k.key === 'leads').value).toBe(1);
  });
});
