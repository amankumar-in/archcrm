// One-off and safe-to-repeat repair: invoices and bills get their status and paid amounts worked out again from their
// payments, and parts of one project payment sitting on the same invoice are joined into one row. Needed for records
// saved before the 21 Dec 2026 fixes (an edited paid invoice stayed "Paid", one payment showed as two rows).
import { and, inArray, notInArray, sql } from 'drizzle-orm';
import { db } from '../db/client.js';
import { invoice, purchaseBill } from '../db/schema/index.js';
import { settle } from '../routes/invoices.js';
import { settle as settleBill } from '../routes/purchase-bills.js';

export async function recomputeMoney(workspaceId?: string) {
  const ws = workspaceId ? sql`and p.workspace_id = ${workspaceId}` : sql``;
  // Join parts of one payment on one invoice.
  const groups = (
    await db.execute(sql`select pp.invoice_id, pp.project_id, pp.number, array_agg(pp.id order by pp.created_at) as ids
      from project_payment pp join project p on p.id = pp.project_id
      where pp.invoice_id is not null and pp.number is not null ${ws}
      group by pp.invoice_id, pp.project_id, pp.number having count(*) > 1`)
  ).rows as Array<{ ids: string[] }>;
  for (const g of groups) {
    const [keep, ...rest] = g.ids;
    await db.execute(sql`update project_payment k set amount = k.amount + x.amount, tds = k.tds + x.tds, bank_charges = k.bank_charges + x.bank_charges, refunded = k.refunded + x.refunded
      from (select sum(amount) amount, sum(tds) tds, sum(bank_charges) bank_charges, sum(refunded) refunded from project_payment where id in (${sql.join(rest.map((r) => sql`${r}`), sql`, `)})) x where k.id = ${keep}`);
    await db.execute(sql`update client_refund set payment_id = ${keep} where payment_id in (${sql.join(rest.map((r) => sql`${r}`), sql`, `)})`);
    await db.execute(sql`delete from project_payment where id in (${sql.join(rest.map((r) => sql`${r}`), sql`, `)})`);
  }
  const invoices = await db
    .select()
    .from(invoice)
    .where(and(inArray(invoice.kind, ['tax', 'retainer', 'debit_note']), notInArray(invoice.status, ['draft', 'void', 'written_off', 'pending_approval']), workspaceId ? sql`${invoice.workspaceId} = ${workspaceId}` : undefined));
  for (const inv of invoices) await settle(inv);
  const bills = await db.select({ id: purchaseBill.id }).from(purchaseBill).where(and(sql`${purchaseBill.status} <> 'void'`, workspaceId ? sql`${purchaseBill.workspaceId} = ${workspaceId}` : undefined));
  for (const b of bills) await settleBill(b.id);
  return { merged: groups.length, invoices: invoices.length, bills: bills.length };
}
