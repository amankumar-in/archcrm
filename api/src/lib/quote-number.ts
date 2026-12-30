// Quotation numbers that don't say how many quotations there have been: Q/2627/K7M4-01. The financial year, a random
// code kept for that lead, and the count within that lead. Stored in the number column, so nothing else changes; numbers
// made before this stay as they were (Q-0001).
import { createHash } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { now } from './clock.js';

/** No 0/O or 1/I: the code is read out over the phone. */
const LETTERS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const SPACE = LETTERS.length ** 4; // 1,048,576 codes
const STEP = 100;
const BLOCK = 110_000_000;
const BASE_YEAR = 2025;

const codeText = (c: number) => [3, 2, 1, 0].map((i) => LETTERS[Math.floor(c / LETTERS.length ** i) % LETTERS.length]).join('');
const fyStart = () => {
  const d = new Date(now().getTime() + 330 * 60_000);
  return d.getUTCMonth() >= 3 ? d.getUTCFullYear() : d.getUTCFullYear() - 1;
};
const parts = (n: number) => ({ year: BASE_YEAR + Math.floor(n / BLOCK) - 1, code: Math.floor((n % BLOCK) / STEP), seq: n % STEP });
const make = (year: number, code: number, seq: number) => (year - BASE_YEAR + 1) * BLOCK + code * STEP + seq;

export function quoteNumber(n: number, v = 1, prefix = 'Q') {
  const rev = v > 1 ? ` v${v}` : '';
  if (n < BLOCK) return `${prefix}-${String(n).padStart(4, '0')}${rev}`;
  const { year, code, seq } = parts(n);
  return `${prefix}/${String(year % 100).padStart(2, '0')}${String((year + 1) % 100).padStart(2, '0')}/${codeText(code)}-${String(seq).padStart(2, '0')}${rev}`;
}

/** The stored number behind one that was typed, "Q/2627/K7M4-01", when it is a whole one. */
export function typedQuoteNumber(text: string): number | null {
  const m = /^[a-z]*\/(\d\d)\d\d\/([2-9a-hj-np-z]{4})-(\d{1,2})$/i.exec(text.trim());
  if (!m) return null;
  const code = [...m[2]!.toUpperCase()].reduce((c, x) => c * LETTERS.length + LETTERS.indexOf(x), 0);
  return make(2000 + Number(m[1]), code, Number(m[3]));
}

type Tx = { execute: (q: ReturnType<typeof sql>) => Promise<{ rows: unknown[] }> };
/** The next number for a lead's quotation; one with no lead gets a code of its own. Call inside the quotation lock. */
export async function nextQuoteNumber(tx: Tx, workspaceId: string, leadId: string | null) {
  const year = fyStart();
  if (leadId) {
    const had = (await tx.execute(sql`select number from quotation where workspace_id = ${workspaceId} and lead_id = ${leadId} and number >= ${BLOCK} order by created_at desc`)).rows as Array<{ number: number }>;
    if (had.length) {
      const code = parts(had[0]!.number).code;
      const seq = Math.max(...had.filter((x) => parts(x.number).code === code).map((x) => parts(x.number).seq)) + 1;
      if (seq < STEP) return make(year, code, seq);
    }
  }
  // Worked out from the lead (or from how many there are), not drawn at random: a quotation only being looked at must
  // show the number it will have when it is kept.
  const seed = leadId ?? `${workspaceId}:${((await tx.execute(sql`select count(*)::int as n from quotation where workspace_id = ${workspaceId}`)).rows[0] as { n: number }).n}`;
  for (let i = 0; ; i++) {
    const code = createHash('sha256').update(`${seed}:${i}`).digest().readUInt32BE(0) % SPACE;
    const taken = (await tx.execute(sql`select 1 from quotation where workspace_id = ${workspaceId} and number >= ${BLOCK} and (number % ${BLOCK}) / ${STEP} = ${code} limit 1`)).rows.length;
    if (!taken) return make(year, code, 1);
  }
}
