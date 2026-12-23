import { now } from '../lib/clock.js';
// Photos and videos for site visits, stored on disk (UPLOAD_DIR) and served only to members who can see the visit.
import { randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import multipart from '@fastify/multipart';
import { and, asc, desc, eq, gt, inArray } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { dealActivity, purchaseEvent, quotation, quotationAttachment, quotationItem, siteMedia, siteRoom, siteVisit, workspace } from '../db/schema/index.js';
import { ownerIds, logPurchase } from '../lib/purchase-log.js';
import { lineAmount } from '../modules/quote-math.js';
import { applyStatus, quoteNumber, quoteView, recalcQuote } from './quotations.js';
import { notify } from '../lib/notify.js';
import { env } from '../env.js';
import { assertCan, requireMember } from '../lib/context.js';
import { badRequest, HttpError, notFound } from '../lib/errors.js';
import { capturedAt, hasChangeId } from '../lib/sent-changes.js';
import { loadVisit } from './visits.js';

const PHOTO_MAX = 20 * 1024 * 1024; // 20 MB
const VIDEO_MAX = 200 * 1024 * 1024; // 200 MB, about two minutes of phone video

const types: Record<string, { kind: 'photo' | 'video' | 'audio'; ext: string }> = {
  'image/jpeg': { kind: 'photo', ext: 'jpg' },
  'image/png': { kind: 'photo', ext: 'png' },
  'image/webp': { kind: 'photo', ext: 'webp' },
  'image/heic': { kind: 'photo', ext: 'heic' },
  'image/heif': { kind: 'photo', ext: 'heif' },
  'video/mp4': { kind: 'video', ext: 'mp4' },
  'video/quicktime': { kind: 'video', ext: 'mov' },
  'video/webm': { kind: 'video', ext: 'webm' },
  'video/3gpp': { kind: 'video', ext: '3gp' },
  // Voice notes recorded in the browser (Chrome and Android: WebM/Opus; Safari and iPhone: MP4/AAC).
  'audio/webm': { kind: 'audio', ext: 'webm' },
  'audio/ogg': { kind: 'audio', ext: 'ogg' },
  'audio/mp4': { kind: 'audio', ext: 'm4a' },
  'audio/x-m4a': { kind: 'audio', ext: 'm4a' },
  'audio/aac': { kind: 'audio', ext: 'aac' },
  'audio/mpeg': { kind: 'audio', ext: 'mp3' },
};

export const root = path.resolve(env.UPLOAD_DIR);
export const filePath = (key: string) => {
  const full = path.resolve(root, key);
  if (!full.startsWith(root + path.sep)) throw new Error('Bad storage key');
  return full;
};

async function loadMedia(request: Parameters<typeof requireMember>[0], id: string) {
  const ctx = await requireMember(request);
  assertCan(ctx, 'site_visits.view');
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) throw notFound('File');
  const [row] = await db.select().from(siteMedia).where(and(eq(siteMedia.id, parsed.data), eq(siteMedia.workspaceId, ctx.workspace.id)));
  if (!row) throw notFound('File');
  await loadVisit(ctx, row.visitId); // applies the role's record access
  return { ctx, row };
}

/** A quotation shared by link, with its firm; drafts, held quotes and expired links are not served. */
export async function sharedQuote(token: string) {
  if (!/^[A-Za-z0-9_-]{20,40}$/.test(token)) throw notFound('Quotation');
  const [row] = await db.select({ q: quotation, w: workspace }).from(quotation).innerJoin(workspace, eq(workspace.id, quotation.workspaceId)).where(eq(quotation.shareToken, token));
  if (!row || row.q.status === 'draft' || row.q.status === 'pending_approval' || row.q.status === 'approved') throw notFound('Quotation');
  // A link past its expiry date stops working (Zoho's Link Expiration Date).
  if (row.q.shareExpiresOn && row.q.shareExpiresOn < new Date(now().getTime() + 330 * 60_000).toISOString().slice(0, 10)) throw new HttpError(410, 'link_expired', 'This link has expired. Ask for a new one.');
  return row;
}

export async function mediaRoutes(app: FastifyInstance) {
  await app.register(multipart, { limits: { fileSize: VIDEO_MAX, files: 1, fields: 12 } });

  app.get<{ Params: { id: string } }>('/api/site-visits/:id/media', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'site_visits.view');
    const visit = await loadVisit(ctx, request.params.id);
    const media = await db
      .select({ id: siteMedia.id, kind: siteMedia.kind, fileName: siteMedia.fileName, mimeType: siteMedia.mimeType, sizeBytes: siteMedia.sizeBytes, caption: siteMedia.caption, roomId: siteMedia.roomId, sketchOf: siteMedia.sketchOf, createdAt: siteMedia.createdAt })
      .from(siteMedia)
      .where(eq(siteMedia.visitId, visit.id))
      .orderBy(asc(siteMedia.createdAt));
    return { media };
  });

  app.post<{ Params: { id: string } }>('/api/site-visits/:id/media', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'site_visits.edit');
    const visit = await loadVisit(ctx, request.params.id);
    const file = await request.file();
    if (!file) throw badRequest('Choose a photo or video.');
    const type = types[file.mimetype];
    if (!type) {
      file.file.resume();
      throw badRequest('Only photos (JPG, PNG, WebP, HEIC), videos (MP4, MOV, WebM) and voice notes can be added.');
    }
    const fields = file.fields as Record<string, { value?: string } | undefined>;
    // A phone numbers the file itself, so sending it again after a lost answer gives back the first copy.
    const id = z.uuid().safeParse(fields.id?.value).data;
    if (id) {
      const [have] = await db.select().from(siteMedia).where(eq(siteMedia.id, id));
      if (have) {
        file.file.resume();
        if (have.visitId !== visit.id) throw badRequest('This file number was already used.');
        return { media: have };
      }
    }
    // Sent later from a phone: a room or photo deleted meanwhile must not lose the file, so it goes on the visit itself.
    const late = hasChangeId(request);
    let roomId = fields.roomId?.value || null;
    // A 360 photo is an ordinary image marked as a panorama; a sketch is a marked-up copy of a photo on this visit.
    const pano = fields.pano?.value === '1' && type.kind === 'photo';
    let sketchOf = fields.sketchOf?.value || null;
    if (sketchOf) {
      const [orig] = await db.select({ id: siteMedia.id }).from(siteMedia).where(and(eq(siteMedia.id, sketchOf), eq(siteMedia.visitId, visit.id)));
      if (!orig && late) sketchOf = null;
      else if (!orig) {
        file.file.resume();
        throw badRequest('That photo is not part of this visit.');
      }
    }
    if (roomId) {
      const [room] = await db.select({ id: siteRoom.id }).from(siteRoom).where(and(eq(siteRoom.id, roomId), eq(siteRoom.visitId, visit.id)));
      if (!room && late) roomId = null;
      else if (!room) {
        file.file.resume();
        throw badRequest('That room is not part of this visit.');
      }
    }
    const key = path.join(ctx.workspace.id, `${randomUUID()}.${type.ext}`);
    const target = filePath(key);
    await mkdir(path.dirname(target), { recursive: true });
    await pipeline(file.file, createWriteStream(target));
    const max = type.kind === 'photo' ? (pano ? 3 * PHOTO_MAX : PHOTO_MAX) : VIDEO_MAX;
    const { size } = await stat(target);
    if (file.file.truncated || size > max) {
      await rm(target, { force: true });
      throw new HttpError(413, 'too_large', type.kind === 'photo' ? (pano ? '360 photos can be up to 60 MB.' : 'Photos can be up to 20 MB.') : type.kind === 'audio' ? 'Voice notes can be up to 200 MB.' : 'Videos can be up to 200 MB. Record a shorter clip.');
    }
    const [created] = await db
      .insert(siteMedia)
      .values({
        ...(id ? { id } : {}),
        createdAt: capturedAt(request),
        workspaceId: ctx.workspace.id,
        visitId: visit.id,
        roomId,
        kind: pano ? 'pano' : type.kind,
        sketchOf,
        fileName: file.filename.slice(0, 200) || `${type.kind}.${type.ext}`,
        mimeType: file.mimetype,
        sizeBytes: size,
        storageKey: key,
        caption: fields.caption?.value?.slice(0, 300) || null,
        createdBy: ctx.user.id,
      })
      .returning();
    await db.update(siteVisit).set({ updatedAt: now() }).where(eq(siteVisit.id, visit.id));
    return reply.code(201).send({ media: created });
  });

  // ---------- Firm logo ----------
  const logoTypes: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };

  app.post('/api/workspace/logo', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const file = await request.file();
    if (!file) throw badRequest('Choose an image.');
    const ext = logoTypes[file.mimetype];
    if (!ext) {
      file.file.resume();
      throw badRequest('Use a PNG, JPG or WebP image for the logo.');
    }
    const key = path.join(ctx.workspace.id, `logo-${randomUUID()}.${ext}`);
    const target = filePath(key);
    await mkdir(path.dirname(target), { recursive: true });
    await pipeline(file.file, createWriteStream(target));
    const { size } = await stat(target);
    if (size > 2 * 1024 * 1024) {
      await rm(target, { force: true });
      throw new HttpError(413, 'too_large', 'The logo can be up to 2 MB.');
    }
    const old = ctx.workspace.logoKey;
    await db.update(workspace).set({ logoKey: key }).where(eq(workspace.id, ctx.workspace.id));
    if (old) await rm(filePath(old), { force: true });
    return reply.code(201).send({ ok: true });
  });

  // ---------- Client's view-only quotation link (no sign-in) ----------

  app.get<{ Params: { token: string } }>('/api/public/quotations/:token', async (request, reply) => {
    const { q, w } = await sharedQuote(request.params.token);
    reply.header('Cache-Control', 'no-store');
    reply.header('X-Robots-Tag', 'noindex');
    // The first open tells the team the client has seen it, as Zoho's "Viewed" does.
    if (!q.viewedAt) {
      await db.update(quotation).set({ viewedAt: now() }).where(eq(quotation.id, q.id));
      await logPurchase(w.id, 'quotation', q.id, 'Client opened the quotation link', null);
      await notify([q.createdBy, q.salespersonId], { workspaceId: w.id, actorId: null, kind: 'viewed', action: `${q.clientName} opened the quotation, ₹${q.total.toLocaleString('en-IN')}`, recordType: 'quotation', recordLabel: `${quoteNumber(q.number, q.version, w.quotePrefix)} ${q.title}`, link: `/app/quotations/${q.id}` });
    }
    const view = await quoteView(w, q);
    const { createdBy: _c, contactId: _ct, dealId: _d, workspaceId: _w, salespersonId: _s, templateId: _t, submittedBy: _sb, approvedBy: _ab, plans: _pl, ...quote } = view.quotation;
    const [files, comments] = await Promise.all([
      db.select({ id: quotationAttachment.id, fileName: quotationAttachment.fileName, mimeType: quotationAttachment.mimeType, sizeBytes: quotationAttachment.sizeBytes }).from(quotationAttachment).where(and(eq(quotationAttachment.quotationId, q.id), eq(quotationAttachment.shared, true))),
      db.select({ text: purchaseEvent.text, at: purchaseEvent.at }).from(purchaseEvent).where(and(eq(purchaseEvent.entity, 'quotation'), eq(purchaseEvent.entityId, q.id), eq(purchaseEvent.kind, 'client'))).orderBy(asc(purchaseEvent.at)),
    ]);
    // "Hide zero-value line items" keeps ₹0 lines off the client's copy (they stay in the editor).
    const items = w.quoteHideZero ? view.items.filter((i) => Number(i.amount) > 0) : view.items;
    // An old link leads on to the newest version the client has been sent, where that one has a link of its own.
    const [newer] = q.status === 'superseded'
      ? await db.select({ status: quotation.status, token: quotation.shareToken }).from(quotation).where(and(eq(quotation.workspaceId, w.id), eq(quotation.number, q.number), gt(quotation.version, q.version), inArray(quotation.status, ['sent', 'accepted']))).orderBy(desc(quotation.version)).limit(1)
      : [];
    return { ...view, items, quotation: quote, attachments: files, comments, canDecide: w.quoteClientAccept, newer: newer?.token ?? null };
  });

  /** The client asks a question before deciding (PandaDoc's comment, Zoho's portal message): the team is told. */
  app.post<{ Params: { token: string } }>('/api/public/quotations/:token/question', async (request) => {
    const { q, w } = await sharedQuote(request.params.token);
    const body = z.object({ name: z.string().trim().min(1, 'Enter your name.').max(120), message: z.string().trim().min(1, 'Write your question.').max(2000) }).parse(request.body);
    await notify([q.createdBy, q.salespersonId, ...(await ownerIds(w.id))], { workspaceId: w.id, actorId: null, kind: 'comment', action: `${q.clientName} asked about the quotation, ₹${q.total.toLocaleString('en-IN')}`, recordType: 'quotation', recordLabel: `${quoteNumber(q.number, q.version, w.quotePrefix)} ${q.title}`, link: `/app/quotations/${q.id}`, snippet: body.message });
    if (q.dealId) await db.insert(dealActivity).values({ workspaceId: w.id, dealId: q.dealId, type: 'note', body: `Question on quotation ${quoteNumber(q.number, q.version, w.quotePrefix)} from ${body.name} (client link): ${body.message}`, createdBy: null });
    await db.insert(purchaseEvent).values({ workspaceId: w.id, entity: 'quotation', entityId: q.id, kind: 'client', text: `${body.name}: ${body.message}`, userId: null });
    return { ok: true };
  });

  /** The client accepts (typing their name and signing) or declines on the link, and picks optional lines. */
  app.post<{ Params: { token: string } }>('/api/public/quotations/:token/decision', async (request) => {
    const { q, w } = await sharedQuote(request.params.token);
    const body = z
      .object({
        decision: z.enum(['accepted', 'rejected']),
        name: z.string().trim().min(1, 'Enter your name.').max(120),
        comment: z.string().trim().max(1000).optional(),
        /** PNG data URL from the signature pad. */
        signature: z.string().max(300_000).regex(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/, 'Sign again.').optional(),
        /** Optional lines the client chose to include. */
        optionalIds: z.array(z.uuid()).max(200).optional(),
        /** New quantities for lines the firm let the client change. */
        quantities: z.record(z.uuid(), z.number().positive().max(1_000_000)).optional(),
      })
      .parse(request.body);
    if (!w.quoteClientAccept) throw badRequest('Please call us to confirm this quotation.');
    if (q.status !== 'sent') throw badRequest(q.status === 'accepted' ? 'This quotation is already accepted.' : 'This quotation can no longer be accepted or declined.');
    if (q.validUntil && q.validUntil < now().toISOString().slice(0, 10)) throw badRequest('This quotation has expired. Ask for a fresh one.');
    let current = q;
    if (body.decision === 'accepted') {
      if (body.optionalIds) {
        const picked = new Set(body.optionalIds);
        const optional = await db.select({ id: quotationItem.id }).from(quotationItem).where(and(eq(quotationItem.quotationId, q.id), eq(quotationItem.optional, true)));
        for (const o of optional) await db.update(quotationItem).set({ selected: picked.has(o.id) }).where(eq(quotationItem.id, o.id));
      }
      if (body.quantities) {
        const editable = await db.select().from(quotationItem).where(and(eq(quotationItem.quotationId, q.id), eq(quotationItem.clientQty, true)));
        for (const it of editable) {
          const qty = body.quantities[it.id];
          if (qty && qty !== Number(it.quantity)) await db.update(quotationItem).set({ quantity: qty, amount: lineAmount({ quantity: qty, rate: Number(it.rate), discountPercent: Number(it.discountPercent), discountAmount: it.discountAmount, gstRate: Number(it.gstRate) }) }).where(eq(quotationItem.id, it.id));
        }
      }
      await db.update(quotation).set({ signedName: body.name, signature: body.signature ?? null, signedAt: now() }).where(eq(quotation.id, q.id));
      current = await recalcQuote(w, { ...q, signedName: body.name });
    }
    const updated = await applyStatus(w, null, current, body.decision, body.decision === 'accepted', body.comment ? `${body.name}: “${body.comment}”` : body.name);
    return { status: updated.status };
  });

  app.get<{ Params: { token: string; fileId: string } }>('/api/public/quotations/:token/files/:fileId', async (request, reply) => {
    const { q } = await sharedQuote(request.params.token);
    const id = z.uuid().safeParse(request.params.fileId);
    if (!id.success) throw notFound('File');
    const [f] = await db.select().from(quotationAttachment).where(and(eq(quotationAttachment.id, id.data), eq(quotationAttachment.quotationId, q.id), eq(quotationAttachment.shared, true)));
    if (!f) throw notFound('File');
    reply.header('Content-Type', f.mimeType);
    reply.header('Content-Disposition', `inline; filename="${f.fileName.replace(/"/g, '')}"`);
    return reply.send(createReadStream(filePath(f.storageKey)));
  });

  app.get<{ Params: { token: string } }>('/api/public/quotations/:token/logo', async (request, reply) => {
    const { w } = await sharedQuote(request.params.token);
    if (!w.logoKey) throw notFound('Logo');
    const full = filePath(w.logoKey);
    const ext = path.extname(full).slice(1);
    reply.header('Content-Type', ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg');
    reply.header('Cache-Control', 'private, max-age=300');
    return reply.send(createReadStream(full));
  });

  app.get('/api/workspace/logo', async (request, reply) => {
    const ctx = await requireMember(request);
    if (!ctx.workspace.logoKey) throw notFound('Logo');
    const full = filePath(ctx.workspace.logoKey);
    // A logo whose file is gone is "not found", not a server error.
    if (!(await stat(full).catch(() => null))) throw notFound('Logo');
    const ext = path.extname(full).slice(1);
    reply.header('Content-Type', ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg');
    reply.header('Cache-Control', 'private, max-age=300');
    return reply.send(createReadStream(full));
  });

  app.delete('/api/workspace/logo', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    if (ctx.workspace.logoKey) {
      await db.update(workspace).set({ logoKey: null }).where(eq(workspace.id, ctx.workspace.id));
      await rm(filePath(ctx.workspace.logoKey), { force: true });
    }
    return reply.code(204).send();
  });

  /** Streams the file. Supports Range so videos can seek on phones. */
  app.get<{ Params: { id: string } }>('/api/media/:id', async (request, reply) => {
    const { row } = await loadMedia(request, request.params.id);
    const full = filePath(row.storageKey);
    const { size } = await stat(full).catch(() => {
      throw notFound('File');
    });
    reply.header('Content-Type', row.mimeType);
    reply.header('Cache-Control', 'private, max-age=86400');
    reply.header('Accept-Ranges', 'bytes');
    reply.header('Content-Disposition', `inline; filename="${encodeURIComponent(row.fileName)}"`);
    const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range ?? '');
    if (range) {
      const start = range[1] ? Number(range[1]) : 0;
      const end = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
      if (start >= size || start > end) return reply.code(416).header('Content-Range', `bytes */${size}`).send();
      reply.code(206).header('Content-Range', `bytes ${start}-${end}/${size}`).header('Content-Length', end - start + 1);
      return reply.send(createReadStream(full, { start, end }));
    }
    reply.header('Content-Length', size);
    return reply.send(createReadStream(full));
  });

  app.delete<{ Params: { id: string } }>('/api/media/:id', async (request, reply) => {
    const { ctx, row } = await loadMedia(request, request.params.id);
    assertCan(ctx, 'site_visits.edit');
    await db.delete(siteMedia).where(eq(siteMedia.id, row.id));
    await rm(filePath(row.storageKey), { force: true });
    return reply.code(204).send();
  });
}
