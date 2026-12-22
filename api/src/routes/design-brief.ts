// The deal's design brief: read and save in one form (Programa and Houzz Pro client questionnaires).
import { and, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { deal, designBrief, lead } from '../db/schema/index.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { notFound } from '../lib/errors.js';

export const briefStyles = ['Modern', 'Contemporary', 'Minimal', 'Indian traditional', 'Indo-modern', 'Scandinavian', 'Industrial', 'Luxury', 'Boho', 'Classic'] as const;

const text = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null);
const briefBody = z.object({
  rooms: z.array(z.string().trim().min(1).max(60)).max(40).default([]),
  styles: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
  household: text(1000),
  lifestyle: text(2000),
  colours: text(500),
  materialsLiked: text(1000),
  avoid: text(1000),
  mustHaves: text(2000),
  storage: text(1000),
  vastu: text(500),
  budget: text(120),
  moveIn: z.iso.date().nullish().transform((v) => v || null),
  references: text(2000),
  notes: text(4000),
});

async function dealFor(ctx: WorkspaceContext, id: string) {
  const p = z.uuid().safeParse(id);
  if (!p.success) throw notFound('Lead');
  const [d] = await db.select().from(deal).where(and(eq(deal.id, p.data), eq(deal.workspaceId, ctx.workspace.id)));
  if (!d) throw notFound('Lead');
  return d;
}

export async function designBriefRoutes(app: FastifyInstance) {
  app.get<{ Params: { id: string } }>('/api/deals/:id/brief', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'deals.view');
    const d = await dealFor(ctx, request.params.id);
    const [brief] = await db.select().from(designBrief).where(eq(designBrief.dealId, d.id));
    // Before the first save, start from what the enquiry already says.
    const [l] = !brief && d.leadId ? await db.select().from(lead).where(eq(lead.id, d.leadId)) : [];
    return { brief: brief ?? null, suggested: l ? { budget: l.budget } : null, styles: briefStyles };
  });

  app.put<{ Params: { id: string } }>('/api/deals/:id/brief', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'deals.edit');
    const d = await dealFor(ctx, request.params.id);
    const body = briefBody.parse(request.body);
    const [row] = await db
      .insert(designBrief)
      .values({ ...body, workspaceId: ctx.workspace.id, dealId: d.id, updatedBy: ctx.user.id })
      .onConflictDoUpdate({ target: designBrief.dealId, set: { ...body, updatedBy: ctx.user.id } })
      .returning();
    return { brief: row };
  });
}
