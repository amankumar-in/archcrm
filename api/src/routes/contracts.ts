// Contract templates (PandaDoc): text with fields, filled from a project, deal or lead and saved as a PDF in
// Documents, so sending, approval, e-signature, revisions and the certificate work on it like any other document.
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { and, asc, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { contractTemplate, document, documentRevision } from '../db/schema/index.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { contractFields, contractValues, fieldLabel, fieldsIn, mergeContract, unknownFields } from '../lib/contract-fields.js';
import { contractPdf } from '../lib/contract-pdf.js';
import { badRequest, notFound } from '../lib/errors.js';
import { assertStorage } from '../lib/storage.js';
import { contractStarters } from '../modules/contract-starters.js';
import { loadContact } from './contacts.js';
import { loadDoc } from './documents.js';
import { filePath } from './media.js';

const body = z.string().trim().min(1, 'Write the contract.').max(60_000);
const templateBody = z.object({ name: z.string().trim().min(1, 'Name the template.').max(120), body });
const target = z.object({ projectId: z.uuid().nullish(), dealId: z.uuid().nullish(), leadId: z.uuid().nullish(), contactId: z.uuid().nullish() }).refine((v) => v.projectId || v.dealId || v.leadId || v.contactId, 'Choose the client or project.');

function checkFields(text: string) {
  const bad = unknownFields(text);
  if (bad.length) throw badRequest(`These fields do not exist: ${bad.map((b) => `{{${b}}}`).join(', ')}. Pick fields from the list.`);
}

async function savePdf(ctx: WorkspaceContext, title: string, text: string, client: string) {
  const w = ctx.workspace;
  const pdf = await contractPdf({ title, body: text, firm: w.legalName || w.name, firmLine: [w.addressLine, w.city, w.pincode, w.gstin ? `GSTIN ${w.gstin}` : null].filter(Boolean).join(', ') || null, client });
  await assertStorage(w, pdf.length);
  const key = path.join(w.id, 'documents', `${randomUUID()}.pdf`);
  await mkdir(path.dirname(filePath(key)), { recursive: true });
  await writeFile(filePath(key), pdf);
  return { fileName: `${title.replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 120) || 'contract'}.pdf`, mimeType: 'application/pdf', sizeBytes: pdf.length, storageKey: key };
}

export async function contractRoutes(app: FastifyInstance) {
  app.get('/api/contract-templates', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'documents.view');
    const own = await db.select({ id: contractTemplate.id, name: contractTemplate.name, body: contractTemplate.body, updatedAt: contractTemplate.updatedAt }).from(contractTemplate).where(eq(contractTemplate.workspaceId, ctx.workspace.id)).orderBy(asc(contractTemplate.name));
    const first = ctx.workspace.firmType === 'architecture' ? 'starter-architect' : 'starter-interior';
    return { templates: [...own.map((t) => ({ ...t, starter: false })), ...[...contractStarters].sort((a, b) => Number(b.id === first) - Number(a.id === first)).map((t) => ({ id: t.id, name: t.name, body: t.body, updatedAt: null, starter: true }))], fields: contractFields };
  });
  app.post('/api/contract-templates', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const b = templateBody.parse(request.body);
    checkFields(b.body);
    const [row] = await db.insert(contractTemplate).values({ ...b, workspaceId: ctx.workspace.id, createdBy: ctx.user.id }).returning();
    return reply.code(201).send({ template: row });
  });
  app.put<{ Params: { id: string } }>('/api/contract-templates/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const b = templateBody.parse(request.body);
    checkFields(b.body);
    const [row] = await db.update(contractTemplate).set(b).where(and(eq(contractTemplate.id, z.uuid().parse(request.params.id)), eq(contractTemplate.workspaceId, ctx.workspace.id))).returning();
    if (!row) throw notFound('Template');
    return { template: row };
  });
  app.delete<{ Params: { id: string } }>('/api/contract-templates/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    await db.delete(contractTemplate).where(and(eq(contractTemplate.id, z.uuid().parse(request.params.id)), eq(contractTemplate.workspaceId, ctx.workspace.id)));
    return reply.code(204).send();
  });

  /** The template filled in for a record, with the fields that have no value yet. */
  app.post('/api/contracts/fill', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'documents.create');
    const b = z.object({ templateId: z.string().max(60) }).and(target).parse(request.body);
    const starter = contractStarters.find((s) => s.id === b.templateId);
    const id = z.uuid().safeParse(b.templateId);
    const [own] = id.success ? await db.select().from(contractTemplate).where(and(eq(contractTemplate.id, id.data), eq(contractTemplate.workspaceId, ctx.workspace.id))) : [];
    const t = own ?? starter;
    if (!t) throw notFound('Template');
    if (b.contactId) await loadContact(ctx, b.contactId);
    const { values } = await contractValues(ctx, b);
    return { title: `${t.name}, ${values.client_name}`.slice(0, 200), text: mergeContract(t.body, values), missing: fieldsIn(t.body).filter((k) => !values[k]).map((k) => ({ key: k, label: fieldLabel(k) })) };
  });

  app.post('/api/contracts', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'documents.create');
    const b = z.object({ title: z.string().trim().min(1, 'Give the document a title.').max(200), text: body }).and(target).parse(request.body);
    if (b.contactId) await loadContact(ctx, b.contactId);
    const { values, links } = await contractValues(ctx, b);
    const text = mergeContract(b.text, values);
    const stored = await savePdf(ctx, b.title, text, values.client_name ?? '');
    const doc = await db.transaction(async (tx) => {
      const [d] = await tx.insert(document).values({ workspaceId: ctx.workspace.id, title: b.title, category: 'agreement', projectId: links.projectId, dealId: links.dealId, leadId: links.leadId, contactId: b.contactId, sourceText: text, createdBy: ctx.user.id }).returning();
      await tx.insert(documentRevision).values({ ...stored, documentId: d!.id, revision: 0, label: 'R0', uploadedBy: ctx.user.id });
      return d!;
    });
    return reply.code(201).send({ document: doc });
  });

  /** Change a contract's wording: a new revision, which the client approves or signs again. */
  app.put<{ Params: { id: string } }>('/api/contracts/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'documents.edit');
    const doc = await loadDoc(ctx, request.params.id);
    if (!doc.sourceText) throw badRequest('This document was uploaded as a file. Upload a new revision instead.');
    const { text } = z.object({ text: body }).parse(request.body);
    const { values } = await contractValues(ctx, doc);
    const stored = await savePdf(ctx, doc.title, text, values.client_name ?? '');
    const revision = doc.currentRevision + 1;
    await db.transaction(async (tx) => {
      await tx.insert(documentRevision).values({ ...stored, documentId: doc.id, revision, label: `R${revision}`, uploadedBy: ctx.user.id });
      await tx.update(document).set({ sourceText: text, currentRevision: revision, status: doc.sharedRevision === null ? 'draft' : doc.status }).where(eq(document.id, doc.id));
    });
    return { revision };
  });
}
