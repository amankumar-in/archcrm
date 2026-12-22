// The same work is billed once. A quotation can be billed whole, or step by step on its project's payment schedule, never both.
import { and, eq, inArray, isNull, or, sql, type SQL } from 'drizzle-orm';
import { db, type db as Db } from '../db/client.js';
import { invoice, project, quotation } from '../db/schema/index.js';
import { HttpError } from './errors.js';

type Tx = Pick<typeof Db, 'select' | 'execute'>;
export interface Billed {
  id: string;
  number: string | null;
  status: string;
  kind: string;
  milestoneId: string | null;
  quotationId: string | null;
}

/** A tax invoice that still stands: not void, and not taken back in full by credit notes. */
const stands = and(
  eq(invoice.kind, 'tax'),
  sql`${invoice.status} <> 'void'`,
  sql`(${invoice.total} = 0 or ${invoice.total} > coalesce((select sum(c.total) from invoice c where c.credit_for_id = ${invoice.id} and c.kind = 'credit_note' and c.status not in ('draft', 'void')), 0))`,
);
const fields = { id: invoice.id, number: invoice.number, status: invoice.status, kind: invoice.kind, milestoneId: invoice.milestoneId, quotationId: invoice.quotationId };

/** When a quotation was first made: a new version is the same work. */
const began = sql`quotation_began(${quotation.workspaceId}, ${quotation.number})`;
/** Whether a quotation is the job a project was started from, not extra work agreed later. */
export async function isJobQuote(q: { workspaceId: string; number: number }, p: { createdAt: Date }, tx: Pick<typeof Db, 'execute'> = db) {
  const [r] = (await tx.execute(sql`select quotation_began(${q.workspaceId}, ${q.number}) <= ${p.createdAt.toISOString()}::timestamptz as job`)).rows as Array<{ job: boolean | null }>;
  return Boolean(r?.job);
}

/** Quotations a project was started from. One made later is for extra work and is billed on its own. */
export const startedFrom = (p: { id: string; createdAt: Date; dealId: string | null }): SQL =>
  and(or(eq(quotation.projectId, p.id), p.dealId ? eq(quotation.dealId, p.dealId) : undefined), sql`${began} <= ${p.createdAt.toISOString()}::timestamptz`)!;

/** Invoices that already bill all of this project's agreed work, whichever way they were made. */
export const wholeJobInvoices = async (tx: Tx, p: typeof project.$inferSelect): Promise<Billed[]> =>
  tx.select(fields).from(invoice).innerJoin(quotation, eq(quotation.id, invoice.quotationId)).where(and(stands, isNull(invoice.milestoneId), eq(invoice.workspaceId, p.workspaceId), startedFrom(p)));

const refuse = (what: string, by: Billed) => {
  throw new HttpError(409, 'already_billed', by.number ? `${what} is already billed on ${by.number}. Open that invoice, or void it first.` : `${what} already has a draft invoice. Open that draft, or delete it first.`);
};

/**
 * Refuses a second tax invoice for the same quotation or payment step. Runs inside the transaction that adds the
 * invoice, under a lock, so two people pressing together cannot both get one.
 */
export async function assertNotBilled(tx: Tx, workspaceId: string, of: { quote?: typeof quotation.$inferSelect; quoteLabel?: string; project?: typeof project.$inferSelect | null; milestone?: { id: string; label: string } }) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`bill:${workspaceId}`}))`);
  if (of.milestone) {
    const [own] = await tx.select(fields).from(invoice).where(and(stands, eq(invoice.workspaceId, workspaceId), eq(invoice.milestoneId, of.milestone.id)));
    if (own) refuse(`“${of.milestone.label}”`, own);
    const [whole] = of.project ? await wholeJobInvoices(tx, of.project) : [];
    if (whole) refuse('This work', whole);
  }
  if (of.quote) {
    const q = of.quote;
    // Every version of one number is the same work.
    const versions = tx.select({ id: quotation.id }).from(quotation).where(and(eq(quotation.workspaceId, workspaceId), eq(quotation.number, q.number)));
    const [own] = await tx.select(fields).from(invoice).where(and(stands, eq(invoice.workspaceId, workspaceId), inArray(invoice.quotationId, versions)));
    if (own) refuse(of.quoteLabel ?? 'This quotation', own);
    const [p] = await tx.select().from(project).where(and(eq(project.workspaceId, workspaceId), or(q.projectId ? eq(project.id, q.projectId) : undefined, q.dealId ? eq(project.dealId, q.dealId) : undefined, sql`false`)));
    if (p && (await isJobQuote(q, p, tx))) {
      const [step] = await tx.select(fields).from(invoice).where(and(stands, eq(invoice.projectId, p.id), sql`${invoice.milestoneId} is not null`));
      if (step) refuse(`Part of ${of.quoteLabel ?? 'this quotation'}`, step);
    }
  }
}

/** What an invoice on a project is for: a step of the payment schedule, the whole agreed job, extra work, or not said. */
export async function invoiceFor(tx: Tx, p: typeof project.$inferSelect, inv: { id: string; milestoneId: string | null; quotationId: string | null }): Promise<'step' | 'job' | 'extra' | 'other'> {
  if (inv.milestoneId) return 'step';
  if (!inv.quotationId) return 'other';
  const [own] = await tx.select({ id: quotation.id }).from(quotation).where(and(eq(quotation.id, inv.quotationId), startedFrom(p)));
  return own ? 'job' : 'extra';
}

/** For each payment step: the invoice that bills it or asks for it, and whether a tax invoice can still be raised. */
export async function stepInvoices(tx: Tx, p: typeof project.$inferSelect, steps: Array<{ id: string; position: number }>) {
  const own = await tx.select(fields).from(invoice).where(and(stands, eq(invoice.projectId, p.id), sql`${invoice.milestoneId} is not null`));
  const [whole] = await wholeJobInvoices(tx, p);
  // An advance invoice asks for the first step.
  const [asked] = await tx.select(fields).from(invoice).where(and(eq(invoice.projectId, p.id), eq(invoice.kind, 'retainer'), sql`${invoice.status} <> 'void'`)).orderBy(invoice.createdAt).limit(1);
  const show = (x: Billed | undefined | null) => (x ? { id: x.id, number: x.number, status: x.status, kind: x.kind } : null);
  return new Map(
    steps.map((m) => {
      const billed = own.find((x) => x.milestoneId === m.id) ?? whole;
      const ask = m.position === 0 ? asked : undefined;
      return [m.id, { invoice: show(billed ?? ask), canBill: !billed && (!ask || ask.status === 'paid' || ask.status === 'draft') }] as const;
    }),
  );
}
