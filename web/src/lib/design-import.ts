// What bringing the designer's list into a quotation does to the lines already there. Nothing is merged silently: an
// untouched site-visit line gives way to the designer's own line for it, and anything else that may be the same thing is
// put to the salesperson, so a client is never charged twice for one wardrobe.
/** What the import reads of a design line. No imports here, so the API's test runner can load this file alone. */
export interface ImportLine {
  id: string;
  room: string;
  item: string;
  visitItemId: string | null;
}

/** A quotation line as far as the import needs to know it. */
export interface QuoteLineSeen {
  key: string;
  room: string;
  description: string;
  rate: number;
  quantity: number;
  unit: string;
  finish: string;
  product: string;
  discount: number;
  /** Height by width as read, for showing the line. */
  size?: string;
  designLineId: string;
  /** The site-visit item the line was made from. */
  visitItemId: string;
  /** The line as the system made it, to tell whether anyone has changed or priced it since. */
  visitSeed: string;
}
export const seedOf = (description: string, quantity: number | string, unit: string, rate: number | string) => [description.trim(), Number(quantity) || 0, unit, Number(rate) || 0].join('|');
export interface Incoming<L extends ImportLine> {
  line: L;
  /** The line already on the quotation for the same thing. `linked` is the same visit item; otherwise it only looks alike. */
  match?: { key: string; linked: boolean };
  /** The match gives way without asking. */
  replace: boolean;
}

/** Words a designer and a salesperson use for the same piece. */
const sameAs: Record<string, string> = { closet: 'wardrobe', almirah: 'wardrobe', cupboard: 'wardrobe', television: 'tv' };
const words = (text: string, room: string) => {
  const skip = new Set(['unit', 'units', 'with', 'and', 'of', 'the', 'for', 'a', 'in', 'on', 'modular', 'finish', 'laminate', 'shutters', 'hardware', 'work', 'room', ...room.toLowerCase().split(/\W+/)]);
  return new Set(text.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w && !skip.has(w)).map((w) => (w.length > 3 ? w.replace(/s$/, '') : w)).map((w) => sameAs[w] ?? w));
};
/** The same room, and at least half of the shorter name's own words in the longer one. */
export function looksAlike(a: string, b: string, room: string) {
  const [x, y] = [words(a, room), words(b, room)];
  const shared = [...x].filter((w) => y.has(w)).length;
  return shared > 0 && shared * 2 >= Math.min(x.size, y.size);
}
const sameRoom = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const unchanged = <L,>(a: L | undefined, b: L) => Boolean(a) && JSON.stringify(a) === JSON.stringify(b);

export function planImport<L extends ImportLine>(lines: QuoteLineSeen[], list: L[], snapshot: L[] | null, /** Measured items' own names, which survive the designer renaming a line. */ visit: Record<string, string>) {
  const was = new Map((snapshot ?? []).map((l) => [l.id, l]));
  const now = new Map(list.map((l) => [l.id, l]));
  /** Lines brought in earlier whose design line has since been removed, or changed. */
  const remove = lines.filter((q) => q.designLineId && !now.has(q.designLineId) && was.has(q.designLineId)).map((q) => q.key);
  const update = lines.flatMap((q) => {
    const d = now.get(q.designLineId);
    return d && !unchanged(was.get(d.id), d) ? [{ key: q.key, line: d }] : [];
  });
  const on = new Set(lines.map((q) => q.designLineId).filter(Boolean));
  // Not on the quotation, and either new or changed since: a line the salesperson took off is not brought back unasked.
  const fresh = list.filter((d) => !on.has(d.id) && !unchanged(was.get(d.id), d));
  const free = new Map(lines.filter((q) => !q.designLineId).map((q) => [q.key, q]));
  const claim = (find: (q: QuoteLineSeen) => boolean) => {
    const q = [...free.values()].find(find);
    if (q) free.delete(q.key);
    return q;
  };
  // Links first, so a look-alike never takes the line another design line was measured from.
  const linked = new Map(fresh.map((d) => [d.id, d.visitItemId ? claim((q) => q.visitItemId === d.visitItemId) : undefined]));
  const incoming: Array<Incoming<L>> = fresh.map((line) => {
    const mine = linked.get(line.id);
    if (mine) {
      const untouched = mine.visitSeed === seedOf(mine.description, mine.quantity, mine.unit, mine.rate) && !mine.finish && !mine.product && !mine.discount;
      return { line, match: { key: mine.key, linked: true }, replace: untouched };
    }
    const names = [line.item, line.visitItemId ? visit[line.visitItemId] : undefined].filter((x): x is string => Boolean(x));
    const alike = claim((q) => sameRoom(q.room, line.room) && names.some((n) => looksAlike(q.description, n, line.room)));
    return { line, ...(alike ? { match: { key: alike.key, linked: false } } : {}), replace: false };
  });
  return { remove, update, incoming, asks: incoming.filter((x) => x.match && !x.replace) };
}
export type Choice = 'designer' | 'mine' | 'both';
