// Everything waiting for this person's approval, in one list (Zoho CRM's My Jobs > Approval): deals entering a stage,
// quotations, purchase orders, invoices and expenses. Each opens its own record, where it is approved or sent back.
import { and, eq, inArray, sql, type AnyColumn } from 'drizzle-orm';
import type { Permission } from '../access/permissions.js';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { automation, automationApproval, automationRun, deal, dealApproval, expense, invoice, pipelineStage, purchaseOrder, quotation, user } from '../db/schema/index.js';
import { OWNER_ROLE_KEY } from '../access/default-roles.js';
import { requireMember, type WorkspaceContext } from '../lib/context.js';
import { inBackground, ownerOf, proceed, recordLink } from '../lib/automation.js';
import { now } from '../lib/clock.js';
import { conflict, notFound } from '../lib/errors.js';
import { notify } from '../lib/notify.js';
import { recordScope } from '../lib/record-access.js';
import { rowOf } from '../lib/validation.js';
import { mayEnter } from './deals.js';
import { canDecide, decides } from './purchase-pay.js';

export interface ApprovalItem {
  kind: 'deal' | 'quotation' | 'order' | 'invoice' | 'expense' | 'automation';
  id: string;
  number: number | null;
  title: string;
  /** For a deal, the stage it wants to enter. For an automation, what it asks. */
  detail: string | null;
  amount: number | null;
  byName: string | null;
  at: Date;
  link: string;
}

/** Automations ask people by name. An owner of the firm can always answer. */
const askedOf = (ctx: WorkspaceContext) => sql`${automationApproval.approverIds} ? ${ctx.user.id}`;

export async function approvalsFor(ctx: WorkspaceContext): Promise<ApprovalItem[]> {
  const ws = ctx.workspace.id;
  const owner = ctx.role.key === OWNER_ROLE_KEY;
  const who = user.name;
  // An owner answers everything; a manager answers what the people under them asked for, if they could do it themselves.
  const mine = (column: AnyColumn, permission: Permission) => (owner ? sql`true` : ctx.below.length && ctx.permissions.has(permission) ? inArray(column, ctx.below) : null);
  const [forQuotes, forOrders, forInvoices] = [mine(quotation.submittedBy, 'quotations.edit'), mine(purchaseOrder.createdBy, 'purchase.edit'), mine(invoice.submittedBy, 'invoices.edit')];
  const [deals, quotes, orders, invoices, expenses, asked] = await Promise.all([
    ctx.permissions.has('deals.view')
      ? db
          .select({ id: deal.id, number: deal.number, title: deal.name, amount: deal.value, stage: pipelineStage.name, approverIds: pipelineStage.approverIds, requestedBy: dealApproval.requestedBy, byName: who, at: dealApproval.createdAt })
          .from(dealApproval)
          .innerJoin(deal, eq(deal.id, dealApproval.dealId))
          .innerJoin(pipelineStage, eq(pipelineStage.id, dealApproval.stageId))
          .leftJoin(user, eq(user.id, dealApproval.requestedBy))
          .where(and(eq(dealApproval.workspaceId, ws), eq(dealApproval.status, 'pending'), recordScope(ctx, deal)))
      : [],
    forQuotes
      ? db.select({ id: quotation.id, number: quotation.number, title: quotation.title, amount: quotation.total, byName: who, at: quotation.updatedAt }).from(quotation).leftJoin(user, eq(user.id, quotation.submittedBy)).where(and(eq(quotation.workspaceId, ws), eq(quotation.status, 'pending_approval'), forQuotes))
      : [],
    forOrders
      ? db.select({ id: purchaseOrder.id, number: purchaseOrder.number, title: purchaseOrder.vendorName, amount: purchaseOrder.total, byName: who, at: purchaseOrder.updatedAt }).from(purchaseOrder).leftJoin(user, eq(user.id, purchaseOrder.createdBy)).where(and(eq(purchaseOrder.workspaceId, ws), eq(purchaseOrder.status, 'pending_approval'), forOrders))
      : [],
    forInvoices
      ? db.select({ id: invoice.id, number: sql<number | null>`null`, title: invoice.clientName, amount: invoice.total, byName: who, at: invoice.updatedAt }).from(invoice).leftJoin(user, eq(user.id, invoice.submittedBy)).where(and(eq(invoice.workspaceId, ws), eq(invoice.status, 'pending_approval'), forInvoices))
      : [],
    canDecide(ctx) || (ctx.below.length && ctx.permissions.has('purchase.view'))
      ? db.select({ id: expense.id, number: expense.number, title: expense.description, vendor: expense.vendorName, cost: expense.costCode, amount: expense.amount, byName: who, createdBy: expense.createdBy, holderId: expense.holderId, at: expense.createdAt }).from(expense).leftJoin(user, eq(user.id, expense.createdBy)).where(and(eq(expense.workspaceId, ws), eq(expense.approval, 'pending')))
      : [],
    db.select().from(automationApproval).where(and(eq(automationApproval.workspaceId, ws), eq(automationApproval.status, 'pending'), owner ? undefined : askedOf(ctx))),
  ]);
  const items: ApprovalItem[] = [
    ...deals.filter((d) => mayEnter(ctx, d, d.requestedBy)).map((d) => ({ kind: 'deal' as const, id: d.id, number: d.number, title: d.title, detail: d.stage, amount: d.amount, byName: d.byName, at: d.at, link: `/app/pipeline/${d.id}` })),
    ...quotes.map((x) => ({ kind: 'quotation' as const, ...x, detail: null, amount: Number(x.amount), link: `/app/quotations/${x.id}` })),
    ...orders.map((x) => ({ kind: 'order' as const, ...x, detail: null, amount: Number(x.amount), link: `/app/purchase/${x.id}` })),
    ...invoices.map((x) => ({ kind: 'invoice' as const, ...x, detail: null, amount: Number(x.amount), link: `/app/invoices/${x.id}` })),
    // Someone else approves a person's own expense, unless they own the firm.
    ...expenses.filter((x) => decides(ctx, x)).map((x) => ({ kind: 'expense' as const, id: x.id, number: x.number, title: x.title || x.vendor || x.cost || '', detail: null, amount: Number(x.amount), byName: x.byName, at: x.at, link: `/app/purchase/expenses?open=${x.id}` })),
    ...asked.map((x) => ({ kind: 'automation' as const, id: x.id, number: null, title: x.recordLabel, detail: x.message, amount: null, byName: null, at: x.createdAt, link: `/app/approvals/${x.id}` })),
  ];
  // The longest wait first.
  return items.sort((a, b) => +new Date(a.at) - +new Date(b.at));
}

/** One request from an automation, for the people it asked and the firm's owners. */
async function loadAsked(ctx: WorkspaceContext, id: string) {
  const [x] = z.uuid().safeParse(id).success
    ? await db
        .select({ ask: automationApproval, run: automationRun, a: automation, decidedByName: user.name })
        .from(automationApproval)
        .innerJoin(automationRun, eq(automationRun.id, automationApproval.runId))
        .innerJoin(automation, eq(automation.id, automationRun.automationId))
        .leftJoin(user, eq(user.id, automationApproval.decidedBy))
        .where(and(eq(automationApproval.id, id), eq(automationApproval.workspaceId, ctx.workspace.id), ctx.role.key === OWNER_ROLE_KEY ? undefined : askedOf(ctx)))
    : [];
  if (!x) throw notFound('Approval');
  return x;
}

export async function approvalRoutes(app: FastifyInstance) {
  app.get('/api/approvals', async (request) => ({ approvals: await approvalsFor(await requireMember(request)) }));

  app.get<{ Params: { id: string } }>('/api/approvals/:id', async (request) => {
    const ctx = await requireMember(request);
    const { ask, run, a, decidedByName } = await loadAsked(ctx, request.params.id);
    const people = await db.select({ name: user.name }).from(user).where(inArray(user.id, ask.approverIds));
    return {
      approval: { id: ask.id, status: ask.status, message: ask.message, comment: ask.comment, at: ask.createdAt, decidedAt: ask.decidedAt, decidedByName, approvers: people.map((p) => p.name) },
      record: { object: ask.object, label: ask.recordLabel, link: recordLink(ask.object, ask.recordId) },
      automation: a.name,
      // What a yes sets off. Where another app is told stays with the people who manage automations.
      next: run.steps.slice(run.steps.findIndex((s, i) => s.type === 'approval' && i >= run.nextStep - 1) + 1).map((s) => (s.type === 'webhook' ? { type: s.type } : s)),
    };
  });

  /** The first answer counts. Yes: the steps after it run. No: they don't, and the record's owner hears why. */
  app.post<{ Params: { id: string } }>('/api/approvals/:id/decide', async (request) => {
    const ctx = await requireMember(request);
    const b = z.object({ approve: z.boolean(), comment: z.string().trim().max(1000).nullish() }).parse(request.body);
    const { ask, run, a } = await loadAsked(ctx, request.params.id);
    const comment = b.comment || null;
    const line = `${b.approve ? 'Approved' : 'Sent back'} by ${ctx.user.name}${comment ? `: ${comment}` : ''}`;
    const next = await db.transaction(async (tx) => {
      const [mine] = await tx.update(automationApproval).set({ status: b.approve ? 'approved' : 'rejected', comment, decidedBy: ctx.user.id, decidedAt: now() }).where(and(eq(automationApproval.id, ask.id), eq(automationApproval.status, 'pending'))).returning();
      if (!mine) throw conflict('Someone has already answered this.');
      const [r] = await tx.update(automationRun).set({ status: b.approve ? 'running' : 'rejected', log: [...run.log, line], activeAt: now() }).where(eq(automationRun.id, run.id)).returning();
      return r!;
    });
    if (b.approve) inBackground(proceed(a, next));
    else {
      const record = await rowOf(ask.object, ask.recordId);
      const owner = record ? ownerOf(ask.object, record) : null;
      await notify([owner ?? a.createdBy], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'approval', action: 'sent this back', recordType: ask.object, recordLabel: ask.recordLabel, link: recordLink(ask.object, ask.recordId), snippet: comment ?? ask.message });
    }
    return { ok: true };
  });
}
