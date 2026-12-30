import { describe, expect, it } from 'vitest';
import { quoteNumber, typedQuoteNumber } from '../src/lib/quote-number.js';

describe('quotation numbers', () => {
  it('reads old numbers as before, and new ones as year, lead code and count, which can be typed back', () => {
    expect(quoteNumber(7, 1, 'Q')).toBe('Q-0007');
    // 2026-27, code 0, the first for that lead.
    const n = 2 * 110_000_000 + 1;
    expect(quoteNumber(n, 1, 'Q')).toBe('Q/2627/2222-01');
    expect(quoteNumber(n, 2, 'Q')).toBe('Q/2627/2222-01 v2');
    expect(typedQuoteNumber('q/2627/2222-01')).toBe(n);
    expect(typedQuoteNumber('Q-0007')).toBeNull();
  });
});
