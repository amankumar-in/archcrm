import { quoteNumber } from '../lib/quote-number.js';
import { among, sees, projectScope, seesProject } from '../lib/record-access.js';
import { carryToProject } from '../lib/spine.js';
import { notify } from '../lib/notify.js';
import { ownerIds, nextReceiptNumber } from '../lib/purchase-log.js';
import { applyProjectCredits, paidByInvoice, settle } from './invoices.js';
import { mayEnter } from './deals.js';
import { recordAdvance } from '../lib/advance.js';
import { startProject } from '../lib/booking.js';
import { asksForQuotation, completeTasks, finishStageTasks, reopenStageTasks } from './tasks.js';
import { contractFromLead, leadValueFromContract } from '../lib/lead-value.js';
import { stepInvoices } from '../lib/already-billed.js';
import { extraMoney } from '../lib/client-money.js';
import { assertAboveRefund, refundable, refundProject, refundsOf } from '../lib/refunds.js';
import { unbilledOn } from '../lib/unbilled.js';
import { followAddress } from '../lib/place-change.js';
import { jobPlace } from '../lib/place-of-supply.js';
import { stepsOfTerms } from '../modules/quote-math.js';
// Projects: execution after a deal is booked, with stages, payment milestones and daily progress reports.
import { randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import multipart from '@fastify/multipart';
import { and, isNull, asc, desc, eq, gte, ilike, inArray, or, sql, type SQL } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { cleanCustom, customBody } from '../lib/custom-fields.js';
import { db } from '../db/client.js';
import { bookDealForProject, projectFigures, projectReceipts, schedule, type ProjectReceipt } from '../lib/figures.js';
import { invoice, contact, contactTag, contactTagLink, deal, pipelineStage, dealActivity, lead, membership, project, projectMilestone, projectPayment, projectPhoto, projectReport, projectStage, quotation, siteVisit, task, user } from '../db/schema/index.js';
import { jobFor } from '../modules/firm-kinds.js';
import { serviceTypes } from '../modules/lead-options.js';
import { now } from '../lib/clock.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, forbidden, HttpError, notFound } from '../lib/errors.js';
import { normalizePhone } from '../lib/phone.js';
import { filePath } from './media.js';

/** A job type's stages, one after another from the start date. A handover date sooner than they need shortens them all to fit it. */
export function planStages(template: { name: string; days: number }[], from: string, handover?: string | null) {
  const needed = template.reduce((sum, s) => sum + s.days, 0);
  const has = handover ? Math.round((Date.parse(handover) - Date.parse(from)) / 86_400_000) + 1 : needed;
  const scale = has > 0 && has < needed ? has / needed : 1;
  let done = 0;
  return template.map((s, position) => {
    const first = Math.floor(done * scale);
    done += s.days;
    return { name: s.name, position, plannedStart: addDays(from, first), plannedEnd: addDays(from, Math.max(first, Math.round(done * scale) - 1)) };
  });
}

/** A job already going: the stages before the current one are done, and the rest are planned from today. */
export function planRunning(template: { name: string; days: number }[], from: string, today: string, handover: string | null | undefined, current: number) {
  const at = Math.min(current, template.length - 1);
  const done = planStages(template.slice(0, at), from, addDays(today, -1)).map((s) => ({ ...s, status: 'done' as const, actualStart: null as string | null }));
  const rest = planStages(template.slice(at), today, handover && handover >= today ? handover : null).map((s, i) => ({
    ...s,
    position: at + i,
    plannedStart: at + i === 0 ? from : s.plannedStart,
    status: i === 0 ? ('in_progress' as const) : ('not_started' as const),
    actualStart: at + i === 0 ? from : null,
  }));
  return [...done, ...rest];
}

/** A job type's stages follow one another, so moving one's finish date can move those after it. */
export async function linkStages(tx: Pick<typeof db, 'update'>, stages: { id: string; position: number }[]) {
  const inOrder = [...stages].sort((a, b) => a.position - b.position);
  for (const [i, s] of inOrder.entries()) if (i > 0) await tx.update(projectStage).set({ dependsOnId: inOrder[i - 1]!.id }).where(eq(projectStage.id, s.id));
}

export const projectStatuses = ['planning', 'in_progress', 'on_hold', 'completed', 'cancelled'] as const;
/** Trades on an Indian interior site, for the DPR manpower count. */
export const trades = ['Carpenter', 'Electrician', 'Plumber', 'Painter', 'Mason', 'Tile layer', 'False ceiling', 'Fabricator', 'Polish', 'Helper', 'Supervisor'] as const;

/**
 * Stage templates by type of job. Each stage has its usual length in days. Payment milestones are set
 * separately and add up to 100% of what the client pays (including GST).
 */
export const jobTemplates: Record<string, { label: string; stages: Array<{ name: string; days: number }>; milestones: Array<{ label: string; percent: number; stage: number | null }> }> = {
  full_home: {
    label: 'Full home interiors',
    stages: [
      { name: 'Concept and 3D', days: 10 },
      { name: 'Design sign-off', days: 10 },
      { name: 'Site preparation and civil work', days: 10 },
      { name: 'Electrical and plumbing', days: 7 },
      { name: 'False ceiling', days: 7 },
      { name: 'Carpentry and modular (factory)', days: 25 },
      { name: 'Installation', days: 10 },
      { name: 'Painting and polishing', days: 7 },
      { name: 'Cleaning and handover', days: 3 },
    ],
    milestones: [
      { label: 'Advance', percent: 10, stage: null },
      { label: 'On design sign-off', percent: 40, stage: 1 },
      { label: 'On installation', percent: 40, stage: 6 },
      { label: 'On handover', percent: 10, stage: 8 },
    ],
  },
  modular: {
    label: 'Modular kitchen and wardrobes',
    stages: [
      { name: 'Concept and 3D', days: 5 },
      { name: 'Design sign-off', days: 7 },
      { name: 'Factory production', days: 25 },
      { name: 'Site readiness (electrical and plumbing points)', days: 5 },
      { name: 'Installation', days: 7 },
      { name: 'Handover', days: 2 },
    ],
    milestones: [
      { label: 'Advance', percent: 10, stage: null },
      { label: 'On design sign-off (production starts)', percent: 50, stage: 1 },
      { label: 'On delivery and installation', percent: 35, stage: 4 },
      { label: 'On handover', percent: 5, stage: 5 },
    ],
  },
  renovation: {
    label: 'Renovation',
    stages: [
      { name: 'Design and quantities sign-off', days: 7 },
      { name: 'Demolition and civil work', days: 12 },
      { name: 'Electrical and plumbing', days: 8 },
      { name: 'Tiling and flooring', days: 10 },
      { name: 'False ceiling', days: 6 },
      { name: 'Painting', days: 7 },
      { name: 'Cleaning and handover', days: 2 },
    ],
    milestones: [
      { label: 'Advance', percent: 20, stage: null },
      { label: 'On civil work done', percent: 30, stage: 1 },
      { label: 'On tiling and flooring done', percent: 30, stage: 3 },
      { label: 'On handover', percent: 20, stage: 6 },
    ],
  },
  construction: {
    label: 'House construction',
    stages: [
      { name: 'Design and approvals', days: 45 },
      { name: 'Excavation and foundation', days: 30 },
      { name: 'Structure (RCC)', days: 75 },
      { name: 'Brickwork and plaster', days: 45 },
      { name: 'Electrical and plumbing', days: 20 },
      { name: 'Flooring and tiling', days: 25 },
      { name: 'Doors, windows and painting', days: 30 },
      { name: 'Cleaning and handover', days: 5 },
    ],
    milestones: [
      { label: 'Advance', percent: 10, stage: null },
      { label: 'On foundation', percent: 15, stage: 1 },
      { label: 'On structure', percent: 30, stage: 2 },
      { label: 'On brickwork and plaster', percent: 20, stage: 3 },
      { label: 'On flooring', percent: 15, stage: 5 },
      { label: 'On handover', percent: 10, stage: 7 },
    ],
  },
  architecture: {
    label: 'Architecture design',
    stages: [
      { name: 'Concept design', days: 15 },
      { name: 'Design development', days: 20 },
      { name: 'Approvals and permits', days: 30 },
      { name: 'Working drawings', days: 30 },
      { name: 'Site supervision', days: 120 },
      { name: 'Completion', days: 5 },
    ],
    milestones: [
      { label: 'Advance', percent: 10, stage: null },
      { label: 'On concept design', percent: 15, stage: 0 },
      { label: 'On design development', percent: 20, stage: 1 },
      { label: 'On approvals', percent: 15, stage: 2 },
      { label: 'On working drawings', percent: 25, stage: 3 },
      { label: 'During site supervision', percent: 15, stage: 4 },
    ],
  },
};
/** The kinds of job a project can be: one with ready stages, or 'custom' with none. */
export const jobTypeKey = z.enum(['full_home', 'modular', 'renovation', 'architecture', 'construction', 'custom']);
export const paymentModes = ['upi', 'neft', 'rtgs', 'imps', 'cheque', 'cash', 'card', 'online'] as const;

const PHOTO_MAX = 20 * 1024 * 1024;
const photoTypes: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'image/heif': 'heif' };
/** 3D models exported from SketchUp, 3ds Max, Blender and others as glTF binary. */
const modelTypes: Record<string, string> = { 'model/gltf-binary': 'glb', 'application/octet-stream': 'glb' };
const MODEL_MAX = 60 * 1024 * 1024;

const addDays = (d: string, n: number) => new Date(new Date(`${d}T00:00:00Z`).getTime() + n * 86_400_000).toISOString().slice(0, 10);
export const istToday = () => new Date(now().getTime() + 330 * 60_000).toISOString().slice(0, 10);
/** The cover picture: the one chosen, else the latest photo or render of the job. */
const coverOf = sql<string | null>`coalesce(${project.coverPhotoId}, (select id from project_photo where project_id = "project"."id" and kind in ('photo','render') order by created_at desc limit 1))`;

/** Adds the firm's "Past client" tag to a contact, creating the tag the first time. */
export async function tagPastClient(workspaceId: string, contactId: string) {
  let [tag] = await db.select().from(contactTag).where(and(eq(contactTag.workspaceId, workspaceId), ilike(contactTag.name, 'past client')));
  if (!tag) {
    const [max] = await db.select({ p: sql<number>`coalesce(max(${contactTag.position}), -1)::int` }).from(contactTag).where(eq(contactTag.workspaceId, workspaceId));
    [tag] = await db.insert(contactTag).values({ workspaceId, name: 'Past client', color: 'green', position: (max?.p ?? -1) + 1 }).returning();
  }
  await db.insert(contactTagLink).values({ contactId, tagId: tag!.id }).onConflictDoNothing();
}

/**
 * Each instalment of a quoted plan is tied to the stage that triggers it, so it falls due only when that stage is
 * done: the first (booking) is due at once; "materials" waits for carpentry or installation; "handover" for the last stage.
 */
export function stageTriggers(rows: Array<{ label: string; percent: number; stage: number | null }> | null, stageNames: string[]) {
  if (!rows) return null;
  const find = (re: RegExp) => {
    const i = stageNames.findIndex((n) => re.test(n));
    return i >= 0 ? i : null;
  };
  const last = stageNames.length ? stageNames.length - 1 : null;
  return rows.map((r, i) => {
    const l = r.label.toLowerCase();
    if (i === 0 || /advance|booking|signing|appointment|order confirm/.test(l)) return { ...r, stage: null };
    if (/handover|completion|finish/.test(l)) return { ...r, stage: last };
    // An architect's fee steps each have their own stage: approval drawings, then working drawings.
    if (/working drawing/.test(l) && find(/working drawing/i) !== null) return { ...r, stage: find(/working drawing/i) };
    if (/approval|sanction|permit/.test(l) && find(/approvals and permits/i) !== null && !/concept|design|3d/.test(l)) return { ...r, stage: find(/approvals and permits/i) };
    if (/design|drawing|3d/.test(l)) return { ...r, stage: find(/design/i) ?? 0 };
    // Materials reach site when the factory work is done (the end of the carpentry or production stage), not at civil work.
    if (/material|delivery|reach/.test(l)) return { ...r, stage: find(/carpentry|modular|factory|production/i) ?? find(/installation/i) ?? (last !== null ? Math.max(0, Math.floor(last / 2)) : null) };
    if (/installation|fitting/.test(l)) return { ...r, stage: find(/installation/i) ?? last };
    if (/false ceiling/.test(l) && find(/ceiling/i) !== null) return { ...r, stage: find(/ceiling/i) };
    if (/foundation|plinth/.test(l)) return { ...r, stage: find(/foundation/i) ?? find(/civil|structure/i) ?? 0 };
    if (/slab|structure|rcc/.test(l)) return { ...r, stage: find(/structure/i) ?? find(/civil|foundation/i) ?? 0 };
    if (/brick|plaster/.test(l) && find(/brick|plaster/i) !== null) return { ...r, stage: find(/brick|plaster/i) };
    if (/floor|tiling/.test(l) && find(/floor|tiling/i) !== null) return { ...r, stage: find(/floor|tiling/i) };
    if (/supervision/.test(l) && find(/supervision/i) !== null) return { ...r, stage: find(/supervision/i) };
    // Otherwise spread the rest over the stages in order.
    return { ...r, stage: last !== null ? Math.min(last, Math.round((i / (rows.length - 1)) * last)) : null };
  });
}

/** "50% booking advance" lines from a quotation's payment terms, when they add up to 100%. */
export function scheduleFromTerms(terms: string | null | undefined) {
  const rows = stepsOfTerms(terms).map((r) => ({ ...r, stage: null as number | null }));
  return rows.length && Math.abs(rows.reduce((t, r) => t + r.percent, 0) - 100) < 0.01 ? rows : null;
}

export const projectNumber = (n: number) => `P-${String(n).padStart(4, '0')}`;

type Project = typeof project.$inferSelect;

/** Own-records roles see projects they manage, supervise or created, and those they were given work on. */
const scope = projectScope;

export async function loadProject(ctx: WorkspaceContext, id: string) {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) throw notFound('Project');
  const [row] = await db.select().from(project).where(and(eq(project.id, parsed.data), eq(project.workspaceId, ctx.workspace.id)));
  if (!row || !(await seesProject(ctx, row))) throw notFound('Project');
  return row;
}

async function assertMember(ctx: WorkspaceContext, userId: string | null | undefined, what: string) {
  if (!userId) return;
  const [m] = await db
    .select({ id: membership.id })
    .from(membership)
    .where(and(eq(membership.workspaceId, ctx.workspace.id), eq(membership.userId, userId), eq(membership.status, 'active')));
  if (!m) throw badRequest(`Choose an active user in your organization as the ${what}.`);
}

const text = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null);
const projectBody = z
  .object({
    name: z.string().trim().min(1, 'Name the project.').max(160),
    clientName: z.string().trim().min(1, 'Enter the client’s name.').max(160),
    clientPhone: z
      .string()
      .trim()
      .nullish()
      .transform((v, c) => {
        if (!v) return null;
        const n = normalizePhone(v);
        if (!n) {
          c.addIssue({ code: 'custom', message: 'Enter a valid phone number.' });
          return z.NEVER;
        }
        return n;
      }),
    siteAddress: text(500),
    status: z.enum(projectStatuses).default('planning'),
    jobType: jobTypeKey.default('full_home'),
    startDate: z.iso.date().nullish(),
    targetDate: z.iso.date().nullish(),
    contractValue: z.number().int().min(0).max(100_000_000_000).nullish(),
    managerId: z.string().nullish(),
    supervisorId: z.string().nullish(),
    notes: text(4000),
  })
  .refine((v) => !v.startDate || !v.targetDate || v.targetDate >= v.startDate, { path: ['targetDate'], message: 'Handover must be on or after the start date.' });

const stageBody = z
  .object({
    name: z.string().trim().min(1, 'Name the stage.').max(120),
    status: z.enum(['not_started', 'in_progress', 'done']).default('not_started'),
    plannedStart: z.iso.date().nullish(),
    plannedEnd: z.iso.date().nullish(),
    actualStart: z.iso.date().nullish(),
    actualEnd: z.iso.date().nullish(),
  })
  .refine((v) => !v.plannedStart || !v.plannedEnd || v.plannedEnd >= v.plannedStart, { path: ['plannedEnd'], message: 'Planned end must be on or after the planned start.' });

const reportBody = z.object({
  reportDate: z.iso.date(),
  stageId: z.uuid().nullish(),
  workDone: z.string().trim().min(1, 'Write what was done on site today.').max(4000),
  manpower: z
    .array(z.object({ trade: z.string().trim().min(1).max(40), count: z.number().int().min(0).max(500) }))
    .max(30)
    .default([])
    .transform((list) => list.filter((m) => m.count > 0))
    .refine((list) => list.length > 0, 'Add how many people worked on site today. On days with no work, skip the report.'),
  materials: text(2000),
  issues: text(2000),
  nextPlan: text(2000),
  weather: z.enum(['sunny', 'cloudy', 'rain', 'heavy_rain', 'very_hot']).nullish().transform((v) => v ?? null),
  delays: z
    .array(z.object({ reason: z.enum(['rain', 'material', 'labour', 'client', 'power', 'other']), hours: z.number().min(0.25).max(24), note: text(200) }))
    .max(10)
    .default([]),
  visitors: text(500),
  sharedWithClient: z.boolean().default(false),
});

/** Progress: share of stages done, and whether any stage or the handover is late. */
export function summarise(stages: Array<typeof projectStage.$inferSelect>, p: Pick<Project, 'targetDate' | 'status'>, today: string) {
  // Weighted by planned days: a 25-day factory stage counts for more than a 2-day handover.
  const days = (s: (typeof stages)[number]) =>
    s.plannedStart && s.plannedEnd ? Math.max(1, (new Date(s.plannedEnd).getTime() - new Date(s.plannedStart).getTime()) / 86_400_000 + 1) : 1;
  const total = stages.reduce((sum, s) => sum + days(s), 0);
  const done = stages.reduce((sum, s) => sum + (s.status === 'done' ? days(s) : s.status === 'in_progress' ? days(s) / 2 : 0), 0);
  const lateStages = stages.filter((s) => s.status !== 'done' && s.plannedEnd && s.plannedEnd < today).length;
  const current = stages.find((s) => s.status === 'in_progress') ?? stages.find((s) => s.status === 'not_started') ?? null;
  return {
    progress: total ? Math.round((done / total) * 100) : 0,
    lateStages,
    currentStage: current?.name ?? null,
    overdue: Boolean(p.targetDate && p.targetDate < today && p.status !== 'completed' && p.status !== 'cancelled'),
  };
}

/** Client payments and the payment schedule are money; site staff without price access cannot change them. */
function assertMoney(ctx: WorkspaceContext) {
  if (!ctx.permissions.has('costs.view')) throw forbidden('Your role cannot see or change client payments.');
}

/**
 * A project is always a person's in Contacts: the one chosen, else whoever has this phone number, else a new one.
 * With no phone there is nothing safe to match on (two clients can share a name), so a new contact is added.
 */
export async function clientContact(ctx: WorkspaceContext, chosen: unknown, name: string, phone: string | null): Promise<string> {
  const id = z.uuid().nullish().parse(chosen);
  if (id) {
    const [c] = await db.select({ id: contact.id }).from(contact).where(and(eq(contact.id, id), eq(contact.workspaceId, ctx.workspace.id)));
    if (!c) throw badRequest('That client is not in your contacts.');
    return c.id;
  }
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`contacts:${ctx.workspace.id}`}))`);
    if (phone) {
      const [found] = await tx.select({ id: contact.id }).from(contact).where(and(eq(contact.workspaceId, ctx.workspace.id), isNull(contact.archivedAt), or(eq(contact.phone, phone), eq(contact.altPhone, phone)))).limit(1);
      if (found) return found.id;
    }
    const [max] = await tx.select({ n: sql<number>`coalesce(max(${contact.number}), 0)::int` }).from(contact).where(eq(contact.workspaceId, ctx.workspace.id));
    const [row] = await tx.insert(contact).values({ workspaceId: ctx.workspace.id, number: (max?.n ?? 0) + 1, type: 'client', name, phone, ownerId: ctx.user.id, createdBy: ctx.user.id }).returning({ id: contact.id });
    return row!.id;
  });
}

/** New project, usually from a booked deal: client, site address and value are filled in, with the usual stages. A deal never gets a second one. */
export async function createProject(ctx: WorkspaceContext, input: unknown): Promise<{ project: typeof project.$inferSelect; existing: boolean }> {
  const raw = (input ?? {}) as Record<string, unknown>;
  const fromDeal = z
    .object({ dealId: z.uuid().optional(), startDate: z.iso.date().optional(), withStages: z.boolean().default(true), jobType: jobTypeKey.optional(), currentStage: z.number().int().min(0).default(0), mode: z.string().max(40).nullish(), reference: z.string().trim().max(120).nullish() })
    .parse({ dealId: raw.dealId, startDate: raw.startDate ?? undefined, withStages: raw.withStages, jobType: raw.jobType, currentStage: raw.currentStage, mode: raw.mode, reference: raw.reference });
  let defaults: Record<string, unknown> = {};
  let leadId: string | null = null;
  let contactId: string | null = null;
  if (fromDeal.dealId) {
    const [d] = await db.select().from(deal).where(and(eq(deal.id, fromDeal.dealId), eq(deal.workspaceId, ctx.workspace.id)));
    if (!d) throw badRequest('That lead does not exist.');
    const [existing] = await db.select().from(project).where(eq(project.dealId, d.id));
    if (existing) return { project: existing, existing: true };
    // Starting the project books the deal, so a stage that needs approval is not skipped this way.
    const [won] = await db.select().from(pipelineStage).where(and(eq(pipelineStage.pipelineId, d.pipelineId), eq(pipelineStage.kind, 'won')));
    if (won && d.stageId !== won.id && !mayEnter(ctx, won, d.ownerId)) throw badRequest(`Moving into ${won.name} needs approval. Mark the lead as ${won.name.toLowerCase()} first; the project starts once it is approved.`);
    const [l] = d.leadId ? await db.select().from(lead).where(eq(lead.id, d.leadId)) : [];
    const [c] = d.contactId ? await db.select().from(contact).where(eq(contact.id, d.contactId)) : [];
    const [visit] = await db
      .select({ address: siteVisit.address })
      .from(siteVisit)
      .where(and(eq(siteVisit.workspaceId, ctx.workspace.id), sql`${siteVisit.address} is not null and ${siteVisit.address} <> ''`, or(eq(siteVisit.dealId, d.id), d.leadId ? eq(siteVisit.leadId, d.leadId) : undefined)))
      .orderBy(desc(siteVisit.scheduledAt))
      .limit(1);
    leadId = d.leadId;
    contactId = d.contactId;
    // What the client pays, always with GST: the accepted quotation's total, else the lead's value with GST added when
    // the firm keeps lead values before GST.
    const [accepted] = await db
      .select({ total: quotation.total, taxable: quotation.taxable, paymentTerms: quotation.paymentTerms, siteAddress: quotation.siteAddress })
      .from(quotation)
      .where(and(eq(quotation.dealId, d.id), eq(quotation.status, 'accepted')))
      .orderBy(desc(quotation.version))
      .limit(1);
    const service = serviceTypes.find((x) => x.key === l?.service && x.key !== 'other')?.label;
    const clientName = c?.name || l?.name || d.name;
    defaults = {
      // "Modular kitchen – Baner", or with the client's name where there is no area, so two jobs for one client can be told apart.
      name: (service ? `${service} – ${l?.locality || clientName}` : l?.locality) || (d.name !== clientName && !/^(quotation|interior work)$/i.test(d.name) ? d.name : [clientName, l?.locality].filter(Boolean).join(' – ') || (jobFor(ctx.workspace.firmType, l?.service) === 'full_home' ? `${clientName} – interiors` : clientName)),
      clientName,
      clientPhone: c?.phone || l?.phone || null,
      siteAddress: accepted?.siteAddress || visit?.address || [c?.address, c?.city].filter(Boolean).join(', ') || [l?.locality, l?.city].filter(Boolean).join(', ') || null,
      contractValue: accepted ? Math.round(accepted.total) : d.value === null ? null : contractFromLead(ctx.workspace, d.value),
      managerId: d.ownerId,
      jobType: fromDeal.jobType ?? jobFor(ctx.workspace.firmType, l?.service),
      advance: d.advanceAmount,
      bookedOn: d.bookedOn,
      quoteTerms: accepted?.paymentTerms ?? null,
    };
  }
  // Started from a quotation with no lead behind it: the payment steps are the ones the client agreed, not the usual plan.
  const fromQuote = z.uuid().nullish().parse(raw.quotationId);
  if (fromQuote && !defaults.quoteTerms) {
    const [q] = await db.select({ paymentTerms: quotation.paymentTerms, siteAddress: quotation.siteAddress }).from(quotation).where(and(eq(quotation.id, fromQuote), eq(quotation.workspaceId, ctx.workspace.id)));
    defaults = { ...(q?.siteAddress ? { siteAddress: q.siteAddress } : {}), ...defaults, quoteTerms: q?.paymentTerms ?? null };
  }
  const body = projectBody.parse({ ...defaults, ...raw, jobType: raw.jobType ?? defaults.jobType ?? jobFor(ctx.workspace.firmType, null), startDate: raw.startDate ?? fromDeal.startDate ?? istToday() });
  const template = jobTemplates[body.jobType];
  await assertMember(ctx, body.managerId, 'project manager');
  await assertMember(ctx, body.supervisorId, 'site supervisor');
  contactId ??= await clientContact(ctx, raw.contactId, body.clientName, body.clientPhone);
  let first: string | null = null;
  const created = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`projects:${ctx.workspace.id}`}))`);
    const [max] = await tx.select({ value: sql<number>`coalesce(max(${project.number}), 0)::int` }).from(project).where(eq(project.workspaceId, ctx.workspace.id));
    const from = body.startDate ?? istToday();
    // A job typed in after it began is under way at the stage said, not late on every stage before it.
    const running = from < istToday();
    const stages = !fromDeal.withStages || !template ? [] : running ? planRunning(template.stages, from, istToday(), body.targetDate, fromDeal.currentStage) : planStages(template.stages, from, body.targetDate);
    const [row] = await tx
      .insert(project)
      .values({
        ...body,
        ...(running && stages.length && body.status === 'planning' ? { status: 'in_progress' as const } : {}),
        targetDate: body.targetDate ?? (stages.length ? stages[stages.length - 1]!.plannedEnd : null),
        number: (max?.value ?? 0) + 1,
        dealId: fromDeal.dealId ?? null,
        leadId,
        contactId,
        workspaceId: ctx.workspace.id,
        createdBy: ctx.user.id,
      })
      .returning();
    if (stages.length) {
      const saved = await tx.insert(projectStage).values(stages.map((s) => ({ ...s, projectId: row!.id }))).returning();
      await linkStages(tx, saved);
      const milestones = await tx
        .insert(projectMilestone)
        .values(
          // The payment plan the client agreed on the quotation ("50% booking advance, 40% when…, 10% on handover")
          // becomes the schedule when it adds up to 100%; otherwise the job type's usual plan.
          (stageTriggers(scheduleFromTerms(defaults.quoteTerms as string | null), template!.stages.map((x) => x.name)) ?? template!.milestones).map((m, position) => ({ projectId: row!.id, label: m.label, percent: m.percent, stageId: m.stage === null ? null : (saved.find((x) => x.position === m.stage)?.id ?? null), position })),
        )
        .returning();
      first = milestones[0]?.id ?? null;
    }
    await carryToProject(tx, ctx.workspace.id, row!.id, { dealId: fromDeal.dealId ?? null, leadId: leadId ?? null });
    if (fromDeal.dealId) await bookDealForProject(tx, fromDeal.dealId, row!.number, row!.contractValue === null ? null : leadValueFromContract(ctx.workspace, row!.contractValue), ctx.user.id);
    return row!;
  });
  // What was only to get the booking is finished by it, not carried into the job: the follow-up call and the quotation.
  if (fromDeal.dealId || leadId) {
    const call = or(
      ilike(task.title, 'Follow up with %'),
      leadId ? sql`${task.title} = 'Call ' || (select name from lead where id = ${leadId})` : undefined,
      fromDeal.dealId ? sql`${task.title} = 'Call ' || (select name from deal where id = ${fromDeal.dealId})` : undefined,
    );
    await completeTasks(ctx.workspace.id, ctx.user.id, and(eq(task.projectId, created.id), or(call, asksForQuotation))!);
  }
  // The advance taken when the lead was booked counts as received.
  await recordAdvance(ctx, created, first, { amount: Number(defaults.advance ?? 0), receivedOn: (defaults.bookedOn as string | null) ?? istToday(), mode: fromDeal.mode ?? 'neft', reference: fromDeal.reference || null });
  if (fromDeal.dealId) {
    await db.insert(dealActivity).values({ workspaceId: ctx.workspace.id, dealId: fromDeal.dealId, type: 'note', body: `Project ${projectNumber(created.number)} started`, createdBy: ctx.user.id });
  }
  return { project: created, existing: false };
}

export async function projectRoutes(app: FastifyInstance) {
  await app.register(multipart, { limits: { fileSize: MODEL_MAX, files: 1, fields: 8 } });

  app.get('/api/projects/options', async (request) => {
    await requireMember(request);
    return { statuses: projectStatuses, trades, templates: Object.entries(jobTemplates).map(([key, t]) => ({ key, label: t.label, stages: t.stages.map((s) => s.name) })), paymentModes };
  });

  app.get('/api/projects', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.view');
    const q = z.object({ q: z.string().trim().max(100).optional(), status: z.string().optional(), dealId: z.uuid().optional(), leadId: z.uuid().optional() }).parse(request.query);
    // Archived projects stay out of lists (they open from their own link).
    const filters: (SQL | undefined)[] = [eq(project.workspaceId, ctx.workspace.id), scope(ctx), isNull(project.archivedAt)];
    if (q.status === 'active') filters.push(inArray(project.status, ['planning', 'in_progress', 'on_hold']));
    else if (q.status) filters.push(eq(project.status, q.status as Project['status']));
    if (q.dealId) filters.push(eq(project.dealId, q.dealId));
    if (q.leadId) filters.push(eq(project.leadId, q.leadId));
    if (q.q) filters.push(or(ilike(project.name, `%${q.q}%`), ilike(project.clientName, `%${q.q}%`), ilike(project.siteAddress, `%${q.q}%`)));
    const rows = await db
      .select({ p: project, managerName: user.name, cover: coverOf })
      .from(project)
      .leftJoin(user, eq(user.id, project.managerId))
      .where(and(...filters))
      .orderBy(desc(project.updatedAt))
      .limit(200);
    const ids = rows.map((r) => r.p.id);
    const stages = ids.length ? await db.select().from(projectStage).where(inArray(projectStage.projectId, ids)).orderBy(asc(projectStage.position)) : [];
    const lastReports = ids.length
      ? await db
          .select({ projectId: projectReport.projectId, last: sql<string>`max(${projectReport.reportDate})::text` })
          .from(projectReport)
          .where(inArray(projectReport.projectId, ids))
          .groupBy(projectReport.projectId)
      : [];
    const today = istToday();
    // What is still to collect on each job, for people who can see prices.
    const figures = ctx.permissions.has('costs.view') ? await projectFigures(ids) : null;
    return {
      projects: rows.map(({ p, managerName, cover }) => ({
        toCollect: figures?.get(p.id)?.balance ?? null,
        id: p.id,
        branchId: p.branchId,
        coverUrl: cover ? `/api/projects/${p.id}/photos/${cover}` : null,
        number: p.number,
        name: p.name,
        clientName: p.clientName,
        siteAddress: p.siteAddress,
        status: p.status,
        startDate: p.startDate,
        targetDate: p.targetDate,
        managerName,
        lastReport: lastReports.find((r) => r.projectId === p.id)?.last ?? null,
        ...summarise(stages.filter((s) => s.projectId === p.id), p, today),
      })),
    };
  });

  app.post('/api/projects', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.create');
    const { setUp } = z.object({ setUp: z.boolean().default(false) }).parse(request.body ?? {});
    const made = setUp ? await startProject(ctx, request.body) : await createProject(ctx, request.body);
    return reply.code(made.existing ? 200 : 201).send(made.existing ? made : { project: made.project });
  });

  app.get<{ Params: { id: string } }>('/api/projects/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.view');
    const p = await loadProject(ctx, request.params.id);
    // Contract value and client payments are for people who can see prices (owner, accounts), not site staff.
    const money = ctx.permissions.has('costs.view');
    const [milestones, payments] = await Promise.all([
      db.select().from(projectMilestone).where(eq(projectMilestone.projectId, p.id)).orderBy(asc(projectMilestone.position)),
      projectReceipts(p.id),
    ]);
    const [stages, reports, photos, people] = await Promise.all([
      db.select().from(projectStage).where(eq(projectStage.projectId, p.id)).orderBy(asc(projectStage.position)),
      db
        .select({ r: projectReport, byName: user.name })
        .from(projectReport)
        .leftJoin(user, eq(user.id, projectReport.createdBy))
        .where(eq(projectReport.projectId, p.id))
        .orderBy(desc(projectReport.reportDate))
        .limit(60),
      db
        .select({ id: projectPhoto.id, reportId: projectPhoto.reportId, caption: projectPhoto.caption, createdAt: projectPhoto.createdAt })
        .from(projectPhoto)
        .where(eq(projectPhoto.projectId, p.id))
        .orderBy(desc(projectPhoto.createdAt)),
      db
        .select({ id: user.id, name: user.name })
        .from(user)
        .where(inArray(user.id, [p.managerId, p.supervisorId].filter((x): x is string => Boolean(x)).concat('__none__'))),
    ]);
    const nameOf = (id: string | null) => people.find((u) => u.id === id)?.name ?? null;
    const today = istToday();
    // Associated records for the details card (HubSpot associations): the deal with its number and stage, and the lead.
    const [assoc] = p.dealId
      ? await db
          .select({ id: deal.id, number: deal.number, name: deal.name, stage: pipelineStage.name, value: deal.value })
          .from(deal)
          .leftJoin(pipelineStage, eq(pipelineStage.id, deal.stageId))
          .where(eq(deal.id, p.dealId))
      : [];
    const [assocLead] = p.leadId ? await db.select({ id: lead.id, number: lead.number, name: lead.name }).from(lead).where(eq(lead.id, p.leadId)) : [];
    // Deliveries received on site, so each day's report shows what material came in (no prices).
    const deliveryRows = (
      await db.execute(sql`
        select r.id, r.received_on::text as "receivedOn", r.challan_number as "challanNumber", r.lines, o.id as "orderId", o.number as "orderNumber", o.vendor_name as "vendorName",
          (select coalesce(json_agg(json_build_object('id', i.id, 'description', i.description, 'unit', i.unit)), '[]') from purchase_order_item i where i.order_id = o.id) as items
        from purchase_receipt r join purchase_order o on o.id = r.order_id
        where o.project_id = ${p.id} order by r.received_on desc, r.created_at desc`)
    ).rows as Array<{ id: string; receivedOn: string; challanNumber: string | null; lines: Array<{ itemId: string; quantity: number; rejected?: number }>; orderId: string; orderNumber: number; vendorName: string; items: Array<{ id: string; description: string; unit: string }> }>;
    const deliveries = deliveryRows.map((d) => ({
      id: d.id,
      receivedOn: d.receivedOn,
      challanNumber: d.challanNumber,
      orderId: d.orderId,
      orderNumber: d.orderNumber,
      vendorName: d.vendorName,
      lines: d.lines.map((l) => {
        const item = d.items.find((i) => i.id === l.itemId);
        return { description: item?.description ?? '', unit: item?.unit ?? '', quantity: l.quantity, rejected: l.rejected ?? 0 };
      }),
    }));
    if (!money) {
      milestones.length = 0;
      payments.length = 0;
    }
    const plan = await schedule(p, payments);
    // The invoice of each payment step, so one already raised is shown instead of being raised again.
    const billing = money ? await stepInvoices(db, p, milestones) : null;
    // Counted as it is when the project is closed: once the invoices cover all that was agreed, no step is left to bill,
    // also when they were raised without naming a step.
    const allBilled = money && milestones.length > 0 && (await unbilledOn(p)).amount === 0;
    return {
      canSeeMoney: money,
      deliveries,
      project: { ...p, contractValue: money ? p.contractValue : null, managerName: nameOf(p.managerId), supervisorName: nameOf(p.supervisorId) },
      deal: assoc ? { ...assoc, value: money ? assoc.value : null } : null,
      coverUrl: await (async () => {
        const [c] = await db.select({ cover: coverOf }).from(project).where(eq(project.id, p.id));
        return c?.cover ? `/api/projects/${p.id}/photos/${c.cover}` : null;
      })(),
      lead: assocLead ?? null,
      /** The state everything billed on this project is supplied in. */
      placeOfSupply: money ? await jobPlace(p) : null,
      /** Extra work agreed since: received, and due now. */
      extra: money ? await extraMoney(p) : null,
      refunds: money ? await refundsOf({ projectId: p.id }) : [],
      /** What can be returned to the client now. */
      refundable: money ? await refundable(p.id) : 0,
      // The quotation the client accepted, so the project links back to its contract.
      quote: await (async () => {
        const [row] = await db
          .select({ id: quotation.id, number: quotation.number, version: quotation.version })
          .from(quotation)
          .where(and(eq(quotation.workspaceId, ctx.workspace.id), eq(quotation.status, 'accepted'), p.dealId ? or(eq(quotation.projectId, p.id), eq(quotation.dealId, p.dealId)) : eq(quotation.projectId, p.id)))
          .orderBy(asc(quotation.createdAt), desc(quotation.version))
          .limit(1);
        return row ? { id: row.id, label: quoteNumber(row.number, row.version, ctx.workspace.quotePrefix ?? 'Q') } : null;
      })(),
      stages,
      reports: reports.map(({ r, byName }) => ({ ...r, byName, photos: photos.filter((ph) => ph.reportId === r.id).map((ph) => ph.id) })),
      photoCount: photos.length,
      today,
      // A payment used on two steps, or split between an invoice and what is held, is still one payment to look at.
      payments: payments.reduce<ProjectReceipt[]>((list, x) => {
        const same = list.find((y) => y.src === x.src && (y.id === x.id || (x.src === 'p' && x.number !== null && y.number === x.number)));
        if (same) Object.assign(same, { amount: same.amount + x.amount, value: same.value + x.value, tds: same.tds + x.tds, milestoneId: same.milestoneId === x.milestoneId ? x.milestoneId : null, parts: true });
        else list.push({ ...x });
        return list;
      }, []),
      milestones: milestones.map((m) => ({
        ...m,
        invoice: billing?.get(m.id)?.invoice ?? null,
        canBill: p.status !== 'cancelled' && !allBilled && (billing?.get(m.id)?.canBill ?? false),
        billed: allBilled,
        stageName: stages.find((s) => s.id === m.stageId)?.name ?? null,
        due: plan.find((s) => s.id === m.id)?.due ?? null,
        received: plan.find((s) => s.id === m.id)?.received ?? 0,
        isDue: p.status !== 'cancelled' && (plan.find((s) => s.id === m.id)?.isDue ?? false),
      })),
      milestoneTotal: milestones.reduce((sum, m) => sum + Number(m.percent), 0),
      received: money ? ((await projectFigures([p.id])).get(p.id)?.received ?? 0) : null,
      // Every money figure for the project from the one source (also used by Reports, Home and the client's contact).
      figures: money ? ((await projectFigures([p.id])).get(p.id) ?? null) : null,
      ...summarise(stages, p, today),
    };
  });

  app.patch<{ Params: { id: string } }>('/api/projects/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const p = await loadProject(ctx, request.params.id);
    const body = projectBody.parse(request.body);
    const customIn = customBody.parse((request.body as { custom?: unknown } | null)?.custom);
    const customNext = customIn === undefined ? null : await cleanCustom(ctx.workspace.id, 'project', customIn, p.custom);
    if (customNext) await db.update(project).set({ custom: customNext }).where(eq(project.id, p.id));
    if (!ctx.permissions.has('costs.view')) delete body.contractValue;
    await assertMember(ctx, body.managerId, 'project manager');
    await assertMember(ctx, body.supervisorId, 'site supervisor');
    if (body.status === 'completed' && p.status !== 'completed') {
      const [open] = await db.select({ n: sql<number>`count(*)::int` }).from(projectStage).where(and(eq(projectStage.projectId, p.id), sql`${projectStage.status} <> 'done'`));
      if (open?.n) throw badRequest('Use "Complete project" on the overview: it runs the handover checklist and closes the open stages.');
      if ((await unbilledOn(p)).amount > 0) throw badRequest('Some of this job is not billed. Use "Complete project", which shows what to bill.');
    }
    const completedOn = body.status === 'completed' ? (p.completedOn ?? istToday()) : null;
    // Another client chosen, or an old project that has no contact yet.
    const chosen = (request.body as { contactId?: unknown } | null)?.contactId;
    const contactId = chosen || !p.contactId ? await clientContact(ctx, chosen, body.clientName, body.clientPhone) : p.contactId;
    const [row] = await db.update(project).set({ ...body, completedOn, contactId }).where(eq(project.id, p.id)).returning();
    // A finished job makes the client a past client (Buildertrend's warranty stage), ready for a referral ask.
    if (body.status === 'completed' && p.status !== 'completed' && row?.contactId) await tagPastClient(ctx.workspace.id, row.contactId);
    const moved = await followAddress(ctx, p, row!);
    return { project: row, place: moved };
  });

  /** Puts a running job on hold, or takes it up again where it was: In progress once a stage has started, else Planning. */
  app.post<{ Params: { id: string } }>('/api/projects/:id/hold', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const p = await loadProject(ctx, request.params.id);
    const { hold } = z.object({ hold: z.boolean() }).parse(request.body);
    if (p.status === 'completed' || p.status === 'cancelled') throw badRequest('This project is closed.');
    if (hold === (p.status === 'on_hold')) return { status: p.status };
    const [begun] = await db.select({ id: projectStage.id }).from(projectStage).where(and(eq(projectStage.projectId, p.id), sql`${projectStage.status} <> 'not_started'`)).limit(1);
    const status = hold ? 'on_hold' : begun ? 'in_progress' : 'planning';
    await db.update(project).set({ status }).where(eq(project.id, p.id));
    return { status };
  });

  app.delete<{ Params: { id: string } }>('/api/projects/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.delete');
    const p = await loadProject(ctx, request.params.id);
    // Deleting would take the client's payments with it and leave their invoices and the vendors' bills without a job.
    const [kept] = (
      await db.execute(sql`select
        (select coalesce(sum(amount + refunded), 0) from client_receipt where project_id = ${p.id})::float as received,
        exists (select 1 from invoice where project_id = ${p.id} and status not in ('draft', 'void')) as invoiced,
        exists (select 1 from purchase_bill where project_id = ${p.id} and status <> 'void') or exists (select 1 from purchase_order where project_id = ${p.id} and status not in ('draft', 'cancelled')) as bought`)
    ).rows as Array<{ received: number; invoiced: boolean; bought: boolean }>;
    const has = [kept!.received > 0 && 'payments', kept!.invoiced && 'invoices', kept!.bought && 'purchases'].filter(Boolean);
    if (has.length) throw badRequest(`This project has ${has.join(' and ')} recorded, so it cannot be deleted. Cancel it instead.`);
    const photos = await db.select({ key: projectPhoto.storageKey }).from(projectPhoto).where(eq(projectPhoto.projectId, p.id));
    await db.delete(project).where(eq(project.id, p.id));
    await Promise.all(photos.map((ph) => rm(filePath(ph.key), { force: true })));
    return reply.code(204).send();
  });

  // ---------- Stages ----------
  app.post<{ Params: { id: string } }>('/api/projects/:id/stages', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const p = await loadProject(ctx, request.params.id);
    const body = stageBody.parse(request.body);
    // A stage with a date takes its place among the others by that date; one without goes last.
    const all = await db.select().from(projectStage).where(eq(projectStage.projectId, p.id)).orderBy(asc(projectStage.position));
    const at = body.plannedStart ? all.findIndex((s) => s.plannedStart && s.plannedStart > body.plannedStart!) : -1;
    const position = at < 0 ? (all.at(-1)?.position ?? -1) + 1 : all[at]!.position;
    if (at >= 0) await db.update(projectStage).set({ position: sql`${projectStage.position} + 1` }).where(and(eq(projectStage.projectId, p.id), gte(projectStage.position, position)));
    const [row] = await db.insert(projectStage).values({ ...body, projectId: p.id, position }).returning();
    return reply.code(201).send({ stage: row });
  });

  const loadStage = async (ctx: WorkspaceContext, projectId: string, stageId: string) => {
    const p = await loadProject(ctx, projectId);
    const parsed = z.uuid().safeParse(stageId);
    if (!parsed.success) throw notFound('Stage');
    const [s] = await db.select().from(projectStage).where(and(eq(projectStage.id, parsed.data), eq(projectStage.projectId, p.id)));
    if (!s) throw notFound('Stage');
    return { p, s };
  };

  /** Update a stage. Starting or finishing it fills in the actual dates; the project moves to In progress. */
  app.patch<{ Params: { id: string; stageId: string } }>('/api/projects/:id/stages/:stageId', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const { p, s } = await loadStage(ctx, request.params.id, request.params.stageId);
    const body = stageBody.parse(request.body);
    const today = istToday();
    const values = {
      ...body,
      actualStart: body.actualStart ?? (body.status !== 'not_started' ? (s.actualStart ?? today) : null),
      actualEnd: body.status === 'done' ? (body.actualEnd ?? s.actualEnd ?? today) : null,
    };
    const [row] = await db.update(projectStage).set(values).where(eq(projectStage.id, s.id)).returning();
    // The stage's trade tasks follow it both ways.
    if (body.status === 'done' && s.status !== 'done') await finishStageTasks(ctx.workspace.id, ctx.user.id, [s.id]);
    if (s.status === 'done' && body.status !== 'done') await reopenStageTasks(ctx.workspace.id, s.id);
    if (body.status !== 'not_started' && p.status === 'planning') await db.update(project).set({ status: 'in_progress' }).where(eq(project.id, p.id));
    else await db.update(project).set({ updatedAt: now() }).where(eq(project.id, p.id));
    return { stage: row };
  });

  app.delete<{ Params: { id: string; stageId: string } }>('/api/projects/:id/stages/:stageId', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const { s } = await loadStage(ctx, request.params.id, request.params.stageId);
    await db.delete(projectStage).where(eq(projectStage.id, s.id));
    return reply.code(204).send();
  });

  // ---------- Payment schedule and payments received ----------
  /** Replace the payment schedule. Shares must add up to 100%. */
  app.put<{ Params: { id: string } }>('/api/projects/:id/milestones', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    assertMoney(ctx);
    const p = await loadProject(ctx, request.params.id);
    const body = z
      .object({
        milestones: z
          .array(z.object({ id: z.uuid().optional(), label: z.string().trim().min(1, 'Name the payment.').max(120), percent: z.number().min(0).max(100), stageId: z.uuid().nullish() }))
          .min(1, 'Add at least one payment.')
          .max(20),
      })
      .parse(request.body);
    const total = Math.round(body.milestones.reduce((sum, m) => sum + m.percent, 0) * 100) / 100;
    if (total !== 100) throw badRequest(`The payments add up to ${total}%. They must add up to 100%.`);
    const stageIds = new Set((await db.select({ id: projectStage.id }).from(projectStage).where(eq(projectStage.projectId, p.id))).map((s) => s.id));
    if (body.milestones.some((m) => m.stageId && !stageIds.has(m.stageId))) throw badRequest('A payment is linked to a stage that is not part of this project.');
    await db.transaction(async (tx) => {
      const existing = await tx.select({ id: projectMilestone.id }).from(projectMilestone).where(eq(projectMilestone.projectId, p.id));
      const keep = new Set(body.milestones.map((m) => m.id).filter(Boolean));
      for (const e of existing) if (!keep.has(e.id)) await tx.delete(projectMilestone).where(eq(projectMilestone.id, e.id));
      for (const [position, m] of body.milestones.entries()) {
        const values = { label: m.label, percent: m.percent, stageId: m.stageId ?? null, position };
        if (m.id && existing.some((e) => e.id === m.id)) await tx.update(projectMilestone).set(values).where(eq(projectMilestone.id, m.id));
        else await tx.insert(projectMilestone).values({ ...values, projectId: p.id });
      }
    });
    return { ok: true };
  });

  const paymentBody = z.object({
    milestoneId: z.uuid().nullish(),
    amount: z.number().int().positive('Enter the amount received.').max(100_000_000_000),
    tds: z.number().int().min(0).max(100_000_000_000).default(0),
    bankCharges: z.number().int().min(0).max(1_000_000).default(0),
    depositTo: text(60),
    receivedOn: z.iso.date(),
    mode: z.enum(paymentModes),
    reference: text(80),
    note: text(500),
  });

  const invoiceOf = async (id: string | null) => (id ? (await db.select().from(invoice).where(eq(invoice.id, id)))[0] : undefined);

  /** Refuse more than is still due: on the milestone when one is chosen, else on the whole contract. */
  async function checkPayment(p: Project, body: z.infer<typeof paymentBody>, excludeId?: string) {
    if (body.receivedOn > istToday()) throw badRequest('A payment cannot be in the future.');
    // Every payment already on the project, a paid retainer included, filled into the steps as the project page shows them.
    const others = (await projectReceipts(p.id)).filter((x) => x.id !== excludeId);
    const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
    if (body.milestoneId) {
      const steps = await db.select().from(projectMilestone).where(eq(projectMilestone.projectId, p.id)).orderBy(asc(projectMilestone.position));
      const m = (await schedule(p, others)).find((x) => x.id === body.milestoneId);
      if (!m) throw badRequest('That payment is not part of this project.');
      if (m.due !== null) {
        const left = m.due - m.received;
        if (body.amount + body.tds + body.bankCharges > left) throw badRequest(left > 0 ? `Only ${inr(left)} is still due on "${steps.find((s) => s.id === m.id)?.label}".` : `"${steps.find((s) => s.id === m.id)?.label}" is already paid in full.`);
      }
    } else if (p.contractValue) {
      // With the extra work agreed since, which is paid here too.
      const contract = (await projectFigures([p.id])).get(p.id)?.contract ?? p.contractValue;
      const left = contract - others.reduce((sum, x) => sum + x.value, 0);
      if (body.amount + body.tds + body.bankCharges > left) throw badRequest(left > 0 ? `Only ${inr(left)} is still due on this project.` : 'This project is already paid in full.');
    }
  }

  app.post<{ Params: { id: string } }>('/api/projects/:id/payments', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    assertMoney(ctx);
    const p = await loadProject(ctx, request.params.id);
    const body = paymentBody.parse(request.body);
    await checkPayment(p, body);
    const [row] = await db.insert(projectPayment).values({ ...body, number: await nextReceiptNumber(ctx.workspace.id), projectId: p.id, createdBy: ctx.user.id }).returning();
    // Money received on the project settles its open invoices straight away (oldest first).
    await applyProjectCredits(p.id);
    if (p.dealId) {
      await db.insert(dealActivity).values({ workspaceId: ctx.workspace.id, dealId: p.dealId, type: 'note', body: `Payment received ₹${body.amount.toLocaleString('en-IN')} (${body.mode.toUpperCase()}${body.reference ? `, ${body.reference}` : ''})`, createdBy: ctx.user.id });
    }
    await notify([p.managerId, p.createdBy, ...(await ownerIds(ctx.workspace.id))], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'payment', action: `recorded ₹${body.amount.toLocaleString('en-IN')} received from ${p.clientName}`, recordType: 'project', recordLabel: p.name, link: `/app/projects/${p.id}`, snippet: `${p.name} · ${body.mode.toUpperCase()}` });
    return reply.code(201).send({ payment: row });
  });

  /** Returns a client's credit balance: more was paid than the job comes to, or the job is cancelled. */
  app.post<{ Params: { id: string } }>('/api/projects/:id/refund', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.edit');
    assertMoney(ctx);
    const p = await loadProject(ctx, request.params.id);
    const refund = await refundProject(ctx, p.id, request.body);
    if (p.dealId) await db.insert(dealActivity).values({ workspaceId: ctx.workspace.id, dealId: p.dealId, type: 'note', body: `Refunded ₹${refund.amount.toLocaleString('en-IN')} to the client (${refund.number})`, createdBy: ctx.user.id });
    return reply.code(201).send({ refund });
  });

  app.patch<{ Params: { id: string; paymentId: string } }>('/api/projects/:id/payments/:paymentId', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    assertMoney(ctx);
    const p = await loadProject(ctx, request.params.id);
    const parsed = z.uuid().safeParse(request.params.paymentId);
    if (!parsed.success) throw notFound('Payment');
    const body = paymentBody.parse(request.body);
    await checkPayment(p, body, parsed.data);
    const [was] = await db.select().from(projectPayment).where(and(eq(projectPayment.id, parsed.data), eq(projectPayment.projectId, p.id)));
    if (!was) throw notFound('Payment');
    // Moved to another step: it leaves the invoice of the step it was on.
    const on = await invoiceOf(was.invoiceId);
    const leaves = Boolean(on?.milestoneId && on.milestoneId !== (body.milestoneId ?? null));
    if (on && !leaves) {
      const room = Number(on.total) - ((await paidByInvoice([on.id])).get(on.id) ?? 0) + was.amount + was.tds + was.bankCharges;
      if (body.amount + body.tds + body.bankCharges > room + 0.5) throw badRequest(`Only ₹${Math.max(0, Math.floor(room)).toLocaleString('en-IN')} can go on ${on.number}.`);
    }
    assertAboveRefund(was, body.amount);
    const [row] = await db.update(projectPayment).set({ ...body, ...(leaves ? { invoiceId: null } : {}) }).where(eq(projectPayment.id, was.id)).returning();
    if (on) await settle(on);
    await applyProjectCredits(p.id);
    return { payment: row };
  });

  app.delete<{ Params: { id: string; paymentId: string } }>('/api/projects/:id/payments/:paymentId', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    assertMoney(ctx);
    const p = await loadProject(ctx, request.params.id);
    const parsed = z.uuid().safeParse(request.params.paymentId);
    if (!parsed.success) throw notFound('Payment');
    const [had] = await db.select().from(projectPayment).where(and(eq(projectPayment.id, parsed.data), eq(projectPayment.projectId, p.id)));
    if (had) assertAboveRefund(had, 0);
    const deleted = await db.delete(projectPayment).where(and(eq(projectPayment.id, parsed.data), eq(projectPayment.projectId, p.id))).returning();
    if (!deleted.length) throw notFound('Payment');
    // The invoice it was on is unpaid again.
    const on = await invoiceOf(deleted[0]!.invoiceId);
    if (on) await settle(on);
    await applyProjectCredits(p.id);
    return reply.code(204).send();
  });

  // ---------- Daily progress reports ----------
  /** One report per project per day: posting again for the same day updates it. */
  app.post<{ Params: { id: string } }>('/api/projects/:id/reports', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const p = await loadProject(ctx, request.params.id);
    const body = reportBody.parse(request.body);
    if (body.reportDate > istToday()) throw badRequest('A daily report cannot be for a future date.');
    if (body.stageId) {
      const [s] = await db.select().from(projectStage).where(and(eq(projectStage.id, body.stageId), eq(projectStage.projectId, p.id)));
      if (!s) throw badRequest('That stage is not part of this project.');
      // Work reported on a stage means it has started.
      if (s.status === 'not_started') await db.update(projectStage).set({ status: 'in_progress', actualStart: body.reportDate }).where(eq(projectStage.id, s.id));
    }
    const [existing] = await db.select().from(projectReport).where(and(eq(projectReport.projectId, p.id), eq(projectReport.reportDate, body.reportDate)));
    if (existing?.completedAt) throw badRequest('This report is locked. Unlock it to make changes.');
    const [row] = existing
      ? await db.update(projectReport).set(body).where(eq(projectReport.id, existing.id)).returning()
      : await db.insert(projectReport).values({ ...body, projectId: p.id, createdBy: ctx.user.id }).returning();
    // The first report moves a planned project to In progress.
    await db.update(project).set(p.status === 'planning' ? { status: 'in_progress' } : { updatedAt: now() }).where(eq(project.id, p.id));
    return reply.code(existing ? 200 : 201).send({ report: row, updated: Boolean(existing) });
  });

  /** Complete a day (locks the report, as Procore's Complete Day) or reopen it. */
  app.post<{ Params: { id: string; reportId: string } }>('/api/projects/:id/reports/:reportId/complete', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const p = await loadProject(ctx, request.params.id);
    const parsed = z.uuid().safeParse(request.params.reportId);
    if (!parsed.success) throw notFound('Report');
    const { reopen } = z.object({ reopen: z.boolean().default(false) }).parse(request.body ?? {});
    const [row] = await db
      .update(projectReport)
      .set(reopen ? { completedAt: null, completedBy: null } : { completedAt: now(), completedBy: ctx.user.id })
      .where(and(eq(projectReport.id, parsed.data), eq(projectReport.projectId, p.id)))
      .returning();
    if (!row) throw notFound('Report');
    return { report: row };
  });

  app.delete<{ Params: { id: string; reportId: string } }>('/api/projects/:id/reports/:reportId', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const p = await loadProject(ctx, request.params.id);
    const parsed = z.uuid().safeParse(request.params.reportId);
    if (!parsed.success) throw notFound('Report');
    const photos = await db.select({ key: projectPhoto.storageKey }).from(projectPhoto).where(eq(projectPhoto.reportId, parsed.data));
    const deleted = await db.delete(projectReport).where(and(eq(projectReport.id, parsed.data), eq(projectReport.projectId, p.id))).returning();
    if (!deleted.length) throw notFound('Report');
    await Promise.all(photos.map((ph) => rm(filePath(ph.key), { force: true })));
    return reply.code(204).send();
  });

  /** Site photo for a project, optionally attached to a day's report. Send fields before the file. */
  app.post<{ Params: { id: string } }>('/api/projects/:id/photos', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const p = await loadProject(ctx, request.params.id);
    const file = await request.file();
    if (!file) throw badRequest('Choose a photo.');
    const fields = file.fields as Record<string, { value?: string } | undefined>;
    const isModel = /\.glb$/i.test(file.filename) && Boolean(modelTypes[file.mimetype]);
    const ext = isModel ? 'glb' : photoTypes[file.mimetype];
    if (!ext) {
      file.file.resume();
      throw badRequest('Add photos (JPG, PNG, WebP, HEIC) or a 3D model (.glb).');
    }
    const kindField = fields.kind?.value;
    const kind = isModel ? 'model' : kindField === 'render' || kindField === 'pano' ? kindField : 'photo';
    const phase = fields.phase?.value === 'before' || fields.phase?.value === 'after' ? fields.phase.value : null;
    const room = fields.room?.value?.trim().slice(0, 80) || null;
    const reportId = fields.reportId?.value || null;
    const receiptId = fields.receiptId?.value || null;
    if (receiptId) {
      // A delivery photo: the receipt must be on a purchase order for this project.
      const ok = z.uuid().safeParse(receiptId).success && (await db.execute(sql`select 1 from purchase_receipt r join purchase_order o on o.id = r.order_id where r.id = ${receiptId} and o.project_id = ${p.id}`)).rows.length;
      if (!ok) {
        file.file.resume();
        throw badRequest('That delivery is not on this project.');
      }
    }
    // Photos added to a report the client sees are shown with it.
    let sharedWithClient = false;
    if (reportId) {
      const [r] = await db.select({ id: projectReport.id, shared: projectReport.sharedWithClient }).from(projectReport).where(and(eq(projectReport.id, reportId), eq(projectReport.projectId, p.id)));
      if (!r) {
        file.file.resume();
        throw badRequest('That report is not part of this project.');
      }
      sharedWithClient = r.shared;
    }
    const key = path.join(ctx.workspace.id, 'projects', `${randomUUID()}.${ext}`);
    const target = filePath(key);
    await mkdir(path.dirname(target), { recursive: true });
    await pipeline(file.file, createWriteStream(target));
    const { size } = await stat(target);
    if (file.file.truncated || size > (isModel ? MODEL_MAX : PHOTO_MAX)) {
      await rm(target, { force: true });
      throw new HttpError(413, 'too_large', isModel ? '3D models can be up to 60 MB.' : 'Photos can be up to 20 MB.');
    }
    const [row] = await db
      .insert(projectPhoto)
      .values({ workspaceId: ctx.workspace.id, projectId: p.id, reportId, receiptId, fileName: file.filename.slice(0, 200) || `photo.${ext}`, mimeType: isModel ? 'model/gltf-binary' : file.mimetype, sizeBytes: size, storageKey: key, caption: fields.caption?.value?.slice(0, 300) || null, kind, room, phase, sharedWithClient, createdBy: ctx.user.id })
      .returning();
    return reply.code(201).send({ photo: row });
  });

  app.get<{ Params: { id: string; photoId: string } }>('/api/projects/:id/photos/:photoId', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.view');
    const p = await loadProject(ctx, request.params.id);
    const parsed = z.uuid().safeParse(request.params.photoId);
    if (!parsed.success) throw notFound('Photo');
    const [ph] = await db.select().from(projectPhoto).where(and(eq(projectPhoto.id, parsed.data), eq(projectPhoto.projectId, p.id)));
    if (!ph) throw notFound('Photo');
    reply.header('Content-Type', ph.mimeType);
    reply.header('Cache-Control', 'private, max-age=3600');
    return reply.send(createReadStream(filePath(ph.storageKey)));
  });
}
