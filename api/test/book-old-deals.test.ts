import { readFileSync } from 'node:fs';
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

describe('Deals whose project started earlier (click-through review [21])', () => {
  it('the repair moves an open deal with a project to Won and notes why', async () => {
    const { owner } = await firmWithMember(app, 'sales');
    const lead = (await call(app, owner, 'POST', '/api/leads', { name: 'Old Booking', phone: '9822211177', source: 'walk_in' })).json();
    const dealId = (await call(app, owner, 'POST', `/api/leads/${lead.lead?.id ?? lead.id}/convert`, { value: 500000 })).json().deal.id;
    await call(app, owner, 'POST', '/api/projects', { dealId, withStages: false });
    // As it was before starting a project booked the deal: put the deal back in an open stage.
    const before = (await call(app, owner, 'GET', `/api/deals/${dealId}`)).json();
    const open = before.pipeline.stages.find((s: { kind: string }) => s.kind === 'open');
    await pool.query('update deal set stage_id = $1, closed_at = null where id = $2', [open.id, dealId]);

    await pool.query(readFileSync(new URL('../drizzle/0118_book_deals_with_projects.sql', import.meta.url), 'utf8'));
    const after = (await call(app, owner, 'GET', `/api/deals/${dealId}`)).json();
    expect(after.pipeline.stages.find((s: { id: string }) => s.id === after.deal.stageId).kind).toBe('won');
    const notes = await pool.query("select body from deal_activity where deal_id = $1 and body like '%had already started%'", [dealId]);
    expect(notes.rowCount).toBe(1);
    // Running it again changes nothing.
    await pool.query(readFileSync(new URL('../drizzle/0118_book_deals_with_projects.sql', import.meta.url), 'utf8'));
    expect((await pool.query("select 1 from deal_activity where deal_id = $1 and body like '%had already started%'", [dealId])).rowCount).toBe(1);
  });
});
