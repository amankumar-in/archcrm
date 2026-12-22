import { and, asc, eq, inArray } from 'drizzle-orm';
import { db } from '../db/client.js';
import { invoice, projectPayment, type project } from '../db/schema/index.js';
import { recordInvoicePayment } from '../routes/invoices.js';
import type { WorkspaceContext } from './context.js';
import { invoiceFigures } from './figures.js';
import { logPurchase, nextReceiptNumber } from './purchase-log.js';

/**
 * The advance a client paid at booking, recorded once. When an advance invoice asked for it, the money settles that
 * invoice (and is held as the client's advance); what is left, or all of it, is recorded on the project. A draft that
 * asked for the same advance and was never issued is removed, since the money is here.
 */
export async function recordAdvance(ctx: WorkspaceContext, p: typeof project.$inferSelect, milestoneId: string | null, pay: { amount: number; receivedOn: string; mode: string; reference: string | null }) {
  let left = Math.round(pay.amount);
  if (left <= 0) return;
  const asked = await db.select().from(invoice).where(and(eq(invoice.projectId, p.id), eq(invoice.kind, 'retainer'), inArray(invoice.status, ['draft', 'issued', 'partly_paid']))).orderBy(asc(invoice.createdAt));
  const due = await invoiceFigures(asked.map((i) => i.id));
  for (const inv of asked) {
    if (inv.status === 'draft') {
      await db.delete(invoice).where(eq(invoice.id, inv.id));
      if (inv.quotationId) await logPurchase(ctx.workspace.id, 'quotation', inv.quotationId, 'Draft advance invoice removed: the advance is received', ctx.user.id);
      continue;
    }
    const amount = Math.min(left, Math.floor(due.get(inv.id)?.due ?? 0));
    if (amount <= 0) continue;
    await recordInvoicePayment(ctx.workspace.id, ctx.user.id, inv, { amount, tds: 0, bankCharges: 0, receivedOn: pay.receivedOn, mode: pay.mode, reference: pay.reference });
    left -= amount;
  }
  if (left > 0) await db.insert(projectPayment).values({ number: await nextReceiptNumber(ctx.workspace.id), projectId: p.id, milestoneId, amount: left, receivedOn: pay.receivedOn, mode: pay.mode, reference: pay.reference, note: 'Advance', createdBy: ctx.user.id });
}
