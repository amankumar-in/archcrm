// What a client has paid and what is asked of them now. Every page, print and message that goes to a client reads its
// payment words from here, so nobody is asked for money that has already come in.
import { and, desc, eq, or, sql } from 'drizzle-orm';
import { db } from '../db/client.js';
import { deal, project, quotation } from '../db/schema/index.js';
import { paymentSteps } from '../modules/quote-math.js';
import { isJobQuote } from './already-billed.js';
import { dueNotBilled, onAccount, projectReceipts, schedule } from './figures.js';
import { allocate } from './milestones.js';

export interface ClientStep {
  label: string;
  percent: number;
  amount: number;
  received: number;
  /** Fallen due and not paid in full. */
  due: boolean;
  /** The date on the invoice that asks for it, once there is one. */
  by?: string | null;
}
export interface ClientMoney {
  steps: ClientStep[];
  /** What came in, before anything was returned. */
  received: number;
  refunded: number;
  /** To pay now, after everything received. */
  due: number;
  cancelled: boolean;
  /** Its project has started, so there is no start date left to confirm. */
  running?: boolean;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Money the client has paid on account comes off what is asked, oldest step first. */
function ask(steps: ClientStep[], received: number, account: number, cancelled = false): ClientMoney {
  let free = account;
  const shown = steps.map((s) => {
    const use = s.due ? Math.min(free, Math.max(0, s.amount - s.received)) : 0;
    free -= use;
    const got = r2(s.received + use);
    return { ...s, received: got, due: !cancelled && s.due && s.amount - got > 0.5 };
  });
  return { steps: shown, received: r2(received + account - free), refunded: 0, due: r2(shown.reduce((n, s) => n + (s.due ? s.amount - s.received : 0), 0)), cancelled };
}

/** A project's payment schedule as its client sees it. */
export async function projectMoney(p: typeof project.$inferSelect): Promise<ClientMoney> {
  const receipts = await projectReceipts(p.id);
  const steps = await schedule(p, receipts);
  const account = p.contactId ? ((await onAccount([p.contactId], true)).get(p.contactId) ?? 0) : 0;
  const asked = (await db.execute(sql`select i.milestone_id as id, min(i.due_date)::text as by from invoice i join figures_invoice f on f.id = i.id where i.project_id = ${p.id} and i.milestone_id is not null and f.due > 0.005 group by 1`)).rows as Array<{ id: string; by: string | null }>;
  const refunded = r2(receipts.filter((r) => !r.extra).reduce((n, r) => n + r.refunded, 0));
  const money = ask(steps.map((s) => ({ by: asked.find((a) => a.id === s.id)?.by ?? null, label: s.label, percent: s.percent, amount: s.due ?? 0, received: s.received, due: s.isDue })), receipts.filter((r) => !r.extra).reduce((n, r) => n + r.value, 0), account, p.status === 'cancelled');
  return { ...money, received: r2(money.received + refunded), refunded };
}

/** An accepted quotation: its steps, what has come in for each, and what is left to pay now. Null while nothing is agreed. */
export async function quoteMoney(q: typeof quotation.$inferSelect): Promise<ClientMoney | null> {
  if (q.status !== 'accepted') return null;
  const [p] =
    q.projectId || q.dealId
      ? await db.select().from(project).where(and(eq(project.workspaceId, q.workspaceId), or(q.projectId ? eq(project.id, q.projectId) : undefined, q.dealId ? eq(project.dealId, q.dealId) : undefined))).orderBy(desc(project.createdAt)).limit(1)
      : [];
  // The quotation the project was started from is paid by the project's schedule. One made later is for extra work.
  if (p && p.contractValue !== null && (await isJobQuote(q, p))) {
    const money = await projectMoney(p);
    if (money.steps.length) return { ...money, running: true };
  }
  // Its own invoices: what they received (every version of the number), the advance invoice included.
  const [own] = (
    await db.execute(sql`select coalesce(sum(f.received), 0)::float as received, coalesce(bool_or(i.kind = 'tax' and f.billed > f.credited), false) as billed, min(i.due_date) filter (where i.kind = 'tax' and f.due > 0.005)::text as by from figures_invoice f join invoice i on i.id = f.id join quotation v on v.id = i.quotation_id
      where v.workspace_id = ${q.workspaceId} and v.number = ${q.number} and i.kind in ('tax', 'retainer') and i.status <> 'void'
        and not exists (select 1 from invoice_payment x where x.invoice_id = i.id and x.advance_id in (select a.id from customer_advance a join invoice r on r.id = a.retainer_id join quotation rv on rv.id = r.quotation_id where rv.workspace_id = v.workspace_id and rv.number = v.number))`)
  ).rows as Array<{ received: number; billed: boolean; by: string | null }>;
  const [booked] = !p && q.dealId ? await db.select({ advance: deal.advanceAmount }).from(deal).where(eq(deal.id, q.dealId)) : [];
  // Billed whole, every step is asked for by that invoice.
  const received = Number(own?.received ?? 0) || Number(booked?.advance ?? 0);
  const planned = paymentSteps(q.paymentTerms, q.total);
  const filled = allocate(planned.map((s, i) => ({ id: String(i), label: s.label, percent: s.percent, amount: s.amount, due: s.amount as number | null })), [{ milestoneId: null, amount: received }]);
  const account = q.contactId ? ((await onAccount([q.contactId], true)).get(q.contactId) ?? 0) : 0;
  return { running: Boolean(p), ...ask(filled.map((s, i) => ({ label: s.label, percent: s.percent, amount: s.amount, received: s.received, due: i === 0 || Boolean(own?.billed), by: own?.by ?? null })), received, account, p?.status === 'cancelled') };
}

/** The extra work a client has agreed on a project: what came in for it and what is to be paid now, invoiced or not. */
export async function extraMoney(p: typeof project.$inferSelect): Promise<{ received: number; due: number }> {
  const list = await db.select().from(quotation).where(and(eq(quotation.projectId, p.id), eq(quotation.status, 'accepted')));
  const sum = { received: 0, due: 0 };
  for (const q of list) {
    if (await isJobQuote(q, p)) continue;
    const m = await quoteMoney(q);
    sum.received = r2(sum.received + (m?.received ?? 0));
    sum.due = r2(sum.due + (m?.due ?? 0));
  }
  return sum;
}

/** Extra work agreed after booking whose payment has fallen due and is on no invoice yet, by project. */
export async function extraNotBilled(workspaceId: string, contactId?: string): Promise<Map<string, number>> {
  const list = await db
    .select({ q: quotation, p: { id: project.id } })
    .from(quotation)
    .innerJoin(project, eq(project.id, quotation.projectId))
    .where(and(eq(quotation.workspaceId, workspaceId), eq(quotation.status, 'accepted'), sql`${project.status} <> 'cancelled'`, contactId ? eq(project.contactId, contactId) : undefined, sql`quotation_began(${quotation.workspaceId}, ${quotation.number}) > ${project.createdAt}`));
  const by = new Map<string, number>();
  for (const { q, p } of list) {
    const [w] = (await db.execute(sql`select coalesce(sum(f.due), 0)::float as due from figures_invoice f join invoice i on i.id = f.id join quotation v on v.id = i.quotation_id where v.workspace_id = ${workspaceId} and v.number = ${q.number}`)).rows as Array<{ due: number }>;
    const left = r2(((await quoteMoney(q))?.due ?? 0) - Number(w?.due ?? 0));
    if (left > 0.5) by.set(p.id, r2((by.get(p.id) ?? 0) + left));
  }
  return by;
}

/**
 * What a client is asked for now, over everything: unpaid invoices and steps fallen due that are on no invoice yet, less
 * money on account. The portal's "Balance payable", and the amount a payment reminder names.
 */
export async function askedNow(workspaceId: string, contactId: string): Promise<{ due: number; dues: Map<string, { due: number; account: number }>; used: number }> {
  const dues = await clientDues(contactId);
  const used = [...dues.values()].reduce((n, x) => n + x.account, 0);
  const notBilled = (await dueNotBilled(workspaceId, contactId)).amount;
  const free = Math.max(0, ((await onAccount([contactId])).get(contactId) ?? 0) - used);
  return { due: r2([...dues.values()].reduce((n, x) => n + x.due, 0) + Math.max(0, notBilled - free)), dues, used };
}

/** What is still asked on each of a client's open invoices. Money on account comes off the oldest first. */
export async function clientDues(contactId: string, on: Pick<typeof db, 'execute'> = db): Promise<Map<string, { due: number; account: number }>> {
  const open = (
    await on.execute(sql`select f.id, f.due::float as due from figures_invoice f join invoice i on i.id = f.id left join project p on p.id = i.project_id
      where coalesce(i.contact_id, p.contact_id) = ${contactId} and f.due > 0.005 order by coalesce(i.due_date, i.invoice_date), i.invoice_date, i.number`)
  ).rows as Array<{ id: string; due: number }>;
  let free = open.length ? ((await onAccount([contactId])).get(contactId) ?? 0) : 0;
  return new Map(
    open.map((i) => {
      const account = r2(Math.min(free, Number(i.due)));
      free -= account;
      return [i.id, { due: r2(Number(i.due) - account), account }] as const;
    }),
  );
}
