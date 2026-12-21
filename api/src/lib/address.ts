/**
 * Addresses as people read them: one line, a separator where an area was glued onto a PIN code
 * ("Pune 411038Kothrud, Pune" became "Pune 411038, Kothrud, Pune" before 20 Dec 2026), and a trailing
 * area that only repeats what the address already says dropped.
 */
export function cleanAddress(v: string | null | undefined): string | null {
  if (!v) return null;
  let s = v.replace(/\s*\n+\s*/g, ', ').replace(/(\d{6})(?=[A-Za-z])/g, '$1, ').replace(/\s{2,}/g, ' ').trim();
  const parts = s.split(/\s*,\s*/).filter(Boolean);
  // Drop trailing parts that already appear earlier ("…, Kothrud, Pune 411038, Kothrud, Pune").
  while (parts.length > 2) {
    const last = parts[parts.length - 1]!.toLowerCase();
    const before = parts.slice(0, -1).join(', ').toLowerCase();
    if (before.includes(last)) parts.pop();
    else break;
  }
  s = parts.join(', ');
  return s || null;
}
