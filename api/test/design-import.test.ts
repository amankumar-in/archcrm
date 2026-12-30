import { describe, expect, it } from 'vitest';
import { looksAlike as serverAlike, type DesignLine } from '../src/modules/design-list.js';

// The web app has no test runner; its import rules are a file with no imports, loaded here by path.
type Line = Record<string, unknown>;
type Quoted = { key: string; room: string; description: string; rate: number; quantity: number; unit: string; finish: string; product: string; discount: number; designLineId: string; visitItemId: string; visitSeed: string };
interface Plan { remove: string[]; update: Array<{ key: string }>; incoming: Array<{ line: Line; match?: { key: string; linked: boolean }; replace: boolean }>; asks: Array<{ match?: { key: string; linked: boolean } }> }
const file = new URL('../../web/src/lib/design-import.ts', import.meta.url).href;
const { looksAlike, planImport, seedOf } = (await import(file)) as {
  looksAlike: (a: string, b: string, room: string) => boolean;
  planImport: (lines: Quoted[], list: DesignLine[], snapshot: DesignLine[] | null, visit: Record<string, string>) => Plan;
  seedOf: (description: string, quantity: number, unit: string, rate: number) => string;
};

const design = (id: string, item: string, more: Partial<DesignLine> = {}): DesignLine => ({ id, room: 'Master bedroom', item, material: 'Ply', brand: '', product: '', finish: '', heightFt: 7, widthFt: 6, count: 1, quantity: null, unit: 'sqft', catalogItemId: null, visitItemId: null, ...more });
const quoted = (key: string, description: string, more: Partial<Quoted> = {}): Quoted => ({ key, room: 'Master bedroom', description, rate: 0, quantity: 42, unit: 'sqft', finish: '', product: '', discount: 0, designLineId: '', visitItemId: '', visitSeed: '', ...more });
/** A line as the system made it from visit item v1: priced from the catalogue, not yet touched. */
const made = (more: Partial<Quoted> = {}) => ({ ...quoted('a', 'Wardrobe', { visitItemId: 'v1', rate: 1500, visitSeed: seedOf('Wardrobe', 42, 'sqft', 1500) }), ...more });
const visit = { v1: 'Wardrobe' };

describe('bringing the material list into a quotation', () => {
  it('replaces an untouched visit line even when the designer renamed the item', () => {
    const p = planImport([made()], [design('d1', 'Sliding closet', { visitItemId: 'v1' })], null, visit);
    expect(p.incoming).toEqual([{ line: expect.objectContaining({ id: 'd1' }), match: { key: 'a', linked: true }, replace: true }]);
    expect(p.asks).toEqual([]);
  });

  it('asks before replacing a visit line that has been priced', () => {
    const p = planImport([made({ rate: 1200 })], [design('d1', 'Wardrobe', { visitItemId: 'v1' })], null, visit);
    expect(p.asks).toHaveLength(1);
    expect(p.asks[0]!.match).toEqual({ key: 'a', linked: true });
  });

  it('points out look-alikes in the same room only, and adds the rest', () => {
    const lines = [quoted('a', 'Wardrobe with lofts, laminate', { rate: 1200 }), quoted('b', 'Gypsum false ceiling', { rate: 85 }), quoted('c', 'Wardrobe', { room: 'Kids room' })];
    const p = planImport(lines, [design('d1', 'Wardrobe'), design('d2', 'Study table')], null, {});
    expect(p.incoming.map((x) => [x.line.id as string, x.match?.key, x.replace])).toEqual([['d1', 'a', false], ['d2', undefined, false]]);
    expect(looksAlike('Modular kitchen base units with shutters', 'Modular kitchen wall units', 'Kitchen')).toBe(false);
    expect(looksAlike('TV unit', 'TV unit with back panel and storage', 'Living room')).toBe(true);
    // The API links pre-filled lines with its own copy of the same test.
    for (const [a, b, room] of [['Wardrobe', 'Wardrobe', 'Master bedroom'], ['Base cabinets', 'Kitchen base units', 'Kitchen'], ['Kitchen wall units', 'Kitchen base units', 'Kitchen']] as const) expect(serverAlike(a, b, room)).toBe(looksAlike(a, b, room));
  });

  it('finds a renamed item on a draft that has no link, by the name it was measured under', () => {
    const p = planImport([quoted('a', 'Wardrobe', { rate: 1500 })], [design('d1', 'Sliding closet', { visitItemId: 'v1' })], null, visit);
    expect(p.asks[0]!.match).toEqual({ key: 'a', linked: false });
  });

  it('knows a closet is a wardrobe, so a pre-filled one is not charged beside it', () => {
    const p = planImport([quoted('a', 'Wardrobe with lofts, shutters and hardware', { rate: 1200 })], [design('d1', 'Sliding closet')], null, {});
    expect(p.asks[0]!.match).toEqual({ key: 'a', linked: false });
  });

  it('on a second import adds nothing twice, updates what changed and keeps removals off', () => {
    const first = [design('d1', 'Wardrobe', { visitItemId: 'v1' }), design('d2', 'Dresser'), design('d3', 'Desk')];
    // d1 is on the quotation, d2 was taken off by the salesperson, d3 is on it.
    const lines = [quoted('a', 'Wardrobe', { designLineId: 'd1', visitItemId: 'v1', rate: 1200 }), quoted('c', 'Desk', { designLineId: 'd3' })];
    const later = [design('d1', 'Wardrobe with loft', { visitItemId: 'v1' }), design('d2', 'Dresser')];
    const p = planImport(lines, later, first, visit);
    expect(p.update.map((x) => x.key)).toEqual(['a']);
    expect(p.remove).toEqual(['c']);
    expect(p.incoming).toEqual([]);
  });

  it('asks again when a line the salesperson kept instead is later changed by the designer', () => {
    const p = planImport([made({ rate: 1200 })], [design('d1', 'Wardrobe', { visitItemId: 'v1', finish: 'SF 2' })], [design('d1', 'Wardrobe', { visitItemId: 'v1' })], visit);
    expect(p.asks).toHaveLength(1);
  });
});
