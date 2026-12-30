// Pins with comments on drawings (Procore's markups, Bluebeam's comments): click a spot on a page of a revision, say
// what to change, reply in a thread, resolve when done. The person who uploaded the drawing is told of new pins.
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { documentMarkup, documentResponse, documentRevision, lead, user } from '../db/schema/index.js';
import { filePath } from './media.js';
import { now } from '../lib/clock.js';
import { assertCan, requireMember } from '../lib/context.js';
import { badRequest, forbidden, notFound } from '../lib/errors.js';
import { notify } from '../lib/notify.js';
import { loadDoc } from './documents.js';

const pinBody = z.object({
  revision: z.number().int().min(0),
  page: z.number().int().min(1).max(5000).default(1),
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  body: z.string().trim().min(1, 'Say what to change.').max(2000),
});

const sha256 = (key: string) =>
  new Promise<string>((resolve, reject) => {
    const h = createHash('sha256');
    createReadStream(filePath(key)).on('data', (c) => h.update(c)).on('end', () => resolve(h.digest('hex'))).on('error', reject);
  });

export async function documentMarkupRoutes(app: FastifyInstance) {
  /**
   * Approval certificate (PandaDoc's and DocuSign's certificate of completion): who approved which revision, when,
   * how they were checked, from which address and device, and the SHA-256 of the exact file approved.
   */
  app.get<{ Params: { id: string; responseId: string } }>('/api/documents/:id/certificate/:responseId', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'documents.view');
    const doc = await loadDoc(ctx, request.params.id);
    const [resp] = await db.select().from(documentResponse).where(and(eq(documentResponse.id, z.uuid().parse(request.params.responseId)), eq(documentResponse.documentId, doc.id)));
    if (!resp) throw notFound('Approval');
    const [rev] = await db.select().from(documentRevision).where(and(eq(documentRevision.documentId, doc.id), eq(documentRevision.revision, resp.revision)));
    if (!rev) throw notFound('Revision');
    const [client] = doc.leadId ? await db.select({ name: lead.name, phone: lead.phone }).from(lead).where(eq(lead.id, doc.leadId)) : [];
    const [uploader] = rev.uploadedBy ? await db.select({ name: user.name }).from(user).where(eq(user.id, rev.uploadedBy)) : [];
    const hash = await sha256(rev.storageKey).catch(() => null);
    const w = ctx.workspace;
    return {
      firm: { name: w.legalName || w.name, gstin: w.gstin, address: [w.addressLine, w.city, w.state].filter(Boolean).join(', ') || null },
      document: { id: doc.id, title: doc.title, category: doc.category },
      revision: { revision: rev.revision, label: rev.label, fileName: rev.fileName, sizeBytes: rev.sizeBytes, uploadedAt: rev.createdAt, uploadedBy: uploader?.name ?? null, sha256: hash },
      response: { id: resp.id, decision: resp.decision, name: resp.name, note: resp.note, confirmationText: resp.confirmationText, verifiedBy: resp.verifiedBy, ip: resp.ip, userAgent: resp.userAgent, at: resp.createdAt },
      client: client ? { name: client.name, phoneEnd: client.phone?.slice(-4) ?? '' } : null,
      issuedAt: now(),
    };
  });

  app.get<{ Params: { id: string } }>('/api/documents/:id/markups', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'documents.view');
    const doc = await loadDoc(ctx, request.params.id);
    const { revision } = z.object({ revision: z.coerce.number().int().min(0).optional() }).parse(request.query);
    const rows = await db
      .select({
        id: documentMarkup.id,
        revision: documentMarkup.revision,
        page: documentMarkup.page,
        x: documentMarkup.x,
        y: documentMarkup.y,
        number: documentMarkup.number,
        body: documentMarkup.body,
        parentId: documentMarkup.parentId,
        resolvedAt: documentMarkup.resolvedAt,
        createdBy: documentMarkup.createdBy,
        createdAt: documentMarkup.createdAt,
        authorName: user.name,
      })
      .from(documentMarkup)
      .leftJoin(user, eq(user.id, documentMarkup.createdBy))
      .where(and(eq(documentMarkup.documentId, doc.id), revision === undefined ? undefined : eq(documentMarkup.revision, revision)))
      .orderBy(asc(documentMarkup.createdAt));
    const pins = rows.filter((r) => !r.parentId).map((p) => ({ ...p, replies: rows.filter((r) => r.parentId === p.id) }));
    return { pins, open: pins.filter((p) => !p.resolvedAt).length };
  });

  app.post<{ Params: { id: string } }>('/api/documents/:id/markups', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'documents.view');
    const doc = await loadDoc(ctx, request.params.id);
    const b = pinBody.parse(request.body);
    if (b.revision > doc.currentRevision) throw badRequest('That revision does not exist.');
    const [n] = (await db.execute(sql`select coalesce(max(number), 0)::int + 1 as n from document_markup where document_id = ${doc.id} and revision = ${b.revision} and parent_id is null`)).rows as Array<{ n: number }>;
    const [row] = await db.insert(documentMarkup).values({ ...b, workspaceId: ctx.workspace.id, documentId: doc.id, number: n!.n, createdBy: ctx.user.id }).returning();
    await notify([doc.createdBy], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'comment', action: `marked up the drawing “${doc.title}”`, recordType: 'document', recordLabel: doc.title, link: `/app/documents/${doc.id}?markup=${b.revision}`, snippet: b.body.slice(0, 200) }).catch(() => undefined);
    return reply.code(201).send({ pin: row });
  });

  app.post<{ Params: { id: string; pinId: string } }>('/api/documents/:id/markups/:pinId/replies', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'documents.view');
    const doc = await loadDoc(ctx, request.params.id);
    const { body } = z.object({ body: z.string().trim().min(1, 'Write a reply.').max(2000) }).parse(request.body);
    const [pin] = await db.select().from(documentMarkup).where(and(eq(documentMarkup.id, z.uuid().parse(request.params.pinId)), eq(documentMarkup.documentId, doc.id), isNull(documentMarkup.parentId)));
    if (!pin) throw notFound('Pin');
    const [row] = await db.insert(documentMarkup).values({ workspaceId: ctx.workspace.id, documentId: doc.id, revision: pin.revision, page: pin.page, x: pin.x, y: pin.y, number: pin.number, body, parentId: pin.id, createdBy: ctx.user.id }).returning();
    await notify([pin.createdBy, doc.createdBy], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'comment', action: `replied on pin ${pin.number} of “${doc.title}”`, recordType: 'document', recordLabel: doc.title, link: `/app/documents/${doc.id}?markup=${pin.revision}`, snippet: body.slice(0, 200) }).catch(() => undefined);
    return reply.code(201).send({ reply: row });
  });

  app.patch<{ Params: { id: string; pinId: string } }>('/api/documents/:id/markups/:pinId', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'documents.view');
    const doc = await loadDoc(ctx, request.params.id);
    const b = z.object({ resolved: z.boolean().optional(), x: z.number().min(0).max(1).optional(), y: z.number().min(0).max(1).optional() }).parse(request.body);
    const [pin] = await db.select().from(documentMarkup).where(and(eq(documentMarkup.id, z.uuid().parse(request.params.pinId)), eq(documentMarkup.documentId, doc.id)));
    if (!pin) throw notFound('Pin');
    if ((b.x !== undefined || b.y !== undefined) && pin.createdBy !== ctx.user.id) throw forbidden('Only the person who placed a pin can move it.');
    const [row] = await db
      .update(documentMarkup)
      .set({
        ...(b.resolved === undefined ? {} : b.resolved ? { resolvedAt: now(), resolvedBy: ctx.user.id } : { resolvedAt: null, resolvedBy: null }),
        ...(b.x !== undefined ? { x: b.x } : {}),
        ...(b.y !== undefined ? { y: b.y } : {}),
      })
      .where(eq(documentMarkup.id, pin.id))
      .returning();
    return { pin: row };
  });

  app.delete<{ Params: { id: string; pinId: string } }>('/api/documents/:id/markups/:pinId', async (request) => {
    const ctx = await requireMember(request);
    const doc = await loadDoc(ctx, request.params.id);
    const [pin] = await db.select().from(documentMarkup).where(and(eq(documentMarkup.id, z.uuid().parse(request.params.pinId)), eq(documentMarkup.documentId, doc.id)));
    if (!pin) throw notFound('Pin');
    if (pin.createdBy !== ctx.user.id && ctx.role.key !== 'owner') throw forbidden('Only the person who wrote it, or an owner, can delete it.');
    await db.delete(documentMarkup).where(eq(documentMarkup.id, pin.id));
    return { ok: true };
  });
}
