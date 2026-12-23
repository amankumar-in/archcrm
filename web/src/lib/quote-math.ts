// GST quotation arithmetic, shared idea with the web app's live preview. All money in rupees, 2 decimals.

export const units = [
  { key: 'sqft', label: 'sq ft' },
  { key: 'rft', label: 'rft' },
  { key: 'sqm', label: 'sq m' },
  // Gaj (square yard, 9 sq ft): how plots and floors are spoken of across North India.
  { key: 'sqyd', label: 'gaj (sq yd)' },
  { key: 'rmt', label: 'r mt' },
  { key: 'nos', label: 'nos' },
  { key: 'set', label: 'set' },
  { key: 'pair', label: 'pair' },
  { key: 'point', label: 'point' },
  { key: 'lot', label: 'lot' },
  { key: 'day', label: 'day' },
  { key: 'visit', label: 'visit' },
  { key: 'kg', label: 'kg' },
  { key: 'tonne', label: 'tonne' },
  { key: 'bag', label: 'bag' },
  { key: 'cft', label: 'cu ft' },
  { key: 'cum', label: 'cu m' },
  { key: 'ltr', label: 'litre' },
  { key: 'sheet', label: 'sheet' },
  { key: 'coil', label: 'coil' },
  { key: 'month', label: 'month' },
  { key: 'lumpsum', label: 'lump sum' },
] as const;

/**
 * GST rates a firm may switch on. GST 2.0 (in force from 22 Sep 2025) keeps 0, 5, 18 and 40% as the
 * main slabs; 0.25% and 3% remain for stones and jewellery; 12% and 28% stay only for the few items
 * still taxed at them. Firms choose which ones appear on their quotations.
 */
export const allGstRates = [0, 0.25, 3, 5, 12, 18, 28, 40] as const;
export const defaultGstRates = [0, 5, 18, 40];

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export interface ItemInput {
  quantity: number;
  rate: number;
  discountPercent: number;
  /** A line discount in rupees instead of a percentage (Zoho's ₹ / % switch on the line). */
  discountAmount?: number | null;
  gstRate: number;
}

/** Line amount after discount, before GST. */
export const lineAmount = (i: ItemInput) => r2(Math.max(0, i.quantity * i.rate * (1 - i.discountPercent / 100) - (i.discountAmount ?? 0)));

/**
 * Totals. Intra-state supply (place of supply = firm's state) splits GST into CGST and SGST;
 * otherwise it is IGST. When either state is unknown, it is treated as intra-state.
 * The grand total is rounded to the nearest rupee with a round-off line, as on Indian invoices.
 */
export interface QuoteOptions {
  /** Quote-level discount before GST: a percentage or a rupee amount (Zoho's entity discount). */
  discountType?: 'percent' | 'amount';
  discountValue?: number;
  /** Plus or minus after GST (Zoho's Adjustment). */
  adjustment?: number;
  /** Transport and handling (Zoho's Shipping Charges): not discounted, taxed at its own GST rate. */
  shipping?: { amount: number; gstRate: number } | null;
}

/** Optional lines the client has not picked stay out of every total. */
const counted = <T extends ItemInput & { optional?: boolean; selected?: boolean }>(items: T[]) => items.filter((i) => !i.optional || i.selected !== false);

export function quoteTotals(all: Array<ItemInput & { optional?: boolean; selected?: boolean }>, firmState: string | null, placeOfSupply: string | null, opts: QuoteOptions = {}) {
  const items = counted(all);
  const subtotal = r2(items.reduce((s, i) => s + i.quantity * i.rate, 0));
  const afterLines = r2(items.reduce((s, i) => s + lineAmount(i), 0));
  const value = Math.max(0, opts.discountValue ?? 0);
  const docDiscount = r2(Math.min(afterLines, opts.discountType === 'amount' ? value : (afterLines * Math.min(value, 100)) / 100));
  // The quote discount is spread over the lines by value, so GST is charged on what the client pays.
  const factor = afterLines > 0 ? (afterLines - docDiscount) / afterLines : 1;
  const ship = opts.shipping && opts.shipping.amount > 0 ? { amount: r2(opts.shipping.amount), gstRate: opts.shipping.gstRate } : null;
  const taxable = r2(afterLines - docDiscount + (ship?.amount ?? 0));
  const discountTotal = r2(subtotal - (afterLines - docDiscount));
  const interState = Boolean(firmState && placeOfSupply && firmState !== placeOfSupply);
  // Rate-wise tax table, as tax invoices show it (CGST 9% + SGST 9% on X, CGST 2.5% + SGST 2.5% on Y).
  const byRate = new Map<number, number>();
  for (const i of items) byRate.set(i.gstRate, (byRate.get(i.gstRate) ?? 0) + lineAmount(i) * factor);
  if (ship) byRate.set(ship.gstRate, (byRate.get(ship.gstRate) ?? 0) + ship.amount);
  const taxBreakup = [...byRate.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([rate, base]) => {
      // CGST and SGST are each worked out at half the rate and rounded, so the two always match.
      const half = r2((base * rate) / 200);
      const tax = interState ? r2((base * rate) / 100) : r2(half * 2);
      return { rate, taxable: r2(base), cgst: interState ? 0 : half, sgst: interState ? 0 : half, igst: interState ? tax : 0, tax };
    });
  const sum = (key: 'cgst' | 'sgst' | 'igst' | 'tax') => r2(taxBreakup.reduce((s, b) => s + b[key], 0));
  const cgst = sum('cgst');
  const sgst = sum('sgst');
  const igst = sum('igst');
  const adjustment = r2(opts.adjustment ?? 0);
  const exact = r2(taxable + sum('tax') + adjustment);
  const total = Math.round(exact);
  return { subtotal, discountTotal, docDiscount, shipping: ship?.amount ?? 0, taxable, cgst, sgst, igst, adjustment, roundOff: r2(total - exact), total, interState, taxBreakup };
}

/** Totals per room or area, in the order the rooms first appear. */
export function sectionTotals(items: Array<ItemInput & { section: string; optional?: boolean; selected?: boolean }>) {
  const map = new Map<string, number>();
  // Optional lines the client has not picked show in their room but add nothing to its total.
  for (const i of items) map.set(i.section, r2((map.get(i.section) ?? 0) + (i.optional && i.selected === false ? 0 : lineAmount(i))));
  return [...map.entries()].map(([section, amount]) => ({ section, amount }));
}

/** The steps a quotation's payment terms name, one a line ("50% advance"). The only reading of payment terms, for the quotation, its print, the client's page, the booking and the project. */
export function stepsOfTerms(terms: string | null | undefined): Array<{ label: string; percent: number }> {
  return (terms ?? '')
    .split('\n')
    .map((line) => /^\s*(\d+(?:\.\d+)?)\s*%\s*(.*)$/.exec(line))
    .filter((m): m is RegExpExecArray => Boolean(m))
    .map((m) => ({ label: (m[2] ?? '').replace(/^[-–:,\s]+/, '').trim() || `${m[1]}%`, percent: Number(m[1]) }))
    .map((r) => ({ ...r, label: r.label.charAt(0).toUpperCase() + r.label.slice(1) }));
}

/** What each step comes to, in whole rupees. The last step takes what rounding leaves, so the steps add up to the total. */
export function stepDues(total: number | null, steps: Array<{ percent: number | string }>): Array<number | null> {
  if (!total) return steps.map(() => null);
  const dues = steps.map((s) => Math.round((total * Number(s.percent)) / 100));
  const whole = Math.abs(steps.reduce((sum, s) => sum + Number(s.percent), 0) - 100) < 0.005;
  if (whole && dues.length) dues[dues.length - 1]! += total - dues.reduce((sum, x) => sum + x, 0);
  return dues;
}

/** A quotation's payment steps with what each comes to. */
export const paymentSteps = (terms: string | null | undefined, total: number) => {
  const steps = stepsOfTerms(terms);
  const dues = stepDues(total, steps);
  return steps.map((s, i) => ({ ...s, amount: dues[i] ?? 0 }));
};

const several: Record<string, string> = { set: 'sets', pair: 'pairs', point: 'points', lot: 'lots', day: 'days', visit: 'visits', tonne: 'tonnes', bag: 'bags', ltr: 'litres', sheet: 'sheets', coil: 'coils', month: 'months' };
/** "4 sheets", "1 sheet", "12 kg": a quantity with its unit, as it is said. */
export const quantityOf = (n: number, unit: string) => `${n} ${n === 1 ? (units.find((u) => u.key === unit)?.label ?? unit) : (several[unit] ?? units.find((u) => u.key === unit)?.label ?? unit)}`;
