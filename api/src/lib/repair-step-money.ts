import { eq, inArray, sql } from 'drizzle-orm';
import { db } from '../db/client.js';
import { invoice, projectPayment } from '../db/schema/index.js';
import { applyProjectCredits, settle } from '../routes/invoices.js';
import { logPurchase, rupees } from './purchase-log.js';

interface Found {
  id: string;
  firm: string;
  project: string;
  projectId: string;
  payment: string;
  paidFor: string | null;
  invoiceId: string;
  invoiceNumber: string | null;
  invoiceStep: string | null;
  amount: number;
  automatic: boolean;
}

/**
 * Certain: the invoice bills one step, the payment is marked for another, and the app itself moved it (its note on the
 * invoice was written as the invoice was issued or the payment recorded). No person chose it, so it goes back. Everything
 * else that does not match is listed for a person: money put on an invoice by hand, or on one with no step.
 */
export async function repairStepMoney({ firm, apply }: { firm?: string; apply: boolean }) {
  const found = (
    await db.execute(sql`
      select pp.id, w.name as firm, concat('P-', lpad(p.number::text, 4, '0')) as project, p.id as "projectId", concat('PR-', lpad(coalesce(pp.number, 0)::text, 4, '0')) as payment,
        paid.label as "paidFor", i.id as "invoiceId", i.number as "invoiceNumber", billed.label as "invoiceStep", (pp.amount + pp.tds + pp.bank_charges)::float as amount,
        (i.milestone_id is not null and exists (select 1 from purchase_event e where e.entity = 'invoice' and e.entity_id = i.id and e.user_id is null and e.text like '%already received on the project was applied to this invoice'
          and (abs(extract(epoch from e.at - i.issued_at)) < 10 or abs(extract(epoch from e.at - pp.created_at)) < 10))) as automatic
      from project_payment pp join project p on p.id = pp.project_id join workspace w on w.id = p.workspace_id join invoice i on i.id = pp.invoice_id
        join project_milestone paid on paid.id = pp.milestone_id left join project_milestone billed on billed.id = i.milestone_id
      where pp.advance_id is null and pp.milestone_id is distinct from i.milestone_id and i.status not in ('void', 'written_off') ${firm ? sql`and w.name = ${firm}` : sql``}
      order by w.name, p.number, pp.number`)
  ).rows as unknown as Found[];
  const certain = found.filter((x) => x.automatic);
  const askSomeone = found.filter((x) => !x.automatic);
  if (apply && certain.length) {
    await db.update(projectPayment).set({ invoiceId: null }).where(inArray(projectPayment.id, certain.map((x) => x.id)));
    for (const inv of await db.select().from(invoice).where(inArray(invoice.id, [...new Set(certain.map((x) => x.invoiceId))]))) {
      await settle(inv);
      for (const x of certain.filter((c) => c.invoiceId === inv.id)) await logPurchase(inv.workspaceId, 'invoice', inv.id, `${rupees(x.amount)} of ${x.payment} went back to “${x.paidFor}”, the step it was received for`, null);
    }
    // Each step's own invoice, if it is out, takes its money.
    for (const id of new Set(certain.map((x) => x.projectId))) await applyProjectCredits(id);
  }
  const show = (x: Found) => ({ firm: x.firm, project: x.project, payment: x.payment, amount: x.amount, receivedFor: x.paidFor, onInvoice: x.invoiceNumber, invoiceIsFor: x.invoiceStep });
  const statuses = certain.length ? await db.select({ number: invoice.number, status: invoice.status }).from(invoice).where(inArray(invoice.id, certain.map((x) => x.invoiceId))) : [];
  return { applied: apply, returned: certain.map(show), invoices: statuses, needsAPerson: askSomeone.map(show) };
}
