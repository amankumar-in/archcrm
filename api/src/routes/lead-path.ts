import { and, count, desc, eq, ilike, isNull, or, sql, type SQL } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { deal, lead, pipelineStage, user } from '../db/schema/index.js';
import { requireMember, type WorkspaceContext } from '../lib/context.js';
import { dealBase, earlyLead, leadBase } from '../lib/counts.js';
import { sqlNow } from '../lib/clock.js';
import { forbidden } from '../lib/errors.js';
import { reasonsFor } from '../lib/reasons.js';
import { recordScope } from '../lib/record-access.js';
import { likeTerm, recordNumber } from '../lib/search.js';
import { labelOf, leadOptions } from '../modules/lead-options.js';
import { loadPipelines, pipelineFor } from './deals.js';

/** The stages before a firm's own pipeline, in order. A lead left in the old "Qualified" reads as Contacted. */
// The sponsor's stages before the pipeline. Someone called who has not answered is still New.
const EARLY = ['new', 'contacted'] as const;

const pad = (n: number) => String(n).padStart(4, '0');

/** One row of the path, whichever of the two tables holds it. */
export interface PathRow {
  /** The lead's id, or the deal's when it has no lead (or none this person may see). */
  id: string;
  leadId: string | null;
  dealId: string | null;
  to: string;
  ref: string;
  name: string;
  /** The job's name, when it says more than the client's. */
  job: string | null;
  /** 'new', 'attempting', 'contacted', 'not_now', 'lost', or a pipeline stage's id. */
  stage: string;
  stageName: string;
  kind: 'open' | 'won' | 'lost' | 'not_now';
  pipelineId: string | null;
  stagesId: string;
}

/** What is planned next: the follow-up, an open task or a site visit, whichever is first. */
const nextTask = sql<string | null>`(select min(t.due_at) from task t where t.status = 'open' and (t.deal_id = ${deal.id} or t.lead_id = ${lead.id}))`;
/** The follow-up of a lead in the pipeline is a task, "Call Rohan Mehta". */
const nextCall = sql<string | null>`(select min(t.due_at) from task t where t.status = 'open' and t.deal_id = ${deal.id} and (t.title ilike 'Follow up with %' or t.title = 'Call ' || coalesce(${lead.name}, ${deal.name})))`;
const nextVisit = sql<string | null>`(select min(v.scheduled_at) from site_visit v where v.status = 'scheduled' and (v.deal_id = ${deal.id} or v.lead_id = ${lead.id}))`;
const lastVisit = sql<string | null>`(select max(coalesce(v.check_out_at, v.scheduled_at)) from site_visit v where v.status = 'completed' and (v.deal_id = ${deal.id} or v.lead_id = ${lead.id}))`;
const waitingFor = sql<string | null>`(select st.name from deal_approval a join pipeline_stage st on st.id = a.stage_id where a.deal_id = ${deal.id} and a.status = 'pending' limit 1)`;

const fields = {
  leadId: lead.id,
  leadNumber: lead.number,
  leadName: lead.name,
  phone: lead.phone,
  email: lead.email,
  city: lead.city,
  locality: lead.locality,
  source: lead.source,
  service: lead.service,
  configuration: lead.configuration,
  propertyType: lead.propertyType,
  budget: lead.budget,
  requirements: lead.requirements,
  priority: lead.priority,
  status: lead.status,
  chosenPipeline: lead.pipelineId,
  leadOwner: lead.ownerId,
  leadBranch: lead.branchId,
  leadCustom: lead.custom,
  followUpAt: lead.nextFollowUpAt,
  reengageOn: lead.reengageOn,
  leadCreated: lead.createdAt,
  leadUpdated: lead.updatedAt,
  unqualifiedReason: lead.unqualifiedReason,
  responseLate: sql<boolean>`(${lead.responseLateAt} is not null and ${lead.status} = 'new')`,
  dealId: deal.id,
  dealNumber: deal.number,
  dealName: deal.name,
  dealCustom: deal.custom,
  dealOwner: deal.ownerId,
  dealBranch: deal.branchId,
  dealCreated: deal.createdAt,
  dealUpdated: deal.updatedAt,
  value: deal.value,
  expectedCloseDate: deal.expectedCloseDate,
  notes: deal.notes,
  stageChangedAt: deal.stageChangedAt,
  closedAt: deal.closedAt,
  lostReason: deal.lostReason,
  lostTo: deal.lostTo,
  revisitOn: deal.revisitOn,
  pipelineId: deal.pipelineId,
  stageId: deal.stageId,
  stageName: pipelineStage.name,
  stageKind: pipelineStage.kind,
  nextTask,
  nextCall,
  nextVisit,
  lastVisit,
  waitingFor,
  /** The client has said yes to a quotation here. The stage stays where it is until the job is booked. */
  quoteAccepted: sql<boolean>`exists (select 1 from quotation q where q.status = 'accepted' and (q.lead_id = ${lead.id} or q.deal_id = ${deal.id}))`,
  ownerName: user.name,
};

export async function leadPathRoutes(app: FastifyInstance) {
  /**
   * Every lead from the first call to the booking, in one list: leads before the pipeline with their status, and those
   * in it with their pipeline stage and value. The Leads list and board both draw from this, so their counts agree.
   * "See leads" shows leads (and how far each got, without money); "See deals" shows what is in the pipeline.
   */
  app.get('/api/lead-path', async (request) => {
    const ctx = await requireMember(request);
    const seeLeads = ctx.permissions.has('leads.view');
    const seeDeals = ctx.permissions.has('deals.view');
    if (!seeLeads && !seeDeals) throw forbidden('Your role cannot see leads.');
    const { q } = z.object({ q: z.string().trim().max(100).optional() }).parse(request.query);
    const term = q ? matching(q) : undefined;
    const fromLeads = seeLeads
      ? await db
          .select(fields)
          .from(lead)
          .leftJoin(deal, and(eq(deal.leadId, lead.id), eq(lead.status, 'converted')))
          .leftJoin(pipelineStage, eq(pipelineStage.id, deal.stageId))
          .leftJoin(user, eq(user.id, sql`coalesce(${deal.ownerId}, ${lead.ownerId})`))
          // One whose deal was archived is archived too.
          .where(and(leadBase(ctx), isNull(deal.archivedAt), term))
          .orderBy(desc(lead.createdAt))
          .limit(5000)
      : [];
    const notListed = seeLeads ? notInLeads(ctx) : undefined;
    const fromDeals = seeDeals
      ? await db
          .select(fields)
          .from(deal)
          .leftJoin(lead, eq(lead.id, deal.leadId))
          .leftJoin(pipelineStage, eq(pipelineStage.id, deal.stageId))
          .leftJoin(user, eq(user.id, deal.ownerId))
          .where(and(dealBase(ctx), notListed, term))
          .orderBy(desc(deal.createdAt))
          .limit(5000)
      : [];
    const [pipelines, lost, unqualified] = await Promise.all([loadPipelines(ctx.workspace.id), reasonsFor(ctx.workspace.id, 'lost'), reasonsFor(ctx.workspace.id, 'unqualified')]);
    const rows = [...fromLeads.map((r) => ({ r, visible: true })), ...fromDeals.map((r) => ({ r, visible: false }))].map(({ r, visible }) => {
      const inPipeline = Boolean(r.dealId && r.stageId);
      const early = r.status === 'qualified' ? 'contacted' : r.status === 'attempting' ? 'new' : r.status;
      const kind = inPipeline ? (r.stageKind as PathRow['kind']) : r.status === 'unqualified' ? 'lost' : r.status === 'not_now' ? 'not_now' : 'open';
      const next = [
        r.followUpAt ? { at: new Date(r.followUpAt), kind: 'followUp' as const } : null,
        r.nextCall ? { at: new Date(r.nextCall), kind: 'followUp' as const } : null,
        r.nextTask ? { at: new Date(r.nextTask), kind: 'task' as const } : null,
        r.nextVisit ? { at: new Date(r.nextVisit), kind: 'visit' as const } : null,
      ].filter((x) => x !== null).sort((a, b) => a.at.getTime() - b.at.getTime())[0];
      const id = visible ? r.leadId! : r.dealId!;
      return {
        id,
        leadId: visible ? r.leadId : null,
        dealId: r.dealId,
        to: visible ? `/app/leads/${id}` : `/app/pipeline/${id}`,
        ref: r.leadNumber != null ? `L-${pad(r.leadNumber)}` : `D-${pad(r.dealNumber!)}`,
        name: r.leadName ?? r.dealName ?? '',
        job: r.leadName && r.dealName && r.dealName !== r.leadName ? r.dealName : null,
        stage: inPipeline ? r.stageId! : kind === 'lost' ? 'lost' : kind === 'not_now' ? 'not_now' : (early ?? 'new'),
        stageName: inPipeline ? r.stageName! : labelOf(leadOptions.statuses, early ?? 'new'),
        kind,
        pipelineId: r.pipelineId,
        // Before its first stage it already belongs to one set of stages, not to all of them.
        stagesId: r.pipelineId ?? pipelineFor({ pipelineId: r.chosenPipeline, service: r.service, propertyType: r.propertyType }, pipelines).id,
        phone: r.phone, email: r.email, city: r.city, locality: r.locality, source: r.source, service: r.service, configuration: r.configuration, propertyType: r.propertyType, budget: r.budget, requirements: r.requirements, priority: r.priority,
        ownerId: inPipeline ? r.dealOwner : r.leadOwner,
        ownerName: r.ownerName,
        branchId: inPipeline ? r.dealBranch : r.leadBranch,
        createdAt: r.leadCreated ?? r.dealCreated,
        updatedAt: r.dealUpdated && (!r.leadUpdated || r.dealUpdated > r.leadUpdated) ? r.dealUpdated : r.leadUpdated,
        stageChangedAt: r.stageChangedAt,
        closedAt: r.closedAt,
        custom: visible ? r.leadCustom : null,
        dealCustom: seeDeals ? r.dealCustom : null,
        value: seeDeals ? r.value : null,
        expectedCloseDate: seeDeals ? r.expectedCloseDate : null,
        notes: seeDeals ? r.notes : null,
        lostReason: kind !== 'lost' ? null : inPipeline ? (lost.find((x) => x.key === r.lostReason)?.label ?? r.lostReason) : (unqualified.find((x) => x.key === r.unqualifiedReason)?.label ?? r.unqualifiedReason),
        lostTo: r.lostTo,
        backOn: kind === 'not_now' ? r.reengageOn : r.revisitOn,
        nextAt: kind === 'open' ? (next?.at.toISOString() ?? null) : null,
        nextKind: kind === 'open' ? (next?.kind ?? null) : null,
        waitingFor: r.waitingFor,
        lastVisitAt: r.lastVisit ? new Date(r.lastVisit).toISOString() : null,
        quoteAccepted: kind === 'open' && ctx.permissions.has('quotations.view') && Boolean(r.quoteAccepted),
        responseLate: Boolean(r.responseLate),
      };
    });
    return {
      leads: rows,
      // Someone who sees only the pipeline is not shown stages they can never see a lead in.
      early: (seeLeads ? EARLY : []).map((key) => ({ key, name: labelOf(leadOptions.statuses, key) })),
      pipelines,
    };
  });
}

/** How many of the rows of the Leads screen are open, or among them need someone: the same rows, so the numbers agree. */
async function countPath(ctx: WorkspaceContext, narrow?: SQL) {
  const seeLeads = ctx.permissions.has('leads.view');
  const [a, b] = await Promise.all([
    seeLeads
      ? db.select({ n: count() }).from(lead).leftJoin(deal, and(eq(deal.leadId, lead.id), eq(lead.status, 'converted'))).leftJoin(pipelineStage, eq(pipelineStage.id, deal.stageId))
          .where(and(leadBase(ctx), isNull(deal.archivedAt), sql`(${earlyLead} or ${pipelineStage.kind} = 'open')`, narrow))
      : [],
    ctx.permissions.has('deals.view')
      ? db.select({ n: count() }).from(deal).leftJoin(lead, eq(lead.id, deal.leadId)).innerJoin(pipelineStage, eq(pipelineStage.id, deal.stageId))
          .where(and(dealBase(ctx), eq(pipelineStage.kind, 'open'), narrow, seeLeads ? notInLeads(ctx) : undefined))
      : [],
  ]);
  return (a[0]?.n ?? 0) + (b[0]?.n ?? 0);
}

/** Its Open list. */
export const openLeadCount = (ctx: WorkspaceContext) => countPath(ctx);
/** Its New and Overdue lists together: the badge beside Leads. */
export const leadsWaiting = (ctx: WorkspaceContext) => countPath(ctx, sql`(${lead.status} is not distinct from 'new' or least(${lead.nextFollowUpAt}, ${nextTask}::timestamptz, ${nextVisit}::timestamptz) < ${sqlNow()})`);

/** In the pipeline without a lead, or with one this person may not see among their leads. */
const notInLeads = (ctx: WorkspaceContext) => sql`(${lead.id} is null or ${lead.archivedAt} is not null or not (${recordScope(ctx, lead) ?? sql`true`}))`;

/** Name, phone, e-mail, place, the job's name, or the number (L-0012, and the D- number older messages carry). */
export function matching(q: string): SQL | undefined {
  const term = likeTerm(q);
  const digits = q.replace(/\D/g, '');
  const l = recordNumber(q, 'L');
  const d = /^d/i.test(q) ? recordNumber(q, 'D') : null;
  return or(
    ilike(lead.name, term),
    ilike(lead.email, term),
    ilike(lead.locality, term),
    ilike(lead.city, term),
    ilike(deal.name, term),
    digits.length >= 3 ? ilike(lead.phone, `%${digits}%`) : undefined,
    digits.length >= 3 ? ilike(lead.altPhone, `%${digits}%`) : undefined,
    l !== null ? eq(lead.number, l) : undefined,
    d !== null ? eq(deal.number, d) : undefined,
  );
}

