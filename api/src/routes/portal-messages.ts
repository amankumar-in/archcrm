// Messages on the client portal (Zoho's customer portal comments): the client writes from their portal page, the firm
// answers from the contact's record. The firm is told of a client message; the client gets an e-mail of a reply.
import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { clientPortal, contact, membership, portalMessage, role, workspace } from '../db/schema/index.js';
import { env } from '../env.js';
import { now } from '../lib/clock.js';
import { assertCan, requireMember } from '../lib/context.js';
import { notFound } from '../lib/errors.js';
import { emailEnabled, sendMail, simpleEmail } from '../lib/mail.js';
import { notify } from '../lib/notify.js';
import { loadContact } from './contacts.js';
import { rateLimit } from './public.js';

const body = z.object({ body: z.string().trim().min(1, 'Write your message.').max(2000) });

async function portalByToken(token: string) {
  if (!/^[A-Za-z0-9_-]{20,40}$/.test(token)) return null;
  const [row] = await db
    .select({ p: clientPortal, c: contact, w: workspace })
    .from(clientPortal)
    .innerJoin(contact, eq(contact.id, clientPortal.contactId))
    .innerJoin(workspace, eq(workspace.id, clientPortal.workspaceId))
    .where(eq(clientPortal.token, token));
  return row && row.p.enabled ? row : null;
}

const listFor = (contactId: string) =>
  db.select({ id: portalMessage.id, from: portalMessage.from, authorName: portalMessage.authorName, body: portalMessage.body, createdAt: portalMessage.createdAt, readAt: portalMessage.readAt }).from(portalMessage).where(eq(portalMessage.contactId, contactId)).orderBy(asc(portalMessage.createdAt)).limit(300);

export async function portalMessageRoutes(app: FastifyInstance) {
  // ---------- The client, on their portal page ----------
  app.get<{ Params: { token: string } }>('/api/public/portal/:token/messages', async (request, reply) => {
    const row = await portalByToken(request.params.token);
    if (!row) return reply.code(404).send({ message: 'This page is not available.' });
    reply.header('Cache-Control', 'no-store');
    // Opening the page reads the firm's replies (the list still shows which were new).
    const messages = await listFor(row.c.id);
    await db.update(portalMessage).set({ readAt: now() }).where(and(eq(portalMessage.contactId, row.c.id), eq(portalMessage.from, 'firm'), isNull(portalMessage.readAt)));
    return { messages };
  });

  app.post<{ Params: { token: string } }>('/api/public/portal/:token/messages', async (request, reply) => {
    rateLimit(`portal-msg:${request.ip}`, 20);
    const row = await portalByToken(request.params.token);
    if (!row) return reply.code(404).send({ message: 'This page is not available.' });
    const b = body.parse(request.body);
    const [m] = await db.insert(portalMessage).values({ workspaceId: row.w.id, contactId: row.c.id, from: 'client', authorName: row.c.name, body: b.body }).returning();
    // The contact's owner hears about it, else the firm's owners.
    const owners = row.c.ownerId ? [row.c.ownerId] : ((await db.select({ id: membership.userId }).from(membership).innerJoin(role, eq(role.id, membership.roleId)).where(and(eq(membership.workspaceId, row.w.id), eq(membership.status, 'active'), eq(role.key, 'owner')))) as Array<{ id: string }>).map((x) => x.id);
    await notify(owners, { workspaceId: row.w.id, actorId: null, kind: 'mention', action: `${row.c.name} sent a message`, recordType: 'contact', recordLabel: row.c.name, link: `/app/contacts/${row.c.id}`, snippet: b.body.slice(0, 120) }).catch(() => undefined);
    return reply.code(201).send({ message: m });
  });

  // ---------- The firm, on the contact ----------
  app.get<{ Params: { id: string } }>('/api/contacts/:id/portal-messages', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'contacts.view');
    const c = await loadContact(ctx, request.params.id);
    const messages = await listFor(c.id);
    await db.update(portalMessage).set({ readAt: now() }).where(and(eq(portalMessage.contactId, c.id), eq(portalMessage.from, 'client'), isNull(portalMessage.readAt)));
    const [portal] = await db.select({ enabled: clientPortal.enabled, token: clientPortal.token, lastSeenAt: clientPortal.lastSeenAt }).from(clientPortal).where(eq(clientPortal.contactId, c.id));
    return { messages, portal: portal ?? null };
  });

  app.post<{ Params: { id: string } }>('/api/contacts/:id/portal-messages', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'contacts.edit');
    const c = await loadContact(ctx, request.params.id);
    const [portal] = await db.select().from(clientPortal).where(eq(clientPortal.contactId, c.id));
    if (!portal?.enabled) throw notFound('Client portal');
    const b = body.parse(request.body);
    const [m] = await db.insert(portalMessage).values({ workspaceId: ctx.workspace.id, contactId: c.id, from: 'firm', authorName: ctx.user.name, userId: ctx.user.id, body: b.body }).returning();
    // The client gets an e-mail with the reply and their portal link.
    if (c.email && emailEnabled()) {
      const url = `${env.WEB_ORIGINS[0] ?? ''}/portal/${portal.token}`;
      const mail = simpleEmail({ greeting: `Hi ${c.name.split(/\s+/)[0]},`, body: `${ctx.user.name} from ${ctx.workspace.name} wrote: “${b.body.slice(0, 600)}”`, action: 'Reply on your page', url, footer: ctx.workspace.name });
      await sendMail({ to: c.email, subject: `Message from ${ctx.workspace.name}`, ...mail, fromName: `${ctx.user.name}, ${ctx.workspace.name}`, replyTo: { address: ctx.user.email, name: ctx.user.name } }).catch((err) => request.log.warn({ err }, 'Portal reply e-mail failed'));
    }
    return reply.code(201).send({ message: m });
  });

  /** Unread client messages, for the badge on the contact. */
  app.get('/api/portal-messages/unread', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'contacts.view');
    const [r] = (await db.execute(sql`select count(*)::int as n from portal_message where workspace_id = ${ctx.workspace.id} and "from" = 'client' and read_at is null`)).rows as Array<{ n: number }>;
    return { unread: r?.n ?? 0 };
  });
}
