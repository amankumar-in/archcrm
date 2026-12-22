import { createHmac } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { db, pool } from '../src/db/client.js';
import { contact, document, lead, leadActivity, leadSource, metaPage, notification, socialChat } from '../src/db/schema/index.js';
import { setClockOffset } from '../src/lib/clock.js';
import { setMetaFetch } from '../src/lib/meta.js';
import { encrypt } from '../src/lib/secrets.js';
import { metaWork } from '../src/routes/capture.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
let owner: Client;
let member: Client;
let sourceId: string;
let sent: Array<{ recipient: { id: string }; message: { text: string } }>;
let fetched: string[];
let subscribed: string[];
let refuse: { code: number; message: string } | null;
let onSend: ((mid: string) => Promise<void>) | null;
let n = 0;
const PAGE = '9001';
const IG = '17841400000000001';
const HOUR = 3_600_000;

beforeAll(async () => {
  app = await freshApp();
  ({ owner, member } = await firmWithMember(app, 'sales'));
  const [s] = await db.insert(leadSource).values({ workspaceId: owner.workspaceId!, kind: 'meta', name: 'Facebook', token: 'tok-meta' }).returning();
  sourceId = s!.id;
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});
beforeEach(async () => {
  sent = [];
  fetched = [];
  subscribed = [];
  refuse = null;
  onSend = null;
  await db.execute(sql`truncate meta_page, social_chat, social_message, lead, contact, notification, document cascade`);
  await db.insert(metaPage).values({ workspaceId: owner.workspaceId!, sourceId, pageId: PAGE, pageName: 'Rao Interiors', pageToken: encrypt('t'), subscribed: true, messages: true, instagramId: IG, instagramName: 'raointeriors' });
  setMetaFetch(async (input, init) => {
    const url = String(input);
    fetched.push(url);
    const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status });
    if (url.includes('fbcdn.net')) return new Response(Buffer.from('photo'), { headers: { 'content-type': 'image/jpeg' } });
    if (url.includes(`/${PAGE}/messages`)) {
      if (refuse) return json({ error: refuse }, 400);
      sent.push(JSON.parse(String(init?.body)));
      const mid = `out.${sent.length}`;
      await onSend?.(mid);
      return json({ message_id: mid });
    }
    if (url.includes('subscribed_apps')) {
      subscribed.push(String(init?.body ?? '') + url);
      return refuse ? json({ error: refuse }, 400) : json({ success: true });
    }
    if (url.includes('instagram_business_account')) return json({ instagram_business_account: { id: IG, username: 'raointeriors' } });
    if (url.includes('fields=name,username')) return json({ name: 'Meera Shah', username: 'meera.home' });
    if (url.includes('first_name')) return json({ first_name: 'Karan', last_name: 'Mehta' });
    return json({ error: { message: `unexpected ${url}` } }, 400);
  });
});
afterEach(() => {
  setClockOffset(0);
  setMetaFetch((i, init) => fetch(i, init));
});

const hook = async (object: 'instagram' | 'page', event: object) => {
  const payload = JSON.stringify({ object, entry: [{ id: object === 'instagram' ? IG : PAGE, time: 1, messaging: [event] }] });
  const res = await app.inject({ method: 'POST', url: '/api/capture/meta/webhook', payload, headers: { 'content-type': 'application/json', 'x-hub-signature-256': `sha256=${createHmac('sha256', 'test-app-secret').update(payload).digest('hex')}` } });
  expect(res.statusCode).toBe(200);
  await metaWork();
};
const says = async (object: 'instagram' | 'page', from: string, message: object) => {
  const mid = `in.${++n}`;
  await hook(object, { sender: { id: from }, recipient: { id: object === 'instagram' ? IG : PAGE }, message: { mid, ...message } });
  return mid;
};
const echo = (object: 'instagram' | 'page', to: string, message: object) => hook(object, { sender: { id: object === 'instagram' ? IG : PAGE }, recipient: { id: to }, message: { mid: `echo.${++n}`, is_echo: true, ...message } });
const list = async (query = '', as = owner) => (await call(app, as, 'GET', `/api/inbox${query}`)).json().conversations as Array<{ kind: string; id: string; name: string; lastChannel: string; channels: string[]; lastBody: string }>;
const open = async (id: string, kind = 'lead', as = owner) => (await call(app, as, 'GET', `/api/inbox/${kind}/${id}`)).json();
const lines = (id: string) => db.select().from(leadActivity).where(eq(leadActivity.leadId, id)).orderBy(leadActivity.createdAt);
const reply = (id: string, chatId: string, body: string, kind = 'lead', as = owner) => call(app, as, 'POST', `/api/inbox/${kind}/${id}/reply`, { chatId, body });
const onlyLead = async () => {
  const rows = await db.select().from(lead);
  expect(rows).toHaveLength(1);
  return rows[0]!;
};

describe('Instagram and Messenger in the inbox', () => {
  it('makes a lead from a first message, marked with the app, and keeps one lead for later messages', async () => {
    await says('instagram', 'ig1', { text: 'Do you do modular kitchens?' });
    await says('instagram', 'ig1', { text: 'We are in Pune' });
    await says('page', 'fb1', { text: 'Need a quote' });
    const rows = await db.select().from(lead).orderBy(lead.number);
    expect(rows.map((r) => [r.name, r.source, r.status, r.phone])).toEqual([['Meera Shah', 'instagram', 'new', null], ['Karan Mehta', 'facebook', 'new', null]]);
    expect((await lines(rows[0]!.id)).filter((l) => l.type === 'instagram').map((l) => [l.outcome, l.body])).toEqual([['received', 'Do you do modular kitchens?'], ['received', 'We are in Pune']]);
    expect((await list()).map((c) => [c.name, c.lastChannel])).toEqual(expect.arrayContaining([['Meera Shah', 'instagram'], ['Karan Mehta', 'messenger']]));
    expect((await list('?channel=messenger')).map((c) => c.name)).toEqual(['Karan Mehta']);
    expect(await list('?channel=whatsapp')).toEqual([]);
  });

  it('takes a repeated delivery once, even when both arrive together', async () => {
    const e = { sender: { id: 'ig1' }, recipient: { id: IG }, message: { mid: 'same', text: 'Hello' } };
    await Promise.all([hook('instagram', e), hook('instagram', e)]);
    const l = await onlyLead();
    expect((await lines(l.id)).filter((x) => x.type === 'instagram')).toHaveLength(1);
  });

  it('ignores Pages whose messages are off, and an unsigned request', async () => {
    await db.update(metaPage).set({ messages: false });
    await says('instagram', 'ig1', { text: 'Hello' });
    expect(await db.select().from(lead)).toHaveLength(0);
    const res = await app.inject({ method: 'POST', url: '/api/capture/meta/webhook', payload: { object: 'page', entry: [] } });
    expect(res.statusCode).toBeGreaterThanOrEqual(400);
  });

  it('replies on the app the person wrote on, and writes the reply down once', async () => {
    await says('instagram', 'ig1', { text: 'Hello' });
    const l = await onlyLead();
    const t = await open(l.id);
    expect(t.channel).toBe('instagram');
    expect(t.chats).toMatchObject([{ channel: 'instagram', username: 'meera.home', open: true }]);
    // The app's own copy of the message arrives before the send returns.
    onSend = (mid) => hook('instagram', { sender: { id: IG }, recipient: { id: 'ig1' }, message: { mid, is_echo: true, text: 'Yes, we do' } });
    const res = await reply(l.id, t.chats[0].id, 'Yes, we do');
    expect(res.statusCode, res.body).toBe(201);
    expect(sent).toEqual([expect.objectContaining({ recipient: { id: 'ig1' }, messaging_type: 'RESPONSE', message: { text: 'Yes, we do' } })]);
    const after = await open(l.id);
    expect(after.messages.filter((m: { kind: string }) => m.kind === 'out')).toMatchObject([{ channel: 'instagram', body: 'Yes, we do', by: 'Asha Rao', inApp: false }]);
    expect((await onlyLead()).status).toBe('attempting');
  });

  it('closes the reply box 24 hours after their last message, and says when', async () => {
    await says('page', 'fb1', { text: 'Hello' });
    const l = await onlyLead();
    setClockOffset(25 * HOUR);
    const t = await open(l.id);
    expect(t.chats[0].open).toBe(false);
    expect(t.chats[0].closedAt).toBeTruthy();
    const res = await reply(l.id, t.chats[0].id, 'Hi');
    expect(res.statusCode).toBe(400);
    expect(res.json().error?.message ?? res.body).toContain('no longer allows a reply');
    expect(sent).toHaveLength(0);
  });

  it('allows seven days after someone comes from an ad, and names the ad', async () => {
    await says('instagram', 'ig1', { text: 'Price?', referral: { source: 'ADS', type: 'OPEN_THREAD', ads_context_data: { ad_title: 'Diwali kitchens' } } });
    const l = await onlyLead();
    expect(l.adName).toBe('Diwali kitchens');
    expect((await lines(l.id)).find((x) => x.type === 'instagram')!.body).toBe('Wrote in from your ad “Diwali kitchens”\nPrice?');
    setClockOffset(3 * 24 * HOUR);
    expect((await open(l.id)).chats[0].open).toBe(true);
    // A plain message later does not shorten the time the ad gave.
    await says('instagram', 'ig1', { text: 'Hello?' });
    setClockOffset(5 * 24 * HOUR);
    expect((await open(l.id)).chats[0].open).toBe(true);
  });

  it('refuses a reply that is too long for the app', async () => {
    await says('instagram', 'ig1', { text: 'Hello' });
    const l = await onlyLead();
    const [chat] = await db.select().from(socialChat);
    // 400 Hindi letters are 1,200 bytes.
    expect((await reply(l.id, chat!.id, 'क'.repeat(400))).statusCode).toBe(400);
    expect(sent).toHaveLength(0);
  });

  it('removes a message, and its photo, when the person deletes it', async () => {
    await says('instagram', 'ig1', { text: 'Hello' });
    const mid = await says('instagram', 'ig1', { text: 'My kitchen', attachments: [{ type: 'image', payload: { url: 'https://scontent.fbcdn.net/a.jpg' } }] });
    const l = await onlyLead();
    expect(await db.select().from(document).where(eq(document.leadId, l.id))).toHaveLength(1);
    await hook('instagram', { sender: { id: 'ig1' }, recipient: { id: IG }, message: { mid, is_deleted: true } });
    expect((await lines(l.id)).filter((x) => x.type === 'instagram').map((x) => x.body)).toEqual(['Hello']);
    expect(await db.select().from(document)).toHaveLength(0);
  });

  it('fetches files only from Meta', async () => {
    await says('instagram', 'ig1', { attachments: [{ type: 'image', payload: { url: 'https://fbcdn.net.evil.test/a.jpg' } }, { type: 'image', payload: { url: 'http://scontent.fbcdn.net/a.jpg' } }] });
    const l = await onlyLead();
    expect(fetched.some((u) => u.includes('a.jpg'))).toBe(false);
    expect((await lines(l.id)).find((x) => x.type === 'instagram')!.body).toContain('could not be saved');
  });

  it('shows replies sent from the phone app and counts them as a response, but makes no lead from them alone', async () => {
    await echo('instagram', 'stranger', { text: 'Hi there' });
    expect(await db.select().from(lead)).toHaveLength(0);
    await says('instagram', 'ig1', { text: 'Hello' });
    await echo('instagram', 'ig1', { text: 'Hi Meera' });
    const l = await onlyLead();
    const t = await open(l.id);
    expect(t.messages.at(-1)).toMatchObject({ kind: 'out', inApp: true, body: 'Hi Meera', by: null });
  });

  it('moves a chat to someone already here and archives the empty lead it made', async () => {
    const known = (await call(app, owner, 'POST', '/api/leads', { name: 'Meera S', phone: '9820011111', source: 'website' })).json().lead as { id: string };
    await says('instagram', 'ig1', { text: 'Hello', attachments: [{ type: 'image', payload: { url: 'https://scontent.fbcdn.net/a.jpg' } }] });
    const [chat] = await db.select().from(socialChat);
    const made = chat!.leadId!;
    expect((await call(app, owner, 'GET', '/api/inbox/people?q=Meera%20S')).json().people.map((p: { id: string }) => p.id)).toContain(known.id);
    const res = await call(app, owner, 'POST', `/api/inbox/chats/${chat!.id}/move`, { kind: 'lead', id: known.id });
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json()).toMatchObject({ archived: true, id: known.id });
    expect((await lines(known.id)).some((x) => x.type === 'instagram' && x.outcome === 'received')).toBe(true);
    expect((await db.select().from(document))[0]!.leadId).toBe(known.id);
    expect((await db.select().from(lead).where(eq(lead.id, made)))[0]!.archivedAt).toBeTruthy();
    // The contact made with that lead goes too; the known person's stays.
    expect((await db.select().from(contact)).map((x) => [x.name, Boolean(x.archivedAt)]).sort()).toEqual([['Meera S', false], ['Meera Shah', true]]);
    // The next message goes to the lead they moved it to.
    await says('instagram', 'ig1', { text: 'Again' });
    expect((await lines(known.id)).filter((x) => x.outcome === 'received')).toHaveLength(2);
  });

  it('keeps the first lead when someone has already worked on it', async () => {
    const known = (await call(app, owner, 'POST', '/api/leads', { name: 'Meera S', phone: '9820011111', source: 'website' })).json().lead as { id: string };
    await says('instagram', 'ig1', { text: 'Hello' });
    const [chat] = await db.select().from(socialChat);
    await call(app, owner, 'POST', `/api/leads/${chat!.leadId}/activities`, { type: 'note', body: 'Called them' });
    expect((await call(app, owner, 'POST', `/api/inbox/chats/${chat!.id}/move`, { kind: 'lead', id: known.id })).json().archived).toBe(false);
  });

  it("keeps a chat out of reach of someone who can't see its lead", async () => {
    await says('instagram', 'ig1', { text: 'Hello' });
    const l = await onlyLead();
    const [me] = (await db.execute(sql`select id as user_id from "user" where email = 'owner-sales@example.com'`)).rows as Array<{ user_id: string }>;
    await db.update(lead).set({ ownerId: me!.user_id });
    const [chat] = await db.select().from(socialChat);
    expect((await reply(l.id, chat!.id, 'Hi', 'lead', member)).statusCode).toBe(404);
    expect((await call(app, member, 'POST', `/api/inbox/chats/${chat!.id}/move`, { kind: 'lead', id: l.id })).statusCode).toBe(404);
    expect(sent).toHaveLength(0);
  });

  it('tells the owner about a later message', async () => {
    await says('instagram', 'ig1', { text: 'Hello' });
    const [me] = (await db.execute(sql`select id as user_id from "user" where email = 'owner-sales@example.com'`)).rows as Array<{ user_id: string }>;
    await db.update(lead).set({ ownerId: me!.user_id });
    await says('instagram', 'ig1', { text: 'Anyone there?' });
    expect((await db.select().from(notification).where(eq(notification.kind, 'social')))).toHaveLength(1);
  });

  it('turns messages on for a Page, and says so plainly when Facebook has not allowed it', async () => {
    await db.update(metaPage).set({ messages: false, instagramId: null, instagramName: null });
    const put = (on: boolean) => call(app, owner, 'PUT', `/api/lead-sources/${sourceId}/meta/messages`, { pageId: PAGE, on });
    refuse = { code: 200, message: 'Requires pages_messaging' };
    const no = await put(true);
    expect(no.statusCode).toBe(400);
    expect(no.body).toContain('has not allowed ArchCRM to read messages');
    refuse = null;
    expect((await put(true)).json()).toEqual({ messages: true, instagramName: 'raointeriors' });
    expect(decodeURIComponent(subscribed.at(-1)!)).toContain('leadgen,messages');
    expect((await put(false)).json().messages).toBe(false);
    expect(decodeURIComponent(subscribed.at(-1)!)).not.toContain('messages,');
    expect((await call(app, member, 'PUT', `/api/lead-sources/${sourceId}/meta/messages`, { pageId: PAGE, on: true })).statusCode).toBe(403);
  });
});
