import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/client.js';
import { customField, customFieldObjects, customFieldTypes, linkObjects, testOps, validationRule, messageTemplate, pipeline, pipelineStage, sequence, visitChecklist } from '../db/schema/index.js';
import { ensurePipelines } from '../routes/deals.js';
import type { WorkspaceContext } from './context.js';
import { keyFromLabel } from './custom-fields.js';
import { starterTemplates } from '../routes/messages.js';

/**
 * A firm's setup as one file (Salesforce change sets and HubSpot's account templates, kept simple): pipelines and stages,
 * custom fields, site checklists, saved messages and sequences. Exported to keep or move to another firm, imported by
 * adding what isn't there yet (matched by name), never changing or removing what is.
 */

const stage = z.object({ name: z.string().min(1).max(60), probability: z.number().int().min(0).max(100), kind: z.enum(['open', 'won', 'lost']), requiredFields: z.array(z.string().max(80)).max(30).default([]) });
const field = z.object({
  object: z.enum(customFieldObjects),
  key: z.string().max(80).optional(),
  label: z.string().min(1).max(80),
  type: z.enum(customFieldTypes),
  options: z.array(z.object({ key: z.string().max(80), label: z.string().max(120) })).max(200).default([]),
  groupName: z.string().max(60).default('Details'),
  description: z.string().max(500).nullish(),
  required: z.boolean().default(false),
  showOnCreate: z.boolean().default(false),
  dependsOn: z.object({ field: z.string(), map: z.record(z.string(), z.array(z.string())) }).nullish(),
  formula: z.string().max(500).nullish(),
  formulaFormat: z.enum(['number', 'currency']).nullish(),
  linkObject: z.enum(linkObjects).nullish(),
});
const rule = z.object({
  object: z.enum(customFieldObjects),
  name: z.string().min(1).max(120),
  match: z.enum(['all', 'any']).default('all'),
  tests: z.array(z.object({ field: z.string().min(1).max(90), op: z.enum(testOps), value: z.union([z.string().max(500), z.number()]).nullish() })).min(1).max(10),
  message: z.string().min(1).max(300),
  enabled: z.boolean().default(true),
});
const checklistItem = z.object({ id: z.string().max(40), label: z.string().max(200), type: z.enum(['check', 'text', 'number', 'choice', 'photo']), options: z.array(z.string().max(120)).max(50).optional(), unit: z.string().max(20).nullish(), required: z.boolean().default(false) });
export const setupFile = z.object({
  version: z.literal(1),
  pipelines: z.array(z.object({ name: z.string().min(1).max(60), stages: z.array(stage).min(2).max(20) })).max(20).default([]),
  fields: z.array(field).max(300).default([]),
  rules: z.array(rule).max(100).default([]),
  checklists: z.array(z.object({ name: z.string().min(1).max(80), purposes: z.array(z.string().max(40)).max(20).default([]), items: z.array(checklistItem).max(100) })).max(50).default([]),
  messages: z.array(z.object({ name: z.string().min(1).max(80), channel: z.enum(['whatsapp', 'email']), subject: z.string().max(200).nullish(), body: z.string().min(1).max(4000) })).max(200).default([]),
  sequences: z.array(z.object({ name: z.string().min(1).max(80), steps: z.array(z.object({ day: z.number().int().min(0).max(365), kind: z.enum(['email', 'whatsapp', 'call', 'task']), message: z.string().max(80).nullish(), subject: z.string().max(200).nullish(), body: z.string().max(4000).nullish() })).min(1).max(20) })).max(50).default([]),
});
export type SetupFile = z.infer<typeof setupFile>;
/** A ready-made setup leaves out the parts it doesn't use. */
export type SetupTemplate = z.input<typeof setupFile>;

export async function exportSetup(workspaceId: string): Promise<SetupFile> {
  const pipes = await db.select().from(pipeline).where(eq(pipeline.workspaceId, workspaceId)).orderBy(asc(pipeline.position));
  const stages = pipes.length ? await db.select().from(pipelineStage).where(sql`${pipelineStage.pipelineId} in (${sql.join(pipes.map((p) => sql`${p.id}`), sql`, `)})`).orderBy(asc(pipelineStage.position)) : [];
  const fields = await db.select().from(customField).where(and(eq(customField.workspaceId, workspaceId), isNull(customField.archivedAt))).orderBy(asc(customField.object), asc(customField.position));
  const rules = await db.select().from(validationRule).where(eq(validationRule.workspaceId, workspaceId)).orderBy(asc(validationRule.createdAt));
  const lists = await db.select().from(visitChecklist).where(and(eq(visitChecklist.workspaceId, workspaceId), isNull(visitChecklist.archivedAt)));
  const msgs = await db.select().from(messageTemplate).where(eq(messageTemplate.workspaceId, workspaceId));
  const seqs = await db.select().from(sequence).where(eq(sequence.workspaceId, workspaceId));
  return {
    version: 1,
    pipelines: pipes.map((p) => ({ name: p.name, stages: stages.filter((s) => s.pipelineId === p.id).map((s) => ({ name: s.name, probability: s.probability, kind: s.kind as 'open' | 'won' | 'lost', requiredFields: s.requiredFields ?? [] })) })),
    // Fields of the firm's own objects stay with the firm (the setup file carries built-in records only).
    fields: fields.filter((f): f is typeof f & { object: (typeof customFieldObjects)[number]; linkObject: (typeof linkObjects)[number] | null } => !f.object.startsWith('x_') && !f.linkObject?.startsWith('x_')).map((f) => ({ object: f.object, key: f.key, label: f.label, type: f.type, options: f.options, groupName: f.groupName, description: f.description, required: f.required, showOnCreate: f.showOnCreate, dependsOn: f.dependsOn, formula: f.formula, formulaFormat: f.formulaFormat, linkObject: f.linkObject })),
    // A rule that names one stage or person means nothing in another firm.
    rules: rules.filter((r): r is typeof r & { object: (typeof customFieldObjects)[number] } => !r.object.startsWith('x_') && !r.tests.some((x) => ['stageId', 'ownerId', 'managerId', 'assignedTo'].includes(x.field))).map((r) => ({ object: r.object, name: r.name, match: r.match, tests: r.tests, message: r.message, enabled: r.enabled })),
    checklists: lists.map((c) => ({ name: c.name, purposes: c.purposes, items: c.items })),
    messages: msgs.map((m) => ({ name: m.name, channel: m.channel, subject: m.subject, body: m.body })),
    // A sequence step names its saved message by name, so it finds the same message in another firm.
    sequences: seqs.map((s) => ({ name: s.name, steps: s.steps.map((st) => ({ day: st.day, kind: st.kind, message: msgs.find((m) => m.id === st.templateId)?.name ?? null, subject: st.subject ?? null, body: st.body ?? null })) })),
  };
}

/** Add what the firm doesn't have yet. Returns how many of each were added. */
export async function importSetup(ctx: WorkspaceContext, setup: SetupTemplate) {
  const file = setupFile.parse(setup);
  const ws = ctx.workspace.id;
  const added = { pipelines: 0, fields: 0, rules: 0, checklists: 0, messages: 0, sequences: 0 };
  await ensurePipelines(ws);
  const havePipes = await db.select().from(pipeline).where(eq(pipeline.workspaceId, ws));
  for (const [i, p] of file.pipelines.entries()) {
    if (havePipes.some((x) => x.name.toLowerCase() === p.name.toLowerCase())) continue;
    const [row] = await db.insert(pipeline).values({ workspaceId: ws, name: p.name, position: havePipes.length + i }).returning();
    await db.insert(pipelineStage).values(p.stages.map((s, position) => ({ pipelineId: row!.id, name: s.name, position, probability: s.probability, kind: s.kind, requiredFields: s.requiredFields })));
    added.pipelines++;
  }
  const haveFields = await db.select().from(customField).where(eq(customField.workspaceId, ws));
  for (const f of file.fields) {
    const key = f.key || keyFromLabel(f.label);
    if (haveFields.some((x) => x.object === f.object && (x.key === key || x.label.toLowerCase() === f.label.toLowerCase()))) continue;
    const position = haveFields.filter((x) => x.object === f.object).length + added.fields;
    await db.insert(customField).values({ workspaceId: ws, object: f.object, key, label: f.label, type: f.type, options: f.options, groupName: f.groupName, description: f.description ?? null, required: f.required, showOnCreate: f.showOnCreate || f.required, dependsOn: f.dependsOn ?? null, formula: f.formula ?? null, formulaFormat: f.formulaFormat ?? null, linkObject: f.type === 'link' ? (f.linkObject ?? 'contact') : null, position, createdBy: ctx.user.id });
    added.fields++;
  }
  const haveRules = await db.select().from(validationRule).where(eq(validationRule.workspaceId, ws));
  for (const r of file.rules) {
    if (haveRules.some((x) => x.object === r.object && x.name.toLowerCase() === r.name.toLowerCase())) continue;
    await db.insert(validationRule).values({ workspaceId: ws, ...r, createdBy: ctx.user.id });
    added.rules++;
  }
  const haveLists = await db.select({ name: visitChecklist.name }).from(visitChecklist).where(eq(visitChecklist.workspaceId, ws));
  for (const c of file.checklists) {
    if (haveLists.some((x) => x.name.toLowerCase() === c.name.toLowerCase())) continue;
    await db.insert(visitChecklist).values({ workspaceId: ws, name: c.name, purposes: c.purposes, items: c.items });
    added.checklists++;
  }
  const haveMsgs = await db.select().from(messageTemplate).where(eq(messageTemplate.workspaceId, ws));
  for (const m of file.messages) {
    if (haveMsgs.some((x) => x.name.toLowerCase() === m.name.toLowerCase())) continue;
    const [row] = await db.insert(messageTemplate).values({ workspaceId: ws, name: m.name, channel: m.channel, subject: m.channel === 'email' ? (m.subject ?? null) : null, body: m.body, createdBy: ctx.user.id }).returning();
    haveMsgs.push(row!);
    added.messages++;
  }
  const haveSeqs = await db.select({ name: sequence.name }).from(sequence).where(eq(sequence.workspaceId, ws));
  for (const s of file.sequences) {
    if (haveSeqs.some((x) => x.name.toLowerCase() === s.name.toLowerCase())) continue;
    // A step's message: the firm's own saved message of that name, else a ready-made one.
    const pick = (name: string) => haveMsgs.find((m) => m.name.toLowerCase() === name.toLowerCase())?.id ?? starterTemplates.find((m) => m.name.toLowerCase() === name.toLowerCase())?.id ?? null;
    const steps = s.steps.map((st) => ({ day: st.day, kind: st.kind, templateId: st.message ? pick(st.message) : null, subject: st.subject ?? null, body: st.body ?? (st.message ? null : '') }));
    await db.insert(sequence).values({ workspaceId: ws, name: s.name, steps, createdBy: ctx.user.id });
    added.sequences++;
  }
  return added;
}
