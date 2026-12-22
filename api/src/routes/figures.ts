import type { FastifyInstance } from 'fastify';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/client.js';
import { requireMember } from '../lib/context.js';
import { contactFigures, dealFigures, invoiceFigures, projectFigures, receivables } from '../lib/figures.js';
import { lead, task } from '../db/schema/index.js';
import { and, count, eq, isNotNull, lt, or } from 'drizzle-orm';
import { leadBase, openLead, overdueTask } from '../lib/counts.js';
import { nowMs, sqlNow } from '../lib/clock.js';
import { workItems } from '../lib/work-items.js';
import { conversations } from './inbox.js';

/**
 * GET /api/figures: the one source of money figures for any page, tile or badge. Pass ids per type
 * (?projects=a,b&deals=c&contacts=d&invoices=e) and get each record's figures; with none, the firm's receivables.
 * Only ids in the caller's firm come back, and each type needs the permission its money needs.
 */
export async function figureRoutes(app: FastifyInstance) {
  app.get('/api/figures', async (request) => {
    const ctx = await requireMember(request);
    const list = z.string().max(4000).optional().transform((v) => (v ? v.split(',').filter((x) => z.uuid().safeParse(x).success).slice(0, 200) : []));
    const q = z.object({ projects: list, deals: list, contacts: list, invoices: list }).parse(request.query);
    const ws = ctx.workspace.id;
    // Keep only ids in this firm.
    const inFirm = async (table: string, ids: string[]) =>
      ids.length ? ((await db.execute(sql`select id from ${sql.raw(table)} where workspace_id = ${ws} and id in (${sql.join(ids.map((i) => sql`${i}`), sql`, `)})`)).rows as Array<{ id: string }>).map((r) => r.id) : [];
    const has = (p: Parameters<typeof ctx.permissions.has>[0]) => ctx.permissions.has(p);
    const [projects, deals, contacts, invoices] = await Promise.all([
      has('costs.view') ? inFirm('project', q.projects).then(projectFigures) : new Map(),
      has('deals.view') ? inFirm('deal', q.deals).then(dealFigures) : new Map(),
      has('invoices.view') ? inFirm('contact', q.contacts).then(contactFigures) : new Map(),
      has('invoices.view') ? inFirm('invoice', q.invoices).then(invoiceFigures) : new Map(),
    ]);
    const none = !q.projects.length && !q.deals.length && !q.contacts.length && !q.invoices.length;
    return {
      projects: Object.fromEntries(projects),
      deals: Object.fromEntries(deals),
      contacts: Object.fromEntries(contacts),
      invoices: Object.fromEntries(invoices),
      receivables: none && has('invoices.view') ? await receivables(ws) : null,
    };
  });

  /**
   * The numbers beside menu items: what is waiting for this person. Each is the same set its page shows:
   * Inbox = chats with an unread reply; Leads = leads to call ("New, not contacted" plus "Overdue follow-ups");
   * Tasks = my late tasks, snags, RFIs and claims (what the Tasks page lists); Invoices = overdue invoices.
   */
  app.get('/api/figures/menu', async (request) => {
    const ctx = await requireMember(request);
    const has = (p: Parameters<typeof ctx.permissions.has>[0]) => ctx.permissions.has(p);
    const [inbox, leads, tasks, invoices] = await Promise.all([
      has('leads.view') ? conversations(ctx).then((rows) => rows.filter((r) => r.unread > 0).length) : 0,
      has('leads.view')
        ? db.select({ n: count() }).from(lead).where(and(leadBase(ctx), or(eq(lead.status, 'new'), and(openLead, isNotNull(lead.nextFollowUpAt), lt(lead.nextFollowUpAt, sqlNow()))))).then((r) => r[0]?.n ?? 0)
        : 0,
      has('tasks.view') ? db.select({ n: count() }).from(task).where(and(eq(task.workspaceId, ctx.workspace.id), eq(task.assignedTo, ctx.user.id), overdueTask())).then(async (r) => {
        // Due dates of snags, RFIs and claims are days, so they are late from the next day (IST).
        const today = new Date(nowMs() + 330 * 60_000).toISOString().slice(0, 10);
        const work = await workItems(ctx, { assignee: ctx.user.id, openOnly: true });
        return (r[0]?.n ?? 0) + work.filter((w) => w.dueDate && w.dueDate < today).length;
      }) : 0,
      has('invoices.view') ? receivables(ctx.workspace.id).then((r) => r.overdue) : 0,
    ]);
    return { inbox, leads, tasks, invoices };
  });
}
