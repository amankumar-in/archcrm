import Button, { IconButton } from '../../ui/Button';
import { CrossIcon, EditIcon } from '../../ui/icons';
import { useState } from 'react';
import { ErrorNotice } from '../../components/common';
import { TextSelect } from '../../components/TextSelect';
import { TextField } from '../../components/fields';
import { SendMark } from '../../components/WaitingList';
import { featureFields, removeAtVisit, saveAtVisit, seen, type Mark, type VisitRef } from '../../lib/visit-changes';
import { feetInchesInput, formatFeetInches, parseLength } from '../../lib/measure';
import { featureKinds, featureLevel, type Room, type RoomFeature } from '../../lib/visits';
import { walkOnEnter } from '../../lib/walk-on-enter';
import { labels } from '../../labels';

const f = labels.visits.features;

/** "Window · wall 2 · 6′ × 4′ · sill 3′ · 2′ from corner" */
export function featureLine(x: RoomFeature) {
  const lv = featureLevel[x.kind];
  return [
    f.kinds[x.kind] ?? x.kind,
    x.wall ? f.line.wall(x.wall) : null,
    x.widthFt != null && x.heightFt != null ? f.line.size(formatFeetInches(x.widthFt), formatFeetInches(x.heightFt)) : x.widthFt != null ? formatFeetInches(x.widthFt) : null,
    x.levelFt != null ? (lv === 'drop' ? f.line.drop : lv === 'sill' ? f.line.sill : f.line.height)(formatFeetInches(x.levelFt)) : null,
    x.offsetFt != null ? f.line.offset(formatFeetInches(x.offsetFt)) : null,
    x.count > 1 ? f.line.count(x.count) : null,
    x.notes,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Doors, windows, beams and service points on a room's walls (magicplan), listed under the room. */
export function RoomFeatures({ visit, room, canEdit }: { visit: VisitRef; room: Room; canEdit: boolean }) {
  const list: Array<RoomFeature & { mark?: Mark }> = room.features ?? [];
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const del = async (x: RoomFeature) => {
    setError(null);
    try {
      await removeAtVisit(visit, { kind: 'feature.delete', method: 'DELETE', path: `/rooms/${room.id}/features/${x.id}`, json: { base: seen(x, featureFields) }, about: `${f.kinds[x.kind] ?? x.kind}, ${room.name}`, key: `feature:${x.id}`, needs: [`room:${room.id}`] });
    } catch (e) {
      setError(e as Error);
    }
  };
  if (!list.length && !canEdit) return null;
  return (
    <div className="room-features" aria-label={f.editFor(room.name)}>
      <ErrorNotice error={error} />
      {list.length > 0 && (
        <ul className="room-feature-list">
          {list.map((x) =>
            editing === x.id ? (
              <li key={x.id}>
                <FeatureForm visit={visit} room={room} feature={x} onDone={() => setEditing(null)} />
              </li>
            ) : (
              <li key={x.id} className="room-feature">
                <span>{f.kinds[x.kind] ?? x.kind}</span>
                <span className="room-feature-line">{featureLine(x).split(' · ').slice(1).join(' · ')}<SendMark mark={x.mark} /></span>
                {canEdit && (
                  <span className="hstack">
                    <IconButton spacing="compact" icon={EditIcon} label={`${labels.common.edit}: ${f.kinds[x.kind] ?? x.kind}`} isTooltipDisabled onClick={() => setEditing(x.id)} />
                    <IconButton spacing="compact" icon={CrossIcon} label={`${labels.common.delete}: ${f.kinds[x.kind] ?? x.kind}`} isTooltipDisabled onClick={() => void del(x)} />
                  </span>
                )}
              </li>
            ),
          )}
        </ul>
      )}
      {canEdit &&
        (editing === 'new' ? (
          <FeatureForm visit={visit} room={room} onDone={() => setEditing(null)} />
        ) : (
          <div><button type="button" className="lk" onClick={() => setEditing('new')}>{f.add}</button></div>
        ))}
    </div>
  );
}

function FeatureForm({ visit, room, feature, onDone }: { visit: VisitRef; room: Room; feature?: RoomFeature; onDone: () => void }) {
  const roomId = room.id;
  const [base] = useState(() => feature && seen(feature, featureFields));
  const key = feature?.id ?? `new-${roomId}`;
  const [v, setV] = useState({
    kind: feature?.kind ?? 'window',
    wall: feature?.wall ? String(feature.wall) : '',
    widthFt: feetInchesInput(feature?.widthFt),
    heightFt: feetInchesInput(feature?.heightFt),
    levelFt: feetInchesInput(feature?.levelFt),
    offsetFt: feetInchesInput(feature?.offsetFt),
    count: String(feature?.count ?? 1),
    notes: feature?.notes ?? '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [more, setMore] = useState(Boolean(feature?.wall || feature?.offsetFt || feature?.notes || (feature?.count ?? 1) > 1));
  const lv = featureLevel[v.kind];
  const sized = !['electrical', 'switchboard', 'plumbing', 'ac', 'gas'].includes(v.kind);
  return (
    <form
      className="feature-form"
      noValidate
      onKeyDown={walkOnEnter}
      onSubmit={async (e) => {
        e.preventDefault();
        const parsed = { widthFt: parseLength(v.widthFt), heightFt: parseLength(v.heightFt), levelFt: parseLength(v.levelFt), offsetFt: parseLength(v.offsetFt) };
        const bad = Object.fromEntries(Object.entries(parsed).filter(([, n]) => Number.isNaN(n)).map(([k]) => [k, labels.visits.badLength]));
        if (Object.keys(bad).length) return setErrors(bad);
        setSaving(true);
        setErrors({});
        try {
          const body = { kind: v.kind, wall: v.wall ? Number(v.wall) : null, ...parsed, count: Math.max(1, Number(v.count) || 1), notes: v.notes || null };
          const id = feature?.id ?? crypto.randomUUID();
          const about = `${f.kinds[v.kind] ?? v.kind}, ${room.name}`;
          const needs = [`room:${roomId}`];
          await saveAtVisit(visit, feature ? { kind: 'feature.edit', method: 'PATCH', path: `/rooms/${roomId}/features/${id}`, json: { ...body, base }, about, key: `feature:${id}`, needs } : { kind: 'feature.add', method: 'POST', path: `/rooms/${roomId}/features`, json: { id, ...body }, about, key: `feature:${id}`, creates: `feature:${id}`, needs });
          onDone();
        } catch (err) {
          setErrors({ kind: (err as Error).message });
        } finally {
          setSaving(false);
        }
      }}
    >
      <div className="feature-line">
        <TextSelect label={f.kind} options={featureKinds.map((k) => ({ key: k, label: f.kinds[k]! }))} value={v.kind} onChange={(kind) => setV({ ...v, kind })} />
        {sized && <TextField id={`ft-w-${key}`} label={f.width} value={v.widthFt} onChange={(widthFt) => setV({ ...v, widthFt })} error={errors.widthFt} autoComplete="off" selectOnFocus placeholder={`4'`} />}
        {sized && v.kind !== 'beam' && <TextField id={`ft-h-${key}`} label={f.height} value={v.heightFt} onChange={(heightFt) => setV({ ...v, heightFt })} error={errors.heightFt} autoComplete="off" selectOnFocus placeholder={`4'`} />}
        {lv && <TextField id={`ft-l-${key}`} label={lv === 'drop' ? f.drop : lv === 'sill' ? f.sill : f.atHeight} value={v.levelFt} onChange={(levelFt) => setV({ ...v, levelFt })} error={errors.levelFt} autoComplete="off" selectOnFocus placeholder={`3'`} />}
      </div>
      {errors.kind && <p className="field-error" role="alert">{errors.kind}</p>}
      {more ? (
        <>
          <div className="feature-line">
            <TextSelect label={f.wall} options={[{ key: '', label: f.anyWall }, ...Object.entries(f.walls).map(([k, label]) => ({ key: k, label }))]} value={v.wall} onChange={(wall) => setV({ ...v, wall })} />
            <TextField id={`ft-o-${key}`} label={f.offset} value={v.offsetFt} onChange={(offsetFt) => setV({ ...v, offsetFt })} error={errors.offsetFt} autoComplete="off" selectOnFocus placeholder={`2'`} />
            <TextField id={`ft-c-${key}`} label={f.count} inputMode="numeric" value={v.count} onChange={(count) => setV({ ...v, count })} />
          </div>
          <TextField id={`ft-n-${key}`} label={f.notes} value={v.notes} onChange={(notes) => setV({ ...v, notes })} />
        </>
      ) : (
        <div><button type="button" className="lk" onClick={() => setMore(true)}>{f.more}</button></div>
      )}
      <div className="form-actions">
        <Button type="submit" appearance="primary" spacing="compact" isLoading={saving}>{f.save}</Button>
        <Button appearance="subtle" spacing="compact" onClick={onDone}>{labels.common.cancel}</Button>
      </div>
    </form>
  );
}
