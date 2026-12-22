// The wardrobe planner's sums (IKEA's PAX planner, with Indian sizes: 7 ft high with a loft above, 450 to 600 shutters,
// priced on the front area). All sizes are millimetres.

export type Doors = 'hinged' | 'sliding' | 'open';
export type Fit = 'long' | 'double' | 'shelves' | 'drawers' | 'pullout' | 'filler';
export interface WardrobeUnit {
  fit: Fit;
  width: number;
}
export const fits: Fit[] = ['long', 'double', 'shelves', 'drawers', 'pullout', 'filler'];
export const accessories = ['mirror', 'light', 'pulldown', 'trouser', 'locker'] as const;
export type Accessory = (typeof accessories)[number];

/** What is saved on the quotation for each planned wardrobe. Lengths stay as typed. */
export interface WardrobePlan {
  room: string;
  width: string;
  height: string;
  loft: string;
  doors: Doors;
  tier: string;
  extras: Accessory[];
  units: WardrobeUnit[] | null;
}

export const unitWidths = [300, 400, 450, 500, 600, 750, 900, 1000, 1200];
/** Sliding shutters run on a track, so the wardrobe is about 2 inches deeper. */
export const depthFor = (doors: Doors) => (doors === 'sliding' ? 650 : 600);

const order: Fit[] = ['long', 'shelves', 'drawers', 'double'];

/** Fill the width: hinged and open units of 900, 600 and 450; sliding panels of equal width, up to 1,000 each. */
export function autoUnits(width: number, doors: Doors): WardrobeUnit[] {
  if (doors === 'sliding') {
    const n = Math.max(2, Math.ceil(width / 1000));
    const each = Math.floor(width / n);
    return Array.from({ length: n }, (_, i) => ({ fit: order[i % order.length]!, width: i === n - 1 ? width - each * (n - 1) : each }));
  }
  const out: WardrobeUnit[] = [];
  let left = width;
  for (const w of [900, 600, 450]) {
    while (left >= w) {
      out.push({ fit: order[out.length % order.length]!, width: w });
      left -= w;
    }
  }
  if (left >= 300) out.push({ fit: 'shelves', width: left });
  else if (left >= 50) out.push({ fit: 'filler', width: left });
  return out;
}

const SQFT = 92_903.04;

export function wardrobeTotals(units: WardrobeUnit[], height: number, loft: number, doors: Doors, wall: number) {
  const width = units.reduce((s, u) => s + u.width, 0);
  // The last few millimetres are taken up by the side panels, so the whole width is charged.
  const charged = Math.abs(wall - width) < 50 ? wall : width;
  const real = units.filter((u) => u.fit !== 'filler');
  // A hinged shutter is up to 600 wide; a wider unit has a pair.
  const shutters = doors === 'open' ? 0 : doors === 'sliding' ? real.length : real.reduce((s, u) => s + (u.width > 600 ? 2 : 1), 0);
  return {
    width,
    frontSqft: Math.round((charged * (height + loft)) / SQFT * 10) / 10,
    shutters,
    loftShutters: loft > 0 ? real.reduce((s, u) => s + (u.width > 600 ? 2 : 1), 0) : 0,
    drawers: real.filter((u) => u.fit === 'drawers').length * 3,
  };
}
