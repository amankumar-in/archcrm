import { ChevronDownIcon } from '../ui/icons';
import { TextSelect } from './TextSelect';

const pad = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fmt = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
const fmtYear = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const dayText = (key: string) => {
  const d = new Date(`${key}T00:00`);
  return (d.getFullYear() === new Date().getFullYear() ? fmt : fmtYear).format(d);
};

/**
 * A date as words, "Wed, 23 Dec". Pressing it opens the calendar; nothing else to press. `value` is "YYYY-MM-DD", or ''
 * for none, which shows `empty`. The calendar is the device's own, so it works on a phone and from the keyboard.
 */
export function DayPick({ id, label, value, onChange, min, empty, disabled }: { id?: string; /** Read out; not shown. */ label: string; value: string; onChange: (day: string) => void; min?: string; empty?: string; disabled?: boolean }) {
  return (
    <span className={value ? 'text-select day-pick' : 'text-select day-pick is-empty'}>
      <span className="day-pick-text" aria-hidden="true">{value ? dayText(value) : empty}</span>
      <ChevronDownIcon label="" size="small" />
      <input
        id={id}
        type="date"
        aria-label={label}
        value={value}
        min={min}
        disabled={disabled}
        onClick={(e) => {
          // Safari and Chrome open the calendar only from the small icon unless asked.
          try { e.currentTarget.showPicker(); } catch { /* the field itself still takes a typed date */ }
        }}
        onChange={(e) => {
          // A half-typed year ("0002-...") is not a date yet.
          if (e.currentTarget.value >= '2000') onChange(e.currentTarget.value);
        }}
      />
    </span>
  );
}

/** From 7 am to 9 pm, as "HH:MM". */
const times = (step: number) => Array.from({ length: (14 * 60) / step + 1 }, (_, i) => `${pad(7 + Math.floor((i * step) / 60))}:${pad((i * step) % 60)}`);
const HALVES = times(30);
const QUARTERS = times(15);
export const timeText = (t: string) => {
  const [h, m] = t.split(':').map(Number) as [number, number];
  return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'am' : 'pm'}`;
};

/** The time that goes beside it, "11:00 am". With `none`, a time is optional and that is what no time is called. */
export function TimePick({ label, value, onChange, none, quarters }: { label: string; value: string; onChange: (time: string) => void; none?: string; /** Every 15 minutes instead of 30. */ quarters?: boolean }) {
  const list = quarters ? QUARTERS : HALVES;
  const shown = !value || list.includes(value) ? list : [...list, value].sort();
  return <TextSelect label={label} value={value} onChange={onChange} options={[...(none ? [{ key: '', label: none }] : []), ...shown.map((x) => ({ key: x, label: timeText(x) }))]} />;
}
