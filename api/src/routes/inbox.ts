// The WhatsApp inbox (Interakt's shared team inbox, HubSpot's Conversations): every client's WhatsApp thread in one
// list, read per person, with the thread and a reply box. A conversation is the lead or contact itself.
import { and, eq, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { contact, contactActivity, inboxRead, lead, leadActivity, user } from '../db/schema/index.js';
import { now } from '../lib/clock.js';
import { requireMember, type WorkspaceContext } from '../lib/context.js';
import { contactBase, leadBase } from '../lib/counts.js';
import { notFound } from '../lib/errors.js';

const DAY = 86_400_000;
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
  lastReceivedAt: string | null;
  unread: number;
}

async function conversations(ctx: WorkspaceContext): Promise<Row[]> {
  const uid = ctx.user.id;
  const leads = await db
    .select({
      id: lead.id,
      name: lead.name,
      phone: lead.phone,
      ownerId: lead.ownerId,
      ownerName: sql<string | null>`(select name from "user" where id = ${LO})`,
      status: lead.status,
      lastAt: sql<string>`(select max(a.created_at) from lead_activity a where a.lead_id = ${L} and a.type = 'whatsapp')`,
      lastBody: sql<string>`(select a.body from lead_activity a where a.lead_id = ${L} and a.type = 'whatsapp' order by a.created_at desc limit 1)`,
      lastIn: sql<boolean>`(select a.outcome = 'received' from lead_activity a where a.lead_id = ${L} and a.type = 'whatsapp' order by a.created_at desc limit 1)`,
      lastReceivedAt: sql<string | null>`(select max(a.created_at) from lead_activity a where a.lead_id = ${L} and a.type = 'whatsapp' and a.outcome = 'received')`,
      unread: sql<number>`(select count(*)::int from lead_activity a where a.lead_id = ${L} and a.type = 'whatsapp' and a.outcome = 'received' and a.created_at > coalesce((select r.read_at from inbox_read r where r.user_id = ${uid} and r.record_kind = 'lead' and r.record_id = ${L}), 'epoch'))`,
    })
    .from(lead)
    .where(and(leadBase(ctx), sql`exists (select 1 from lead_activity a where a.lead_id = ${L} and a.type = 'whatsapp' and a.outcome is distinct from 'campaign')`));
  const contacts = await db
    .select({
      id: contact.id,
      name: contact.name,
      phone: contact.phone,
      ownerId: contact.ownerId,
      ownerName: sql<string | null>`(select name from "user" where id = ${CO})`,
      lastAt: sql<string>`(select max(a.created_at) from contact_activity a where a.contact_id = ${C} and a.type = 'whatsapp')`,
      lastBody: sql<string>`(select a.body from contact_activity a where a.contact_id = ${C} and a.type = 'whatsapp' order by a.created_at desc limit 1)`,
      lastIn: sql<boolean>`(select a.outcome = 'received' from contact_activity a where a.contact_id = ${C} and a.type = 'whatsapp' order by a.created_at desc limit 1)`,
      lastReceivedAt: sql<string | null>`(select max(a.created_at) from contact_activity a where a.contact_id = ${C} and a.type = 'whatsapp' and a.outcome = 'received')`,
      unread: sql<number>`(select count(*)::int from contact_activity a where a.contact_id = ${C} and a.type = 'whatsapp' and a.outcome = 'received' and a.created_at > coalesce((select r.read_at from inbox_read r where r.user_id = ${uid} and r.record_kind = 'contact' and r.record_id = ${C}), 'epoch'))`,
    })
    .from(contact)
    .where(and(contactBase(ctx), sql`exists (select 1 from contact_activity a where a.contact_id = ${C} and a.type = 'whatsapp' and a.outcome is distinct from 'campaign')`));
  const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null);
  return [
    ...leads.map((r) => ({ kind: 'lead' as const, ...r, lastAt: iso(r.lastAt)!, lastReceivedAt: iso(r.lastReceivedAt), lastIn: Boolean(r.lastIn), unread: Number(r.unread) })),
    ...contacts.map((r) => ({ kind: 'contact' as const, ...r, status: null, lastAt: iso(r.lastAt)!, lastReceivedAt: iso(r.lastReceivedAt), lastIn: Boolean(r.lastIn), unread: Number(r.unread) })),
  ].sort((a, b) => b.lastAt.localeCompare(a.lastAt));
}

const listQuery = z.object({ view: z.enum(['mine', 'unassigned', 'all', 'unread']).default('all'), q: z.string().trim().max(100).optional() });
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
        .where(and(eq(leadActivity.leadId, t.id), sql`${leadActivity.type} in ('whatsapp','note')`))
        .orderBy(leadActivity.createdAt);
      return thread(t.kind, rec, messages);
    }
    const [rec] = await db.select({ id: contact.id, name: contact.name, phone: contact.phone, ownerId: contact.ownerId }).from(contact).where(and(contactBase(ctx), eq(contact.id, t.id)));
    if (!rec) throw notFound('Conversation');
    const messages = await db
      .select({ id: contactActivity.id, type: contactActivity.type, body: contactActivity.body, outcome: contactActivity.outcome, createdAt: contactActivity.createdAt, authorName: user.name })
      .from(contactActivity)
      .leftJoin(user, eq(user.id, contactActivity.createdBy))
      .where(and(eq(contactActivity.contactId, t.id), sql`${contactActivity.type} in ('whatsapp','note')`))
      .orderBy(contactActivity.createdAt);
    return thread(t.kind, { ...rec, status: null, nextFollowUpAt: null, number: null }, messages);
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
}

function thread(
  kind: 'lead' | 'contact',
  rec: { id: string; name: string; phone: string | null; ownerId: string | null; status: string | null; nextFollowUpAt: Date | null; number: number | null },
  messages: Array<{ id: string; type: string; body: string; outcome: string | null; createdAt: Date; authorName: string | null }>,
) {
  const lastIn = [...messages].reverse().find((m) => m.type === 'whatsapp' && m.outcome === 'received');
  return {
    record: { kind, ...rec },
    windowOpen: Boolean(lastIn && now().getTime() - lastIn.createdAt.getTime() < DAY),
    messages: messages.map((m) => ({ id: m.id, kind: m.type === 'note' ? 'note' : m.outcome === 'received' ? 'in' : 'out', body: m.body, at: m.createdAt, by: m.authorName })),
  };
}
