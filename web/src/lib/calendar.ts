// Calendar helpers. Dates are worked out in the browser's local time (the firm's users are in India).

export type CalendarKind = 'event' | 'visit' | 'task' | 'follow_up' | 'stage' | 'delivery';

export interface CalendarItem {
  kind: CalendarKind;
  id: string;
  repeats?: boolean;
  recurrence?: string | null;
  ownerId?: string | null;
  color?: string | null;
  showAs?: string;
  reminders?: number[];
  noClientReminder?: boolean;
  guestContacts?: Array<{ id: string; name: string }>;
  responses?: Record<string, 'yes' | 'no' | 'maybe'>;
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
  client?: string | null;
  phone?: string | null;
  notes?: string | null;
  /** Snags and RFIs shown with the tasks, and the project they open on. */
  workKind?: 'snag' | 'rfi' | 'claim';
  projectId?: string;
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
  projectId?: string | null;
  ownerId: string | null;
  attendees: string[];
  reminderMinutes: number | null;
  recurrence: 'daily' | 'weekdays' | 'weekly' | 'monthly' | 'monthly_nth' | 'yearly' | null;
  recurrenceUntil: string | null;
  recurrenceInterval?: number;
  recurrenceDays?: number[];
  recurrenceCount?: number | null;
  color?: string | null;
  showAs?: 'busy' | 'free';
  visibility?: 'default' | 'public' | 'private';
  timeZone?: string;
  reminders?: number[];
  noClientReminder?: boolean;
  responses?: Record<string, 'yes' | 'no' | 'maybe'>;
}

/** Google's event colours, mapped to ADS accent tokens in calendar.css. */
export const EVENT_COLORS = ['tomato', 'flamingo', 'tangerine', 'banana', 'sage', 'basil', 'peacock', 'blueberry', 'graphite'] as const;

/** Minutes between a time zone and UTC at an instant (IST gives 330). */
export function zoneOffset(at: Date, zone: string) {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(at);
  const g = (k: string) => Number(p.find((x) => x.type === k)?.value ?? 0);
  return Math.round((Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute')) - Math.floor(at.getTime() / 60_000) * 60_000) / 60_000);
}

/** A day and time read in a time zone, as an instant. */
export function zonedInstant(day: string, time: string, zone: string) {
  const [y = 0, m = 1, d = 1] = day.split('-').map(Number);
  const [h = 0, mi = 0] = time.split(':').map(Number);
  const guess = Date.UTC(y, m - 1, d, h, mi);
  return new Date(guess - zoneOffset(new Date(guess), zone) * 60_000);
}

/** An instant shown as a day and time in a time zone. */
export function inZone(at: Date, zone: string) {
  const local = new Date(at.getTime() + zoneOffset(at, zone) * 60_000);
  return { day: local.toISOString().slice(0, 10), time: local.toISOString().slice(11, 16) };
}

/** Which week of the month a date falls in, 1 to 5 (5 is shown as "last"). */
export const nthOfMonth = (d: Date) => Math.ceil(d.getDate() / 7);

export interface BusySlot {
  userId: string;
  name: string;
  kind: 'event' | 'visit' | 'leave';
  title: string | null;
  start: string;
  end: string;
}

export const kinds: CalendarKind[] = ['event', 'visit', 'task', 'follow_up', 'stage', 'delivery'];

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
  if (view === 'day' || view === 'team') {
    const start = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
    return { from: start, to: addDays(start, 1), days: [start] };
  }
  if (view === '3day') {
    const start = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
    return { from: start, to: addDays(start, 3), days: [0, 1, 2].map((i) => addDays(start, i)) };
  }
  if (view === '4day') {
    const start = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
    const days = Array.from({ length: 4 }, (_, i) => addDays(start, i));
    return { from: start, to: addDays(start, 4), days };
  }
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
  if (view === 'year') {
    const start = new Date(anchor.getFullYear(), 0, 1);
    return { from: start, to: new Date(anchor.getFullYear() + 1, 0, 1), days: [start] };
  }
  const days = monthGrid(anchor);
  return { from: days[0]!, to: addDays(days[41]!, 1), days };
}

export function shift(view: string, anchor: Date, step: number) {
  if (view === 'day' || view === 'team') return addDays(anchor, step);
  if (view === 'week') return addDays(anchor, 7 * step);
  if (view === '4day') return addDays(anchor, 4 * step);
  if (view === '3day') return addDays(anchor, 3 * step);
  if (view === 'agenda') return addDays(anchor, 30 * step);
  if (view === 'year') return new Date(anchor.getFullYear() + step, 0, 1);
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

/**
 * The first free hour on a day for a new meeting: from 9 am (or the next half hour today) to 7 pm,
 * stepping by 30 minutes past anything already booked. Null when the day has no free hour left.
 */
export function firstFreeSlot(day: string, busy: Array<{ start: string; end: string }>, minutes = 60): string | null {
  const base = parseDay(day);
  const now = new Date();
  let t = new Date(base.getFullYear(), base.getMonth(), base.getDate(), 9, 0);
  if (sameDay(base, now) && now > t) {
    t = new Date(now);
    t.setSeconds(0, 0);
    t.setMinutes(t.getMinutes() <= 30 ? 30 : 60);
  }
  const close = new Date(base.getFullYear(), base.getMonth(), base.getDate(), 19, 0);
  while (t.getTime() + minutes * 60_000 <= close.getTime()) {
    const end = new Date(t.getTime() + minutes * 60_000);
    const clash = busy.some((b) => new Date(b.start) < end && new Date(b.end) > t);
    if (!clash) return timeKey(t);
    t = new Date(t.getTime() + 30 * 60_000);
  }
  return null;
}

/** "Add to Google Calendar" link for a client invite (no Google account needed on our side). */
export function googleCalendarLink(e: { title: string; start: Date; end: Date; allDay: boolean; location?: string | null; details?: string }) {
  const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const dates = e.allDay ? `${dayKey(e.start).replace(/-/g, '')}/${dayKey(e.end).replace(/-/g, '')}` : `${stamp(e.start)}/${stamp(e.end)}`;
  const params = new URLSearchParams({ action: 'TEMPLATE', text: e.title, dates, ctz: 'Asia/Kolkata' });
  if (e.location) params.set('location', e.location);
  if (e.details) params.set('details', e.details);
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/** The whole day, in 15-minute rows; the grid scrolls to the working morning on open (Google Calendar). */
export const GRID_START_HOUR = 0;
export const GRID_ROWS = 96;

/**
 * Places timed items on the week grid: a starting row, a row span and a lane among items that overlap.
 * Items without a duration (tasks, follow-ups) take two 15-minute rows.
 *
 * Items side by side stop being readable past `maxLanes`. A run that needs more is not cut into slivers: each hour of it
 * becomes one block across the whole column, `crowd` holding everything that starts in that hour, to be listed by name.
 */
export function layoutDay(items: CalendarItem[], day: Date, maxLanes = 2) {
  const origin = new Date(day.getFullYear(), day.getMonth(), day.getDate(), GRID_START_HOUR).getTime();
  // Tasks and follow-ups due within the same half hour share one chip ("3 tasks"), instead of slivers.
  const point = new Map<number, CalendarItem[]>();
  const timed: Array<{ item: CalendarItem; group: CalendarItem[] }> = [];
  for (const i of items.filter((x) => !x.allDay)) {
    if (i.start !== i.end) {
      timed.push({ item: i, group: [i] });
      continue;
    }
    const slot = Math.floor(new Date(i.start).getTime() / 1_800_000);
    point.set(slot, [...(point.get(slot) ?? []), i]);
  }
  for (const group of point.values()) timed.push({ item: group[0]!, group });
  const placed = timed
    .map(({ item, group }) => {
      const s = Math.max(0, Math.floor((new Date(item.start).getTime() - origin) / 900_000));
      const rawEnd = item.start === item.end ? s + 2 : Math.ceil((new Date(item.end).getTime() - origin) / 900_000);
      const startRow = Math.min(s, GRID_ROWS - 1);
      const endRow = Math.max(startRow + 1, Math.min(rawEnd, GRID_ROWS));
      return { item, group, startRow, endRow, lane: 0, lanes: 1, crowd: null as CalendarItem[] | null };
    })
    .sort((a, b) => a.startRow - b.startRow || b.endRow - a.endRow);
  // Group overlapping items into clusters, then give each a lane.
  let cluster: typeof placed = [];
  let clusterEnd = -1;
  const out: typeof placed = [];
  const finish = () => {
    const lanes = Math.max(1, ...cluster.map((p) => p.lane + 1));
    if (lanes <= maxLanes) {
      for (const p of cluster) out.push({ ...p, lanes });
      return;
    }
    const hours = [...new Set(cluster.map((p) => Math.floor(p.startRow / 4)))];
    hours.forEach((hour, i) => {
      const here = cluster.filter((p) => Math.floor(p.startRow / 4) === hour);
      // As tall as what is in it, but never into the next hour's block.
      const next = hours[i + 1];
      const startRow = hour * 4;
      const endRow = Math.min(GRID_ROWS, next === undefined ? Infinity : next * 4, Math.max(startRow + 4, ...here.map((p) => p.endRow)));
      const all = here.flatMap((p) => p.group);
      out.push({ ...here[0]!, startRow, endRow, lane: 0, lanes: 1, crowd: all.length > 1 ? all : null });
    });
  };
  for (const p of placed) {
    if (p.startRow >= clusterEnd && cluster.length) {
      finish();
      cluster = [];
    }
    const laneEnds: number[] = [];
    for (const q of cluster) laneEnds[q.lane] = Math.max(laneEnds[q.lane] ?? 0, q.endRow);
    let lane = laneEnds.findIndex((end) => end <= p.startRow);
    if (lane < 0) lane = laneEnds.length;
    p.lane = lane;
    cluster.push(p);
    clusterEnd = Math.max(clusterEnd, p.endRow);
  }
  if (cluster.length) finish();
  return out.map((p) => ({
    ...p,
    className: `gc-at-${p.startRow + 1} gc-span-${p.endRow - p.startRow} gc-lane-${p.lane}-of-${p.lanes}${p.endRow - p.startRow <= 2 ? ' is-short' : ''}`,
  }));
}

/** Grid row (1-based) for the current time today. */
export function nowRow(at: Date) {
  const minutes = (at.getHours() - GRID_START_HOUR) * 60 + at.getMinutes();
  if (minutes < 0 || minutes >= GRID_ROWS * 15) return null;
  return Math.floor(minutes / 15) + 1;
}

/** Google Calendar's repeat wording, built from the event's date: "Weekly on Wednesday", "Annually on 20 December". */
export function repeatWords(rule: string | null | undefined, day: Date): string {
  const weekday = new Intl.DateTimeFormat('en-IN', { weekday: 'long' }).format(day);
  const dayMonth = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long' }).format(day);
  switch (rule) {
    case 'daily':
      return 'Daily';
    case 'weekdays':
      return 'Every weekday (Monday to Friday)';
    case 'weekly':
      return `Weekly on ${weekday}`;
    case 'monthly':
      return `Monthly on day ${day.getDate()}`;
    case 'monthly_nth': {
      const n = nthOfMonth(day);
      return `Monthly on the ${n >= 5 ? 'last' : ['first', 'second', 'third', 'fourth'][n - 1]} ${weekday}`;
    }
    case 'yearly':
      return `Annually on ${dayMonth}`;
    default:
      return 'Does not repeat';
  }
}
