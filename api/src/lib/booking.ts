// Starting a booked job's project. Every way in (a booking from the deal, an accepted quotation, an approved booking, the
// Start project button) comes through here, so each gives the same project: stages, payment plan, budget, tasks and advance.
import { and, asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/client.js';
import { project, projectMilestone, quotation } from '../db/schema/index.js';
import { applyProjectCredits } from '../routes/invoices.js';
import { setupFromQuote } from '../routes/project-tools.js';
import { createProject } from '../routes/projects.js';
import { now } from './clock.js';
import type { WorkspaceContext } from './context.js';
import { badRequest } from './errors.js';
import { recordAdvance } from './advance.js';

const startBody = z.object({
  quotationId: z.uuid().nullish(),
  withStages: z.boolean().default(true),
  mode: z.string().max(40).nullish(),
  reference: z.string().trim().max(120).nullish(),
  /** Only when there is no deal to hold it. */
  advance: z.number().min(0).max(1_000_000_000_000).nullish(),
  receivedOn: z.iso.date().nullish(),
});

export async function startProject(ctx: WorkspaceContext, input: unknown): Promise<{ project: typeof project.$inferSelect; existing: boolean }> {
  const body = startBody.parse(input ?? {});
  if (body.quotationId) {
    const [q] = await db.select({ id: quotation.id, projectId: quotation.projectId }).from(quotation).where(and(eq(quotation.id, body.quotationId), eq(quotation.workspaceId, ctx.workspace.id)));
    if (!q) throw badRequest('That quotation does not exist.');
    // Pressed twice, or started from the deal already: the same project opens.
    const [has] = q.projectId ? await db.select().from(project).where(eq(project.id, q.projectId)) : [];
    if (has) return { project: has, existing: true };
  }
  const made = await createProject(ctx, input);
  await setupFromQuote(made.project, ctx.user.id, body.quotationId ?? undefined, body.withStages);
  if (made.existing) return made;
  const [first] = await db.select({ id: projectMilestone.id }).from(projectMilestone).where(eq(projectMilestone.projectId, made.project.id)).orderBy(asc(projectMilestone.position)).limit(1);
  if (!made.project.dealId && body.advance) {
    await recordAdvance(ctx, made.project, first?.id ?? null, { amount: body.advance, receivedOn: body.receivedOn ?? made.project.startDate ?? now().toISOString().slice(0, 10), mode: body.mode ?? 'upi', reference: body.reference || null });
  }
  // The advance stays an advance. Nothing is billed here: the team raises the invoice from the payment schedule when they
  // want one. Only an invoice already sent for this job takes the money.
  await applyProjectCredits(made.project.id);
  return made;
}
