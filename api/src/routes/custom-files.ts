// Files in a firm's own file fields (HubSpot's file property): added while filling the field, opened by anyone who can open the record.
import { rm } from 'node:fs/promises';
import multipart from '@fastify/multipart';
import { and, eq, sql } from 'drizzle-orm';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { customField, customFile } from '../db/schema/index.js';
import { requireMember, WORKSPACE_HEADER } from '../lib/context.js';
import { badRequest, forbidden, notFound } from '../lib/errors.js';
import { tableOfObject } from '../lib/field-links.js';
import { FILE_MAX, sendFile, storeFile } from './documents.js';
import { filePath } from './media.js';

/** The record whose file field lists this file. */
async function holderOf(workspaceId: string, f: { object: string; key: string }, fileId: string) {
  const r = await db.execute(sql`select id from ${sql.identifier(tableOfObject(f.object))} where workspace_id = ${workspaceId} and custom -> ${f.key} @> ${JSON.stringify([{ id: fileId }])}::jsonb limit 1`);
  return (r.rows as Array<{ id: string }>)[0]?.id ?? null;
}

/** Files added to a form that was never saved, or taken off a record, go after a day. */
async function clearUnused(workspaceId: string) {
  const old = await db.select({ file: customFile, object: customField.object, key: customField.key }).from(customFile).innerJoin(customField, eq(customField.id, customFile.fieldId)).where(and(eq(customFile.workspaceId, workspaceId), sql`${customFile.createdAt} < now() - interval '1 day'`));
  for (const x of old) {
    if (await holderOf(workspaceId, x, x.file.id)) continue;
    await db.delete(customFile).where(eq(customFile.id, x.file.id));
    await rm(filePath(x.file.fileKey), { force: true });
  }
}

const pageOf: Record<string, string> = { lead: 'leads', contact: 'contacts', deal: 'deals', project: 'projects', task: 'tasks', site_visit: 'site-visits' };

export async function customFileRoutes(app: FastifyInstance) {
  await app.register(multipart, { limits: { fileSize: FILE_MAX, files: 1, fields: 2 } });

  app.post<{ Params: { fieldId: string } }>('/api/custom-files/:fieldId', async (request, reply) => {
    const ctx = await requireMember(request);
    const [f] = z.uuid().safeParse(request.params.fieldId).success ? await db.select().from(customField).where(and(eq(customField.id, request.params.fieldId), eq(customField.workspaceId, ctx.workspace.id))) : [];
    if (!f || f.type !== 'file') throw notFound('Field');
    if (f.hiddenFromRoles.includes(ctx.role.key)) throw forbidden('Your role can’t change this field.');
    const file = await request.file();
    if (!file) throw badRequest('Choose a file.');
    const saved = await storeFile(ctx, file, 'fields');
    const [row] = await db.insert(customFile).values({ workspaceId: ctx.workspace.id, fieldId: f.id, fileKey: saved.storageKey, fileName: saved.fileName, fileType: saved.mimeType, size: saved.sizeBytes, createdBy: ctx.user.id }).returning();
    await clearUnused(ctx.workspace.id);
    return reply.code(201).send({ file: { id: row!.id, name: row!.fileName, type: row!.fileType, size: row!.size } });
  });

  /** Whoever can open the record, with this field on it, can open its files; so can the person who has just added one. */
  const canOpen = async (request: FastifyRequest, workspaceId: string, userId: string, f: { object: string; key: string }, file: typeof customFile.$inferSelect) => {
    const holder = await holderOf(workspaceId, f, file.id);
    if (!holder) return file.createdBy === userId;
    const headers = { cookie: request.headers.cookie ?? '', ...(request.headers.authorization ? { authorization: request.headers.authorization } : {}), [WORKSPACE_HEADER]: workspaceId };
    const res = await app.inject({ method: 'GET', url: `/api/${pageOf[f.object] ?? 'custom-records'}/${holder}`, headers });
    return res.statusCode === 200 && res.payload.includes(file.id);
  };

  app.get<{ Params: { id: string }; Querystring: { download?: string } }>('/api/custom-files/file/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    const [x] = z.uuid().safeParse(request.params.id).success
      ? await db.select({ file: customFile, object: customField.object, key: customField.key }).from(customFile).innerJoin(customField, eq(customField.id, customFile.fieldId)).where(and(eq(customFile.id, request.params.id), eq(customFile.workspaceId, ctx.workspace.id)))
      : [];
    if (!x || !(await canOpen(request, ctx.workspace.id, ctx.user.id, x, x.file))) throw notFound('File');
    return sendFile(reply, { fileName: x.file.fileName, mimeType: x.file.fileType, sizeBytes: x.file.size, storageKey: x.file.fileKey }, request.query.download === '1');
  });
}
