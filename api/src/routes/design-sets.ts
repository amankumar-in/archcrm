// Several design files sent together: the client looks through them and answers once, on one link.
import { randomBytes } from 'node:crypto';
import { createReadStream, existsSync } from 'node:fs';
import path from 'node:path';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { designSet, document, documentRevision, workspace } from '../db/schema/index.js';
import { now } from '../lib/clock.js';
import { clientIp } from '../lib/ip.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, HttpError, notFound } from '../lib/errors.js';
import { confirmations } from '../modules/confirmations.js';
import { answerBody, answerDocuments, assertChecked, clientNameFor, clientPhoneFor, closeDocTasks, loadDoc, logOnce, sendDxf, sendFile } from './documents.js';
import { filePath } from './media.js';
import { rateLimit } from './public.js';

/** What the client's page can show: nobody is asked to approve a file they cannot see. */
const viewable = (mime: string, fileName: string) => /\.(dxf|dwg)$/i.test(fileName) || mime === 'application/pdf' || (mime.startsWith('image/') && mime !== 'image/heic') || mime.startsWith('video/');

async function loadSet(ctx: WorkspaceContext, id: string) {
  const [set] = z.uuid().safeParse(id).success ? await db.select().from(designSet).where(and(eq(designSet.id, id), eq(designSet.workspaceId, ctx.workspace.id))) : [];
  if (!set) throw notFound('Design set');
  const docs = [];
  for (const d of set.documentIds) docs.push(await loadDoc(ctx, d));
  return { set, docs };
}

/** The files of a shared link that have been sent, each at the version the client was sent. */
async function shared(token: string) {
  if (!/^[A-Za-z0-9_-]{20,40}$/.test(token)) throw notFound('Design set');
  const [row] = await db.select({ set: designSet, firm: workspace }).from(designSet).innerJoin(workspace, eq(workspace.id, designSet.workspaceId)).where(eq(designSet.token, token));
  if (!row) throw notFound('Design set');
  const docs = (await db.select().from(document).where(and(eq(document.workspaceId, row.firm.id), inArray(document.id, row.set.documentIds), isNull(document.deletedAt))))
    .filter((d) => d.sharedRevision !== null)
    .sort((a, b) => row.set.documentIds.indexOf(a.id) - row.set.documentIds.indexOf(b.id));
  if (!docs.length) throw new HttpError(404, 'not_shared', 'These designs have not been shared yet. The designer will send them when they are ready.');
  const revisions = await db.select().from(documentRevision).where(inArray(documentRevision.documentId, docs.map((d) => d.id)));
  const items = docs.map((d) => ({ doc: d, rev: revisions.find((r) => r.documentId === d.id && r.revision === d.sharedRevision)! })).filter((x) => x.rev);
  return { ...row, items };
}

export async function designSetRoutes(app: FastifyInstance) {
  app.post('/api/design-sets', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'documents.edit');
    const { documentIds } = z.object({ documentIds: z.array(z.uuid()).min(1, 'Choose at least one file.').max(40) }).parse(request.body);
    const docs = [];
    for (const id of documentIds) docs.push(await loadDoc(ctx, id));
    const phones = new Set<string>();
    for (const d of docs) {
      assertChecked(d);
      const [rev] = await db.select().from(documentRevision).where(and(eq(documentRevision.documentId, d.id), eq(documentRevision.revision, d.currentRevision)));
      if (!rev) throw badRequest(`"${d.title}" has no file yet.`);
      if (!viewable(rev.mimeType, rev.fileName)) throw badRequest(`"${d.title}" cannot be shown on the client's page. Upload it as a PDF or an image.`);
      const phone = await clientPhoneFor(d);
      if (!phone) throw badRequest('Link these files to a client with a mobile number first, so the client can confirm who they are.');
      phones.add(phone.replace(/\D/g, '').slice(-10));
    }
    if (phones.size > 1) throw badRequest('Choose files of one client at a time.');
    const [set] = await db.insert(designSet).values({ workspaceId: ctx.workspace.id, token: randomBytes(18).toString('base64url'), documentIds, createdBy: ctx.user.id }).returning();
    return { id: set!.id, token: set!.token, phone: await clientPhoneFor(docs[0]!) };
  });

  /** After the link is actually sent: each file's current version becomes the one the client is answering. */
  app.post<{ Params: { id: string } }>('/api/design-sets/:id/mark-sent', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'documents.edit');
    const { docs } = await loadSet(ctx, request.params.id);
    for (const d of docs) assertChecked(d);
    const sent = docs.filter((d) => !(d.status === 'approved' && d.sharedRevision === d.currentRevision));
    for (const d of sent) {
      await db.update(document).set({ status: 'for_approval', sharedRevision: d.currentRevision, sentAt: now() }).where(eq(document.id, d.id));
      await closeDocTasks(d.id, 'changes');
      await closeDocTasks(d.id, 'approved');
    }
    await logOnce(sent, (group) => `Sent to the client for approval: ${group.map((d) => `"${d.title}" (version ${d.currentRevision + 1})`).join(', ')}`, ctx.user.id);
    return { ok: true };
  });

  app.get<{ Params: { token: string } }>('/api/public/design-sets/:token', async (request, reply) => {
    const { firm, items } = await shared(request.params.token);
    reply.header('Cache-Control', 'no-store');
    reply.header('X-Robots-Tag', 'noindex');
    return {
      firm: {
        name: firm.legalName || firm.name,
        phone: firm.phone,
        email: firm.email,
        website: firm.website,
        address: [firm.addressLine, firm.city, firm.pincode].filter(Boolean).join(', ') || null,
        hasLogo: Boolean(firm.logoKey),
      },
      client: await clientNameFor(items[0]!.doc),
      confirmation: confirmations.design,
      files: items.map(({ doc, rev }) => {
        const answered = doc.status !== 'for_approval' && doc.clientResponseRevision === doc.sharedRevision;
        return {
          id: doc.id,
          title: doc.title,
          category: doc.category,
          revision: doc.sharedRevision!,
          sentAt: doc.sentAt,
          note: rev.note,
          status: answered ? doc.status : 'for_approval',
          answeredBy: answered ? doc.clientResponseBy : null,
          answeredAt: answered ? doc.clientResponseAt : null,
          answeredNote: answered ? doc.clientResponseNote : null,
          fileName: rev.fileName,
          mimeType: rev.mimeType,
          missing: !existsSync(filePath(rev.storageKey)),
        };
      }),
    };
  });

  app.get<{ Params: { token: string } }>('/api/public/design-sets/:token/logo', async (request, reply) => {
    const { firm } = await shared(request.params.token);
    if (!firm.logoKey) throw notFound('Logo');
    const full = filePath(firm.logoKey);
    const ext = path.extname(full).slice(1);
    reply.header('Content-Type', ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg');
    reply.header('Cache-Control', 'private, max-age=300');
    return reply.send(createReadStream(full));
  });

  app.get<{ Params: { token: string; id: string }; Querystring: { download?: string; as?: string } }>('/api/public/design-sets/:token/file/:id', async (request, reply) => {
    const { items } = await shared(request.params.token);
    const item = items.find((x) => x.doc.id === request.params.id);
    if (!item) throw notFound('File');
    if (request.query.as === 'dxf') return sendDxf(reply, item.rev);
    return sendFile(reply, item.rev, request.query.download === '1');
  });

  /** One check of who they are, then a decision for each design they have made up their mind about. */
  app.post<{ Params: { token: string } }>('/api/public/design-sets/:token/respond', async (request) => {
    rateLimit(`doc:${clientIp(request)}`, 10);
    const { items } = await shared(request.params.token);
    const body = z
      .object({ name: z.string(), phoneLast4: z.string(), answers: z.array(z.object({ id: z.uuid(), decision: z.enum(['approved', 'changes_requested']), note: z.string().nullish() })).min(1, 'Approve or ask for changes on at least one design.').max(40) })
      .parse(request.body);
    const answers = body.answers.map((a) => {
      const doc = items.find((x) => x.doc.id === a.id)?.doc;
      if (!doc) throw notFound('File');
      if (doc.status !== 'for_approval') throw badRequest(`"${doc.title}" has already been answered. Reload the page.`);
      return { doc, answer: answerBody.parse({ decision: a.decision, note: a.note, name: body.name, phoneLast4: body.phoneLast4 }) };
    });
    const locked = answers.find((x) => x.doc.lockedUntil && x.doc.lockedUntil > now());
    if (locked) throw new HttpError(429, 'locked', 'Too many wrong tries. This link is locked for 30 minutes. Contact the designer if you need help.');
    await answerDocuments(answers, request);
    return { ok: true };
  });
}
