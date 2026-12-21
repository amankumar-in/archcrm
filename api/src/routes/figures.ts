import type { FastifyInstance } from 'fastify';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/client.js';
import { requireMember } from '../lib/context.js';
import { contactFigures, dealFigures, invoiceFigures, projectFigures, receivables } from '../lib/figures.js';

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
}
