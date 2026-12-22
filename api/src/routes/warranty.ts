// Warranties and claims after handover (Buildertrend's Warranty): what is covered and until when, problems the client
// or the team report, and the service visit that fixes them. Claims are work items, so Tasks, the board, the
// calendar and Home show them with tasks, snags and RFIs.
import { randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import multipart from '@fastify/multipart';
import { and, asc, desc, eq, ne, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { contact, document, membership, project, projectPhoto, projectWarranty, siteVisit, user, warrantyClaim } from '../db/schema/index.js';
import { now } from '../lib/clock.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, HttpError, notFound } from '../lib/errors.js';
import { notify } from '../lib/notify.js';
import { filePath } from './media.js';
import { loadProject, projectNumber } from './projects.js';
import { rateLimit } from './public.js';

type Project = typeof project.$inferSelect;
const PHOTO_MAX = 20 * 1024 * 1024;
const photoTypes: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'image/heif': 'heif' };
const opt = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null);
const istToday = () => new Date(now().getTime() + 330 * 60_000).toISOString().slice(0, 10);

/** The last day covered: n months on, less a day (1 Jan for 12 months covers to 31 Dec). */
export function warrantyEnd(startsOn: string, months: number) {
  const [y, m, d] = startsOn.split('-').map(Number) as [number, number, number];
  const lastDay = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  const same = new Date(Date.UTC(y, m - 1 + months, Math.min(d, lastDay)));
  return new Date(same.getTime() - 86_400_000).toISOString().slice(0, 10);
}

const warrantyBody = z.object({
  item: z.string().trim().min(1, 'Write what is covered.').max(160),
  months: z.number().int().min(1, 'Enter the months covered.').max(600),
  startsOn: z.iso.date(),
  vendorId: z.uuid().nullish(),
  documentId: z.uuid().nullish(),
  terms: opt(2000),
});
const claimBody = z.object({
  title: z.string().trim().min(1, 'Describe the problem.').max(200),
  description: opt(2000),
  location: opt(80),
  priority: z.enum(['low', 'medium', 'high']).default('medium'),
  warrantyId: z.uuid().nullish(),
  assigneeId: opt(64),
  dueDate: z.iso.date().nullish(),
  vendorId: z.uuid().nullish(),
  photoId: z.uuid().nullish(),
});

async function checkRefs(ctx: WorkspaceContext, p: Project, b: { photoId?: string | null; vendorId?: string | null; documentId?: string | null; warrantyId?: string | null; assigneeId?: string | null }) {
  if (b.photoId) {
    const [ph] = await db.select({ id: projectPhoto.id }).from(projectPhoto).where(and(eq(projectPhoto.id, b.photoId), eq(projectPhoto.projectId, p.id)));
    if (!ph) throw badRequest('That photo is not on this project.');
  }
  if (b.vendorId) {
    const [c] = await db.select({ id: contact.id }).from(contact).where(and(eq(contact.id, b.vendorId), eq(contact.workspaceId, ctx.workspace.id)));
    if (!c) throw badRequest('That vendor is not in your contacts.');
  }
  if (b.documentId) {
    const [d] = await db.select({ id: document.id }).from(document).where(and(eq(document.id, b.documentId), eq(document.workspaceId, ctx.workspace.id)));
    if (!d) throw badRequest('That document no longer exists.');
  }
  if (b.warrantyId) {
    const [w] = await db.select({ id: projectWarranty.id }).from(projectWarranty).where(and(eq(projectWarranty.id, b.warrantyId), eq(projectWarranty.projectId, p.id)));
    if (!w) throw badRequest('That warranty is not on this project.');
  }
  if (b.assigneeId) {
    const [m] = await db.select({ id: membership.id }).from(membership).where(and(eq(membership.userId, b.assigneeId), eq(membership.workspaceId, ctx.workspace.id), eq(membership.status, 'active')));
    if (!m) throw badRequest('Choose an active team member.');
  }
}

const link = (projectId: string) => `/app/projects/${projectId}?tab=punch`;

async function addClaim(p: Project, values: Omit<typeof warrantyClaim.$inferInsert, 'workspaceId' | 'projectId' | 'number'>) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`claims:${p.id}`}))`);
    const [max] = await tx.select({ n: sql<number>`coalesce(max(${warrantyClaim.number}), 0)::int` }).from(warrantyClaim).where(eq(warrantyClaim.projectId, p.id));
    const [row] = await tx.insert(warrantyClaim).values({ ...values, workspaceId: p.workspaceId, projectId: p.id, number: (max?.n ?? 0) + 1 }).returning();
    return row!;
  });
}

/** What the client sees on their project page: cover and claims, without who works on them. */
export async function clientWarranty(projectId: string) {
  const [covers, claims] = await Promise.all([
    db.select({ id: projectWarranty.id, item: projectWarranty.item, startsOn: projectWarranty.startsOn, endsOn: projectWarranty.endsOn, terms: projectWarranty.terms }).from(projectWarranty).where(eq(projectWarranty.projectId, projectId)).orderBy(asc(projectWarranty.endsOn)),
    db
      .select({ id: warrantyClaim.id, number: warrantyClaim.number, title: warrantyClaim.title, status: warrantyClaim.status, resolution: warrantyClaim.resolution, createdAt: warrantyClaim.createdAt, visitAt: siteVisit.scheduledAt })
      .from(warrantyClaim)
      .leftJoin(siteVisit, and(eq(siteVisit.id, warrantyClaim.visitId), eq(siteVisit.status, 'scheduled')))
      .where(eq(warrantyClaim.projectId, projectId))
      .orderBy(desc(warrantyClaim.number)),
  ]);
  return { covers, claims };
}

/** Told once, 30 days before a warranty ends: the time to check the work and speak to the client. */
export async function sendWarrantyEnding(at = now()) {
  const today = new Date(at.getTime() + 330 * 60_000).toISOString().slice(0, 10);
  const rows = await db
    .select({ w: projectWarranty, p: project })
    .from(projectWarranty)
    .innerJoin(project, eq(project.id, projectWarranty.projectId))
    .where(and(sql`${projectWarranty.endingNotifiedAt} is null`, sql`${projectWarranty.endsOn} >= ${today}::date`, sql`${projectWarranty.endsOn} <= ${today}::date + 30`));
  for (const { w, p } of rows) {
    const [claimed] = await db.update(projectWarranty).set({ endingNotifiedAt: at }).where(and(eq(projectWarranty.id, w.id), sql`${projectWarranty.endingNotifiedAt} is null`)).returning({ id: projectWarranty.id });
    if (claimed) await notify([p.managerId ?? p.createdBy], { workspaceId: p.workspaceId, actorId: null, kind: 'due', action: `Warranty on ${w.item} at ${p.name} ends ${w.endsOn.split('-').reverse().join('/')}`, recordType: 'project', recordLabel: `${projectNumber(p.number)} ${p.name}`, link: link(p.id) });
  }
  return rows.length;
}

export async function warrantyRoutes(app: FastifyInstance) {
  await app.register(multipart, { limits: { fileSize: PHOTO_MAX, files: 1, fields: 6 } });

  app.get<{ Params: { id: string } }>('/api/projects/:id/warranty', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.view');
    const p = await loadProject(ctx, request.params.id);
    const [covers, claims] = await Promise.all([
      db
        .select({ id: projectWarranty.id, item: projectWarranty.item, months: projectWarranty.months, startsOn: projectWarranty.startsOn, endsOn: projectWarranty.endsOn, terms: projectWarranty.terms, vendorId: projectWarranty.vendorId, vendorName: sql<string | null>`coalesce(${contact.company}, ${contact.name})`, documentId: projectWarranty.documentId, documentTitle: document.title })
        .from(projectWarranty)
        .leftJoin(contact, eq(contact.id, projectWarranty.vendorId))
        .leftJoin(document, eq(document.id, projectWarranty.documentId))
        .where(eq(projectWarranty.projectId, p.id))
        .orderBy(asc(projectWarranty.endsOn)),
      db
        .select({ claim: warrantyClaim, vendorName: sql<string | null>`(select coalesce(company, name) from contact where id = ${warrantyClaim.vendorId})`, assigneeName: user.name, item: projectWarranty.item, endsOn: projectWarranty.endsOn, visitNumber: siteVisit.number, visitAt: siteVisit.scheduledAt, visitStatus: siteVisit.status })
        .from(warrantyClaim)
        .leftJoin(user, eq(user.id, warrantyClaim.assigneeId))
        .leftJoin(projectWarranty, eq(projectWarranty.id, warrantyClaim.warrantyId))
        .leftJoin(siteVisit, eq(siteVisit.id, warrantyClaim.visitId))
        .where(eq(warrantyClaim.projectId, p.id))
        .orderBy(sql`${warrantyClaim.status} = 'closed'`, desc(warrantyClaim.number)),
    ]);
    return { today: istToday(), covers, claims: claims.map(({ claim, ...x }) => ({ ...claim, ...x })) };
  });

  app.post<{ Params: { id: string } }>('/api/projects/:id/warranties', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const p = await loadProject(ctx, request.params.id);
    const list = z.array(warrantyBody).min(1).max(30).parse(Array.isArray(request.body) ? request.body : [request.body]);
    for (const b of list) await checkRefs(ctx, p, b);
    const rows = await db.insert(projectWarranty).values(list.map((b) => ({ ...b, endsOn: warrantyEnd(b.startsOn, b.months), workspaceId: ctx.workspace.id, projectId: p.id, createdBy: ctx.user.id }))).returning();
    return reply.code(201).send({ warranties: rows });
  });
  app.put<{ Params: { id: string; warrantyId: string } }>('/api/projects/:id/warranties/:warrantyId', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const p = await loadProject(ctx, request.params.id);
    const b = warrantyBody.parse(request.body);
    await checkRefs(ctx, p, b);
    const [row] = await db.update(projectWarranty).set({ ...b, endsOn: warrantyEnd(b.startsOn, b.months), endingNotifiedAt: null }).where(and(eq(projectWarranty.id, z.uuid().parse(request.params.warrantyId)), eq(projectWarranty.projectId, p.id))).returning();
    if (!row) throw notFound('Warranty');
    return { warranty: row };
  });
  app.delete<{ Params: { id: string; warrantyId: string } }>('/api/projects/:id/warranties/:warrantyId', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.delete');
    const p = await loadProject(ctx, request.params.id);
    await db.delete(projectWarranty).where(and(eq(projectWarranty.id, z.uuid().parse(request.params.warrantyId)), eq(projectWarranty.projectId, p.id)));
    return reply.code(204).send();
  });

  app.post<{ Params: { id: string } }>('/api/projects/:id/claims', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const p = await loadProject(ctx, request.params.id);
    const b = claimBody.parse(request.body);
    await checkRefs(ctx, p, b);
    const row = await addClaim(p, { ...b, createdBy: ctx.user.id });
    await notify([row.assigneeId], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'assigned', action: `assigned you a warranty claim at ${p.name}`, recordType: 'project', recordLabel: `${projectNumber(p.number)} ${p.name}`, link: link(p.id), snippet: row.title });
    return reply.code(201).send({ claim: row });
  });
  app.patch<{ Params: { id: string; claimId: string } }>('/api/projects/:id/claims/:claimId', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const p = await loadProject(ctx, request.params.id);
    const [cur] = await db.select().from(warrantyClaim).where(and(eq(warrantyClaim.id, z.uuid().parse(request.params.claimId)), eq(warrantyClaim.projectId, p.id)));
    if (!cur) throw notFound('Claim');
    const b = claimBody.partial().extend({ status: z.enum(['open', 'closed']).optional(), resolution: z.enum(['fixed', 'charged', 'not_covered']).optional(), resolutionNote: opt(1000).optional() }).parse(request.body);
    await checkRefs(ctx, p, b);
    if (b.status === 'closed' && !b.resolution) throw badRequest('Choose how the claim ended.');
    const [row] = await db
      .update(warrantyClaim)
      .set({ ...b, ...(b.status === 'closed' ? { closedAt: now(), closedBy: ctx.user.id } : b.status === 'open' ? { closedAt: null, closedBy: null, resolution: null, resolutionNote: null } : {}) })
      .where(eq(warrantyClaim.id, cur.id))
      .returning();
    if (b.assigneeId && b.assigneeId !== cur.assigneeId) await notify([b.assigneeId], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'assigned', action: `assigned you a warranty claim at ${p.name}`, recordType: 'project', recordLabel: `${projectNumber(p.number)} ${p.name}`, link: link(p.id), snippet: row!.title });
    return { claim: row };
  });
  app.delete<{ Params: { id: string; claimId: string } }>('/api/projects/:id/claims/:claimId', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.delete');
    const p = await loadProject(ctx, request.params.id);
    await db.delete(warrantyClaim).where(and(eq(warrantyClaim.id, z.uuid().parse(request.params.claimId)), eq(warrantyClaim.projectId, p.id)));
    return reply.code(204).send();
  });

  // ---------- The client's project page ----------
  /** The client reports a problem, with a photo if they have one. */
  app.post<{ Params: { token: string } }>('/api/public/projects/:token/claims', async (request, reply) => {
    rateLimit(`claim:${request.ip}`, 10);
    if (!/^[A-Za-z0-9_-]{20,40}$/.test(request.params.token)) throw notFound('Project');
    const [p] = await db.select().from(project).where(eq(project.clientToken, request.params.token));
    if (!p) throw notFound('Project');
    if (p.status !== 'completed') throw badRequest('Claims can be raised once the project is handed over.');
    const [open] = await db.select({ n: sql<number>`count(*)::int` }).from(warrantyClaim).where(and(eq(warrantyClaim.projectId, p.id), ne(warrantyClaim.status, 'closed')));
    if ((open?.n ?? 0) >= 25) throw badRequest('There are already many open claims on this project. Please call the team.');
    let input: unknown = request.body;
    let photoId: string | null = null;
    if (request.isMultipart()) {
      const file = await request.file();
      if (!file) throw badRequest('Choose a photo, or send the claim without one.');
      const f = file.fields as Record<string, { value?: string } | undefined>;
      input = { title: f.title?.value, description: f.description?.value, location: f.location?.value, name: f.name?.value };
      const valid = publicClaim.safeParse(input);
      const ext = photoTypes[file.mimetype];
      if (!valid.success || !ext) {
        file.file.resume();
        if (!valid.success) throw valid.error;
        throw badRequest('Add a photo (JPG, PNG, WebP, HEIC).');
      }
      const key = path.join(p.workspaceId, 'projects', `${randomUUID()}.${ext}`);
      const target = filePath(key);
      await mkdir(path.dirname(target), { recursive: true });
      await pipeline(file.file, createWriteStream(target));
      const { size } = await stat(target);
      if (file.file.truncated || size > PHOTO_MAX) {
        await rm(target, { force: true });
        throw new HttpError(413, 'too_large', 'Photos can be up to 20 MB.');
      }
      const [ph] = await db.insert(projectPhoto).values({ workspaceId: p.workspaceId, projectId: p.id, fileName: file.filename.slice(0, 200) || `claim.${ext}`, mimeType: file.mimetype, sizeBytes: size, storageKey: key, caption: `Warranty claim: ${valid.data.title}`.slice(0, 300), kind: 'photo', room: valid.data.location, phase: 'after' }).returning();
      photoId = ph!.id;
    }
    const { name, ...b } = publicClaim.parse(input);
    const row = await addClaim(p, { ...b, photoId, reportedBy: name, assigneeId: p.managerId });
    await notify([p.managerId, p.supervisorId, p.managerId ? null : p.createdBy], { workspaceId: p.workspaceId, actorId: null, kind: 'assigned', action: `${name} made a warranty claim on ${p.name}`, recordType: 'project', recordLabel: `${projectNumber(p.number)} ${p.name}`, link: link(p.id), snippet: row.title });
    return reply.code(201).send({ number: row.number });
  });

  app.get<{ Params: { id: string; claimId: string } }>('/api/projects/:id/claims/:claimId/photo', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.view');
    const p = await loadProject(ctx, request.params.id);
    const [ph] = await db.select({ ph: projectPhoto }).from(warrantyClaim).innerJoin(projectPhoto, eq(projectPhoto.id, warrantyClaim.photoId)).where(and(eq(warrantyClaim.id, z.uuid().parse(request.params.claimId)), eq(warrantyClaim.projectId, p.id)));
    if (!ph) throw notFound('Photo');
    reply.header('Content-Type', ph.ph.mimeType);
    reply.header('Cache-Control', 'private, max-age=3600');
    return reply.send(createReadStream(filePath(ph.ph.storageKey)));
  });
}

const publicClaim = z.object({
  title: z.string({ error: 'Describe the problem.' }).trim().min(1, 'Describe the problem.').max(200),
  description: opt(2000),
  location: opt(80),
  name: z.string({ error: 'Enter your name.' }).trim().min(1, 'Enter your name.').max(120),
});
