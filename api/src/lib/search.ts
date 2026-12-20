/** A record number typed as "T-12", "t12", "D 0003" or "12": the number for that prefix, or null. */
export function recordNumber(term: string, prefix: string): number | null {
  const m = term.trim().match(new RegExp(`^(?:${prefix})?[\\s-]*0*(\\d{1,7})$`, 'i'));
  return m ? Number(m[1]) : null;
}

/** Escapes a term for ILIKE, wrapped in % on both sides. */
export const likeTerm = (q: string) => `%${q.replace(/[%_\\]/g, '\\$&')}%`;
