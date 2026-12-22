import { sql, type SQL } from 'drizzle-orm';
import { db } from '../db/client.js';

/**
 * The one source for derived figures. The definitions live in the database views figures_invoice, figures_project,
 * figures_contact and figures_deal (migration 0079); every route, report, tile and badge reads them through here,
 * so a project's balance on its page, in Reports, on Home and on the client's contact is the same number.
 */

const num = (v: unknown) => (v == null ? null : Number(v));
const ids = (list: string[]) => sql.join(list.map((i) => sql`${i}`), sql`, `);

export interface InvoiceFigures {
  id: string;
  billed: number;
  received: number;
  credited: number;
  /** What the client still owes on it. */
  due: number;
  overdue: boolean;
}
export interface ProjectFigures {
  id: string;
  contract: number | null;
  contractBeforeGst: number | null;
  billed: number;
  credited: number;
  received: number;
  due: number;
  overdueInvoices: number;
  toBill: number | null;
  balance: number | null;
  purchases: number;
  purchaseOrders: number;
  vendorBilled: number;
  vendorPaid: number;
  margin: number | null;
  marginPct: number | null;
  /** Money received on the project that is not on any invoice yet. */
  unapplied: number;
  /** Labour on site (attendance) and site expenses before GST: costs with the purchase orders in the margin. */
  labour: number;
  siteExpenses: number;
  /** Warehouse stock sent to the site that no order on the project paid for. */
  warehouseStock: number;
}
export interface ContactFigures {
  id: string;
  billed: number;
  received: number;
  due: number;
  overdueInvoices: number;
  advanceUnused: number;
  /** Project money not on any invoice yet. */
  unapplied: number;
}
export interface DealFigures {
  id: string;
  value: number | null;
  acceptedQuote: number | null;
  latestQuote: number | null;
  contract: number;
  billed: number;
  received: number;
  due: number;
}

const rows = async <T>(q: SQL) => (await db.execute(q)).rows as T[];

export async function invoiceFigures(list: string[]): Promise<Map<string, InvoiceFigures>> {
  if (!list.length) return new Map();
  const r = await rows<Record<string, unknown>>(sql`select id, billed, received, credited, due, overdue from figures_invoice where id in (${ids(list)})`);
  return new Map(r.map((x) => [x.id as string, { id: x.id as string, billed: num(x.billed)!, received: num(x.received)!, credited: num(x.credited)!, due: num(x.due)!, overdue: Boolean(x.overdue) }]));
}

export async function projectFigures(list: string[]): Promise<Map<string, ProjectFigures>> {
  if (!list.length) return new Map();
  const r = await rows<Record<string, unknown>>(sql`select * from figures_project where id in (${ids(list)})`);
  return new Map(r.map((x) => [x.id as string, toProject(x)]));
}

export const toProject = (x: Record<string, unknown>): ProjectFigures => ({
  id: x.id as string,
  contract: num(x.contract),
  contractBeforeGst: num(x.contract_before_gst),
  billed: num(x.billed)!,
  credited: num(x.credited)!,
  received: num(x.received)!,
  due: num(x.due)!,
  overdueInvoices: Number(x.overdue_invoices ?? 0),
  toBill: num(x.to_bill),
  balance: num(x.balance),
  purchases: num(x.purchases)!,
  purchaseOrders: Number(x.purchase_orders ?? 0),
  vendorBilled: num(x.vendor_billed)!,
  vendorPaid: num(x.vendor_paid)!,
  margin: num(x.margin),
  marginPct: num(x.margin_pct),
  unapplied: num(x.unapplied) ?? 0,
  labour: num(x.labour) ?? 0,
  siteExpenses: num(x.site_expenses) ?? 0,
  warehouseStock: num(x.warehouse_stock) ?? 0,
});

export async function contactFigures(list: string[]): Promise<Map<string, ContactFigures>> {
  if (!list.length) return new Map();
  const r = await rows<Record<string, unknown>>(sql`select * from figures_contact where id in (${ids(list)})`);
  return new Map(r.map((x) => [x.id as string, { id: x.id as string, billed: num(x.billed)!, received: num(x.received)!, due: num(x.due)!, overdueInvoices: Number(x.overdue_invoices ?? 0), advanceUnused: num(x.advance_unused)!, unapplied: num(x.unapplied) ?? 0 }]));
}

export async function dealFigures(list: string[]): Promise<Map<string, DealFigures>> {
  if (!list.length) return new Map();
  const r = await rows<Record<string, unknown>>(sql`select * from figures_deal where id in (${ids(list)})`);
  return new Map(r.map((x) => [x.id as string, { id: x.id as string, value: num(x.value), acceptedQuote: num(x.accepted_quote), latestQuote: num(x.latest_quote), contract: num(x.contract)!, billed: num(x.billed)!, received: num(x.received)!, due: num(x.due)! }]));
}

/** Firm-wide money owed: total due on invoices and how many are late, for the given invoice filter. */
export async function receivables(workspaceId: string, where: SQL = sql`true`) {
  const [r] = await rows<{ due: string; overdue: number; overdue_due: string }>(sql`
    select coalesce(sum(due), 0) as due, count(*) filter (where overdue)::int as overdue, coalesce(sum(due) filter (where overdue), 0) as overdue_due
    from figures_invoice f where f.workspace_id = ${workspaceId} and ${where}`);
  return { due: Number(r?.due ?? 0), overdue: Number(r?.overdue ?? 0), overdueDue: Number(r?.overdue_due ?? 0) };
}

/**
 * The deal follows its work (one spine): starting a project on a deal that is still open books it. The deal moves to
 * its pipeline's first booked stage, keeps its value or takes the project's contract, and the change is logged.
 */
export async function bookDealForProject(tx: Pick<typeof db, 'execute'>, dealId: string, projectNumber: number, contract: number | null, userId: string) {
  const r = await tx.execute(sql`
    with d as (select d.id, d.workspace_id, d.pipeline_id, d.value, s.kind, s.name as from_name from deal d join pipeline_stage s on s.id = d.stage_id where d.id = ${dealId}),
      won as (select s.id, s.name from pipeline_stage s join d on s.pipeline_id = d.pipeline_id where s.kind = 'won' order by s.position limit 1)
    update deal set stage_id = won.id, stage_changed_at = now(), closed_at = now(), booked_on = coalesce(deal.booked_on, (now() at time zone 'Asia/Kolkata')::date),
      value = coalesce(deal.value, ${contract}), lost_reason = null, lost_to = null, revisit_on = null
    from d, won where deal.id = d.id and d.kind = 'open'
    returning deal.workspace_id as "workspaceId", d.from_name as "fromName", won.name as "toName"`);
  const moved = (r.rows as Array<{ workspaceId: string; fromName: string; toName: string }>)[0];
  if (moved) {
    await tx.execute(sql`insert into deal_activity (workspace_id, deal_id, type, body, created_by)
      values (${moved.workspaceId}, ${dealId}, 'stage', ${`Moved from ${moved.fromName} to ${moved.toName} (project P-${String(projectNumber).padStart(4, '0')} started)`}, ${userId})`);
  }
  return Boolean(moved);
}


export interface BillFigures {
  id: string;
  billed: number;
  tdsDeducted: number;
  paid: number;
  /** What the firm still owes the vendor on it. */
  due: number;
  overdue: boolean;
}
export interface VendorFigures {
  id: string;
  billed: number;
  payables: number;
  overdue: number;
  credits: number;
  openOrders: number;
}

export async function billFigures(list: string[]): Promise<Map<string, BillFigures>> {
  if (!list.length) return new Map();
  const r = await rows<Record<string, unknown>>(sql`select * from figures_bill where id in (${ids(list)})`);
  return new Map(r.map((x) => [x.id as string, { id: x.id as string, billed: num(x.billed)!, tdsDeducted: num(x.tds_deducted)!, paid: num(x.paid)!, due: num(x.due)!, overdue: Boolean(x.overdue) }]));
}

export async function vendorFigures(list: string[]): Promise<Map<string, VendorFigures>> {
  if (!list.length) return new Map();
  const r = await rows<Record<string, unknown>>(sql`select * from figures_vendor where id in (${ids(list)})`);
  return new Map(r.map((x) => [x.id as string, { id: x.id as string, billed: num(x.billed)!, payables: num(x.payables)!, overdue: num(x.overdue)!, credits: num(x.credits)!, openOrders: Number(x.open_orders ?? 0) }]));
}

/** What the firm owes all its vendors: total, late, and due in the next 7 days. */
export async function payables(workspaceId: string, only: { projectId?: string; vendorId?: string } = {}) {
  const [r] = await rows<Record<string, unknown>>(sql`select coalesce(sum(due), 0) as owed, coalesce(sum(due) filter (where overdue), 0) as overdue,
    coalesce(sum(due) filter (where due_date >= (now() at time zone 'Asia/Kolkata')::date and due_date <= (now() at time zone 'Asia/Kolkata')::date + 7), 0) as due_week
    from figures_bill where workspace_id = ${workspaceId}${only.projectId ? sql` and project_id = ${only.projectId}` : sql``}${only.vendorId ? sql` and vendor_id = ${only.vendorId}` : sql``}`);
  return { owed: num(r?.owed) ?? 0, overdue: num(r?.overdue) ?? 0, dueWeek: num(r?.due_week) ?? 0 };
}
