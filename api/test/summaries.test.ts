import { sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { db, pool } from '../src/db/client.js';
import { env } from '../src/env.js';
import { withoutContacts } from '../src/lib/ai.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
let owner: Client;
let member: Client;
const saved = { ...env };
let asked: string[] = [];
let reply: unknown;
const good = {
  summary: 'The client wants a modular kitchen and is waiting for a quotation.',
  steps: [
    { title: 'Send the kitchen quotation', why: 'They asked for it by Friday.', dueInDays: 2 },
    { title: 'Share finish samples', why: 'They want to see white laminates.', dueInDays: null },
  ],
};

beforeAll(async () => {
  app = await freshApp();
  ({ owner, member } = (await firmWithMember(app, 'accounts')) as { owner: Client; member: Client });
});
beforeEach(() => {
  asked = [];
  reply = good;
  Object.assign(env, { DEEPSEEK_API_KEY: 'k' });
  const real = globalThis.fetch;
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    if (!String(url).includes('api.deepseek.com')) return real(url, init);
    asked.push(JSON.parse(String(init.body)).messages[1].content);
    return new Response(JSON.stringify({ choices: [{ message: { content: typeof reply === 'string' ? reply : JSON.stringify(reply) } }] }));
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  Object.assign(env, saved);
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

let n = 0;
const makeLead = async () => (await call(app, owner, 'POST', '/api/leads', { name: 'Neha Gupta', phone: `98765${String(43000 + n++)}`, source: 'referral', city: 'Pune' })).json().lead as { id: string };
const note = (id: string, body: string, type = 'note') => call(app, owner, 'POST', `/api/leads/${id}/activities`, { type, body, ...(type === 'call' ? { outcome: 'connected' } : {}) });
const read = async (q: string, who = owner) => (await call(app, who, 'GET', `/api/ai/summary?${q}`)).json();

describe('Summary of a record’s notes', () => {
  it('takes phone numbers and e-mail addresses out, and leaves amounts, sizes and dates', () => {
    expect(withoutContacts('Call +91 98200 11111 or 9820011111, 098200-11111, neha.g@example.co.in')).toBe('Call [phone] or [phone], [phone], [e-mail]');
    const plain = 'Budget 8,50,000 to 1250000, hall 16 x 12.5 ft, on 2026-12-24, GST 18%';
    expect(withoutContacts(plain)).toBe(plain);
  });

  it('asks for more notes first, and does not call the AI', async () => {
    const l = await makeLead();
    expect(await read(`leadId=${l.id}`)).toMatchObject({ enabled: true, enough: false, summary: null });
    const res = await call(app, owner, 'POST', '/api/ai/summary', { leadId: l.id });
    expect(res.statusCode).toBe(400);
    // A visit that was only planned is not something to summarise.
    await call(app, owner, 'POST', '/api/site-visits', { leadId: l.id, scheduledAt: new Date().toISOString() });
    expect(await read(`leadId=${l.id}`)).toMatchObject({ enough: false });
    expect(asked).toHaveLength(0);
  });

  it('summarises a lead from its calls and visit notes, keeps it, and says when new notes came in', async () => {
    const l = await makeLead();
    await note(l.id, 'Wants a white modular kitchen, budget 8 lakh. Husband is on 98200 22222.', 'call');
    const v = (await call(app, owner, 'POST', '/api/site-visits', { leadId: l.id, scheduledAt: new Date().toISOString() })).json().visit;
    await call(app, owner, 'POST', `/api/site-visits/${v.id}/notes`, { body: 'Seepage on the sink wall.' });
    const made = await call(app, owner, 'POST', '/api/ai/summary', { leadId: l.id });
    expect(made.statusCode).toBe(200);
    expect(made.json().summary).toMatchObject({ summary: good.summary, byName: 'Asha Rao', newNotes: 0, changed: false });
    expect(asked[0]).toContain('call, connected] Spoke: Wants a white modular kitchen');
    expect(asked[0]).toContain('[phone]');
    expect(asked[0]).not.toContain('98200 22222');
    // Once: the visit's note is also on the lead's timeline.
    expect(asked[0]!.split('Seepage on the sink wall').length).toBe(2);
    const again = await read(`leadId=${l.id}`);
    expect(again.summary.id).toBe(made.json().summary.id);
    expect(asked).toHaveLength(1);
    await note(l.id, 'They now want the utility done too.');
    expect((await read(`leadId=${l.id}`)).summary).toMatchObject({ newNotes: 1 });
  });

  it('says a summary is out of date once a site visit it was written before has passed', async () => {
    const l = await makeLead();
    await note(l.id, 'Wants a white modular kitchen, budget 8 lakh, visit to be planned.', 'call');
    await call(app, owner, 'POST', '/api/site-visits', { leadId: l.id, scheduledAt: new Date(Date.now() + 2000).toISOString() });
    const made = await call(app, owner, 'POST', '/api/ai/summary', { leadId: l.id });
    expect(made.json().summary).toMatchObject({ outdated: false });
    await new Promise((done) => setTimeout(done, 2100));
    expect((await read(`leadId=${l.id}`)).summary).toMatchObject({ outdated: true });
  });

  it('makes one task for a step however often it is pressed, and nothing before that', async () => {
    const l = await makeLead();
    await note(l.id, 'Wants a white modular kitchen and a quotation by Friday.');
    const s = (await call(app, owner, 'POST', '/api/ai/summary', { leadId: l.id })).json().summary;
    const tasks = async () => (await call(app, owner, 'GET', `/api/tasks?leadId=${l.id}`)).json().tasks as Array<{ id: string; title: string; dueAt: string; assignedTo: string }>;
    expect(await tasks()).toHaveLength(0);
    const press = () => call(app, owner, 'POST', `/api/ai/summary/${s.id}/steps/${s.steps[0].id}`, { action: 'add' });
    await Promise.all([press(), press(), press()]);
    const after = await press();
    expect(after.json().summary.steps[0]).toMatchObject({ added: true, task: { status: 'open' } });
    const made = await tasks();
    expect(made).toHaveLength(1);
    expect(made[0]).toMatchObject({ title: 'Send the kitchen quotation' });
    expect(made[0]!.dueAt.slice(11, 16)).toBe('12:30');

    // Skipped steps go, and neither comes back when the summary is written again.
    await call(app, owner, 'POST', `/api/ai/summary/${s.id}/steps/${s.steps[1].id}`, { action: 'skip' });
    const again = (await call(app, owner, 'POST', '/api/ai/summary', { leadId: l.id })).json().summary;
    expect(again.steps.map((x: { title: string; added: boolean }) => [x.title, x.added])).toEqual([['Send the kitchen quotation', true]]);
    expect(asked.at(-1)).toContain('Already tasks, or turned down:\nSend the kitchen quotation\nShare finish samples');
  });

  it('keeps the old summary when the AI’s answer cannot be used', async () => {
    const l = await makeLead();
    await note(l.id, 'Wants a white modular kitchen and a quotation by Friday.');
    await call(app, owner, 'POST', '/api/ai/summary', { leadId: l.id });
    reply = 'Sorry, I cannot do that.';
    const res = await call(app, owner, 'POST', '/api/ai/summary', { leadId: l.id });
    expect(res.statusCode).toBe(502);
    expect((await read(`leadId=${l.id}`)).summary.summary).toBe(good.summary);
  });

  it('summarises deals and projects, and shows nobody notes they may not open', async () => {
    const l = await makeLead();
    await note(l.id, 'Private: the client is comparing us with two other designers.');
    const d = (await call(app, owner, 'POST', `/api/leads/${l.id}/convert`, {})).json().deal as { id: string };
    await call(app, owner, 'POST', `/api/deals/${d.id}/activities`, { body: 'Agreed on 45 days for the kitchen.' });
    expect((await call(app, owner, 'POST', '/api/ai/summary', { dealId: d.id })).statusCode).toBe(200);
    expect(asked[0]).toContain('two other designers');
    expect(asked[0]).toContain('Agreed on 45 days');
    const p = (await call(app, owner, 'POST', '/api/projects', { name: 'Gupta kitchen', clientName: 'Neha Gupta', dealId: d.id })).json().project as { id: string };
    await call(app, owner, 'POST', `/api/projects/${p.id}/reports`, { reportDate: '2026-12-20', workDone: 'Base cabinets fixed on the sink wall', manpower: [{ trade: 'Carpenter', count: 2 }], issues: 'Waiting for the hob cutout size' });
    expect((await call(app, owner, 'POST', '/api/ai/summary', { projectId: p.id })).statusCode).toBe(200);
    expect(asked[1]).toContain('Waiting for the hob cutout size');

    // Someone whose role cannot open leads neither sees that summary nor has those notes read for them.
    await db.execute(sql`update role set permissions = array['projects.view'], record_access = 'all' where key = 'accounts' and workspace_id = ${owner.workspaceId}`);
    expect((await read(`projectId=${p.id}`, member)).summary).toBeNull();
    expect((await call(app, member, 'GET', `/api/ai/summary?leadId=${l.id}`)).statusCode).toBe(403);
    await call(app, member, 'POST', '/api/ai/summary', { projectId: p.id });
    expect(asked.at(-1)).toContain('Base cabinets fixed');
    expect(asked.at(-1)).not.toContain('two other designers');
    const other = (await read(`projectId=${p.id}`)).summary;
    expect((await call(app, member, 'POST', `/api/ai/summary/${other.id}/steps/${other.steps[0].id}`, { action: 'skip' })).statusCode).toBe(404);
  });

  it('is erased with the person', async () => {
    const l = await makeLead();
    await note(l.id, 'Wants a white modular kitchen and a quotation by Friday.');
    await call(app, owner, 'POST', '/api/ai/summary', { leadId: l.id });
    const { lead } = (await call(app, owner, 'GET', `/api/leads/${l.id}`)).json();
    expect(lead.contactId).toBeTruthy();
    await call(app, owner, 'POST', `/api/privacy/contacts/${lead.contactId}/erase`, { confirmName: 'Neha Gupta' });
    expect((await db.execute(sql`select 1 from record_summary where lead_id = ${l.id}`)).rows).toHaveLength(0);
  });
});
