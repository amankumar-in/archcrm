/**
 * Formula fields (Salesforce and Zoho formula fields, kept to arithmetic): numbers, other fields as {key}, + - * / and
 * brackets. Parsed by hand, never run as code. A field with no value makes the result empty.
 */
type Tok = { t: 'num'; v: number } | { t: 'ref'; v: string } | { t: 'op'; v: string };

export function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i]!;
    if (/\s/.test(c)) {
      i++;
    } else if (/[0-9.]/.test(c)) {
      let j = i;
      while (j < src.length && /[0-9.]/.test(src[j]!)) j++;
      const n = Number(src.slice(i, j));
      if (!Number.isFinite(n)) throw new Error(`“${src.slice(i, j)}” is not a number.`);
      out.push({ t: 'num', v: n });
      i = j;
    } else if (c === '{') {
      const j = src.indexOf('}', i);
      if (j < 0) throw new Error('A { has no closing }.');
      const key = src.slice(i + 1, j).trim();
      if (!/^[a-z0-9_]+$/.test(key)) throw new Error(`{${key}} is not a field.`);
      out.push({ t: 'ref', v: key });
      i = j + 1;
    } else if ('+-*/()'.includes(c)) {
      out.push({ t: 'op', v: c });
      i++;
    } else {
      throw new Error(`“${c}” can’t be used in a formula. Use numbers, {fields}, + - * / and brackets.`);
    }
  }
  return out;
}

/** The fields a formula uses. */
export const formulaRefs = (src: string) => [...new Set(tokenize(src).filter((t) => t.t === 'ref').map((t) => t.v))];

/** Work out a formula; null when a field it uses is empty or it divides by zero. */
export function evaluate(src: string, values: Record<string, unknown>): number | null {
  const toks = tokenize(src);
  let pos = 0;
  let missing = false;
  const peek = () => toks[pos];
  const expr = (): number => {
    let v = term();
    while (peek()?.t === 'op' && (peek()!.v === '+' || peek()!.v === '-')) {
      const op = toks[pos++]!.v;
      const r = term();
      v = op === '+' ? v + r : v - r;
    }
    return v;
  };
  const term = (): number => {
    let v = factor();
    while (peek()?.t === 'op' && (peek()!.v === '*' || peek()!.v === '/')) {
      const op = toks[pos++]!.v;
      const r = factor();
      if (op === '/' && r === 0) missing = true;
      v = op === '*' ? v * r : r === 0 ? 0 : v / r;
    }
    return v;
  };
  const factor = (): number => {
    const tk = toks[pos++];
    if (!tk) throw new Error('The formula ends too soon.');
    if (tk.t === 'num') return tk.v;
    if (tk.t === 'ref') {
      const raw = values[tk.v];
      const n = typeof raw === 'number' ? raw : raw == null || raw === '' ? NaN : Number(raw);
      if (!Number.isFinite(n)) {
        missing = true;
        return 0;
      }
      return n;
    }
    if (tk.v === '-') return -factor();
    if (tk.v === '(') {
      const v = expr();
      if (toks[pos++]?.v !== ')') throw new Error('A bracket is not closed.');
      return v;
    }
    throw new Error(`“${tk.v}” is in the wrong place.`);
  };
  const v = expr();
  if (pos < toks.length) throw new Error(`“${(toks[pos] as { v: string | number }).v}” is in the wrong place.`);
  return missing ? null : Math.round(v * 100) / 100;
}
