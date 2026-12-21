// Files on invoices and payments received (Zoho Books' attachments): add, list, open and remove, up to 10 a record.
import { randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import multipart from '@fastify/multipart';
import { and, asc, count, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { customerAdvance, invoice, invoicePayment, moneyFile, project, projectPayment } from '../db/schema/index.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, HttpError, notFound } from '../lib/errors.js';
import { logPurchase } from '../lib/purchase-log.js';
import { filePath } from './media.js';

const FILE_MAX = 20 * 1024 * 1024;
const PER_RECORD = 10;
const fileTypes: Record<string, string> = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic' };
const recordTypes = ['invoice', 'project_payment', 'invoice_payment', 'advance'] as const;
type RecordType = (typeof recordTypes)[number];

/** The record must be this firm's; returns the invoice to log on, if any. */
async function checkRecord(ctx: WorkspaceContext, type: RecordType, id: string): Promise<string | null> {
  const ws = ctx.workspace.id;
  if (type === 'invoice') {
    const [r] = await db.select({ id: invoice.id }).from(invoice).where(and(eq(invoice.id, id), eq(invoice.workspaceId, ws)));
    if (r) return r.id;
  } else if (type === 'invoice_payment') {
    const [r] = await db.select({ inv: invoice.id }).from(invoicePayment).innerJoin(invoice, eq(invoice.id, invoicePayment.invoiceId)).where(and(eq(invoicePayment.id, id), eq(invoice.workspaceId, ws)));
    if (r) return r.inv;
  } else if (type === 'project_payment') {
    const [r] = await db.select({ inv: projectPayment.invoiceId }).from(projectPayment).innerJoin(project, eq(project.id, projectPayment.projectId)).where(and(eq(projectPayment.id, id), eq(project.workspaceId, ws)));
    if (r) return r.inv ?? null;
  } else {
    const [r] = await db.select({ id: customerAdvance.id }).from(customerAdvance).where(and(eq(customerAdvance.id, id), eq(customerAdvance.workspaceId, ws)));
    if (r) return null;
  }
  throw notFound('Record');
}

const recordParams = z.object({ type: z.enum(recordTypes), id: z.uuid() });

export async function moneyFileRoutes(app: FastifyInstance) {
  await app.register(multipart, { limits: { fileSize: FILE_MAX, files: 1, fields: 2 } });

  app.get<{ Params: { type: string; id: string } }>('/api/money-files/:type/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.view');
    const p = recordParams.parse(request.params);
    await checkRecord(ctx, p.type, p.id);
    const files = await db
      .select({ id: moneyFile.id, fileName: moneyFile.fileName, fileType: moneyFile.fileType, size: moneyFile.size, createdAt: moneyFile.createdAt })
      .from(moneyFile)
      .where(and(eq(moneyFile.workspaceId, ctx.workspace.id), eq(moneyFile.recordType, p.type), eq(moneyFile.recordId, p.id)))
      .orderBy(asc(moneyFile.createdAt));
    return { files };
  });

  app.post<{ Params: { type: string; id: string } }>('/api/money-files/:type/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.edit');
    const p = recordParams.parse(request.params);
    const invoiceId = await checkRecord(ctx, p.type, p.id);
    const [n] = await db.select({ n: count() }).from(moneyFile).where(and(eq(moneyFile.recordType, p.type), eq(moneyFile.recordId, p.id)));
    if ((n?.n ?? 0) >= PER_RECORD) throw badRequest(`A record can have up to ${PER_RECORD} files. Remove one first.`);
    const file = await request.file();
    if (!file) throw badRequest('Choose a file.');
    const ext = fileTypes[file.mimetype];
    if (!ext) {
      file.file.resume();
      throw badRequest('Attach a PDF or a photo (JPG, PNG, WebP, HEIC).');
    }
    const key = path.join(ctx.workspace.id, 'money', `${randomUUID()}.${ext}`);
    const target = filePath(key);
    await mkdir(path.dirname(target), { recursive: true });
    await pipeline(file.file, createWriteStream(target));
    const { size } = await stat(target);
    if (file.file.truncated || size > FILE_MAX) {
      await rm(target, { force: true });
      throw new HttpError(413, 'too_large', 'Files can be up to 20 MB.');
    }
    const name = file.filename.slice(0, 200) || `file.${ext}`;
    const [row] = await db.insert(moneyFile).values({ workspaceId: ctx.workspace.id, recordType: p.type, recordId: p.id, fileKey: key, fileName: name, fileType: file.mimetype, size, createdBy: ctx.user.id }).returning();
    if (invoiceId) await logPurchase(ctx.workspace.id, 'invoice', invoiceId, `File added${p.type === 'invoice' ? '' : ' to a payment'}: ${name}`, ctx.user.id);
    return reply.code(201).send({ file: { id: row!.id, fileName: row!.fileName, fileType: row!.fileType, size: row!.size, createdAt: row!.createdAt } });
  });

  const loadFile = async (ctx: WorkspaceContext, id: string) => {
    const parsed = z.uuid().safeParse(id);
    const [f] = parsed.success ? await db.select().from(moneyFile).where(and(eq(moneyFile.id, parsed.data), eq(moneyFile.workspaceId, ctx.workspace.id))) : [];
    if (!f) throw notFound('File');
    return f;
  };

  app.get<{ Params: { fileId: string } }>('/api/money-files/file/:fileId', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.view');
    const f = await loadFile(ctx, request.params.fileId);
    reply.header('Content-Type', f.fileType);
    reply.header('Content-Disposition', `inline; filename="${f.fileName.replace(/["\r\n]/g, '')}"`);
    return reply.send(createReadStream(filePath(f.fileKey)));
  });

  app.delete<{ Params: { fileId: string } }>('/api/money-files/file/:fileId', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.edit');
    const f = await loadFile(ctx, request.params.fileId);
    await db.delete(moneyFile).where(eq(moneyFile.id, f.id));
    await rm(filePath(f.fileKey), { force: true });
    return reply.code(204).send();
  });
}
