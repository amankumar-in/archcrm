import Button from '@atlaskit/button/new';
import { Checkbox } from '@atlaskit/checkbox';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import { useState } from 'react';
import { ErrorNotice } from '../../components/common';
import { SelectField, TextField } from '../../components/fields';
import { accessories, autoUnits, depthFor, fits, unitWidths, wardrobeTotals, type Accessory, type Doors, type Fit, type WardrobePlan, type WardrobeUnit } from '../../lib/wardrobe';
import { formatFeetInches, parseLength } from '../../lib/measure';
import { inr0, pickForTier, type Catalogue, type QuoteDetail } from '../../lib/quotations';
import { labels } from '../../labels';
import type { PlannedLine } from './KitchenPlanner';

const t = labels.wardrobe;
const k = labels.kitchen;
const mm = (s: string) => {
  const ft = parseLength(s);
  return ft && ft > 0 ? Math.round(ft * 304.8) : 0;
};
const blank = (room: string, tier: string): WardrobePlan => ({ room, width: '', height: "7'", loft: "2'", doors: 'hinged', tier, extras: [], units: null });

/**
 * The wardrobe planner (IKEA's PAX planner, for Indian made-to-size wardrobes): size, doors, units filled to the width
 * with their inside chosen, a drawn front view, and one line under the room at the quotation's finish. The plan stays
 * on the quotation, so opening the same room again changes its line instead of adding another.
 */
export function WardrobePlanner({
  catalogue,
  tierId,
  saved,
  rooms,
  sections,
  onAdd,
  onClose,
}: {
  catalogue: Catalogue;
  tierId: string;
  saved: WardrobePlan[];
  rooms: QuoteDetail['rooms'];
  sections: string[];
  onAdd: (room: string, lines: PlannedLine[], plan: WardrobePlan) => void;
  onClose: () => void;
}) {
  const firstTier = tierId || catalogue.tiers.find((x) => x.active)?.id || '';
  const [v, setV] = useState<WardrobePlan>(() => saved[0] ?? blank(sections.find((s) => /bed/i.test(s)) ?? rooms.find((r) => /bed/i.test(r.name))?.name ?? t.defaultRoom, firstTier));
  const [error, setError] = useState<string | null>(null);
  const known = [...new Map([...saved.map((s) => s.room), ...sections, ...rooms.map((r) => r.name)].filter(Boolean).map((x) => [x.toLowerCase(), x])).values()];
  const measured = rooms.find((r) => r.name.toLowerCase() === v.room.trim().toLowerCase());
  const width = mm(v.width);
  const height = mm(v.height);
  const loft = mm(v.loft);
  const ready = width >= 600 && height >= 1200;
  const units = ready ? (v.units ?? autoUnits(width, v.doors)) : [];
  const totals = wardrobeTotals(units, height, loft, v.doors, width);
  const item = pickForTier(catalogue.items.filter((i) => i.active), 'Wardrobe', v.tier || null);
  /** A new size or door type fills the units again; choosing an inside or a unit's width keeps the edits. */
  const size = (patch: Partial<WardrobePlan>) => setV((x) => ({ ...x, ...patch, units: null }));
  const setUnits = (next: WardrobeUnit[]) => setV((x) => ({ ...x, units: next }));
  const editUnit = (i: number, patch: Partial<WardrobeUnit>) => setUnits(units.map((u, j) => (j === i ? { ...u, ...patch } : u)));
  /** Another room: its saved plan if it has one, else a fresh one with the same choices. */
  const goRoom = (room: string) => {
    const s = saved.find((x) => x.room.toLowerCase() === room.toLowerCase());
    setV((x) => s ?? { ...x, room, width: '', units: null });
  };

  const add = () => {
    if (!v.room.trim()) return setError(t.needRoom);
    if (!ready) return setError(t.needSize);
    const details = [
      t.sizeLine(formatFeetInches(width / 304.8), formatFeetInches(height / 304.8), loft ? formatFeetInches(loft / 304.8) : '', depthFor(v.doors)),
      `${t.doors[v.doors]}${totals.shutters ? `, ${t.shutters(totals.shutters)}` : ''}${totals.loftShutters ? `, ${t.loftShutters(totals.loftShutters)}` : ''}`,
      units.map((u) => `${t.fits[u.fit]} ${u.width}`).join(', '),
      v.extras.length ? t.with(v.extras.map((x) => t.extras[x]!).join(', ')) : '',
    ]
      .filter(Boolean)
      .join('\n');
    onAdd(v.room.trim(), [{ material: 'Wardrobe', item, description: item?.description ?? t.line, unit: 'sqft', quantity: totals.frontSqft, details }], { ...v, room: v.room.trim(), units: v.units });
  };

  return (
    <ModalDialog onClose={onClose} width="x-large" shouldScrollInViewport>
      <ModalHeader>
        <ModalTitle>{t.title}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="kitchen">
          <div className="kitchen-inputs form">
            <p className="muted">{t.intro}</p>
            {error && <ErrorNotice error={new Error(error)} />}
            <TextField id="wd-room" label={t.room} hint={measured?.lengthFt && measured.widthFt ? t.measured(formatFeetInches(measured.lengthFt), formatFeetInches(measured.widthFt)) : undefined} value={v.room} onChange={(room) => setV((x) => ({ ...x, room }))} />
            {known.length > 0 && (
              <div className="quick-actions" role="group" aria-label={t.rooms}>
                {known.slice(0, 8).map((r) => (
                  <Button key={r} spacing="compact" isSelected={r.toLowerCase() === v.room.trim().toLowerCase()} onClick={() => goRoom(r)}>
                    {r}
                  </Button>
                ))}
              </div>
            )}
            <div className="form-grid form-grid-pair">
              <TextField id="wd-width" label={t.width} hint={k.wallLengthHint} value={v.width} onChange={(x) => size({ width: x })} />
              <TextField id="wd-height" label={t.height} hint={t.heightHint} value={v.height} onChange={(x) => setV((s) => ({ ...s, height: x }))} />
              <TextField id="wd-loft" label={t.loft} hint={t.loftHint} value={v.loft} onChange={(x) => setV((s) => ({ ...s, loft: x }))} />
              <SelectField id="wd-doors" label={t.doorType} hint={t.depth(depthFor(v.doors))} options={(['hinged', 'sliding', 'open'] as Doors[]).map((d) => ({ key: d, label: t.doors[d]! }))} value={v.doors} onChange={(d) => size({ doors: (d ?? 'hinged') as Doors })} />
            </div>
            <SelectField id="wd-tier" label={k.finish} hint={k.finishHint} options={catalogue.tiers.filter((x) => x.active).map((x) => ({ key: x.id, label: x.name }))} value={v.tier || null} onChange={(x) => setV((s) => ({ ...s, tier: x ?? '' }))} />
            <fieldset className="fieldset">
              <legend className="field-legend">{t.accessories}</legend>
              {accessories.map((a) => (
                <Checkbox key={a} label={t.extras[a]} isChecked={v.extras.includes(a)} onChange={(e) => { const on = e.currentTarget.checked; setV((s) => ({ ...s, extras: on ? [...s.extras, a] : s.extras.filter((x: Accessory) => x !== a) })); }} />
              ))}
              <p className="muted">{t.accessoriesNote}</p>
            </fieldset>
          </div>
          <div className="kitchen-plan stack">
            {!ready ? (
              <p className="muted">{t.needSize}</p>
            ) : (
              <>
                <FrontView units={units} height={height} loft={loft} />
                <section className="kitchen-wall-units" aria-label={t.units}>
                  <h3 className="panel-subtitle">{`${t.units} · ${k.runLeft(width - totals.width)}`}</h3>
                  <div className="kitchen-mods">
                    {units.map((u, i) => (
                      <span key={i} className="kitchen-mod">
                        <select aria-label={t.inside(i + 1)} value={u.fit} onChange={(e) => editUnit(i, { fit: e.currentTarget.value as Fit })}>
                          {fits.map((f) => (
                            <option key={f} value={f}>
                              {t.fits[f]}
                            </option>
                          ))}
                        </select>
                        <select aria-label={`${k.width} ${i + 1}`} value={u.width} onChange={(e) => editUnit(i, { width: Number(e.currentTarget.value) })}>
                          {[...new Set([...unitWidths, u.width])].sort((a, b) => a - b).map((w) => (
                            <option key={w} value={w}>
                              {w}
                            </option>
                          ))}
                        </select>
                        <button type="button" className="kitchen-remove" aria-label={k.removeUnit(t.fits[u.fit]!, u.width)} onClick={() => setUnits(units.filter((_, j) => j !== i))}>
                          ×
                        </button>
                      </span>
                    ))}
                    <Button spacing="compact" appearance="subtle" onClick={() => setUnits([...units, { fit: 'shelves', width: 450 }])}>
                      {`+ ${k.addUnit}`}
                    </Button>
                  </div>
                </section>
                <div className="kitchen-totals">
                  <h3 className="panel-subtitle">{t.totals}</h3>
                  <p>{t.front(totals.frontSqft)}</p>
                  <p className="muted">{[totals.shutters ? t.shutters(totals.shutters) : '', totals.loftShutters ? t.loftShutters(totals.loftShutters) : '', totals.drawers ? t.drawers(totals.drawers) : ''].filter(Boolean).join(' · ')}</p>
                  <p>
                    <span className="muted">{`${k.estimate}: `}</span>
                    <span className="strong">{inr0((item?.rate ? Number(item.rate) : 0) * totals.frontSqft)}</span>
                    {!item?.rate && <span className="muted">{` (${t.line} ${k.noRate})`}</span>}
                  </p>
                  <span>
                    <Button onClick={() => setV((s) => ({ ...s, units: null }))}>{k.autoFill}</Button>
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
          {saved.some((s) => s.room.toLowerCase() === v.room.trim().toLowerCase()) ? t.update : k.add}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

/** Front view with the shutters open: the loft on top, and rails, shelves and drawers in each unit. */
function FrontView({ units, height, loft }: { units: WardrobeUnit[]; height: number; loft: number }) {
  const width = units.reduce((s, u) => s + u.width, 0);
  const pad = 120;
  const boxes = units.map((u, i) => ({ ...u, x: units.slice(0, i).reduce((s, b) => s + b.width, 0) }));
  return (
    <figure className="kitchen-drawing">
      <svg viewBox={`${-pad} ${-pad} ${width + pad * 2} ${height + loft + pad * 2 + 120}`} role="img" aria-label={t.frontAlt}>
        {boxes.map((u, i) => {
          const top = loft;
          const inner = { a: u.x + 40, b: u.x + u.width - 40 };
          const rail = (y: number) => <path key={`r${y}`} d={`M${inner.a} ${y}H${inner.b}`} className="wardrobe-rail" />;
          const clothes = (y: number, len: number) => Array.from({ length: Math.max(1, Math.floor((u.width - 160) / 90)) }, (_, j) => <path key={`c${y}-${j}`} d={`M${u.x + 100 + j * 90} ${y}v${len}`} className="wardrobe-cloth" />);
          const shelf = (y: number) => <path key={`s${y}`} d={`M${u.x} ${y}H${u.x + u.width}`} className="wardrobe-shelf" />;
          const drawer = (y: number) => (
            <g key={`d${y}`}>
              <rect x={u.x + 30} y={y} width={u.width - 60} height={180} className="wardrobe-drawer" />
              <path d={`M${u.x + u.width / 2 - 60} ${y + 90}h120`} className="wardrobe-rail" />
            </g>
          );
          return (
            <g key={i} className={u.fit === 'filler' ? 'kitchen-box kitchen-filler' : 'kitchen-box'}>
              {loft > 0 && <rect x={u.x} y={0} width={u.width} height={loft} />}
              <rect x={u.x} y={top} width={u.width} height={height} />
              {u.fit === 'long' && [rail(top + 120), clothes(top + 130, 1350), shelf(top + 1650 < top + height ? top + 1650 : top + height)]}
              {u.fit === 'double' && [rail(top + 120), clothes(top + 130, 800), rail(top + height / 2 + 80), clothes(top + height / 2 + 90, 800)]}
              {u.fit === 'shelves' && Array.from({ length: Math.floor(height / 350) - 1 }, (_, j) => shelf(top + (j + 1) * 350))}
              {u.fit === 'drawers' && [rail(top + 120), clothes(top + 130, 1000), shelf(top + height - 620), ...[600, 400, 200].map((d) => drawer(top + height - d))]}
              {u.fit === 'pullout' && [rail(top + 120), clothes(top + 130, 800), shelf(top + 1050), ...[1250, 1450, 1650, 1850].filter((y) => y < height - 60).map((y) => rail(top + y))]}
              <text x={u.x + u.width / 2} y={top + height + 130} textAnchor="middle" className="kitchen-box-text" fontSize={110}>
                {u.width}
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}
