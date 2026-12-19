// Calendar helpers. Dates are worked out in the browser's local time (the firm's users are in India).

export type CalendarKind = 'event' | 'visit' | 'task' | 'follow_up';

export interface CalendarItem {
  kind: CalendarKind;
  id: string;
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  type: string;
  status: string | null;
  people: string[];
  location: string | null;
  leadId: string | null;
  dealId: string | null;
}

export interface CalendarEvent {
  id: string;
  title: string;
  type: string;
  startAt: string;
  endAt: string;
  allDay: boolean;
  location: string | null;
  notes: string | null;
  leadId: string | null;
  dealId: string | null;
  ownerId: string | null;
  attendees: string[];
}

export interface BusySlot {
  userId: string;
  name: string;
  kind: 'event' | 'visit' | 'leave';
  title: string | null;
  start: string;
  end: string;
}

export const kinds: CalendarKind[] = ['event', 'visit', 'task', 'follow_up'];

const pad = (n: number) => String(n).padStart(2, '0');

/** YYYY-MM-DD in local time. */
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseDay = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y!, (m ?? 1) - 1, d ?? 1);
};
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const sameDay = (a: Date, b: Date) => dayKey(a) === dayKey(b);

/** Weeks start on Monday, as in Indian office calendars. */
export const startOfWeek = (d: Date) => addDays(d, -((d.getDay() + 6) % 7));

/** The 6×7 grid of days shown for a month. */
export function monthGrid(anchor: Date) {
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const start = startOfWeek(first);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

export function rangeFor(view: string, anchor: Date): { from: Date; to: Date; days: Date[] } {
  if (view === 'week') {
    const start = startOfWeek(anchor);
    const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
    return { from: start, to: addDays(start, 7), days };
  }
  if (view === 'agenda') {
    const start = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
    const days = Array.from({ length: 30 }, (_, i) => addDays(start, i));
    return { from: start, to: addDays(start, 30), days };
  }
  const days = monthGrid(anchor);
  return { from: days[0]!, to: addDays(days[41]!, 1), days };
}

export function shift(view: string, anchor: Date, step: number) {
  if (view === 'week') return addDays(anchor, 7 * step);
  if (view === 'agenda') return addDays(anchor, 30 * step);
  return new Date(anchor.getFullYear(), anchor.getMonth() + step, 1);
}

/** Does the item fall on this day? Multi-day events show on each day they cover. */
export function onDay(item: CalendarItem, day: Date) {
  const dayStart = new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime();
  const dayEnd = dayStart + 86_400_000;
  const s = new Date(item.start).getTime();
  const e = new Date(item.end).getTime();
  if (s === e) return s >= dayStart && s < dayEnd;
  return s < dayEnd && e > dayStart;
}

const timeFmt = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
export const formatTime = (value: string | Date) => timeFmt.format(new Date(value)).replace(' ', '\u00a0');
export const formatRange = (start: string, end: string) => (start === end ? formatTime(start) : `${formatTime(start)} – ${formatTime(end)}`);

const monthFmt = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' });
const dayFmt = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
const shortDayFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });
const weekdayFmt = new Intl.DateTimeFormat('en-IN', { weekday: 'short' });
export const formatMonth = (d: Date) => monthFmt.format(d);
export const formatDay = (d: Date) => dayFmt.format(d);
export const formatShortDay = (d: Date) => shortDayFmt.format(d);
export const formatWeekday = (d: Date) => weekdayFmt.format(d);

/** Local date and time strings for form inputs. */
export const timeKey = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const combine = (day: string, time: string) => new Date(`${day}T${time || '00:00'}`);
