// Pictures on a quotation (PandaDoc's images in a quote, the leader's research): the designer's renders, 360° views and
// 3D models, and site photos, taken from the quotation's project, deal and lead. The team picks which ones the client
// sees and in what order; the client page shows them in the same viewer as the project gallery.
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { and, desc, eq, or, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { document, documentRevision, projectPhoto, quotation, siteMedia, siteRoom, siteVisit } from '../db/schema/index.js';
import { assertCan, requireMember } from '../lib/context.js';
import { notFound } from '../lib/errors.js';
import { filePath, sharedQuote } from './media.js';
import { loadQuote } from './quotations.js';

type Quote = typeof quotation.$inferSelect;
type Kind = 'photo' | 'render' | 'pano' | 'model' | 'video';

export interface QuoteMedia {
  id: string;
  kind: Kind;
  room: string | null;
  caption: string | null;
  fileName: string;
  mimeType: string;
  storageKey: string;
  source: 'upload' | 'visit' | 'document';
  takenAt: string;
}

/** Everything that could go on the quotation, newest first. */
export async function quoteMediaPool(q: Quote): Promise<QuoteMedia[]> {
  const visitLink = or(q.projectId ? eq(siteVisit.projectId, q.projectId) : undefined, q.dealId ? eq(siteVisit.dealId, q.dealId) : undefined, q.leadId ? eq(siteVisit.leadId, q.leadId) : undefined, q.contactId ? eq(siteVisit.contactId, q.contactId) : undefined);
  const docLink = or(q.projectId ? eq(document.projectId, q.projectId) : undefined, q.dealId ? eq(document.dealId, q.dealId) : undefined, q.leadId ? eq(document.leadId, q.leadId) : undefined);
  const [photos, visits, docs] = await Promise.all([
    q.projectId ? db.select().from(projectPhoto).where(and(eq(projectPhoto.projectId, q.projectId), sql`${projectPhoto.receiptId} is null`)).orderBy(desc(projectPhoto.createdAt)) : Promise.resolve([]),
    visitLink
      ? db
          .select({ m: siteMedia, room: siteRoom.name })
          .from(siteMedia)
          .innerJoin(siteVisit, eq(siteVisit.id, siteMedia.visitId))
          .leftJoin(siteRoom, eq(siteRoom.id, siteMedia.roomId))
          .where(and(eq(siteVisit.workspaceId, q.workspaceId), visitLink))
          .orderBy(desc(siteMedia.createdAt))
      : Promise.resolve([]),
    docLink
      ? db
          .select({ d: document, rev: documentRevision })
          .from(document)
          .innerJoin(documentRevision, and(eq(documentRevision.documentId, document.id), eq(documentRevision.revision, document.currentRevision)))
          .where(and(eq(document.workspaceId, q.workspaceId), docLink, or(sql`${documentRevision.mimeType} like 'image/%'`, eq(documentRevision.mimeType, 'model/gltf-binary'))))
      : Promise.resolve([]),
  ]);
  return [
    ...photos.map((ph) => ({ id: `photo:${ph.id}`, kind: ph.kind, room: ph.room, caption: ph.caption, fileName: ph.fileName, mimeType: ph.mimeType, storageKey: ph.storageKey, source: 'upload' as const, takenAt: ph.createdAt.toISOString() })),
    ...visits
      .filter(({ m }) => m.kind === 'photo')
      .map(({ m, room }) => ({ id: `visit:${m.id}`, kind: 'photo' as Kind, room, caption: m.caption, fileName: m.fileName, mimeType: m.mimeType, storageKey: m.storageKey, source: 'visit' as const, takenAt: m.createdAt.toISOString() })),
    ...docs.map(({ d, rev }) => ({
      id: `doc:${d.id}`,
      kind: (rev.mimeType === 'model/gltf-binary' ? 'model' : d.category === 'render' || d.category === '3d_view' ? 'render' : 'photo') as Kind,
      room: null,
      caption: d.title,
      fileName: rev.fileName,
      mimeType: rev.mimeType,
      storageKey: rev.storageKey,
      source: 'document' as const,
      takenAt: rev.createdAt.toISOString(),
    })),
  ].sort((a, b) => b.takenAt.localeCompare(a.takenAt));
}

/** What the quotation shows: the picked ones in order, or by default the designer's renders, 360° views and models. */
export function pickShown(q: Quote, pool: QuoteMedia[]) {
  if (q.mediaIds) return q.mediaIds.map((id) => pool.find((m) => m.id === id)).filter((m): m is QuoteMedia => Boolean(m));
  return pool.filter((m) => m.kind === 'render' || m.kind === 'pano' || m.kind === 'model');
}

const view = (m: QuoteMedia, url: string) => ({ id: m.id, kind: m.kind, room: m.room, caption: m.caption, fileName: m.fileName, source: m.source, takenAt: m.takenAt, url });

async function sendStored(reply: import('fastify').FastifyReply, m: QuoteMedia) {
  const full = filePath(m.storageKey);
  await stat(full).catch(() => {
    throw notFound('File');
  });
  reply.header('Content-Type', m.mimeType);
  reply.header('Cache-Control', 'private, max-age=86400');
  reply.header('Content-Disposition', `inline; filename="${encodeURIComponent(m.fileName)}"`);
  return reply.send(createReadStream(full));
}

export async function quoteMediaRoutes(app: FastifyInstance) {
  app.get<{ Params: { id: string } }>('/api/quotations/:id/media', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.view');
    const q = await loadQuote(ctx, request.params.id);
    const pool = await quoteMediaPool(q);
    const shown = pickShown(q, pool);
    const url = (m: QuoteMedia) => `/api/quotations/${q.id}/media/${encodeURIComponent(m.id)}`;
    return { shown: shown.map((m) => view(m, url(m))), pool: pool.map((m) => view(m, url(m))), picked: Boolean(q.mediaIds) };
  });

  app.put<{ Params: { id: string } }>('/api/quotations/:id/media', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.edit');
    const q = await loadQuote(ctx, request.params.id);
    const { ids } = z.object({ ids: z.array(z.string().max(60)).max(60).nullable() }).parse(request.body);
    const pool = await quoteMediaPool(q);
    const keep = ids ? ids.filter((id) => pool.some((m) => m.id === id)) : null;
    await db.update(quotation).set({ mediaIds: keep }).where(eq(quotation.id, q.id));
    return { ok: true };
  });

  app.get<{ Params: { id: string; mediaId: string } }>('/api/quotations/:id/media/:mediaId', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.view');
    const q = await loadQuote(ctx, request.params.id);
    const m = (await quoteMediaPool(q)).find((x) => x.id === request.params.mediaId);
    if (!m) throw notFound('Picture');
    return sendStored(reply, m);
  });

  // ---------- On the client's quotation page ----------
  app.get<{ Params: { token: string } }>('/api/public/quotations/:token/media', async (request, reply) => {
    const { q } = await sharedQuote(request.params.token);
    reply.header('Cache-Control', 'no-store');
    const shown = pickShown(q, await quoteMediaPool(q));
    return { items: shown.map((m) => view(m, `/api/public/quotations/${request.params.token}/media/${encodeURIComponent(m.id)}`)) };
  });

  app.get<{ Params: { token: string; mediaId: string } }>('/api/public/quotations/:token/media/:mediaId', async (request, reply) => {
    const { q } = await sharedQuote(request.params.token);
    // Only what the quotation shows is served on the public link.
    const m = pickShown(q, await quoteMediaPool(q)).find((x) => x.id === request.params.mediaId);
    if (!m) throw notFound('Picture');
    return sendStored(reply, m);
  });
}

