import formbody from '@fastify/formbody';
import { isReplay } from '../lib/sent-changes.js';
import { deliverWebhooks } from './developer.js';
import { publicUrl } from '../lib/public-url.js';
import { randomBytes } from 'node:crypto';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { automation, automationRun, leadSource, membership, pipelineStage, pipeline, testOps, type AutomationAction, type AutomationTrigger } from '../db/schema/index.js';
import { automationsIdle, MANAGER, runAutomations } from '../lib/automation.js';
import { hookFields, receiveHook } from '../lib/automation-hook.js';
import { isDateField } from '../lib/automation-schedule.js';
import { campaignFields } from '../lib/campaign-audience.js';
import { now } from '../lib/clock.js';
import { env } from '../env.js';
import { campaignTemplates, waAccount } from '../lib/whatsapp.js';
import { rateLimit } from './public.js';
import { assertFeature } from '../lib/features.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, HttpError, notFound } from '../lib/errors.js';
import { rowOf } from '../lib/validation.js';

const objects = ['lead', 'deal', 'contact', 'project', 'task'] as const;
const action = z.discriminatedUnion('type', [
  z.object({ type: z.literal('assign'), userIds: z.array(z.string()).min(1, 'Choose who to assign.').max(50) }),
  z.object({ type: z.literal('create_task'), title: z.string().trim().min(1, 'Name the task.').max(300), dueInDays: z.number().int().min(0).max(365).nullish(), assignTo: z.string().nullish(), priority: z.enum(['low', 'medium', 'high']).nullish() }),
  z.object({ type: z.literal('update_field'), field: z.string().min(1).max(90), value: z.unknown() }),
  z.object({ type: z.literal('notify'), to: z.string().min(1), message: z.string().trim().min(1, 'Write the message.').max(120) }),
  z.object({ type: z.literal('add_note'), body: z.string().trim().min(1, 'Write the note.').max(4000) }),
  z.object({ type: z.literal('webhook'), url: publicUrl }),
  z.object({
    type: z.literal('whatsapp'),
    template: z.object({
      name: z.string().min(1, 'Choose a WhatsApp template.').max(512),
      language: z.string().min(1).max(20),
      params: z
        .array(
          z
            .object({ kind: z.enum(['field', 'text']), value: z.string().trim().min(1, 'Fill in every blank in the WhatsApp message.').max(500), fallback: z.string().trim().max(200).nullish() })
            .refine((p) => p.kind === 'text' || (campaignFields as readonly string[]).includes(p.value), 'Choose what fills this blank.'),
        )
        .max(30),
    }),
  }),
  z.object({ type: z.literal('email'), subject: z.string().trim().min(1, 'Write the e-mail subject.').max(200), body: z.string().trim().min(1, 'Write the e-mail.').max(8000) }),
  z.object({ type: z.literal('approval'), to: z.array(z.string().min(1)).min(1, 'Choose who to ask for approval.').max(20), message: z.string().trim().min(1, 'Write what you want approved.').max(500) }),
]);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Choose a time.');
const body = z.object({
  name: z.string().trim().min(1, 'Name the automation.').max(120),
  object: z.enum(objects),
  trigger: z.discriminatedUnion('type', [
    z.object({ type: z.literal('created') }), z.object({ type: z.literal('updated'), field: z.string().max(90).nullish() }), z.object({ type: z.literal('stage_entered'), stageId: z.uuid('Choose the stage.') }),
    z.object({ type: z.literal('date'), field: z.string().min(1, 'Choose the date.').max(90), days: z.number().int().min(-365, 'Choose up to 365 days.').max(365, 'Choose up to 365 days.'), time, yearly: z.boolean().optional() }),
    z.object({ type: z.literal('in_stage'), stageId: z.uuid('Choose the stage.'), days: z.number().int().min(1, 'Choose at least 1 day.').max(365, 'Choose up to 365 days.'), time }),
    z.object({ type: z.literal('form_submitted'), formId: z.uuid().nullish() }),
    z.object({ type: z.literal('webhook'), by: z.enum(['phone', 'email', 'id']), field: z.string().trim().max(200).default('') }),
  ]),
  conditions: z.array(z.object({ field: z.string().min(1).max(90), op: z.enum(testOps), value: z.union([z.string().max(500), z.number()]).nullish() })).max(20).default([]),
  actions: z.array(action).min(1, 'Add at least one action.').max(20),
  enabled: z.boolean().default(true),
});

type Body = z.infer<typeof body>;
const newToken = () => randomBytes(24).toString('base64url');
const hookUrl = (token: string | null) => (token ? `${(env.PUBLIC_API_URL ?? env.BETTER_AUTH_URL).replace(/\/$/, '')}/api/automation-hooks/${token}` : null);
const out = ({ hookToken, ...a }: typeof automation.$inferSelect) => ({ ...a, hookUrl: hookUrl(hookToken) });

/** Checks everything a start or a step points at, and keeps a template's text as WhatsApp has it now. */
async function checked(ctx: WorkspaceContext, b: Body, before?: typeof automation.$inferSelect): Promise<{ trigger: AutomationTrigger; actions: AutomationAction[] }> {
  const ws = ctx.workspace.id;
  const t = b.trigger;
  if ((t.type === 'stage_entered' || t.type === 'in_stage') && b.object !== 'deal') throw badRequest('Stage triggers are for leads in the pipeline.');
  if (t.type === 'in_stage') {
    const [st] = await db.select({ id: pipelineStage.id }).from(pipelineStage).innerJoin(pipeline, eq(pipeline.id, pipelineStage.pipelineId)).where(and(eq(pipelineStage.id, t.stageId), eq(pipeline.workspaceId, ws)));
    if (!st) throw badRequest('Choose the stage.');
  }
  if (t.type === 'date' && !(await isDateField(ws, b.object, t.field))) throw badRequest('Choose the date.');
  if (t.type === 'form_submitted') {
    if (b.object !== 'lead') throw badRequest('Website forms add leads. Choose Lead as the record.');
    if (t.formId) {
      const [f] = await db.select({ id: leadSource.id }).from(leadSource).where(and(eq(leadSource.id, t.formId), eq(leadSource.workspaceId, ws), eq(leadSource.kind, 'website_form')));
      if (!f) throw badRequest('Choose the form.');
    }
  }
  if (t.type === 'webhook' && b.object === 'task' && t.by !== 'id') throw badRequest('Tasks can only be found by their ID.');
  const actions: AutomationAction[] = [];
  for (const [i, x] of b.actions.entries()) {
    if ((x.type === 'whatsapp' || x.type === 'email') && b.object === 'task') throw badRequest('A task has no client to write to. Choose another record or step.');
    if (x.type === 'approval') {
      if (i === b.actions.length - 1) throw badRequest('Add a step after the approval, for what happens once it is approved.');
      const team = new Set((await db.select({ id: membership.userId }).from(membership).where(and(eq(membership.workspaceId, ws), eq(membership.status, 'active')))).map((m) => m.id));
      if (x.to.some((id) => id !== MANAGER && !team.has(id))) throw badRequest('Choose approvers who are active users in your organization.');
    }
    if (x.type !== 'whatsapp') {
      actions.push(x);
      continue;
    }
    // One that was checked when it was saved isn't looked up again, so an edit still works while WhatsApp is down.
    const same = before?.actions.find((y) => y.type === 'whatsapp' && y.template.name === x.template.name && y.template.language === x.template.language && y.template.params.length === x.template.params.length);
    if (same?.type === 'whatsapp') {
      actions.push({ type: 'whatsapp', template: { ...x.template, body: same.template.body } });
      continue;
    }
    const found = (await campaignTemplates(ws)).find((y) => y.name === x.template.name && y.language === x.template.language);
    if (!found) throw badRequest('This template is not approved on WhatsApp. Choose another one.');
    if (found.unsupported || found.image) throw badRequest('This template has a part ArchCRM can’t fill in yet. Choose another one.');
    if (x.template.params.length !== found.params) throw badRequest('Fill in every blank in the WhatsApp message.');
    actions.push({ type: 'whatsapp', template: { ...x.template, body: found.body } });
  }
  return { trigger: t, actions };
}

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
    return { automations: rows.map((r) => ({ ...out(r.a), runs: r.runs, lastRun: r.lastRun, failed: r.failed })) };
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
    return { automation: out(a), runs: runs.map(({ steps: _s, message: _m, ...r }) => r) };
  });

  /** What the builder offers: WhatsApp templates that can be sent without a picture, and the firm's website forms. */
  app.get('/api/automations/options', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const connected = Boolean(await waAccount(ctx.workspace.id));
    let templates: Awaited<ReturnType<typeof campaignTemplates>> = [];
    let templatesError: string | null = null;
    if (connected) {
      try {
        templates = (await campaignTemplates(ctx.workspace.id)).filter((x) => !x.unsupported && !x.image);
      } catch (err) {
        templatesError = err instanceof HttpError ? err.message : 'WhatsApp did not answer. Try again in a minute.';
      }
    }
    const forms = await db.select({ id: leadSource.id, name: leadSource.name }).from(leadSource).where(and(eq(leadSource.workspaceId, ctx.workspace.id), eq(leadSource.kind, 'website_form'))).orderBy(asc(leadSource.name));
    return { connected, templates, templatesError, forms };
  });

  /** A new address for incoming messages. The old one stops working at once. */
  app.post<{ Params: { id: string } }>('/api/automations/:id/hook', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const a = await load(ctx.workspace.id, request.params.id);
    if (a.trigger.type !== 'webhook') throw badRequest('This automation doesn’t start from an incoming message.');
    const [row] = await db.update(automation).set({ hookToken: newToken(), lastHook: null }).where(eq(automation.id, a.id)).returning();
    return { automation: out(row!) };
  });

  app.post('/api/automations', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    assertFeature(ctx, 'automations');
    const b = body.parse(request.body);
    const row = await db.insert(automation).values({ ...b, ...(await checked(ctx, b)), hookToken: b.trigger.type === 'webhook' ? newToken() : null, workspaceId: ctx.workspace.id, createdBy: ctx.user.id }).returning();
    return reply.code(201).send({ automation: out(row[0]!) });
  });

  app.put<{ Params: { id: string } }>('/api/automations/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const a = await load(ctx.workspace.id, request.params.id);
    const b = body.parse(request.body);
    const next = await checked(ctx, b, a);
    // Switched on or given another start: what came due before now is left alone.
    const fresh = (b.enabled && !a.enabled) || JSON.stringify(sorted(next.trigger)) !== JSON.stringify(sorted(a.trigger)) || a.object !== b.object;
    const hook = b.trigger.type === 'webhook' ? { hookToken: a.hookToken ?? newToken() } : { hookToken: null, lastHook: null };
    const [row] = await db.update(automation).set({ ...b, ...next, ...hook, ...(fresh ? { activeSince: now() } : {}) }).where(eq(automation.id, a.id)).returning();
    return { automation: out(row!) };
  });

  app.patch<{ Params: { id: string } }>('/api/automations/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const a = await load(ctx.workspace.id, request.params.id);
    const b = z.object({ enabled: z.boolean() }).parse(request.body);
    const [row] = await db.update(automation).set({ enabled: b.enabled, ...(b.enabled && !a.enabled ? { activeSince: now() } : {}) }).where(eq(automation.id, a.id)).returning();
    return { automation: out(row!) };
  });

  app.delete<{ Params: { id: string } }>('/api/automations/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const a = await load(ctx.workspace.id, request.params.id);
    await db.delete(automation).where(eq(automation.id, a.id));
    return reply.code(204).send();
  });
}

/** The same object with its keys in one order: Postgres keeps jsonb keys in its own. */
const sorted = (o: object) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));

/** The public address another system sends messages to. The address itself is the key, as with Zapier's. */
export async function automationHookRoutes(app: FastifyInstance) {
  await app.register(formbody, { bodyLimit: 256 * 1024 });
  app.post<{ Params: { token: string } }>('/api/automation-hooks/:token', { bodyLimit: 256 * 1024 }, async (request, reply) => {
    const [a] = await db.select().from(automation).where(eq(automation.hookToken, request.params.token));
    if (!a) return reply.code(404).send({ message: 'This address is not in use.' });
    rateLimit(`automation-hook:${a.id}`, 120, 60_000);
    await receiveHook(a, hookFields(request.body));
    return { ok: true };
  });
}

/**
 * The trigger point, added on the root app so it sees every route: each create and edit of a lead, deal, contact,
 * project or task runs the firm's automations before the answer goes back.
 */
export function automationHooks(app: FastifyInstance) {
  // Steps still going when the server stops are finished first.
  app.addHook('onClose', automationsIdle);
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
