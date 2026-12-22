import { and, asc, eq, isNull } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { siteVisit, visitChecklist } from '../db/schema/index.js';
import { assertFeature } from '../lib/features.js';
import { assertCan, requireMember } from '../lib/context.js';
import { badRequest, notFound } from '../lib/errors.js';
import { changedElsewhere, mergeEdit } from '../lib/merge-edit.js';
import { loadVisit } from './visits.js';

const item = z.object({
  id: z.string().trim().min(1).max(40),
  label: z.string().trim().min(1, 'Write each item.').max(200),
  type: z.enum(['check', 'text', 'number', 'choice', 'photo']),
  options: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
  unit: z.string().trim().max(20).nullish(),
  required: z.boolean().default(false),
});
const body = z.object({ name: z.string().trim().min(1, 'Name the checklist.').max(120), purposes: z.array(z.string().max(40)).max(20).default([]), items: z.array(item).min(1, 'Add at least one item.').max(100) });

/** Settings > Site checklists and filling them in on a visit (the plan's site-survey forms). */
export async function checklistRoutes(app: FastifyInstance) {
  app.get('/api/visit-checklists', async (request) => {
    const ctx = await requireMember(request);
    const rows = await db.select().from(visitChecklist).where(and(eq(visitChecklist.workspaceId, ctx.workspace.id), isNull(visitChecklist.archivedAt))).orderBy(asc(visitChecklist.name));
    return { checklists: rows };
  });
  app.post('/api/visit-checklists', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    assertFeature(ctx, 'siteChecklists');
    const b = body.parse(request.body);
    const [row] = await db.insert(visitChecklist).values({ ...b, workspaceId: ctx.workspace.id }).returning();
    return reply.code(201).send({ checklist: row });
  });
  const load = async (workspaceId: string, id: string) => {
    if (!z.uuid().safeParse(id).success) throw notFound('Checklist');
    const [c] = await db.select().from(visitChecklist).where(and(eq(visitChecklist.id, id), eq(visitChecklist.workspaceId, workspaceId)));
    if (!c) throw notFound('Checklist');
    return c;
  };
  app.put<{ Params: { id: string } }>('/api/visit-checklists/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const c = await load(ctx.workspace.id, request.params.id);
    const [row] = await db.update(visitChecklist).set(body.parse(request.body)).where(eq(visitChecklist.id, c.id)).returning();
    return { checklist: row };
  });
  app.delete<{ Params: { id: string } }>('/api/visit-checklists/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const c = await load(ctx.workspace.id, request.params.id);
    await db.update(visitChecklist).set({ archivedAt: new Date() }).where(eq(visitChecklist.id, c.id));
    return reply.code(204).send();
  });

  /** Save answers for one checklist on a visit; required items must be answered once the checklist is marked done. */
  app.put<{ Params: { id: string; checklistId: string } }>('/api/site-visits/:id/checklists/:checklistId', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'site_visits.edit');
    const v = await loadVisit(ctx, request.params.id);
    const c = await load(ctx.workspace.id, request.params.checklistId);
    const b = z.object({ answers: z.record(z.string().max(40), z.union([z.string().max(2000), z.number(), z.boolean(), z.array(z.string().max(80)).max(20), z.null()])), done: z.boolean().default(false), base: z.record(z.string(), z.unknown()).optional(), force: z.boolean().optional() }).parse(request.body);
    const answers: Record<string, unknown> = {};
    for (const it of c.items) {
      const a = b.answers[it.id];
      if (a === undefined || a === null || a === '') continue;
      if (it.type === 'check') answers[it.id] = Boolean(a);
      else if (it.type === 'number') {
        const n = Number(a);
        if (!Number.isFinite(n)) throw badRequest(`${it.label}: enter a number.`);
        answers[it.id] = n;
      } else if (it.type === 'choice') {
        if (!(it.options ?? []).includes(String(a))) throw badRequest(`${it.label}: choose one of the options.`);
        answers[it.id] = String(a);
      } else if (it.type === 'photo') answers[it.id] = typeof a === 'boolean' ? a : (Array.isArray(a) ? a : [String(a)]).filter((x) => z.uuid().safeParse(x).success);
      else answers[it.id] = String(a).trim();
    }
    // Two people filling the same checklist: each keeps their own items, and an item both answered differently is asked about.
    return db.transaction(async (tx) => {
    const [locked] = await tx.select({ checklists: siteVisit.checklists }).from(siteVisit).where(eq(siteVisit.id, v.id)).for('update');
    const all = locked?.checklists ?? {};
    const saved = { ...(all[c.id] ?? {}) } as Record<string, unknown>;
    let done = b.done;
    if (b.base) {
      const mine = Object.fromEntries(c.items.map((it) => [it.id, answers[it.id] ?? null]));
      const base = Object.fromEntries(c.items.map((it) => [it.id, b.base![it.id] ?? null]));
      const { set, clashes } = mergeEdit(saved, mine, base, b.force);
      if (clashes.length) {
        const label = new Map(c.items.map((it) => [it.id, it.label]));
        throw changedElsewhere(`Someone else also answered ${clashes.length === 1 ? 'this item' : 'these items'} on ${c.name}.`, { kind: 'fields', canForce: true, clashes: clashes.map((x) => ({ ...x, field: label.get(x.field) ?? x.field })) });
      }
      for (const it of c.items) {
        const value = it.id in set ? set[it.id] : saved[it.id];
        if (value === null || value === undefined) delete answers[it.id];
        else answers[it.id] = value;
      }
      done = b.done || Boolean(saved._done);
    }
    if (b.done) {
      const missing = c.items.filter((it) => it.required && (answers[it.id] === undefined || answers[it.id] === false || (Array.isArray(answers[it.id]) && !(answers[it.id] as unknown[]).length)));
      if (missing.length) throw badRequest(`Still to do: ${missing.map((m) => m.label).join(', ')}.`);
    }
    const next = { ...all, [c.id]: { ...answers, _done: done } };
    await tx.update(siteVisit).set({ checklists: next }).where(eq(siteVisit.id, v.id));
    return { checklists: next };
    });
  });
}
