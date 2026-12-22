// What a firm is asked at sign-up decides its choices, pipeline, stages and quotation; and Home's first steps tick from work.
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/client.js';
import { matchBudget, matchService } from '../src/lib/capture.js';
import { stageTriggers, scheduleFromTerms, jobTemplates } from '../src/routes/projects.js';
import { kindOf } from '../src/modules/firm-kinds.js';
import { call, freshApp, signUp, type Client } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

let n = 0;
async function firm(firmType: string) {
  const c: Client = await signUp(app, 'Arjun', `firm-kind-${firmType}-${++n}@example.com`);
  c.workspaceId = (await call(app, c, 'POST', '/api/workspaces', { name: `${firmType} firm`, firmType })).json().workspace.id;
  return c;
}
const keys = (list: Array<{ key: string }>) => list.map((x) => x.key);
const names = (list: Array<{ name: string }>) => list.map((x) => x.name);

describe('kind of firm', () => {
  it('gives an architect building words, a design pipeline, plot fields and a plot survey', async () => {
    const a = await firm('architecture');
    const o = (await call(app, a, 'GET', '/api/leads/options')).json();
    expect(o.offered.services[0].key).toBe('architecture');
    expect(keys(o.offered.services)).not.toContain('modular_kitchen');
    expect(keys(o.offered.propertyStatuses)).toContain('vacant_plot');
    // Every choice stays readable, whatever is offered.
    expect(keys(o.services)).toContain('modular_kitchen');
    const pipes = (await call(app, a, 'GET', '/api/pipelines')).json().pipelines;
    expect(names(pipes)).toEqual(['Architecture']);
    expect(names(pipes[0].stages)).toEqual(expect.arrayContaining(['Site visit', 'Quotation sent']));
    expect((await call(app, a, 'GET', '/api/custom-fields?object=lead')).json().fields.map((f: { key: string }) => f.key)).toEqual(expect.arrayContaining(['plot_area', 'built_up_area']));
    expect(names((await call(app, a, 'GET', '/api/visit-checklists')).json().checklists)).toEqual(['Plot survey']);
  });

  it('keeps an interior studio as it was', async () => {
    const i = await firm('interior_design');
    const o = (await call(app, i, 'GET', '/api/leads/options')).json();
    expect(keys(o.offered.services)).toEqual(['full_home', 'modular_kitchen', 'wardrobes', 'renovation', 'architecture', 'turnkey', 'commercial', 'other']);
    expect(keys(o.offered.budgets)).toContain('a1cr');
    expect(names((await call(app, i, 'GET', '/api/pipelines')).json().pipelines)).toEqual(['Residential', 'Commercial']);
  });

  it('starts a design-build project with construction stages and an architect’s with design stages', async () => {
    for (const [type, stage] of [['design_build', 'Excavation and foundation'], ['architecture', 'Working drawings'], ['interior_design', 'False ceiling']] as const) {
      const c = await firm(type);
      const made = (await call(app, c, 'POST', '/api/projects', { name: 'House', clientName: 'Asha Rao' })).json().project;
      expect(names((await call(app, c, 'GET', `/api/projects/${made.id}`)).json().stages)).toContain(stage);
    }
  });

  it('every payment step a quotation starts with falls due at its own stage', () => {
    for (const [type, stages] of [['architecture', [null, 0, 2, 3, 4]], ['design_build', [null, 1, 2, 3, 5, 7]]] as const) {
      const rows = stageTriggers(scheduleFromTerms(kindOf(type).paymentTerms.join('\n')), jobTemplates[kindOf(type).job]!.stages.map((s) => s.name));
      expect(rows?.map((r) => r.stage)).toEqual(stages);
    }
  });

  it('reads an enquiry in the firm’s own terms', () => {
    expect(matchService('interior design for my house', 'architecture')).toBe('interior_design');
    expect(matchService('Need a house plan', 'architecture')).toBe('architecture');
    expect(matchService('build a house', 'design_build')).toBe('construction');
    expect(matchService('Interior design', 'interior_design')).toBe('full_home');
    expect(matchBudget('1.5 cr', 'architecture')).toBe('1_2cr');
    expect(matchBudget('1.5 cr', 'interior_design')).toBe('a1cr');
    expect(matchBudget('1.2 cr')).toBe('a1cr');
  });

  it('changing it on the first day swaps the ready parts; once there is work, only adds', async () => {
    const c = await firm('interior_design');
    await call(app, c, 'GET', '/api/pipelines');
    expect((await call(app, c, 'PATCH', '/api/workspace', { firmType: 'architecture' })).statusCode).toBe(200);
    expect(names((await call(app, c, 'GET', '/api/pipelines')).json().pipelines)).toEqual(['Architecture']);
    expect((await call(app, c, 'GET', '/api/custom-fields?object=lead')).json().fields.map((f: { key: string }) => f.key)).not.toContain('style_preference');
    const lead = await call(app, c, 'POST', '/api/leads', { name: 'Asha', phone: '9876500011', source: 'referral', service: 'landscape' });
    expect(lead.statusCode).toBe(201);
    await call(app, c, 'PATCH', '/api/workspace', { firmType: 'design_build' });
    expect(names((await call(app, c, 'GET', '/api/pipelines')).json().pipelines)).toEqual(['Architecture', 'Turnkey']);
    // A choice already on a lead is still offered.
    expect(keys((await call(app, c, 'GET', '/api/leads/options')).json().offered.services)).toContain('landscape');
  });
});

describe('first steps on Home', () => {
  it('ticks from real work and can be put away', async () => {
    const c = await firm('architecture');
    const steps = async () => (await call(app, c, 'GET', '/api/setup')).json();
    expect(await steps()).toMatchObject({ lead: null, toQuote: null, quotation: null, projects: [], empty: expect.arrayContaining(['leads', 'quotations', 'projects', 'reports', 'inbox']), team: false, bank: false, begun: false, hidden: false });
    const lead = (await call(app, c, 'POST', '/api/leads', { name: 'Asha', phone: '9876500012', source: 'referral', custom: { built_up_area: 2400 } })).json().lead;
    expect(await steps()).toMatchObject({ lead: { name: 'Asha' }, toQuote: lead.id });
    expect((await steps()).empty).not.toContain('leads');
    // One message with a client, and Inbox is itself again.
    await call(app, c, 'POST', `/api/leads/${lead.id}/activities`, { type: 'whatsapp', body: 'Hello' });
    expect((await steps()).empty).not.toContain('inbox');
    const q = (await call(app, c, 'POST', '/api/quotations', { leadId: lead.id })).json().quotation;
    expect(q.paymentTerms).toContain('concept design');
    expect(await steps()).toMatchObject({ toQuote: null, quotation: { id: q.id, name: 'Asha', sent: false, accepted: false } });
    await call(app, c, 'POST', '/api/projects', { name: 'House', clientName: 'Asha' });
    expect((await steps()).projects).toHaveLength(1);
    expect((await call(app, c, 'POST', '/api/setup/hide', {})).statusCode).toBe(204);
    expect((await steps()).hidden).toBe(true);
  });
});
