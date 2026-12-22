// The contractor's snag page (Procore shares the punch list with the subcontractor): on a link, without signing in,
// a contractor sees their open snags on one project with the photo, and marks each fixed with a photo and a note.
import { randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import multipart from '@fastify/multipart';
import { and, asc, eq, ne } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { contact, project, projectPhoto, punchItem, punchShare, warrantyClaim, workspace } from '../db/schema/index.js';
import { now } from '../lib/clock.js';
import { badRequest, HttpError, notFound } from '../lib/errors.js';
import { notify } from '../lib/notify.js';
import { filePath } from './media.js';
import { projectNumber } from './projects.js';
import { rateLimit } from './public.js';

const PHOTO_MAX = 20 * 1024 * 1024;
const photoTypes: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'image/heif': 'heif' };

async function loadShare(token: string) {
  if (!/^[A-Za-z0-9_-]{20,40}$/.test(token)) throw notFound('Snag list');
  const [row] = await db
    .select({ s: punchShare, p: project, w: workspace, c: contact })
    .from(punchShare)
    .innerJoin(project, eq(project.id, punchShare.projectId))
    .innerJoin(workspace, eq(workspace.id, punchShare.workspaceId))
    .innerJoin(contact, eq(contact.id, punchShare.vendorId))
    .where(eq(punchShare.token, token));
  if (!row) throw notFound('Snag list');
  return row;
}

export async function snagShareRoutes(app: FastifyInstance) {
  await app.register(multipart, { limits: { fileSize: PHOTO_MAX, files: 1, fields: 3 } });

  app.get<{ Params: { token: string } }>('/api/public/snags/:token', async (request) => {
    const { s, p, w, c } = await loadShare(request.params.token);
    const snags = await db
      .select({ id: punchItem.id, number: punchItem.number, title: punchItem.title, description: punchItem.description, location: punchItem.location, priority: punchItem.priority, dueDate: punchItem.dueDate, status: punchItem.status, photoId: punchItem.photoId, fixPhotoId: punchItem.fixPhotoId, fixedNote: punchItem.fixedNote, fixedAt: punchItem.fixedAt })
      .from(punchItem)
      .where(and(eq(punchItem.projectId, s.projectId), eq(punchItem.vendorId, s.vendorId), ne(punchItem.status, 'closed')))
      .orderBy(asc(punchItem.number));
    const complaints = await db.select().from(warrantyClaim).where(and(eq(warrantyClaim.projectId, s.projectId), eq(warrantyClaim.vendorId, s.vendorId), ne(warrantyClaim.status, 'closed'))).orderBy(asc(warrantyClaim.number));
    const items = [
      ...snags,
      ...complaints.map((x) => ({ id: x.id, number: x.number, title: x.title, description: x.description, location: x.location, priority: x.priority, dueDate: x.dueDate, status: x.fixedAt ? ('ready_for_review' as const) : ('open' as const), photoId: x.photoId, fixPhotoId: x.fixPhotoId, fixedNote: x.fixedNote, fixedAt: x.fixedAt })),
    ];
    return { firm: w.legalName || w.name, project: p.name, contractor: c.company ?? c.name, address: p.siteAddress ?? null, items };
  });

  /** A photo on one of this contractor's snags, and nothing else on the project. */
  app.get<{ Params: { token: string; photoId: string } }>('/api/public/snags/:token/photos/:photoId', async (request, reply) => {
    const { s } = await loadShare(request.params.token);
    const id = z.uuid().safeParse(request.params.photoId);
    if (!id.success) throw notFound('Photo');
    const mine = [
      ...(await db.select({ photoId: punchItem.photoId, fixPhotoId: punchItem.fixPhotoId }).from(punchItem).where(and(eq(punchItem.projectId, s.projectId), eq(punchItem.vendorId, s.vendorId)))),
      ...(await db.select({ photoId: warrantyClaim.photoId, fixPhotoId: warrantyClaim.fixPhotoId }).from(warrantyClaim).where(and(eq(warrantyClaim.projectId, s.projectId), eq(warrantyClaim.vendorId, s.vendorId)))),
    ];
    if (!mine.some((m) => m.photoId === id.data || m.fixPhotoId === id.data)) throw notFound('Photo');
    const [ph] = await db.select().from(projectPhoto).where(and(eq(projectPhoto.id, id.data), eq(projectPhoto.projectId, s.projectId)));
    if (!ph) throw notFound('Photo');
    reply.header('Content-Type', ph.mimeType);
    reply.header('Cache-Control', 'private, max-age=3600');
    return reply.send(createReadStream(filePath(ph.storageKey)));
  });

  /** The contractor marks a snag fixed: a photo of the work (needed) and a note; the team then checks and closes it. */
  app.post<{ Params: { token: string; itemId: string } }>('/api/public/snags/:token/items/:itemId/fixed', async (request, reply) => {
    rateLimit(`snag:${request.ip}`, 30);
    const { s, p } = await loadShare(request.params.token);
    const itemId = z.uuid().safeParse(request.params.itemId);
    const [item] = itemId.success ? await db.select().from(punchItem).where(and(eq(punchItem.id, itemId.data), eq(punchItem.projectId, s.projectId), eq(punchItem.vendorId, s.vendorId))) : [];
    const [complaint] = !item && itemId.success ? await db.select().from(warrantyClaim).where(and(eq(warrantyClaim.id, itemId.data), eq(warrantyClaim.projectId, s.projectId), eq(warrantyClaim.vendorId, s.vendorId))) : [];
    const found = item ?? complaint;
    if (!found) throw notFound('Snag');
    if (found.status === 'closed') throw badRequest('This snag is already closed.');
    const file = await request.file();
    if (!file) throw badRequest('Add a photo of the fixed work.');
    const fields = file.fields as Record<string, { value?: string } | undefined>;
    const ext = photoTypes[file.mimetype];
    if (!ext) {
      file.file.resume();
      throw badRequest('Add a photo (JPG, PNG, WebP, HEIC).');
    }
    const key = path.join(s.workspaceId, 'projects', `${randomUUID()}.${ext}`);
    const target = filePath(key);
    await mkdir(path.dirname(target), { recursive: true });
    await pipeline(file.file, createWriteStream(target));
    const { size } = await stat(target);
    if (file.file.truncated || size > PHOTO_MAX) {
      await rm(target, { force: true });
      throw new HttpError(413, 'too_large', 'Photos can be up to 20 MB.');
    }
    const note = fields.note?.value?.trim().slice(0, 1000) || null;
    const [photo] = await db
      .insert(projectPhoto)
      .values({ workspaceId: s.workspaceId, projectId: s.projectId, fileName: file.filename.slice(0, 200) || `snag.${ext}`, mimeType: file.mimetype, sizeBytes: size, storageKey: key, caption: `Snag #${found.number} fixed: ${found.title}`.slice(0, 300), kind: 'photo', room: found.location, phase: 'after' })
      .returning();
    const fixed = { fixPhotoId: photo!.id, fixedNote: note, fixedAt: now() };
    if (item) await db.update(punchItem).set({ ...fixed, status: 'ready_for_review' }).where(eq(punchItem.id, item.id));
    else await db.update(warrantyClaim).set(fixed).where(eq(warrantyClaim.id, found.id));
    const to = [...new Set([found.assigneeId, found.createdBy, p.supervisorId, p.managerId].filter((x): x is string => Boolean(x)))];
    if (to.length) await notify(to, { workspaceId: s.workspaceId, actorId: null, kind: 'comment', action: `Snag fixed at ${p.name}: ${found.title}`, recordType: 'project', recordLabel: `${projectNumber(p.number)} ${p.name}`, link: `/app/projects/${p.id}?tab=punch`, snippet: `#${found.number}` });
    return reply.code(201).send({ ok: true });
  });
}

