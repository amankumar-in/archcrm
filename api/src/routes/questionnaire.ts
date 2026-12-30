// The design questionnaire: the team's view on a lead, the client's page on a link, and the organization's own questions.
import { randomBytes } from 'node:crypto';
import { createReadStream } from 'node:fs';
import multipart from '@fastify/multipart';
import { and, eq, inArray, sql } from 'drizzle-orm';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { deal, document, documentRevision, lead, questionnaire, workspace } from '../db/schema/index.js';
import { now } from '../lib/clock.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, forbidden, notFound } from '../lib/errors.js';
import { notify } from '../lib/notify.js';
import { clientIp } from '../lib/ip.js';
import { documentTitle } from '../modules/document-title.js';
import { confirmationText, sectionsFor, type ExtraQuestion } from '../modules/questionnaire.js';
import { loadDeal } from './deals.js';
import { storeFile } from './documents.js';
import { loadLead } from './leads.js';
import { filePath } from './media.js';
import { rateLimit } from './public.js';

const target = z.object({ leadId: z.uuid().optional(), dealId: z.uuid().optional() }).refine((x) => x.leadId || x.dealId, 'Say which lead.');
const answers = z.record(z.string().max(80), z.union([z.string().max(4000), z.number(), z.boolean(), z.null(), z.array(z.union([z.string().max(300), z.record(z.string(), z.string().max(300))])).max(60)]));

/** The lead or pipeline row asked about, checked against what this person may see. */
async function recordFor(ctx: WorkspaceContext, t: { leadId?: string; dealId?: string }) {
  if (t.dealId) {
    const d = await loadDeal(ctx, t.dealId);
    return d.leadId ? { leadId: d.leadId, dealId: null, name: d.name } : { leadId: null, dealId: d.id, name: d.name };
  }
  const l = await loadLead(ctx, t.leadId!);
  return { leadId: l.id, dealId: null, name: l.name };
}
const where = (workspaceId: string, r: { leadId: string | null; dealId: string | null }) => and(eq(questionnaire.workspaceId, workspaceId), r.leadId ? eq(questionnaire.leadId, r.leadId) : eq(questionnaire.dealId, r.dealId!));

/** A record is made the first time something is written. */
async function rowFor(workspaceId: string, r: { leadId: string | null; dealId: string | null }) {
  const [have] = await db.select().from(questionnaire).where(where(workspaceId, r));
  if (have) return have;
  await db.insert(questionnaire).values({ workspaceId, leadId: r.leadId, dealId: r.dealId }).onConflictDoNothing();
  const [made] = await db.select().from(questionnaire).where(where(workspaceId, r));
  return made!;
}

/** Only the answers that were changed are written, so the client and the team don't overwrite each other. */
async function merge(id: string, changed: z.infer<typeof answers>, known: Set<string>) {
  const set = Object.fromEntries(Object.entries(changed).filter(([k, v]) => known.has(k) && v !== null && v !== ''));
  const gone = Object.entries(changed).filter(([k, v]) => known.has(k) && (v === null || v === '')).map(([k]) => k);
  let value = sql`${questionnaire.answers} || ${JSON.stringify(set)}::jsonb`;
  for (const k of gone) value = sql`(${value}) - ${k}::text`;
  await db.update(questionnaire).set({ answers: value }).where(eq(questionnaire.id, id));
}
const idsOf = (extra: ExtraQuestion[]) => new Set(sectionsFor(extra).flatMap((s) => s.questions.map((x) => x.id)));

/** The pictures and plans attached to the answers, by name. */
async function filesOf(workspaceId: string, values: Record<string, unknown>) {
  const ids = Object.entries(values).filter(([k]) => k.startsWith('files.')).flatMap(([, v]) => (Array.isArray(v) ? (v as string[]) : []));
  if (!ids.length) return [];
  return db.select({ id: document.id, title: document.title }).from(document).where(and(eq(document.workspaceId, workspaceId), inArray(document.id, ids)));
}

async function attach(workspaceId: string, row: typeof questionnaire.$inferSelect, questionId: string, request: FastifyRequest, by: string | null) {
  const file = await request.file();
  if (!file) throw badRequest('Choose a file.');
  const stored = await storeFile({ workspace: { id: workspaceId } } as WorkspaceContext, file);
  const id = await db.transaction(async (tx) => {
    const [doc] = await tx.insert(document).values({ workspaceId, title: documentTitle(stored.fileName.replace(/\.[^.]+$/, ''), 'design_brief', new Date()), category: 'design_brief', leadId: row.leadId, dealId: row.dealId, createdBy: by }).returning();
    await tx.insert(documentRevision).values({ ...stored, documentId: doc!.id, revision: 0, label: 'R0', uploadedBy: by });
    const current = (row.answers[questionId] as string[] | undefined) ?? [];
    await tx.update(questionnaire).set({ answers: sql`${questionnaire.answers} || ${JSON.stringify({ [questionId]: [...current, doc!.id] })}::jsonb` }).where(eq(questionnaire.id, row.id));
    return doc!.id;
  });
  return { id, title: stored.fileName };
}

async function shared(token: string) {
  if (!/^[A-Za-z0-9_-]{20,40}$/.test(token)) throw notFound('Questionnaire');
  const [r] = await db.select({ q: questionnaire, w: workspace }).from(questionnaire).innerJoin(workspace, eq(workspace.id, questionnaire.workspaceId)).where(eq(questionnaire.shareToken, token));
  if (!r) throw notFound('Questionnaire');
  return r;
}

export async function questionnaireRoutes(app: FastifyInstance) {
  await app.register(multipart, { limits: { fileSize: 25 * 1024 * 1024, files: 1, fields: 2 } });
  const mayRead = (ctx: WorkspaceContext) => {
    if (!ctx.permissions.has('leads.view') && !ctx.permissions.has('deals.view')) throw forbidden('Your role cannot open leads.');
  };
  // Designers keep the brief without being able to change the lead itself.
  const mayWrite = (ctx: WorkspaceContext) => {
    if (!ctx.permissions.has('leads.edit') && !ctx.permissions.has('deals.edit') && !ctx.permissions.has('documents.create')) throw forbidden('Your role cannot fill in the questionnaire.');
  };

  app.get('/api/questionnaire', async (request) => {
    const ctx = await requireMember(request);
    mayRead(ctx);
    const r = await recordFor(ctx, target.parse(request.query));
    const [row] = await db.select().from(questionnaire).where(where(ctx.workspace.id, r));
    const extra = ctx.workspace.questionnaireExtra ?? [];
    return { sections: sectionsFor(extra), confirmation: confirmationText, record: row ?? null, files: row ? await filesOf(ctx.workspace.id, row.answers) : [] };
  });

  app.put('/api/questionnaire', async (request) => {
    const ctx = await requireMember(request);
    mayWrite(ctx);
    const body = z.object({ answers: answers.default({}), internalNotes: z.string().max(4000).nullish(), designerName: z.string().max(120).nullish() }).parse(request.body);
    const r = await recordFor(ctx, target.parse(request.query));
    const row = await rowFor(ctx.workspace.id, r);
    await merge(row.id, body.answers, idsOf(ctx.workspace.questionnaireExtra ?? []));
    await db.update(questionnaire).set({ updatedBy: ctx.user.id, ...(body.internalNotes !== undefined ? { internalNotes: body.internalNotes || null } : {}), ...(body.designerName !== undefined ? { designerName: body.designerName || null } : {}) }).where(eq(questionnaire.id, row.id));
    return { ok: true };
  });

  app.post('/api/questionnaire/files/:questionId', async (request, reply) => {
    const ctx = await requireMember(request);
    mayWrite(ctx);
    const { questionId } = z.object({ questionId: z.string().startsWith('files.').max(80) }).parse(request.params);
    const r = await recordFor(ctx, target.parse(request.query));
    return reply.code(201).send({ file: await attach(ctx.workspace.id, await rowFor(ctx.workspace.id, r), questionId, request, ctx.user.id) });
  });

  /** The client's link, made the first time it is asked for. */
  app.post('/api/questionnaire/share', async (request) => {
    const ctx = await requireMember(request);
    mayWrite(ctx);
    const r = await recordFor(ctx, target.parse(request.query));
    const row = await rowFor(ctx.workspace.id, r);
    const token = row.shareToken ?? randomBytes(18).toString('base64url');
    if (!row.shareToken) await db.update(questionnaire).set({ shareToken: token }).where(eq(questionnaire.id, row.id));
    return { token };
  });

  // ---------- The organization's own questions ----------
  app.get('/api/questionnaire/questions', async (request) => {
    const ctx = await requireMember(request);
    mayRead(ctx);
    return { sections: sectionsFor(ctx.workspace.questionnaireExtra ?? []), extra: ctx.workspace.questionnaireExtra ?? [] };
  });
  app.put('/api/questionnaire/questions', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const { extra } = z
      .object({ extra: z.array(z.object({ id: z.string().startsWith('own.').max(80), section: z.string().max(40), label: z.string().trim().min(1, 'Write the question.').max(200), type: z.enum(['text', 'long', 'number', 'date', 'yesno', 'one', 'many']), options: z.array(z.string().trim().min(1).max(80)).max(30).optional() })).max(60) })
      .parse(request.body);
    await db.update(workspace).set({ questionnaireExtra: extra }).where(eq(workspace.id, ctx.workspace.id));
    return { extra };
  });

  // ---------- The client's page ----------
  app.get<{ Params: { token: string } }>('/api/public/brief/:token', async (request) => {
    rateLimit(`brief-read:${clientIp(request)}`, 120);
    const { q, w } = await shared(request.params.token);
    const [who] = q.leadId ? await db.select({ name: lead.name }).from(lead).where(eq(lead.id, q.leadId)) : await db.select({ name: deal.name }).from(deal).where(eq(deal.id, q.dealId!));
    return { organization: w.name, client: who?.name ?? '', sections: sectionsFor(w.questionnaireExtra ?? []), confirmation: confirmationText, answers: q.answers, files: await filesOf(w.id, q.answers), signedName: q.signedName, signedAt: q.signedAt };
  });
  app.put<{ Params: { token: string } }>('/api/public/brief/:token', async (request) => {
    rateLimit(`brief-save:${clientIp(request)}`, 600);
    const { q, w } = await shared(request.params.token);
    const body = z.object({ answers }).parse(request.body);
    await merge(q.id, body.answers, idsOf(w.questionnaireExtra ?? []));
    return { ok: true };
  });
  app.post<{ Params: { token: string; questionId: string } }>('/api/public/brief/:token/files/:questionId', async (request, reply) => {
    rateLimit(`brief-file:${clientIp(request)}`, 60);
    const { q } = await shared(request.params.token);
    const { questionId } = z.object({ token: z.string(), questionId: z.string().startsWith('files.').max(80) }).parse(request.params);
    if (((q.answers[questionId] as unknown[] | undefined)?.length ?? 0) >= 20) throw badRequest('Up to 20 files for each question.');
    return reply.code(201).send({ file: await attach(q.workspaceId, q, questionId, request, null) });
  });
  app.get<{ Params: { token: string; fileId: string } }>('/api/public/brief/:token/files/:fileId', async (request, reply) => {
    rateLimit(`brief-view:${clientIp(request)}`, 240);
    const { q, w } = await shared(request.params.token);
    const list = await filesOf(w.id, q.answers);
    const doc = list.find((x) => x.id === request.params.fileId);
    if (!doc) throw notFound('File');
    const [rev] = await db.select().from(documentRevision).where(eq(documentRevision.documentId, doc.id));
    reply.header('Content-Type', rev!.mimeType);
    reply.header('X-Content-Type-Options', 'nosniff');
    return reply.send(createReadStream(filePath(rev!.storageKey)));
  });
  app.post<{ Params: { token: string } }>('/api/public/brief/:token/submit', async (request) => {
    rateLimit(`brief-send:${clientIp(request)}`, 10);
    const { q, w } = await shared(request.params.token);
    const { name } = z.object({ name: z.string().trim().min(2, 'Type your name.').max(120), confirm: z.literal(true) }).parse(request.body);
    await db.update(questionnaire).set({ signedName: name, signedAt: now() }).where(eq(questionnaire.id, q.id));
    const [who] = q.leadId ? await db.select({ name: lead.name, owner: lead.ownerId }).from(lead).where(eq(lead.id, q.leadId)) : await db.select({ name: deal.name, owner: deal.ownerId }).from(deal).where(eq(deal.id, q.dealId!));
    await notify([who?.owner], { workspaceId: w.id, actorId: null, kind: 'approvals', action: `${name} filled in the design questionnaire`, recordType: 'lead', recordLabel: who?.name ?? '', link: q.leadId ? `/app/leads/${q.leadId}?tab=design` : `/app/pipeline/${q.dealId}?tab=design` });
    return { ok: true };
  });
}
