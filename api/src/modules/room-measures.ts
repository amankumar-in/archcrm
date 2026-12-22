// How much of something a measured room needs. Quantities always come from the sizes recorded at the site visit.
import { units } from './quote-math.js';

export interface RoomSize {
  lengthFt: number | null;
  widthFt: number | null;
  heightFt: number | null;
  features: Array<{ kind: string; widthFt: number | null; heightFt: number | null; count: number }>;
}

/** The ways a room can be measured, as they are explained to the AI. */
export const measures = {
  floor: 'floor area, also for ceilings and waterproofing',
  walls: 'area of all four walls to the ceiling, less doors, windows and openings',
  walls_7ft: 'area of all four walls up to 7 ft, less doors, windows and openings, for bathroom wall tiles',
  front: 'front of a full-height unit along the shorter wall, 7 ft high, for wardrobes and TV units',
  counter: '2 ft deep counter along two walls',
  windows: 'area of the recorded windows',
  one_wall: 'length of the longer wall',
  two_walls: 'length along two walls, for kitchen units',
  round: 'length all round the room, for skirting, cove and profile lights',
  points: 'number of electrical, switchboard and AC points recorded',
  doors: 'number of doors recorded',
  count: 'a number you give in "count", for things counted one by one',
} as const;
export type Measure = keyof typeof measures;

const area: Measure[] = ['floor', 'walls', 'walls_7ft', 'front', 'counter', 'windows'];
const length: Measure[] = ['one_wall', 'two_walls', 'round'];
const counted: Measure[] = ['count', 'points', 'doors'];
/** Which measures suit a unit, and how many of the unit one sq ft or one running foot is. */
const byUnit: Record<string, { fits: Measure[]; per: number }> = {
  sqft: { fits: area, per: 1 },
  sqm: { fits: area, per: 0.09290304 },
  sqyd: { fits: area, per: 1 / 9 },
  rft: { fits: length, per: 1 },
  rmt: { fits: length, per: 0.3048 },
  ...Object.fromEntries(['nos', 'set', 'pair', 'point', 'lot', 'lumpsum'].map((u) => [u, { fits: counted, per: 1 }])),
};
export const measuresFor = (unit: string): Measure[] => byUnit[unit]?.fits ?? [];
export const unitLabel = (key: string) => units.find((u) => u.key === key)?.label ?? key;

const r2 = (n: number) => Math.round(n * 100) / 100;
/** Total area of these kinds of openings, where both sizes were taken. */
export const openingArea = (room: RoomSize, kinds: string[]) => r2(room.features.filter((f) => kinds.includes(f.kind) && f.widthFt && f.heightFt).reduce((x, f) => x + f.widthFt! * f.heightFt! * f.count, 0));
const holes = ['door', 'window', 'opening'];

/** The quantity in the item's own unit, or null when the room was not measured in the way it needs. */
export function quantityOf(room: RoomSize | null, measure: Measure, unit: string, count: number | null): number | null {
  const rule = byUnit[unit];
  if (!rule?.fits.includes(measure)) return null;
  if (measure === 'count') return count && count > 0 ? Math.round(count) : null;
  if (!room) return null;
  const { lengthFt: L, widthFt: B, heightFt: H } = room;
  const howMany = (kinds: string[]) => room.features.filter((f) => kinds.includes(f.kind)).reduce((x, f) => x + f.count, 0);
  const sides = L && B ? L + B : null;
  let n: number | null = null;
  if (measure === 'floor') n = L && B ? L * B : null;
  else if (measure === 'walls') n = sides && H ? 2 * sides * H - openingArea(room, holes) : null;
  // Openings are taken off only up to tile height.
  else if (measure === 'walls_7ft') n = sides ? 2 * sides * Math.min(H ?? 7, 7) - r2(room.features.filter((f) => holes.includes(f.kind) && f.widthFt && f.heightFt).reduce((x, f) => x + f.widthFt! * Math.min(f.heightFt!, 7) * f.count, 0)) : null;
  else if (measure === 'front') n = L && B ? Math.min(L, B) * Math.min(H ?? 7, 7) : null;
  else if (measure === 'counter') n = sides ? sides * 2 : null;
  else if (measure === 'windows') n = openingArea(room, ['window']);
  else if (measure === 'one_wall') n = L && B ? Math.max(L, B) : null;
  else if (measure === 'two_walls') n = sides;
  else if (measure === 'round') n = sides ? 2 * sides : null;
  else if (measure === 'points') n = howMany(['electrical', 'switchboard', 'ac']);
  else if (measure === 'doors') n = howMany(['door']);
  const q = n === null ? 0 : r2(n * rule.per);
  return q > 0 ? q : null;
}
