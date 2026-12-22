/**
 * Lengths as site staff write them, stored in feet (decimal).
 * Accepts: 10'6"  10' 6  10'  10ft 6in  10 ft  6in  10.5  3.2m  3200mm  320cm
 * "11.2" is 11 feet 2 inches, as it is called out on site; "10.75" can only be decimal feet. A bare number is feet, or millimetres from 200 up (no room is 200 feet long). "10 6" is 10 feet 6 inches. Returns null for empty input and NaN when it can't be read.
 */
export function parseLength(input: string): number | null {
  const s = input.trim().toLowerCase().replace(/[’′]/g, "'").replace(/[”″]/g, '"').replace(/''/g, '"');
  if (!s) return null;

  const metric = /^(\d+(?:\.\d+)?)\s*(mm|cm|m)$/.exec(s);
  if (metric) {
    const n = Number(metric[1]);
    const metres = metric[2] === 'mm' ? n / 1000 : metric[2] === 'cm' ? n / 100 : n;
    return round(metres / 0.3048);
  }

  if (/^\d{3,}$/.test(s) && Number(s) >= 200) return round(Number(s) / 304.8);
  const pair = /^(\d+)(?:[\s-]+|\.(?=\d$|1[01]$))(\d{1,2}(?:\.\d+)?)$/.exec(s);
  if (pair) return Number(pair[2]) < 12 ? round(Number(pair[1]) + Number(pair[2]) / 12) : Number.NaN;

  // feet and/or inches: 10'6", 10' 6, 10ft 6in, 10 feet 6 inches, 6in, 6"
  const fi = /^(?:(\d+(?:\.\d+)?)\s*(?:'|ft|feet|foot))?\s*(?:(\d+(?:\.\d+)?)\s*(?:"|in|inch|inches)?)?$/.exec(s);
  if (fi && (fi[1] !== undefined || fi[2] !== undefined)) {
    const hasFeetMark = fi[1] !== undefined;
    const feet = Number(fi[1] ?? 0);
    const rest = fi[2] !== undefined ? Number(fi[2]) : 0;
    const inchMark = /("|in|inch)/.test(s);
    // "10.5" alone is feet; "6in" or 6" alone is inches; after a feet mark the rest is inches.
    if (!hasFeetMark && !inchMark) return round(rest);
    const inches = rest;
    if (hasFeetMark && inches >= 12) return Number.NaN;
    return round(feet + inches / 12);
  }
  return Number.NaN;
}

const round = (n: number) => Math.round(n * 1000) / 1000;

/** 10.5 → 10′ 6″ ; 10 → 10′ ; 0.5 → 6″ (to the nearest quarter inch). */
export function formatFeetInches(feet: number | null | undefined) {
  if (feet == null) return '';
  let whole = Math.floor(feet);
  let inches = Math.round((feet - whole) * 12 * 4) / 4;
  if (inches >= 12) {
    whole += 1;
    inches = 0;
  }
  if (!inches) return `${whole}′`;
  const inchText = Number.isInteger(inches) ? String(inches) : inches.toFixed(2).replace(/0$/, '');
  return whole ? `${whole}′ ${inchText}″` : `${inchText}″`;
}

/** Plain-text version for inputs, which keyboards type easily: 10'6" */
export function feetInchesInput(feet: number | null | undefined) {
  return formatFeetInches(feet).replace(/′/g, "'").replace(/″/g, '"').replace(/ /g, '');
}
