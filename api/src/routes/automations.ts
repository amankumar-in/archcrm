import { isReplay } from '../lib/sent-changes.js';
import { deliverWebhooks } from './developer.js';
import { publicUrl } from '../lib/public-url.js';
import { and, desc, eq, sql } from 'drizzle-orm';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { automation, automationRun } from '../db/schema/index.js';
import { runAutomations } from '../lib/automation.js';
import { assertFeature } from '../lib/features.js';
import { assertCan, requireMember } from '../lib/context.js';
import { badRequest, notFound } from '../lib/errors.js';

const objects = ['lead', 'deal', 'contact', 'project', 'task'] as const;
const action = z.discriminatedUnion('type', [
  z.object({ type: z.literal('assign'), userIds: z.array(z.string()).min(1, 'Choose who to assign.').max(50) }),
  z.object({ type: z.literal('create_task'), title: z.string().trim().min(1, 'Name the task.').max(300), dueInDays: z.number().int().min(0).max(365).nullish(), assignTo: z.string().nullish(), priority: z.enum(['low', 'medium', 'high']).nullish() }),
  z.object({ type: z.literal('update_field'), field: z.string().min(1).max(90), value: z.unknown() }),
  z.object({ type: z.literal('notify'), to: z.string().min(1), message: z.string().trim().min(1, 'Write the message.').max(120) }),
  z.object({ type: z.literal('add_note'), body: z.string().trim().min(1, 'Write the note.').max(4000) }),
  z.object({ type: z.literal('webhook'), url: publicUrl }),
]);
const body = z.object({
  name: z.string().trim().min(1, 'Name the automation.').max(120),
  object: z.enum(objects),
  trigger: z.discriminatedUnion('type', [z.object({ type: z.literal('created') }), z.object({ type: z.literal('updated'), field: z.string().max(90).nullish() }), z.object({ type: z.literal('stage_entered'), stageId: z.uuid('Choose the stage.') })]),
  conditions: z.array(z.object({ field: z.string().min(1).max(90), op: z.enum(['is', 'is_not', 'empty', 'not_empty', 'gt', 'lt', 'contains']), value: z.union([z.string().max(500), z.number()]).nullish() })).max(20).default([]),
  actions: z.array(action).min(1, 'Add at least one action.').max(20),
  enabled: z.boolean().default(true),
});

/** Settings > Automations (HubSpot workflows): list, build, switch on and off, and see each run. */
export async function automationRoutes(app: FastifyInstance) {
  app.get('/api/automations', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const rows = await db
      .select({
        a: automation,
        runs: sql<number>`(select count(*)::int from automation_run r where r.automation_id = "automation"."id")`,
        lastRun: sql<string | null>`(select max(created_at) from automation_run r where r.automation_id = "automation"."id")`,
        failed: sql<number>`(select count(*)::int from automation_run r where r.automation_id = "automation"."id" and r.status = 'failed')`,
      })
      .from(automation)
      .where(eq(automation.workspaceId, ctx.workspace.id))
      .orderBy(desc(automation.createdAt));
    return { automations: rows.map((r) => ({ ...r.a, runs: r.runs, lastRun: r.lastRun, failed: r.failed })) };
  });

  const load = async (workspaceId: string, id: string) => {
    if (!z.uuid().safeParse(id).success) throw notFound('Automation');
    const [a] = await db.select().from(automation).where(and(eq(automation.id, id), eq(automation.workspaceId, workspaceId)));
    if (!a) throw notFound('Automation');
    return a;
  };

  app.get<{ Params: { id: string } }>('/api/automations/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const a = await load(ctx.workspace.id, request.params.id);
    const runs = await db.select().from(automationRun).where(eq(automationRun.automationId, a.id)).orderBy(desc(automationRun.createdAt)).limit(100);
    return { automation: a, runs };
  });

  app.post('/api/automations', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    assertFeature(ctx, 'automations');
    const b = body.parse(request.body);
    if (b.trigger.type === 'stage_entered' && b.object !== 'deal') throw badRequest('Stage triggers are for deals.');
    const [row] = await db.insert(automation).values({ ...b, workspaceId: ctx.workspace.id, createdBy: ctx.user.id }).returning();
    return reply.code(201).send({ automation: row });
  });

  app.put<{ Params: { id: string } }>('/api/automations/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const a = await load(ctx.workspace.id, request.params.id);
    const b = body.parse(request.body);
    const [row] = await db.update(automation).set(b).where(eq(automation.id, a.id)).returning();
    return { automation: row };
  });

  app.patch<{ Params: { id: string } }>('/api/automations/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const a = await load(ctx.workspace.id, request.params.id);
    const b = z.object({ enabled: z.boolean() }).parse(request.body);
    const [row] = await db.update(automation).set({ enabled: b.enabled }).where(eq(automation.id, a.id)).returning();
    return { automation: row };
  });

  app.delete<{ Params: { id: string } }>('/api/automations/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const a = await load(ctx.workspace.id, request.params.id);
    await db.delete(automation).where(eq(automation.id, a.id));
    return reply.code(204).send();
  });
}

/**
 * The trigger point, added on the root app so it sees every route: each create and edit of a lead, deal, contact,
 * project or task runs the firm's automations before the answer goes back.
 */
export function automationHooks(app: FastifyInstance) {
  const watched: Array<[RegExp, (typeof objects)[number], string]> = [
    [/^\/api\/leads(?:\/([0-9a-f-]{36}))?$/, 'lead', 'lead'],
    [/^\/api\/deals(?:\/([0-9a-f-]{36}))?$/, 'deal', 'deal'],
    // An approved move changes the deal just as an edit does.
    [/^\/api\/deals\/([0-9a-f-]{36})\/approval$/, 'deal', 'deal'],
    [/^\/api\/contacts(?:\/([0-9a-f-]{36}))?$/, 'contact', 'contact'],
    [/^\/api\/projects(?:\/([0-9a-f-]{36}))?$/, 'project', 'project'],
    [/^\/api\/tasks(?:\/([0-9a-f-]{36}))?$/, 'task', 'task'],
  ];
  const match = (req: FastifyRequest) => {
    if (req.method !== 'POST' && req.method !== 'PATCH') return null;
    const path = req.url.split('?')[0]!;
    for (const [re, object, table] of watched) {
      const m = re.exec(path);
      if (m && ((req.method === 'POST' && !m[1]) || ((req.method === 'PATCH' || path.endsWith('/approval')) && m[1]))) return { object, table, id: m[1] ?? null };
    }
    return null;
  };
  const rowOf = async (table: string, id: string) => {
    const r = await db.execute(sql`select * from ${sql.raw(`"${table}"`)} where id = ${id}`);
    const x = (r.rows as Array<Record<string, unknown>>)[0];
    if (!x) return null;
    // snake_case → camelCase, so conditions name fields as the app does.
    return Object.fromEntries(Object.entries(x).map(([k, v]) => [k.replace(/_([a-z])/g, (_m, c: string) => c.toUpperCase()), v])) as Record<string, unknown> & { id: string; workspaceId: string };
  };
  app.addHook('preHandler', async (request) => {
    const m = match(request);
    if (m?.id) (request as FastifyRequest & { autoBefore?: unknown }).autoBefore = await rowOf(m.table, m.id);
  });
  app.addHook('onSend', async (request, reply, payload) => {
    const m = match(request);
    // 202: the change waits for approval, so nothing has happened yet.
    if (!m || reply.statusCode >= 300 || reply.statusCode === 202 || isReplay(request)) return payload;
    let id = m.id;
    if (!id && typeof payload === 'string') {
      try {
        const j = JSON.parse(payload) as Record<string, { id?: string } | undefined>;
        id = j[m.object]?.id ?? null;
      } catch {
        id = null;
      }
    }
    if (!id) return payload;
    const after = await rowOf(m.table, id);
    if (after) {
      const before = (request as FastifyRequest & { autoBefore?: Record<string, unknown> & { id: string } }).autoBefore ?? null;
      if (request.url.includes('/approval') && before?.stageId === after.stageId) return payload;
      const actorId = (request as FastifyRequest & { user?: { id: string } }).user?.id ?? null;
      await runAutomations({ workspaceId: after.workspaceId, actorId, object: m.object, event: m.id ? 'updated' : 'created', before, after });
      // Webhook subscribers (Zapier, Make, the firm's own systems) hear about the same change.
      const events = [`${m.object}.${m.id ? 'updated' : 'created'}`];
      if (m.object === 'deal' && before && before.stageId !== after.stageId) {
        events.push('deal.stage_changed');
        const [st] = (await db.execute(sql`select kind from pipeline_stage where id = ${after.stageId as string}`)).rows as Array<{ kind: string }>;
        if (st?.kind === 'won') events.push('deal.won');
      }
      void deliverWebhooks(after.workspaceId, events, after, request.log).catch(() => undefined);
    }
    return payload;
  });
}
