// Branches (Zoho Books' Locations). A record belongs to the branch of what it came from (invoice from project, project from
// deal, deal from lead), else of the person it is for; the database fills that in on every new row. What a branch prints,
// taxes and numbers with comes from here.
import { and, eq, sql } from 'drizzle-orm';
import { db } from '../db/client.js';
import { branch, workspace } from '../db/schema/index.js';
import type { WorkspaceContext } from './context.js';
import { badRequest } from './errors.js';

type Workspace = typeof workspace.$inferSelect;
export type Branch = typeof branch.$inferSelect;
/** The organization as one of its branches: that branch's address, GSTIN and contact details over the firm's own. */
export type FirmAt = Workspace & { branchName?: string | null };

export async function firmAt(firm: Workspace, branchId: string | null | undefined): Promise<FirmAt> {
  if (!branchId) return firm;
  const [b] = await db.select().from(branch).where(and(eq(branch.id, branchId), eq(branch.workspaceId, firm.id)));
  if (!b) return firm;
  if (b.isPrimary) return { ...firm, branchName: b.name };
  const state = b.state ?? firm.state;
  return {
    ...firm,
    branchName: b.name,
    addressLine: b.addressLine,
    city: b.city,
    state,
    pincode: b.pincode,
    phone: b.phone ?? firm.phone,
    email: b.email ?? firm.email,
    // One GSTIN covers every office in a state; an office in another state needs its own registration.
    gstin: b.gstin ?? (state === firm.state ? firm.gstin : null),
  };
}

/** The branch a new record of this person will go to, before it is saved: its project's, else theirs. */
export async function firmFor(ctx: WorkspaceContext, projectId?: string | null): Promise<FirmAt> {
  const { rows } = await db.execute(sql`select coalesce(
    (select branch_id from project where id = ${projectId ?? null}::uuid),
    (select m.branch_id from membership m join branch b on b.id = m.branch_id and b.closed_at is null where m.workspace_id = ${ctx.workspace.id} and m.user_id = ${ctx.user.id}),
    (select id from branch where workspace_id = ${ctx.workspace.id} and is_primary)) as id`);
  return firmAt(ctx.workspace, (rows[0] as { id: string | null }).id);
}

/** The code its invoice numbers start with. */
export async function seriesOf(branchId: string | null): Promise<string> {
  if (!branchId) return '';
  const [b] = await db.select({ code: branch.code, primary: branch.isPrimary }).from(branch).where(eq(branch.id, branchId));
  return !b || b.primary ? '' : b.code;
}

/** A branch of this firm that is still open. */
export async function openBranch(ctx: WorkspaceContext, id: string): Promise<Branch> {
  const [b] = await db.select().from(branch).where(and(eq(branch.id, id), eq(branch.workspaceId, ctx.workspace.id)));
  if (!b) throw badRequest('That branch does not exist.');
  if (b.closedAt) throw badRequest(`${b.name} is closed. Choose an open branch.`);
  return b;
}

/** Everything that belongs to a branch. */
export const branchTables = ['membership', 'lead', 'deal', 'project', 'quotation', 'invoice', 'purchase_order', 'purchase_bill', 'expense', 'stock_location'] as const;
