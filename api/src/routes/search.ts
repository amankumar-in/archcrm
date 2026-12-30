import { quoteNumber, typedQuoteNumber } from '../lib/quote-number.js';
import { and, desc, eq, gte, ilike, inArray, isNull, or, sql, type SQL, type AnyColumn } from 'drizzle-orm';
import { visiblePeople, projectScope } from '../lib/record-access.js';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { campaign, contact, contactActivity, deal, document, invoice, lead, leadActivity, project, expense, purchaseOrder, quotation, siteVisit, task, user } from '../db/schema/index.js';
import { requireMember, type WorkspaceContext } from '../lib/context.js';
import { labelOf, leadOptions } from '../modules/lead-options.js';
import type { Permission } from '../access/permissions.js';

/**
 * One search across the firm (Jira's and HubSpot's global search): every record type in one call, each group with
 * its total and its first rows, narrowed by type, last updated and "mine". Numbers (L-0012, Q-0003, PO-0007, T-41)
 * and phone numbers match as well as names. A user who sees only their own records finds only those.
 */
export const searchTypes = ['contacts', 'leads', 'projects', 'quotations', 'invoices', 'orders', 'expenses', 'tasks', 'work', 'visits', 'documents', 'campaigns', 'notes'] as const;
type SearchType = (typeof searchTypes)[number];

const permissionOf: Record<SearchType, Permission> = {
  leads: 'leads.view',
  contacts: 'contacts.view',
  projects: 'projects.view',
  quotations: 'quotations.view',
  invoices: 'invoices.view',
  orders: 'purchase.view',
  expenses: 'purchase.view',
  tasks: 'tasks.view',
  work: 'projects.view',
  visits: 'site_visits.view',
  documents: 'documents.view',
  campaigns: 'campaigns.view',
  notes: 'leads.view',
};

export interface SearchHit {
  id: string;
  title: string;
  sub: string;
  to: string;
  updatedAt: string | null;
  owner: string | null;
  phone?: string | null;
  email?: string | null;
  /** The lead itself, and its row in the pipeline once it has one. */
  leadId?: string | null;
  dealId?: string | null;
}

const projectStatus = { planning: 'Planning', in_progress: 'In progress', on_hold: 'On hold', completed: 'Completed', cancelled: 'Cancelled' } as const;

const pad = (n: number | null) => String(n ?? 0).padStart(4, '0');

export async function searchRoutes(app: FastifyInstance) {
  app.get('/api/search', async (request) => {
    const ctx = await requireMember(request);
    const q = z
      .object({
        // Nothing typed yet: the latest of each kind, for a picker that has just been opened.
        q: z.string().trim().max(100).default(''),
        types: z.string().optional(),
        // One known lead (by its own id or its row in the pipeline), project or contact: a form opened from its page.
        id: z.uuid().optional(),
        updated: z.enum(['any', 'today', '7d', '30d', 'year']).default('any'),
        mine: z.enum(['0', '1']).default('0'),
        limit: z.coerce.number().int().min(1).max(50).default(5),
      })
      .parse(request.query);
    const wanted = new Set((q.types ? q.types.split(',') : searchTypes).filter((x): x is SearchType => (searchTypes as readonly string[]).includes(x)));
    const types = searchTypes.filter((x) => wanted.has(x) && (ctx.permissions.has(permissionOf[x]) || (x === 'leads' && ctx.permissions.has('deals.view'))));
    const groups = await Promise.all(types.map(async (type) => ({ type, ...(await searchOne(ctx, type, q.q, { updated: q.updated, mine: q.mine === '1', limit: q.limit, id: q.id })) })));
    return { groups: groups.filter((g) => g.total > 0) };
  });
}

function since(updated: string): Date | null {
  const d = new Date();
  if (updated === 'today') d.setHours(0, 0, 0, 0);
  else if (updated === '7d') d.setDate(d.getDate() - 7);
  else if (updated === '30d') d.setDate(d.getDate() - 30);
  else if (updated === 'year') d.setFullYear(d.getFullYear() - 1);
  else return null;
  return d;
}

/** Only records the user may open: their own, unless their role sees every record. */
const own = (ctx: WorkspaceContext, ...cols: AnyColumn[]) => {
  const people = visiblePeople(ctx);
  return people === null ? undefined : or(...cols.map((c) => inArray(c, people)));
};

async function searchOne(ctx: WorkspaceContext, type: SearchType, text: string, o: { updated: string; mine: boolean; limit: number; id?: string }) {
  const ws = ctx.workspace.id;
  const like = `%${text.replace(/[%_\\]/g, (m) => `\\${m}`)}%`;
  const digits = text.replace(/\D/g, '');
  // "L-12", "q 3", "PO-0007", "T-41" match the record number.
  const num = (prefix: string) => {
    const m = new RegExp(`^${prefix}[\\s-]*0*(\\d+)$`, 'i').exec(text.trim());
    return m ? Number(m[1]) : null;
  };
  // The number as it is printed, typed only part of the way: "Q-00" lists Q-0001 to Q-0099 instead of nothing.
  const numbered = (col: AnyColumn, prefix: string): SQL | undefined => {
    const n = num(prefix);
    if (n === null) return undefined;
    const typed = new RegExp(`^${prefix}[\\s-]*(0\\d{0,2})$`, 'i').exec(text.trim())?.[1];
    return typed ? or(eq(col, n), sql`lpad(${col}::text, 4, '0') like ${`${typed}%`}`) : eq(col, n);
  };
  // Only something typed as a phone number is looked for in phone numbers: "Q-0004" or "Anita 50001" must not bring up
  // everyone whose number has those digits.
  const dialled = /^[\d\s()+.-]+$/.test(text.trim());
  const phone = (col: AnyColumn) => (digits.length >= 4 && dialled ? sql`regexp_replace(coalesce(${col}, ''), '\\D', '', 'g') like ${`%${digits}%`}` : undefined);
  const from = since(o.updated);
  const recent = (col: AnyColumn) => (from ? gte(col, from) : undefined);
  const mine = (col: AnyColumn) => (o.mine ? eq(col, ctx.user.id) : undefined);
  const ownerName = (col: AnyColumn) => sql<string | null>`(select ${user.name} from ${user} where ${user.id} = ${col})`;

  switch (type) {
    case 'leads': {
      // The whole path as one group: leads before the pipeline and in it, and those in it that have no lead of their own.
      const seeLeads = ctx.permissions.has('leads.view');
      const seeDeals = ctx.permissions.has('deals.view');
      const d = num('D');
      const leadOk = and(sql`${seeLeads}`, sql`${lead.id} is not null`, isNull(lead.archivedAt), own(ctx, lead.ownerId, lead.createdBy));
      const dealOk = and(sql`${seeDeals}`, sql`${deal.id} is not null`, own(ctx, deal.ownerId, deal.createdBy));
      const owner = sql<string | null>`case when ${lead.status} = 'converted' or ${lead.id} is null then ${deal.ownerId} else ${lead.ownerId} end`;
      const updated = sql<Date | null>`greatest(${lead.updatedAt}, ${deal.updatedAt})`;
      const live = sql`(${lead.id} is null or ${lead.status} = 'converted')`;
      const where = and(
        sql`coalesce(${lead.workspaceId}, ${deal.workspaceId}) = ${ws}`,
        // An archived deal takes its lead out of the list; one that was set aside does not.
        sql`(${deal.archivedAt} is null or (${lead.id} is not null and ${lead.status} <> 'converted'))`,
        or(leadOk, dealOk),
        o.mine ? sql`${owner} = ${ctx.user.id}` : undefined,
        o.id ? or(eq(lead.id, o.id), eq(deal.id, o.id)) : undefined,
        from ? sql`${updated} >= ${from.toISOString()}::timestamptz` : undefined,
        or(ilike(lead.name, like), ilike(lead.email, like), ilike(lead.locality, like), ilike(lead.city, like), ilike(deal.name, like), phone(lead.phone), phone(lead.altPhone), numbered(lead.number, 'L'), d !== null ? numbered(deal.number, 'D') : undefined),
      );
      const [rows, [c]] = await Promise.all([
        db.select({ id: lead.id, number: lead.number, name: lead.name, phone: lead.phone, email: lead.email, locality: lead.locality, city: lead.city, status: lead.status, dealId: deal.id, dealNumber: deal.number, dealName: deal.name, value: deal.value, live: sql<boolean>`${live}`, leadSeen: sql<boolean>`coalesce(${leadOk}, false)`, stage: sql<string | null>`(select s.name from pipeline_stage s where s.id = ${deal.stageId})`, updatedAt: updated, owner: sql<string | null>`(select u.name from "user" u where u.id = ${owner})` }).from(lead).fullJoin(deal, eq(deal.leadId, lead.id)).where(where).orderBy(sql`${updated} desc nulls last`).limit(o.limit),
        db.select({ n: sql<number>`count(*)::int` }).from(lead).fullJoin(deal, eq(deal.leadId, lead.id)).where(where),
      ]);
      return { total: c?.n ?? 0, hits: rows.map((r): SearchHit => ({ id: r.leadSeen ? r.id! : r.dealId!, title: r.name ?? r.dealName ?? '', sub: [r.live ? r.stage : labelOf(leadOptions.statuses, r.status ?? 'new'), r.number !== null ? `L-${pad(r.number)}` : `D-${pad(r.dealNumber)}`, r.locality ?? r.city, seeDeals && r.live && r.value ? `₹${Number(r.value).toLocaleString('en-IN')}` : null].filter(Boolean).join(' · '), to: r.leadSeen ? `/app/leads/${r.id}` : `/app/pipeline/${r.dealId}`, updatedAt: r.updatedAt ? new Date(r.updatedAt).toISOString() : null, owner: r.owner, phone: r.phone, email: r.email, leadId: r.leadSeen ? r.id : null, dealId: r.live ? r.dealId : null })) };
    }
    case 'contacts': {
      const where = and(eq(contact.workspaceId, ws), o.id ? eq(contact.id, o.id) : undefined, isNull(contact.archivedAt), own(ctx, contact.ownerId, contact.createdBy), mine(contact.ownerId), recent(contact.updatedAt), or(ilike(contact.name, like), ilike(contact.company, like), ilike(contact.email, like), ilike(contact.city, like), ilike(contact.gstin, like), phone(contact.phone), phone(contact.altPhone), numbered(contact.number, 'C'), num('C') !== null ? sql`${num('C')} = any(${contact.mergedNumbers})` : undefined));
      const [rows, [c]] = await Promise.all([
        db.select({ id: contact.id, number: contact.number, name: contact.name, company: contact.company, phone: contact.phone, email: contact.email, city: contact.city, work: sql<string | null>`(select case p.status when 'completed' then 'Past client' else 'Project running' end from project p left join deal d on d.id = p.deal_id left join lead l on l.id = coalesce(p.lead_id, d.lead_id) where coalesce(p.contact_id, d.contact_id, l.contact_id) = contact.id and p.archived_at is null and p.status <> 'cancelled' order by (p.status = 'completed') limit 1)`, updatedAt: contact.updatedAt, owner: ownerName(contact.ownerId) }).from(contact).where(where).orderBy(desc(contact.updatedAt)).limit(o.limit),
        db.select({ n: sql<number>`count(*)::int` }).from(contact).where(where),
      ]);
      return { total: c?.n ?? 0, hits: rows.map((r): SearchHit => ({ id: r.id, title: r.name, sub: [r.work, `C-${pad(r.number)}`, r.company, r.city].filter(Boolean).join(' · '), to: `/app/contacts/${r.id}`, updatedAt: r.updatedAt?.toISOString() ?? null, owner: r.owner, phone: r.phone, email: r.email })) };
    }
    case 'projects': {
      const where = and(eq(project.workspaceId, ws), o.id ? eq(project.id, o.id) : undefined, isNull(project.archivedAt), projectScope(ctx), mine(project.managerId), recent(project.updatedAt), or(ilike(project.name, like), ilike(project.clientName, like), ilike(project.siteAddress, like), phone(project.clientPhone), numbered(project.number, 'P')));
      const [rows, [c]] = await Promise.all([
        db.select({ id: project.id, number: project.number, name: project.name, client: project.clientName, phone: project.clientPhone, status: project.status, updatedAt: project.updatedAt, owner: ownerName(project.managerId) }).from(project).where(where).orderBy(desc(project.updatedAt)).limit(o.limit),
        db.select({ n: sql<number>`count(*)::int` }).from(project).where(where),
      ]);
      return { total: c?.n ?? 0, hits: rows.map((r): SearchHit => ({ id: r.id, title: r.name, sub: [projectStatus[r.status], `P-${pad(r.number)}`, r.client].filter(Boolean).join(' · '), to: `/app/projects/${r.id}`, updatedAt: r.updatedAt?.toISOString() ?? null, owner: r.owner, phone: r.phone })) };
    }
    case 'quotations': {
      const where = and(eq(quotation.workspaceId, ws), own(ctx, quotation.createdBy, quotation.salespersonId), mine(quotation.salespersonId), recent(quotation.updatedAt), or(ilike(quotation.title, like), ilike(quotation.clientName, like), ilike(quotation.referenceNumber, like), numbered(quotation.number, 'Q'), typedQuoteNumber(text) !== null ? eq(quotation.number, typedQuoteNumber(text)!) : undefined));
      const [rows, [c]] = await Promise.all([
        db.select({ id: quotation.id, number: quotation.number, version: quotation.version, title: quotation.title, client: quotation.clientName, total: quotation.total, updatedAt: quotation.updatedAt, owner: ownerName(quotation.salespersonId) }).from(quotation).where(where).orderBy(desc(quotation.updatedAt)).limit(o.limit),
        db.select({ n: sql<number>`count(*)::int` }).from(quotation).where(where),
      ]);
      return { total: c?.n ?? 0, hits: rows.map((r): SearchHit => ({ id: r.id, title: `${quoteNumber(r.number, r.version, ctx.workspace.quotePrefix ?? 'Q')} · ${r.title}`, sub: [r.client, r.total ? `₹${Number(r.total).toLocaleString('en-IN')}` : null].filter(Boolean).join(' · '), to: `/app/quotations/${r.id}`, updatedAt: r.updatedAt?.toISOString() ?? null, owner: r.owner })) };
    }
    case 'invoices': {
      const where = and(eq(invoice.workspaceId, ws), own(ctx, invoice.createdBy), recent(invoice.updatedAt), mine(invoice.createdBy), or(ilike(invoice.number, like), ilike(invoice.clientName, like), ilike(invoice.clientGstin, like)));
      const [rows, [c]] = await Promise.all([
        db.select({ id: invoice.id, number: invoice.number, client: invoice.clientName, total: invoice.total, status: invoice.status, updatedAt: invoice.updatedAt, owner: ownerName(invoice.createdBy) }).from(invoice).where(where).orderBy(desc(invoice.updatedAt)).limit(o.limit),
        db.select({ n: sql<number>`count(*)::int` }).from(invoice).where(where),
      ]);
      return { total: c?.n ?? 0, hits: rows.map((r): SearchHit => ({ id: r.id, title: r.number ?? 'Draft invoice', sub: [r.client, `₹${Number(r.total).toLocaleString('en-IN')}`].filter(Boolean).join(' · '), to: `/app/invoices/${r.id}`, updatedAt: r.updatedAt?.toISOString() ?? null, owner: r.owner })) };
    }
    case 'orders': {
      const where = and(eq(purchaseOrder.workspaceId, ws), own(ctx, purchaseOrder.createdBy), mine(purchaseOrder.createdBy), recent(purchaseOrder.updatedAt), or(ilike(purchaseOrder.vendorName, like), ilike(purchaseOrder.referenceNumber, like), phone(purchaseOrder.vendorPhone), numbered(purchaseOrder.number, 'PO')));
      const [rows, [c]] = await Promise.all([
        db.select({ id: purchaseOrder.id, number: purchaseOrder.number, vendor: purchaseOrder.vendorName, total: purchaseOrder.total, updatedAt: purchaseOrder.updatedAt, owner: ownerName(purchaseOrder.createdBy) }).from(purchaseOrder).where(where).orderBy(desc(purchaseOrder.updatedAt)).limit(o.limit),
        db.select({ n: sql<number>`count(*)::int` }).from(purchaseOrder).where(where),
      ]);
      return { total: c?.n ?? 0, hits: rows.map((r): SearchHit => ({ id: r.id, title: `PO-${pad(r.number)}`, sub: [r.vendor, r.total ? `₹${Number(r.total).toLocaleString('en-IN')}` : null].filter(Boolean).join(' · '), to: `/app/purchase/${r.id}`, updatedAt: r.updatedAt?.toISOString() ?? null, owner: r.owner })) };
    }
    case 'expenses': {
      // People without "See prices" find only what they spent themselves, as in the Expenses list.
      const own1 = ctx.permissions.has('costs.view') ? undefined : or(eq(expense.createdBy, ctx.user.id), eq(expense.paidBy, ctx.user.id), eq(expense.holderId, ctx.user.id));
      const where = and(eq(expense.workspaceId, ws), own1, mine(expense.createdBy), recent(expense.createdAt), or(ilike(expense.description, like), ilike(expense.vendorName, like), ilike(expense.reference, like), numbered(expense.number, 'EXP')));
      const [rows, [c]] = await Promise.all([
        db.select({ id: expense.id, number: expense.number, description: expense.description, vendor: expense.vendorName, head: expense.costCode, amount: expense.amount, updatedAt: expense.createdAt, owner: ownerName(expense.createdBy) }).from(expense).where(where).orderBy(desc(expense.createdAt)).limit(o.limit),
        db.select({ n: sql<number>`count(*)::int` }).from(expense).where(where),
      ]);
      return { total: c?.n ?? 0, hits: rows.map((r): SearchHit => ({ id: r.id, title: `EXP-${pad(r.number)} · ${r.description || r.vendor || r.head || ''}`, sub: [r.vendor, r.head, `₹${Number(r.amount).toLocaleString('en-IN')}`].filter(Boolean).join(' · '), to: `/app/purchase/expenses?open=${r.id}`, updatedAt: r.updatedAt?.toISOString() ?? null, owner: r.owner })) };
    }
    case 'tasks': {
      const n = num('T');
      const where = and(eq(task.workspaceId, ws), own(ctx, task.assignedTo, task.createdBy), mine(task.assignedTo), recent(task.updatedAt), or(ilike(task.title, like), ilike(task.notes, like), n !== null ? eq(task.number, n) : undefined));
      const [rows, [c]] = await Promise.all([
        db.select({ id: task.id, number: task.number, title: task.title, status: task.status, dueAt: task.dueAt, updatedAt: task.updatedAt, owner: ownerName(task.assignedTo) }).from(task).where(where).orderBy(desc(task.updatedAt)).limit(o.limit),
        db.select({ n: sql<number>`count(*)::int` }).from(task).where(where),
      ]);
      return { total: c?.n ?? 0, hits: rows.map((r): SearchHit => ({ id: r.id, title: `${r.number ? `T-${r.number} · ` : ''}${r.title}`, sub: [r.status === 'done' ? 'Done' : null, r.owner].filter(Boolean).join(' · '), to: `/app/tasks?task=${r.id}`, updatedAt: r.updatedAt?.toISOString() ?? null, owner: r.owner })) };
    }
    case 'campaigns': {
      const where = and(eq(campaign.workspaceId, ws), mine(campaign.createdBy), recent(campaign.updatedAt), ilike(campaign.name, like));
      const [rows, [c]] = await Promise.all([
        db.select({ id: campaign.id, name: campaign.name, status: campaign.status, updatedAt: campaign.updatedAt, owner: ownerName(campaign.createdBy) }).from(campaign).where(where).orderBy(desc(campaign.updatedAt)).limit(o.limit),
        db.select({ n: sql<number>`count(*)::int` }).from(campaign).where(where),
      ]);
      return { total: c?.n ?? 0, hits: rows.map((r): SearchHit => ({ id: r.id, title: r.name, sub: r.status[0]!.toUpperCase() + r.status.slice(1), to: `/app/campaigns/${r.id}`, updatedAt: r.updatedAt?.toISOString() ?? null, owner: r.owner })) };
    }
    case 'work': {
      // Snags, RFIs and warranty claims, on their projects: S-3, RFI-2 and W-1 match the number.
      const [s, f, w] = [num('S'), num('RFI'), num('W')];
      const people = visiblePeople(ctx);
      const mineOnly = people === null ? sql`true` : sql`(x.assignee_id = any(${sql.param(people)}::text[]) or p.manager_id = any(${sql.param(people)}::text[]) or p.supervisor_id = any(${sql.param(people)}::text[]) or p.created_by = any(${sql.param(people)}::text[]))`;
      const matched = sql`from (
          select id, 'snag' as kind, number, title, description as body, location, status, project_id, assignee_id, updated_at, workspace_id from punch_item
          union all select id, 'rfi', number, subject, question, null, status, project_id, assignee_id, updated_at, workspace_id from rfi
          union all select id, 'claim', number, title, description, location, status, project_id, assignee_id, updated_at, workspace_id from warranty_claim
        ) x join project p on p.id = x.project_id
        where x.workspace_id = ${ws} and p.archived_at is null and ${mineOnly} ${o.mine ? sql`and x.assignee_id = ${ctx.user.id}` : sql``} ${from ? sql`and x.updated_at >= ${from.toISOString()}::timestamptz` : sql``}
          and (x.title ilike ${like} or x.body ilike ${like} or x.location ilike ${like}
            or (x.kind = 'snag' and x.number = ${s}::int) or (x.kind = 'rfi' and x.number = ${f}::int) or (x.kind = 'claim' and x.number = ${w}::int))`;
      const [rows, count] = await Promise.all([
        db.execute(sql`select x.id, x.kind, x.number, x.title, x.location, x.status, x.updated_at as at, p.id as project_id, p.name as project, (select name from "user" where id = x.assignee_id) as owner ${matched} order by x.updated_at desc limit ${o.limit}`),
        db.execute(sql`select count(*)::int as n ${matched}`),
      ]);
      const kinds = { snag: { prefix: 'S', name: 'Snag', tab: 'punch' }, rfi: { prefix: 'RFI', name: 'RFI', tab: 'rfis' }, claim: { prefix: 'W', name: 'Warranty claim', tab: 'warranty' } } as const;
      return {
        total: Number((count.rows[0] as { n: number }).n),
        hits: (rows.rows as Array<{ id: string; kind: keyof typeof kinds; number: number; title: string; location: string | null; status: string; at: Date; project_id: string; project: string; owner: string | null }>).map((r): SearchHit => {
          const k = kinds[r.kind];
          return { id: r.id, title: `${k.prefix}-${r.number} · ${r.title}`, sub: [k.name, r.project, r.location, r.status === 'closed' ? 'Closed' : null].filter(Boolean).join(' · '), to: `/app/projects/${r.project_id}/${k.tab}`, updatedAt: new Date(r.at).toISOString(), owner: r.owner };
        }),
      };
    }
    case 'visits': {
      const where = and(eq(siteVisit.workspaceId, ws), own(ctx, siteVisit.assignedTo, siteVisit.createdBy), mine(siteVisit.assignedTo), recent(siteVisit.updatedAt), or(ilike(siteVisit.contactName, like), ilike(siteVisit.address, like), phone(siteVisit.contactPhone), numbered(siteVisit.number, 'SV')));
      const [rows, [c]] = await Promise.all([
        db.select({ id: siteVisit.id, number: siteVisit.number, name: siteVisit.contactName, address: siteVisit.address, phone: siteVisit.contactPhone, updatedAt: siteVisit.updatedAt, owner: ownerName(siteVisit.assignedTo) }).from(siteVisit).where(where).orderBy(desc(siteVisit.updatedAt)).limit(o.limit),
        db.select({ n: sql<number>`count(*)::int` }).from(siteVisit).where(where),
      ]);
      return { total: c?.n ?? 0, hits: rows.map((r): SearchHit => ({ id: r.id, title: `SV-${pad(r.number)} · ${r.name}`, sub: r.address ?? '', to: `/app/site-visits/${r.id}`, updatedAt: r.updatedAt?.toISOString() ?? null, owner: r.owner, phone: r.phone })) };
    }
    case 'documents': {
      const where = and(eq(document.workspaceId, ws), own(ctx, document.createdBy), mine(document.createdBy), recent(document.updatedAt), or(ilike(document.title, like), ilike(document.notes, like)));
      const [rows, [c]] = await Promise.all([
        db.select({ id: document.id, title: document.title, category: document.category, about: sql<string | null>`coalesce((select name from project where id = ${document.projectId}), (select name from deal where id = ${document.dealId}), (select name from lead where id = ${document.leadId}), (select name from contact where id = ${document.contactId}))`, updatedAt: document.updatedAt, owner: ownerName(document.createdBy) }).from(document).where(where).orderBy(desc(document.updatedAt)).limit(o.limit),
        db.select({ n: sql<number>`count(*)::int` }).from(document).where(where),
      ]);
      return { total: c?.n ?? 0, hits: rows.map((r): SearchHit => ({ id: r.id, title: r.title, sub: r.about ?? '', to: `/app/documents/${r.id}`, updatedAt: r.updatedAt?.toISOString() ?? null, owner: r.owner })) };
    }
    case 'notes': {
      // Calls and notes logged on leads and contacts (HubSpot searches notes too), with the words around the match.
      const leadWhere = and(eq(leadActivity.workspaceId, ws), ilike(leadActivity.body, like), isNull(lead.archivedAt), own(ctx, lead.ownerId, lead.createdBy), mine(leadActivity.createdBy), recent(leadActivity.createdAt));
      const contactWhere = and(eq(contactActivity.workspaceId, ws), ilike(contactActivity.body, like), isNull(contact.archivedAt), own(ctx, contact.ownerId, contact.createdBy), mine(contactActivity.createdBy), recent(contactActivity.createdAt));
      const [lr, cr, [lc], [cc]] = await Promise.all([
        db.select({ id: leadActivity.id, recordId: lead.id, name: lead.name, body: leadActivity.body, at: leadActivity.createdAt, owner: ownerName(leadActivity.createdBy) }).from(leadActivity).innerJoin(lead, eq(lead.id, leadActivity.leadId)).where(leadWhere).orderBy(desc(leadActivity.createdAt)).limit(o.limit),
        db.select({ id: contactActivity.id, recordId: contact.id, name: contact.name, body: contactActivity.body, at: contactActivity.createdAt, owner: ownerName(contactActivity.createdBy) }).from(contactActivity).innerJoin(contact, eq(contact.id, contactActivity.contactId)).where(contactWhere).orderBy(desc(contactActivity.createdAt)).limit(o.limit),
        db.select({ n: sql<number>`count(*)::int` }).from(leadActivity).innerJoin(lead, eq(lead.id, leadActivity.leadId)).where(leadWhere),
        db.select({ n: sql<number>`count(*)::int` }).from(contactActivity).innerJoin(contact, eq(contact.id, contactActivity.contactId)).where(contactWhere),
      ]);
      const snippet = (body: string) => {
        const i = body.toLowerCase().indexOf(text.toLowerCase());
        const start = Math.max(0, i - 40);
        return `${start > 0 ? '…' : ''}${body.slice(start, i + text.length + 60)}${i + text.length + 60 < body.length ? '…' : ''}`;
      };
      const hits = [
        ...lr.map((r): SearchHit => ({ id: r.id, title: r.name, sub: snippet(r.body), to: `/app/leads/${r.recordId}`, updatedAt: r.at.toISOString(), owner: r.owner })),
        ...cr.map((r): SearchHit => ({ id: r.id, title: r.name, sub: snippet(r.body), to: `/app/contacts/${r.recordId}`, updatedAt: r.at.toISOString(), owner: r.owner })),
      ]
        .sort((x, y) => (y.updatedAt ?? '').localeCompare(x.updatedAt ?? ''))
        .slice(0, o.limit);
      return { total: (lc?.n ?? 0) + (cc?.n ?? 0), hits };
    }
  }
}
