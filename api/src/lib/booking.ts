// Starting a booked job's project. Every way in (a booking from the deal, an accepted quotation, an approved booking, the
// Start project button) comes through here, so each gives the same project: stages, payment plan, budget, tasks and advance.
import { and, asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/client.js';
import { project, projectMilestone, projectPayment, quotation } from '../db/schema/index.js';
import { applyProjectCredits, createInvoice, issueInvoice } from '../routes/invoices.js';
import { setupFromQuote } from '../routes/project-tools.js';
import { createProject } from '../routes/projects.js';
import { now } from './clock.js';
import type { WorkspaceContext } from './context.js';
import { badRequest } from './errors.js';
import { nextReceiptNumber } from './purchase-log.js';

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
    await db.insert(projectPayment).values({ number: await nextReceiptNumber(ctx.workspace.id), projectId: made.project.id, milestoneId: first?.id ?? null, amount: body.advance, receivedOn: body.receivedOn ?? made.project.startDate ?? now().toISOString().slice(0, 10), mode: body.mode ?? 'upi', reference: body.reference || null, note: 'Booking advance', createdBy: ctx.user.id });
  }
  await invoiceAdvance(ctx, made.project.id, first?.id);
  return made;
}

/** The advance gets its GST paper the same day: a tax invoice for the first payment stage, settled by the advance. */
async function invoiceAdvance(ctx: WorkspaceContext, projectId: string, milestoneId?: string) {
  if (!milestoneId || !ctx.workspace.gstin || !ctx.permissions.has('invoices.create') || !ctx.permissions.has('invoices.edit')) return;
  const [paid] = await db.select({ id: projectPayment.id }).from(projectPayment).where(eq(projectPayment.projectId, projectId)).limit(1);
  if (!paid) return;
  try {
    const draft = await createInvoice(ctx, { kind: 'tax', projectId, milestoneId });
    const issued = await issueInvoice(ctx, draft.id);
    if (!('pendingApproval' in issued)) await applyProjectCredits(projectId, draft.id);
  } catch (e) {
    // The project stands without it; the team raises the invoice from the project's Money tab.
    console.error('Advance invoice not raised', projectId, e instanceof Error ? e.message : e);
  }
}
