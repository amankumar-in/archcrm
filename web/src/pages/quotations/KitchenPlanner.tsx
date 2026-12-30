import { TextSelect } from '../../components/TextSelect';
import Button from '../../ui/Button';
import { Checkbox } from '@atlaskit/checkbox';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import { useState } from 'react';
import { ErrorNotice } from '../../components/common';
import { SelectField, TextField } from '../../components/fields';
import { autoPlan, baseRuns, DEPTH, planTotals, wallCount, widths, type Mod, type ModKind, type Shape, type WallInput, type WallPlan } from '../../lib/kitchen';
import { parseLength } from '../../lib/measure';
import { inr0, pickForTier, type Catalogue, type LibraryItem } from '../../lib/quotations';
import { labels } from '../../labels';

const t = labels.kitchen;
const wallNames = ['A', 'B', 'C'];
const kinds: ModKind[] = ['drawers', 'shutter', 'sink', 'hob', 'corner', 'tall', 'filler'];
const ftToMm = (ft: number) => Math.round(ft * 304.8);

export interface PlannedLine {
  material: string;
  item: LibraryItem | undefined;
  description: string;
  unit: string;
  quantity: number;
  details: string;
  /** Measured height and width, for a line taken from a site visit. */
  size?: { heightFt: number; widthFt: number };
  visitItemId?: string;
}

export interface KitchenPlan {
  shape: Shape;
  walls: Array<{ length: string; wallUnits: boolean; gap: string }>;
  sinkWall: number;
  hobWall: number;
  tall: number;
  plans: WallPlan[] | null;
}

const blankWall = () => ({ length: '', wallUnits: true, gap: '' });

/**
 * The modular kitchen planner (IKEA's kitchen planner, for Indian modular kitchens): layout, walls, units filled to
 * fit and editable, a drawn top view, and the kitchen's lines at the quotation's finish tier.
 */
export function KitchenPlanner({ quoteId, saved, catalogue, tierId, onAdd, onClose, addLabel }: { /** What the main button says when the lines go somewhere other than a quotation. */ addLabel?: string; quoteId: string; saved?: KitchenPlan; catalogue: Catalogue; tierId: string; onAdd: (lines: PlannedLine[], plan: KitchenPlan) => void; onClose: () => void }) {
  const storeKey = `kitchen-plan:${quoteId}`;
  const [v, setV] = useState<KitchenPlan>(() => {
    if (saved) return saved;
    // Plans made before they were kept on the quotation are in this browser.
    try {
      const raw = localStorage.getItem(storeKey);
      if (raw) return JSON.parse(raw) as KitchenPlan;
    } catch {
      /* start fresh */
    }
    return { shape: 'l', walls: [blankWall(), blankWall(), blankWall()], sinkWall: 0, hobWall: 1, tall: 0, plans: null };
  });
  const [tier, setTier] = useState(tierId || catalogue.tiers.find((x) => x.active)?.id || '');
  const [error, setError] = useState<string | null>(null);
  /** The wall whose boxes are being typed in, picked out on the drawing. */
  const [atWall, setAtWall] = useState<number | null>(null);
  const n = wallCount[v.shape];
  const walls: WallInput[] = v.walls.slice(0, n).map((w) => ({ length: ftToMm(parseLength(w.length) || 0), wallUnits: w.wallUnits, gap: ftToMm(parseLength(w.gap) || 0) }));
  const ready = walls.every((w) => w.length >= 600);
  const prefs = { sinkWall: v.sinkWall < n ? v.sinkWall : -1, hobWall: v.hobWall < n ? v.hobWall : -1, tall: v.tall };
  const plans = ready ? (v.plans && v.plans.length === n ? v.plans : autoPlan(v.shape, walls, prefs)) : [];
  const runs = ready ? baseRuns(v.shape, walls) : [];
  const example = walls.map((w) => (w.length >= 600 ? w : { ...w, length: 3048 }));
  const totals = planTotals(plans);
  const save = (next: KitchenPlan) => setV(next);
  /** Changing the layout or a wall fills the plan again; changing a unit keeps the hand edits. */
  const setInputs = (patch: Partial<KitchenPlan>) => save({ ...v, ...patch, plans: null });
  const setPlans = (next: WallPlan[]) => save({ ...v, plans: next });
  const editMod = (w: number, row: 'base' | 'wall', i: number, patch: Partial<Mod> | null) => {
    const next = plans.map((p, k) => (k !== w ? p : { ...p, [row]: patch === null ? p[row].filter((_, j) => j !== i) : p[row].map((m, j) => (j === i ? { ...m, ...patch } : m)) }));
    setPlans(next);
  };
  const addMod = (w: number, row: 'base' | 'wall') => setPlans(plans.map((p, k) => (k !== w ? p : { ...p, [row]: [...p[row], { kind: 'shutter' as ModKind, width: 450 }] })));

  const pick = (material: string) => pickForTier(catalogue.items.filter((i) => i.active), material, tier || null);
  const baseItem = pick('Kitchen base units');
  const wallItem = pick('Kitchen wall units');
  const counterItem = pick('Kitchen countertop');
  const price = (item: LibraryItem | undefined, qty: number) => (item?.rate ? Number(item.rate) * qty : null);
  const lineTotal = [price(baseItem, totals.baseRft), price(wallItem, totals.wallRft), price(counterItem, totals.counterSqft)].reduce<number>((s, x) => s + (x ?? 0), 0);
  const schedule = plans.map((p, i) => t.scheduleLine(wallNames[i]!, p.base.map((m) => `${t.kinds[m.kind]} ${m.width}`).join(', '))).join('\n');

  const add = () => {
    if (!ready) return setError(t.needLength);
    const lines: PlannedLine[] = [];
    if (totals.baseRft) lines.push({ material: 'Kitchen base units', item: baseItem, description: baseItem?.description ?? t.base, unit: 'rft', quantity: totals.baseRft, details: [t.shapes[v.shape], schedule, totals.tall ? t.tallNote(totals.tall) : ''].filter(Boolean).join('\n') });
    if (totals.wallRft) lines.push({ material: 'Kitchen wall units', item: wallItem, description: wallItem?.description ?? t.wallRow, unit: 'rft', quantity: totals.wallRft, details: plans.map((p, i) => (p.wall.length ? t.scheduleLine(wallNames[i]!, p.wall.map((m) => `${t.kinds[m.kind]} ${m.width}`).join(', ')) : '')).filter(Boolean).join('\n') });
    if (totals.counterSqft) lines.push({ material: 'Kitchen countertop', item: counterItem, description: counterItem?.description ?? t.counter(totals.counterSqft), unit: 'sqft', quantity: totals.counterSqft, details: '' });
    onAdd(lines, v);
  };

  return (
    <ModalDialog onClose={onClose} width="x-large" shouldScrollInViewport>
      <ModalHeader>
        <ModalTitle>{t.title}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="kitchen">
          <div className="kitchen-inputs form">
            {error && <ErrorNotice error={new Error(error)} />}
            <fieldset className="fieldset">
              <legend className="field-legend">{t.shape}</legend>
              <div className="kitchen-shapes" role="radiogroup" aria-label={t.shape}>
                {(Object.keys(wallCount) as Shape[]).map((s) => (
                  <button key={s} type="button" role="radio" aria-checked={v.shape === s} className={v.shape === s ? 'kitchen-shape is-on' : 'kitchen-shape'} onClick={() => setInputs({ shape: s })}>
                    <ShapeIcon shape={s} />
                    <span>{t.shapes[s]}</span>
                  </button>
                ))}
              </div>
            </fieldset>
            {Array.from({ length: n }, (_, i) => (
              <fieldset key={i} className="fieldset kitchen-wall" onFocus={() => setAtWall(i)}>
                <legend className="field-legend">{t.wall(wallNames[i]!)}</legend>
                <div className="form-grid form-grid-pair">
                  <TextField id={`kw-len-${i}`} label={t.wallLength} hint={t.wallLengthHint} value={v.walls[i]?.length ?? ''} onChange={(length) => setInputs({ walls: v.walls.map((w, k) => (k === i ? { ...w, length } : w)) })} />
                  <TextField id={`kw-gap-${i}`} label={t.gap} value={v.walls[i]?.gap ?? ''} onChange={(gap) => setInputs({ walls: v.walls.map((w, k) => (k === i ? { ...w, gap } : w)) })} />
                </div>
                <Checkbox label={t.wallUnits} isChecked={v.walls[i]?.wallUnits ?? true} onChange={(e) => setInputs({ walls: v.walls.map((w, k) => (k === i ? { ...w, wallUnits: e.currentTarget.checked } : w)) })} />
              </fieldset>
            ))}
            <div className="form-grid">
              <SelectField id="kw-sink" label={t.sinkOn} options={[{ key: '-1', label: t.none }, ...Array.from({ length: n }, (_, i) => ({ key: String(i), label: t.wall(wallNames[i]!) }))]} value={String(prefs.sinkWall)} onChange={(k) => setInputs({ sinkWall: Number(k ?? -1) })} />
              <SelectField id="kw-hob" label={t.hobOn} options={[{ key: '-1', label: t.none }, ...Array.from({ length: n }, (_, i) => ({ key: String(i), label: t.wall(wallNames[i]!) }))]} value={String(prefs.hobWall)} onChange={(k) => setInputs({ hobWall: Number(k ?? -1) })} />
              <SelectField id="kw-tall" label={t.tall} options={['0', '1', '2', '3'].map((k) => ({ key: k, label: k === '0' ? t.none : k }))} value={String(v.tall)} onChange={(k) => setInputs({ tall: Number(k ?? 0) })} />
              <SelectField id="kw-tier" label={t.finish} options={catalogue.tiers.filter((x) => x.active).map((x) => ({ key: x.id, label: x.name }))} value={tier || null} onChange={(k) => setTier(k ?? '')} />
            </div>
          </div>
          <div className="kitchen-plan stack">
            {!ready ? (
              // The chosen shape is shown before anything is typed, with stand-in lengths that say so.
              <>
                <PlanDrawing shape={v.shape} walls={example} plans={autoPlan(v.shape, example, prefs)} at={atWall} />
                <p className="muted">{t.example}</p>
              </>
            ) : (
              <>
                <PlanDrawing shape={v.shape} walls={walls} plans={plans} at={atWall} />
                {plans.map((p, i) => {
                  const used = p.base.reduce((s, m) => s + m.width, 0);
                  return (
                    <section key={i} className="kitchen-wall-units" aria-label={t.wall(wallNames[i]!)}>
                      <h3 className="panel-subtitle">{`${t.wall(wallNames[i]!)} · ${t.runLeft(runs[i]! - used)}`}</h3>
                      {(['base', 'wall'] as const).map((row) => (
                        <div key={row} className="kitchen-row">
                          <span className="muted">{row === 'base' ? t.base : t.wallRow}</span>
                          <div className="kitchen-mods">
                            {p[row].map((m, j) => (
                              <span key={j} className={`kitchen-mod kitchen-${m.kind}`}>
                                <TextSelect label={`${t.kinds[m.kind]} ${j + 1}`} value={m.kind} onChange={(v) => editMod(i, row, j, { kind: v })} options={kinds.map((k) => ({ key: k, label: t.kinds[k]! }))} />
                                <TextSelect label={`${t.width} ${j + 1}`} value={String(m.width)} onChange={(v) => editMod(i, row, j, { width: Number(v) })} options={[...new Set([...widths, m.width])].sort((a, b) => a - b).map((w) => ({ key: String(w), label: String(w) }))} />
                                <button type="button" className="kitchen-remove" aria-label={t.removeUnit(t.kinds[m.kind] ?? m.kind, m.width)} onClick={() => editMod(i, row, j, null)}>
                                  ×
                                </button>
                              </span>
                            ))}
                            <Button spacing="compact" onClick={() => addMod(i, row)}>
                              {`+ ${t.addUnit}`}
                            </Button>
                          </div>
                        </div>
                      ))}
                    </section>
                  );
                })}
                <div className="kitchen-totals">
                  <h3 className="panel-subtitle">{t.totals}</h3>
                  <p>{[t.baseRft(totals.baseRft), t.wallRft(totals.wallRft), t.counter(totals.counterSqft)].join(' · ')}</p>
                  <p className="muted">{t.counts(totals.drawers, totals.shutters, totals.corners, totals.tall)}</p>
                  {catalogue.priced !== false && (
                  <p>
                    <span className="muted">{`${t.estimate}: `}</span>
                    <span className="strong">{inr0(lineTotal)}</span>
                    {[baseItem, wallItem, counterItem].some((x) => !x?.rate) && <span className="muted">{` (${[!baseItem?.rate && t.base, !wallItem?.rate && t.wallRow, !counterItem?.rate && labels.kitchen.counter(0).split(' ')[0]].filter(Boolean).join(', ')} ${t.noRate})`}</span>}
                  </p>
                  )}
                  <span>
                    <Button onClick={() => save({ ...v, plans: null })}>{t.autoFill}</Button>
                  </span>
                </div>
              </>
            )}
          </div>
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button appearance="primary" isDisabled={!ready} onClick={add}>
          {addLabel ?? (saved ? labels.wardrobe.update : t.add)}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

/** Where each wall's letter sits on its little picture, A first, as the form names them. */
const shapeLetters: Record<Shape, Array<[number, number]>> = { straight: [[20, 20]], l: [[18, 18], [27, 25]], u: [[11, 25], [20, 18], [29, 25]], parallel: [[20, 18], [20, 29]] };

function ShapeIcon({ shape }: { shape: Shape }) {
  const d = { straight: 'M4 6h32', l: 'M4 6h32v28', u: 'M4 34V6h32v28', parallel: 'M4 6h32M4 34h32' }[shape];
  return (
    <svg viewBox="0 0 40 40" className="kitchen-shape-icon" aria-hidden="true">
      <path d={d} />
      {shapeLetters[shape].map(([x, y], i) => <text key={i} x={x} y={y} textAnchor="middle" fontSize={9} className="kitchen-wall-name">{wallNames[i]}</text>)}
    </svg>
  );
}

/** Top view: each wall's base units as boxes with their width, wall units dashed over them. */
function PlanDrawing({ shape, walls, plans, at: atWall }: { shape: Shape; walls: WallInput[]; plans: WallPlan[]; at: number | null }) {
  const L = (i: number) => walls[i]?.length ?? 0;
  type Box = { x: number; y: number; w: number; h: number; m: Mod; wallUnit: boolean };
  const boxes: Box[] = [];
  const outline: string[] = [];
  // Lay a row of units from (x, y) along a direction.
  const lay = (mods: Mod[], x: number, y: number, dir: 'right' | 'down', depth: number, wallUnit: boolean) => {
    let at = 0;
    for (const m of mods) {
      if (dir === 'right') boxes.push({ x: x + at, y, w: m.width, h: depth, m, wallUnit });
      else boxes.push({ x, y: y + at, w: depth, h: m.width, m, wallUnit });
      at += m.width;
    }
  };
  const WU = 350;
  if (shape === 'straight') {
    outline.push(`M0 0H${L(0)}`);
    lay(plans[0]?.base ?? [], 0, 0, 'right', DEPTH, false);
    lay(plans[0]?.wall ?? [], 0, 0, 'right', WU, true);
  } else if (shape === 'l') {
    outline.push(`M0 0H${L(0)}`, `M${L(0)} 0V${L(1)}`);
    lay(plans[0]?.base ?? [], 0, 0, 'right', DEPTH, false);
    lay(plans[0]?.wall ?? [], 0, 0, 'right', WU, true);
    lay(plans[1]?.base ?? [], L(0) - DEPTH, DEPTH, 'down', DEPTH, false);
    lay(plans[1]?.wall ?? [], L(0) - WU, DEPTH, 'down', WU, true);
  } else if (shape === 'u') {
    outline.push(`M0 ${L(0)}V0`, `M0 0H${L(1)}`, `M${L(1)} 0V${L(2)}`);
    lay(plans[0]?.base ?? [], 0, DEPTH, 'down', DEPTH, false);
    lay(plans[0]?.wall ?? [], 0, DEPTH, 'down', WU, true);
    lay(plans[1]?.base ?? [], 0, 0, 'right', DEPTH, false);
    lay(plans[1]?.wall ?? [], 0, 0, 'right', WU, true);
    lay(plans[2]?.base ?? [], L(1) - DEPTH, DEPTH, 'down', DEPTH, false);
    lay(plans[2]?.wall ?? [], L(1) - WU, DEPTH, 'down', WU, true);
  } else {
    const gap = 1200;
    outline.push(`M0 0H${L(0)}`, `M0 ${DEPTH * 2 + gap}H${L(1)}`);
    lay(plans[0]?.base ?? [], 0, 0, 'right', DEPTH, false);
    lay(plans[0]?.wall ?? [], 0, 0, 'right', WU, true);
    lay(plans[1]?.base ?? [], 0, DEPTH + gap, 'right', DEPTH, false);
    lay(plans[1]?.wall ?? [], 0, DEPTH * 2 + gap - WU, 'right', WU, true);
  }
  const maxX = Math.max(1, ...boxes.map((b) => b.x + b.w), L(0), shape === 'u' ? L(1) : 0);
  const maxY = Math.max(1, ...boxes.map((b) => b.y + b.h));
  const pad = 320;
  // The same letters the form uses, outside each wall.
  const names: Array<[number, number]> =
    shape === 'straight' ? [[L(0) / 2, -140]] : shape === 'l' ? [[L(0) / 2, -140], [L(0) + 170, L(1) / 2]] : shape === 'u' ? [[-170, L(0) / 2], [L(1) / 2, -140], [L(1) + 170, L(2) / 2]] : [[L(0) / 2, -140], [L(1) / 2, DEPTH * 2 + 1200 + 200]];
  return (
    <figure className="kitchen-drawing">
      <svg viewBox={`${-pad} ${-pad} ${maxX + pad * 2} ${maxY + pad * 2}`} role="img" aria-label={t.planAlt}>
        {outline.map((d, i) => (
          <path key={i} d={d} className={i === atWall ? 'kitchen-wall-line is-at' : 'kitchen-wall-line'} />
        ))}
        {names.map(([x, y], i) => <text key={`n${i}`} x={x} y={y} textAnchor="middle" dominantBaseline="middle" fontSize={i === atWall ? 300 : 220} className="kitchen-wall-name">{wallNames[i]}</text>)}
        {boxes.filter((b) => !b.wallUnit).map((b, i) => (
          <g key={`b${i}`} className={`kitchen-box kitchen-${b.m.kind}`}>
            <rect x={b.x} y={b.y} width={b.w} height={b.h} />
            <text x={b.x + b.w / 2} y={b.y + b.h / 2} textAnchor="middle" dominantBaseline="middle" className="kitchen-box-text" fontSize={110}>
              {b.m.width}
            </text>
          </g>
        ))}
        {boxes.filter((b) => b.wallUnit).map((b, i) => (
          <rect key={`w${i}`} x={b.x} y={b.y} width={b.w} height={b.h} className="kitchen-wallunit" />
        ))}
      </svg>
    </figure>
  );
}
