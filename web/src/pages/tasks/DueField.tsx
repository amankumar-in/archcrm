import { dayKey } from '../../components/DayPick';
import { WhenField } from '../../components/WhenField';
import { labels } from '../../labels';
import { hasTime } from './due';

const pad = (n: number) => String(n).padStart(2, '0');

/** A task's due date in the shared WhenField. It is stored as an ISO time; a due date with no time is 23:59. */
export function DueField({ value, onChange, label = labels.tasks.board.due, ...rest }: { id: string; value: string | null; onChange: (v: string | null) => void; disabled?: boolean; label?: string; hideLabel?: boolean }) {
  const at = value ? new Date(value) : null;
  const text = at && value ? `${dayKey(at)}${hasTime(value) ? `T${pad(at.getHours())}:${pad(at.getMinutes())}` : ''}` : '';
  return <WhenField {...rest} label={label} timeOptional value={text} onChange={(v) => onChange(v ? new Date(v.includes('T') ? v : `${v}T23:59`).toISOString() : null)} />;
}
