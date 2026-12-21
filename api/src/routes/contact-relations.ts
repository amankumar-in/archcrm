// Contact relationships (HubSpot's association labels between contacts): who is whose spouse, which architect a client
// came through, who referred whom. Seen from both contacts, each with its own wording.
import { and, eq, or, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { contactRelation } from '../db/schema/index.js';
import { assertCan, requireMember } from '../lib/context.js';
import { badRequest, notFound } from '../lib/errors.js';
import { loadContact } from './contacts.js';

/** Each label and how it reads from the other contact. */
export const relationLabels = {
  spouse: { label: 'Spouse', reverse: 'spouse' },
  family: { label: 'Family', reverse: 'family' },
  architect_for: { label: 'Architect for', reverse: 'client_of' },
  client_of: { label: 'Client of', reverse: 'architect_for' },
  referred: { label: 'Referred', reverse: 'referred_by' },
  referred_by: { label: 'Referred by', reverse: 'referred' },
  colleague: { label: 'Works with', reverse: 'colleague' },
  supplies_to: { label: 'Supplies to', reverse: 'buys_from' },
  buys_from: { label: 'Buys from', reverse: 'supplies_to' },
} as const;
type RelationKey = keyof typeof relationLabels;
const keys = Object.keys(relationLabels) as [RelationKey, ...RelationKey[]];

export async function contactRelationRoutes(app: FastifyInstance) {
  app.get<{ Params: { id: string } }>('/api/contacts/:id/relations', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'contacts.view');
    const c = await loadContact(ctx, request.params.id);
    const rows = (
      await db.execute(sql`
        select r.id, r.label, r.from_id = ${c.id} as outgoing, o.id as other_id, o.name, o.company, o.type, o.phone
        from contact_relation r join contact o on o.id = case when r.from_id = ${c.id} then r.to_id else r.from_id end
        where r.workspace_id = ${ctx.workspace.id} and (r.from_id = ${c.id} or r.to_id = ${c.id}) and o.archived_at is null
        order by r.created_at`)
    ).rows as Array<{ id: string; label: RelationKey; outgoing: boolean; other_id: string; name: string; company: string | null; type: string; phone: string | null }>;
    return {
      labels: Object.entries(relationLabels).map(([key, v]) => ({ key, label: v.label })),
      relations: rows.map((r) => {
        // Read from this contact's side: the stored label if it starts here, else the reverse.
        const key = r.outgoing ? r.label : (relationLabels[r.label]?.reverse ?? r.label);
        return { id: r.id, label: key, labelText: relationLabels[key as RelationKey]?.label ?? key, contact: { id: r.other_id, name: r.name, company: r.company, type: r.type, phone: r.phone } };
      }),
    };
  });

  app.post<{ Params: { id: string } }>('/api/contacts/:id/relations', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'contacts.edit');
    const c = await loadContact(ctx, request.params.id);
    const b = z.object({ contactId: z.uuid(), label: z.enum(keys) }).parse(request.body);
    if (b.contactId === c.id) throw badRequest('Choose another contact.');
    const other = await loadContact(ctx, b.contactId);
    // The same link stated from the other side is the same link.
    const [dup] = await db
      .select({ id: contactRelation.id })
      .from(contactRelation)
      .where(or(and(eq(contactRelation.fromId, c.id), eq(contactRelation.toId, other.id), eq(contactRelation.label, b.label)), and(eq(contactRelation.fromId, other.id), eq(contactRelation.toId, c.id), eq(contactRelation.label, relationLabels[b.label].reverse))));
    if (dup) throw badRequest('These contacts are already linked this way.');
    const [row] = await db.insert(contactRelation).values({ workspaceId: ctx.workspace.id, fromId: c.id, toId: other.id, label: b.label, createdBy: ctx.user.id }).returning();
    return reply.code(201).send({ relation: row });
  });

  app.delete<{ Params: { id: string; relationId: string } }>('/api/contacts/:id/relations/:relationId', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'contacts.edit');
    const c = await loadContact(ctx, request.params.id);
    if (!z.uuid().safeParse(request.params.relationId).success) throw notFound('Link');
    await db.delete(contactRelation).where(and(eq(contactRelation.id, request.params.relationId), eq(contactRelation.workspaceId, ctx.workspace.id), or(eq(contactRelation.fromId, c.id), eq(contactRelation.toId, c.id))));
    return { ok: true };
  });
}
