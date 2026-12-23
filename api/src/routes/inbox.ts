// The inbox (Interakt's shared team inbox, HubSpot's Conversations): every client's WhatsApp, Instagram and Messenger
// messages in one list, read per person, with the thread and a reply box. A conversation is the lead or contact itself.
import { and, desc, eq, or, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { contact, contactActivity, inboxRead, lead, leadActivity, leadSource, metaPage, socialChat, user, whatsappAccount } from '../db/schema/index.js';
import { now } from '../lib/clock.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { contactBase, leadBase } from '../lib/counts.js';
import { notFound } from '../lib/errors.js';
import { env } from '../env.js';
import { metaEnabled } from '../lib/meta.js';
import { chatOpen, chatsOf, moveChat, replyOnSocial, type Chat } from '../lib/social.js';
import { labelOf, leadOptions } from '../modules/lead-options.js';

const DAY = 86_400_000;
const channels = ['whatsapp', 'instagram', 'messenger'] as const;
type Channel = (typeof channels)[number];
const CHAT = sql.raw("('whatsapp', 'instagram', 'messenger')");
// Inside a select list drizzle writes a column without its table, so subqueries name the outer row explicitly.
const L = sql.raw('"lead"."id"');
const LO = sql.raw('"lead"."owner_id"');
const C = sql.raw('"contact"."id"');
const CO = sql.raw('"contact"."owner_id"');

interface Row {
  kind: 'lead' | 'contact';
  id: string;
  name: string;
  phone: string | null;
  ownerId: string | null;
  ownerName: string | null;
  status: string | null;
  lastAt: string;
  lastBody: string;
  lastIn: boolean;
  lastChannel: Channel;
  channels: Channel[];
  lastReceivedAt: string | null;
  unread: number;
}

export async function conversations(ctx: WorkspaceContext): Promise<Row[]> {
  const uid = ctx.user.id;
  const leads = await db
    .select({
      id: lead.id,
      name: lead.name,
      phone: lead.phone,
      ownerId: lead.ownerId,
      ownerName: sql<string | null>`(select name from "user" where id = ${LO})`,
      status: lead.status,
      lastAt: sql<string>`(select max(a.created_at) from lead_activity a where a.lead_id = ${L} and a.type in ${CHAT})`,
      lastBody: sql<string>`(select a.body from lead_activity a where a.lead_id = ${L} and a.type in ${CHAT} order by a.created_at desc limit 1)`,
      lastIn: sql<boolean>`(select a.outcome = 'received' from lead_activity a where a.lead_id = ${L} and a.type in ${CHAT} order by a.created_at desc limit 1)`,
      lastChannel: sql<Channel>`(select a.type from lead_activity a where a.lead_id = ${L} and a.type in ${CHAT} order by a.created_at desc limit 1)`,
      channels: sql<Channel[]>`(select array_agg(distinct a.type) from lead_activity a where a.lead_id = ${L} and a.type in ${CHAT} and coalesce(a.outcome, '') not in ('campaign', 'automation'))`,
      lastReceivedAt: sql<string | null>`(select max(a.created_at) from lead_activity a where a.lead_id = ${L} and a.type in ${CHAT} and a.outcome = 'received')`,
      unread: sql<number>`(select count(*)::int from lead_activity a where a.lead_id = ${L} and a.type in ${CHAT} and a.outcome = 'received' and a.created_at > coalesce((select r.read_at from inbox_read r where r.user_id = ${uid} and r.record_kind = 'lead' and r.record_id = ${L}), 'epoch'))`,
    })
    .from(lead)
    .where(and(leadBase(ctx), sql`exists (select 1 from lead_activity a where a.lead_id = ${L} and a.type in ${CHAT} and coalesce(a.outcome, '') not in ('campaign', 'automation'))`));
  const contacts = await db
    .select({
      id: contact.id,
      name: contact.name,
      phone: contact.phone,
      ownerId: contact.ownerId,
      ownerName: sql<string | null>`(select name from "user" where id = ${CO})`,
      lastAt: sql<string>`(select max(a.created_at) from contact_activity a where a.contact_id = ${C} and a.type in ${CHAT})`,
      lastBody: sql<string>`(select a.body from contact_activity a where a.contact_id = ${C} and a.type in ${CHAT} order by a.created_at desc limit 1)`,
      lastIn: sql<boolean>`(select a.outcome = 'received' from contact_activity a where a.contact_id = ${C} and a.type in ${CHAT} order by a.created_at desc limit 1)`,
      lastChannel: sql<Channel>`(select a.type from contact_activity a where a.contact_id = ${C} and a.type in ${CHAT} order by a.created_at desc limit 1)`,
      channels: sql<Channel[]>`(select array_agg(distinct a.type) from contact_activity a where a.contact_id = ${C} and a.type in ${CHAT} and coalesce(a.outcome, '') not in ('campaign', 'automation'))`,
      lastReceivedAt: sql<string | null>`(select max(a.created_at) from contact_activity a where a.contact_id = ${C} and a.type in ${CHAT} and a.outcome = 'received')`,
      unread: sql<number>`(select count(*)::int from contact_activity a where a.contact_id = ${C} and a.type in ${CHAT} and a.outcome = 'received' and a.created_at > coalesce((select r.read_at from inbox_read r where r.user_id = ${uid} and r.record_kind = 'contact' and r.record_id = ${C}), 'epoch'))`,
    })
    .from(contact)
    .where(and(contactBase(ctx), sql`exists (select 1 from contact_activity a where a.contact_id = ${C} and a.type in ${CHAT} and coalesce(a.outcome, '') not in ('campaign', 'automation'))`));
  const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null);
  return [
    ...leads.map((r) => ({ kind: 'lead' as const, ...r, lastAt: iso(r.lastAt)!, lastReceivedAt: iso(r.lastReceivedAt), lastIn: Boolean(r.lastIn), unread: Number(r.unread) })),
    ...contacts.map((r) => ({ kind: 'contact' as const, ...r, status: null, lastAt: iso(r.lastAt)!, lastReceivedAt: iso(r.lastReceivedAt), lastIn: Boolean(r.lastIn), unread: Number(r.unread) })),
  ].sort((a, b) => b.lastAt.localeCompare(a.lastAt));
}

const listQuery = z.object({ view: z.enum(['mine', 'unassigned', 'all', 'unread']).default('all'), channel: z.enum(channels).optional(), q: z.string().trim().max(100).optional() });
const target = z.object({ kind: z.enum(['lead', 'contact']), id: z.uuid() });

export async function inboxRoutes(app: FastifyInstance) {
  app.get('/api/inbox', async (request) => {
    const ctx = await requireMember(request);
    const q = listQuery.parse(request.query);
    let rows = await conversations(ctx);
    const total = rows.reduce((n, r) => n + (r.unread > 0 ? 1 : 0), 0);
    if (q.view === 'mine') rows = rows.filter((r) => r.ownerId === ctx.user.id);
    if (q.view === 'unassigned') rows = rows.filter((r) => !r.ownerId);
    if (q.view === 'unread') rows = rows.filter((r) => r.unread > 0);
    if (q.channel) rows = rows.filter((r) => r.channels.includes(q.channel!));
    if (q.q) {
      const t = q.q.toLowerCase();
      const digits = q.q.replace(/\D/g, '');
      rows = rows.filter((r) => r.name.toLowerCase().includes(t) || (digits.length >= 3 && (r.phone ?? '').includes(digits)) || r.lastBody.toLowerCase().includes(t));
    }
    const nowMs = now().getTime();
    return { conversations: rows.map((r) => ({ ...r, windowOpen: Boolean(r.lastReceivedAt && nowMs - new Date(r.lastReceivedAt).getTime() < DAY) })), unreadConversations: total };
  });

  /** For the menu badge: how many conversations have unread replies for this person. */
  app.get('/api/inbox/unread', async (request) => {
    const ctx = await requireMember(request);
    const rows = await conversations(ctx);
    return { unread: rows.filter((r) => r.unread > 0).length };
  });

  app.get<{ Params: { kind: string; id: string } }>('/api/inbox/:kind/:id', async (request) => {
    const ctx = await requireMember(request);
    const t = target.parse(request.params);
    if (t.kind === 'lead') {
      const [rec] = await db.select({ id: lead.id, name: lead.name, phone: lead.phone, ownerId: lead.ownerId, status: lead.status, nextFollowUpAt: lead.nextFollowUpAt, number: lead.number }).from(lead).where(and(leadBase(ctx), eq(lead.id, t.id)));
      if (!rec) throw notFound('Conversation');
      const messages = await db
        .select({ id: leadActivity.id, type: leadActivity.type, body: leadActivity.body, outcome: leadActivity.outcome, createdAt: leadActivity.createdAt, authorName: user.name })
        .from(leadActivity)
        .leftJoin(user, eq(user.id, leadActivity.createdBy))
        .where(and(eq(leadActivity.leadId, t.id), sql`${leadActivity.type} in ('whatsapp','instagram','messenger','note')`))
        .orderBy(leadActivity.createdAt);
      return thread(t.kind, rec, messages, await chatsOf(t), await hasNumber(ctx.workspace.id));
    }
    const [rec] = await db.select({ id: contact.id, name: contact.name, phone: contact.phone, ownerId: contact.ownerId }).from(contact).where(and(contactBase(ctx), eq(contact.id, t.id)));
    if (!rec) throw notFound('Conversation');
    const messages = await db
      .select({ id: contactActivity.id, type: contactActivity.type, body: contactActivity.body, outcome: contactActivity.outcome, createdAt: contactActivity.createdAt, authorName: user.name })
      .from(contactActivity)
      .leftJoin(user, eq(user.id, contactActivity.createdBy))
      .where(and(eq(contactActivity.contactId, t.id), sql`${contactActivity.type} in ('whatsapp','instagram','messenger','note')`))
      .orderBy(contactActivity.createdAt);
    return thread(t.kind, { ...rec, status: null, nextFollowUpAt: null, number: null }, messages, await chatsOf(t), await hasNumber(ctx.workspace.id));
  });

  app.post<{ Params: { kind: string; id: string } }>('/api/inbox/:kind/:id/read', async (request) => {
    const ctx = await requireMember(request);
    const t = target.parse(request.params);
    await db
      .insert(inboxRead)
      .values({ userId: ctx.user.id, recordKind: t.kind, recordId: t.id, readAt: now() })
      .onConflictDoUpdate({ target: [inboxRead.userId, inboxRead.recordKind, inboxRead.recordId], set: { readAt: now() } });
    return { ok: true };
  });

  /** Reply on Instagram or Messenger, in the chat the person wrote in. WhatsApp replies go through the record's activities. */
  app.post<{ Params: { kind: string; id: string } }>('/api/inbox/:kind/:id/reply', async (request, reply) => {
    const ctx = await requireMember(request);
    const t = target.parse(request.params);
    assertCan(ctx, t.kind === 'lead' ? 'leads.view' : 'contacts.edit');
    const b = z.object({ chatId: z.uuid(), body: z.string().trim().min(1, 'Write a reply first.').max(4000) }).parse(request.body);
    await loadTarget(ctx, t);
    const chat = (await chatsOf(t)).find((c) => c.id === b.chatId);
    if (!chat) throw notFound('Conversation');
    const id = await replyOnSocial(chat, b.body, ctx.user.id);
    if (t.kind === 'lead') {
      // As with any first message sent, a new lead moves to Attempting contact.
      const [moved] = await db.update(lead).set({ status: 'attempting', updatedAt: now() }).where(and(eq(lead.id, t.id), eq(lead.status, 'new'))).returning({ id: lead.id });
      if (moved) await db.insert(leadActivity).values({ workspaceId: ctx.workspace.id, leadId: t.id, createdBy: ctx.user.id, type: 'status', body: `Moved from ${labelOf(leadOptions.statuses, 'new')} to ${labelOf(leadOptions.statuses, 'attempting')}` });
      else await db.update(lead).set({ updatedAt: now() }).where(eq(lead.id, t.id));
    }
    return reply.code(201).send({ id });
  });

  /** Which apps' messages arrive here, and where someone who may change settings connects the others. */
  app.get('/api/inbox/channels', async (request) => {
    const ctx = await requireMember(request);
    const ws = ctx.workspace.id;
    const [wa] = await db.select({ id: whatsappAccount.id }).from(whatsappAccount).where(eq(whatsappAccount.workspaceId, ws)).limit(1);
    const pages = await db.select({ name: metaPage.pageName, instagram: metaPage.instagramName, instagramId: metaPage.instagramId }).from(metaPage).where(and(eq(metaPage.workspaceId, ws), eq(metaPage.subscribed, true), eq(metaPage.messages, true)));
    const [source] = await db.select({ id: leadSource.id }).from(leadSource).where(and(eq(leadSource.workspaceId, ws), sql`${leadSource.kind} like 'meta%'`)).limit(1);
    const insta = pages.find((p) => p.instagramId);
    const ready = metaEnabled() && env.META_MESSAGES === 'on';
    const social = source ? `/app/settings/lead-sources/${source.id}` : '/app/settings/lead-sources';
    return {
      mayConnect: ctx.permissions.has('settings.workspace'),
      channels: [
        { key: 'whatsapp', connected: Boolean(wa), name: null, ready: true, to: '/app/settings/whatsapp' },
        { key: 'instagram', connected: Boolean(insta), name: insta?.instagram ? `@${insta.instagram}` : null, ready, to: social },
        { key: 'messenger', connected: pages.length > 0, name: pages[0]?.name ?? null, ready, to: social },
      ],
    };
  });

  /** Leads and contacts a chat could belong to, by name or number. */
  app.get('/api/inbox/people', async (request) => {
    const ctx = await requireMember(request);
    const { q } = z.object({ q: z.string().trim().min(2).max(100) }).parse(request.query);
    const like = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
    const digits = q.replace(/\D/g, '');
    const match = (name: unknown, phone: unknown, username: unknown) => or(sql`${name} ilike ${like}`, sql`${username} ilike ${like}`, digits.length >= 4 ? sql`${phone} like ${`%${digits}%`}` : undefined);
    const leads = ctx.permissions.has('leads.view') ? await db.select({ id: lead.id, name: lead.name, phone: lead.phone, city: lead.city }).from(lead).where(and(leadBase(ctx), match(lead.name, lead.phone, lead.email))).orderBy(desc(lead.updatedAt)).limit(10) : [];
    const contacts = ctx.permissions.has('contacts.view') ? await db.select({ id: contact.id, name: contact.name, phone: contact.phone, city: contact.city }).from(contact).where(and(contactBase(ctx), match(contact.name, contact.phone, contact.email))).orderBy(desc(contact.updatedAt)).limit(10) : [];
    return { people: [...leads.map((x) => ({ kind: 'lead', ...x })), ...contacts.map((x) => ({ kind: 'contact', ...x }))] };
  });

  /** The person writing is someone already here: move the chat to that lead or contact. */
  app.post<{ Params: { chatId: string } }>('/api/inbox/chats/:chatId/move', async (request) => {
    const ctx = await requireMember(request);
    const to = target.parse(request.body);
    const chatId = z.uuid().safeParse(request.params.chatId);
    const [chat] = chatId.success ? await db.select().from(socialChat).where(and(eq(socialChat.id, chatId.data), eq(socialChat.workspaceId, ctx.workspace.id))) : [];
    if (!chat || (!chat.leadId && !chat.contactId)) throw notFound('Conversation');
    const from = chat.leadId ? { kind: 'lead' as const, id: chat.leadId } : { kind: 'contact' as const, id: chat.contactId! };
    // Both sides must be records this person may change.
    for (const t of [from, to]) {
      assertCan(ctx, t.kind === 'lead' ? 'leads.edit' : 'contacts.edit');
      await loadTarget(ctx, t);
    }
    return { ...(await moveChat(chat, to, ctx.user.id)), kind: to.kind, id: to.id };
  });
}

async function loadTarget(ctx: WorkspaceContext, t: z.infer<typeof target>) {
  const [rec] = t.kind === 'lead' ? await db.select({ id: lead.id }).from(lead).where(and(leadBase(ctx), eq(lead.id, t.id))) : await db.select({ id: contact.id }).from(contact).where(and(contactBase(ctx), eq(contact.id, t.id)));
  if (!rec) throw notFound('Conversation');
}

const hasNumber = async (workspaceId: string) => (await db.select({ id: whatsappAccount.id }).from(whatsappAccount).where(eq(whatsappAccount.workspaceId, workspaceId)).limit(1)).length > 0;

function thread(
  kind: 'lead' | 'contact',
  rec: { id: string; name: string; phone: string | null; ownerId: string | null; status: string | null; nextFollowUpAt: Date | null; number: number | null },
  messages: Array<{ id: string; type: string; body: string; outcome: string | null; createdAt: Date; authorName: string | null }>,
  chats: Chat[],
  /** The organization has its own number connected, so a message can have gone from here. */
  connected: boolean,
) {
  const received = [...messages].reverse().filter((m) => m.type !== 'note' && m.outcome === 'received');
  const lastWa = received.find((m) => m.type === 'whatsapp');
  // The reply goes where the person last wrote; before they write at all, where the firm last did.
  const last = received[0] ?? [...messages].reverse().find((m) => m.type !== 'note');
  return {
    record: { kind, ...rec },
    windowOpen: Boolean(lastWa && now().getTime() - lastWa.createdAt.getTime() < DAY),
    channel: (last?.type ?? 'whatsapp') as Channel,
    chats: chats.map((c) => ({ id: c.id, channel: c.channel, name: c.name, username: c.username, open: chatOpen(c), closedAt: chatOpen(c) ? null : c.replyUntil })),
    messages: messages.map((m) => ({ id: m.id, kind: m.type === 'note' ? 'note' : m.outcome === 'received' ? 'in' : 'out', channel: m.type === 'note' ? null : m.type, inApp: m.outcome === 'sent_in_app', opened: m.type === 'whatsapp' && (m.outcome === 'opened' || (m.outcome === null && !connected)), campaign: m.outcome === 'campaign', automation: m.outcome === 'automation', body: m.body, at: m.createdAt, by: m.authorName })),
  };
}
