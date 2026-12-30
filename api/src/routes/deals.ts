import { addTaskFor } from './tasks.js';
import { emailLog, sendRecordEmail } from '../lib/messages.js';
import { reasonLabel, reasonsFor } from '../lib/reasons.js';
import { carryLeadToDeal } from '../lib/spine.js';
import { recordNumber } from '../lib/search.js';
import { startProject } from '../lib/booking.js';
import { contractFromLead } from '../lib/lead-value.js';
import { notify } from '../lib/notify.js';
import { now, sqlNow } from '../lib/clock.js';
import { and, asc, count, desc, eq, ilike, inArray, isNotNull, isNull, or, sql, type SQL } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { sendFromOrgNumber } from './whatsapp.js';
import { cleanCustom, customBody, fieldsFor } from '../lib/custom-fields.js';
import { db } from '../db/client.js';
import { dealFigures } from '../lib/figures.js';
import { dealBase } from '../lib/counts.js';
import { contact, deal, dealActivity, dealApproval, deletedDeal, lead, leadActivity, membership, pipeline, pipelineStage, project, task, user, workspace } from '../db/schema/index.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, forbidden, HttpError, notFound } from '../lib/errors.js';
import { normalizePhone } from '../lib/phone.js';
import { findOrCreateClient } from './contacts.js';
import { labelOf, leadOptionKeys, leadOptions } from '../modules/lead-options.js';
import { OWNER_ROLE_KEY } from '../access/default-roles.js';
import { ownerIds } from '../lib/purchase-log.js';
import { canSeeRecord, peopleFor, recordScope, mayOpen } from '../lib/record-access.js';
import { defaultStages, lostReasonKeys, lostReasons } from '../modules/deal-options.js';
import { startingPipelines } from '../modules/setup-templates.js';

const inr = (n: number | null) => (n == null ? 'no value' : `₹${n.toLocaleString('en-IN')}`);

/** A firm's pipelines on first use: the ones for its kind of work, else Residential and Commercial. */
export async function ensurePipelines(workspaceId: string) {
  const existing = await db.select({ id: pipeline.id }).from(pipeline).where(eq(pipeline.workspaceId, workspaceId)).limit(1);
  if (existing.length) return;
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`pipelines:${workspaceId}`}))`);
    const again = await tx.select({ id: pipeline.id }).from(pipeline).where(eq(pipeline.workspaceId, workspaceId)).limit(1);
    if (again.length) return;
    const [firm] = await tx.select({ type: workspace.firmType }).from(workspace).where(eq(workspace.id, workspaceId));
    for (const [i, { name, stages }] of startingPipelines(firm?.type).entries()) {
      const [p] = await tx.insert(pipeline).values({ workspaceId, name, position: i }).returning();
      await tx.insert(pipelineStage).values(stages.map((s, position) => ({ name: s.name, probability: s.probability, kind: s.kind, pipelineId: p!.id, position })));
    }
  });
}

export async function loadPipelines(workspaceId: string) {
  await ensurePipelines(workspaceId);
  const pipelines = await db.select().from(pipeline).where(eq(pipeline.workspaceId, workspaceId)).orderBy(asc(pipeline.position));
  const stages = await db
    .select()
    .from(pipelineStage)
    .where(sql`${pipelineStage.pipelineId} in (select id from pipeline where workspace_id = ${workspaceId})`)
    .orderBy(asc(pipelineStage.position));
  return pipelines.map((p) => ({ ...p, stages: stages.filter((s) => s.pipelineId === p.id) }));
}

async function assertActiveMember(ctx: WorkspaceContext, userId: string, message = 'The owner must be an active user in your organization.') {
  const [m] = await db
    .select({ id: membership.id })
    .from(membership)
    .where(and(eq(membership.workspaceId, ctx.workspace.id), eq(membership.userId, userId), eq(membership.status, 'active')));
  if (!m) throw badRequest(message);
}

export async function loadDeal(ctx: WorkspaceContext, id: string) {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) throw notFound('Lead');
  const [row] = await db.select().from(deal).where(and(eq(deal.id, parsed.data), eq(deal.workspaceId, ctx.workspace.id)));
  if (!row || !(await mayOpen(ctx, 'deal', row))) throw notFound('Lead');
  return row;
}

/** How a booking's project starts: its date, the type of job and how the advance was paid. */
const startBody = z.object({ startDate: z.iso.date().optional(), jobType: z.enum(['full_home', 'modular', 'renovation', 'architecture', 'construction', 'custom']).optional(), withStages: z.boolean().optional(), mode: z.string().max(40).nullish(), reference: z.string().trim().max(120).nullish() });

/** In a stage's approvers: the manager of the person asking, whoever that is. */
const MANAGER = 'manager';

/** Whether this person can put a deal in the stage without asking (its approvers and owners can). */
export const mayEnter = (ctx: WorkspaceContext, stage: { approverIds: string[] }, who: string | null) =>
  !stage.approverIds.length || stage.approverIds.includes(ctx.user.id) || ctx.role.key === OWNER_ROLE_KEY || (stage.approverIds.includes(MANAGER) && who !== null && ctx.below.includes(who));

/** Who is asked: the stage's approvers who still work here, else the owners. */
async function approversOf(ctx: WorkspaceContext, stage: { approverIds: string[] }, who: string | null) {
  const workspaceId = ctx.workspace.id;
  const boss = stage.approverIds.includes(MANAGER) && who ? ctx.org.managerOf(who) : null;
  const ids = [...new Set([...stage.approverIds.filter((x) => x !== MANAGER), ...(boss ? [boss] : [])])];
  const rows = ids.length
    ? await db.select({ id: user.id, name: user.name }).from(membership).innerJoin(user, eq(user.id, membership.userId)).where(and(eq(membership.workspaceId, workspaceId), eq(membership.status, 'active'), inArray(membership.userId, ids)))
    : [];
  if (rows.length) return rows;
  const owners = await ownerIds(workspaceId);
  return owners.length ? db.select({ id: user.id, name: user.name }).from(user).where(inArray(user.id, owners)) : [];
}

async function stageIn(ctx: WorkspaceContext, stageId: string) {
  const [row] = await db
    .select({ stage: pipelineStage, pipelineId: pipeline.id })
    .from(pipelineStage)
    .innerJoin(pipeline, eq(pipeline.id, pipelineStage.pipelineId))
    .where(and(eq(pipelineStage.id, stageId), eq(pipeline.workspaceId, ctx.workspace.id)));
  if (!row) throw badRequest('That stage does not exist.');
  return row.stage;
}

const dealFields = {
  name: z.string().trim().min(1, 'Enter a name.').max(160),
  value: z.number().int().min(0).max(1_000_000_000_000).nullish(),
  expectedCloseDate: z.iso.date().nullish(),
  ownerId: z.string().nullish(),
  notes: z.string().trim().max(4000).nullish().transform((v) => v || null),
  stageId: z.uuid(),
  /** A key from the firm's own reason list (Settings). */
  lostReason: z.string().trim().max(60).nullish(),
  /** Who the client went with. */
  lostTo: z.string().trim().max(120).nullish().transform((v) => v || null),
  /** Lost deals worth another try: the day to revisit (Win back). */
  revisitOn: z.iso.date().nullish(),
  advanceAmount: z.number().int().min(0).max(1_000_000_000_000).nullish(),
  bookedOn: z.iso.date().nullish(),
};

/** What the job is called until someone names it: the client and what they want ("Rohan Mehta, 3 BHK Full home interiors"). It becomes the project's name. */
const jobName = (l: typeof lead.$inferSelect) => {
  const what = [l.configuration && l.configuration !== 'na' ? labelOf(leadOptions.configurations, l.configuration) : null, l.service ? labelOf(leadOptions.services, l.service) : null].filter(Boolean).join(' ');
  return (what ? `${l.name}, ${what}` : l.name).slice(0, 160);
};

/**
 * One path, two tables: a lead before the pipeline is a row in `lead`; from the first pipeline stage on, a `deal` carries
 * its stage and value. A lead that goes back (to Contacted, or to Not now) keeps its deal set aside: archived, with its
 * value and quotations, while the lead's own status says where it is. Moving forward again brings the same deal back.
 */
const isSetAside = (d: { archivedAt: Date | null }, l: { status: string } | undefined | null) => Boolean(d.archivedAt && l && l.status !== 'converted');

/** The pipeline a new lead belongs in: the firm's first, unless it is office or shop work and there is one named for that. */
export function pipelineFor<P extends { id: string; name: string }>(l: { pipelineId?: string | null; service: string | null; propertyType: string | null }, pipelines: P[]): P {
  const chosen = l.pipelineId ? pipelines.find((p) => p.id === l.pipelineId) : undefined;
  if (chosen) return chosen;
  const business = l.service === 'commercial' || l.propertyType === 'office' || l.propertyType === 'retail';
  return (business ? pipelines.find((p) => /commercial|office|retail/i.test(p.name)) : undefined) ?? pipelines[0]!;
}

/**
 * What happened moves the lead along, as sending a quotation already does: a site visit booked puts it in "Site visit", a
 * quotation sent in "Quotation sent". Only from before the pipeline, and only where the firm has that stage and asks
 * nothing to enter it. Returns the deal, or null when the lead stayed where it was.
 */
export async function moveAlong(ctx: WorkspaceContext, leadId: string, stageName: 'site visit' | 'quotation sent', value?: number) {
  const [l] = await db.select().from(lead).where(and(eq(lead.id, leadId), eq(lead.workspaceId, ctx.workspace.id), isNull(lead.archivedAt)));
  if (!l || !['new', 'attempting', 'contacted', 'qualified'].includes(l.status)) return null;
  const stage = pipelineFor(l, await loadPipelines(ctx.workspace.id)).stages.find((x) => x.kind === 'open' && (x.name.trim().toLowerCase() === stageName || (stageName === 'quotation sent' && x.name.trim().toLowerCase() === 'quotation')));
  if (!stage || stage.requiredFields.length || stage.approverIds.length) return null;
  const { deal: d } = await convertLead(ctx, l, { stageId: stage.id, value, quiet: true });
  // One that was set aside comes back where it was; move it on if this is further.
  const [at] = await db.select({ position: pipelineStage.position }).from(pipelineStage).where(eq(pipelineStage.id, d.stageId));
  if (d.pipelineId === stage.pipelineId && (at?.position ?? 0) < stage.position) await db.update(deal).set({ stageId: stage.id, stageChangedAt: now() }).where(eq(deal.id, d.id));
  return d;
}

/** Puts a lead in the pipeline: makes its deal, brings back the one set aside, or returns the one it has. Used by the stage bar, the board and booking a lead's quotation. */
export async function convertLead(
  ctx: WorkspaceContext,
  source: typeof lead.$inferSelect,
  body: { stageId?: string; value?: number | null; expectedCloseDate?: string | null; name?: string; ownerId?: string | null; notes?: string | null; custom?: Record<string, unknown>; /** What moved it (a visit booked) is already told in its own line. */ quiet?: boolean } = {},
) {
  const [existing] = await db.select().from(deal).where(eq(deal.leadId, source.id));
  if (existing && !isSetAside(existing, source)) return { deal: existing, existing: true as const };
  if (existing) {
    const [back] = await db.update(deal).set({ archivedAt: null, revisitOn: null, ...(body.value != null ? { value: body.value } : {}) }).where(eq(deal.id, existing.id)).returning();
    await markConverted(ctx, source.id, back!, body.quiet);
    return { deal: back!, existing: false as const };
  }
  const pipelines = await loadPipelines(ctx.workspace.id);
  const stageId = body.stageId ?? pipelineFor(source, pipelines).stages[0]!.id;
  if (body.stageId) {
    const s = await stageIn(ctx, body.stageId);
    if (s.kind !== 'open') throw badRequest('Choose an open stage.');
  }
  const created = await createDeal(
    ctx,
    { name: body.name ?? jobName(source), stageId, value: body.value, expectedCloseDate: body.expectedCloseDate, ownerId: body.ownerId ?? source.ownerId ?? ctx.user.id, notes: body.notes, custom: body.custom, leadId: source.id },
    null,
  );
  await markConverted(ctx, source.id, created, body.quiet);
  return { deal: created, existing: false as const };
}

/**
 * Takes a lead out of the pipeline, back to New, Attempting contact, Contacted or Not now. Returns the stage it left and
 * the follow-up planned there, which goes back on the lead. A booked job stays booked.
 */
export async function setDealAside(ctx: WorkspaceContext, leadId: string, revisitOn: string | null) {
  const [current] = await db.select().from(deal).where(and(eq(deal.leadId, leadId), eq(deal.workspaceId, ctx.workspace.id)));
  if (!current) return { from: null, followUpAt: null };
  assertCan(ctx, 'deals.edit');
  const stage = await stageIn(ctx, current.stageId);
  const [running] = await db.select({ id: project.id }).from(project).where(eq(project.dealId, current.id)).limit(1);
  if (stage.kind === 'won' || running) throw badRequest('This lead is booked. Reopen it first to move it back.');
  const [follow] = await followUpTask(current.id);
  await db.transaction(async (tx) => {
    // A lost one comes back open, in the stage it was lost from.
    const reopened = stage.kind === 'lost' ? { stageId: await lastOpenStage(current), closedAt: null, lostReason: null, lostTo: null } : {};
    await tx.update(deal).set({ archivedAt: now(), revisitOn, ...reopened }).where(eq(deal.id, current.id));
    await tx.update(dealApproval).set({ status: 'cancelled', decidedAt: now() }).where(and(eq(dealApproval.dealId, current.id), eq(dealApproval.status, 'pending')));
    if (follow) await tx.delete(task).where(eq(task.id, follow.id));
  });
  return { from: stage.name, followUpAt: follow?.dueAt ?? null };
}

/** The open stage a closed deal was in last, from its history, else its pipeline's first. */
async function lastOpenStage(d: typeof deal.$inferSelect) {
  const open = await db.select().from(pipelineStage).where(and(eq(pipelineStage.pipelineId, d.pipelineId), eq(pipelineStage.kind, 'open'))).orderBy(asc(pipelineStage.position));
  const moves = await db.select({ body: dealActivity.body }).from(dealActivity).where(and(eq(dealActivity.dealId, d.id), eq(dealActivity.type, 'stage'))).orderBy(desc(dealActivity.createdAt)).limit(1);
  const from = /^Moved from (.+?) to /.exec(moves[0]?.body ?? '')?.[1];
  return (open.find((x) => x.name === from) ?? open[0]!).id;
}

/**
 * The next follow-up of a lead in the pipeline is an open task on it, "Call Rohan Mehta", so it is on the calendar and in
 * Tasks like the one kept on a lead before the pipeline. Older ones are titled "Follow up with".
 */
const followUpTask = (dealId: string) =>
  db
    .select({ id: task.id, dueAt: task.dueAt })
    .from(task)
    .innerJoin(deal, eq(deal.id, task.dealId))
    .leftJoin(lead, eq(lead.id, deal.leadId))
    .where(and(eq(task.dealId, dealId), eq(task.status, 'open'), isNotNull(task.dueAt), or(ilike(task.title, 'Follow up with %'), sql`${task.title} = 'Call ' || coalesce(${lead.name}, ${deal.name})`)))
    .orderBy(asc(task.dueAt))
    .limit(1);

/** Sets, moves or clears that follow-up. */
async function setFollowUp(ctx: WorkspaceContext, d: typeof deal.$inferSelect, at: Date | null) {
  const [existing] = await followUpTask(d.id);
  if (existing && at) await db.update(task).set({ dueAt: at }).where(eq(task.id, existing.id));
  else if (existing) await db.delete(task).where(eq(task.id, existing.id));
  else if (at) {
    const [l] = d.leadId ? await db.select({ name: lead.name }).from(lead).where(eq(lead.id, d.leadId)) : [];
    await addTaskFor(ctx.workspace.id, ctx.user.id, { title: `Call ${l?.name ?? d.name}`, dueAt: at, assignedTo: d.ownerId ?? ctx.user.id, dealId: d.id, contactId: d.contactId });
  }
}

/** Whether a call logged now was the one planned: a follow-up due by the end of today (India) is done with it. */
export const doneWithCall = (dueAt: Date | null | undefined) => Boolean(dueAt && new Date(dueAt.getTime() + 330 * 60_000).toISOString().slice(0, 10) <= new Date(now().getTime() + 330 * 60_000).toISOString().slice(0, 10));

/** Lines logged before leads and deals were one path, in the words of today: "Converted to deal D-0007" was the move into the first stage. */
export function plainMove(body: string, stage?: string | null) {
  if (body === 'Deal created' || body === 'Added from a new deal') return 'Lead added';
  if (/^Converted to deal D-\d+/.test(body)) return `Moved to ${stage ?? 'the pipeline'}`;
  if (!/^(Moved|Status changed) from /.test(body)) return body;
  const words: Array<[RegExp, string]> = [[/^Status changed/, 'Moved'], [/\bAttempting contact\b/g, 'No reply yet'], [/\bUnqualified\b/g, 'Lost'], [/\bQualified\b(?! \/)/g, 'Contacted'], [/\bConverted to deal\b/g, 'the pipeline']];
  return words.reduce((text, [from, to]) => text.replace(from, to), body);
}

async function createDeal(
  ctx: WorkspaceContext,
  input: { name: string; stageId: string; value?: number | null; expectedCloseDate?: string | null; ownerId?: string | null; notes?: string | null; leadId?: string | null; custom?: Record<string, unknown> },
  note: string | null,
) {
  const stage = await stageIn(ctx, input.stageId);
  if (stage.kind !== 'open') throw badRequest('Start in an open stage.');
  if (!mayEnter(ctx, stage, null)) throw badRequest(`Moving into ${stage.name} needs approval. Start in an earlier stage.`);
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`deals:${ctx.workspace.id}`}))`);
    const [max] = await tx
      // A deleted deal keeps its number: it can be restored, and its old messages still name it.
      .select({ value: sql<number>`greatest(coalesce(max(${deal.number}), 0), (select coalesce(max(x.number), 0) from deleted_deal x where x.workspace_id = ${ctx.workspace.id}))::int` })
      .from(deal)
      .where(eq(deal.workspaceId, ctx.workspace.id));
    const [row] = await tx
      .insert(deal)
      .values({
        workspaceId: ctx.workspace.id,
        number: (max?.value ?? 0) + 1,
        name: input.name,
        custom: input.custom ?? {},
        leadId: input.leadId ?? null,
        pipelineId: stage.pipelineId,
        stageId: stage.id,
        value: input.value ?? null,
        expectedCloseDate: input.expectedCloseDate ?? null,
        ownerId: input.ownerId === undefined ? ctx.user.id : input.ownerId,
        notes: input.notes ?? null,
        createdBy: ctx.user.id,
      })
      .returning();
    // A lead moving along its own path is not news; its activity already begins with where it came from.
    if (note) await tx.insert(dealActivity).values({ workspaceId: ctx.workspace.id, dealId: row!.id, type: 'created', body: note, createdBy: ctx.user.id });
    return row!;
  });
}

/** The lead is in the pipeline: its deal says where it stands from here, and the follow-up planned on it carries on there. */
async function markConverted(ctx: WorkspaceContext, leadId: string, to: typeof deal.$inferSelect, quiet = false) {
  // The client becomes a contact (or is matched to one by phone), linked to the lead and the deal.
  const [source] = await db.select().from(lead).where(eq(lead.id, leadId));
  const contactId = source
    ? (source.contactId ?? (await findOrCreateClient(ctx, { name: source.name, phone: source.phone, email: source.email, city: source.city, ownerId: source.ownerId })))
    : null;
  // A follow-up planned on the lead must not vanish: it becomes a task due at the same time, so it stays on the
  // calendar, in Tasks and on the page.
  if (source?.nextFollowUpAt) await setFollowUp(ctx, { ...to, contactId, ownerId: source.ownerId ?? ctx.user.id }, source.nextFollowUpAt);
  await db.update(lead).set({ status: 'converted', unqualifiedReason: null, reengageOn: null, nextFollowUpAt: null, contactId }).where(eq(lead.id, leadId));
  if (contactId) await db.update(deal).set({ contactId }).where(eq(deal.id, to.id));
  await carryLeadToDeal(db, ctx.workspace.id, leadId, to.id);
  if (quiet) return;
  const stage = await stageIn(ctx, to.stageId);
  await db.insert(leadActivity).values({
    workspaceId: ctx.workspace.id,
    leadId,
    type: 'status',
    body: source && source.status !== 'converted' ? `Moved from ${labelOf(leadOptions.statuses, source.status)} to ${stage.name}` : `Moved to ${stage.name}`,
    createdBy: ctx.user.id,
  });
}

/** New client entered on the deal form becomes a lead too, so calls and visits have a home. */
async function createLeadForDeal(ctx: WorkspaceContext, input: { name: string; phone: string | null; source: string; ownerId: string | null; email?: string | null }) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${ctx.workspace.id}))`);
    const [max] = await tx.select({ value: sql<number>`coalesce(max(${lead.number}), 0)::int` }).from(lead).where(eq(lead.workspaceId, ctx.workspace.id));
    const [row] = await tx
      .insert(lead)
      .values({ ...input, workspaceId: ctx.workspace.id, number: (max?.value ?? 0) + 1, status: 'new', createdBy: ctx.user.id })
      .returning();
    await tx.insert(leadActivity).values({ workspaceId: ctx.workspace.id, leadId: row!.id, type: 'created', body: 'Lead added', createdBy: ctx.user.id });
    return row!.id;
  });
}

const dealQuery = z.object({
  pipelineId: z.uuid().optional(),
  q: z.string().trim().max(100).optional(),
  owner: z.string().optional(), // me, unassigned or a user id
  source: z.string().max(40).optional(),
  close: z.enum(['overdue', 'this_month', 'next_month', 'this_quarter', 'none']).optional(),
  /** Closed deals: the last 30 days (default), all, or none. */
  // Pipedrive (Aug 2026): won and lost deals shown on the board for a chosen period.
  closed: z.enum(['recent', 'all', 'none', 'month', 'quarter', 'year']).default('recent'),
  /** The Archive view: only archived deals. Otherwise archived deals are left out. */
  archived: z.enum(['0', '1']).default('0'),
  branch: z.uuid().optional(),
});

function dealWhere(ctx: WorkspaceContext, pipelineId: string, q: z.infer<typeof dealQuery>) {
  const filters: (SQL | undefined)[] = [q.archived === '1' ? and(eq(deal.workspaceId, ctx.workspace.id), recordScope(ctx, deal), isNotNull(deal.archivedAt)) : dealBase(ctx), eq(deal.pipelineId, pipelineId)];
  if (q.q) {
    const term = `%${q.q.replace(/[%_\\]/g, '\\$&')}%`;
    const digits = q.q.replace(/\D/g, '');
    const n = recordNumber(q.q, 'D');
    filters.push(or(ilike(deal.name, term), ilike(lead.name, term), ilike(lead.locality, term), digits.length >= 3 ? ilike(lead.phone, `%${digits}%`) : undefined, n ? eq(deal.number, n) : undefined));
  }
  if (q.owner === 'unassigned') filters.push(isNull(deal.ownerId));
  else if (q.owner) filters.push(inArray(deal.ownerId, peopleFor(ctx, q.owner)!));
  if (q.branch) filters.push(eq(deal.branchId, q.branch));
  if (q.source) filters.push(eq(lead.source, q.source));
  const today = sql`(${sqlNow()} at time zone 'Asia/Kolkata')::date`;
  if (q.close === 'overdue') filters.push(sql`${deal.expectedCloseDate} < ${today} and ${deal.closedAt} is null`);
  if (q.close === 'this_month') filters.push(sql`date_trunc('month', ${deal.expectedCloseDate}) = date_trunc('month', ${today})`);
  if (q.close === 'next_month') filters.push(sql`date_trunc('month', ${deal.expectedCloseDate}) = date_trunc('month', ${today}) + interval '1 month'`);
  if (q.close === 'this_quarter') filters.push(sql`date_trunc('quarter', ${deal.expectedCloseDate}) = date_trunc('quarter', ${today})`);
  if (q.close === 'none') filters.push(isNull(deal.expectedCloseDate));
  if (q.closed === 'recent') filters.push(sql`(${deal.closedAt} is null or ${deal.closedAt} > ${sqlNow()} - interval '30 days')`);
  if (q.closed === 'none') filters.push(isNull(deal.closedAt));
  if (q.closed === 'month') filters.push(sql`(${deal.closedAt} is null or ${deal.closedAt} >= date_trunc('month', ${sqlNow()}))`);
  if (q.closed === 'quarter') filters.push(sql`(${deal.closedAt} is null or ${deal.closedAt} > ${sqlNow()} - interval '3 months')`);
  if (q.closed === 'year') filters.push(sql`(${deal.closedAt} is null or ${deal.closedAt} > ${sqlNow()} - interval '1 year')`);
  return and(...filters);
}

/** Brings back a deleted deal with its history: true when done, its name when its stage no longer exists, false when there is none. */
export async function restoreDeletedDeal(ctx: WorkspaceContext, id: string): Promise<true | false | string> {
  const [row] = await db.select().from(deletedDeal).where(and(eq(deletedDeal.id, id), eq(deletedDeal.workspaceId, ctx.workspace.id)));
  if (!row) return false;
  const snap = row.snapshot as { deal: Record<string, unknown>; activity: Array<Record<string, unknown>> };
  const date = (v: unknown) => (v ? new Date(String(v)) : null);
  const dl = snap.deal;
  // Its stage may have been removed since: then it cannot come back into that pipeline.
  const [stageOk] = await db.select({ id: pipelineStage.id }).from(pipelineStage).where(eq(pipelineStage.id, String(dl.stageId)));
  if (!stageOk) {
    return String(dl.name);
  }
  await db.transaction(async (tx) => {
    // Its lead may be gone, or converted to another deal since; the deal then comes back without it.
    const [from] = dl.leadId ? await tx.select({ id: lead.id }).from(lead).where(and(eq(lead.id, String(dl.leadId)), sql`not exists (select 1 from deal x where x.lead_id = ${lead.id})`)) : [];
    await tx.insert(deal).values({
      ...(dl as typeof deal.$inferInsert),
      leadId: from?.id ?? null,
      closedAt: date(dl.closedAt),
      archivedAt: date(dl.archivedAt),
      stageChangedAt: date(dl.stageChangedAt) ?? now(),
      createdAt: date(dl.createdAt) ?? now(),
      updatedAt: now(),
    } as typeof deal.$inferInsert);
    if (snap.activity.length)
      await tx.insert(dealActivity).values(snap.activity.map((a) => ({ ...(a as typeof dealActivity.$inferInsert), createdAt: date(a.createdAt) ?? now() })));
    await tx.insert(dealActivity).values({ workspaceId: ctx.workspace.id, dealId: id, type: 'note', body: 'Restored after being deleted', createdBy: ctx.user.id });
    if (from) {
      await tx.update(lead).set({ status: 'converted', unqualifiedReason: null, nextFollowUpAt: null }).where(eq(lead.id, from.id));
      await tx.insert(leadActivity).values({ workspaceId: ctx.workspace.id, leadId: from.id, type: 'status', body: 'Restored after being deleted', createdBy: ctx.user.id });
    }
    await tx.delete(deletedDeal).where(eq(deletedDeal.id, id));
  });
  return true;
}

export async function dealRoutes(app: FastifyInstance) {
  app.get('/api/pipelines', async (request) => {
    const ctx = await requireMember(request);
    // Stage names are what a lead's page and board show, so everyone who sees leads reads them.
    if (!ctx.permissions.has('leads.view')) assertCan(ctx, 'deals.view');
    return { pipelines: await loadPipelines(ctx.workspace.id), lostReasons: await reasonsFor(ctx.workspace.id, 'lost') };
  });

  /** All deals of one pipeline for the board and list, with what the cards show. */
  app.get('/api/deals', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'deals.view');
    const q = dealQuery.parse(request.query);
    const pipelines = await loadPipelines(ctx.workspace.id);
    const current = pipelines.find((p) => p.id === q.pipelineId) ?? pipelines[0];
    if (!current) return { pipeline: null, pipelines: [], deals: [] };
    const deals = await db
      .select({
        id: deal.id,
        number: deal.number,
        name: deal.name,
        custom: deal.custom,
        stageId: deal.stageId,
        value: deal.value,
        expectedCloseDate: deal.expectedCloseDate,
        stageChangedAt: deal.stageChangedAt,
        closedAt: deal.closedAt,
        updatedAt: deal.updatedAt,
        lostReason: deal.lostReason,
        lostTo: deal.lostTo,
        revisitOn: deal.revisitOn,
        createdAt: deal.createdAt,
        ownerId: deal.ownerId,
        branchId: deal.branchId,
        ownerName: user.name,
        /** The stage it is waiting for approval to enter. */
        waitingFor: sql<string | null>`(select st.name from deal_approval a join pipeline_stage st on st.id = a.stage_id where a.deal_id = ${deal.id} and a.status = 'pending' limit 1)`,
        phone: lead.phone,
        leadId: deal.leadId,
        clientName: lead.name,
        city: lead.city,
        locality: lead.locality,
        source: lead.source,
        service: lead.service,
        configuration: lead.configuration,
        propertyType: lead.propertyType,
        carpetArea: lead.carpetArea,
        // The next thing planned: the earliest open task or upcoming site visit.
        nextTaskAt: sql<string | null>`(select min(t.due_at) from task t where t.status = 'open' and (t.deal_id = ${deal.id} or (${deal.leadId} is not null and t.lead_id = ${deal.leadId})))`,
        nextVisitAt: sql<string | null>`(select min(v.scheduled_at) from site_visit v where v.status = 'scheduled' and v.scheduled_at > ${sqlNow()} and (v.deal_id = ${deal.id} or (${deal.leadId} is not null and v.lead_id = ${deal.leadId})))`,
        // Card details, as on Trello and Pipedrive cards: task progress and a cover photo from the latest site visit.
        tasksTotal: sql<number>`(select count(*)::int from task t where t.deal_id = ${deal.id} or (${deal.leadId} is not null and t.lead_id = ${deal.leadId}))`,
        tasksDone: sql<number>`(select count(*)::int from task t where t.status = 'done' and (t.deal_id = ${deal.id} or (${deal.leadId} is not null and t.lead_id = ${deal.leadId})))`,
        coverId: sql<string | null>`(select m.id from site_media m join site_visit v on v.id = m.visit_id where m.kind = 'photo' and (v.deal_id = ${deal.id} or (${deal.leadId} is not null and v.lead_id = ${deal.leadId})) order by m.created_at desc limit 1)`,
      })
      .from(deal)
      .leftJoin(user, eq(user.id, deal.ownerId))
      .leftJoin(lead, eq(lead.id, deal.leadId))
      .where(dealWhere(ctx, current.id, q))
      .orderBy(desc(deal.stageChangedAt));
    return { pipeline: current, pipelines: pipelines.map((p) => ({ id: p.id, name: p.name })), deals };
  });

  /** Sales forecast: open deals by expected booking month (value and weighted), and bookings by month. */
  app.get('/api/deals/forecast', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'deals.view');
    const q = dealQuery.parse(request.query);
    const pipelines = await loadPipelines(ctx.workspace.id);
    const current = pipelines.find((p) => p.id === q.pipelineId) ?? pipelines[0];
    if (!current) return { open: [], booked: [] };
    const open = await db
      .select({
        id: deal.id,
        number: deal.number,
        name: deal.name,
        value: deal.value,
        expectedCloseDate: deal.expectedCloseDate,
        probability: pipelineStage.probability,
        stageName: pipelineStage.name,
        ownerId: deal.ownerId,
        branchId: deal.branchId,
        ownerName: user.name,
      })
      .from(deal)
      .innerJoin(pipelineStage, eq(pipelineStage.id, deal.stageId))
      .leftJoin(user, eq(user.id, deal.ownerId))
      .leftJoin(lead, eq(lead.id, deal.leadId))
      .where(and(dealWhere(ctx, current.id, { ...q, closed: 'none' }), eq(pipelineStage.kind, 'open')));
    // Bookings in the last 6 months, grouped by India month.
    const booked = await db
      .select({
        month: sql<string>`to_char(${deal.closedAt} at time zone 'Asia/Kolkata', 'YYYY-MM')`,
        count: sql<number>`count(*)::int`,
        value: sql<number>`coalesce(sum(${deal.value}), 0)::bigint`,
      })
      .from(deal)
      .innerJoin(pipelineStage, eq(pipelineStage.id, deal.stageId))
      .leftJoin(lead, eq(lead.id, deal.leadId))
      .where(
        and(
          dealWhere(ctx, current.id, { ...q, closed: 'all' }),
          eq(pipelineStage.kind, 'won'),
          sql`${deal.closedAt} > date_trunc('month', ${sqlNow()} at time zone 'Asia/Kolkata') - interval '5 months'`,
        ),
      )
      .groupBy(sql`1`);
    return { open, booked: booked.map((b) => ({ ...b, value: Number(b.value) })) };
  });

  const stageList = z
    .array(
      z.object({
        id: z.uuid().optional(),
        name: z.string().trim().min(1, 'Every stage needs a name.').max(60),
        probability: z.number().int().min(0).max(100),
        kind: z.enum(['open', 'won', 'lost']),
        rottingDays: z.number().int().min(1).max(365).nullish(),
        requiredFields: z.array(z.string().max(80)).max(40).optional(),
        approverIds: z.array(z.string().max(80)).max(20).optional(),
      }),
    )
    .min(3)
    .max(20)
    .refine((l) => l.filter((s) => s.kind === 'won').length === 1 && l.filter((s) => s.kind === 'lost').length === 1, 'Keep exactly one booked stage and one lost stage.')
    .refine((l) => l.some((s) => s.kind === 'open'), 'Add at least one stage.');

  /** A new pipeline, with the stages someone typed; without any (setup files, tests) it takes the usual ones. */
  app.post('/api/pipelines', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const { name, probabilityEnabled, stages } = z.object({ name: z.string().trim().min(1, 'Name the pipeline.').max(80), probabilityEnabled: z.boolean().optional(), stages: stageList.optional() }).parse(request.body);
    for (const uid of new Set((stages ?? []).flatMap((s) => (s.approverIds ?? []).filter((x) => x !== MANAGER)))) await assertActiveMember(ctx, uid, 'Choose approvers who are active users in your organization.');
    await ensurePipelines(ctx.workspace.id);
    const [max] = await db.select({ v: sql<number>`coalesce(max(${pipeline.position}), -1)::int` }).from(pipeline).where(eq(pipeline.workspaceId, ctx.workspace.id));
    const from: Readonly<z.infer<typeof stageList>> = stages ?? (startingPipelines(ctx.workspace.firmType)[0]?.stages ?? defaultStages);
    const p = await db.transaction(async (tx) => {
      const [made] = await tx.insert(pipeline).values({ workspaceId: ctx.workspace.id, name, position: (max?.v ?? -1) + 1, ...(probabilityEnabled === undefined ? {} : { probabilityEnabled }) }).returning();
      await tx.insert(pipelineStage).values(from.map((st, position) => ({
        pipelineId: made!.id,
        position,
        name: st.name,
        kind: st.kind,
        probability: st.kind === 'won' ? 100 : st.kind === 'lost' ? 0 : st.probability,
        rottingDays: st.kind === 'open' ? (st.rottingDays ?? null) : null,
        requiredFields: st.requiredFields ?? [],
        approverIds: st.approverIds ?? [],
      })));
      return made!;
    });
    return reply.code(201).send({ pipeline: p });
  });

  /** Rename a pipeline and edit its stages: names, order, win chance; add and remove (only empty stages). */
  /** What is in each stage: asked before one is removed, so nothing in it is lost. */
  const stageUse = async (workspaceId: string, pipelineId: string) =>
    (
      await db.execute(sql`
        select s.id, s.name,
          (select count(*)::int from deal d where d.stage_id = s.id and d.archived_at is null) as leads,
          (select count(*)::int from deal d where d.stage_id = s.id and d.archived_at is not null) as aside,
          (select count(*)::int from automation a where a.workspace_id = ${workspaceId} and a.trigger->>'stageId' = s.id::text) as automations
        from pipeline_stage s join pipeline p on p.id = s.pipeline_id
        where p.id = ${pipelineId} and p.workspace_id = ${workspaceId}`)
    ).rows as Array<{ id: string; name: string; leads: number; aside: number; automations: number }>;

  app.get<{ Params: { id: string } }>('/api/pipelines/:id/use', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const id = z.uuid().parse(request.params.id);
    const [early] = await db.select({ c: count() }).from(lead).where(and(eq(lead.workspaceId, ctx.workspace.id), eq(lead.pipelineId, id), sql`${lead.status} <> 'converted'`));
    return { stages: await stageUse(ctx.workspace.id, id), early: early?.c ?? 0 };
  });

  app.put<{ Params: { id: string } }>('/api/pipelines/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const body = z
      .object({
        name: z.string().trim().min(1, 'Name the pipeline.').max(80),
        probabilityEnabled: z.boolean().optional(),
        stages: stageList,
        /** Where the leads of a removed stage go: the place in `stages` of an open one. */
        moves: z.array(z.object({ from: z.uuid(), to: z.number().int().min(0) })).max(20).default([]),
      })
      .parse(request.body);
    const pipelines = await loadPipelines(ctx.workspace.id);
    const current = pipelines.find((p) => p.id === request.params.id);
    if (!current) throw notFound('Pipeline');
    const kinds = body.stages.map((s) => s.kind);
    if (kinds.filter((k) => k === 'won').length !== 1 || kinds.filter((k) => k === 'lost').length !== 1)
      throw badRequest('Keep exactly one booked stage and one lost stage.');
    if (!kinds.includes('open')) throw badRequest('Add at least one open stage.');
    const keep = new Set(body.stages.map((s) => s.id).filter(Boolean));
    for (const st of body.stages) if (st.id && !current.stages.some((c) => c.id === st.id)) throw badRequest('That stage does not belong to this pipeline.');
    for (const uid of new Set(body.stages.flatMap((s) => (s.approverIds ?? []).filter((x) => x !== MANAGER)))) await assertActiveMember(ctx, uid, 'Choose approvers who are active users in your organization.');
    const removed = current.stages.filter((s) => !keep.has(s.id));
    const use = removed.length ? await stageUse(ctx.workspace.id, current.id) : [];
    const moves = removed.flatMap((from) => {
      const u = use.find((x) => x.id === from.id);
      const to = body.moves.find((m) => m.from === from.id)?.to;
      if (to !== undefined && body.stages[to]?.kind === 'open') return [{ from, to }];
      const n = (u?.leads ?? 0) + (u?.aside ?? 0);
      if (n || u?.automations) throw badRequest(`${n ? `${n} lead${n === 1 ? ' is' : 's are'} in` : 'An automation uses'} "${from.name}". Choose the stage to use instead.`);
      return [];
    });
    await db.transaction(async (tx) => {
      await tx.update(pipeline).set({ name: body.name, ...(body.probabilityEnabled === undefined ? {} : { probabilityEnabled: body.probabilityEnabled }) }).where(eq(pipeline.id, current.id));
      const ids: string[] = [];
      for (const [position, st] of body.stages.entries()) {
        const values = { name: st.name, probability: st.kind === 'won' ? 100 : st.kind === 'lost' ? 0 : st.probability, kind: st.kind, position, rottingDays: st.kind === 'open' ? (st.rottingDays ?? null) : null, requiredFields: st.requiredFields ?? [], approverIds: st.approverIds ?? current.stages.find((c) => c.id === st.id)?.approverIds ?? [] };
        if (st.id) await tx.update(pipelineStage).set(values).where(eq(pipelineStage.id, st.id));
        const [made] = st.id ? [{ id: st.id }] : await tx.insert(pipelineStage).values({ ...values, pipelineId: current.id }).returning({ id: pipelineStage.id });
        ids.push(made!.id);
      }
      // The leads of a removed stage, its automations and its approvals go on with the stage chosen for them.
      for (const { from, to } of moves) {
        const id = ids[to]!;
        const went = await tx.update(deal).set({ stageId: id, stageChangedAt: now() }).where(and(eq(deal.workspaceId, ctx.workspace.id), eq(deal.stageId, from.id))).returning({ id: deal.id });
        const note = `Moved from ${from.name} to ${body.stages[to]!.name} (${from.name} was removed)`;
        for (let i = 0; i < went.length; i += 500) await tx.insert(dealActivity).values(went.slice(i, i + 500).map((d) => ({ workspaceId: ctx.workspace.id, dealId: d.id, type: 'stage' as const, body: note, createdBy: ctx.user.id })));
        await tx.execute(sql`update automation set trigger = jsonb_set(trigger, '{stageId}', to_jsonb(${id}::text)) where workspace_id = ${ctx.workspace.id} and trigger->>'stageId' = ${from.id}`);
        await tx.execute(sql`update deal_approval set stage_id = ${id}, change = case when change ? 'stageId' then jsonb_set(change, '{stageId}', to_jsonb(${id}::text)) else change end where stage_id = ${from.id}`);
      }
      for (const st of removed) await tx.delete(pipelineStage).where(eq(pipelineStage.id, st.id));
    });
    return { pipelines: await loadPipelines(ctx.workspace.id) };
  });

  /** Pipedrive's "Duplicate pipeline": the same stages, win chances and rotting days under "<name> (copy)". */
  app.post<{ Params: { id: string } }>('/api/pipelines/:id/duplicate', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const current = (await loadPipelines(ctx.workspace.id)).find((p) => p.id === request.params.id);
    if (!current) throw notFound('Pipeline');
    const [max] = await db.select({ v: sql<number>`coalesce(max(${pipeline.position}), -1)::int` }).from(pipeline).where(eq(pipeline.workspaceId, ctx.workspace.id));
    const created = await db.transaction(async (tx) => {
      const [p] = await tx.insert(pipeline).values({ workspaceId: ctx.workspace.id, name: `${current.name} (copy)`.slice(0, 80), position: (max?.v ?? -1) + 1, probabilityEnabled: current.probabilityEnabled }).returning();
      await tx.insert(pipelineStage).values(current.stages.map((st, position) => ({ pipelineId: p!.id, name: st.name, probability: st.probability, kind: st.kind, rottingDays: st.rottingDays, requiredFields: st.requiredFields, approverIds: st.approverIds, position })));
      return p!;
    });
    return reply.code(201).send({ pipeline: created });
  });

  /** Deletes a pipeline; its leads go to the one named in `to`. Never the last one. */
  app.delete<{ Params: { id: string } }>('/api/pipelines/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const all = await loadPipelines(ctx.workspace.id);
    const current = all.find((p) => p.id === request.params.id);
    if (!current) throw notFound('Pipeline');
    if (all.length === 1) throw badRequest('An organization needs at least one pipeline.');
    const [used] = await db.select({ c: count() }).from(deal).innerJoin(pipelineStage, eq(pipelineStage.id, deal.stageId)).where(eq(pipelineStage.pipelineId, current.id));
    const to = z.object({ to: z.uuid().optional() }).parse(request.query).to;
    const next = to ? all.find((p) => p.id === to && p.id !== current.id) : undefined;
    if (to && !next) throw badRequest('Choose another pipeline.');
    if ((used?.c ?? 0) > 0 && !next) throw badRequest(`Move its ${used!.c} lead${used!.c === 1 ? '' : 's'} to another pipeline before deleting it.`);
    await db.transaction(async (tx) => {
      if (next) {
        for (const from of current.stages) {
          // The stage of the same name, else the first one there; booked stays booked and lost stays lost.
          const same = next.stages.filter((x) => x.kind === from.kind);
          const at = same.find((x) => x.name.toLowerCase() === from.name.toLowerCase()) ?? same[0]!;
          const went = await tx.update(deal).set({ pipelineId: next.id, stageId: at.id }).where(and(eq(deal.workspaceId, ctx.workspace.id), eq(deal.stageId, from.id))).returning({ id: deal.id });
          const note = from.name.toLowerCase() === at.name.toLowerCase() ? `Moved to the ${next.name} pipeline (${current.name} was deleted)` : `Moved from ${from.name} to ${at.name} (${next.name} pipeline, ${current.name} was deleted)`;
          for (let i = 0; i < went.length; i += 500) await tx.insert(dealActivity).values(went.slice(i, i + 500).map((d) => ({ workspaceId: ctx.workspace.id, dealId: d.id, type: 'stage' as const, body: note, createdBy: ctx.user.id })));
          await tx.execute(sql`update automation set trigger = jsonb_set(trigger, '{stageId}', to_jsonb(${at.id}::text)) where workspace_id = ${ctx.workspace.id} and trigger->>'stageId' = ${from.id}`);
          await tx.execute(sql`update deal_approval set stage_id = ${at.id}, change = case when change ? 'stageId' then jsonb_set(change, '{stageId}', to_jsonb(${at.id}::text)) else change end where stage_id = ${from.id}`);
        }
        await tx.update(lead).set({ pipelineId: next.id }).where(and(eq(lead.workspaceId, ctx.workspace.id), eq(lead.pipelineId, current.id)));
      }
      await tx.delete(pipelineStage).where(eq(pipelineStage.pipelineId, current.id));
      await tx.delete(pipeline).where(eq(pipeline.id, current.id));
    });
    return reply.code(204).send();
  });

  app.post('/api/deals', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'deals.create');
    const custom = await cleanCustom(ctx.workspace.id, 'deal', customBody.parse((request.body as { custom?: unknown } | null)?.custom), null);
    const body = z
      .object(dealFields)
      .omit({ lostReason: true, advanceAmount: true, bookedOn: true })
      .extend({
        leadId: z.uuid().optional(),
        // A deal always has a client: an existing lead, or a new one created here.
        contact: z
          .object({
            name: z.string().trim().min(1, 'Enter the client’s name.').max(120),
            phone: z.string().trim().nullish(),
            email: z.string().trim().toLowerCase().nullish().transform((v) => v || null).pipe(z.email('Enter a valid email address.').nullable()),
            source: z.enum(leadOptionKeys.source),
          })
          .refine((v) => v.phone || v.email, { path: ['phone'], message: 'Enter the client’s phone number or e-mail.' })
          .optional(),
      })
      .refine((v) => v.leadId || v.contact, { message: 'Choose a lead or add the client’s name and phone.', path: ['contact'] })
      .parse(request.body);
    if (body.ownerId) await assertActiveMember(ctx, body.ownerId);
    const { contact, ...rest } = body;
    let leadId = rest.leadId ?? null;
    if (leadId) {
      const [l] = await db.select().from(lead).where(and(eq(lead.id, leadId), eq(lead.workspaceId, ctx.workspace.id)));
      if (!l || !canSeeRecord(ctx, l)) throw badRequest('That lead does not exist.');
    } else if (contact) {
      const phone = contact.phone ? normalizePhone(contact.phone) : null;
      if (contact.phone && !phone) throw new HttpError(400, 'invalid_input', 'Enter a valid phone number.');
      leadId = await createLeadForDeal(ctx, { name: contact.name, phone, email: contact.email ?? null, source: contact.source, ownerId: rest.ownerId === undefined ? ctx.user.id : rest.ownerId ?? null });
    }
    const created = await createDeal(ctx, { ...rest, leadId, custom }, 'Lead added');
    if (leadId) await markConverted(ctx, leadId, created);
    return reply.code(201).send({ deal: created });
  });

  /**
   * Moves a lead into a pipeline stage. Fields the stage requires are asked for like any other move; a stage that needs
   * approval gets the request, with the lead waiting in the first stage this person can put it in.
   */
  app.post<{ Params: { id: string } }>('/api/leads/:id/convert', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'deals.create');
    assertCan(ctx, 'leads.edit');
    const leadId = z.uuid().safeParse(request.params.id);
    if (!leadId.success) throw notFound('Lead');
    const [source] = await db.select().from(lead).where(and(eq(lead.id, leadId.data), eq(lead.workspaceId, ctx.workspace.id)));
    if (!source || !(await mayOpen(ctx, 'lead', source))) throw notFound('Lead');

    const body = z
      .object({ stageId: z.uuid().optional(), value: dealFields.value, expectedCloseDate: dealFields.expectedCloseDate, name: dealFields.name.optional(), ownerId: dealFields.ownerId, notes: z.string().trim().max(4000).nullish() })
      .parse(request.body ?? {});
    const customIn = customBody.parse((request.body as { custom?: unknown } | null)?.custom);
    const custom = customIn === undefined ? undefined : await cleanCustom(ctx.workspace.id, 'deal', customIn, null);
    if (body.ownerId) await assertActiveMember(ctx, body.ownerId);
    const [aside] = await db.select().from(deal).where(eq(deal.leadId, source.id));
    const target = body.stageId ? await stageIn(ctx, body.stageId) : null;
    if (target && target.kind !== 'open') throw badRequest('Choose an open stage.');
    if (target && (!aside || isSetAside(aside, source))) {
      await assertStageFields(ctx, target, { value: body.value ?? aside?.value, expectedCloseDate: body.expectedCloseDate ?? aside?.expectedCloseDate, ownerId: body.ownerId ?? source.ownerId, notes: body.notes ?? aside?.notes }, custom ?? aside?.custom ?? {});
    }
    let first = target;
    if (target && !mayEnter(ctx, target, source.ownerId)) {
      const stages = (await loadPipelines(ctx.workspace.id)).find((p) => p.id === target.pipelineId)!.stages;
      first = stages.find((x) => x.kind === 'open' && mayEnter(ctx, x, source.ownerId)) ?? null;
      if (!first) throw badRequest(`Moving into ${target.name} needs approval from ${(await approversOf(ctx, target, ctx.user.id)).map((p) => p.name).join(', ') || 'an owner'}.`);
    }
    const res = await convertLead(ctx, source, { ...body, stageId: first?.id, custom });
    if (res.existing) return res;
    // Brought back into another stage than it left, or on to the one that asks for approval.
    if (target && res.deal.stageId !== target.id) {
      const moved = await patchDeal(ctx, res.deal.id, { stageId: target.id });
      return reply.code(moved.held ? 202 : 201).send({ deal: moved.deal, existing: false, held: moved.held });
    }
    return reply.code(201).send({ deal: res.deal, existing: false, held: null });
  });

  /** Fields the firm requires before a lead enters this stage (Pipedrive, Salesforce). */
  const assertStageFields = async (ctx: WorkspaceContext, to: typeof pipelineStage.$inferSelect, has: Record<string, unknown>, custom: Record<string, unknown>) => {
    if (!to.requiredFields.length) return;
    const builtIn: Record<string, string> = { value: 'Value', expectedCloseDate: 'Expected booking date', ownerId: 'Owner', notes: 'Notes' };
    const fields = await fieldsFor(ctx.workspace.id, 'deal');
    const empty = (v: unknown) => v == null || v === '' || (Array.isArray(v) && !v.length);
    const missing = to.requiredFields.map((k) => (k in builtIn ? (empty(has[k]) ? builtIn[k] : null) : empty(custom[k]) ? fields.find((x) => x.key === k)?.label : null)).filter((x): x is string => Boolean(x));
    if (missing.length) throw new HttpError(400, 'stage_requirements', `Fill in ${missing.join(', ')} to move to ${to.name}.`);
  };

  /** The client's payments on this job, one line each, also when the money was split over several invoices. */
  const paymentsOn = async (dealId: string) => {
    const { rows } = await db.execute(sql`
      select min(r.id::text) as id, r.src, r.number, r.mode, r.reference, min(r.created_at) as at, sum(r.amount + r.refunded)::float as amount,
        (select u.name from "user" u where u.id = min(coalesce(pp.created_by, ip.created_by, ca.created_by))) as by
      from client_receipt r
        left join project p on p.id = r.project_id left join invoice i on i.id = r.invoice_id
        left join project_payment pp on r.src = 'p' and pp.id = r.id left join invoice_payment ip on r.src = 'i' and ip.id = r.id left join customer_advance ca on r.src = 'a' and ca.id = r.id
      where p.deal_id = ${dealId} or i.deal_id = ${dealId}
      group by r.src, r.number, coalesce(r.number::text, r.id::text), r.mode, r.reference`);
    return (rows as Array<{ id: string; src: string; number: number | null; mode: string; reference: string | null; at: string | Date; amount: number; by: string | null }>).map((r) => ({
      id: `payment-${r.id}`,
      type: 'note' as const,
      body: `Payment received ₹${Number(r.amount).toLocaleString('en-IN')} (${r.mode.replaceAll('_', ' ').toUpperCase()}${r.reference ? `, ${r.reference}` : ''})`,
      createdAt: new Date(r.at),
      authorName: r.by,
      asLead: false,
    }));
  };

  app.get<{ Params: { id: string } }>('/api/deals/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'deals.view');
    const row = await loadDeal(ctx, request.params.id);
    const [[owner], [linked], activities, pipelines] = await Promise.all([
      row.ownerId ? db.select({ name: user.name }).from(user).where(eq(user.id, row.ownerId)) : Promise.resolve([]),
      row.leadId
        ? db
            .select({
              id: lead.id,
              number: lead.number,
              name: lead.name,
              phone: lead.phone,
              // The client's contact record, linked from the deal's sidebar.
              contactId: lead.contactId,
              email: lead.email,
              city: lead.city,
              locality: lead.locality,
              service: lead.service,
              propertyType: lead.propertyType,
              configuration: lead.configuration,
              carpetArea: lead.carpetArea,
              budget: lead.budget,
              possessionDate: lead.possessionDate,
              requirements: lead.requirements,
              source: lead.source,
            })
            .from(lead)
            .where(eq(lead.id, row.leadId))
        : Promise.resolve([]),
      db
        .select({ id: dealActivity.id, type: dealActivity.type, body: dealActivity.body, createdAt: dealActivity.createdAt, authorName: user.name })
        .from(dealActivity)
        .leftJoin(user, eq(user.id, dealActivity.createdBy))
        .where(eq(dealActivity.dealId, row.id))
        .orderBy(desc(dealActivity.createdAt))
        .limit(200),
      loadPipelines(ctx.workspace.id),
    ]);
    // The deal's history continues the lead's (spec: activity merges the lead's history, marked as lead).
    const leadHistory = row.leadId
      ? (
          await db
            .select({ id: leadActivity.id, type: leadActivity.type, body: leadActivity.body, outcome: leadActivity.outcome, createdAt: leadActivity.createdAt, authorName: user.name })
            .from(leadActivity)
            .leftJoin(user, eq(user.id, leadActivity.createdBy))
            .where(eq(leadActivity.leadId, row.leadId))
            .orderBy(desc(leadActivity.createdAt))
            .limit(200)
        )
          // A document's news is written on the lead and on the deal; show it once.
          .filter((a) => !activities.some((d) => d.body === a.body && Math.abs(d.createdAt.getTime() - a.createdAt.getTime()) < 10_000))
          .map((a) => ({ ...a, asLead: true }))
      : [];
    // The first stage it was put in: where its oldest move started, else where it is.
    const stageName = pipelines.flatMap((p) => p.stages).find((x) => x.id === row.stageId)?.name;
    const started = activities.map((a) => /^Moved from (.+?) to /.exec(a.body)?.[1]).filter(Boolean).pop() ?? stageName;
    for (const a of [...leadHistory, ...activities]) a.body = plainMove(a.body, started);
    const [followUp] = await followUpTask(row.id);
    // Payments come from the one source of receipts, wherever they were recorded, so the history adds up to what was received.
    const seesMoney = ctx.permissions.has('costs.view') || ctx.permissions.has('invoices.view');
    const paid = seesMoney ? await paymentsOn(row.id) : [];
    const said = seesMoney ? activities.filter((a) => !(a.type === 'note' && a.body.startsWith('Payment received ₹'))) : activities;
    const merged = [...said.map((a) => ({ ...a, asLead: false })), ...paid, ...leadHistory].sort((a, z) => +new Date(z.createdAt) - +new Date(a.createdAt));
    // Quoted, billed, received and due for the deal, from the one source of figures.
    const all = (await dealFigures([row.id])).get(row.id) ?? null;
    // Someone who does not see money sees neither the payments nor what they add up to.
    const figures = all && !seesMoney ? { ...all, billed: 0, received: 0, refunded: 0, due: 0, balance: null } : all;
    const [waiting] = await db
      .select({ id: dealApproval.id, stageId: dealApproval.stageId, createdAt: dealApproval.createdAt, requestedBy: dealApproval.requestedBy, byName: user.name })
      .from(dealApproval)
      .leftJoin(user, eq(user.id, dealApproval.requestedBy))
      .where(and(eq(dealApproval.dealId, row.id), eq(dealApproval.status, 'pending')));
    const toStage = waiting ? await stageIn(ctx, waiting.stageId) : null;
    const approval = waiting && toStage ? { stageName: toStage.name, byName: waiting.byName, at: waiting.createdAt, canDecide: mayEnter(ctx, toStage, waiting.requestedBy), mine: waiting.requestedBy === ctx.user.id, approvers: (await approversOf(ctx, toStage, waiting.requestedBy)).map((p) => p.name) } : null;
    return { approval, leadOpen: Boolean(row.leadId && ctx.permissions.has('leads.view') && (await db.select({ ownerId: lead.ownerId, createdBy: lead.createdBy }).from(lead).where(eq(lead.id, row.leadId))).some((l) => canSeeRecord(ctx, l))), followUp: followUp ?? null, deal: { ...row, ownerName: owner?.name ?? null }, lead: linked ?? null, activities: merged, pipeline: pipelines.find((p) => p.id === row.pipelineId), figures };
  });

  /** Edits a deal. A move into a stage that needs approval is kept back until an approver says yes. */
  const patchDeal = async (ctx: WorkspaceContext, id: string, raw: unknown, approved = false) => {
    const current = await loadDeal(ctx, id);
    const customIn = customBody.parse((raw as { custom?: unknown } | null)?.custom);
    const customNext = customIn === undefined ? null : await cleanCustom(ctx.workspace.id, 'deal', customIn, current.custom);
    if (customNext) await db.update(deal).set({ custom: customNext }).where(eq(deal.id, current.id));
    // lostComment: Pipedrive's "Comments (optional)" in Mark as lost, saved as a note on the deal.
    const { reopen, lostComment, startProject: start, ...body } = z.object({ ...dealFields, startProject: startBody.nullish(), reopen: z.boolean().optional(), lostComment: z.string().trim().max(4000).optional() }).partial().parse(raw);
    if (body.ownerId) await assertActiveMember(ctx, body.ownerId);
    // Someone else approving the booking does not need this permission; the person who asked had it.
    if (start && !approved) assertCan(ctx, 'projects.create');

    // The advance can be corrected after booking, but never be more than the deal value.
    const nextValue = body.value !== undefined ? body.value : current.value;
    const nextAdvance = body.advanceAmount !== undefined ? body.advanceAmount : current.advanceAmount;
    if (nextAdvance != null && nextValue != null && nextAdvance > contractFromLead(ctx.workspace, nextValue)) {
      throw badRequest(`The value cannot be less than the advance (₹${nextAdvance.toLocaleString('en-IN')}).`);
    }
    if (nextAdvance != null && nextValue == null && current.advanceAmount != null) throw badRequest('A booked lead needs a value.');

    const changes: Array<typeof dealActivity.$inferInsert> = [];
    const base = { workspaceId: ctx.workspace.id, dealId: current.id, createdBy: ctx.user.id };
    if (body.advanceAmount !== undefined && body.advanceAmount !== current.advanceAmount && !body.stageId) {
      changes.push({ ...base, type: 'value', body: `Advance changed from ${inr(current.advanceAmount)} to ${inr(body.advanceAmount ?? null)}` });
    }
    const patch: Partial<typeof deal.$inferInsert> = { ...body };

    if (body.stageId && body.stageId !== current.stageId) {
      const [to, from] = await Promise.all([stageIn(ctx, body.stageId), stageIn(ctx, current.stageId)]);
      if (to.kind === 'lost' && !(body.lostReason ?? current.lostReason)) throw badRequest('Choose why the lead was lost.');
      await assertStageFields(ctx, to, { value: nextValue, expectedCloseDate: body.expectedCloseDate !== undefined ? body.expectedCloseDate : current.expectedCloseDate, ownerId: body.ownerId !== undefined ? body.ownerId : current.ownerId, notes: body.notes !== undefined ? body.notes : current.notes }, customNext ?? current.custom ?? {});
      // Reopening a booked deal takes it out of won totals, so it must be confirmed (Salesforce and HubSpot warn too).
      if (from.kind === 'won' && to.kind !== 'won') {
        if (!reopen) throw badRequest('This lead is booked. Confirm that you want to reopen it.');
        patch.bookedOn = null;
      }
      if (to.kind === 'won') {
        const value = body.value !== undefined ? body.value : current.value;
        if (!value) throw badRequest('Enter the value to mark it booked.');
        if (body.advanceAmount == null && current.advanceAmount == null) throw badRequest('Enter the advance received.');
        if ((body.advanceAmount ?? current.advanceAmount ?? 0) > contractFromLead(ctx.workspace, value)) throw badRequest('The advance cannot be more than the value.');
        patch.bookedOn = body.bookedOn ?? current.bookedOn ?? now().toISOString().slice(0, 10);
      }
      patch.pipelineId = to.pipelineId;
      patch.stageChangedAt = now();
      patch.closedAt = to.kind === 'open' ? null : now();
      if (to.kind !== 'lost') {
        patch.lostReason = null;
        patch.lostTo = null;
        patch.revisitOn = null;
      }
      const reasonKey = body.lostReason ?? current.lostReason;
      if (to.kind === 'lost' && !(await reasonsFor(ctx.workspace.id, 'lost')).some((r) => r.key === reasonKey)) throw badRequest('Choose one of your organization’s reasons.');
      if (!mayEnter(ctx, to, current.ownerId)) {
        const people = await approversOf(ctx, to, ctx.user.id);
        await db.transaction(async (tx) => {
          await tx.update(dealApproval).set({ status: 'cancelled', decidedAt: now() }).where(and(eq(dealApproval.dealId, current.id), eq(dealApproval.status, 'pending')));
          await tx.insert(dealApproval).values({ workspaceId: ctx.workspace.id, dealId: current.id, stageId: to.id, change: raw as Record<string, unknown>, requestedBy: ctx.user.id });
          await tx.insert(dealActivity).values({ ...base, type: 'note', body: `Asked for approval to move to ${to.name}` });
        });
        await notify(people.map((p) => p.id), { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'assigned', action: `asks you to approve moving ${current.name} to ${to.name}`, recordType: 'deal', recordLabel: current.name, link: `/app/pipeline/${current.id}` });
        return { deal: current, held: `Sent to ${people.map((p) => p.name).join(', ') || 'an owner'} for approval. The lead moves to ${to.name} once approved.` };
      }
      const lostTo = body.lostTo ?? current.lostTo;
      const reason = to.kind === 'lost' ? `${await reasonLabel(ctx.workspace.id, 'lost', reasonKey)}${lostTo ? `, went with ${lostTo}` : ''}` : null;
      const paid = body.advanceAmount ?? current.advanceAmount;
      // Another pipeline can have a stage of the same name, so it is named when it changes.
      const elsewhere = to.pipelineId !== from.pipelineId ? (await loadPipelines(ctx.workspace.id)).find((p) => p.id === to.pipelineId)?.name : undefined;
      const booking = to.kind === 'won' && paid ? `, advance ${inr(paid)}` : '';
      changes.push({ ...base, type: 'stage', body: elsewhere && from.name === to.name ? `Moved to the ${elsewhere} pipeline` : `Moved from ${from.name} to ${to.name}${reason ? ` (${reason})` : elsewhere ? ` (${elsewhere} pipeline)` : ''}${booking}` });
      if (to.kind === 'lost' && lostComment) changes.push({ ...base, type: 'note', body: lostComment });
    }
    if (body.value !== undefined && body.value !== current.value) {
      changes.push({ ...base, type: 'value', body: current.value == null ? `Value set to ${inr(body.value ?? null)}` : `Value changed from ${inr(current.value)} to ${inr(body.value ?? null)}` });
    }
    if (body.ownerId !== undefined && body.ownerId !== current.ownerId) {
      const [o] = body.ownerId ? await db.select({ name: user.name }).from(user).where(eq(user.id, body.ownerId)) : [];
      changes.push({ ...base, type: 'owner', body: o ? `Assigned to ${o.name}` : 'Unassigned' });
    }
    // Moved while set aside (a quotation booked after the lead went back, say): it returns to the pipeline.
    const [its] = current.archivedAt && current.leadId && patch.pipelineId ? await db.select({ status: lead.status }).from(lead).where(eq(lead.id, current.leadId)) : [];
    const returns = isSetAside(current, its);
    if (returns) patch.archivedAt = null;
    const updated = await db.transaction(async (tx) => {
      const [row] = await tx.update(deal).set(patch).where(eq(deal.id, current.id)).returning();
      // Moved another way: an earlier request no longer stands.
      if (patch.pipelineId) await tx.update(dealApproval).set({ status: 'cancelled', decidedAt: now() }).where(and(eq(dealApproval.dealId, current.id), eq(dealApproval.status, 'pending')));
      if (changes.length) await tx.insert(dealActivity).values(changes);
      // One lead, one owner, whichever of its records was changed.
      if (body.ownerId !== undefined && current.leadId) await tx.update(lead).set({ ownerId: body.ownerId }).where(eq(lead.id, current.leadId));
      return row;
    });
    if (returns && updated) await markConverted(ctx, current.leadId!, updated);
    const dl = current.name;
    if (body.ownerId && body.ownerId !== current.ownerId) {
      await notify([body.ownerId], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'assigned', action: `assigned you the lead ${current.name}`, recordType: 'deal', recordLabel: dl, link: `/app/pipeline/${current.id}` });
    }
    const moved = changes.find((c) => c.type === 'stage');
    if (moved) {
      await notify([current.ownerId], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'stage', action: `moved your lead ${current.name}`, recordType: 'deal', recordLabel: dl, link: `/app/pipeline/${current.id}`, snippet: moved.body });
    }
    // Booked: the job's project starts with it. The booking stands even if that fails; the deal then offers Start project.
    let started: { id: string } | null = null;
    let projectError: string | null = null;
    if (start && patch.bookedOn && updated) {
      try {
        const made = await startProject(ctx, { ...start, dealId: current.id });
        started = { id: made.project.id };
      } catch (e) {
        if (!(e instanceof HttpError)) console.error('Project not started', current.id, e);
        projectError = e instanceof HttpError ? e.message : 'The lead is booked, but its project could not be started. Use Start project on the lead.';
      }
    }
    return { deal: updated, held: null, project: started, projectError };
  };

  app.patch<{ Params: { id: string } }>('/api/deals/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'deals.edit');
    const result = await patchDeal(ctx, request.params.id, request.body);
    return reply.code(result.held ? 202 : 200).send(result);
  });

  /** An approver lets the move happen or sends it back; the person who asked can withdraw it. */
  app.post<{ Params: { id: string } }>('/api/deals/:id/approval', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'deals.view');
    const { decision, note } = z.object({ decision: z.enum(['approve', 'reject', 'withdraw']), note: z.string().trim().max(1000).nullish() }).parse(request.body);
    const current = await loadDeal(ctx, request.params.id);
    const [a] = await db.select().from(dealApproval).where(and(eq(dealApproval.dealId, current.id), eq(dealApproval.status, 'pending')));
    if (!a) throw badRequest('This lead is not waiting for approval.');
    const stage = await stageIn(ctx, a.stageId);
    if (decision === 'withdraw' ? a.requestedBy !== ctx.user.id && !mayEnter(ctx, stage, a.requestedBy) : !mayEnter(ctx, stage, a.requestedBy)) throw forbidden(decision === 'withdraw' ? 'Only the person who asked can withdraw this.' : 'You are not an approver for this stage.');
    // Claimed first, so two approvers pressing together act once.
    const status = decision === 'approve' ? 'approved' : decision === 'reject' ? 'rejected' : 'cancelled';
    const [claimed] = await db.update(dealApproval).set({ status, note: note || null, decidedBy: ctx.user.id, decidedAt: now() }).where(and(eq(dealApproval.id, a.id), eq(dealApproval.status, 'pending'))).returning({ id: dealApproval.id });
    if (!claimed) throw badRequest('This was just answered by someone else.');
    if (decision === 'approve') {
      try {
        await patchDeal(ctx, current.id, a.change, true);
      } catch (e) {
        // The deal changed since (a missing field, say): the request stays open and the approver sees why.
        await db.update(dealApproval).set({ status: 'pending', note: null, decidedBy: null, decidedAt: null }).where(eq(dealApproval.id, a.id));
        throw e;
      }
    }
    const word = decision === 'approve' ? 'Approved the move to' : decision === 'reject' ? 'Did not approve the move to' : 'Withdrew the request to move to';
    await db.insert(dealActivity).values({ workspaceId: ctx.workspace.id, dealId: current.id, type: 'note', body: `${word} ${stage.name}${note ? `: ${note}` : ''}`, createdBy: ctx.user.id });
    if (decision !== 'withdraw') {
      await notify([a.requestedBy], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'assigned', action: `${decision === 'approve' ? 'approved' : 'did not approve'} moving ${current.name} to ${stage.name}`, recordType: 'deal', recordLabel: current.name, link: `/app/pipeline/${current.id}`, snippet: note || undefined });
    }
    return { deal: await loadDeal(ctx, current.id) };
  });

  app.delete<{ Params: { id: string } }>('/api/deals/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'deals.delete');
    const current = await loadDeal(ctx, request.params.id);
    // Keep a copy for 30 days so Restore data can bring the deal and its history back (Pipedrive).
    const history = await db.select().from(dealActivity).where(eq(dealActivity.dealId, current.id));
    await db.transaction(async (tx) => {
      await tx.insert(deletedDeal).values({ id: current.id, workspaceId: ctx.workspace.id, number: current.number, name: current.name, snapshot: { deal: current, activity: history }, deletedBy: ctx.user.id }).onConflictDoNothing();
      await tx.delete(deal).where(eq(deal.id, current.id));
      // Its lead is no longer converted to anything: back to Contacted.
      if (current.leadId) {
        const reopened = await tx.update(lead).set({ status: 'contacted' }).where(and(eq(lead.id, current.leadId), eq(lead.status, 'converted'))).returning({ id: lead.id });
        if (reopened.length) await tx.insert(leadActivity).values({ workspaceId: ctx.workspace.id, leadId: current.leadId, type: 'status', body: 'Moved to Contacted', createdBy: ctx.user.id });
      }
    });
    return reply.code(204).send();
  });

  /** Archive or unarchive deals (Pipedrive's Archive): out of the pipeline's views, kept on records and reports. */
  app.post('/api/deals/archive', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'deals.edit');
    const body = z.object({ ids: z.array(z.uuid()).min(1).max(500), archived: z.boolean() }).parse(request.body);
    for (const id of body.ids) await loadDeal(ctx, id);
    await db.update(deal).set({ archivedAt: body.archived ? now() : null }).where(and(eq(deal.workspaceId, ctx.workspace.id), inArray(deal.id, body.ids)));
    await db.insert(dealActivity).values(body.ids.map((dealId) => ({ workspaceId: ctx.workspace.id, dealId, type: 'note' as const, body: body.archived ? 'Archived' : 'Restored from the archive', createdBy: ctx.user.id })));
    return { updated: body.ids.length };
  });

  /** Restore data: deals deleted in the last 30 days, newest first. */
  app.get('/api/deals/deleted', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'deals.delete');
    const rows = await db
      .select({ id: deletedDeal.id, number: deletedDeal.number, name: deletedDeal.name, deletedAt: deletedDeal.deletedAt, deletedBy: user.name })
      .from(deletedDeal)
      .leftJoin(user, eq(user.id, deletedDeal.deletedBy))
      .where(and(eq(deletedDeal.workspaceId, ctx.workspace.id), sql`${deletedDeal.deletedAt} > ${sqlNow()} - interval '30 days'`))
      .orderBy(desc(deletedDeal.deletedAt));
    return { deals: rows };
  });

  app.post('/api/deals/restore', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'deals.delete');
    const { ids } = z.object({ ids: z.array(z.uuid()).min(1).max(200) }).parse(request.body);
    let restored = 0;
    const skipped: string[] = [];
    for (const id of ids) {
      const r = await restoreDeletedDeal(ctx, id);
      if (r === true) restored++;
      else if (r) skipped.push(r);
    }
    return { restored, skipped };
  });

  app.post<{ Params: { id: string } }>('/api/deals/:id/activities', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'deals.view');
    const current = await loadDeal(ctx, request.params.id);
    const b = z
      .object({ body: z.string().trim().max(4000).default(''), type: z.enum(['note', 'call', 'meeting', 'whatsapp', 'email']).default('note'), outcome: z.enum(leadOptionKeys.callOutcome).nullish(), subject: z.string().trim().max(200).optional(), send: z.boolean().optional(), template: z.object({ name: z.string().min(1).max(512), language: z.string().min(2).max(15), params: z.array(z.string().max(1000)).max(20).default([]) }).optional(), nextFollowUpAt: z.iso.datetime({ offset: true }).nullable().optional() })
      .refine((x) => x.body || (x.type === 'call' && x.outcome), 'Write what happened.')
      .parse(request.body);
    const outcome = b.type === 'call' && b.outcome ? labelOf(leadOptions.callOutcomes, b.outcome) : null;
    let body = [outcome, b.body].filter(Boolean).join(': ');
    if (b.type === 'email' && b.send) {
      // The deal's client: its contact's e-mail, else the lead's.
      const [c] = current.contactId ? await db.select({ email: contact.email }).from(contact).where(eq(contact.id, current.contactId)) : [];
      const [l] = !c?.email && current.leadId ? await db.select({ email: lead.email }).from(lead).where(eq(lead.id, current.leadId)) : [];
      await sendRecordEmail(ctx, c?.email ?? l?.email, b.subject || ctx.workspace.name, body);
      body = emailLog(b.subject || ctx.workspace.name, body);
    }
    if (b.type === 'whatsapp' && b.send) {
      const [c] = current.contactId ? await db.select({ phone: contact.phone }).from(contact).where(eq(contact.id, current.contactId)) : [];
      const [l] = current.leadId ? await db.select({ phone: lead.phone }).from(lead).where(eq(lead.id, current.leadId)) : [];
      const phone = l?.phone ?? c?.phone;
      if (!phone) throw badRequest('Add a phone number first.');
      await sendFromOrgNumber(ctx.workspace.id, phone, body, b.template);
    }
    const line = { workspaceId: ctx.workspace.id, body, createdBy: ctx.user.id };
    // A WhatsApp message belongs to the conversation with the person, which is kept on the lead.
    const [created] =
      b.type === 'whatsapp' && current.leadId
        ? await db.insert(leadActivity).values({ ...line, leadId: current.leadId, type: 'whatsapp', outcome: b.send ? null : 'opened' }).returning()
        : await db.insert(dealActivity).values({ ...line, dealId: current.id, type: b.type, written: b.type === 'note' }).returning();
    await db.update(deal).set({ updatedAt: now() }).where(eq(deal.id, current.id));
    if (b.nextFollowUpAt !== undefined) await setFollowUp(ctx, current, b.nextFollowUpAt ? new Date(b.nextFollowUpAt) : null);
    else if (b.type === 'call' && doneWithCall((await followUpTask(current.id))[0]?.dueAt)) await setFollowUp(ctx, current, null);
    return reply.code(201).send({ activity: created });
  });

  /** The next follow-up of a lead in the pipeline: a day and time, or none. */
  app.put<{ Params: { id: string } }>('/api/deals/:id/follow-up', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'deals.edit');
    const current = await loadDeal(ctx, request.params.id);
    const { at } = z.object({ at: z.iso.datetime({ offset: true }).nullable() }).parse(request.body);
    await setFollowUp(ctx, current, at ? new Date(at) : null);
    return { at };
  });
}
