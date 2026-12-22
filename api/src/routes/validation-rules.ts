// Validation rules (Salesforce, Zoho CRM): the firm's own checks before a record is saved, with its own message.
import { and, asc, eq, isNull } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { customField, testOps, validationRule, type FieldObjectKey, type FieldTest } from '../db/schema/index.js';
import { fieldsIn } from '../lib/conditions.js';
import { assertCan, requireMember } from '../lib/context.js';
import { assertObject, fieldObjectSchema } from '../lib/custom-fields.js';
import { badRequest, notFound } from '../lib/errors.js';
import { assertFeature } from '../lib/features.js';
import { assertRules, recordOf, rowOf } from '../lib/validation.js';

const MAX_RULES = 50;
const needsValue = (op: FieldTest['op']) => !['empty', 'not_empty', 'past', 'future'].includes(op);
const ruleBody = z.object({
  object: fieldObjectSchema,
  name: z.string().trim().min(1, 'Name the rule.').max(120),
  match: z.enum(['all', 'any']).default('all'),
  tests: z
    .array(z.object({ field: z.string().min(1, 'Choose a field.').max(90), op: z.enum(testOps), value: z.union([z.string().max(500), z.number()]).nullish() }))
    .min(1, 'Add at least one test.')
    .max(10, 'A rule can have up to 10 tests.'),
  message: z.string().trim().min(1, 'Write the message people will see.').max(300),
  enabled: z.boolean().default(true),
});

/** Every field a rule names must be on the record, and every test must have what it compares with. */
async function checkTests(workspaceId: string, object: FieldObjectKey, tests: FieldTest[]) {
  const own = await db.select({ key: customField.key }).from(customField).where(and(eq(customField.workspaceId, workspaceId), eq(customField.object, object), isNull(customField.archivedAt)));
  for (const t of tests) {
    if (needsValue(t.op) && (t.value == null || t.value === '')) throw badRequest('Fill in what each test compares with.');
    if ((t.op === 'shorter' || t.op === 'longer') && !(Number(t.value) > 0)) throw badRequest('Enter the number of characters.');
    for (const f of fieldsIn(t)) if (f.startsWith('custom.') && !own.some((x) => `custom.${x.key}` === f)) throw badRequest('One of these fields is no longer on the record. Choose another.');
  }
}

export async function validationRuleRoutes(app: FastifyInstance) {
  app.get('/api/validation-rules', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    return { rules: await db.select().from(validationRule).where(eq(validationRule.workspaceId, ctx.workspace.id)).orderBy(asc(validationRule.createdAt)) };
  });

  const load = async (workspaceId: string, id: string) => {
    const [r] = z.uuid().safeParse(id).success ? await db.select().from(validationRule).where(and(eq(validationRule.id, id), eq(validationRule.workspaceId, workspaceId))) : [];
    if (!r) throw notFound('Rule');
    return r;
  };

  app.post('/api/validation-rules', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    assertFeature(ctx, 'customFields');
    const body = ruleBody.parse(request.body);
    await assertObject(ctx.workspace.id, body.object);
    await checkTests(ctx.workspace.id, body.object, body.tests);
    if ((await db.$count(validationRule, and(eq(validationRule.workspaceId, ctx.workspace.id), eq(validationRule.object, body.object)))) >= MAX_RULES) throw badRequest(`One kind of record can have up to ${MAX_RULES} rules.`);
    const [rule] = await db.insert(validationRule).values({ ...body, workspaceId: ctx.workspace.id, createdBy: ctx.user.id }).returning();
    return reply.code(201).send({ rule });
  });

  app.patch<{ Params: { id: string } }>('/api/validation-rules/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const r = await load(ctx.workspace.id, request.params.id);
    // Written out: defaults must not turn a rule back on when only its name changes.
    const { name, match, tests, message, enabled } = z.object({ name: ruleBody.shape.name, match: z.enum(['all', 'any']), tests: ruleBody.shape.tests, message: ruleBody.shape.message, enabled: z.boolean() }).partial().parse(request.body);
    if (tests) await checkTests(ctx.workspace.id, r.object, tests);
    const [rule] = await db.update(validationRule).set({ name, match, tests, message, enabled }).where(eq(validationRule.id, r.id)).returning();
    return { rule };
  });

  app.delete<{ Params: { id: string } }>('/api/validation-rules/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const r = await load(ctx.workspace.id, request.params.id);
    await db.delete(validationRule).where(eq(validationRule.id, r.id));
    return reply.code(204).send();
  });
}

const saves: Array<[RegExp, FieldObjectKey]> = [
  [/^\/api\/leads(?:\/([0-9a-f-]{36}))?$/, 'lead'],
  [/^\/api\/contacts(?:\/([0-9a-f-]{36}))?$/, 'contact'],
  [/^\/api\/deals(?:\/([0-9a-f-]{36}))?$/, 'deal'],
  [/^\/api\/projects(?:\/([0-9a-f-]{36}))?$/, 'project'],
  [/^\/api\/tasks(?:\/([0-9a-f-]{36}))?$/, 'task'],
  [/^\/api\/site-visits(?:\/([0-9a-f-]{36}))?$/, 'site_visit'],
];

/** Checks the rules before any create or edit of a record, wherever in the app or over the API it is made. */
export function validationHooks(app: FastifyInstance) {
  app.addHook('preHandler', async (request) => {
    if (!['POST', 'PATCH', 'PUT'].includes(request.method) || !request.body || typeof request.body !== 'object') return;
    const path = request.url.split('?')[0]!;
    let object: FieldObjectKey | null = null;
    let id: string | null = null;
    for (const [re, o] of saves) {
      const m = re.exec(path);
      if (m) [object, id] = [o, m[1] ?? null];
    }
    const made = /^\/api\/custom-objects\/(x_[a-z0-9_]+)\/records$/.exec(path);
    const edited = /^\/api\/custom-records\/([0-9a-f-]{36})$/.exec(path);
    if (made) object = made[1] as `x_${string}`;
    if (!object && !edited) return;
    if (request.method === 'POST' ? id !== null || edited : !id && !edited) return;
    const ctx = await requireMember(request).catch(() => null);
    if (!ctx) return;
    const before = edited ? await recordOf(ctx.workspace.id, 'x_', edited[1]!) : id ? await recordOf(ctx.workspace.id, object!, id) : null;
    // Not this firm's record: the route answers that itself.
    if ((id || edited) && !before) return;
    if (edited) {
      const o = await rowOf('custom_object', String(before!.objectId));
      if (!o) return;
      object = o.key as `x_${string}`;
    }
    await assertRules(ctx.workspace.id, object!, before, request.body as Record<string, unknown>);
  });
}
