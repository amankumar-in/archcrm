/** Short Indian amounts for dashboards: ₹46.2 L, ₹3.1 Cr, ₹85,000. */
export function inrShort(n: number | null | undefined) {
  const v = Math.round(Number(n ?? 0));
  if (Math.abs(v) >= 1_00_00_000) return `₹${trim(v / 1_00_00_000)} Cr`;
  if (Math.abs(v) >= 1_00_000) return `₹${trim(v / 1_00_000)} L`;
  return `₹${v.toLocaleString('en-IN')}`;
}
const trim = (x: number) => (Math.round(x * 10) / 10).toLocaleString('en-IN', { maximumFractionDigits: 1 });

/** Whole rupees in full, the way amounts read in lists, tables and sentences: ₹12,00,000. */
export function inr(n: number | null | undefined) {
  return `₹${Math.round(Number(n ?? 0)).toLocaleString('en-IN')}`;
}

/**
 * Read an amount the way people type it: "12 lakh", "12L", "1.5 cr", "85k", "12,00,000", "₹6.5 lakhs".
 * Returns rupees, or null when it is not an amount.
 */
export function parseAmount(text: string): number | null {
  const t = text.toLowerCase().replace(/[₹,\s]|rs\.?|inr/g, '');
  const m = /^(\d+(?:\.\d+)?)(k|thousand|l|lac|lacs|lakh|lakhs|cr|crore|crores)?$/.exec(t);
  if (!m) return null;
  const n = Number(m[1]);
  const unit = m[2] ?? '';
  const times = unit === 'k' || unit === 'thousand' ? 1_000 : unit.startsWith('l') ? 1_00_000 : unit.startsWith('c') ? 1_00_00_000 : 1;
  return Math.round(n * times * 100) / 100;
}

/** For a small money box in a table: what was typed ("1.2 lakh", "85k") as plain digits, or the text as it was. */
export function settleAmount(text: string): string {
  const a = /[a-z]/i.test(text) ? parseAmount(text.replace(/^\s*[-−]/, '')) : null;
  return a === null ? text : `${/^\s*[-−]/.test(text) ? '-' : ''}${a}`;
}

/** An amount said back in words of scale, so zeros are not miscounted: 1200000 reads "12 lakh". */
export function amountInWords(n: number): string {
  const v = Math.abs(n);
  // As many places as the amount needs, so ₹1,99,671 is 1.99671 lakh and never "2 lakh".
  const trim = (x: number) => x.toLocaleString('en-IN', { maximumFractionDigits: 7 });
  if (v >= 1_00_00_000) return `${trim(v / 1_00_00_000)} crore`;
  if (v >= 1_00_000) return `${trim(v / 1_00_000)} lakh`;
  if (v >= 1_000) return `${trim(v / 1_000)} thousand`;
  return '';
}
