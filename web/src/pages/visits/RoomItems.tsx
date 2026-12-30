import { useState } from 'react';
import { ErrorNotice } from '../../components/common';
import { TextAreaField, TextField } from '../../components/fields';
import { SendMark } from '../../components/WaitingList';
import { feetInchesInput, formatFeetInches, parseLength } from '../../lib/measure';
import { RefusedError } from '../../lib/outbox';
import { itemsFor, itemTotal, levels, specsFor, type SiteItem } from '../../lib/site-items';
import { itemFields, removeAtVisit, saveAtVisit, seen, type Mark, type VisitRef } from '../../lib/visit-changes';
import type { Room } from '../../lib/visits';
import { units } from '../../lib/quote-math';
import { useFirmKind } from '../../lib/firm-kind';
import { useQuoteCatalogue } from '../../lib/quotations';
import { useSession } from '../../session/SessionProvider';
import { KitchenPlanner, type PlannedLine } from '../quotations/KitchenPlanner';
import { WardrobePlanner } from '../quotations/WardrobePlanner';
import { walkOnEnter } from '../../lib/walk-on-enter';
import { labels } from '../../labels';
import Button, { IconButton } from '../../ui/Button';
import { AddIcon, CrossIcon, EditIcon } from '../../ui/icons';

const t = labels.visits.items;

const unitName = (key: string) => units.find((u) => u.key === key)?.label ?? key;

/** "7′ × 4′ · 28 sq ft · 18mm MR ply, matt laminate · Century" */
export function itemLine(x: SiteItem) {
  const total = itemTotal(x);
  return [
    x.heightFt && x.widthFt ? `${formatFeetInches(x.heightFt)} × ${formatFeetInches(x.widthFt)}${x.count > 1 ? ` × ${x.count}` : ''}` : null,
    `${total.quantity} ${unitName(total.unit)}`,
    x.brand,
    x.material,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** What is to be made in a room, each with its material and size, as the site visit sheet lists it. */
export function RoomItems({ visit, room, canEdit }: { visit: VisitRef; room: Room; canEdit: boolean }) {
  const { can } = useSession();
  const list: Array<SiteItem & { mark?: Mark }> = room.items ?? [];
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const del = async (x: SiteItem) => {
    setError(null);
    try {
      await removeAtVisit(visit, { kind: 'item.delete', method: 'DELETE', path: `/rooms/${room.id}/items/${x.id}`, json: { base: seen(x, itemFields) }, about: `${x.name}, ${room.name}`, key: `item:${x.id}` });
    } catch (e) {
      setError(e as Error);
    }
  };
  // The planners price with the catalogue, which not everyone on site may see.
  const catalogue = useQuoteCatalogue(canEdit && can('quotations.view')).data;
  const kind = useFirmKind();
  const [planner, setPlanner] = useState<'kitchen' | 'wardrobe' | null>(null);
  /** A planner's lines become the room's items, so the quotation can take them without anything typed again. */
  const addPlanned = async (lines: PlannedLine[]) => {
    setPlanner(null);
    setError(null);
    try {
      for (const p of lines) {
        const iid = crypto.randomUUID();
        const json = { id: iid, name: (p.item?.description ?? p.description).slice(0, 120), material: p.details.slice(0, 600) || null, quantity: p.quantity, unit: p.unit, count: 1 };
        await saveAtVisit(visit, { kind: 'item.add', method: 'POST', path: `/rooms/${room.id}/items`, json, about: `${json.name}, ${room.name}`, key: `item:${iid}` });
      }
    } catch (e) {
      setError(e as Error);
    }
  };
  if (!list.length && !canEdit) return null;
  return (
    <div className="room-items" aria-label={t.editFor(room.name)}>
      <ErrorNotice error={error} />
      {list.length > 0 && (
        <ul className="room-item-list">
          {list.map((x) =>
            editing === x.id ? (
              <li key={x.id}><ItemForm visit={visit} room={room} item={x} onDone={() => setEditing(null)} /></li>
            ) : (
              <li key={x.id} className="room-item">
                <span className="fill">
                  <strong>{x.name}<SendMark mark={x.mark} /></strong>
                  <span className="cell-sub">{itemLine(x)}</span>
                </span>
                {canEdit && (
                  <span className="hstack">
                    <IconButton spacing="compact" icon={EditIcon} label={`${labels.common.edit}: ${x.name}`} isTooltipDisabled onClick={() => setEditing(x.id)} />
                    <IconButton spacing="compact" icon={CrossIcon} label={`${labels.common.delete}: ${x.name}`} isTooltipDisabled onClick={() => void del(x)} />
                  </span>
                )}
              </li>
            ),
          )}
        </ul>
      )}
      {canEdit &&
        (editing === 'new' ? (
          <ItemForm visit={visit} room={room} onDone={() => setEditing(null)} />
        ) : (
          <div className="quick-actions">
            <Button spacing="compact" iconBefore={AddIcon} onClick={() => setEditing('new')}>{t.add}</Button>
            {catalogue && kind.planners && /kitchen/i.test(room.name) && <Button spacing="compact" onClick={() => setPlanner('kitchen')}>{labels.quoteEdit.kitchen}</Button>}
            {catalogue && kind.planners && /bed|kid|guest|master|wardrobe|dress/i.test(room.name) && <Button spacing="compact" onClick={() => setPlanner('wardrobe')}>{labels.quoteEdit.wardrobe}</Button>}
          </div>
        ))}
      {planner === 'kitchen' && catalogue && <KitchenPlanner quoteId={`room-${room.id}`} catalogue={catalogue} tierId="" addLabel={t.toRoom} onAdd={(lines) => void addPlanned(lines)} onClose={() => setPlanner(null)} />}
      {planner === 'wardrobe' && catalogue && <WardrobePlanner catalogue={catalogue} tierId="" saved={[]} addLabel={t.toRoom} rooms={[room]} sections={[room.name]} onAdd={(_room, lines) => void addPlanned(lines)} onClose={() => setPlanner(null)} />}
    </div>
  );
}

function ItemForm({ visit, room, item, onDone }: { visit: VisitRef; room: Room; item?: SiteItem; onDone: () => void }) {
  const id = item?.id ?? `new-${room.id}`;
  const [base] = useState(() => item && seen(item, itemFields));
  const [v, setV] = useState({ name: item?.name ?? '', material: item?.material ?? '', brand: item?.brand ?? '', heightFt: item ? feetInchesInput(item.heightFt) : '', widthFt: item ? feetInchesInput(item.widthFt) : '', count: String(item?.count ?? 1) });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);
  const specs = v.name ? specsFor(room.name, v.name) : null;
  const size = { heightFt: parseLength(v.heightFt), widthFt: parseLength(v.widthFt) };
  const count = Math.max(1, Math.round(Number(v.count) || 1));
  const total = !Number.isNaN(size.heightFt ?? 0) && !Number.isNaN(size.widthFt ?? 0) && size.heightFt && size.widthFt ? itemTotal({ ...size, count, quantity: null, unit: null }) : null;
  const left = itemsFor(room.name).filter((x) => !(room.items ?? []).some((y) => y.name.toLowerCase() === x.toLowerCase()));

  const save = async () => {
    const bad: Record<string, string> = Object.fromEntries(Object.entries(size).filter(([, n]) => Number.isNaN(n)).map(([k]) => [k, labels.visits.badLength]));
    if (!v.name.trim()) bad.name = t.need;
    if (Object.keys(bad).length) return setErrors(bad);
    setSaving(true);
    setErrors({});
    setError(null);
    const body = { name: v.name.trim(), material: v.material.trim() || null, brand: v.brand.trim() || null, ...size, count };
    const iid = item?.id ?? crypto.randomUUID();
    try {
      await saveAtVisit(visit, item ? { kind: 'item.edit', method: 'PATCH', path: `/rooms/${room.id}/items/${iid}`, json: { ...body, base }, about: `${body.name}, ${room.name}`, key: `item:${iid}` } : { kind: 'item.add', method: 'POST', path: `/rooms/${room.id}/items`, json: { id: iid, ...body }, about: `${body.name}, ${room.name}`, key: `item:${iid}` });
      onDone();
    } catch (e) {
      if (e instanceof RefusedError && e.fields.length) setErrors(Object.fromEntries(e.fields.map((x) => [x.path, x.message])));
      else setError(e as Error);
    } finally {
      setSaving(false);
    }
  };
  return (
    <form className="item-form" noValidate onKeyDown={walkOnEnter} onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <ErrorNotice error={error} />
      {!item && !v.name && left.length > 0 && (
        <span className="kinds" role="group" aria-label={t.item}>
          {left.slice(0, 8).map((x) => <button key={x} type="button" className="pick" onClick={() => setV({ ...v, name: x })}>{x}</button>)}
        </span>
      )}
      <TextField id={`item-name-${id}`} required label={t.item} value={v.name} onChange={(name) => setV({ ...v, name })} error={errors.name} autoComplete="off" suggestions={itemsFor(room.name)} />
      <div className="item-sizes">
        <TextField id={`item-h-${id}`} label={t.height} value={v.heightFt} onChange={(heightFt) => setV({ ...v, heightFt })} error={errors.heightFt} autoComplete="off" selectOnFocus placeholder={`7'`} />
        <TextField id={`item-w-${id}`} label={t.width} value={v.widthFt} onChange={(widthFt) => setV({ ...v, widthFt })} error={errors.widthFt} autoComplete="off" selectOnFocus placeholder={`6'6"`} />
        <TextField id={`item-n-${id}`} label={t.count} inputMode="numeric" value={v.count} onChange={(x) => setV({ ...v, count: x.replace(/\D/g, '') })} selectOnFocus />
      </div>
      {total && <p className="t-detail">{t.total(total.quantity, unitName(total.unit))}</p>}
      {specs && (
        <span className="kinds" role="group" aria-label={t.ready}>
          {levels.map((l) => <button key={l} type="button" className="pick" aria-pressed={v.material === specs[l]} onClick={() => setV({ ...v, material: specs[l] })}>{l}</button>)}
        </span>
      )}
      <TextAreaField id={`item-mat-${id}`} label={t.material} rows={2} value={v.material} onChange={(material) => setV({ ...v, material })} />
      <TextField id={`item-brand-${id}`} label={t.brand} value={v.brand} onChange={(brand) => setV({ ...v, brand })} autoComplete="off" />
      <div className="form-actions">
        <span className="fill" />
        <Button spacing="compact" appearance="subtle" onClick={onDone}>{labels.common.cancel}</Button>
        <Button type="submit" spacing="compact" appearance="primary" isLoading={saving}>{item ? labels.common.save : t.add}</Button>
      </div>
    </form>
  );
}
