// The modular kitchen planner's sums (IKEA's kitchen planner, sized for Indian modular kitchens): a layout shape and
// wall lengths become base, wall and tall units of standard widths, and those become running feet and countertop
// area for the quotation. All sizes are millimetres.

export type Shape = 'straight' | 'l' | 'u' | 'parallel';
export type ModKind = 'drawers' | 'shutter' | 'sink' | 'hob' | 'corner' | 'tall' | 'filler';
export interface Mod {
  kind: ModKind;
  width: number;
}
export interface WallInput {
  length: number;
  /** Wall units on this wall. */
  wallUnits: boolean;
  /** A window or door on this wall: no wall units over that length. */
  gap: number;
}
export interface Prefs {
  /** Which wall (index) holds the sink, and which the hob; -1 for none. */
  sinkWall: number;
  hobWall: number;
  /** Tall units (fridge or pantry, 600 wide) at the free end of the first wall. */
  tall: number;
}
export interface WallPlan {
  base: Mod[];
  wall: Mod[];
}

export const DEPTH = 600;
export const wallCount: Record<Shape, number> = { straight: 1, l: 2, u: 3, parallel: 2 };
export const widths = [300, 400, 450, 500, 600, 700, 800, 900, 1000, 1200];

/**
 * Base run of each wall after corners. L: the first wall runs full with the corner unit at its end; the second starts
 * past the first's counter. U: the back (second) wall runs full with a corner unit at each end; the side walls start
 * past it. Straight and parallel run full.
 */
export function baseRuns(shape: Shape, walls: WallInput[]) {
  const len = (i: number) => Math.max(0, walls[i]?.length ?? 0);
  if (shape === 'l') return [len(0), Math.max(0, len(1) - DEPTH)];
  if (shape === 'u') return [Math.max(0, len(0) - DEPTH), len(1), Math.max(0, len(2) - DEPTH)];
  if (shape === 'parallel') return [len(0), len(1)];
  return [len(0)];
}

/** Where the corner units go: [wall index, at start?]. */
function corners(shape: Shape): Array<[number, 'start' | 'end']> {
  if (shape === 'l') return [[0, 'end']];
  if (shape === 'u') return [[1, 'start'], [1, 'end']];
  return [];
}

/** Fill a run with standard widths, biggest first; what is left under 300 becomes a filler. */
function fill(run: number, kinds: { big: ModKind; small: ModKind }, sizes = [900, 600, 450, 300]): Mod[] {
  const out: Mod[] = [];
  let left = run;
  for (const w of sizes) {
    while (left >= w) {
      out.push({ kind: w >= 600 ? kinds.big : kinds.small, width: w });
      left -= w;
    }
  }
  if (left >= 50) out.push({ kind: 'filler', width: left });
  return out;
}

/** The default plan for a shape: corner, tall, sink and hob units placed, the rest filled with drawer and shutter units. */
export function autoPlan(shape: Shape, walls: WallInput[], prefs: Prefs): WallPlan[] {
  const runs = baseRuns(shape, walls);
  const cs = corners(shape);
  return runs.map((run, i) => {
    const start: Mod[] = [];
    const end: Mod[] = [];
    let left = run;
    const take = (list: Mod[], m: Mod) => {
      if (left >= m.width) {
        list.push(m);
        left -= m.width;
      }
    };
    for (const [w, side] of cs) if (w === i) take(side === 'start' ? start : end, { kind: 'corner', width: 900 });
    if (i === 0) for (let k = 0; k < prefs.tall; k++) take(start, { kind: 'tall', width: 600 });
    const middle: Mod[] = [];
    if (prefs.sinkWall === i) take(middle, { kind: 'sink', width: left >= 900 ? 900 : 800 });
    if (prefs.hobWall === i) take(middle, { kind: 'hob', width: left >= 900 ? 900 : 600 });
    const rest = fill(left, { big: 'drawers', small: 'shutter' });
    const base = [...start, ...middle, ...rest, ...end];
    // Wall units over the base run, less the window, the chimney over the hob and the tall units (which go to the ceiling).
    const w = walls[i];
    let wallRun = w?.wallUnits ? Math.max(0, run - (w.gap || 0) - (prefs.hobWall === i ? 900 : 0) - base.filter((m) => m.kind === 'tall').reduce((s, m) => s + m.width, 0)) : 0;
    wallRun = Math.max(0, wallRun);
    return { base, wall: wallRun ? fill(wallRun, { big: 'shutter', small: 'shutter' }) : [] };
  });
}

const RFT = 304.8;
const SQFT = 92_903.04;
const r1 = (n: number) => Math.round(n * 10) / 10;

/** What the plan comes to: running feet of base and wall units (tall units count in both), countertop area, unit counts. */
export function planTotals(plans: WallPlan[]) {
  const base = plans.flatMap((p) => p.base);
  const wall = plans.flatMap((p) => p.wall);
  const tallMm = base.filter((m) => m.kind === 'tall').reduce((s, m) => s + m.width, 0);
  const counterMm = base.filter((m) => m.kind !== 'tall').reduce((s, m) => s + m.width, 0);
  const baseMm = counterMm + tallMm;
  const wallMm = wall.reduce((s, m) => s + m.width, 0) + tallMm;
  return {
    baseRft: r1(baseMm / RFT),
    wallRft: r1(wallMm / RFT),
    counterSqft: r1((counterMm * DEPTH) / SQFT),
    drawers: base.filter((m) => m.kind === 'drawers' || m.kind === 'hob').length,
    shutters: base.filter((m) => m.kind === 'shutter' || m.kind === 'sink').length + wall.filter((m) => m.kind === 'shutter').length,
    corners: base.filter((m) => m.kind === 'corner').length,
    tall: base.filter((m) => m.kind === 'tall').length,
  };
}
