// Everything waiting for this person's approval, in one list (Zoho CRM's My Jobs > Approval): deals entering a stage,
// quotations, purchase orders, invoices and expenses. Each opens its own record, where it is approved or sent back.
import { and, eq, inArray, sql, type AnyColumn } from 'drizzle-orm';
import type { Permission } from '../access/permissions.js';
import type { FastifyInstance } from 'fastify';
import { db } from '../db/client.js';
import { deal, dealApproval, expense, invoice, pipelineStage, purchaseOrder, quotation, user } from '../db/schema/index.js';
import { OWNER_ROLE_KEY } from '../access/default-roles.js';
import { requireMember, type WorkspaceContext } from '../lib/context.js';
import { recordScope } from '../lib/record-access.js';
import { mayEnter } from './deals.js';
import { canDecide, decides } from './purchase-pay.js';

export interface ApprovalItem {
  kind: 'deal' | 'quotation' | 'order' | 'invoice' | 'expense';
  id: string;
  number: number | null;
  title: string;
  /** For a deal, the stage it wants to enter. */
  detail: string | null;
  amount: number | null;
  byName: string | null;
  at: Date;
  link: string;
}

export async function approvalsFor(ctx: WorkspaceContext): Promise<ApprovalItem[]> {
  const ws = ctx.workspace.id;
  const owner = ctx.role.key === OWNER_ROLE_KEY;
  const who = user.name;
  // An owner answers everything; a manager answers what the people under them asked for, if they could do it themselves.
  const mine = (column: AnyColumn, permission: Permission) => (owner ? sql`true` : ctx.below.length && ctx.permissions.has(permission) ? inArray(column, ctx.below) : null);
  const [forQuotes, forOrders, forInvoices] = [mine(quotation.submittedBy, 'quotations.edit'), mine(purchaseOrder.createdBy, 'purchase.edit'), mine(invoice.submittedBy, 'invoices.edit')];
  const [deals, quotes, orders, invoices, expenses] = await Promise.all([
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
  ]);
  const items: ApprovalItem[] = [
    ...deals.filter((d) => mayEnter(ctx, d, d.requestedBy)).map((d) => ({ kind: 'deal' as const, id: d.id, number: d.number, title: d.title, detail: d.stage, amount: d.amount, byName: d.byName, at: d.at, link: `/app/pipeline/${d.id}` })),
    ...quotes.map((x) => ({ kind: 'quotation' as const, ...x, detail: null, amount: Number(x.amount), link: `/app/quotations/${x.id}` })),
    ...orders.map((x) => ({ kind: 'order' as const, ...x, detail: null, amount: Number(x.amount), link: `/app/purchase/${x.id}` })),
    ...invoices.map((x) => ({ kind: 'invoice' as const, ...x, detail: null, amount: Number(x.amount), link: `/app/invoices/${x.id}` })),
    // Someone else approves a person's own expense, unless they own the firm.
    ...expenses.filter((x) => decides(ctx, x)).map((x) => ({ kind: 'expense' as const, id: x.id, number: x.number, title: x.title || x.vendor || x.cost || '', detail: null, amount: Number(x.amount), byName: x.byName, at: x.at, link: `/app/purchase/expenses?open=${x.id}` })),
  ];
  // The longest wait first.
  return items.sort((a, b) => +new Date(a.at) - +new Date(b.at));
}

export async function approvalRoutes(app: FastifyInstance) {
  app.get('/api/approvals', async (request) => ({ approvals: await approvalsFor(await requireMember(request)) }));
}
