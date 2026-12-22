// A lead's next follow-up is something to do, so Tasks lists it: "Call <name>" on its day, for its owner. It stays
// one fact, lead.nextFollowUpAt; a lead in the pipeline has a real task instead.
import { and, asc, eq, ilike, inArray, isNotNull, isNull, lt, notInArray, or, type SQL } from 'drizzle-orm';
import { db } from '../db/client.js';
import { lead, user } from '../db/schema/index.js';
import { likeTerm } from './search.js';
import { leadBase } from './counts.js';
import type { WorkspaceContext } from './context.js';

export async function followUps(ctx: WorkspaceContext, opts: { assignee?: string | string[] | 'none'; createdBy?: string; q?: string; before?: Date } = {}) {
  if (!ctx.permissions.has('leads.view')) return [];
  const word = opts.q?.trim().replace(/^call\s*/i, '');
  const filters: (SQL | undefined)[] = [
    leadBase(ctx),
    // A lead set aside has its re-engage date here: that is a call to make too.
    notInArray(lead.status, ['converted', 'unqualified']),
    isNotNull(lead.nextFollowUpAt),
    opts.assignee === 'none' ? isNull(lead.ownerId) : opts.assignee ? inArray(lead.ownerId, [opts.assignee].flat()) : undefined,
    opts.createdBy ? eq(lead.createdBy, opts.createdBy) : undefined,
    word ? or(ilike(lead.name, likeTerm(word)), ilike(lead.phone, likeTerm(word))) : undefined,
    opts.before ? lt(lead.nextFollowUpAt, opts.before) : undefined,
  ];
  return db
    .select({ id: lead.id, number: lead.number, name: lead.name, phone: lead.phone, at: lead.nextFollowUpAt, ownerId: lead.ownerId, ownerName: user.name, ownerImage: user.image, createdAt: lead.createdAt, updatedAt: lead.updatedAt })
    .from(lead)
    .leftJoin(user, eq(user.id, lead.ownerId))
    .where(and(...filters))
    .orderBy(asc(lead.nextFollowUpAt))
    .limit(500);
}
