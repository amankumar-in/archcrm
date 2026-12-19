// GST quotation arithmetic. Keep in step with api/src/modules/quote-math.ts (the server recalculates on save).

export const units = [
  { key: 'sqft', label: 'sq ft' },
  { key: 'rft', label: 'rft' },
  { key: 'sqm', label: 'sq m' },
  { key: 'nos', label: 'nos' },
  { key: 'set', label: 'set' },
  { key: 'kg', label: 'kg' },
  { key: 'lumpsum', label: 'lump sum' },
] as const;

export const gstRates = [0, 5, 12, 18, 28] as const;

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export interface ItemInput {
  quantity: number;
  rate: number;
  discountPercent: number;
  gstRate: number;
}

/** Line amount after discount, before GST. */
export const lineAmount = (i: ItemInput) => r2(i.quantity * i.rate * (1 - i.discountPercent / 100));

/**
 * Totals. Intra-state supply (place of supply = firm's state) splits GST into CGST and SGST;
 * otherwise it is IGST. When either state is unknown, it is treated as intra-state.
 * The grand total is rounded to the nearest rupee with a round-off line, as on Indian invoices.
 */
export function quoteTotals(items: ItemInput[], firmState: string | null, placeOfSupply: string | null) {
  const subtotal = r2(items.reduce((s, i) => s + i.quantity * i.rate, 0));
  const taxable = r2(items.reduce((s, i) => s + lineAmount(i), 0));
  const discountTotal = r2(subtotal - taxable);
  const tax = r2(items.reduce((s, i) => s + (lineAmount(i) * i.gstRate) / 100, 0));
  const interState = Boolean(firmState && placeOfSupply && firmState !== placeOfSupply);
  const cgst = interState ? 0 : r2(tax / 2);
  const sgst = interState ? 0 : r2(tax - cgst);
  const igst = interState ? tax : 0;
  const exact = r2(taxable + tax);
  const total = Math.round(exact);
  return { subtotal, discountTotal, taxable, cgst, sgst, igst, roundOff: r2(total - exact), total, interState };
}
