import { and, asc, eq, inArray, isNull, or } from 'drizzle-orm';
import { db } from '../db/client.js';
import { invoice, invoiceItem, project, quotation } from '../db/schema/index.js';
import { saveItems } from '../routes/invoices.js';
import { recalcQuote } from '../routes/quotations.js';
import { stateFromAddress, stateLabel } from '../modules/india.js';
import type { WorkspaceContext } from './context.js';
import { jobPlace } from './place-of-supply.js';
import { logPurchase } from './purchase-log.js';

type Project = typeof project.$inferSelect;
const changed = (from: string | null, to: string | null) => (to ? `Place of supply ${from ? `changed from ${stateLabel(from)} ` : 'set '}to ${stateLabel(to)} with the site address` : 'Place of supply cleared: the new site address does not say its state');

/** Works a draft's tax out again for another state. Issued papers are never touched. */
export async function setDraftPlace(w: WorkspaceContext['workspace'], inv: typeof invoice.$inferSelect, place: string | null) {
  await db.update(invoice).set({ placeOfSupply: place }).where(eq(invoice.id, inv.id));
  const items = await db.select().from(invoiceItem).where(eq(invoiceItem.invoiceId, inv.id)).orderBy(asc(invoiceItem.position));
  if (items.length) await saveItems({ ...inv, placeOfSupply: place }, items.map(({ id: _i, invoiceId: _n, amount: _a, position: _p, ...i }) => ({ ...i, quantity: Number(i.quantity), rate: Number(i.rate), discountPercent: Number(i.discountPercent), discountAmount: i.discountAmount === null ? null : Number(i.discountAmount), gstRate: Number(i.gstRate) })), w);
}

/** A project's site moved: its place of supply follows the new address, and so do its drafts, with a line in their history. */
export async function followAddress(ctx: WorkspaceContext, before: Project, after: Project): Promise<{ from: string | null; to: string | null } | null> {
  if ((before.siteAddress ?? '') === (after.siteAddress ?? '')) return null;
  const from = await jobPlace(before);
  let p = after;
  // The answer someone gave was for the old address, unless neither address says its state (a flat number added).
  if (p.placeOfSupply && (stateFromAddress(after.siteAddress) || stateFromAddress(before.siteAddress))) [p] = (await db.update(project).set({ placeOfSupply: null }).where(eq(project.id, p.id)).returning()) as [Project];
  const to = await jobPlace(p);
  const drafts = await db.select().from(invoice).where(and(eq(invoice.projectId, p.id), eq(invoice.status, 'draft'), inArray(invoice.kind, ['tax', 'proforma', 'retainer']), or(isNull(invoice.placeOfSupply), from ? eq(invoice.placeOfSupply, from) : undefined)));
  for (const inv of drafts) {
    // Billed to the site itself, the bill moves with it. Billed elsewhere, that stays and the new site is printed beside it.
    await db.update(invoice).set({ siteAddress: after.siteAddress, ...(inv.clientAddress === before.siteAddress ? { clientAddress: after.siteAddress } : {}) }).where(eq(invoice.id, inv.id));
    if (from === to) continue;
    await setDraftPlace(ctx.workspace, inv, to);
    await logPurchase(ctx.workspace.id, 'invoice', inv.id, changed(from, to), ctx.user.id);
  }
  if (from === to) return null;
  const quotes = await db.select().from(quotation).where(and(eq(quotation.projectId, p.id), eq(quotation.status, 'draft'), eq(quotation.placeChosen, false)));
  for (const q of quotes) {
    const moved = { ...q, placeOfSupply: to, clientAddress: q.clientAddress === before.siteAddress ? after.siteAddress : q.clientAddress, siteAddress: q.siteAddress === before.siteAddress ? after.siteAddress : q.siteAddress };
    await db.update(quotation).set({ placeOfSupply: moved.placeOfSupply, clientAddress: moved.clientAddress, siteAddress: moved.siteAddress }).where(eq(quotation.id, q.id));
    await recalcQuote(ctx.workspace, moved);
    await logPurchase(ctx.workspace.id, 'quotation', q.id, changed(from, to), ctx.user.id);
  }
  return { from, to };
}
