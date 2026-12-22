import { sql, type SQL } from 'drizzle-orm';
import { db } from '../db/client.js';
import { now } from './clock.js';
import { extraNotBilled } from './client-money.js';
import { allocate, stepDues } from './milestones.js';

/**
 * The one source for derived figures. The definitions live in the database views figures_invoice, figures_project,
 * figures_contact and figures_deal; money received comes from client_receipt and project_receipt, where each payment
 * appears once whether it sits on a project, an invoice or an advance (migrations 0079 and 0149); every route, report, tile and badge reads them through here,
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
  /** Returned to the client. `received` is already less this. */
  refunded: number;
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
  /** Returned to the client. `received` is already less this. */
  refunded: number;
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
  /** Still to collect on its project: the same figure the project shows. Null with no project or no contract value. */
  balance: number | null;
  /** Returned to the client. `received` is already less this. */
  refunded: number;
}

type On = Pick<typeof db, 'execute'>;
const rows = async <T>(q: SQL, on: On = db) => (await on.execute(q)).rows as T[];

export async function invoiceFigures(list: string[], on: On = db): Promise<Map<string, InvoiceFigures>> {
  if (!list.length) return new Map();
  const r = await rows<Record<string, unknown>>(sql`select id, billed, received, credited, due, overdue from figures_invoice where id in (${ids(list)})`, on);
  return new Map(r.map((x) => [x.id as string, { id: x.id as string, billed: num(x.billed)!, received: num(x.received)!, credited: num(x.credited)!, due: num(x.due)!, overdue: Boolean(x.overdue) }]));
}

export async function projectFigures(list: string[], on: On = db): Promise<Map<string, ProjectFigures>> {
  if (!list.length) return new Map();
  const r = await rows<Record<string, unknown>>(sql`select * from figures_project where id in (${ids(list)})`, on);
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
  refunded: num(x.refunded) ?? 0,
});

export interface ProjectCost {
  key: string;
  date: string;
  who: string;
  what: string;
  costCode: string | null;
  amount: number;
  kind: 'order' | 'bill' | 'expense' | 'labour' | 'stock';
  sourceId: string;
}

/** Every cost on a project, once, newest first (the view project_cost): the rows that make up its cost so far. */
export async function projectCosts(projectId: string): Promise<ProjectCost[]> {
  const r = await rows<ProjectCost>(sql`select key, date::text as date, who, what, cost_code as "costCode", amount::float as amount, kind, source_id as "sourceId" from project_cost where project_id = ${projectId} order by date desc, key`);
  return r.map((x) => ({ ...x, amount: Number(x.amount) }));
}

export async function contactFigures(list: string[]): Promise<Map<string, ContactFigures>> {
  if (!list.length) return new Map();
  const r = await rows<Record<string, unknown>>(sql`select * from figures_contact where id in (${ids(list)})`);
  return new Map(r.map((x) => [x.id as string, { id: x.id as string, billed: num(x.billed)!, received: num(x.received)!, due: num(x.due)!, overdueInvoices: Number(x.overdue_invoices ?? 0), advanceUnused: num(x.advance_unused)!, unapplied: num(x.unapplied) ?? 0, refunded: num(x.refunded) ?? 0 }]));
}

export async function dealFigures(list: string[]): Promise<Map<string, DealFigures>> {
  if (!list.length) return new Map();
  const r = await rows<Record<string, unknown>>(sql`select d.*, (select sum(p.balance) from figures_project p where p.deal_id = d.id) as balance from figures_deal d where d.id in (${ids(list)})`);
  return new Map(r.map((x) => [x.id as string, { id: x.id as string, value: num(x.value), acceptedQuote: num(x.accepted_quote), latestQuote: num(x.latest_quote), contract: num(x.contract)!, billed: num(x.billed)!, received: num(x.received)!, due: num(x.due)!, balance: num(x.balance), refunded: num(x.refunded) ?? 0 }]));
}

export interface ProjectReceipt {
  id: string;
  /** p: on the project, i: on its invoice, a: an advance or a paid retainer. */
  src: 'p' | 'i' | 'a';
  number: number | null;
  milestoneId: string | null;
  invoiceId: string | null;
  /** Shown as one, kept in parts: it is changed from its receipt. */
  parts?: boolean;
  /** What it settled: the money, TDS and bank charges. */
  value: number;
  tds: number;
  bankCharges: number;
  depositTo: string | null;
  amount: number;
  receivedOn: string;
  mode: string;
  reference: string | null;
  note: string | null;
  byName: string | null;
  /** Paid for extra work, billed on its own: no part of the payment schedule. */
  extra: boolean;
  /** On a tax invoice that names no payment step and no quotation. */
  loose: boolean;
  /** How much of it was returned to the client. `value` is already less this. */
  refunded: number;
}

const loose = sql.raw(`coalesce(oi.kind = 'tax' and oi.milestone_id is null and oi.quotation_id is null, false) as loose`);
/** Steps with a tax invoice of their own already issued. */
const billedStep = sql.raw(`exists (select 1 from invoice bi where bi.milestone_id = m.id and bi.kind = 'tax' and bi.status not in ('draft', 'void', 'pending_approval')) as billed`);

/** A step falls due at the start of the job, or when the stage it waits for is done. */
const stepIsDue = sql.raw(`(m.stage_id is null or st.status = 'done')`);

/** A project's payment schedule with what each step comes to and what the client has paid for it. The one answer to "is this step paid", for the project, its invoices and every reminder. */
export async function schedule(p: { id: string; contractValue: number | null }, receipts?: ProjectReceipt[], on: On = db) {
  const steps = await rows<{ id: string; label: string; percent: number; billed: boolean; isDue: boolean }>(sql`select m.id, m.label, m.percent::float as percent, ${billedStep}, ${stepIsDue} as "isDue" from project_milestone m left join project_stage st on st.id = m.stage_id where m.project_id = ${p.id} order by m.position`, on);
  const dues = stepDues(p.contractValue, steps);
  const paid = (receipts ?? (await projectReceipts(p.id, on))).filter((r) => !r.extra).reverse();
  return allocate(steps.map((s, i) => ({ ...s, due: dues[i] ?? null })), paid.map((r) => ({ milestoneId: r.milestoneId, amount: r.value, loose: r.loose })));
}

/** Each payment from the client on a project, once, newest first. An advance used on two steps gives a row for each. */
export async function projectReceipts(projectId: string, on: On = db): Promise<ProjectReceipt[]> {
  const r = await rows<ProjectReceipt>(sql`
    select r.id, r.src, coalesce(pp.number, ip.number, a.number) as number, r.milestone_id as "milestoneId", r.invoice_id as "invoiceId", r.extra, ${loose}, r.refunded::float as refunded, r.amount::float as value, coalesce(pp.tds, ip.tds, 0)::float as tds, coalesce(pp.bank_charges, ip.bank_charges, 0)::float as "bankCharges", coalesce(pp.deposit_to, ip.deposit_to, a.deposit_to) as "depositTo",
      (case when r.src = 'p' then pp.amount when r.src = 'i' then ip.amount else r.amount + r.refunded end)::float as amount, r.received_on::text as "receivedOn",
      coalesce(pp.mode, ip.mode, a.mode) as mode, coalesce(pp.reference, ip.reference, a.reference) as reference,
      coalesce(pp.note, ip.note, inv.number, a.description) as note, u.name as "byName"
    from project_receipt r
    left join project_payment pp on r.src = 'p' and pp.id = r.id
    left join invoice_payment ip on r.src = 'i' and ip.id = r.id
    left join customer_advance a on r.src = 'a' and a.id = r.id
    left join invoice inv on inv.id = a.retainer_id left join invoice oi on oi.id = r.invoice_id
    left join "user" u on u.id = coalesce(pp.created_by, ip.created_by, a.created_by)
    where r.project_id = ${projectId} order by r.received_on desc, r.created_at desc`, on);
  return r.map((x) => ({ ...x, value: Number(x.value), tds: Number(x.tds), amount: Number(x.amount), refunded: Number(x.refunded) }));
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
 * its pipeline's first booked stage, keeps its value or takes the one given (the project's contract, as the firm keeps lead values), and the change is logged.
 */
export async function bookDealForProject(tx: Pick<typeof db, 'execute'>, dealId: string, projectNumber: number, value: number | null, userId: string) {
  const r = await tx.execute(sql`
    with d as (select d.id, d.workspace_id, d.pipeline_id, d.value, s.kind, s.name as from_name from deal d join pipeline_stage s on s.id = d.stage_id where d.id = ${dealId}),
      won as (select s.id, s.name from pipeline_stage s join d on s.pipeline_id = d.pipeline_id where s.kind = 'won' order by s.position limit 1)
    update deal set stage_id = won.id, stage_changed_at = now(), closed_at = now(), booked_on = coalesce(deal.booked_on, (now() at time zone 'Asia/Kolkata')::date),
      value = coalesce(deal.value, ${value}), lost_reason = null, lost_to = null, revisit_on = null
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
    coalesce(sum(due) filter (where due_date >= (now() at time zone 'Asia/Kolkata')::date and due_date <= (now() at time zone 'Asia/Kolkata')::date + 7), 0) as due_week,
    count(*) filter (where due > 0)::int as bills, count(*) filter (where overdue and due > 0)::int as overdue_bills
    from figures_bill where workspace_id = ${workspaceId}${only.projectId ? sql` and project_id = ${only.projectId}` : sql``}${only.vendorId ? sql` and vendor_id = ${only.vendorId}` : sql``}`);
  return { owed: num(r?.owed) ?? 0, overdue: num(r?.overdue) ?? 0, dueWeek: num(r?.due_week) ?? 0, bills: Number(r?.bills ?? 0), overdueBills: Number(r?.overdue_bills ?? 0) };
}


/**
 * What clients owe by payment schedule, per project: instalments that have fallen due (the booking advance, or their
 * stage is done) less what was paid, with payments applied to the schedule exactly as the project page does. Reports
 * (Outstanding), Home ("Money owed to you") and Dues all read this, so they give one answer to "who owes me".
 * `managers` limits it to projects managed by those people.
 */
export async function scheduleDues(workspaceId: string, managers?: string[] | null, contactId?: string) {
  const mine = managers ? sql`and pr.manager_id in (${sql.join(managers.length ? managers.map((m) => sql`${m}`) : [sql`null`], sql`, `)})` : sql``;
  const whose = contactId ? sql`and pr.contact_id = ${contactId}` : sql``;
  const ms = await rows<{ id: string; project_id: string; number: number; name: string; client_name: string; contract: number; percent: number; billed: boolean; is_due: boolean; due_on: string | null; position: number }>(sql`
    select m.id, pr.id as project_id, pr.number, pr.name, pr.client_name, m.position,
      pr.contract_value::float as contract, m.percent::float as percent, ${billedStep},
      ${stepIsDue} as is_due,
      coalesce(st.actual_end, pr.start_date, (pr.created_at at time zone 'Asia/Kolkata')::date)::text as due_on
    from project_milestone m
    join project pr on pr.id = m.project_id
    left join project_stage st on st.id = m.stage_id
    where pr.workspace_id = ${workspaceId} and pr.status <> 'cancelled' and pr.contract_value is not null ${mine} ${whose}
    order by pr.id, m.position`);
  const pays = await rows<{ project_id: string; milestone_id: string | null; amount: number; loose: boolean }>(sql`
    select pay.project_id, pay.milestone_id, pay.amount, ${loose} from project_receipt pay join project pr on pr.id = pay.project_id left join invoice oi on oi.id = pay.invoice_id
    where pr.workspace_id = ${workspaceId} and not pay.extra ${whose} order by pay.received_on, pay.created_at`);
  const num = (v: unknown) => Number(v ?? 0);
  const stepsOf = (pid: string) => {
    const steps = ms.filter((m) => m.project_id === pid);
    const dues = stepDues(num(steps[0]?.contract) || null, steps);
    return steps.map((m, i) => ({ ...m, due: dues[i] ?? 0 }));
  };
  const due = [...new Set(ms.map((m) => m.project_id))].flatMap((pid) =>
    allocate(
      stepsOf(pid),
      pays.filter((x) => x.project_id === pid).map((x) => ({ milestoneId: x.milestone_id, amount: num(x.amount), loose: x.loose })),
    )
      .filter((m) => m.is_due)
      .map((m) => ({ ...m, amount: m.due })),
  );
  const today = new Date(now().getTime() + 330 * 60_000).toISOString().slice(0, 10);
  const age = (d: string | null) => (d ? Math.max(0, Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${d}T00:00:00Z`)) / 86_400_000)) : 0);
  const open = due.map((r) => ({ ...r, balance: Math.max(0, num(r.amount) - num(r.received)), days: age(r.due_on) })).filter((r) => r.balance > 0);
  const byProject = new Map<string, { id: string; number: number; name: string; client: string; balance: number; oldest: number }>();
  for (const r of open) {
    const cur = byProject.get(r.project_id) ?? { id: r.project_id, number: r.number, name: r.name, client: r.client_name, balance: 0, oldest: 0 };
    cur.balance += r.balance;
    cur.oldest = Math.max(cur.oldest, r.days);
    byProject.set(r.project_id, cur);
  }
  return { open, projects: [...byProject.values()], outstanding: open.reduce((s, r) => s + r.balance, 0) };
}

/**
 * What has fallen due by payment schedule but is on no invoice yet. Each step is compared with its own invoice: a bill
 * waiting for one step says nothing about another. An invoice for the job as a whole counts towards what is left.
 */
export async function dueNotBilled(workspaceId: string, contactId?: string) {
  const { open } = await scheduleDues(workspaceId, null, contactId);
  const waiting = await rows<{ project_id: string; milestone_id: string | null; due: number }>(sql`
    select f.project_id, i.milestone_id, sum(f.due)::float as due from figures_invoice f join invoice i on i.id = f.id join project p on p.id = f.project_id
      left join quotation q on q.id = i.quotation_id
    where f.workspace_id = ${workspaceId} and f.due > 0 and (i.milestone_id is not null or q.id is null or quotation_began(q.workspace_id, q.number) <= p.created_at)
    group by f.project_id, i.milestone_id`);
  const byProject = new Map<string, number>();
  for (const s of open) {
    const own = waiting.filter((w) => w.milestone_id === s.id).reduce((n, w) => n + Number(w.due), 0);
    byProject.set(s.project_id, (byProject.get(s.project_id) ?? 0) + Math.max(0, s.balance - own));
  }
  const extra = await extraNotBilled(workspaceId, contactId);
  for (const pid of extra.keys()) if (!byProject.has(pid)) byProject.set(pid, 0);
  const left = [...byProject].map(([pid, x]) => Math.max(0, x - waiting.filter((w) => w.project_id === pid && !w.milestone_id).reduce((n, w) => n + Number(w.due), 0)) + (extra.get(pid) ?? 0)).filter((x) => x > 0.5);
  return { amount: Math.round(left.reduce((s, x) => s + x, 0) * 100) / 100, projects: left.length };
}

/** Advances a client paid that no project holds for a step of its own: money on account, by contact. `unasked` leaves out money paid on an advance invoice, which is for that invoice's work. */
export async function onAccount(contactIds: string[], unasked = false): Promise<Map<string, number>> {
  if (!contactIds.length) return new Map();
  const r = await rows<{ id: string; balance: number }>(sql`select x.contact_id as id, sum(b.balance)::float as balance from client_receipt x join advance_balance b on b.id = x.id
    where x.src = 'a' and x.project_id is null ${unasked ? sql`and x.invoice_id is null` : sql``} and x.contact_id in (${ids(contactIds)}) group by x.contact_id`);
  return new Map(r.map((x) => [x.id, Number(x.balance)]));
}

/** "Money owed to you" in one place: what is on unpaid invoices, how much of that is overdue, and what is due but not billed. */
export async function moneyOwed(workspaceId: string) {
  const inv = await receivables(workspaceId);
  const more = await dueNotBilled(workspaceId);
  return { invoiced: inv.due, overdue: inv.overdueDue, overdueCount: inv.overdue, notInvoiced: more.amount, notInvoicedProjects: more.projects, total: inv.due + more.amount };
}
