// The designer's material list: what is to be used, room by room, written before anything is priced.
import { z } from 'zod';
import { units } from './quote-math.js';

const text = (max: number) => z.string().trim().max(max).default('');
const size = z.number().positive().max(100_000).nullable().default(null);

export const designLine = z.object({
  id: z.string().min(1).max(40),
  room: text(80),
  item: text(200),
  material: text(600),
  brand: text(120),
  product: text(200),
  finish: text(120),
  heightFt: size,
  widthFt: size,
  count: z.number().int().min(1).max(10_000).default(1),
  /** For what is not height by width: running feet, a number of pieces. */
  quantity: z.number().positive().max(10_000_000).nullable().default(null),
  unit: z.enum(units.map((u) => u.key) as [string, ...string[]]).default('nos'),
  catalogItemId: z.uuid().nullable().default(null),
  /** The site-visit item this line started from, kept however it is renamed. */
  visitItemId: z.uuid().nullable().default(null),
});
export type DesignLine = z.infer<typeof designLine>;

/** What stops the list going to sales, line by line, so the page can say exactly what to fill in. */
export function missingFrom(lines: DesignLine[]) {
  return lines.flatMap((l) => {
    const what = [!l.item && 'item', !l.material && !l.product && 'material', !(l.heightFt && l.widthFt) && !l.quantity && 'size'].filter((x): x is string => Boolean(x));
    return what.length ? [{ id: l.id, room: l.room, item: l.item, what }] : [];
  });
}

/** Words a designer and a salesperson use for the same piece. */
const sameAs: Record<string, string> = { closet: 'wardrobe', almirah: 'wardrobe', cupboard: 'wardrobe', television: 'tv' };
const words = (text: string, room: string) => {
  const skip = new Set(['unit', 'units', 'with', 'and', 'of', 'the', 'for', 'a', 'in', 'on', 'modular', 'finish', 'laminate', 'shutters', 'hardware', 'work', 'room', ...room.toLowerCase().split(/\W+/)]);
  return new Set(text.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w && !skip.has(w)).map((w) => (w.length > 3 ? w.replace(/s$/, '') : w)).map((w) => sameAs[w] ?? w));
};
/** The same test the quotation editor uses (web/src/lib/design-import.ts): half of the shorter name's own words in the other. */
export function looksAlike(a: string, b: string, room: string) {
  const [x, y] = [words(a, room), words(b, room)];
  const shared = [...x].filter((w) => y.has(w)).length;
  return shared > 0 && shared * 2 >= Math.min(x.size, y.size);
}
