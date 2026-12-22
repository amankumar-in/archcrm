import Button from '@atlaskit/button/new';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorNotice } from '../../components/common';
import { SelectField, TextField } from '../../components/fields';
import { api } from '../../lib/api';
import { feetInchesInput, formatFeetInches, parseLength } from '../../lib/measure';
import { featureKinds, featureLevel, type Room, type RoomFeature } from '../../lib/visits';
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
export function RoomFeatures({ visitId, room, canEdit }: { visitId: string; room: Room; canEdit: boolean }) {
  const queryClient = useQueryClient();
  const list = room.features ?? [];
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const del = async (id: string) => {
    setError(null);
    try {
      await api(`/api/site-visits/${visitId}/rooms/${room.id}/features/${id}`, { method: 'DELETE' });
      await queryClient.invalidateQueries({ queryKey: ['visit', visitId] });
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
                <FeatureForm visitId={visitId} roomId={room.id} feature={x} onDone={() => setEditing(null)} />
              </li>
            ) : (
              <li key={x.id} className="room-feature">
                <span className={`room-feature-kind k-${x.kind}`}>{f.kinds[x.kind] ?? x.kind}</span>
                <span className="room-feature-line">{featureLine(x).split(' · ').slice(1).join(' · ')}</span>
                {canEdit && (
                  <span className="quick-actions">
                    <Button spacing="compact" appearance="subtle" onClick={() => setEditing(x.id)}>{labels.common.edit}</Button>
                    <Button spacing="compact" appearance="subtle" onClick={() => void del(x.id)}>{labels.common.delete}</Button>
                  </span>
                )}
              </li>
            ),
          )}
        </ul>
      )}
      {canEdit &&
        (editing === 'new' ? (
          <FeatureForm visitId={visitId} roomId={room.id} onDone={() => setEditing(null)} />
        ) : (
          <Button spacing="compact" onClick={() => setEditing('new')}>{`+ ${f.add}`}</Button>
        ))}
    </div>
  );
}

function FeatureForm({ visitId, roomId, feature, onDone }: { visitId: string; roomId: string; feature?: RoomFeature; onDone: () => void }) {
  const queryClient = useQueryClient();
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
  const lv = featureLevel[v.kind];
  const sized = !['electrical', 'switchboard', 'plumbing', 'ac', 'gas'].includes(v.kind);
  return (
    <form
      className="feature-form"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        const parsed = { widthFt: parseLength(v.widthFt), heightFt: parseLength(v.heightFt), levelFt: parseLength(v.levelFt), offsetFt: parseLength(v.offsetFt) };
        const bad = Object.fromEntries(Object.entries(parsed).filter(([, n]) => Number.isNaN(n)).map(([k]) => [k, labels.visits.badLength]));
        if (Object.keys(bad).length) return setErrors(bad);
        setSaving(true);
        setErrors({});
        try {
          const body = { kind: v.kind, wall: v.wall ? Number(v.wall) : null, ...parsed, count: Math.max(1, Number(v.count) || 1), notes: v.notes || null };
          await api(feature ? `/api/site-visits/${visitId}/rooms/${roomId}/features/${feature.id}` : `/api/site-visits/${visitId}/rooms/${roomId}/features`, { method: feature ? 'PATCH' : 'POST', json: body });
          await queryClient.invalidateQueries({ queryKey: ['visit', visitId] });
          onDone();
        } catch (err) {
          setErrors({ kind: (err as Error).message });
        } finally {
          setSaving(false);
        }
      }}
    >
      <div className="feature-grid">
        <SelectField id={`ft-kind-${key}`} label={f.kind} options={featureKinds.map((k) => ({ key: k, label: f.kinds[k]! }))} value={v.kind} onChange={(kind) => setV({ ...v, kind: kind ?? 'window' })} error={errors.kind} />
        <SelectField id={`ft-wall-${key}`} label={f.wall} clearable options={Object.entries(f.walls).map(([k, label]) => ({ key: k, label }))} value={v.wall || null} onChange={(wall) => setV({ ...v, wall: wall ?? '' })} hint={f.wallHint} />
        {sized && <TextField id={`ft-w-${key}`} label={f.width} value={v.widthFt} onChange={(widthFt) => setV({ ...v, widthFt })} error={errors.widthFt} autoComplete="off" />}
        {sized && v.kind !== 'beam' && <TextField id={`ft-h-${key}`} label={f.height} value={v.heightFt} onChange={(heightFt) => setV({ ...v, heightFt })} error={errors.heightFt} autoComplete="off" />}
        {lv && <TextField id={`ft-l-${key}`} label={lv === 'drop' ? f.drop : lv === 'sill' ? f.sill : f.atHeight} value={v.levelFt} onChange={(levelFt) => setV({ ...v, levelFt })} error={errors.levelFt} autoComplete="off" />}
        <TextField id={`ft-o-${key}`} label={f.offset} value={v.offsetFt} onChange={(offsetFt) => setV({ ...v, offsetFt })} error={errors.offsetFt} autoComplete="off" />
        <TextField id={`ft-c-${key}`} label={f.count} type="number" value={v.count} onChange={(count) => setV({ ...v, count })} />
        <TextField id={`ft-n-${key}`} label={f.notes} value={v.notes} onChange={(notes) => setV({ ...v, notes })} />
      </div>
      <p className="muted room-help">{labels.visits.lengthHelp}</p>
      <div className="form-actions">
        <Button type="submit" appearance="primary" spacing="compact" isLoading={saving}>{f.save}</Button>
        <Button appearance="subtle" spacing="compact" onClick={onDone}>{labels.common.cancel}</Button>
      </div>
    </form>
  );
}
