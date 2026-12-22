import { useRef, useState, type KeyboardEvent } from 'react';
import { Checkbox } from '@atlaskit/checkbox';
import { ErrorNotice, Panel } from '../../components/common';
import { TextField } from '../../components/fields';
import { SendMark } from '../../components/WaitingList';
import { feetInchesInput, formatFeetInches, parseLength } from '../../lib/measure';
import { RefusedError } from '../../lib/outbox';
import { removeAtVisit, roomFields, saveAtVisit, seen, type Mark, type VisitRef } from '../../lib/visit-changes';
import type { Room } from '../../lib/visits';
import { labels } from '../../labels';
import { useIsMobile } from '../../shell/use-is-mobile';
import Button, { IconButton } from '../../ui/Button';
import { AddIcon, EditIcon } from '../../ui/icons';
import { Picks } from '../../ui/Picks';
import { RoomFeatures } from './RoomFeatures';

const v = labels.visits;
// Rooms that do not count in carpet area (RERA): balconies, terraces, utility and dry balcony.
const outsideCarpet = /balcony|terrace|utility/i;
const area = (r: { lengthFt: number | null; widthFt: number | null }) => (r.lengthFt && r.widthFt ? r.lengthFt * r.widthFt : null);
const sqft = (n: number) => v.sqft(Math.round(n * 10) / 10);

/** Rooms and their sizes, taken with a tape in one hand: one line a room, ready for the next as soon as one is added. */
export function Rooms({ visit, rooms, canEdit, onSite }: { visit: VisitRef; rooms: Array<Room & { mark?: Mark }>; canEdit: boolean; /** The visit has started, so the line is open without asking. */ onSite: boolean }) {
  const [opened, setOpened] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const adding = canEdit && (onSite || opened);
  const total = rooms.reduce((s, r) => s + (area(r) ?? 0), 0);
  return (
    <Panel title={v.rooms} actions={canEdit && !adding ? <Button spacing="compact" iconBefore={AddIcon} onClick={() => setOpened(true)}>{v.addRoom}</Button> : total > 0 ? <span className="t-detail">{sqft(total)}</span> : undefined}>
      {rooms.length > 0 && (
        <ul className="room-list">
          {rooms.map((r) => (
            <li key={r.id}>
              {editing === r.id ? (
                <RoomLine visit={visit} room={r} rooms={rooms} onDone={() => setEditing(null)} />
              ) : (
                <div className="room-row">
                  <strong>{r.name}<SendMark mark={r.mark} /></strong>
                  <span className="room-size">{[r.lengthFt, r.widthFt, r.heightFt].some((x) => x != null) ? [r.lengthFt, r.widthFt, r.heightFt].map((x) => (x != null ? formatFeetInches(x) : '?')).join(' × ') : v.notMeasured}</span>
                  <span className="room-area">{area(r) ? sqft(area(r)!) : ''}</span>
                  {canEdit && <IconButton spacing="compact" icon={EditIcon} label={v.editRoom(r.name)} isTooltipDisabled onClick={() => setEditing(r.id)} />}
                </div>
              )}
              {r.notes && editing !== r.id && <p className="t-detail">{r.notes}</p>}
              {editing !== r.id && <RoomFeatures visit={visit} room={r} canEdit={canEdit} />}
            </li>
          ))}
        </ul>
      )}
      {adding && <RoomLine visit={visit} rooms={rooms} />}
    </Panel>
  );
}

const blank = { name: '', lengthFt: '', widthFt: '', heightFt: '', notes: '', inCarpet: true };
type Dim = 'lengthFt' | 'widthFt' | 'heightFt';
const dims: Array<[Dim, string]> = [['lengthFt', v.length], ['widthFt', v.width], ['heightFt', v.height]];

function RoomLine({ visit, room, rooms, onDone }: { visit: VisitRef; room?: Room; rooms: Room[]; onDone?: () => void }) {
  const isMobile = useIsMobile();
  const id = room?.id ?? 'new';
  // What the person saw when they opened it, so a change by someone else in the meantime is noticed.
  const [base] = useState(() => room && seen(room, roomFields));
  const [r, setR] = useState(room ? { name: room.name, lengthFt: feetInchesInput(room.lengthFt), widthFt: feetInchesInput(room.widthFt), heightFt: feetInchesInput(room.heightFt), notes: room.notes ?? '', inCarpet: room.inCarpet ?? true } : blank);
  const [more, setMore] = useState(Boolean(room));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);
  const line = useRef<HTMLFormElement>(null);
  const focus = (key: string) => line.current?.querySelector<HTMLInputElement>(`#room-${key}-${id}`)?.focus();
  const name = (value: string) => setR((s) => ({ ...s, name: value, ...(room ? {} : { inCarpet: !outsideCarpet.test(value) }) }));
  const left = v.commonRooms.filter((x) => !rooms.some((y) => y.name.toLowerCase() === x.toLowerCase()));

  const save = async () => {
    // Never drop a measurement silently: anything we cannot read is an error on that field.
    const parsed = { lengthFt: parseLength(r.lengthFt), widthFt: parseLength(r.widthFt), heightFt: parseLength(r.heightFt) };
    const bad: Record<string, string> = Object.fromEntries(Object.entries(parsed).filter(([, n]) => Number.isNaN(n)).map(([k]) => [k, v.badLength]));
    if (!r.name.trim()) bad.name = v.needRoom;
    if (Object.keys(bad).length) return setErrors(bad);
    setSaving(true);
    setErrors({});
    setError(null);
    const body = { name: r.name.trim(), ...parsed, notes: r.notes || null, inCarpet: r.inCarpet };
    const rid = room?.id ?? crypto.randomUUID();
    try {
      await saveAtVisit(visit, room ? { kind: 'room.edit', method: 'PATCH', path: `/rooms/${rid}`, json: { ...body, base }, about: body.name, key: `room:${rid}` } : { kind: 'room.add', method: 'POST', path: '/rooms', json: { id: rid, ...body }, about: body.name, key: `room:${rid}`, creates: `room:${rid}` });
      if (room) return onDone?.();
      // Ceilings are mostly one height through a flat, so it stays for the next room.
      setR({ ...blank, heightFt: r.heightFt });
      setMore(false);
      if (!isMobile) focus('name');
    } catch (e) {
      if (e instanceof RefusedError && e.fields.length) setErrors(Object.fromEntries(e.fields.map((x) => [x.path, x.message])));
      else setError(e as Error);
    } finally {
      setSaving(false);
    }
  };
  // Enter walks along the line: name, length, width, height, then adds the room.
  const onKeyDown = (e: KeyboardEvent<HTMLFormElement>) => {
    if (e.key !== 'Enter' || !(e.target instanceof HTMLInputElement)) return;
    const order = ['name', ...dims.map(([k]) => k)];
    const at = order.findIndex((k) => (e.target as HTMLInputElement).id === `room-${k}-${id}`);
    if (at < 0 || at === order.length - 1) return;
    e.preventDefault();
    focus(order[at + 1]!);
  };
  return (
    <form ref={line} className="room-line" noValidate onKeyDown={onKeyDown} onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <ErrorNotice error={error} />
      {!room && left.length > 0 && !r.name && <Picks label={v.roomName} options={left.slice(0, 6).map((x) => ({ key: x, label: x }))} value={null} onChange={(x) => { name(x); focus('lengthFt'); }} />}
      <div className="room-boxes">
        <TextField id={`room-name-${id}`} label={v.roomName} value={r.name} onChange={name} error={errors.name} autoComplete="off" suggestions={v.roomSuggestions} />
        {dims.map(([k, label]) => {
          const n = parseLength(r[k]);
          return <TextField key={k} id={`room-${k}-${id}`} label={label} value={r[k]} onChange={(x) => setR((s) => ({ ...s, [k]: x }))} error={errors[k]} autoComplete="off" placeholder={`10'6"`} hint={n && !Number.isNaN(n) && r[k].trim() !== feetInchesInput(n) ? formatFeetInches(n) : undefined} />;
        })}
        {!room && <Button type="submit" appearance="primary" isLoading={saving} isDisabled={!r.name.trim()}>{v.addMedia}</Button>}
      </div>
      {more ? (
        <>
          <TextField id={`room-notes-${id}`} label={v.roomNotes} value={r.notes} onChange={(notes) => setR((s) => ({ ...s, notes }))} />
          <Checkbox label={v.inCarpet} isChecked={r.inCarpet} onChange={(e) => { const inCarpet = e.currentTarget.checked; setR((s) => ({ ...s, inCarpet })); }} />
        </>
      ) : (
        r.name && <div><button type="button" className="lk" onClick={() => setMore(true)}>{v.roomMore}</button></div>
      )}
      {room && (
        <div className="hstack">
          <Button type="submit" spacing="compact" appearance="primary" isLoading={saving}>{labels.common.save}</Button>
          <Button spacing="compact" appearance="subtle" onClick={onDone}>{labels.common.cancel}</Button>
          <span className="fill" />
          <Button spacing="compact" appearance="danger" onClick={() => void removeAtVisit(visit, { kind: 'room.delete', method: 'DELETE', path: `/rooms/${room.id}`, json: { base }, about: room.name, key: `room:${room.id}` }).then(onDone, setError)}>{v.deleteRoom}</Button>
        </div>
      )}
    </form>
  );
}
