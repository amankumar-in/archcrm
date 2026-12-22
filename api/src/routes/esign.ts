// E-signatures on documents through Zoho Sign: send the current PDF revision to the client, follow its status, and
// when it is signed save the signed copy as the next revision and mark the document approved.
import { randomUUID } from 'node:crypto';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { and, desc, eq } from 'drizzle-orm';
import type { FastifyBaseLogger, FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { contact, document, documentRevision, lead, signRequest } from '../db/schema/index.js';
import { now } from '../lib/clock.js';
import { assertCan, requireMember } from '../lib/context.js';
import { badRequest } from '../lib/errors.js';
import { aadhaarEnabled, esignEnabled, requestStatus, sendForSignature, signedPdf } from '../lib/zoho-sign.js';
import { loadDoc } from './documents.js';
import { filePath } from './media.js';

type Sign = typeof signRequest.$inferSelect;

const statusMap: Record<string, Sign['status']> = { completed: 'completed', declined: 'declined', expired: 'expired', recalled: 'recalled' };

/** Ask Zoho for the request's state; when it is signed, store the signed PDF as a new revision. */
export async function refreshSign(s: Sign) {
  if (s.status !== 'sent') return s;
  const zs = await requestStatus(s.providerRequestId);
  const next = statusMap[zs];
  if (!next) return s;
  if (next !== 'completed') {
    const [row] = await db.update(signRequest).set({ status: next }).where(eq(signRequest.id, s.id)).returning();
    return row!;
  }
  const pdf = await signedPdf(s.providerRequestId);
  const key = path.join(s.workspaceId, 'documents', `${randomUUID()}.pdf`);
  await mkdir(path.dirname(filePath(key)), { recursive: true });
  await writeFile(filePath(key), pdf);
  return db.transaction(async (tx) => {
    const [doc] = await tx.select().from(document).where(eq(document.id, s.documentId));
    const [base] = await tx.select().from(documentRevision).where(and(eq(documentRevision.documentId, s.documentId), eq(documentRevision.revision, s.revision)));
    const revision = doc!.currentRevision + 1;
    const fileName = (base?.fileName ?? 'document.pdf').replace(/\.pdf$/i, '') + ' (signed).pdf';
    await tx.insert(documentRevision).values({ documentId: s.documentId, revision, label: 'Signed', note: `Signed by ${s.signerName}${s.method === 'aadhaar' ? ' with Aadhaar eSign' : ''}`, fileName, mimeType: 'application/pdf', sizeBytes: pdf.length, storageKey: key, uploadedBy: s.createdBy });
    await tx.update(document).set({ currentRevision: revision, status: 'approved' }).where(eq(document.id, s.documentId));
    const [row] = await tx.update(signRequest).set({ status: 'completed', signedRevision: revision, completedAt: now() }).where(eq(signRequest.id, s.id)).returning();
    return row!;
  });
}

export function startSignJob(log: FastifyBaseLogger) {
  const run = async () => {
    if (!esignEnabled()) return;
    const open = await db.select().from(signRequest).where(eq(signRequest.status, 'sent'));
    for (const s of open) await refreshSign(s).catch((err) => log.warn({ err, id: s.id }, 'E-sign refresh failed'));
  };
  const timer = setInterval(() => void run().catch((err) => log.warn({ err }, 'E-sign job failed')), 10 * 60 * 1000);
  return () => clearInterval(timer);
}

const sendBody = z.object({
  signerName: z.string().trim().min(1, 'Enter who signs').max(120),
  signerEmail: z.string().trim().email('Enter a valid e-mail address'),
  method: z.enum(['esign', 'aadhaar']).default('esign'),
  note: z.string().trim().max(500).optional(),
});

export async function esignRoutes(app: FastifyInstance) {
  app.get<{ Params: { id: string } }>('/api/documents/:id/sign', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'documents.view');
    const doc = await loadDoc(ctx, request.params.id);
    let rows = await db.select().from(signRequest).where(eq(signRequest.documentId, doc.id)).orderBy(desc(signRequest.createdAt));
    if (esignEnabled() && rows.some((r) => r.status === 'sent')) rows = await Promise.all(rows.map((r) => refreshSign(r).catch(() => r)));
    const [client] = doc.contactId
      ? await db.select({ name: contact.name, email: contact.email }).from(contact).where(eq(contact.id, doc.contactId))
      : doc.leadId
        ? await db.select({ name: lead.name, email: lead.email }).from(lead).where(eq(lead.id, doc.leadId))
        : [];
    return { enabled: esignEnabled(), aadhaar: aadhaarEnabled(), requests: rows, suggested: client ?? null };
  });

  app.post<{ Params: { id: string } }>('/api/documents/:id/sign', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'documents.edit');
    const doc = await loadDoc(ctx, request.params.id);
    const body = sendBody.parse(request.body);
    const [rev] = await db.select().from(documentRevision).where(and(eq(documentRevision.documentId, doc.id), eq(documentRevision.revision, doc.currentRevision)));
    if (!rev || rev.mimeType !== 'application/pdf') throw badRequest('Only a PDF can be sent for signature. Upload a PDF revision first.');
    const [open] = await db.select({ id: signRequest.id }).from(signRequest).where(and(eq(signRequest.documentId, doc.id), eq(signRequest.status, 'sent')));
    if (open) throw badRequest('This document is already out for signature.');
    const providerRequestId = await sendForSignature({ pdf: await readFile(filePath(rev.storageKey)), fileName: rev.fileName, title: doc.title, signerName: body.signerName, signerEmail: body.signerEmail, method: body.method, note: body.note });
    const [row] = await db
      .insert(signRequest)
      .values({ workspaceId: ctx.workspace.id, documentId: doc.id, revision: rev.revision, providerRequestId, signerName: body.signerName, signerEmail: body.signerEmail, method: body.method, createdBy: ctx.user.id })
      .returning();
    await db.update(document).set({ status: 'for_approval' }).where(eq(document.id, doc.id));
    return reply.code(201).send({ request: row });
  });
}
