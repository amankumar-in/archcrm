// Restore records and property history for leads and contacts (HubSpot): one place for both objects.
import { and, desc, eq, gt, isNotNull, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { contact, deal, deletedDeal, lead, propertyChange, user } from '../db/schema/index.js';
import { assertCan, requireMember } from '../lib/context.js';
import { notFound } from '../lib/errors.js';
import { sqlNow } from '../lib/clock.js';
import { restoreDeletedDeal } from './deals.js';

const objectOf = z.enum(['leads', 'contacts']);

export async function recordRoutes(app: FastifyInstance) {
  /** Restore records: leads or contacts deleted (archived) in the last 90 days, with who deleted them and when. */
  app.get<{ Params: { object: string } }>('/api/records/:object/deleted', async (request) => {
    const ctx = await requireMember(request);
    const obj = objectOf.parse(request.params.object);
    assertCan(ctx, obj === 'leads' ? 'leads.delete' : 'contacts.delete');
    const t = obj === 'leads' ? lead : contact;
    const rows = await db
      .select({ id: t.id, number: t.number, name: t.name, deletedAt: t.archivedAt, deletedBy: user.name })
      .from(t)
      .leftJoin(user, eq(user.id, t.archivedBy))
      .where(
        and(
          eq(t.workspaceId, ctx.workspace.id),
          isNotNull(t.archivedAt),
          gt(t.archivedAt, sql`${sqlNow()} - interval '90 days'`),
          // A contact merged into another is not "deleted": the merge cannot be undone here.
          obj === 'contacts' ? sql`coalesce(${contact.notes}, '') not like 'Merged into %'` : undefined,
        ),
      )
      .orderBy(desc(t.archivedAt))
      .limit(500);
    if (obj === 'contacts') return { records: rows };
    // A lead in the pipeline may have been archived, or its deal deleted, on its own; the same list brings those back.
    const [archived, deleted] = await Promise.all([
      db
        .select({ id: deal.id, number: sql<number>`coalesce(${lead.number}, ${deal.number})`, name: sql<string>`coalesce(${lead.name}, ${deal.name})`, deletedAt: deal.archivedAt })
        .from(deal)
        .leftJoin(lead, eq(lead.id, deal.leadId))
        .where(and(eq(deal.workspaceId, ctx.workspace.id), gt(deal.archivedAt, sql`${sqlNow()} - interval '90 days'`), sql`(${lead.id} is null or (${lead.status} = 'converted' and ${lead.archivedAt} is null))`))
        .limit(500),
      db
        .select({ id: deletedDeal.id, number: deletedDeal.number, name: deletedDeal.name, deletedAt: deletedDeal.deletedAt, deletedBy: user.name })
        .from(deletedDeal)
        .leftJoin(user, eq(user.id, deletedDeal.deletedBy))
        .where(and(eq(deletedDeal.workspaceId, ctx.workspace.id), gt(deletedDeal.deletedAt, sql`${sqlNow()} - interval '30 days'`)))
        .limit(500),
    ]);
    const all = [...rows, ...archived.map((r) => ({ ...r, deletedBy: null })), ...deleted];
    return { records: all.sort((a, b) => +new Date(b.deletedAt!) - +new Date(a.deletedAt!)) };
  });

  app.post<{ Params: { object: string } }>('/api/records/:object/restore', async (request) => {
    const ctx = await requireMember(request);
    const obj = objectOf.parse(request.params.object);
    assertCan(ctx, obj === 'leads' ? 'leads.delete' : 'contacts.delete');
    const { ids } = z.object({ ids: z.array(z.uuid()).min(1).max(500) }).parse(request.body);
    const t = obj === 'leads' ? lead : contact;
    let restored = 0;
    for (const id of ids) {
      if (obj === 'leads') {
        // The deal archived with its lead, at the same moment, comes back with it.
        const [was] = await db.select({ at: lead.archivedAt }).from(lead).where(and(eq(lead.id, id), eq(lead.workspaceId, ctx.workspace.id)));
        if (was?.at) await db.update(deal).set({ archivedAt: null }).where(and(eq(deal.leadId, id), eq(deal.archivedAt, was.at)));
        if (!was) {
          const own = await db.update(deal).set({ archivedAt: null }).where(and(eq(deal.id, id), eq(deal.workspaceId, ctx.workspace.id), isNotNull(deal.archivedAt))).returning({ id: deal.id });
          if (own.length || (await restoreDeletedDeal(ctx, id)) === true) restored += 1;
          continue;
        }
      }
      const done = await db.update(t).set({ archivedAt: null, archivedBy: null }).where(and(eq(t.id, id), eq(t.workspaceId, ctx.workspace.id), isNotNull(t.archivedAt))).returning({ id: t.id });
      restored += done.length;
    }
    return { restored };
  });

  /** A record's property history, newest first: property, old and new value, who, when, and how. */
  app.get<{ Params: { object: string; id: string } }>('/api/records/:object/:id/history', async (request) => {
    const ctx = await requireMember(request);
    const obj = objectOf.parse(request.params.object);
    assertCan(ctx, obj === 'leads' ? 'leads.view' : 'contacts.view');
    const id = z.uuid().safeParse(request.params.id);
    if (!id.success) throw notFound('Record');
    const rows = await db
      .select({ id: propertyChange.id, property: propertyChange.property, oldValue: propertyChange.oldValue, newValue: propertyChange.newValue, source: propertyChange.source, changedAt: propertyChange.changedAt, changedBy: user.name })
      .from(propertyChange)
      .leftJoin(user, eq(user.id, propertyChange.changedBy))
      .where(and(eq(propertyChange.workspaceId, ctx.workspace.id), eq(propertyChange.recordId, id.data)))
      .orderBy(desc(propertyChange.changedAt))
      .limit(500);
    return { history: rows };
  });
}
