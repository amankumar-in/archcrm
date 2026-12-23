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

/** skipped: lines with no rate. unread: a unit or GST rate on a line that is not one of ours, with what is used instead. */
export function parseRates(text: string): { rates: PastedRate[]; skipped: string[]; unread: Array<{ item: string; said: string; used: string }> } {
  const rates: PastedRate[] = [];
  const skipped: string[] = [];
  const unread: Array<{ item: string; said: string; used: string }> = [];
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
    const said = (after[rateAt + 1] ?? '').trim();
    const gst = Number(/^(?:gst)?\s*(\d+(?:\.\d+)?)\s*%?$/i.exec(said)?.[1] ?? NaN);
    const gstRate = [0, 0.25, 3, 5, 12, 18, 28, 40].includes(gst) ? gst : 18;
    const unit = unitAt < 0 ? 'nos' : readUnit(rest[unitAt]!)!;
    const item = description.slice(0, 40);
    // Words before the rate that are no unit of ours, and anything after it that is no GST rate.
    for (const c of after.slice(0, rateAt)) if (c) unread.push({ item, said: c, used: units.find((u) => u.key === unit)?.label ?? unit });
    if (said && gst !== gstRate) unread.push({ item, said, used: `GST ${gstRate}%` });
    for (const c of after.slice(rateAt + 2)) if (c) unread.push({ item, said: c, used: '' });
    rates.push({ description, unit, rate, gstRate });
  }
  return { rates, skipped, unread };
}
