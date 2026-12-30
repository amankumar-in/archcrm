import { among, sees } from '../lib/record-access.js';
import { notify } from '../lib/notify.js';
import { ownerIds } from '../lib/purchase-log.js';
import { dwgAsDxf } from '../lib/dwg.js';
import { resolveLinks } from '../lib/spine.js';
import { completeTasks, addTaskFor } from './tasks.js';
// Documents: files for a client (drawings, 3D views, agreements…), each with revisions R0, R1, …
// and an optional client approval through a view-only link.
import { clientIp } from '../lib/ip.js';
import { randomBytes, randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync } from 'node:fs';
import { mkdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import multipart from '@fastify/multipart';
import { and, asc, desc, eq, ilike, inArray, isNull, or, sql, type SQL } from 'drizzle-orm';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z, ZodError } from 'zod';
import { db } from '../db/client.js';
import { env } from '../env.js';
import { contact, deal, dealActivity, document, documentFolder, documentResponse, documentRevision, lead, leadActivity, membership, project, task, user, workspace } from '../db/schema/index.js';
import { now } from '../lib/clock.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, HttpError, notFound } from '../lib/errors.js';
import { loadContact } from './contacts.js';
import { filePath } from './media.js';
import { rateLimit } from './public.js';

export const documentCategories = ['design_brief', 'moodboard', 'concept', 'drawing', '3d_view', 'render', 'agreement', 'quotation', 'invoice', 'site_photo', 'approval', 'purchase_order', 'other'] as const;
export const FILE_MAX = 100 * 1024 * 1024; // 100 MB: large PDF sets and 3D renders
const MAX_CHECKS = 5;
const DAY_MS = 86_400_000;

/** Common files in a design office. CAD and SketchUp files often arrive as application/octet-stream, so the extension decides. */
const allowedExt = new Set(['pdf', 'jpg', 'jpeg', 'png', 'webp', 'heic', 'dwg', 'dxf', 'skp', 'rvt', 'ifc', 'max', '3dm', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'csv', 'txt', 'zip', 'mp4', 'mov']);
const mimeByExt: Record<string, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  mp4: 'video/mp4',
  mov: 'video/quicktime',
};

type Doc = typeof document.$inferSelect;

/** Own-records roles see documents they added, or that belong to their leads and deals. */
async function canSee(ctx: WorkspaceContext, d: Doc) {
  // Asked to check it, a colleague can open it.
  if (sees(ctx, d.createdBy) || d.reviewerId === ctx.user.id) return true;
  if (d.leadId) {
    const [l] = await db.select({ ownerId: lead.ownerId }).from(lead).where(eq(lead.id, d.leadId));
    if (sees(ctx, l?.ownerId)) return true;
  }
  if (d.dealId) {
    const [x] = await db.select({ ownerId: deal.ownerId }).from(deal).where(eq(deal.id, d.dealId));
    if (sees(ctx, x?.ownerId)) return true;
  }
  if (d.contactId) {
    const [c] = await db.select({ ownerId: contact.ownerId }).from(contact).where(eq(contact.id, d.contactId));
    if (sees(ctx, c?.ownerId)) return true;
  }
  return false;
}

/** While a colleague has the current version, or has asked for changes to it, it does not go to the client. */
export function assertChecked(doc: typeof document.$inferSelect) {
  if (doc.reviewRevision !== doc.currentRevision) return;
  if (doc.reviewStatus === 'waiting') throw badRequest(`"${doc.title}" is still being checked.`);
  if (doc.reviewStatus === 'changes') throw badRequest(`"${doc.title}" needs changes first: upload the new version.`);
}

type Answer = { decision: 'approved' | 'changes_requested'; name: string; phoneLast4: string; note: string | null };

export const answerBody = z
  .object({
    decision: z.enum(['approved', 'changes_requested']),
    name: z.string().trim().min(2, 'Enter your name.').max(120),
    phoneLast4: z.string().trim().regex(/^\d{4}$/, 'Enter the last 4 digits of your mobile number.'),
    note: z.string().trim().max(2000).nullish().transform((v) => v || null),
  })
  .refine((v) => v.decision === 'approved' || v.note, { path: ['note'], message: 'Tell the designer what to change.' });

/** The client's one answer for the files in front of them: who they are is checked once, then each file records it. */
export async function answerDocuments(answers: Array<{ doc: typeof document.$inferSelect; answer: Answer }>, request: FastifyRequest) {
  const { doc, answer: body } = answers[0]!;
  // Only the revision that was sent, and only once per revision.
  if (doc.status !== 'for_approval' || doc.sharedRevision === null) throw badRequest('This revision has already been answered. The designer will share a new one if needed.');
  const phone = await clientPhoneFor(doc);
  if (!phone || phone.replace(/\D/g, '').slice(-4) !== body.phoneLast4) {
    // Five wrong tries lock the link for 30 minutes; the team sees each lock on the lead.
    const failed = doc.failedChecks + 1;
    const lock = failed >= MAX_CHECKS;
    await db
      .update(document)
      .set({ failedChecks: lock ? 0 : failed, lockedUntil: lock ? new Date(now().getTime() + 30 * 60_000) : doc.lockedUntil })
      .where(eq(document.id, doc.id));
    if (lock) await logActivity(doc.workspaceId, doc, `Client link for "${doc.title}" locked for 30 minutes after ${MAX_CHECKS} wrong mobile-digit tries (last from ${clientIp(request)})`, null);
    if (lock) throw new HttpError(429, 'locked', 'Too many wrong tries. This link is locked for 30 minutes. Contact the designer if you need help.');
    throw new ZodError([{ code: 'custom', path: ['phoneLast4'], message: 'Those digits do not match the mobile number the designer has for you.', input: body.phoneLast4 }]);
  }
  for (const x of answers) await recordAnswer(x.doc, x.answer, request);
  // One history row for one answer, naming what was approved and what has to change.
  await logOnce(answers.map((x) => x.doc), (docs) => {
    const mine = answers.filter((x) => docs.includes(x.doc));
    const named = (x: (typeof mine)[number]) => `"${x.doc.title}" (version ${x.doc.sharedRevision! + 1})`;
    const approved = mine.filter((x) => x.answer.decision === 'approved').map(named);
    const changes = mine.filter((x) => x.answer.decision === 'changes_requested').map((x) => `${named(x)}: ${x.answer.note}`);
    const said = [approved.length && `approved ${approved.join(', ')}`, changes.length && `asked for changes on ${changes.join('; ')}`].filter(Boolean).join(', and ');
    return `${body.name} (client) ${said}`;
  }, null);
}

/** Files of the same lead and deal share one history row. */
export async function logOnce(docs: Doc[], words: (docs: Doc[]) => string, userId: string | null) {
  const groups = new Map<string, Doc[]>();
  for (const d of docs) groups.set(`${d.leadId}:${d.dealId}`, [...(groups.get(`${d.leadId}:${d.dealId}`) ?? []), d]);
  for (const group of groups.values()) await logActivity(group[0]!.workspaceId, group[0]!, words(group), userId);
}

async function recordAnswer(doc: typeof document.$inferSelect, body: Answer, request: FastifyRequest) {
  const revision = doc.sharedRevision!;
  await db.transaction(async (tx) => {
    await tx.insert(documentResponse).values({
      documentId: doc.id,
      revision,
      decision: body.decision,
      name: body.name,
      note: body.note,
      confirmationText: body.decision === 'approved' ? documentConfirmation(doc.category) : null,
      verifiedBy: 'phone_digits',
      ip: clientIp(request),
      userAgent: String(request.headers['user-agent'] ?? '').slice(0, 300),
    });
    await tx
      .update(document)
      .set({ status: body.decision, clientResponseBy: body.name, clientResponseNote: body.note, clientResponseAt: now(), clientResponseRevision: revision, failedChecks: 0, lockedUntil: null })
      .where(eq(document.id, doc.id));
  });
  // Tell the team: an activity on the lead/deal and a task for whoever added the document.
  if (body.decision === 'approved') await closeDocTasks(doc.id, 'changes');
  const client = (await clientNameFor(doc)) ?? body.name;
  const [l] = doc.leadId ? await db.select({ ownerId: lead.ownerId }).from(lead).where(eq(lead.id, doc.leadId)) : [];
  await notify([doc.createdBy, l?.ownerId, ...(await ownerIds(doc.workspaceId))], { workspaceId: doc.workspaceId, actorId: null, kind: body.decision === 'approved' ? 'accepted' : 'rejected', action: body.decision === 'approved' ? `${client} approved the drawing “${doc.title}” (version ${revision + 1})` : `${client} asked for changes to “${doc.title}” (version ${revision + 1})`, recordType: 'document', recordLabel: doc.title, link: `/app/documents/${doc.id}`, snippet: body.note });
  if (doc.createdBy) {
    // Numbered and placed on the board like any other task.
    await addTaskFor(doc.workspaceId, doc.createdBy, {
      documentId: doc.id,
      title: (body.decision === 'approved' ? `Client approved ${doc.title}` : `Revise ${doc.title} for the client`).slice(0, 200),
      notes: body.note,
      // A change request is due by tomorrow; an approval is for information, with no due time.
      dueAt: body.decision === 'approved' ? null : new Date(now().getTime() + DAY_MS),
      priority: body.decision === 'approved' ? 'normal' : 'high',
      assignedTo: doc.createdBy,
      leadId: doc.leadId,
      dealId: doc.dealId,
    });
  }
}

export async function loadDoc(ctx: WorkspaceContext, id: string) {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) throw notFound('Document');
  const [row] = await db.select().from(document).where(and(eq(document.id, parsed.data), eq(document.workspaceId, ctx.workspace.id)));
  if (!row || !(await canSee(ctx, row))) throw notFound('Document');
  return row;
}

/** Store the uploaded file; returns the revision values. */
export async function storeFile(ctx: WorkspaceContext, file: NonNullable<Awaited<ReturnType<import('fastify').FastifyRequest['file']>>>, folder = 'documents') {
  const ext = (path.extname(file.filename).slice(1) || '').toLowerCase();
  if (!allowedExt.has(ext)) {
    file.file.resume();
    throw badRequest('This file type is not supported. Use PDF, images, CAD (DWG, DXF, SKP, RVT), Office files, ZIP or video.');
  }
  const key = path.join(ctx.workspace.id, folder, `${randomUUID()}.${ext}`);
  const target = filePath(key);
  await mkdir(path.dirname(target), { recursive: true });
  await pipeline(file.file, createWriteStream(target));
  const { size } = await stat(target);
  if (file.file.truncated || size > FILE_MAX) {
    await rm(target, { force: true });
    throw new HttpError(413, 'too_large', 'Files can be up to 100 MB. Split large drawing sets or compress them.');
  }
  return { fileName: file.filename.slice(0, 200) || `file.${ext}`, mimeType: mimeByExt[ext] ?? (file.mimetype || 'application/octet-stream'), sizeBytes: size, storageKey: key };
}

/** A drawing as DXF, for the viewer on the page (DWG files can't be drawn by a browser). */
export async function sendDxf(reply: FastifyReply, rev: typeof documentRevision.$inferSelect) {
  if (!/\.dwg$/i.test(rev.fileName)) throw badRequest('Only DWG drawings have a DXF copy.');
  const copy = await dwgAsDxf(filePath(rev.storageKey));
  reply.header('Content-Type', 'image/vnd.dxf');
  reply.header('Cache-Control', 'private, max-age=3600');
  reply.header('X-Content-Type-Options', 'nosniff');
  return reply.send(createReadStream(copy));
}

export function sendFile(reply: FastifyReply, rev: Pick<typeof documentRevision.$inferSelect, 'fileName' | 'mimeType' | 'sizeBytes' | 'storageKey'>, download: boolean) {
  const safeName = rev.fileName.replace(/["\\\r\n]/g, '_');
  reply.header('Content-Type', rev.mimeType);
  reply.header('Content-Length', String(rev.sizeBytes));
  // PDFs and images open in the browser; everything else downloads.
  const inline = !download && (rev.mimeType === 'application/pdf' || rev.mimeType.startsWith('image/') || rev.mimeType.startsWith('video/'));
  reply.header('Content-Disposition', `${inline ? 'inline' : 'attachment'}; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(rev.fileName)}`);
  reply.header('Cache-Control', 'private, max-age=300');
  reply.header('X-Content-Type-Options', 'nosniff');
  // The web app (another origin) shows PDFs in a frame; allow only our own web origins to frame files.
  reply.removeHeader('X-Frame-Options');
  reply.header('Content-Security-Policy', `default-src 'none'; frame-ancestors 'self' ${env.WEB_ORIGINS.join(' ')}`);
  return reply.send(createReadStream(filePath(rev.storageKey)));
}

const metaBody = z.object({
  title: z.string().trim().min(1, 'Give the document a title.').max(200),
  category: z.enum(documentCategories),
  leadId: z.uuid().nullish(),
  dealId: z.uuid().nullish(),
  projectId: z.uuid().nullish(),
  contactId: z.uuid().nullish(),
  folderId: z.uuid().nullish(),
  notes: z.string().trim().max(2000).nullish().transform((v) => v || null),
});

async function checkFolder(ctx: WorkspaceContext, id: string | null | undefined) {
  if (!id) return;
  const [f] = await db.select({ id: documentFolder.id }).from(documentFolder).where(and(eq(documentFolder.id, id), eq(documentFolder.workspaceId, ctx.workspace.id)));
  if (!f) throw badRequest('That folder no longer exists.');
}

async function checkLinks(ctx: WorkspaceContext, body: { leadId?: string | null; dealId?: string | null; projectId?: string | null; contactId?: string | null }) {
  if (body.contactId) await loadContact(ctx, body.contactId);
  if (body.projectId) {
    const s = await resolveLinks(ctx.workspace.id, body);
    return { leadId: s.leadId, dealId: s.dealId, projectId: s.projectId };
  }
  let leadId = body.leadId ?? null;
  if (body.dealId) {
    const [d] = await db.select({ id: deal.id, leadId: deal.leadId }).from(deal).where(and(eq(deal.id, body.dealId), eq(deal.workspaceId, ctx.workspace.id)));
    if (!d) throw badRequest('That lead does not exist.');
    leadId = leadId ?? d.leadId;
  }
  if (leadId) {
    const [l] = await db.select({ id: lead.id }).from(lead).where(and(eq(lead.id, leadId), eq(lead.workspaceId, ctx.workspace.id)));
    if (!l) throw badRequest('That lead does not exist.');
  }
  return { leadId, dealId: body.dealId ?? null };
}

const fieldValue = (fields: unknown, name: string) => {
  const f = (fields as Record<string, { value?: unknown } | undefined>)[name];
  return typeof f?.value === 'string' && f.value !== '' ? f.value : undefined;
};

async function removeForGood(ids: string[]) {
  if (!ids.length) return;
  const revs = await db.select({ key: documentRevision.storageKey }).from(documentRevision).where(inArray(documentRevision.documentId, ids));
  await db.delete(document).where(inArray(document.id, ids));
  await Promise.all(revs.map((r) => rm(filePath(r.key), { force: true })));
}

async function purgeBin(workspaceId: string) {
  const old = await db.select({ id: document.id }).from(document).where(and(eq(document.workspaceId, workspaceId), sql`${document.deletedAt} < now() - interval '30 days'`));
  await removeForGood(old.map((d) => d.id));
}

export async function documentRoutes(app: FastifyInstance) {
  await app.register(multipart, { limits: { fileSize: FILE_MAX, files: 1, fields: 12 } });

  app.get('/api/documents', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'documents.view');
    const q = z
      .object({ q: z.string().trim().max(100).optional(), category: z.enum(documentCategories).optional(), leadId: z.uuid().optional(), dealId: z.uuid().optional(), projectId: z.uuid().optional(), contactId: z.uuid().optional(), status: z.string().optional(), view: z.enum(['all', 'starred', 'bin']).default('all'), folder: z.union([z.uuid(), z.literal('root')]).optional() })
      .parse(request.query);
    // Files in the bin for more than 30 days go for good (Drive's Trash rule).
    if (q.view === 'bin') await purgeBin(ctx.workspace.id);
    const filters: (SQL | undefined)[] = [eq(document.workspaceId, ctx.workspace.id), q.view === 'bin' ? sql`${document.deletedAt} is not null` : sql`${document.deletedAt} is null`];
    if (q.view === 'starred') filters.push(eq(document.starred, true));
    filters.push(among(ctx, document.createdBy, lead.ownerId, deal.ownerId, sql`(select owner_id from contact where id = ${document.contactId})`));
    if (q.category) filters.push(eq(document.category, q.category));
    if (q.status) filters.push(eq(document.status, q.status as Doc['status']));
    if (q.leadId) filters.push(eq(document.leadId, q.leadId));
    // A project also shows what was filed on its client, lead or deal and not on another project: the team looks here.
    if (q.projectId) filters.push(sql`(${document.projectId} = ${q.projectId} or (${document.projectId} is null and exists (select 1 from project p left join deal d on d.id = p.deal_id left join lead l on l.id = coalesce(p.lead_id, d.lead_id) where p.id = ${q.projectId} and (coalesce(p.contact_id, d.contact_id, l.contact_id) = ${document.contactId} or coalesce(p.lead_id, d.lead_id) = ${document.leadId} or p.deal_id = ${document.dealId}))))`);
    // A person's files: their own, and those on their leads, deals and projects.
    if (q.contactId) filters.push(sql`(${document.contactId} = ${q.contactId} or ${document.leadId} in (select id from lead where contact_id = ${q.contactId}) or ${document.dealId} in (select id from deal where contact_id = ${q.contactId}) or ${document.projectId} in (select id from project where contact_id = ${q.contactId}))`);
    // Inside a folder: its own files only (Drive). Searching looks everywhere.
    if (q.folder && !q.q) filters.push(q.folder === 'root' ? isNull(document.folderId) : eq(document.folderId, q.folder));
    // A deal's documents include those added on its lead before it became a deal.
    if (q.dealId) filters.push(or(eq(document.dealId, q.dealId), sql`${document.leadId} = (select ${deal.leadId} from ${deal} where ${deal.id} = ${q.dealId})`));
    // By the file's title or by whose it is: the lead, the client or the project.
    if (q.q) filters.push(or(
      ilike(document.title, `%${q.q}%`), ilike(lead.name, `%${q.q}%`),
      sql`exists (select 1 from contact c where c.id = coalesce(${document.contactId}, ${lead.contactId}, ${deal.contactId}, (select contact_id from project where id = ${document.projectId})) and c.name ilike ${`%${q.q}%`})`,
      sql`exists (select 1 from project p where p.id = ${document.projectId} and p.name ilike ${`%${q.q}%`})`,
    ));
    const rows = await db
      .select({
        id: document.id,
        title: document.title,
        category: document.category,
        status: document.status,
        currentRevision: document.currentRevision,
        sharedRevision: document.sharedRevision,
        reviewStatus: document.reviewStatus,
        reviewRevision: document.reviewRevision,
        leadId: document.leadId,
        leadName: lead.name,
        dealId: document.dealId,
        dealName: deal.name,
        projectId: document.projectId,
        projectName: sql<string | null>`(select name from project where id = ${document.projectId})`,
        // Uploaded on a client's page, with no lead or project yet: it is still theirs.
        contactId: document.contactId,
        contactName: sql<string | null>`(select name from contact where id = ${document.contactId})`,
        folderId: document.folderId,
        updatedAt: document.updatedAt,
        starred: document.starred,
        deletedAt: document.deletedAt,
        revisionLabel: documentRevision.label,
        fileName: documentRevision.fileName,
        mimeType: documentRevision.mimeType,
        sizeBytes: documentRevision.sizeBytes,
      })
      .from(document)
      .leftJoin(lead, eq(lead.id, document.leadId))
      .leftJoin(deal, eq(deal.id, document.dealId))
      .leftJoin(documentRevision, and(eq(documentRevision.documentId, document.id), eq(documentRevision.revision, document.currentRevision)))
      .where(and(...filters))
      .orderBy(desc(document.starred), desc(document.updatedAt))
      .limit(300);
    return { documents: rows };
  });

  /** New document with its first file (R0). Send the text fields before the file. */
  app.post('/api/documents', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'documents.create');
    const file = await request.file();
    if (!file) throw badRequest('Choose a file to upload.');
    const parsed = metaBody.safeParse({
      title: fieldValue(file.fields, 'title') ?? file.filename.replace(/\.[^.]+$/, ''),
      category: fieldValue(file.fields, 'category') ?? 'other',
      leadId: fieldValue(file.fields, 'leadId'),
      dealId: fieldValue(file.fields, 'dealId'),
      projectId: fieldValue(file.fields, 'projectId'),
      contactId: fieldValue(file.fields, 'contactId'),
      folderId: fieldValue(file.fields, 'folderId'),
      notes: fieldValue(file.fields, 'notes'),
    });
    if (!parsed.success) {
      file.file.resume();
      throw parsed.error;
    }
    let links: { leadId: string | null; dealId: string | null };
    try {
      links = await checkLinks(ctx, parsed.data);
      await checkFolder(ctx, parsed.data.folderId);
    } catch (e) {
      file.file.resume();
      throw e;
    }
    const stored = await storeFile(ctx, file);
    const created = await db.transaction(async (tx) => {
      const [doc] = await tx
        .insert(document)
        .values({ ...parsed.data, title: documentTitle(parsed.data.title, parsed.data.category, now()), ...links, workspaceId: ctx.workspace.id, createdBy: ctx.user.id })
        .returning();
      await tx.insert(documentRevision).values({ ...stored, documentId: doc!.id, revision: 0, label: fieldValue(file.fields, 'label')?.slice(0, 60) ?? 'R0', uploadedBy: ctx.user.id });
      return doc!;
    });
    return reply.code(201).send({ document: created });
  });

  app.get<{ Params: { id: string } }>('/api/documents/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'documents.view');
    const doc = await loadDoc(ctx, request.params.id);
    const [revisions, [links]] = await Promise.all([
      db
        .select({ id: documentRevision.id, revision: documentRevision.revision, label: documentRevision.label, fileName: documentRevision.fileName, mimeType: documentRevision.mimeType, sizeBytes: documentRevision.sizeBytes, note: documentRevision.note, createdAt: documentRevision.createdAt, uploadedByName: user.name, storageKey: documentRevision.storageKey })
        .from(documentRevision)
        .leftJoin(user, eq(user.id, documentRevision.uploadedBy))
        .where(eq(documentRevision.documentId, doc.id))
        .orderBy(desc(documentRevision.revision)),
      db
        .select({ leadName: lead.name, leadPhone: lead.phone, dealName: deal.name, contactName: contact.name, projectName: project.name })
        .from(document)
        .leftJoin(contact, eq(contact.id, document.contactId))
        .leftJoin(project, eq(project.id, document.projectId))
        .leftJoin(lead, eq(lead.id, document.leadId))
        .leftJoin(deal, eq(deal.id, document.dealId))
        .where(eq(document.id, doc.id)),
    ]);
    // Opening the document means the approval has been seen: close the "Client approved" task.
    await completeTasks(ctx.workspace.id, ctx.user.id, and(eq(task.documentId, doc.id), eq(task.assignedTo, ctx.user.id), sql`${task.title} like 'Client approved %'`)!);
    const responses = await db
      .select({ id: documentResponse.id, revision: documentResponse.revision, decision: documentResponse.decision, name: documentResponse.name, note: documentResponse.note, verifiedBy: documentResponse.verifiedBy, createdAt: documentResponse.createdAt })
      .from(documentResponse)
      .where(eq(documentResponse.documentId, doc.id))
      .orderBy(desc(documentResponse.createdAt));
    const { shareToken, ...rest } = doc;
    return {
      document: { ...rest, shared: Boolean(shareToken), locked: Boolean(doc.lockedUntil && doc.lockedUntil > now()) },
      // missing: the record is there but its file is not, so the page says so instead of showing an empty frame.
      revisions: revisions.map(({ storageKey, ...r }) => ({ ...r, missing: !existsSync(filePath(storageKey)) })),
      responses,
      leadName: links?.leadName ?? null,
      dealName: links?.dealName ?? null,
      contactName: links?.contactName ?? null,
      projectName: links?.projectName ?? null,
      clientPhone: await clientPhoneFor(doc),
      clientName: await clientNameFor(doc),
      reviewerName: doc.reviewerId ? ((await db.select({ name: user.name }).from(user).where(eq(user.id, doc.reviewerId)))[0]?.name ?? null) : null,
    };
  });

  app.patch<{ Params: { id: string } }>('/api/documents/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'documents.edit');
    const doc = await loadDoc(ctx, request.params.id);
    // Star alone (Drive's star) or the document's details.
    const star = z.object({ starred: z.boolean() }).strict().safeParse(request.body);
    if (star.success) {
      const [row] = await db.update(document).set({ starred: star.data.starred }).where(eq(document.id, doc.id)).returning();
      return { document: row };
    }
    const expiry = z.object({ shareExpiresOn: z.iso.date().nullable() }).strict().safeParse(request.body);
    if (expiry.success) {
      const [row] = await db.update(document).set({ shareExpiresOn: expiry.data.shareExpiresOn }).where(eq(document.id, doc.id)).returning();
      return { document: row };
    }
    const move = z.object({ folderId: z.uuid().nullable() }).strict().safeParse(request.body);
    if (move.success) {
      await checkFolder(ctx, move.data.folderId);
      const [row] = await db.update(document).set({ folderId: move.data.folderId }).where(eq(document.id, doc.id)).returning();
      return { document: row };
    }
    const body = metaBody.parse(request.body);
    const links = await checkLinks(ctx, body);
    await checkFolder(ctx, body.folderId);
    const [row] = await db.update(document).set({ ...body, ...links }).where(eq(document.id, doc.id)).returning();
    return { document: row };
  });

  // ---------- Folders (Drive, Procore) ----------
  app.get('/api/document-folders', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'documents.view');
    const rows = await db
      .select({
        id: documentFolder.id,
        name: documentFolder.name,
        parentId: documentFolder.parentId,
        files: sql<number>`(select count(*)::int from document d where d.folder_id = "document_folder"."id" and d.deleted_at is null)`,
      })
      .from(documentFolder)
      .where(eq(documentFolder.workspaceId, ctx.workspace.id))
      .orderBy(asc(documentFolder.name));
    return { folders: rows };
  });

  const folderBody = z.object({ name: z.string().trim().min(1, 'Name the folder.').max(80), parentId: z.uuid().nullish() });
  app.post('/api/document-folders', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'documents.create');
    const b = folderBody.parse(request.body);
    await checkFolder(ctx, b.parentId);
    const [dupe] = await db.select({ id: documentFolder.id }).from(documentFolder).where(and(eq(documentFolder.workspaceId, ctx.workspace.id), b.parentId ? eq(documentFolder.parentId, b.parentId) : isNull(documentFolder.parentId), sql`lower(${documentFolder.name}) = lower(${b.name})`));
    if (dupe) throw badRequest('There is already a folder with that name here.');
    const [row] = await db.insert(documentFolder).values({ workspaceId: ctx.workspace.id, name: b.name, parentId: b.parentId ?? null, createdBy: ctx.user.id }).returning();
    return reply.code(201).send({ folder: row });
  });

  app.patch<{ Params: { id: string } }>('/api/document-folders/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'documents.edit');
    const id = z.uuid().parse(request.params.id);
    await checkFolder(ctx, id);
    const b = folderBody.partial().parse(request.body);
    if (b.parentId) {
      await checkFolder(ctx, b.parentId);
      // Not into itself or one of its own folders.
      const loop = (await db.execute(sql`with recursive up(id, parent) as (select id, parent_id from document_folder where id = ${b.parentId}
        union select f.id, f.parent_id from document_folder f join up on f.id = up.parent) select 1 from up where id = ${id} limit 1`)) as unknown as { rows: unknown[] };
      if (loop.rows.length) throw badRequest('A folder cannot go inside itself.');
    }
    const [row] = await db.update(documentFolder).set({ ...(b.name ? { name: b.name } : {}), ...(b.parentId !== undefined ? { parentId: b.parentId ?? null } : {}) }).where(eq(documentFolder.id, id)).returning();
    return { folder: row };
  });

  /** Delete a folder: its files and folders move up to where it was, so nothing is lost (Procore asks; this keeps them). */
  app.delete<{ Params: { id: string } }>('/api/document-folders/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'documents.delete');
    const id = z.uuid().parse(request.params.id);
    const [f] = await db.select().from(documentFolder).where(and(eq(documentFolder.id, id), eq(documentFolder.workspaceId, ctx.workspace.id)));
    if (!f) throw notFound('Folder');
    await db.transaction(async (tx) => {
      await tx.update(document).set({ folderId: f.parentId }).where(eq(document.folderId, f.id));
      await tx.update(documentFolder).set({ parentId: f.parentId }).where(eq(documentFolder.parentId, f.id));
      await tx.delete(documentFolder).where(eq(documentFolder.id, f.id));
    });
    return { ok: true };
  });

  /** Move several documents into a folder at once (Drive's Move to). */
  app.post('/api/documents/move', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'documents.edit');
    const b = z.object({ ids: z.array(z.uuid()).min(1).max(300), folderId: z.uuid().nullable() }).parse(request.body);
    await checkFolder(ctx, b.folderId);
    const rows = await db.update(document).set({ folderId: b.folderId }).where(and(eq(document.workspaceId, ctx.workspace.id), inArray(document.id, b.ids))).returning({ id: document.id });
    return { moved: rows.length };
  });

  /** Upload a new revision (R1, R2…). It replaces the current file and needs the client's approval again. */
  app.post<{ Params: { id: string } }>('/api/documents/:id/revisions', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'documents.edit');
    const doc = await loadDoc(ctx, request.params.id);
    const file = await request.file();
    if (!file) throw badRequest('Choose a file to upload.');
    const note = fieldValue(file.fields, 'note')?.slice(0, 500) ?? null;
    const stored = await storeFile(ctx, file);
    const revision = doc.currentRevision + 1;
    const label = fieldValue(file.fields, 'label')?.slice(0, 60) || `R${revision}`;
    await db.transaction(async (tx) => {
      await tx.insert(documentRevision).values({ ...stored, note, label, documentId: doc.id, revision, uploadedBy: ctx.user.id });
      await tx
        .update(document)
        // The client's answer on the sent revision stands; the new revision is a draft until it is sent.
        .set({ currentRevision: revision, status: doc.sharedRevision === null ? 'draft' : doc.status })
        .where(eq(document.id, doc.id));
    });
    return reply.code(201).send({ revision });
  });

  app.get<{ Params: { id: string; rev: string }; Querystring: { download?: string; as?: string } }>('/api/documents/:id/revisions/:rev/file', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'documents.view');
    const doc = await loadDoc(ctx, request.params.id);
    const [rev] = await db
      .select()
      .from(documentRevision)
      .where(and(eq(documentRevision.documentId, doc.id), eq(documentRevision.revision, Number(request.params.rev) || 0)));
    if (!rev) throw notFound('File');
    if (request.query.as === 'dxf') return sendDxf(reply, rev);
    return sendFile(reply, rev, request.query.download === '1');
  });

  /**
   * The client's link. Making it changes nothing for the client: they see a revision only after it is
   * marked as sent. The client must be linked with a mobile number, which approvals are checked against.
   */
  app.post<{ Params: { id: string } }>('/api/documents/:id/request-approval', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'documents.edit');
    const doc = await loadDoc(ctx, request.params.id);
    const phone = await clientPhoneFor(doc);
    if (!phone) throw badRequest('Link this document to a client with a mobile number first, so the client can confirm who they are.');
    const token = doc.shareToken ?? randomBytes(18).toString('base64url');
    if (!doc.shareToken) await db.update(document).set({ shareToken: token }).where(eq(document.id, doc.id));
    return { token, phone };
  });

  /** A colleague checks the current revision before the client sees it. */
  app.post<{ Params: { id: string } }>('/api/documents/:id/ask-review', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'documents.edit');
    const doc = await loadDoc(ctx, request.params.id);
    const { reviewerId } = z.object({ reviewerId: z.string().min(1) }).parse(request.body);
    const [member] = await db.select({ id: membership.userId }).from(membership).where(and(eq(membership.workspaceId, ctx.workspace.id), eq(membership.userId, reviewerId)));
    if (!member) throw badRequest('Choose someone from your team.');
    await db.update(document).set({ reviewerId, reviewStatus: 'waiting', reviewRevision: doc.currentRevision, reviewNote: null, reviewedAt: null }).where(eq(document.id, doc.id));
    await completeTasks(ctx.workspace.id, ctx.user.id, and(eq(task.documentId, doc.id), sql`${task.title} like 'Check %'`)!);
    await addTaskFor(ctx.workspace.id, ctx.user.id, { documentId: doc.id, title: `Check ${doc.title} before the client sees it`.slice(0, 200), dueAt: null, assignedTo: reviewerId, leadId: doc.leadId, dealId: doc.dealId, projectId: doc.projectId });
    if (reviewerId !== ctx.user.id) await notify([reviewerId], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'assigned', action: `asked you to check “${doc.title}”`, recordType: 'document', recordLabel: doc.title, link: `/app/documents/${doc.id}` });
    return { ok: true };
  });

  app.post<{ Params: { id: string } }>('/api/documents/:id/review', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'documents.view');
    const doc = await loadDoc(ctx, request.params.id);
    const body = z.object({ decision: z.enum(['ok', 'changes']), note: z.string().trim().max(2000).nullish().transform((v) => v || null) })
      .refine((v) => v.decision === 'ok' || v.note, { path: ['note'], message: 'Say what to change.' })
      .parse(request.body);
    if (doc.reviewStatus !== 'waiting' || doc.reviewerId !== ctx.user.id) throw badRequest('You have not been asked to check this.');
    if (doc.reviewRevision !== doc.currentRevision) throw badRequest('A newer version has been uploaded. Ask for a check again.');
    await db.update(document).set({ reviewStatus: body.decision, reviewNote: body.note, reviewedAt: now() }).where(eq(document.id, doc.id));
    await completeTasks(ctx.workspace.id, ctx.user.id, and(eq(task.documentId, doc.id), sql`${task.title} like 'Check %'`)!);
    await logActivity(ctx.workspace.id, doc, body.decision === 'ok' ? `${ctx.user.name} checked "${doc.title}": ready for the client` : `${ctx.user.name} asked for changes to "${doc.title}" before the client sees it: ${body.note}`, ctx.user.id);
    if (doc.createdBy && doc.createdBy !== ctx.user.id) await notify([doc.createdBy], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: body.decision === 'ok' ? 'accepted' : 'rejected', action: body.decision === 'ok' ? `checked “${doc.title}”: ready to send` : `asked for changes to “${doc.title}”`, recordType: 'document', recordLabel: doc.title, link: `/app/documents/${doc.id}`, snippet: body.note });
    return { ok: true };
  });

  /** After the link is actually sent: the current revision becomes the one the client can approve. */
  app.post<{ Params: { id: string } }>('/api/documents/:id/mark-sent', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'documents.edit');
    const doc = await loadDoc(ctx, request.params.id);
    assertChecked(doc);
    if (!doc.shareToken) throw badRequest('Share the link with the client first.');
    if (doc.status === 'approved' && doc.sharedRevision === doc.currentRevision) throw badRequest('This revision is already approved.');
    if (doc.status === 'changes_requested' && doc.sharedRevision === doc.currentRevision) throw badRequest('Upload a new revision with the changes before sending it again.');
    const [row] = await db
      .update(document)
      .set({ status: 'for_approval', sharedRevision: doc.currentRevision, sentAt: now() })
      .where(eq(document.id, doc.id))
      .returning();
    await logActivity(ctx.workspace.id, doc, `Document "${doc.title}" (version ${doc.currentRevision + 1}) sent to the client for approval`, ctx.user.id);
    // The designer has acted on the client's change request.
    await closeDocTasks(doc.id, 'changes');
    await closeDocTasks(doc.id, 'approved');
    return { document: row };
  });

  /** Unlock the client link after too many wrong tries (the designer has checked with the client). */
  app.post<{ Params: { id: string } }>('/api/documents/:id/unlock', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'documents.edit');
    const doc = await loadDoc(ctx, request.params.id);
    await db.update(document).set({ lockedUntil: null, failedChecks: 0 }).where(eq(document.id, doc.id));
    await logActivity(ctx.workspace.id, doc, `Client link for "${doc.title}" unlocked`, ctx.user.id);
    return { ok: true };
  });

  app.delete<{ Params: { id: string } }>('/api/documents/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'documents.delete');
    const doc = await loadDoc(ctx, request.params.id);
    // First delete moves it to the bin (restorable); deleting from the bin removes it and its files for good.
    if (!doc.deletedAt) {
      await db.update(document).set({ deletedAt: now(), deletedBy: ctx.user.id }).where(eq(document.id, doc.id));
      return reply.code(204).send();
    }
    await removeForGood([doc.id]);
    return reply.code(204).send();
  });

  app.post<{ Params: { id: string } }>('/api/documents/:id/restore', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'documents.delete');
    const doc = await loadDoc(ctx, request.params.id);
    const [row] = await db.update(document).set({ deletedAt: null, deletedBy: null }).where(eq(document.id, doc.id)).returning();
    return { document: row };
  });

  // ---------- Client's view-and-approve link (no sign-in) ----------
  const shared = async (token: string) => {
    if (!/^[A-Za-z0-9_-]{20,40}$/.test(token)) throw notFound('Document');
    const [row] = await db
      .select({ doc: document, firm: workspace })
      .from(document)
      .innerJoin(workspace, eq(workspace.id, document.workspaceId))
      .where(eq(document.shareToken, token));
    // Nothing is visible until a revision has been marked as sent; drafts are never shown.
    if (!row || row.doc.deletedAt) throw notFound('Document');
    if (row.doc.shareExpiresOn && row.doc.shareExpiresOn < new Date(now().getTime() + 330 * 60_000).toISOString().slice(0, 10)) throw new HttpError(410, 'link_expired', 'This link has expired. Ask for a new one.');
    if (row.doc.sharedRevision === null) throw new HttpError(404, 'not_shared', 'This document has not been shared yet. The designer will send it when it is ready.');
    const [rev] = await db
      .select()
      .from(documentRevision)
      .where(and(eq(documentRevision.documentId, row.doc.id), eq(documentRevision.revision, row.doc.sharedRevision)));
    if (!rev) throw notFound('Document');
    return { ...row, rev };
  };

  app.get<{ Params: { token: string } }>('/api/public/documents/:token', async (request, reply) => {
    const { doc, firm, rev } = await shared(request.params.token);
    reply.header('Cache-Control', 'no-store');
    reply.header('X-Robots-Tag', 'noindex');
    // The answer shown is the one for this revision only.
    const answered = doc.clientResponseRevision === doc.sharedRevision && doc.status !== 'for_approval';
    return {
      firm: {
        name: firm.legalName || firm.name,
        phone: firm.phone,
        email: firm.email,
        website: firm.website,
        address: [firm.addressLine, firm.city, firm.pincode].filter(Boolean).join(', ') || null,
        hasLogo: Boolean(firm.logoKey),
      },
      document: {
        title: doc.title,
        category: doc.category,
        confirmation: documentConfirmation(doc.category),
        status: answered ? doc.status : 'for_approval',
        revision: doc.sharedRevision,
        note: rev.note,
        sentAt: doc.sentAt,
        clientResponseBy: answered ? doc.clientResponseBy : null,
        clientResponseNote: answered ? doc.clientResponseNote : null,
        clientResponseAt: answered ? doc.clientResponseAt : null,
      },
      file: { fileName: rev.fileName, mimeType: rev.mimeType, sizeBytes: rev.sizeBytes, missing: !existsSync(filePath(rev.storageKey)) },
    };
  });

  app.get<{ Params: { token: string } }>('/api/public/documents/:token/logo', async (request, reply) => {
    const { firm } = await shared(request.params.token);
    if (!firm.logoKey) throw notFound('Logo');
    const full = filePath(firm.logoKey);
    const ext = path.extname(full).slice(1);
    reply.header('Content-Type', ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg');
    reply.header('Cache-Control', 'private, max-age=300');
    return reply.send(createReadStream(full));
  });

  /** Each revision has its own address, so a browser never shows a cached older file under a newer label. */
  app.get<{ Params: { token: string; rev: string }; Querystring: { download?: string; as?: string } }>('/api/public/documents/:token/file/:rev', async (request, reply) => {
    const { rev } = await shared(request.params.token);
    if (Number(request.params.rev) !== rev.revision) throw notFound('File');
    if (request.query.as === 'dxf') return sendDxf(reply, rev);
    return sendFile(reply, rev, request.query.download === '1');
  });

  app.post<{ Params: { token: string } }>('/api/public/documents/:token/respond', async (request) => {
    rateLimit(`doc:${clientIp(request)}`, 10);
    const { doc } = await shared(request.params.token);
    if (doc.lockedUntil && doc.lockedUntil > now()) {
      throw new HttpError(429, 'locked', 'Too many wrong tries. This link is locked for 30 minutes. Contact the designer if you need help.');
    }
    const body = answerBody.parse(request.body);
    await answerDocuments([{ doc, answer: body }], request);
    return { ok: true };
  });
}


/** Who the document goes to, to greet by name. */
export async function clientNameFor(doc: Doc): Promise<string | null> {
  const { rows } = await db.execute(sql`select coalesce((select name from lead where id = ${doc.leadId}), (select c.name from deal d join contact c on c.id = d.contact_id where d.id = ${doc.dealId}), (select l.name from deal d join lead l on l.id = d.lead_id where d.id = ${doc.dealId}),
    (select client_name from project where id = ${doc.projectId}), (select name from contact where id = ${doc.contactId})) as name`);
  return (rows[0] as { name: string | null } | undefined)?.name ?? null;
}

/** The client's mobile number: from the linked lead, or the deal's contact or lead. */
export async function clientPhoneFor(doc: Doc) {
  if (doc.leadId) {
    const [l] = await db.select({ phone: lead.phone }).from(lead).where(eq(lead.id, doc.leadId));
    if (l?.phone) return l.phone;
  }
  if (doc.dealId) {
    const [d] = await db
      .select({ contactPhone: contact.phone, leadPhone: lead.phone })
      .from(deal)
      .leftJoin(contact, eq(contact.id, deal.contactId))
      .leftJoin(lead, eq(lead.id, deal.leadId))
      .where(eq(deal.id, doc.dealId));
    const phone = d?.contactPhone ?? d?.leadPhone;
    if (phone) return phone;
  }
  if (doc.projectId) {
    // A project started without a lead still knows its client.
    const [p] = await db.select({ phone: project.clientPhone }).from(project).where(eq(project.id, doc.projectId));
    if (p?.phone) return p.phone;
  }
  if (doc.contactId) {
    const [c] = await db.select({ phone: contact.phone }).from(contact).where(eq(contact.id, doc.contactId));
    if (c?.phone) return c.phone;
  }
  return null;
}

export async function logActivity(workspaceId: string, doc: Doc, body: string, userId: string | null) {
  if (doc.leadId) await db.insert(leadActivity).values({ workspaceId, leadId: doc.leadId, type: 'note', body, createdBy: userId });
  // Documents added on a lead also show on the deal that lead became.
  let dealId = doc.dealId;
  if (!dealId && doc.leadId) {
    const [d] = await db.select({ id: deal.id }).from(deal).where(eq(deal.leadId, doc.leadId)).orderBy(desc(deal.createdAt)).limit(1);
    dealId = d?.id ?? null;
  }
  if (dealId) await db.insert(dealActivity).values({ workspaceId, dealId, type: 'note', body, createdBy: userId });
}

/** Close the open "client asked for changes" tasks of a document once the designer or client has moved on. */
export async function closeDocTasks(documentId: string, kind: 'changes' | 'approved') {
  // Change requests made before were titled "Client asked for changes: …".
  const titled = kind === 'changes' ? or(sql`${task.title} like 'Revise %'`, sql`${task.title} like 'Client asked for changes:%'`) : sql`${task.title} like 'Client approved %'`;
  const [doc] = await db.select({ workspaceId: document.workspaceId }).from(document).where(eq(document.id, documentId));
  if (doc) await completeTasks(doc.workspaceId, null, and(eq(task.documentId, documentId), titled)!);
}
import { documentConfirmation } from '../modules/confirmations.js';
import { documentTitle } from '../modules/document-title.js';
