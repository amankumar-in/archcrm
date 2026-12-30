import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { toast } from '../../components/Toast';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/leads';
import { roomSize } from '../../lib/room-size';
import { visitNumber, type Room } from '../../lib/visits';
import Button from '../../ui/Button';
import { Card } from '../../ui/Card';
import { featureLine } from './RoomFeatures';
import { itemLine } from './RoomItems';

const v = labels.visits;

/** The sizes as a message: one room a line, its openings under it. */
export const roomsText = (name: string, rooms: Room[]) => [name, ...rooms.flatMap((r) => [`${r.name}: ${roomSize(r)}`, ...(r.items ?? []).map((x) => `  - ${x.name}: ${itemLine(x)}`), ...(r.features ?? []).map((x) => `  - ${featureLine(x)}`), ...(r.notes ? [`  ${r.notes}`] : [])])].join('\n');

/** What was measured for this client's job, by visit, newest first: the designer reads it here, not on each visit. */
export function Measurements({ name, leadId, dealId, projectId, contactId }: { name: string; leadId?: string; dealId?: string; projectId?: string; contactId?: string }) {
  const on = projectId ? `projectId=${projectId}` : dealId ? `dealId=${dealId}` : leadId ? `leadId=${leadId}` : `contactId=${contactId}`;
  const q = useQuery({ queryKey: ['visits', 'rooms', on], queryFn: () => api<{ visits: Array<{ id: string; number: number; scheduledAt: string; by: string | null; rooms: Room[] }> }>(`/api/site-visits/measurements?${on}`) });
  return (q.data?.visits ?? []).map((x) => {
    const area = x.rooms.reduce((s, r) => s + (r.lengthFt ?? 0) * (r.widthFt ?? 0), 0);
    return (
      <Card
        key={x.id}
        title={v.measuredOn(formatDate(x.scheduledAt))}
        actions={<Button spacing="compact" onClick={() => void navigator.clipboard.writeText(roomsText(name, x.rooms)).then(() => toast(v.copiedRooms, { kind: 'success' }))}>{v.copyRooms}</Button>}
      >
        <p className="t-detail">
          <Link to={`/app/site-visits/${x.id}`}>{visitNumber(x.number)}</Link>
          {[x.by, v.recorded(x.rooms.length), area ? v.sqft(Math.round(area * 10) / 10) : null].filter(Boolean).map((y) => ` · ${y}`).join('')}
        </p>
        <ul className="room-list">
          {x.rooms.map((r) => (
            <li key={r.id}>
              <div className="room-row">
                <strong>{r.name}</strong>
                <span className="room-size">{roomSize(r)}</span>
                <span className="room-area">{r.lengthFt && r.widthFt ? v.sqft(Math.round(r.lengthFt * r.widthFt * 10) / 10) : ''}</span>
              </div>
              {r.notes && <p className="t-detail">{r.notes}</p>}
              {(r.items ?? []).map((x) => <p key={x.id} className="room-item-line"><strong>{x.name}</strong> <span className="t-detail">{itemLine(x)}</span></p>)}
              {(r.features ?? []).map((f) => <p key={f.id} className="t-detail">{featureLine(f)}</p>)}
            </li>
          ))}
        </ul>
      </Card>
    );
  });
}
