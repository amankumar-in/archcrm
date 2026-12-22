// Changing the kind of firm in Settings. The words and choices follow at once; the pipeline, fields, checklist and messages
// of the new kind are added. Nothing the firm made or used is removed: only on a first day with no work entered do the
// ready parts of the kind first chosen make way, so a wrong press at sign-up leaves nothing behind.
import { and, eq, inArray, sql } from 'drizzle-orm';
import { db } from '../db/client.js';
import { customField, messageTemplate, pipeline, pipelineStage, quoteWorkType, sequence, visitChecklist } from '../db/schema/index.js';
import { kindOf } from '../modules/firm-kinds.js';
import { starterWorkTypes } from '../modules/quote-catalogue.js';
import { setupTemplates, startingPipelines } from '../modules/setup-templates.js';
import { importSetup } from './setup.js';

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export async function changeFirmType(ctx: { workspace: { id: string }; user: { id: string } }, from: string, to: string) {
  const ws = ctx.workspace.id;
  const r = (await db.execute(sql`select (exists(select 1 from lead where workspace_id = ${ws}) or exists(select 1 from deal where workspace_id = ${ws})
    or exists(select 1 from project where workspace_id = ${ws}) or exists(select 1 from quotation where workspace_id = ${ws})
    or exists(select 1 from site_visit where workspace_id = ${ws}) or exists(select 1 from automation where workspace_id = ${ws})) as used`)) as unknown as { rows: Array<{ used: boolean }> };
  if (!r.rows[0]?.used) await dropUntouched(ws, from, to);
  await importSetup(ctx, setupTemplates[to]?.file ?? { version: 1 });
}

/** Takes away the ready parts of the first kind that are still exactly as they came. */
async function dropUntouched(ws: string, from: string, to: string) {
  const old = setupTemplates[from]?.file;
  const shape = (stages: ReadonlyArray<{ name: string; probability: number; kind: string }>) => stages.map((s) => [s.name, s.probability, s.kind]);
  const pipes = await db.select().from(pipeline).where(eq(pipeline.workspaceId, ws));
  const stages = pipes.length ? await db.select().from(pipelineStage).where(inArray(pipelineStage.pipelineId, pipes.map((p) => p.id))).orderBy(pipelineStage.position) : [];
  const start = startingPipelines(from);
  if (pipes.every((p) => start.some((x) => x.name === p.name && same(shape(x.stages), shape(stages.filter((s) => s.pipelineId === p.id)))))) await db.delete(pipeline).where(eq(pipeline.workspaceId, ws));
  for (const f of old?.fields ?? []) await db.delete(customField).where(and(eq(customField.workspaceId, ws), eq(customField.object, f.object), eq(customField.key, f.key!), eq(customField.label, f.label)));
  const lists = await db.select().from(visitChecklist).where(eq(visitChecklist.workspaceId, ws));
  const messages = await db.select().from(messageTemplate).where(eq(messageTemplate.workspaceId, ws));
  const plans = await db.select().from(sequence).where(eq(sequence.workspaceId, ws));
  const gone = {
    lists: lists.filter((x) => old?.checklists?.some((c) => c.name === x.name && same(c.items.map((i) => i.label), x.items.map((i) => i.label)))).map((x) => x.id),
    messages: messages.filter((x) => old?.messages?.some((m) => m.name === x.name && m.body === x.body)).map((x) => x.id),
    plans: plans.filter((x) => old?.sequences?.some((s) => s.name === x.name && s.steps.length === x.steps.length)).map((x) => x.id),
  };
  if (gone.plans.length) await db.delete(sequence).where(inArray(sequence.id, gone.plans));
  if (gone.lists.length) await db.delete(visitChecklist).where(inArray(visitChecklist.id, gone.lists));
  if (gone.messages.length) await db.delete(messageTemplate).where(inArray(messageTemplate.id, gone.messages));
  // The quotation catalogue is the same for everyone; the firm's own kind of work comes first in it.
  for (const t of starterWorkTypes) await db.update(quoteWorkType).set({ position: kindOf(to).work.indexOf(t.key) }).where(and(eq(quoteWorkType.workspaceId, ws), eq(quoteWorkType.name, t.name)));
}
