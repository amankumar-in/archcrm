import { eq, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { db, pool } from '../src/db/client.js';
import { membership, whatsappAccount, workspace } from '../src/db/schema/index.js';
import { setMetaFetch } from '../src/lib/meta.js';
import { encrypt } from '../src/lib/secrets.js';
import { forgetTeamTemplates } from '../src/lib/team-whatsapp.js';
import { receiveWhatsApp } from '../src/lib/whatsapp.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
let owner: Client;
let member: Client;
let memberId: string;
interface Sent { to: string; type: string; text?: { body: string }; template?: { name: string; components: Array<{ type: string; sub_type?: string; index?: string; parameters: Array<{ text: string }> }> } }
let sent: Sent[];
let created: Array<{ url: string; body: { category: string; components: Array<{ type: string; text?: string }> } }>;
let template: { status: string; category: string; rejected_reason?: string } | null;
let refuse: boolean;
const PN = '771';
const PHONE = '+919830030001';

beforeAll(async () => {
  app = await freshApp();
  ({ owner, member } = await firmWithMember(app, 'sales'));
  memberId = ((await db.execute(sql`select id from "user" where email = 'sales@example.com'`)).rows[0] as { id: string }).id;
  template = null;
  refuse = false;
  created = [];
  setMetaFetch(async (input, init) => {
    const url = String(input);
    const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status });
    if (url.includes('message_templates?name=')) return json({ data: template ? [{ id: '99', name: 'archcrm_team_update', language: 'en', ...template }] : [] });
    if (init?.method === 'POST' && (url.endsWith('/message_templates') || url.endsWith('/99'))) {
      created.push({ url, body: JSON.parse(String(init.body)) });
      template = { status: 'PENDING', category: 'UTILITY' };
      return json({ id: '99', status: 'PENDING', category: 'UTILITY' });
    }
    if (url.includes(`/${PN}/messages`)) {
      if (refuse) return json({ error: { code: 131026, message: 'no' } }, 400);
      sent.push(JSON.parse(String(init?.body)));
      return json({ messages: [{ id: `wamid.${sent.length}` }] });
    }
    return json({ error: { message: `unexpected ${url}` } }, 400);
  });
});
beforeEach(() => {
  sent = [];
});
afterAll(async () => {
  setMetaFetch((i, init) => fetch(i, init));
  await app?.close();
  await pool.end();
});

const team = (method: 'GET' | 'PUT' = 'GET', body?: object, as = owner) => call(app, as, method, '/api/team-whatsapp', body);
const mine = (body: object) => call(app, member, 'PUT', '/api/notifications/settings', body);
const give = async (name: string, phone: string) => call(app, owner, 'POST', '/api/leads', { name, phone, source: 'website', ownerId: memberId, allowDuplicate: true });
const inbound = (from: string, body: string) => receiveWhatsApp({ metadata: { phone_number_id: PN }, contacts: [], messages: [{ from: from.slice(1), type: 'text', text: { body } }] });
const leads = async () => Number(((await db.execute(sql`select count(*)::int as n from lead`)).rows[0] as { n: number }).n);

describe('WhatsApp notifications to the team', () => {
  it('goes from not connected to approved and on', async () => {
    expect((await team('GET', undefined, member)).statusCode).toBe(403);
    expect((await team()).json()).toMatchObject({ connected: false, on: false, template: null });
    expect((await team('PUT', { on: true })).statusCode).toBe(400);
    await db.insert(whatsappAccount).values({ workspaceId: owner.workspaceId!, phoneNumberId: PN, wabaId: '772', tokenEnc: encrypt('t') } as typeof whatsappAccount.$inferInsert);
    expect((await team()).json()).toMatchObject({ connected: true, template: { state: 'none' } });
    expect((await call(app, owner, 'POST', '/api/team-whatsapp/template')).json().template.state).toBe('waiting');
    expect(created).toHaveLength(1);
    const body = created[0]!.body.components[0]!.text!;
    // WhatsApp refuses a message that starts or ends with a blank.
    expect(body).not.toMatch(/^\{\{|\}\}$/);
    expect(created[0]!.body.category).toBe('UTILITY');
    expect((await team('PUT', { on: true })).statusCode).toBe(400);
    // Refused: asking again changes the same message instead of making a second.
    template = { status: 'REJECTED', category: 'UTILITY', rejected_reason: 'INVALID_FORMAT' };
    expect((await team()).json().template).toMatchObject({ state: 'refused', reason: expect.stringContaining('laid out') });
    await call(app, owner, 'POST', '/api/team-whatsapp/template');
    expect(created[1]!.url).toMatch(/\/99$/);
    template = { status: 'APPROVED', category: 'UTILITY' };
    expect((await team('PUT', { on: true })).json()).toMatchObject({ on: true, people: 0, team: 2 });
  });

  it('sends nothing until the person turns it on with their number', async () => {
    await give('Quiet', '9830040001');
    await new Promise((r) => setTimeout(r, 150));
    expect(sent).toEqual([]);
    expect((await mine({ whatsapp: true })).statusCode).toBe(400);
    expect((await mine({ whatsapp: true, alertPhone: '12' })).statusCode).toBe(400);
    const s = (await mine({ whatsapp: true, alertPhone: '98300 30001' })).json();
    expect(s).toMatchObject({ whatsapp: { on: true, phone: PHONE }, channels: { whatsapp: true } });
    expect(s.settings.assignments.whatsapp).toBe(true);
    expect(s.settings.comments.whatsapp).toBe(false);
  });

  it('tells the person what happened, with a link to the record', async () => {
    const l = (await give('Rohan\n  Mehta', '9830040002')).json().lead;
    await expect.poll(() => sent.length).toBe(1);
    expect(sent[0]!.to.replace('+', '')).toBe(PHONE.slice(1));
    const [body, button] = sent[0]!.template!.components;
    expect(body!.parameters.map((p) => p.text).join('|')).not.toMatch(/[\n\t]| {2}/);
    expect(body!.parameters[0]!.text).toBe('Member');
    expect(body!.parameters[1]!.text).toContain('Rohan Mehta');
    expect(button).toMatchObject({ type: 'button', sub_type: 'url', index: '0', parameters: [{ text: `app/leads/${l.id}` }] });
  });

  it('obeys the choice for each kind, and the firm’s switch', async () => {
    await mine({ 'assignments:whatsapp': false, 'enquiries:whatsapp': false });
    await give('Off', '9830040003');
    await mine({ 'assignments:whatsapp': true, 'enquiries:whatsapp': true });
    await team('PUT', { on: false });
    await give('Firm off', '9830040004');
    await new Promise((r) => setTimeout(r, 150));
    expect(sent).toEqual([]);
    await team('PUT', { on: true });
  });

  it('keeps working when a send fails, and says so in settings until one goes through', async () => {
    refuse = true;
    expect((await give('Fails', '9830040005')).statusCode).toBe(201);
    await expect.poll(async () => (await team()).json().problem).toContain('not on WhatsApp');
    refuse = false;
    await give('Works', '9830040006');
    await expect.poll(async () => (await team()).json().problem).toBeNull();
  });

  it('does not turn a team member’s reply into a lead, and STOP turns theirs off', async () => {
    const before = await leads();
    await inbound(PHONE, 'ok thanks');
    await inbound(PHONE, 'who is this?');
    expect(await leads()).toBe(before);
    // One short answer, not one for every message.
    expect(sent.map((s) => s.text?.body)).toEqual([expect.stringContaining('only sends you ArchCRM notifications')]);
    await inbound(PHONE, 'STOP');
    expect(sent[1]!.text!.body).toContain('are off');
    expect((await call(app, member, 'GET', '/api/notifications/settings')).json().whatsapp).toEqual({ on: false, phone: PHONE });
    expect(await leads()).toBe(before);
    await inbound('+919830099999', 'I need an interior designer');
    expect(await leads()).toBe(before + 1);
    await inbound(PHONE, 'START');
    expect((await call(app, member, 'GET', '/api/notifications/settings')).json().whatsapp.on).toBe(true);
  });

  it('sends a test, and nothing to someone who has left', async () => {
    expect((await call(app, member, 'POST', '/api/notifications/whatsapp-test')).json()).toEqual({ ok: true, phone: PHONE });
    expect(sent).toHaveLength(1);
    await db.update(membership).set({ status: 'deactivated' }).where(eq(membership.userId, memberId));
    const { notify } = await import('../src/lib/notify.js');
    await notify([memberId], { workspaceId: owner.workspaceId!, actorId: null, kind: 'assigned', action: 'x', recordType: 'lead', recordLabel: 'x', link: '/app' });
    await new Promise((r) => setTimeout(r, 150));
    expect(sent).toHaveLength(1);
    forgetTeamTemplates();
    expect((await db.select({ s: workspace.teamWhatsapp }).from(workspace).where(eq(workspace.id, owner.workspaceId!)))[0]!.s.on).toBe(true);
  });
});
