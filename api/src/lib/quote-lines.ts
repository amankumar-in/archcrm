import { asc, eq } from 'drizzle-orm';
import { db } from '../db/client.js';
import { quotation, quotationItem } from '../db/schema/index.js';
import { quoteTotals } from '../modules/quote-math.js';

const paise = (n: number) => Math.round(n * 100) / 100;

/**
 * A quotation's lines as invoice lines, so the invoice comes to the figure the client agreed: only the optional lines
 * they picked, each with its own discount and its share of the quotation's discount in rupees, then transport. An
 * invoice has no adjustment of its own: a charge becomes a line without GST, and a reduction is spread like a discount.
 */
export async function invoiceLines(q: typeof quotation.$inferSelect) {
  const items = (await db.select().from(quotationItem).where(eq(quotationItem.quotationId, q.id)).orderBy(asc(quotationItem.position))).filter((i) => !i.optional || i.selected);
  const afterLines = items.reduce((s, i) => s + Number(i.amount), 0);
  const adjustment = Number(q.adjustment ?? 0);
  const beforeAdjustment = Number(q.taxable) + Number(q.cgst) + Number(q.sgst) + Number(q.igst);
  const transportWithGst = Number(q.shipping) * (1 + Number(q.shippingGstRate) / 100);
  const goodsWithGst = beforeAdjustment - transportWithGst;
  const reduced = adjustment < 0 && goodsWithGst > 0 ? Math.max(0, (goodsWithGst + adjustment) / goodsWithGst) : 1;
  const factor = afterLines > 0 ? Math.min(1, (Math.max(0, Number(q.taxable) - Number(q.shipping)) / afterLines) * reduced) : 1;
  const lines = items.map((i) => ({
    description: i.section ? `${i.section}: ${i.description}` : i.description,
    hsnSac: i.hsnSac,
    unit: i.unit,
    quantity: Number(i.quantity),
    rate: Number(i.rate),
    discountPercent: 0,
    discountAmount: paise(Number(i.quantity) * Number(i.rate) - Number(i.amount) * factor),
    gstRate: Number(i.gstRate),
  }));
  // Rounding each line to the paisa can tip the total over a rupee: the biggest line takes the difference.
  const extra = quoteTotals(lines, null, null, { shipping: { amount: Number(q.shipping), gstRate: Number(q.shippingGstRate) }, adjustment: Math.max(0, adjustment) }).total - Number(q.total);
  const biggest = [...lines].sort((a, b) => b.quantity * b.rate - a.quantity * a.rate)[0];
  if (biggest && Math.abs(extra) === 1) biggest.discountAmount = Math.max(0, paise(biggest.discountAmount + (extra * 0.5) / (1 + biggest.gstRate / 100)));
  if (Number(q.shipping) > 0) lines.push({ description: 'Transport and handling', hsnSac: '996511', unit: 'lumpsum', quantity: 1, rate: Number(q.shipping), discountPercent: 0, discountAmount: 0, gstRate: Number(q.shippingGstRate) });
  if (adjustment > 0) lines.push({ description: 'Adjustment', hsnSac: null, unit: 'lumpsum', quantity: 1, rate: adjustment, discountPercent: 0, discountAmount: 0, gstRate: 0 });
  return lines;
}
