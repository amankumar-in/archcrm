import { createHmac } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { db, pool } from '../src/db/client.js';
import { campaign, campaignRecipient, marketingChoice, whatsappAccount } from '../src/db/schema/index.js';
import { runCampaigns } from '../src/lib/campaigns.js';
import { setClockOffset } from '../src/lib/clock.js';
import { choiceIn } from '../src/lib/marketing-choice.js';
import { setMetaFetch } from '../src/lib/meta.js';
import { encrypt } from '../src/lib/secrets.js';
import { forgetWaLimits } from '../src/lib/whatsapp.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
let owner: Client;
let member: Client;
/** Messages WhatsApp was asked to send, and what it answers for a number. */
let sent: Array<{ to: string; type: string; text?: { body: string }; template?: { name: string; components: Array<{ type: string; parameters: Array<{ text?: string; image?: { id: string } }> }> }; biz_opaque_callback_data?: string }>;
let answers: Record<string, number>;
let tier: string;
let onSend: (() => Promise<void>) | null;
const PN = '551';

const TEMPLATE = { name: 'diwali_offer', language: 'en', status: 'APPROVED', category: 'MARKETING', components: [{ type: 'BODY', text: 'Hi {{1}}, homes in {{2}} get free design this month.' }, { type: 'FOOTER', text: 'Reply STOP to opt out' }, { type: 'BUTTONS', buttons: [{ type: 'QUICK_REPLY', text: 'Stop promotions' }] }] };
const params = [{ kind: 'field', value: 'first_name', fallback: 'there' }, { kind: 'field', value: 'city', fallback: 'your city' }];
const template = { name: 'diwali_offer', language: 'en', params };

beforeAll(async () => {
  app = await freshApp();
  ({ owner, member } = await firmWithMember(app, 'sales'));
  await db.insert(whatsappAccount).values({ workspaceId: owner.workspaceId!, phoneNumberId: PN, wabaId: '552', displayPhone: '+91 98200 00001', verifiedName: 'Rao', tokenEnc: encrypt('t') } as typeof whatsappAccount.$inferInsert);
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});
beforeEach(async () => {
  sent = [];
  answers = {};
  tier = 'TIER_2K';
  onSend = null;
  forgetWaLimits();
  await db.execute(sql`truncate campaign, campaign_recipient, marketing_choice, lead, contact, notification cascade`);
  setMetaFetch(async (input, init) => {
    const url = String(input);
    const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status });
    if (url.includes('/message_templates')) return json({ data: [TEMPLATE, { ...TEMPLATE, name: 'video_one', components: [{ type: 'HEADER', format: 'VIDEO' }, ...TEMPLATE.components] }, { ...TEMPLATE, name: 'waiting', status: 'PENDING' }] });
    if (url.includes('messaging_limit')) return json({ whatsapp_business_manager_messaging_limit: tier });
    if (url.includes(`/${PN}/messages`)) {
      const b = JSON.parse(String(init?.body));
      await onSend?.();
      const code = answers[b.to];
      if (code) return json({ error: { code, message: `refused ${code}` } }, 400);
      sent.push(b);
      return json({ messages: [{ id: `wamid.${b.to}.${sent.length}` }] });
    }
    return json({ error: { message: `unexpected ${url}` } }, 400);
  });
});
afterEach(() => {
  setClockOffset(0);
  setMetaFetch((i, init) => fetch(i, init));
});

const lead = async (name: string, phone: string, extra: object = {}, as = owner) => {
  const res = await call(app, as, 'POST', '/api/leads', { name, phone, source: 'website', allowDuplicate: true, ...extra });
  expect(res.statusCode, res.body).toBe(201);
  return res.json().lead as { id: string };
};
const make = async (audience: object = { who: 'leads' }, name = 'Diwali') => {
  const res = await call(app, owner, 'POST', '/api/campaigns', { name, audience, template });
  expect(res.statusCode, res.body).toBe(201);
  return res.json().campaign.id as string;
};
const send = (id: string, body: object = {}) => call(app, owner, 'POST', `/api/campaigns/${id}/send`, { agreed: true, ...body });
/** Send, and wait for the job. The route starts a run of its own; the second call covers anything it left. */
const sendAll = async (id: string) => {
  const res = await send(id);
  expect(res.statusCode, res.body).toBe(200);
  await runCampaigns();
  await runCampaigns();
};
const get = async (id: string) => (await call(app, owner, 'GET', `/api/campaigns/${id}`)).json();
const hook = async (value: object, field = 'messages') => {
  const payload = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ id: '552', changes: [{ field, value: { metadata: { phone_number_id: PN }, ...value } }] }] });
  const res = await app.inject({ method: 'POST', url: '/api/capture/meta/webhook', payload, headers: { 'content-type': 'application/json', 'x-hub-signature-256': `sha256=${createHmac('sha256', 'test-app-secret').update(payload).digest('hex')}` } });
  expect(res.statusCode).toBe(200);
};
const says = (from: string, body: string, context?: object) => hook({ messages: [{ from, id: `in.${Math.random()}`, type: 'text', text: { body }, ...(context ? { context } : {}) }] });

describe('WhatsApp campaigns', () => {
  it('sends the filled-in template once per person and puts it on the timeline', async () => {
    const a = await lead('Ishaan Mehta', '9876500001', { city: 'Pune' });
    await lead('Ishaan again', '9876500001');
    await lead('Mail Only', '', { phone: null, email: 'm@example.com' });
    const id = await make();
    await sendAll(id);
    // Of two leads with one number the newer is used, and only one message goes out.
    expect(sent).toHaveLength(1);
    expect(sent[0]!.template!.components[0]!.parameters.map((p) => p.text)).toEqual(['Ishaan', 'your city']);
    const d = await get(id);
    expect(d.campaign.status).toBe('sent');
    expect(d.counts).toMatchObject({ total: 1, sent: 1, waiting: 0 });
    expect(d.campaign.leftOut).toMatchObject({ duplicate: 1, no_address: 1 });
    expect((await call(app, owner, 'GET', `/api/leads/${a.id}`)).json().activities.filter((x: { outcome: string }) => x.outcome === 'campaign')).toHaveLength(0);
    // A campaign on its own is not a conversation, and does not count as having answered the lead.
    expect((await call(app, owner, 'GET', '/api/inbox')).json().conversations).toHaveLength(0);
    const line = await db.execute(sql`select body, created_by from lead_activity where outcome = 'campaign'`);
    expect(line.rows).toEqual([{ body: 'Campaign: Diwali\n\nHi Ishaan, homes in your city get free design this month.', created_by: null }]);
    expect((await call(app, owner, 'GET', '/api/notifications')).body).toContain(' was sent');
  });

  it('leaves out people who opted out, even after the campaign was scheduled', async () => {
    await lead('Stays Out', '9876500011');
    await lead('Gets It', '9876500012');
    const early = await lead('Early Out', '9876500013');
    expect((await call(app, owner, 'PUT', `/api/marketing-choices/lead/${early.id}`, { channel: 'whatsapp', optedOut: true })).statusCode).toBe(200);
    const id = await make();
    const count = (await call(app, owner, 'POST', '/api/campaigns/audience', { audience: { who: 'leads' }, params })).json();
    expect(count).toMatchObject({ count: 2, leftOut: { opted_out: 1 }, days: 1, limit: 2000 });
    expect((await send(id, { at: new Date(Date.now() + 3_600_000).toISOString() })).statusCode).toBe(200);
    await runCampaigns();
    expect(sent).toHaveLength(0);
    await says('919876500011', 'Stop.');
    expect(sent.map((m) => m.type)).toEqual(['text']);
    setClockOffset(2 * 3_600_000);
    await runCampaigns();
    expect(sent.filter((m) => m.type === 'template').map((m) => m.to)).toEqual(['919876500012']);
  });

  it('does not message someone who opts out while it is sending', async () => {
    // Two batches: the opt-out lands during the first.
    for (let i = 0; i < 25; i++) await lead(`P ${i}`, `98765010${String(i).padStart(2, '0')}`);
    const id = await make();
    const queue = new Set<string>();
    onSend = async () => {
      onSend = null;
      const [last] = await db.select().from(campaignRecipient).where(eq(campaignRecipient.status, 'queued')).limit(1);
      queue.add(last!.address);
      await db.insert(marketingChoice).values({ workspaceId: owner.workspaceId!, channel: 'whatsapp', address: last!.address, optedOut: true, source: 'reply' });
    };
    await sendAll(id);
    expect(queue.size).toBe(1);
    expect(sent).toHaveLength(24);
    expect(sent.map((m) => `+${m.to}`)).not.toContain([...queue][0]);
    expect((await get(id)).counts).toMatchObject({ sent: 24, skipped: 1 });
  });

  it('never sends twice to one person after a restart', async () => {
    await lead('Cut Off', '9876500021');
    await lead('Still Waiting', '9876500022');
    const id = await make();
    await db.update(campaign).set({ status: 'sending', startedAt: new Date() }).where(eq(campaign.id, id));
    // The app stopped between asking WhatsApp to send and saving the answer.
    await db.insert(campaignRecipient).values([
      { workspaceId: owner.workspaceId!, campaignId: id, name: 'Cut Off', address: '+919876500021', params: ['Cut', 'Pune'], status: 'sending', claimedAt: new Date(Date.now() - 20 * 60_000) },
      { workspaceId: owner.workspaceId!, campaignId: id, name: 'Still Waiting', address: '+919876500022', params: ['Still', 'Pune'] },
    ]);
    await runCampaigns();
    await runCampaigns();
    expect(sent.map((m) => m.to)).toEqual(['919876500022']);
    const d = await get(id);
    expect(d.campaign.status).toBe('sent');
    expect(d.reasons).toEqual([{ status: 'failed', reason: 'unknown', detail: null, count: 1 }]);
  });

  it('spreads a long list over days when WhatsApp limits it', async () => {
    tier = 'TIER_2';
    for (const i of [1, 2, 3]) await lead(`P ${i}`, `987650003${i}`);
    expect((await call(app, owner, 'POST', '/api/campaigns/audience', { audience: { who: 'leads' }, params })).json()).toMatchObject({ count: 3, days: 2 });
    const id = await make();
    await sendAll(id);
    expect(sent).toHaveLength(2);
    const d = await get(id);
    expect(d.campaign).toMatchObject({ status: 'sending', note: 'limit' });
    expect(new Date(d.campaign.resumeAt).getTime()).toBeGreaterThan(Date.now() + 23 * 3_600_000);
    setClockOffset(25 * 3_600_000);
    forgetWaLimits();
    await runCampaigns();
    expect(sent).toHaveLength(3);
    expect((await db.select().from(campaign))[0]!.status).toBe('sent');
  });

  it('stops when asked and leaves the rest alone', async () => {
    for (let i = 0; i < 25; i++) await lead(`P ${i}`, `98765020${String(i).padStart(2, '0')}`);
    const id = await make();
    onSend = async () => {
      onSend = null;
      expect((await call(app, owner, 'POST', `/api/campaigns/${id}/cancel`)).statusCode).toBe(200);
    };
    await sendAll(id);
    expect(sent.length).toBeLessThanOrEqual(20);
    const d = await get(id);
    expect(d.campaign.status).toBe('cancelled');
    expect(d.counts).toMatchObject({ sent: 20, skipped: 5, waiting: 0 });
  });

  it('tells apart one person’s failure, sending too fast and a problem someone must fix', async () => {
    await lead('No WhatsApp', '9876500041');
    await lead('Stopped There', '9876500042');
    await lead('Fine', '9876500043');
    answers = { '919876500041': 131026, '919876500042': 131050 };
    const id = await make();
    await sendAll(id);
    const d = await get(id);
    expect(d.reasons.map((x: { reason: string }) => x.reason).sort()).toEqual(['not_on_whatsapp', 'opted_out']);
    expect((await db.select().from(marketingChoice))[0]).toMatchObject({ address: '+919876500042', optedOut: true, source: 'provider' });

    // The payment method failed: nobody is marked as failed, the sender is told once, and it carries on when fixed.
    sent = [];
    answers = { '919876500043': 131042, '919876500041': 131042 };
    const two = await make({ who: 'leads' }, 'Second');
    await sendAll(two);
    expect((await get(two)).campaign).toMatchObject({ status: 'sending', note: expect.stringContaining('payment method') });
    expect((await get(two)).counts).toMatchObject({ waiting: 2, failed: 0 });
    answers = {};
    setClockOffset(2 * 3_600_000);
    await runCampaigns();
    expect(sent).toHaveLength(2);
  });

  it('counts delivered, read and replied, whatever order the reports come in', async () => {
    const l = await lead('Neel Kapoor', '9876500051');
    const id = await make();
    await sendAll(id);
    const [row] = await db.select().from(campaignRecipient);
    expect(sent[0]!.biz_opaque_callback_data).toBe(row!.id);
    const report = (status: string) => hook({ statuses: [{ id: row!.messageId, status, timestamp: String(Math.floor(Date.now() / 1000)), biz_opaque_callback_data: row!.id }] });
    await report('read');
    await report('delivered');
    await report('sent');
    expect((await get(id)).counts).toMatchObject({ delivered: 1, read: 1, replied: 0 });
    await says('919876500051', 'Tell me more', { id: row!.messageId });
    expect((await get(id)).counts).toMatchObject({ replied: 1 });
    // The reply is an ordinary conversation in the inbox, and the campaign can be followed up from it.
    expect((await call(app, owner, 'GET', '/api/inbox')).json().conversations.map((c: { id: string }) => c.id)).toEqual([l.id]);
    const again = (await call(app, owner, 'POST', '/api/campaigns/audience', { audience: { who: 'both', from: { campaignId: id, group: 'replied' } }, params })).json();
    expect(again.count).toBe(1);
    const none = (await call(app, owner, 'POST', '/api/campaigns/audience', { audience: { who: 'both', from: { campaignId: id, group: 'not_delivered' } }, params })).json();
    expect(none.count).toBe(0);
  });

  it('opts people out and back in by reply, once, and one-to-one messages still work', async () => {
    const l = await lead('Tara Shah', '9876500061');
    await says('919876500061', 'STOP');
    await says('919876500061', 'stop');
    expect(sent.filter((m) => m.type === 'text')).toHaveLength(1);
    const notes = async () => (await call(app, owner, 'GET', `/api/leads/${l.id}`)).json().activities.filter((x: { type: string; body: string }) => x.type === 'note').map((x: { body: string }) => x.body);
    expect(await notes()).toEqual(['Opted out of offers on WhatsApp. They asked for this in a reply.']);
    expect((await call(app, owner, 'POST', `/api/leads/${l.id}/activities`, { type: 'whatsapp', body: 'Your drawings are ready', send: true })).statusCode).toBe(201);
    // Written on the lead and shown once on the contact's page, not once for each.
    const person = (await call(app, owner, 'GET', `/api/leads/${l.id}`)).json().lead.contactId;
    expect(person).toBeTruthy();
    const shown = (await call(app, owner, 'GET', `/api/contacts/${person}`)).json().activity.filter((x: { body: string }) => x.body.startsWith('Opted out'));
    expect(shown).toHaveLength(1);
    await says('919876500061', 'START');
    expect((await call(app, owner, 'GET', `/api/marketing-choices/lead/${l.id}`)).json().choices[0]).toMatchObject({ channel: 'whatsapp', optedOut: false, source: 'reply' });
    await hook({ user_preferences: [{ wa_id: '919876500061', category: 'marketing_messages', value: 'stop' }] }, 'user_preferences');
    expect((await call(app, owner, 'GET', `/api/marketing-choices/lead/${l.id}`)).json().choices[0]).toMatchObject({ optedOut: true, source: 'provider' });
    expect(choiceIn('Stop by on Friday')).toBeNull();
    expect(choiceIn('Stop promotions')).toBe('stop');
  });

  it('offers no e-mail campaigns or e-mail opt-out: newsletters are not part of the product', async () => {
    const l = await lead('Has Both', '9876500065', { email: 'both@example.com' });
    const choices = (await call(app, owner, 'GET', `/api/marketing-choices/lead/${l.id}`)).json().choices;
    expect(choices.map((c: { channel: string }) => c.channel)).toEqual(['whatsapp']);
    expect((await call(app, owner, 'PUT', `/api/marketing-choices/lead/${l.id}`, { channel: 'email', optedOut: true })).statusCode).toBe(400);
    expect((await call(app, owner, 'POST', '/api/campaigns', { name: 'Mail', channel: 'email', audience: { who: 'leads' } })).statusCode).toBe(400);
  });

  it('checks the message before sending and asks for the sender’s confirmation', async () => {
    await lead('A B', '9876500071');
    const options = (await call(app, owner, 'GET', '/api/campaigns/options')).json();
    expect(options.templates.map((t: { name: string; unsupported: boolean }) => [t.name, t.unsupported])).toEqual([['diwali_offer', false], ['video_one', true]]);
    const id = await make();
    expect((await call(app, owner, 'POST', `/api/campaigns/${id}/send`, {})).statusCode).toBe(400);
    await call(app, owner, 'PATCH', `/api/campaigns/${id}`, { template: { ...template, params: [params[0]] } });
    expect((await send(id)).json().message).toBe('Fill in every blank in the message.');
    expect((await call(app, owner, 'POST', '/api/campaigns', { name: 'X', audience: { who: 'leads' }, template: { ...template, name: 'waiting' } })).statusCode).toBe(400);
    // Nobody left is refused, not sent to nobody.
    await call(app, owner, 'PATCH', `/api/campaigns/${id}`, { template, audience: { who: 'leads', leadIds: [] } });
    expect((await send(id)).statusCode).toBe(400);
    expect((await call(app, owner, 'POST', `/api/campaigns/${id}/test`, { phone: '9876500099' })).statusCode).toBe(200);
    expect(sent.map((m) => m.to)).toEqual(['919876500099']);
    expect(await db.select().from(campaignRecipient)).toHaveLength(0);
  });

  it('keeps a chosen time on a draft and never sends the draft by itself', async () => {
    await lead('Draft Time', '9876500091');
    const at = new Date(Date.now() + 3_600_000).toISOString();
    const res = await call(app, owner, 'POST', '/api/campaigns', { name: 'Later', audience: { who: 'leads' }, template, at });
    expect(res.statusCode, res.body).toBe(201);
    const id = res.json().campaign.id as string;
    expect((await get(id)).campaign).toMatchObject({ status: 'draft', scheduledAt: at });
    // A change that says nothing about the time leaves it alone.
    await call(app, owner, 'PATCH', `/api/campaigns/${id}`, { name: 'Later on' });
    expect((await get(id)).campaign.scheduledAt).toBe(at);
    // The time passes and the job runs: a draft is still a draft.
    setClockOffset(2 * 3_600_000);
    await runCampaigns();
    expect((await get(id)).campaign).toMatchObject({ status: 'draft', startedAt: null, scheduledAt: at });
    expect(sent).toHaveLength(0);
    expect((await call(app, owner, 'PATCH', `/api/campaigns/${id}`, { at: null })).json().campaign.scheduledAt).toBeNull();
  });

  it('takes a scheduled campaign back to a clean draft', async () => {
    await lead('Cancel Me', '9876500092');
    const id = await make();
    const at = new Date(Date.now() + 3_600_000).toISOString();
    expect((await send(id, { at })).statusCode).toBe(200);
    const back = (await call(app, owner, 'POST', `/api/campaigns/${id}/cancel`)).json().campaign;
    expect(back).toMatchObject({ status: 'draft', scheduledAt: null, startedAt: null });
    setClockOffset(2 * 3_600_000);
    await runCampaigns();
    expect((await get(id)).campaign.status).toBe('draft');
    expect(sent).toHaveLength(0);
  });

  it('keeps to what each person may see and do', async () => {
    await lead('Owner Lead', '9876500081');
    const mine = await lead('Member Lead', '9876500082', {}, member);
    const id = await make();
    await sendAll(id);
    // Sales sees results but cannot send, and sees only the names on their own records.
    expect((await call(app, member, 'POST', '/api/campaigns', { name: 'No', audience: { who: 'leads' } })).statusCode).toBe(403);
    expect((await call(app, member, 'POST', `/api/campaigns/${id}/cancel`)).statusCode).toBe(403);
    const people = (await call(app, member, 'GET', `/api/campaigns/${id}/people`)).json();
    const role = (await call(app, member, 'GET', '/api/leads')).json().leads.length;
    expect(people.people).toHaveLength(role);
    expect(people.total + people.hidden).toBe(2);
    expect(people.people.map((p: { leadId: string }) => p.leadId)).toContain(mine.id);
    const other = await firmWithMember(app, 'designer');
    expect((await call(app, other.owner, 'GET', `/api/campaigns/${id}`)).statusCode).toBe(404);
    expect((await call(app, other.owner, 'GET', '/api/campaigns')).json().campaigns).toHaveLength(0);
    expect((await call(app, owner, 'GET', `/api/campaigns/${id}/export`)).body).toContain('Owner Lead');
    expect((await call(app, owner, 'DELETE', `/api/campaigns/${id}`)).statusCode).toBe(409);
    expect((await call(app, owner, 'GET', '/api/search?q=diwali')).json().groups.map((g: { type: string }) => g.type)).toContain('campaigns');
  });

  it('shows deals these people opened and won afterwards', async () => {
    const l = await lead('Buyer', '9876500091');
    await lead('Watcher', '9876500092');
    const id = await make();
    await sendAll(id);
    expect((await get(id)).deals).toEqual({ opened: 0, won: 0, value: 0 });
    const conv = await call(app, owner, 'POST', `/api/leads/${l.id}/convert`, { value: 900000 });
    expect(conv.statusCode, conv.body).toBeLessThan(300);
    expect((await get(id)).deals).toMatchObject({ opened: 1, won: 0 });
    await db.execute(sql`update deal set stage_id = (select s.id from pipeline_stage s where s.pipeline_id = deal.pipeline_id and s.kind = 'won' limit 1), closed_at = now() + interval '1 minute', value = 900000`);
    expect((await get(id)).deals).toEqual({ opened: 1, won: 1, value: 900000 });
  });
});
