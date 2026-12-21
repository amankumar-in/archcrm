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

describe('setup templates, export and import', () => {
  let owner: Client;
  let other: Client;

  it('adds an industry setup once, alongside what the firm has', async () => {
    ({ owner } = await firmWithMember(app, 'designer'));
    const list = (await call(app, owner, 'GET', '/api/setup/templates')).json().templates.map((t: { key: string }) => t.key);
    expect(list).toEqual(expect.arrayContaining(['architecture', 'design_build', 'modular', 'interior_design']));
    const first = (await call(app, owner, 'POST', '/api/setup/templates/architecture/apply', {})).json().added;
    expect(first).toMatchObject({ pipelines: 1, fields: 5, checklists: 1, messages: 1 });
    expect((await call(app, owner, 'POST', '/api/setup/templates/architecture/apply', {})).json().added).toMatchObject({ pipelines: 0, fields: 0, checklists: 0, messages: 0 });
    const pipes = (await call(app, owner, 'GET', '/api/pipelines')).json().pipelines.map((p: { name: string }) => p.name);
    expect(pipes).toEqual(['Residential', 'Commercial', 'Architecture']);
    // A sequence step that names a ready-made message is linked to it.
    await call(app, owner, 'POST', '/api/setup/templates/interior_design/apply', {});
    const seq = (await call(app, owner, 'GET', '/api/sequences')).json().sequences.find((s: { name: string }) => s.name === 'New enquiry: first week');
    expect(seq.steps[0]).toMatchObject({ kind: 'whatsapp', templateId: 'starter-first-reply' });
  });

  it('exports the setup and imports it into another firm', async () => {
    const res = await call(app, owner, 'GET', '/api/setup/export');
    expect(res.headers['content-disposition']).toContain('archcrm-setup-');
    const file = JSON.parse(res.body);
    expect(file.version).toBe(1);
    ({ owner: other } = await firmWithMember(app, 'sales'));
    expect((await call(app, other, 'POST', '/api/setup/import', { setup: { version: 2 } })).statusCode).toBe(400);
    const added = (await call(app, other, 'POST', '/api/setup/import', { setup: file })).json().added;
    expect(added).toMatchObject({ pipelines: 1, checklists: 2 });
    const fields = (await call(app, other, 'GET', '/api/custom-fields?object=lead')).json().fields.map((f: { key: string }) => f.key);
    expect(fields).toEqual(expect.arrayContaining(['plot_area_gaj', 'style_preference']));
  });
});
