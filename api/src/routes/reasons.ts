import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { closeReason } from '../db/schema/index.js';
import { assertCan, requireMember } from '../lib/context.js';
import { badRequest } from '../lib/errors.js';
import { nowMs, sqlNow } from '../lib/clock.js';
import { ownersFor } from './reports.js';

const kind = z.enum(['unqualified', 'lost']);

/** The firm's reasons for unqualified leads and lost deals, edited in Settings (spec step 7). */
export async function reasonRoutes(app: FastifyInstance) {
  app.get('/api/close-reasons', async (request) => {
    const ctx = await requireMember(request);
    const q = z.object({ kind }).parse(request.query);
    const reasons = await db
      .select()
      .from(closeReason)
      .where(and(eq(closeReason.workspaceId, ctx.workspace.id), eq(closeReason.kind, q.kind), eq(closeReason.archived, false)))
      .orderBy(asc(closeReason.position));
    return { reasons };
  });

  app.post('/api/close-reasons', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const body = z.object({ kind, label: z.string().trim().min(1).max(80) }).parse(request.body);
    const key = `${body.label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || 'reason'}_${nowMs().toString(36)}`;
    const [max] = await db.select({ p: sql<number>`coalesce(max(${closeReason.position}), -1)::int` }).from(closeReason).where(and(eq(closeReason.workspaceId, ctx.workspace.id), eq(closeReason.kind, body.kind)));
    const [row] = await db.insert(closeReason).values({ workspaceId: ctx.workspace.id, kind: body.kind, key, label: body.label, position: (max?.p ?? -1) + 1 }).returning();
    return reply.code(201).send({ reason: row });
  });

  app.patch<{ Params: { id: string } }>('/api/close-reasons/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const body = z.object({ label: z.string().trim().min(1).max(80), position: z.number().int() }).partial().parse(request.body);
    const [row] = await db.update(closeReason).set(body).where(and(eq(closeReason.id, request.params.id), eq(closeReason.workspaceId, ctx.workspace.id))).returning();
    if (!row) throw badRequest('That reason does not exist.');
    return { reason: row };
  });

  /** Removing a reason hides it from the lists; records that used it keep it for reports. */
  app.delete<{ Params: { id: string } }>('/api/close-reasons/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    await db.update(closeReason).set({ archived: true }).where(and(eq(closeReason.id, request.params.id), eq(closeReason.workspaceId, ctx.workspace.id)));
    return reply.code(204).send();
  });

  /** Why leads and deals close, by source and stage, and who deals were lost to (spec step 7 reports). */
  app.get('/api/reports/lost', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'reports.view');
    // Read either over the report's own dates and person, or over the last so many days.
    const q = z.object({ days: z.coerce.number().int().min(1).max(730).default(90), from: z.iso.date().optional(), to: z.iso.date().optional(), owner: z.string().optional() }).parse(request.query);
    const owners = ownersFor(ctx, q.owner);
    const mine = (col: ReturnType<typeof sql>) => (owners ? sql`and ${inArray(col, owners)}` : sql``);
    const between = (col: ReturnType<typeof sql>) =>
      q.from && q.to
        ? sql`${col} >= ((${q.from})::date)::timestamp at time zone 'Asia/Kolkata' and ${col} < ((${q.to})::date + 1)::timestamp at time zone 'Asia/Kolkata'`
        : sql`${col} > ${since}`;
    const ws = ctx.workspace.id;
    const rows = async (query: ReturnType<typeof sql>) => ((await db.execute(query)) as unknown as { rows: Array<Record<string, unknown>> }).rows;
    const since = sql`${sqlNow()} - (${q.days} || ' days')::interval`;
    const [byUnqualified, byLost, lostBySource, lostByStage, lostTo, notNow, winBack] = await Promise.all([
      rows(sql`select coalesce(r.label, l.unqualified_reason, 'Not given') as reason, count(*)::int as n from lead l left join close_reason r on r.workspace_id = l.workspace_id and r.kind = 'unqualified' and r.key = l.unqualified_reason
        where l.workspace_id = ${ws} and l.status = 'unqualified' and ${between(sql`l.updated_at`)} ${mine(sql`l.owner_id`)} group by 1 order by 2 desc`),
      rows(sql`select coalesce(r.label, d.lost_reason, 'Not given') as reason, count(*)::int as n, coalesce(sum(d.value), 0)::float as value from deal d join pipeline_stage s on s.id = d.stage_id
        left join close_reason r on r.workspace_id = d.workspace_id and r.kind = 'lost' and r.key = d.lost_reason
        where d.workspace_id = ${ws} and s.kind = 'lost' and ${between(sql`d.closed_at`)} ${mine(sql`d.owner_id`)} group by 1 order by 2 desc`),
      rows(sql`select l.source, count(*)::int as n from deal d join pipeline_stage s on s.id = d.stage_id join lead l on l.id = d.lead_id
        where d.workspace_id = ${ws} and s.kind = 'lost' and ${between(sql`d.closed_at`)} ${mine(sql`d.owner_id`)} group by 1 order by 2 desc`),
      rows(sql`select coalesce((select a.body from deal_activity a where a.deal_id = d.id and a.type = 'stage' and a.body like 'Moved from % to %' order by a.created_at desc limit 1), '') as moved, count(*)::int as n
        from deal d join pipeline_stage s on s.id = d.stage_id where d.workspace_id = ${ws} and s.kind = 'lost' and ${between(sql`d.closed_at`)} ${mine(sql`d.owner_id`)} group by 1 order by 2 desc limit 20`),
      rows(sql`select d.lost_to as competitor, count(*)::int as n, coalesce(sum(d.value), 0)::float as value from deal d where d.workspace_id = ${ws} and d.lost_to is not null and ${between(sql`d.closed_at`)} ${mine(sql`d.owner_id`)} group by 1 order by 2 desc`),
      rows(sql`select count(*)::int as n from lead where workspace_id = ${ws} and status = 'not_now'`),
      rows(sql`select d.id, d.number, d.name, d.value::float as value, d.revisit_on as "revisitOn" from deal d join pipeline_stage s on s.id = d.stage_id
        where d.workspace_id = ${ws} and s.kind = 'lost' and d.revisit_on is not null order by d.revisit_on limit 50`),
    ]);
    const stageOf = (moved: unknown) => /^Moved from (.+?) to /.exec(String(moved))?.[1] ?? 'Unknown';
    const stages = new Map<string, number>();
    for (const r of lostByStage) stages.set(stageOf(r.moved), (stages.get(stageOf(r.moved)) ?? 0) + Number(r.n));
    return { byUnqualified, byLost, lostBySource, lostByStage: [...stages.entries()].map(([stage, n]) => ({ stage, n })), lostTo, notNow: Number(notNow[0]?.n ?? 0), winBack };
  });
}
