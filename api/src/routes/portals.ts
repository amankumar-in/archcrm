// The client's and vendor's pages: their settings, choosing the photos a client sees, the logo on them, and the
// vendor's side of an order (decline, and progress with photos), all on links that need no sign-in.
import { randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import multipart from '@fastify/multipart';
import { and, eq, inArray, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { clientPortal, project, projectPhoto, purchaseOrder, vendorUpdate, workspace } from '../db/schema/index.js';
import { now } from '../lib/clock.js';
import { assertCan, requireMember } from '../lib/context.js';
import { badRequest, HttpError, notFound } from '../lib/errors.js';
import { notify } from '../lib/notify.js';
import { portalTokenOk, sendLogo, shows } from '../lib/portal.js';
import { logPurchase } from '../lib/purchase-log.js';
import { filePath } from './media.js';
import { loadProject } from './projects.js';
import { rateLimit } from './public.js';

const PHOTO_MAX = 20 * 1024 * 1024;
const PHOTOS_EACH = 10;
const photoTypes: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'image/heif': 'heif' };
export const accents = ['blue', 'teal', 'green', 'orange', 'red', 'gray'] as const;

async function projectByToken(token: string) {
  if (!portalTokenOk(token)) throw notFound('Project');
  const [row] = await db.select({ p: project, w: workspace }).from(project).innerJoin(workspace, eq(workspace.id, project.workspaceId)).where(eq(project.clientToken, token));
  if (!row) throw notFound('Project');
  return row;
}

async function orderByToken(token: string) {
  if (!portalTokenOk(token)) throw notFound('Purchase order');
  const [row] = await db.select({ o: purchaseOrder, w: workspace }).from(purchaseOrder).innerJoin(workspace, eq(workspace.id, purchaseOrder.workspaceId)).where(eq(purchaseOrder.shareToken, token));
  if (!row || row.o.status === 'draft' || row.o.status === 'pending_approval') throw notFound('Purchase order');
  return row;
}

export async function portalRoutes(app: FastifyInstance) {
  await app.register(multipart, { limits: { fileSize: PHOTO_MAX, files: 1, fields: 2 } });

  // ---------- The firm ----------
  app.put('/api/portal-settings', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const portal = z
      .object({
        welcome: z.string().trim().max(400, 'Keep the welcome line under 400 characters.').nullish().transform((v) => v || null),
        accent: z.enum(accents).nullish().transform((v) => v ?? null),
        hide: z.array(z.enum(['quotes', 'documents', 'invoices', 'photos', 'value'])).max(5).default([]),
      })
      .parse(request.body);
    await db.update(workspace).set({ portal }).where(eq(workspace.id, ctx.workspace.id));
    return { portal };
  });

  /** Show photos on the client's project page, or take them off it. */
  app.post<{ Params: { id: string } }>('/api/projects/:id/photos/share', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const p = await loadProject(ctx, request.params.id);
    const b = z.object({ photoIds: z.array(z.uuid()).min(1, 'Choose at least one photo.').max(500), shared: z.boolean() }).parse(request.body);
    const rows = await db.update(projectPhoto).set({ sharedWithClient: b.shared }).where(and(eq(projectPhoto.projectId, p.id), inArray(projectPhoto.id, b.photoIds))).returning({ id: projectPhoto.id });
    return { changed: rows.length };
  });

  // ---------- The client ----------
  app.get<{ Params: { token: string } }>('/api/public/portal/:token/logo', async (request, reply) => {
    if (!portalTokenOk(request.params.token)) throw notFound('Logo');
    const [row] = await db.select({ w: workspace }).from(clientPortal).innerJoin(workspace, eq(workspace.id, clientPortal.workspaceId)).where(and(eq(clientPortal.token, request.params.token), eq(clientPortal.enabled, true)));
    if (!row) throw notFound('Logo');
    return sendLogo(reply, row.w);
  });

  app.get<{ Params: { token: string } }>('/api/public/projects/:token/logo', async (request, reply) => sendLogo(reply, (await projectByToken(request.params.token)).w));

  /** A photo the team shared; any other photo of the project is not found. */
  app.get<{ Params: { token: string; photoId: string } }>('/api/public/projects/:token/photos/:photoId', async (request, reply) => {
    const { p, w } = await projectByToken(request.params.token);
    const id = z.uuid().safeParse(request.params.photoId);
    const [ph] = id.success && shows(w, 'photos') ? await db.select().from(projectPhoto).where(and(eq(projectPhoto.id, id.data), eq(projectPhoto.projectId, p.id), eq(projectPhoto.sharedWithClient, true))) : [];
    if (!ph) throw notFound('Photo');
    reply.header('Content-Type', ph.mimeType);
    reply.header('Cache-Control', 'private, max-age=600');
    reply.header('X-Robots-Tag', 'noindex');
    return reply.send(createReadStream(filePath(ph.storageKey)));
  });

  // ---------- The vendor, on their order ----------
  const tell = async (o: typeof purchaseOrder.$inferSelect, what: { kind: 'comment' | 'rejected' | 'accepted'; action: string; snippet: string }) => {
    const [p] = o.projectId ? await db.select({ managerId: project.managerId, supervisorId: project.supervisorId }).from(project).where(eq(project.id, o.projectId)) : [];
    await notify([...new Set([o.createdBy, p?.managerId, what.kind === 'comment' ? p?.supervisorId : null])].map((x) => x ?? null), { workspaceId: o.workspaceId, actorId: null, ...what, recordType: 'purchase order', recordLabel: `PO-${String(o.number).padStart(4, '0')} ${o.vendorName}`, link: `/app/purchase/${o.id}` });
  };

  app.post<{ Params: { token: string } }>('/api/public/purchase-orders/:token/decline', async (request) => {
    rateLimit(`po-decline:${request.ip}`, 10);
    const { o } = await orderByToken(request.params.token);
    const b = z.object({ name: z.string().trim().min(1, 'Enter your name.').max(120), reason: z.string().trim().min(3, 'Say why you cannot take this order.').max(500) }).parse(request.body);
    if (o.status !== 'sent') throw badRequest('Material has already been delivered on this order. Please call us.');
    await db.update(purchaseOrder).set({ declinedAt: now(), declineReason: `${b.reason} (${b.name})`, acknowledgedAt: null, acknowledgedBy: null, vendorDeliveryDate: null }).where(eq(purchaseOrder.id, o.id));
    await logPurchase(o.workspaceId, 'order', o.id, `Declined by the vendor, ${b.name}: ${b.reason}`, null);
    await tell(o, { kind: 'rejected', action: `${o.vendorName} declined order PO-${String(o.number).padStart(4, '0')}`, snippet: `${b.name}: ${b.reason}` });
    return { ok: true };
  });

  /** How far along the order is. Photos follow one at a time, so a weak connection loses one photo, not the update. */
  app.post<{ Params: { token: string } }>('/api/public/purchase-orders/:token/updates', async (request, reply) => {
    rateLimit(`po-update:${request.ip}`, 20);
    const { o } = await orderByToken(request.params.token);
    if (o.status === 'cancelled') throw badRequest('This order is cancelled.');
    const b = z
      .object({ name: z.string().trim().min(1, 'Enter your name.').max(120), percent: z.number().int().min(0).max(100), note: z.string().trim().max(1000).nullish().transform((v) => v || null) })
      .parse(request.body);
    const [row] = await db.insert(vendorUpdate).values({ workspaceId: o.workspaceId, orderId: o.id, percent: b.percent, note: b.note, byName: b.name }).returning();
    await logPurchase(o.workspaceId, 'order', o.id, `Vendor update, ${b.name}: ${b.percent}% done${b.note ? `. ${b.note}` : ''}`, null);
    await tell(o, { kind: 'comment', action: `${o.vendorName} says order PO-${String(o.number).padStart(4, '0')} is ${b.percent}% done`, snippet: b.note ? `${b.name}: ${b.note}` : b.name });
    return reply.code(201).send({ id: row!.id });
  });

  app.post<{ Params: { token: string; updateId: string } }>('/api/public/purchase-orders/:token/updates/:updateId/photos', async (request, reply) => {
    rateLimit(`po-photo:${request.ip}`, 60);
    const { o } = await orderByToken(request.params.token);
    const id = z.uuid().safeParse(request.params.updateId);
    const [u] = id.success ? await db.select().from(vendorUpdate).where(and(eq(vendorUpdate.id, id.data), eq(vendorUpdate.orderId, o.id))) : [];
    if (!u || now().getTime() - u.createdAt.getTime() > 60 * 60_000) throw notFound('Update');
    if (!o.projectId) throw badRequest('Photos can be added on orders for a project.');
    const [have] = await db.select({ n: sql<number>`count(*)::int` }).from(projectPhoto).where(eq(projectPhoto.vendorUpdateId, u.id));
    if ((have?.n ?? 0) >= PHOTOS_EACH) throw badRequest(`An update can have up to ${PHOTOS_EACH} photos.`);
    const file = await request.file();
    if (!file) throw badRequest('Choose a photo.');
    const ext = photoTypes[file.mimetype];
    if (!ext) {
      file.file.resume();
      throw badRequest('Add a photo (JPG, PNG, WebP, HEIC).');
    }
    const key = path.join(o.workspaceId, 'projects', `${randomUUID()}.${ext}`);
    const target = filePath(key);
    await mkdir(path.dirname(target), { recursive: true });
    await pipeline(file.file, createWriteStream(target));
    const { size } = await stat(target);
    if (file.file.truncated || size > PHOTO_MAX) {
      await rm(target, { force: true });
      throw new HttpError(413, 'too_large', 'Photos can be up to 20 MB.');
    }
    const [ph] = await db
      .insert(projectPhoto)
      .values({ workspaceId: o.workspaceId, projectId: o.projectId, vendorUpdateId: u.id, fileName: file.filename.slice(0, 200) || `update.${ext}`, mimeType: file.mimetype, sizeBytes: size, storageKey: key, caption: `${o.vendorName}, PO-${String(o.number).padStart(4, '0')}: ${u.percent}% done`.slice(0, 300), kind: 'photo' })
      .returning({ id: projectPhoto.id });
    return reply.code(201).send({ id: ph!.id });
  });

  /** A photo from this order's updates, and nothing else on the project. */
  app.get<{ Params: { token: string; photoId: string } }>('/api/public/purchase-orders/:token/photos/:photoId', async (request, reply) => {
    const { o } = await orderByToken(request.params.token);
    const id = z.uuid().safeParse(request.params.photoId);
    const [ph] = id.success ? await db.select({ ph: projectPhoto }).from(projectPhoto).innerJoin(vendorUpdate, eq(vendorUpdate.id, projectPhoto.vendorUpdateId)).where(and(eq(projectPhoto.id, id.data), eq(vendorUpdate.orderId, o.id))) : [];
    if (!ph) throw notFound('Photo');
    reply.header('Content-Type', ph.ph.mimeType);
    reply.header('Cache-Control', 'private, max-age=3600');
    return reply.send(createReadStream(filePath(ph.ph.storageKey)));
  });
}
