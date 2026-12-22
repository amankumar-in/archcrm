import { createHmac } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const mails: Array<{ to: string; subject: string; text: string; fromName?: string; replyTo?: { address: string } }> = [];
vi.mock('../src/lib/mail.js', async (original) => ({ ...(await original<object>()), emailEnabled: () => true, sendMail: async (m: (typeof mails)[number]) => void mails.push(m) }));

const { db, pool } = await import('../src/db/client.js');
const { automation, automationRun, whatsappAccount } = await import('../src/db/schema/index.js');
const { automationsIdle } = await import('../src/lib/automation.js');
const { runDateAutomations } = await import('../src/lib/automation-schedule.js');
const { setMetaFetch } = await import('../src/lib/meta.js');
const { encrypt } = await import('../src/lib/secrets.js');
const { call, firmWithMember, freshApp } = await import('./helpers.js');
import type { Client } from './helpers.js';

let app: FastifyInstance;
let owner: Client;
let member: Client;
let ownerId: string;
let memberId: string;
let sent: Array<{ to: string; template: { name: string; components: Array<{ parameters: Array<{ text?: string }> }> } }>;
let answers: Record<string, number>;
const PN = '661';
const day = (n: number) => new Date(Date.now() + 330 * 60_000 + n * 86_400_000).toISOString().slice(0, 10);
const BODY = { type: 'BODY', text: 'Hi {{1}}, thank you. {{2}} will call you.' };
const TEMPLATE = { name: 'welcome', language: 'en', status: 'APPROVED', category: 'UTILITY', components: [BODY] };
const whatsapp = { type: 'whatsapp', template: { name: 'welcome', language: 'en', params: [{ kind: 'field', value: 'first_name' }, { kind: 'field', value: 'owner', fallback: 'Our team' }] } };
const email = { type: 'email', subject: 'Welcome {{first_name}}', body: 'Hello {{first_name}},\n\nThank you.\n{{me}}' };
const note = (body: string) => ({ type: 'add_note', body });

beforeAll(async () => {
  app = await freshApp();
  ({ owner, member } = await firmWithMember(app, 'sales'));
  ownerId = (await call(app, owner, 'GET', '/api/me')).json().user.id;
  memberId = (await call(app, member, 'GET', '/api/me')).json().user.id;
  await db.insert(whatsappAccount).values({ workspaceId: owner.workspaceId!, phoneNumberId: PN, wabaId: '662', displayPhone: '+91 98200 00002', verifiedName: 'Rao', tokenEnc: encrypt('t') } as typeof whatsappAccount.$inferInsert);
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});
beforeEach(async () => {
  sent = [];
  answers = {};
  mails.length = 0;
  await db.execute(sql`truncate automation, marketing_choice, consent_record, lead, contact, deal, project, notification cascade`);
  setMetaFetch(async (input, init) => {
    const url = String(input);
    const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status });
    if (url.includes('/message_templates')) return json({ data: [TEMPLATE, { ...TEMPLATE, name: 'with_picture', components: [{ type: 'HEADER', format: 'IMAGE' }, BODY] }] });
    if (url.includes(`/${PN}/messages`)) {
      const b = JSON.parse(String(init?.body));
      if (answers[b.to]) return json({ error: { code: answers[b.to], message: 'refused' } }, 400);
      sent.push(b);
      return json({ messages: [{ id: `wamid.${sent.length}` }] });
    }
    return json({ error: { message: `unexpected ${url}` } }, 400);
  });
});
afterEach(async () => {
  await automationsIdle();
  setMetaFetch((i, init) => fetch(i, init));
});

const make = async (trigger: object, actions: object[], extra: object = {}) => {
  const res = await call(app, owner, 'POST', '/api/automations', { name: 'Test', object: 'lead', trigger, actions, ...extra });
  expect(res.statusCode, res.body).toBe(201);
  return res.json().automation as { id: string; hookUrl: string | null };
};
const refuse = async (trigger: object, actions: object[], extra: object = {}) => (await call(app, owner, 'POST', '/api/automations', { name: 'Test', object: 'lead', trigger, actions, ...extra })).json().message as string;
const lead = async (name: string, phone: string | null, extra: object = {}, as = owner) => {
  const res = await call(app, as, 'POST', '/api/leads', { name, phone, source: 'website', ...extra });
  expect(res.statusCode, res.body).toBe(201);
  await automationsIdle();
  return res.json().lead as { id: string };
};
const open = async (id: string) => (await call(app, owner, 'GET', `/api/leads/${id}`)).json() as { lead: { ownerId: string; custom: Record<string, unknown> }; activities: Array<{ type: string; body: string; outcome: string | null; authorName: string | null }> };
const runs = async (id: string) => (await call(app, owner, 'GET', `/api/automations/${id}`)).json().runs as Array<{ status: string; log: string[]; recordLabel: string | null }>;
const longAgo = (id: string) => db.update(automation).set({ activeSince: new Date('2020-01-01') }).where(eq(automation.id, id));
const created = { type: 'created' };

describe('sending to the client', () => {
  it('sends a template and an e-mail as the new owner, and puts both on the timeline with no author', async () => {
    const a = await make(created, [{ type: 'assign', userIds: [memberId] }, whatsapp, email]);
    const l = await lead('Ishaan Mehta', '9876500001', { email: 'ishaan@example.com' });
    expect(sent[0]!.template.components[0]!.parameters.map((p) => p.text)).toEqual(['Ishaan', 'Member sales']);
    // The new owner also gets their own "assigned to you" notice.
    const toClient = mails.filter((m) => m.to === 'ishaan@example.com');
    expect(toClient).toHaveLength(1);
    expect(toClient[0]).toMatchObject({ to: 'ishaan@example.com', subject: 'Welcome Ishaan', replyTo: { address: 'sales@example.com' } });
    expect(toClient[0]!.text).toContain('Member sales');
    const lines = (await open(l.id)).activities.filter((x) => x.outcome === 'automation');
    expect(lines.map((x) => [x.type, x.authorName]).sort()).toEqual([['email', null], ['whatsapp', null]]);
    expect(lines.find((x) => x.type === 'whatsapp')!.body).toBe('Automation: Test\n\nHi Ishaan, thank you. Member sales will call you.');
    expect(await runs(a.id)).toMatchObject([{ status: 'done', log: ['Assigned to Member sales', 'WhatsApp sent', 'E-mail sent'] }]);
    // It is not a conversation until they answer.
    expect((await call(app, owner, 'GET', '/api/inbox')).json().conversations).toHaveLength(0);
  });

  it('sends nothing to someone who opted out, by phone or by e-mail, and still does the other steps', async () => {
    const a = await make(created, [whatsapp, email, note('Still done')]);
    await db.execute(sql`insert into marketing_choice (workspace_id, channel, address, opted_out, source) values (${owner.workspaceId}, 'whatsapp', '+919876500002', true, 'reply')`);
    await db.execute(sql`insert into contact (workspace_id, number, name, phone, email) values (${owner.workspaceId}, 900, 'Same person', '+919876500002', 'Stop@example.com')`);
    const l = await lead('Said Stop', '9876500002', { email: 'stop@example.com', allowDuplicate: true });
    await lead('Mail Only', null, { email: 'stop@example.com', allowDuplicate: true });
    expect([sent, mails]).toEqual([[], []]);
    expect((await open(l.id)).activities.some((x) => x.body === 'Still done')).toBe(true);
    const log = (await runs(a.id)).map((r) => r.log);
    expect(log).toContainEqual(['WhatsApp not sent: they opted out.', 'E-mail not sent: they opted out.', 'Note added']);
    expect(log).toContainEqual(['WhatsApp not sent: there is no mobile number.', 'E-mail not sent: they opted out.', 'Note added']);
  });

  it('says why when nothing could go out, and remembers an opt-out WhatsApp reports', async () => {
    answers['919876500003'] = 131050;
    const a = await make(created, [whatsapp]);
    await lead('Turned Off', '9876500003');
    expect(await runs(a.id)).toMatchObject([{ status: 'skipped', log: ['WhatsApp not sent: they turned off offers on WhatsApp.'] }]);
    expect((await db.execute(sql`select opted_out from marketing_choice where address = '+919876500003'`)).rows).toEqual([{ opted_out: true }]);
    answers['919876500004'] = 190;
    await lead('Broken', '9876500004');
    expect((await runs(a.id))[0]!.status).toBe('failed');
  });

  it('refuses steps that cannot work', async () => {
    expect(await refuse(created, [{ ...whatsapp, template: { ...whatsapp.template, name: 'nope' } }])).toMatch(/not approved/);
    expect(await refuse(created, [{ ...whatsapp, template: { ...whatsapp.template, name: 'with_picture' } }])).toMatch(/can’t fill in yet/);
    expect(await refuse(created, [{ ...whatsapp, template: { ...whatsapp.template, params: [] } }])).toMatch(/every blank/);
    expect(await refuse(created, [email], { object: 'task' })).toMatch(/no client/);
    expect(await refuse(created, [{ type: 'approval', to: ['manager'], message: 'OK?' }])).toMatch(/Add a step after/);
    expect(await refuse({ type: 'date', field: 'budget', days: 0, time: '10:00' }, [email])).toMatch(/Choose the date/);
    expect(await refuse({ type: 'form_submitted' }, [email], { object: 'deal' })).toMatch(/Choose Lead/);
    expect(await refuse({ type: 'in_stage', stageId: '00000000-0000-4000-8000-000000000000', days: 2, time: '10:00' }, [email], { object: 'deal' })).toMatch(/Choose the stage/);
  });
});

describe('approval', () => {
  const steps = [note('Before'), { type: 'approval', to: [] as string[], message: 'Send {{name}} the welcome message?' }, whatsapp, note('After')];
  const asking = (to: string[]) => steps.map((s) => (s.type === 'approval' ? { ...s, to } : s));

  it('waits, then does the rest once when the person asked says yes', async () => {
    const a = await make(created, asking([memberId]));
    const l = await lead('Needs Yes', '9876500011');
    expect(sent).toHaveLength(0);
    expect(await runs(a.id)).toMatchObject([{ status: 'waiting', log: ['Note added', 'Asked Member sales for approval'] }]);
    const mine = (await call(app, member, 'GET', '/api/approvals')).json().approvals;
    expect(mine).toMatchObject([{ kind: 'automation', title: 'Needs Yes', detail: 'Send Needs Yes the welcome message?' }]);
    const url = `/api/approvals/${mine[0].id}`;
    const page = (await call(app, member, 'GET', url)).json();
    expect(page).toMatchObject({ automation: 'Test', record: { label: 'Needs Yes', link: `/app/leads/${l.id}` }, approval: { status: 'pending', approvers: ['Member sales'] } });
    expect(page.next.map((s: { type: string }) => s.type)).toEqual(['whatsapp', 'add_note']);
    // The message as it will go out, not its blanks.
    expect(page.next[0].template.body).toBe('Hi Needs, thank you. Asha Rao will call you.');
    // Two answers at once: only one counts.
    const both = await Promise.all([call(app, member, 'POST', `${url}/decide`, { approve: true, comment: 'Go' }), call(app, owner, 'POST', `${url}/decide`, { approve: true })]);
    expect(both.map((r) => r.statusCode).sort()).toEqual([200, 409]);
    await automationsIdle();
    expect(sent).toHaveLength(1);
    const [run] = await runs(a.id);
    expect(run!.status).toBe('done');
    expect(run!.log).toHaveLength(5);
    expect((await call(app, member, 'GET', '/api/approvals')).json().approvals).toHaveLength(0);
  });

  it('stops when it is sent back, and tells the owner of the record', async () => {
    const a = await make(created, asking([ownerId]));
    const l = await lead('Needs No', '9876500012', { ownerId: memberId });
    const [item] = (await call(app, owner, 'GET', '/api/approvals')).json().approvals;
    // Someone who was not asked can't see or answer it.
    expect((await call(app, member, 'GET', `/api/approvals/${item.id}`)).statusCode).toBe(404);
    expect((await call(app, member, 'POST', `/api/approvals/${item.id}/decide`, { approve: true })).statusCode).toBe(404);
    expect((await call(app, owner, 'POST', `/api/approvals/${item.id}/decide`, { approve: false, comment: 'Wrong budget' })).statusCode).toBe(200);
    await automationsIdle();
    expect(sent).toHaveLength(0);
    expect((await open(l.id)).activities.some((x) => x.body === 'After')).toBe(false);
    expect((await runs(a.id))[0]).toMatchObject({ status: 'rejected', log: ['Note added', 'Asked Asha Rao for approval', 'Sent back by Asha Rao: Wrong budget'] });
    expect((await db.execute(sql`select user_id, snippet from notification where action like 'sent back %'`)).rows).toEqual([{ user_id: memberId, snippet: 'Wrong budget' }]);
  });

  it('asks the owner’s manager, and the firm’s owner when there is none', async () => {
    await make(created, asking(['manager']));
    await lead('No Manager', '9876500013', { ownerId: memberId });
    expect((await call(app, owner, 'GET', '/api/approvals')).json().approvals).toHaveLength(1);
    expect((await db.execute(sql`select approver_ids from automation_approval`)).rows).toEqual([{ approver_ids: [ownerId] }]);
  });
});

describe('starts', () => {
  it('starts on a date, once, and again when the date moves', async () => {
    const a = await make({ type: 'date', field: 'possessionDate', days: -3, time: '00:00' }, [note('Three days to go')]);
    await longAgo(a.id);
    const l = await lead('Moving In', '9876500021', { possessionDate: day(3) });
    await lead('Later', '9876500022', { possessionDate: day(30) });
    expect(await runDateAutomations()).toBe(1);
    expect(await runDateAutomations()).toBe(0);
    expect((await open(l.id)).activities.filter((x) => x.body === 'Three days to go')).toHaveLength(1);
    await call(app, owner, 'PATCH', `/api/leads/${l.id}`, { possessionDate: day(2) });
    expect(await runDateAutomations()).toBe(0); // That moment passed more than a day ago.
    await call(app, owner, 'PATCH', `/api/leads/${l.id}`, { possessionDate: day(4) });
    expect(await runDateAutomations(new Date(Date.now() + 86_400_000))).toBe(1);
  });

  it('leaves dates from before it was switched on, conditions that don’t hold and firms that are paused', async () => {
    const trigger = { type: 'date', field: 'possessionDate', days: 0, time: '00:00' };
    await make(trigger, [note('x')]);
    await lead('Today', '9876500023', { possessionDate: day(0) });
    expect(await runDateAutomations()).toBe(0);
    const b = await make(trigger, [note('x')], { conditions: [{ field: 'priority', op: 'is', value: 'nothing' }] });
    await longAgo(b.id);
    expect(await runDateAutomations()).toBe(0);
    const c = await make(trigger, [note('x')]);
    await longAgo(c.id);
    await db.execute(sql`update workspace set suspended_at = now() where id = ${owner.workspaceId}`);
    expect(await runDateAutomations()).toBe(0);
    await db.execute(sql`update workspace set suspended_at = null where id = ${owner.workspaceId}`);
    expect(await runDateAutomations()).toBe(1);
  });

  it('starts from a custom date every year, and on days in a stage only while the deal is still there', async () => {
    const f = (await call(app, owner, 'POST', '/api/custom-fields', { object: 'lead', label: 'Handover', type: 'date' })).json().field;
    expect(f?.key).toBeTruthy();
    const a = await make({ type: 'date', field: `custom.${f.key}`, days: 0, time: '00:00', yearly: true }, [note('Happy anniversary')]);
    await longAgo(a.id);
    await lead('Two Years', '9876500024', { custom: { [f.key]: `${Number(day(0).slice(0, 4)) - 2}${day(0).slice(4)}` } });
    expect(await runDateAutomations()).toBe(1);
    expect(await runDateAutomations()).toBe(0);

    const p = (await call(app, owner, 'GET', '/api/pipelines')).json().pipelines[0];
    const s = await make({ type: 'in_stage', stageId: p.stages[0].id, days: 5, time: '00:00' }, [note('Stuck')], { object: 'deal' });
    await longAgo(s.id);
    const deals: string[] = [];
    for (const [i, name] of ['Stays', 'Moves on'].entries()) {
      const c = await lead(name, `987650002${5 + i}`);
      const made = await call(app, owner, 'POST', '/api/deals', { name, stageId: p.stages[0].id, leadId: c.id });
      expect(made.statusCode, made.body).toBe(201);
      deals.push(made.json().deal.id);
    }
    await call(app, owner, 'PATCH', `/api/deals/${deals[1]}`, { stageId: p.stages[1].id });
    await db.execute(sql`update deal set stage_changed_at = now() - interval '5 days'`);
    expect(await runDateAutomations()).toBe(1);
    expect((await runs(s.id)).map((r) => r.recordLabel)).toEqual(['Stays']);
  });

  it('starts for a lead from a website form with its answers saved, and again when they enquire again', async () => {
    const token = (await call(app, owner, 'POST', '/api/lead-sources', { kind: 'website_form' })).json().source;
    const other = (await call(app, owner, 'POST', '/api/lead-sources', { kind: 'website_form', name: 'Other' })).json().source;
    const any = await make({ type: 'form_submitted' }, [note('Form')]);
    const one = await make({ type: 'form_submitted', formId: other.id }, [note('Other form')]);
    const made = await make(created, [note('Created')]);
    const send = async () => {
      const res = await app.inject({ method: 'POST', url: `/api/capture/forms/${token.token}`, payload: { name: 'Web Person', phone: '9876500031' } });
      expect(res.statusCode, res.body).toBe(201);
      await automationsIdle();
    };
    await send();
    expect([await runs(any.id), await runs(one.id), await runs(made.id)].map((r) => r.length)).toEqual([1, 0, 1]);
    await send();
    expect([await runs(any.id), await runs(made.id)].map((r) => r.length)).toEqual([2, 1]);
  });

  it('does not write to someone whose consent record says no, even after a form says yes', async () => {
    const { id } = await lead('Neha Batra', '9876500071', { email: 'neha@example.com' });
    const say = async (purpose: string, agreed: boolean) => {
      const res = await call(app, owner, 'POST', `/api/consents/lead/${id}`, { purpose, agreed, way: 'call', on: day(0), told: 'We will write about your home.' });
      expect(res.statusCode, res.body).toBe(201);
    };
    await say('contact', false);
    // A form with the same details, sent later by anyone.
    await db.execute(sql`insert into consent_record (workspace_id, phone, email, purpose, agreed, way, given_at) values (${owner.workspaceId}, '+919876500071', 'neha@example.com', 'contact', true, 'form', now() + interval '1 minute')`);
    const a = await make({ type: 'created' }, [whatsapp, email]);
    // The same person again, known only by e-mail.
    await lead('Neha B', null, { email: 'Neha@example.com', allowDuplicate: true });
    await automationsIdle();
    expect((await runs(a.id))[0]!.log).toEqual(['WhatsApp not sent: there is no mobile number.', 'E-mail not sent: they asked not to be contacted.']);
    // They change their mind on a call: both purposes are on again, and messages go out.
    await say('contact', true);
    await say('offers', true);
    await lead('Neha Batra', '9876500071', { email: 'neha@example.com', allowDuplicate: true });
    await automationsIdle();
    expect(sent).toHaveLength(1);
    expect(mails.filter((m) => m.to.toLowerCase() === 'neha@example.com')).toHaveLength(1);
  });

  it('starts "is created" for someone new on WhatsApp, but never writes to one whose first message is STOP', async () => {
    const a = await make(created, [whatsapp]);
    const says = async (from: string, text: string) => {
      const payload = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ id: '662', changes: [{ field: 'messages', value: { metadata: { phone_number_id: PN }, contacts: [{ wa_id: from, profile: { name: 'New Person' } }], messages: [{ from, id: `in.${from}`, type: 'text', text: { body: text } }] } }] }] });
      expect((await app.inject({ method: 'POST', url: '/api/capture/meta/webhook', payload, headers: { 'content-type': 'application/json', 'x-hub-signature-256': `sha256=${createHmac('sha256', 'test-app-secret').update(payload).digest('hex')}` } })).statusCode).toBe(200);
      await vi.waitFor(async () => expect((await db.execute(sql`select 1 from automation_run where status <> 'running'`)).rows.length).toBeGreaterThan(0));
      await automationsIdle();
    };
    await says('919876500041', 'Hello');
    expect(sent.filter((m) => m.template)).toHaveLength(1);
    await db.delete(automationRun);
    await says('919876500042', 'STOP');
    expect(sent.filter((m) => m.template)).toHaveLength(1);
    expect((await runs(a.id))[0]!.log).toEqual(['WhatsApp not sent: they opted out.']);
  });

  it('starts from another system’s message for the record it names, and replaces the address', async () => {
    const a = await make({ type: 'webhook', by: 'phone', field: 'client.phone' }, [note('Paid {{message.amount}} for {{name}}')]);
    const l = await lead('Payer', '9876500051');
    const path = new URL(a.hookUrl!).pathname;
    const post = async (payload: object, url = path) => {
      const res = await app.inject({ method: 'POST', url, payload });
      await automationsIdle();
      return res.statusCode;
    };
    expect(await post({ amount: 5000, client: { phone: '+91 98765 00051' } })).toBe(200);
    expect((await open(l.id)).activities.some((x) => x.body === 'Paid 5000 for Payer')).toBe(true);
    expect(await post({ client: { phone: '9000000000' } })).toBe(200);
    expect(await post({ hello: 1 })).toBe(200);
    expect((await runs(a.id)).map((r) => r.log[0]).sort()).toEqual(['No record matches this message.', 'Note added', 'The message had no “client.phone”.']);
    const now = (await call(app, owner, 'GET', `/api/automations/${a.id}`)).json().automation;
    expect(now.lastHook.fields).toEqual({ hello: '1' });
    expect(now.hookToken).toBeUndefined();
    const fresh = (await call(app, owner, 'POST', `/api/automations/${a.id}/hook`)).json().automation.hookUrl;
    expect(await post({}, path)).toBe(404);
    expect(await post({}, new URL(fresh).pathname)).toBe(200);
  });

  it('marks a run cut off by a restart as stopped and never repeats it', async () => {
    const a = await make(created, [note('x')]);
    const l = await lead('Cut Off', '9876500061');
    await db.update(automationRun).set({ status: 'running', activeAt: new Date(Date.now() - 20 * 60_000) });
    await runDateAutomations();
    expect((await runs(a.id))[0]).toMatchObject({ status: 'failed' });
    expect((await open(l.id)).activities.filter((x) => x.body === 'x')).toHaveLength(1);
  });

  it('keeps one firm out of another’s automations and approvals', async () => {
    const other = await firmWithMember(app, 'designer');
    const a = await make(created, [{ type: 'approval', to: [ownerId], message: 'OK?' }, note('x')]);
    await lead('Private', '9876500071');
    const [item] = (await call(app, owner, 'GET', '/api/approvals')).json().approvals;
    expect((await call(app, other.owner, 'GET', `/api/approvals/${item.id}`)).statusCode).toBe(404);
    expect((await call(app, other.owner, 'POST', `/api/automations/${a.id}/hook`)).statusCode).toBe(404);
    expect((await call(app, other.owner, 'GET', '/api/approvals')).json().approvals).toHaveLength(0);
  });
});
