// Two records for one person: find them (same phone, email or name) and merge them into one, keeping every call, visit,
// quotation, file and task. Contacts already merge this way; leads get the same.
import { and, eq, isNull, ne, or, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { deal, lead, leadActivity } from '../db/schema/index.js';
import { now } from '../lib/clock.js';
import { assertCan, requireMember } from '../lib/context.js';
import { badRequest } from '../lib/errors.js';
import { loadLead } from './leads.js';

const no = (n: number) => `L-${String(n).padStart(4, '0')}`;

/** Tables whose rows simply move to the lead that stays. */
const moves = ['calendar_event', 'campaign_recipient', 'capture_event', 'consent_record', 'custom_record', 'document', 'lead_activity', 'project', 'quotation', 'sequence_enrollment', 'site_visit', 'social_chat', 'task'] as const;

export async function leadMergeRoutes(app: FastifyInstance) {
  app.get<{ Params: { id: string } }>('/api/leads/:id/duplicates', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'leads.view');
    const me = await loadLead(ctx, request.params.id);
    const same = [
      me.phone ? sql`right(regexp_replace(coalesce(${lead.phone}, ''), '\\D', '', 'g'), 10) = right(regexp_replace(${me.phone}, '\\D', '', 'g'), 10) and length(regexp_replace(${me.phone}, '\\D', '', 'g')) >= 8` : undefined,
      me.email ? sql`lower(${lead.email}) = lower(${me.email})` : undefined,
      sql`lower(trim(${lead.name})) = lower(trim(${me.name}))`,
    ];
    const rows = await db
      .select({ id: lead.id, number: lead.number, name: lead.name, phone: lead.phone, email: lead.email, createdAt: lead.createdAt })
      .from(lead)
      .where(and(eq(lead.workspaceId, ctx.workspace.id), ne(lead.id, me.id), isNull(lead.archivedAt), or(...same)))
      .limit(5);
    return { duplicates: rows };
  });

  app.post<{ Params: { id: string } }>('/api/leads/:id/merge', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'leads.edit');
    const { otherId } = z.object({ otherId: z.uuid() }).parse(request.body);
    const keep = await loadLead(ctx, request.params.id);
    const other = await loadLead(ctx, otherId);
    if (keep.id === other.id) throw badRequest('Choose a different lead to merge.');
    const deals = await db.select({ id: deal.id, leadId: deal.leadId }).from(deal).where(or(eq(deal.leadId, keep.id), eq(deal.leadId, other.id)));
    const theirs = deals.find((d) => d.leadId === other.id);
    if (theirs && deals.length > 1) throw badRequest(`Both ${no(keep.number)} and ${no(other.number)} are in the pipeline. Mark one as lost first, then merge the other way round.`);
    await db.transaction(async (tx) => {
      for (const t of moves) await tx.execute(sql`update ${sql.identifier(t)} set lead_id = ${keep.id} where lead_id = ${other.id}`);
      if (theirs) await tx.update(deal).set({ leadId: keep.id }).where(eq(deal.id, theirs.id));
      // One per lead: the one that stays wins.
      await tx.execute(sql`update questionnaire set lead_id = ${keep.id} where lead_id = ${other.id} and not exists (select 1 from questionnaire q where q.lead_id = ${keep.id})`);
      await tx.execute(sql`delete from record_summary where lead_id = ${other.id}`);
      await tx.execute(sql`update ad_conversion_sent a set lead_id = ${keep.id} where a.lead_id = ${other.id} and not exists (select 1 from ad_conversion_sent b where b.lead_id = ${keep.id} and b.platform = a.platform and b.event_name = a.event_name)`);
      // What the one that stays is missing is taken from the other.
      const gaps = Object.fromEntries((['email', 'phone', 'altPhone', 'contactId', 'city', 'locality', 'service', 'propertyType', 'configuration', 'budget', 'ownerId'] as const).filter((k) => !keep[k] && other[k]).map((k) => [k, other[k]]));
      const requirements = [keep.requirements, other.requirements].filter(Boolean).join('\n') || null;
      const altPhone = keep.altPhone ?? (other.phone && other.phone !== keep.phone ? other.phone : other.altPhone);
      await tx.update(lead).set({ ...gaps, ...(altPhone ? { altPhone } : {}), requirements }).where(eq(lead.id, keep.id));
      await tx.update(lead).set({ archivedAt: now() }).where(eq(lead.id, other.id));
      await tx.insert(leadActivity).values({ workspaceId: ctx.workspace.id, leadId: keep.id, type: 'status', body: `Merged ${no(other.number)} ${other.name} into this lead`, createdBy: ctx.user.id });
    });
    return { ok: true };
  });
}
