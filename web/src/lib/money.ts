/** Short Indian amounts for dashboards: ₹46.2 L, ₹3.1 Cr, ₹85,000. */
export function inrShort(n: number | null | undefined) {
  const v = Math.round(Number(n ?? 0));
  if (Math.abs(v) >= 1_00_00_000) return `₹${trim(v / 1_00_00_000)} Cr`;
  if (Math.abs(v) >= 1_00_000) return `₹${trim(v / 1_00_000)} L`;
  return `₹${v.toLocaleString('en-IN')}`;
}
const trim = (x: number) => (Math.round(x * 10) / 10).toLocaleString('en-IN', { maximumFractionDigits: 1 });
