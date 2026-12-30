import { quoteNumber } from '../lib/quote-number.js';
import type { FastifyInstance } from 'fastify';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/client.js';
import { requireMember } from '../lib/context.js';
import { projectFigures } from '../lib/figures.js';
import { labelOf, leadOptions } from '../modules/lead-options.js';

type Step = { key: 'enquiry' | 'visit' | 'quotation' | 'project' | 'paid'; state: 'done' | 'now' | 'todo'; ref: string | null; to: string | null };
const pad = (n: number) => String(n).padStart(4, '0');
const short = (n: number) => (n >= 1_00_00_000 ? `₹${Math.round(n / 1_00_000) / 100} Cr` : n >= 1_00_000 ? `₹${Math.round(n / 1_000) / 100} L` : `₹${Math.round(n).toLocaleString('en-IN')}`);

/**
 * GET /api/journey: where one client's job stands, from enquiry to paid, with a link to each record. Any record of
 * the job can ask (?lead=, ?deal=, ?project=, ?quotation=, ?visit=, ?invoice=) and gets the same steps, so the
 * lead, its quotation and project are one click apart in both directions.
 */
export async function journeyRoutes(app: FastifyInstance) {
  app.get('/api/journey', async (request) => {
    const ctx = await requireMember(request);
    const id = z.uuid().optional();
    const q = z.object({ lead: id, deal: id, project: id, quotation: id, visit: id, invoice: id }).parse(request.query);
    const ws = ctx.workspace.id;
    const one = async <T>(query: ReturnType<typeof sql>) => ((await db.execute(query)).rows as T[])[0];
    const all = async <T>(query: ReturnType<typeof sql>) => (await db.execute(query)).rows as T[];
    let leadId: string | null = q.lead ?? null;
    let dealId: string | null = q.deal ?? null;
    let projectId: string | null = q.project ?? null;

    // Start from whichever record asked, then walk the links until lead, deal and project are known.
    type Ids = { lead_id: string | null; deal_id: string | null; project_id: string | null };
    if (q.quotation) {
      const r = await one<Ids>(sql`select lead_id, deal_id, project_id from quotation where id = ${q.quotation} and workspace_id = ${ws}`);
      leadId = r?.lead_id ?? null; dealId = r?.deal_id ?? null; projectId = r?.project_id ?? null;
    } else if (q.visit) {
      const r = await one<Ids>(sql`select lead_id, deal_id, project_id from site_visit where id = ${q.visit} and workspace_id = ${ws}`);
      leadId = r?.lead_id ?? null; dealId = r?.deal_id ?? null; projectId = r?.project_id ?? null;
    } else if (q.invoice) {
      const r = await one<Ids>(sql`select null::uuid as lead_id, deal_id, project_id from invoice where id = ${q.invoice} and workspace_id = ${ws}`);
      dealId = r?.deal_id ?? null; projectId = r?.project_id ?? null;
    }
    for (let i = 0; i < 2; i += 1) {
      if (projectId && (!dealId || !leadId)) {
        const p = await one<{ deal_id: string | null; lead_id: string | null }>(sql`select deal_id, lead_id from project where id = ${projectId} and workspace_id = ${ws}`);
        dealId ??= p?.deal_id ?? null; leadId ??= p?.lead_id ?? null;
      }
      if (dealId && !leadId) leadId = (await one<{ lead_id: string | null }>(sql`select lead_id from deal where id = ${dealId} and workspace_id = ${ws}`))?.lead_id ?? null;
      if (leadId && !dealId) dealId = (await one<{ id: string }>(sql`select id from deal where lead_id = ${leadId} and workspace_id = ${ws} and archived_at is null order by created_at desc limit 1`))?.id ?? null;
      if (!projectId && (dealId || leadId)) projectId = (await one<{ id: string }>(sql`select id from project where workspace_id = ${ws} and status <> 'cancelled' and (deal_id = ${dealId} or lead_id = ${leadId}) order by created_at desc limit 1`))?.id ?? null;
    }

    const can = (p: Parameters<typeof ctx.permissions.has>[0]) => ctx.permissions.has(p);
    const lead = leadId ? await one<{ id: string; number: number; status: string }>(sql`select id, number, status from lead where id = ${leadId} and workspace_id = ${ws}`) : undefined;
    const deal = dealId ? await one<{ id: string; number: number; stage: string; kind: string }>(sql`select d.id, d.number, s.name as stage, s.kind from deal d join pipeline_stage s on s.id = d.stage_id where d.id = ${dealId} and d.workspace_id = ${ws}`) : undefined;
    const project = projectId ? await one<{ id: string; number: number; status: string }>(sql`select id, number, status from project where id = ${projectId} and workspace_id = ${ws}`) : undefined;
    const visits = leadId || dealId || projectId
      ? await all<{ id: string; status: string; scheduled_at: string }>(sql`select id, status, scheduled_at from site_visit where workspace_id = ${ws} and status <> 'cancelled'
          and (lead_id = ${leadId} or deal_id = ${dealId} or project_id = ${projectId}) order by scheduled_at`)
      : [];
    // The quotation that counts: the accepted one the job was booked on (extra work comes later), else the latest version sent, else the latest draft.
    const quote = leadId || dealId || projectId
      ? await one<{ id: string; number: number; version: number; status: string }>(sql`select id, number, version, status from quotation where workspace_id = ${ws}
          and (lead_id = ${leadId} or deal_id = ${dealId} or project_id = ${projectId})
          order by (id = ${q.quotation ?? null}) desc nulls last, (status = 'accepted') desc, (status = 'sent') desc, case when status = 'accepted' then created_at end, version desc, created_at desc limit 1`)
      : undefined;
    const money = project && can('costs.view') ? (await projectFigures([project.id])).get(project.id) : undefined;
    const paid = Boolean(money && (money.contract ?? 0) > 0 && money.received >= (money.contract ?? 0));
    const doneVisits = visits.filter((v) => v.status === 'completed').length;

    const steps: Step[] = [
      // The lead and the deal behind it are one step: its number and the stage it is in.
      { key: 'enquiry', state: lead || deal ? 'done' : 'todo', ref: lead ? [`L-${pad(lead.number)}`, deal ? deal.stage : labelOf(leadOptions.statuses, lead.status)].join(' · ') : deal ? `D-${pad(deal.number)} · ${deal.stage}` : null, to: lead && can('leads.view') ? `/app/leads/${lead.id}` : deal && can('deals.view') ? `/app/pipeline/${deal.id}` : null },
      { key: 'visit', state: doneVisits ? 'done' : 'todo', ref: visits.length ? (doneVisits ? `${doneVisits} done` : 'Scheduled') : null, to: visits.length && can('site_visits.view') ? `/app/site-visits/${((doneVisits ? visits.filter((v) => v.status === 'completed').at(-1) : visits.find((v) => v.status !== 'completed')) ?? visits.at(-1)!).id}` : null },
      { key: 'quotation', state: quote && quote.status !== 'draft' ? 'done' : 'todo', ref: quote ? `${quoteNumber(quote.number, quote.version, ctx.workspace.quotePrefix ?? 'Q')}${quote.status === 'draft' ? ' · Draft' : ''}` : null, to: quote && can('quotations.view') ? `/app/quotations/${quote.id}` : null },
      // Green when the job is finished, not when it is opened.
      { key: 'project', state: project?.status === 'completed' ? 'done' : project && project.status !== 'cancelled' ? 'now' : 'todo', ref: project ? `P-${pad(project.number)}` : null, to: project && can('projects.view') ? `/app/projects/${project.id}` : null },
      { key: 'paid', state: paid ? 'done' : 'todo', ref: money && money.received + money.refunded > 0 ? (money.received <= 0 ? `${short(money.refunded)} refunded` : `${short(money.received + money.refunded)} received`) : null, to: project && money ? `/app/projects/${project.id}/money` : null },
    ];
    // "You are here": the furthest step reached before there is a project; then the project itself, until it is completed.
    const reached = steps.map((s) => s.state === 'done' || (s.key === 'visit' && visits.length > 0) || (s.key === 'quotation' && Boolean(quote))).lastIndexOf(true);
    const paidStep = steps[steps.length - 1]!;
    if (!project && reached >= 0) steps[reached]!.state = 'now';
    // The work is done and money is still to come: that is where the job stands.
    else if (project?.status === 'completed' && money && !paid) paidStep.state = 'now';
    // A further quotation for a job already booked and running: its own progress is not the job's, so say what it is instead.
    if (q.quotation && project) {
      const extra = await one<{ n: number }>(sql`select 1 as n from quotation a, quotation b where a.id = ${q.quotation} and b.workspace_id = ${ws} and b.status = 'accepted' and b.number <> a.number and a.status <> 'accepted'
          and (b.lead_id = ${leadId} or b.deal_id = ${dealId} or b.project_id = ${projectId}) limit 1`);
      if (extra) return { steps, additional: { ref: `P-${pad(project.number)}`, to: can('projects.view') ? `/app/projects/${project.id}` : null } };
    }
    return { steps };
  });
}
