import { useEffect, useRef, useState, type ReactNode } from 'react';
import { labels } from '../labels';
import Button, { IconButton } from '../ui/Button';
import { Float } from '../ui/Float';
import { CalendarIcon, ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon } from '../ui/icons';
import { TextSelect } from './TextSelect';

const pad = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fmt = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
const dayText = (key: string) => {
  const d = new Date(`${key}T00:00`);
  return d.getFullYear() === new Date().getFullYear() ? fmt.format(d) : `${fmt.format(d)} ${d.getFullYear()}`;
};

const toDate = (key: string) => new Date(`${key}T00:00`);
const monthName = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' });
const shortMonth = new Intl.DateTimeFormat('en-IN', { month: 'short' });
const fullDay = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

/** The twelve months of a year, to jump far without pressing an arrow many times. */
function Months({ year, value, onYear, onPick }: { year: number; value: string; onYear: (y: number) => void; onPick: (month: string) => void }) {
  const w = labels.when;
  return (
    <>
      <div className="daycal-head">
        <strong className="fill">{year}</strong>
        <IconButton appearance="subtle" spacing="compact" icon={ChevronLeftIcon} label={w.lastYear} isTooltipDisabled onClick={() => onYear(year - 1)} />
        <IconButton appearance="subtle" spacing="compact" icon={ChevronRightIcon} label={w.nextYear} isTooltipDisabled onClick={() => onYear(year + 1)} />
      </div>
      <div className="daycal-months">
        {Array.from({ length: 12 }, (_, m) => `${year}-${pad(m + 1)}`).map((key) => (
          <button key={key} type="button" className="daycal-cell" aria-pressed={key === value} onClick={() => onPick(key)}>
            {shortMonth.format(toDate(`${key}-01`))}
          </button>
        ))}
      </div>
    </>
  );
}

/** One month, weeks from Monday as in the calendar. Its name opens the months of the year. */
function MonthGrid({ value, min, onPick }: { value: string; min?: string; onPick: (day: string) => void }) {
  const w = labels.when;
  const today = dayKey(new Date());
  const [at, setAt] = useState(value || (min && min > today ? min : today));
  const [months, setMonths] = useState(false);
  const grid = useRef<HTMLDivElement>(null);
  const move = useRef(true);
  useEffect(() => {
    if (move.current) grid.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true });
    move.current = false;
  }, [at, months]);
  const go = (d: Date, focus: boolean) => {
    move.current = focus;
    setAt(dayKey(d));
  };
  const now = toDate(at);
  const byMonth = (n: number, focus = false) => {
    const last = new Date(now.getFullYear(), now.getMonth() + n + 1, 0).getDate();
    go(new Date(now.getFullYear(), now.getMonth() + n, Math.min(now.getDate(), last)), focus);
  };
  if (months)
    return (
      <Months
        year={now.getFullYear()}
        value={at.slice(0, 7)}
        onYear={(y) => byMonth((y - now.getFullYear()) * 12)}
        onPick={(key) => {
          byMonth((Number(key.slice(0, 4)) - now.getFullYear()) * 12 + Number(key.slice(5)) - 1 - now.getMonth(), true);
          setMonths(false);
        }}
      />
    );
  const first = new Date(now.getFullYear(), now.getMonth(), 1);
  const lead = (first.getDay() + 6) % 7;
  const count = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
  return (
    <>
      <div className="daycal-head">
        <span className="fill">
          <button type="button" className="daycal-month" onClick={() => setMonths(true)}>
            {monthName.format(now)}
            <ChevronDownIcon label="" size="small" />
          </button>
        </span>
        <IconButton appearance="subtle" spacing="compact" icon={ChevronLeftIcon} label={w.lastMonth} isTooltipDisabled onClick={() => byMonth(-1)} />
        <IconButton appearance="subtle" spacing="compact" icon={ChevronRightIcon} label={w.nextMonth} isTooltipDisabled onClick={() => byMonth(1)} />
      </div>
      <div
        ref={grid}
        className="daycal-grid"
        role="group"
        aria-label={monthName.format(now)}
        onKeyDown={(e) => {
          const step = steps[e.key];
          if (step) go(new Date(now.getFullYear(), now.getMonth(), now.getDate() + step), true);
          else if (e.key === 'PageUp' || e.key === 'PageDown') byMonth(e.key === 'PageUp' ? -1 : 1, true);
          else return;
          e.preventDefault();
        }}
      >
        {w.days.map((d, i) => <span key={i} className="daycal-wd" aria-hidden="true">{d}</span>)}
        {Array.from({ length: lead }, (_, i) => <span key={`b${i}`} />)}
        {Array.from({ length: count }, (_, i) => `${at.slice(0, 8)}${pad(i + 1)}`).map((key) => (
          <button key={key} type="button" className={key === today ? 'daycal-cell is-today' : 'daycal-cell'} tabIndex={key === at ? 0 : -1} aria-label={fullDay.format(toDate(key))} aria-pressed={key === value} disabled={Boolean(min && key < min)} onClick={() => onPick(key)}>
            {Number(key.slice(8))}
          </button>
        ))}
      </div>
      {!(min && today < min) && <div className="daycal-foot"><Button spacing="compact" onClick={() => onPick(today)}>{w.today}</Button></div>}
    </>
  );
}

/** The words of a date or a month; pressing them opens `children`. */
function Opener({ id, label, text, empty, disabled, children }: { id?: string; label: string; text: string; empty?: boolean; disabled?: boolean; children: (close: () => void) => ReactNode }) {
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <span className={empty ? 'text-select day-pick is-empty' : 'text-select day-pick'}>
      <button
        ref={button}
        id={id}
        type="button"
        className="text-select-btn"
        aria-label={`${label}: ${text}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen(!open)}
      >
        <CalendarIcon label="" />
        <span className="text-select-now">{text}</span>
        <ChevronDownIcon label="" size="small" />
      </button>
      {open && (
        <Float anchor={button} onClose={() => setOpen(false)} className="daycal">
          {children(() => setOpen(false))}
        </Float>
      )}
    </span>
  );
}

/**
 * A date as words, "Wed, 23 Dec". Pressing it opens the calendar; nothing else to press. `value` is "YYYY-MM-DD", or ''
 * for none, which shows `empty`. The calendar is the app's own; the arrow keys and Page Up and Down move in it.
 */
export function DayPick({ id, label, value, onChange, min, empty, disabled }: { id?: string; /** Read out; not shown. */ label: string; value: string; onChange: (day: string) => void; min?: string; empty?: string; disabled?: boolean }) {
  return (
    <Opener id={id} label={label} text={value ? dayText(value) : (empty ?? '')} empty={!value} disabled={disabled}>
      {(close) => (
        <MonthGrid
          value={value}
          min={min}
          onPick={(d) => {
            close();
            onChange(d);
          }}
        />
      )}
    </Opener>
  );
}

/** A month as words, "December 2026". `value` is "YYYY-MM". */
export function MonthPick({ id, label, value, onChange }: { id?: string; label: string; value: string; onChange: (month: string) => void }) {
  const [year, setYear] = useState(Number(value.slice(0, 4)));
  return (
    <Opener id={id} label={label} text={monthName.format(toDate(`${value}-01`))}>
      {(close) => (
        <Months
          year={year}
          value={value}
          onYear={setYear}
          onPick={(m) => {
            close();
            onChange(m);
          }}
        />
      )}
    </Opener>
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
