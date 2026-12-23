// Home's first steps, and Settings > Setup: industry setups to add in one go, and the firm's setup as a file to keep or move to another firm.
import { and, asc, desc, eq, notInArray, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { db } from '../db/client.js';
import { deal, lead, membership, project, quotation } from '../db/schema/index.js';
import { assertCan, requireMember } from '../lib/context.js';
import { badRequest, notFound } from '../lib/errors.js';
import { leadBase } from '../lib/counts.js';
import { among, projectScope } from '../lib/record-access.js';
import { exportSetup, importSetup, setupFile } from '../lib/setup.js';
import { setupTemplates } from '../modules/setup-templates.js';

/** What each part of the menu lists, to know which have never been used. */
const sections: Record<string, string[]> = {
  leads: ['lead', 'deal'], contacts: ['contact'], quotations: ['quotation'], projects: ['project'], visits: ['site_visit'], purchase: ['purchase_order', 'purchase_bill', 'expense'],
  invoices: ['invoice'], documents: ['document'], tasks: ['task'], campaigns: ['campaign'], reports: ['lead', 'deal', 'quotation', 'project', 'invoice'],
};

/** Kept with the person's notification choices: whether they put the first steps on Home away. */
const HIDDEN = 'hideFirstSteps';

export async function setupRoutes(app: FastifyInstance) {
  /**
   * A new person's first screen. For those who take in work: the first lead, quotation and project, each done by real work
   * they can see. For everyone else: the jobs they were given, and whether they have done anything yet.
   */
  app.get('/api/setup', async (request) => {
    const ctx = await requireMember(request);
    const w = ctx.workspace;
    const me = ctx.user.id;
    const may = (p: Parameters<typeof ctx.permissions.has>[0]) => ctx.permissions.has(p);
    const [leads, quotes, projects, [prefs], rest] = await Promise.all([
      may('leads.view')
        ? db.select({ id: lead.id, name: lead.name, open: sql<boolean>`${lead.status} not in ('not_now', 'unqualified') and not exists (select 1 from quotation q where q.workspace_id = ${w.id} and (q.lead_id = "lead"."id" or q.deal_id in (select id from deal where lead_id = "lead"."id")))` })
            .from(lead).where(leadBase(ctx)).orderBy(desc(sql`${lead.status} not in ('not_now', 'unqualified')`), asc(lead.createdAt)).limit(20)
        : [],
      may('quotations.view')
        ? db.select({ id: quotation.id, number: quotation.number, version: quotation.version, clientName: quotation.clientName, status: quotation.status, projectId: quotation.projectId })
            .from(quotation).leftJoin(deal, eq(deal.id, quotation.dealId))
            .where(and(eq(quotation.workspaceId, w.id), notInArray(quotation.status, ['rejected', 'superseded']), among(ctx, quotation.createdBy, deal.ownerId)))
            .orderBy(desc(sql`${quotation.status} = 'accepted'`), asc(quotation.createdAt)).limit(1)
        : [],
      may('projects.view')
        ? db.select({ id: project.id, name: project.name, clientName: project.clientName }).from(project).where(and(eq(project.workspaceId, w.id), projectScope(ctx), sql`${project.status} not in ('completed', 'cancelled')`)).orderBy(asc(project.createdAt)).limit(5)
        : [],
      db.select({ prefs: membership.notifyPrefs }).from(membership).where(and(eq(membership.workspaceId, w.id), eq(membership.userId, me))),
      db.execute(sql`select
        (select count(*)::int from membership where workspace_id = ${w.id} and status = 'active') + (select count(*)::int from invitation where workspace_id = ${w.id}) as people,
        array_remove(array[${sql.join(
          Object.entries(sections).map(([key, tables]) => sql`case when ${sql.join(tables.map((t) => sql`exists(select 1 from ${sql.raw(`"${t}"`)} where workspace_id = ${w.id})`), sql` or `)} then null else ${key}::text end`),
          sql`, `,
        )}, case when exists(select 1 from whatsapp_account where workspace_id = ${w.id}) or exists(select 1 from social_chat where workspace_id = ${w.id})
          or exists(select 1 from lead_activity where workspace_id = ${w.id} and type in ('whatsapp', 'instagram', 'messenger'))
          or exists(select 1 from contact_activity where workspace_id = ${w.id} and type in ('whatsapp', 'instagram', 'messenger')) then null else 'inbox' end], null) as empty,
        (exists(select 1 from project_report r join project p on p.id = r.project_id where p.workspace_id = ${w.id} and r.created_by = ${me})
          or exists(select 1 from site_visit where workspace_id = ${w.id} and created_by = ${me}) or exists(select 1 from document where workspace_id = ${w.id} and created_by = ${me})
          or exists(select 1 from quotation where workspace_id = ${w.id} and created_by = ${me}) or exists(select 1 from invoice where workspace_id = ${w.id} and created_by = ${me})
          or exists(select 1 from purchase_bill where workspace_id = ${w.id} and created_by = ${me}) or exists(select 1 from purchase_order where workspace_id = ${w.id} and created_by = ${me})) as begun,
        (exists(select 1 from task where workspace_id = ${w.id} and assigned_to = ${me}) or exists(select 1 from site_visit where workspace_id = ${w.id} and assigned_to = ${me})) as planned`) as unknown as Promise<{ rows: Array<{ people: number; empty: string[]; begun: boolean; planned: boolean }> }>,
    ]);
    const facts = rest.rows[0]!;
    const q = quotes[0];
    return {
      lead: leads[0] ? { id: leads[0].id, name: leads[0].name } : null,
      /** The lead to quote next: the oldest open one with no quotation. */
      toQuote: leads.find((l) => l.open)?.id ?? null,
      quotation: q ? { id: q.id, number: q.number, version: q.version, name: q.clientName, sent: q.status === 'sent' || q.status === 'accepted', accepted: q.status === 'accepted' } : null,
      projects,
      team: facts.people > 1,
      bank: Boolean((w.bankAccountNumber && w.bankIfsc) || w.upiId),
      /** Parts of ArchCRM the organization has never put anything in. */
      empty: facts.empty,
      begun: facts.begun,
      /** A task or site visit is theirs, so Today's schedule has something to say. */
      planned: facts.planned,
      hidden: prefs?.prefs?.[HIDDEN] === true,
    };
  });

  app.post('/api/setup/hide', async (request, reply) => {
    const ctx = await requireMember(request);
    await db.update(membership).set({ notifyPrefs: sql`${membership.notifyPrefs} || ${JSON.stringify({ [HIDDEN]: true })}::jsonb` }).where(and(eq(membership.workspaceId, ctx.workspace.id), eq(membership.userId, ctx.user.id)));
    return reply.code(204).send();
  });

  app.get('/api/setup/templates', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    return {
      firmType: ctx.workspace.firmType,
      templates: Object.entries(setupTemplates).map(([key, t]) => ({ key, name: t.name, about: t.about, counts: { pipelines: (t.file.pipelines ?? []).length, fields: (t.file.fields ?? []).length, checklists: (t.file.checklists ?? []).length, messages: (t.file.messages ?? []).length, sequences: (t.file.sequences ?? []).length } })),
    };
  });

  app.post<{ Params: { key: string } }>('/api/setup/templates/:key/apply', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const t = setupTemplates[request.params.key];
    if (!t) throw notFound('Setup');
    return { added: await importSetup(ctx, t.file) };
  });

  app.get('/api/setup/export', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const file = await exportSetup(ctx.workspace.id);
    reply.header('Content-Type', 'application/json; charset=utf-8');
    reply.header('Content-Disposition', `attachment; filename="archcrm-setup-${ctx.workspace.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}.json"`);
    return reply.send(JSON.stringify(file, null, 2));
  });

  app.post('/api/setup/import', { bodyLimit: 2 * 1024 * 1024 }, async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const parsed = setupFile.safeParse((request.body as { setup?: unknown } | null)?.setup);
    if (!parsed.success) throw badRequest('This isn’t an ArchCRM setup file, or it was changed by hand in a way that can’t be read.');
    return { added: await importSetup(ctx, parsed.data) };
  });
}

