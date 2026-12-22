// Work on a job that no tax invoice covers yet. A job is not closed while there is any, unless someone says it is billed
// outside ArchCRM: GST asks for an invoice once the work is done, and money received without one is easily forgotten.
import { and, asc, eq, sql } from 'drizzle-orm';
import { db } from '../db/client.js';
import { invoice, project, projectMilestone, quotation } from '../db/schema/index.js';
import { isJobQuote, stepInvoices } from './already-billed.js';
import { projectFigures, schedule } from './figures.js';

export interface UnbilledItem {
  label: string;
  amount: number;
  /** What "Raise invoice" makes: a step's invoice, an extra quotation's, or a blank one on the project. */
  milestoneId?: string;
  quotationId?: string;
  /** A draft already made for it, waiting to be sent. */
  draftId?: string;
}
export interface Unbilled {
  amount: number;
  /** How much of it the client has already paid. */
  received: number;
  items: UnbilledItem[];
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export async function unbilledOn(p: typeof project.$inferSelect): Promise<Unbilled> {
  const none = { amount: 0, received: 0, items: [] };
  if (p.status === 'cancelled' || p.billedElsewhere) return none;
  const fig = (await projectFigures([p.id])).get(p.id);
  const [on] = (
    await db.execute(sql`select
      (select coalesce(sum(f.billed - f.credited), 0) from figures_invoice f where f.project_id = ${p.id} and f.kind in ('tax', 'debit_note'))::float as billed,
      (select coalesce(sum(b.balance), 0) from customer_advance a join advance_balance b on b.id = a.id left join invoice r on r.id = a.retainer_id where coalesce(a.project_id, r.project_id) = ${p.id})::float as advances`)
  ).rows as Array<{ billed: number; advances: number }>;
  const held = r2((fig?.unapplied ?? 0) + Number(on?.advances ?? 0));
  const amount = r2(Math.max(0, fig?.contract == null ? held : fig.contract - Number(on?.billed ?? 0)));
  if (amount <= 1) return none;
  const steps = await db.select().from(projectMilestone).where(eq(projectMilestone.projectId, p.id)).orderBy(asc(projectMilestone.position));
  const dues = await schedule(p, undefined);
  const billing = await stepInvoices(db, p, steps);
  const draftOf = (where: ReturnType<typeof eq>) => db.select({ id: invoice.id }).from(invoice).where(and(where, eq(invoice.kind, 'tax'), eq(invoice.status, 'draft'))).limit(1);
  const items: UnbilledItem[] = [];
  for (const s of steps) {
    const has = billing.get(s.id)?.invoice;
    if (has?.kind === 'tax' && has.status !== 'draft') continue;
    const due = dues.find((d) => d.id === s.id)?.due ?? 0;
    if (due > 0) items.push({ label: s.label, amount: due, milestoneId: s.id, draftId: has?.kind === 'tax' ? has.id : undefined });
  }
  for (const q of await db.select().from(quotation).where(and(eq(quotation.projectId, p.id), eq(quotation.status, 'accepted')))) {
    if (await isJobQuote(q, p)) continue;
    const [sent] = await db.select({ id: invoice.id }).from(invoice).where(and(eq(invoice.quotationId, q.id), eq(invoice.kind, 'tax'), sql`${invoice.status} not in ('draft', 'void')`)).limit(1);
    if (!sent) items.push({ label: q.title, amount: q.total, quotationId: q.id, draftId: (await draftOf(eq(invoice.quotationId, q.id)))[0]?.id });
  }
  // Invoices that name no step, or changes with no quotation: the parts do not add up to what is left, so it is one amount.
  const sum = items.reduce((n, i) => n + i.amount, 0);
  if (sum > amount + 1) return { amount, received: Math.min(held, amount), items: [{ label: '', amount }] };
  if (sum < amount - 1) items.push({ label: '', amount: r2(amount - sum) });
  return { amount, received: Math.min(held, amount), items };
}
