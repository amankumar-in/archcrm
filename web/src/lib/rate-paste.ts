// Reads a rate list pasted from Excel or WhatsApp: material, unit, rate and GST in that order, tabs or commas between.
import { units } from './quote-math';

export interface PastedRate { description: string; unit: string; rate: number; gstRate: number }

const words: Record<string, string> = { sft: 'sqft', 'sq.ft': 'sqft', 'sq ft': 'sqft', 'square feet': 'sqft', rft: 'rft', 'r.ft': 'rft', 'running feet': 'rft', no: 'nos', 'no.': 'nos', piece: 'nos', pieces: 'nos', pcs: 'nos', pc: 'nos', each: 'nos', sheets: 'sheet', bags: 'bag', litre: 'ltr', liter: 'ltr', lt: 'ltr', l: 'ltr', kgs: 'kg', ton: 'tonne', mt: 'tonne', sets: 'set', pairs: 'pair', coils: 'coil', roll: 'coil', cum: 'cum', 'cu m': 'cum', 'cu ft': 'cft' };
export const readUnit = (s: string): string | null => {
  const v = s.trim().toLowerCase();
  return units.find((u) => u.key === v || u.label.toLowerCase() === v)?.key ?? words[v] ?? null;
};
const amount = (s: string) => {
  const m = /^(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d+)?)\s*(?:\/-)?$/i.exec(s.trim());
  return m ? Number(m[1]!.replace(/,/g, '')) : null;
};

export function parseRates(text: string): { rates: PastedRate[]; skipped: string[] } {
  const rates: PastedRate[] = [];
  const skipped: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    // Tabs from Excel; otherwise commas, except those inside a number such as 1,200.
    const cells = (line.includes('\t') ? line.split('\t') : line.split(/,(?!\d{2,3}(?:\D|$))/)).map((c) => c.trim());
    const [description = '', ...rest] = cells;
    const unitAt = rest.findIndex((c) => readUnit(c));
    const after = rest.filter((_, i) => i !== unitAt);
    const rateAt = after.findIndex((c) => amount(c) !== null);
    const rate = rateAt < 0 ? null : amount(after[rateAt]!);
    if (description.length < 2 || !rate) {
      // A heading row (Material, Unit, Rate) is not a mistake.
      if (!/rate|price/i.test(line) || /\d/.test(line)) skipped.push(line.trim().slice(0, 60));
      continue;
    }
    const gst = Number(/^(\d+(?:\.\d+)?)\s*%?$/.exec(after[rateAt + 1] ?? '')?.[1] ?? 18);
    rates.push({ description, unit: unitAt < 0 ? 'nos' : readUnit(rest[unitAt]!)!, rate, gstRate: [0, 0.25, 3, 5, 12, 18, 28, 40].includes(gst) ? gst : 18 });
  }
  return { rates, skipped };
}
