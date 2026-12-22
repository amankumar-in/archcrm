import { labels } from '../../labels';
import { formatDate, formatDateTime } from '../../lib/leads';

/**
 * A task is due on a day; a time is optional. Without one it is stored as the last minute of that day (the same rule
 * the calendar reads), so it is late only once the day is over.
 */
export const hasTime = (iso: string) => {
  const d = new Date(iso);
  const m = d.getHours() * 60 + d.getMinutes();
  return m !== 0 && m !== 23 * 60 + 59 && d.getSeconds() === 0 && d.getMilliseconds() === 0;
};
export const formatDue = (iso: string) => (hasTime(iso) ? formatDateTime(iso) : formatDate(iso));

export type DueGroup = 'late' | 'today' | 'week' | 'later' | 'none' | 'done';
const ORDER: DueGroup[] = ['late', 'today', 'week', 'later', 'none', 'done'];

/** Where a task sits in a list by due date (Asana and Jira's My tasks): overdue first, finished last. */
export function dueGroup(x: { dueAt: string | null; status: string }, now = Date.now()): { key: DueGroup; order: number; label: string } {
  const day = new Date(now);
  day.setHours(0, 0, 0, 0);
  const at = x.dueAt ? new Date(x.dueAt).getTime() : null;
  const key: DueGroup = x.status === 'done' ? 'done' : at === null ? 'none' : at < now ? 'late' : at < day.getTime() + 86_400_000 ? 'today' : at < day.getTime() + 7 * 86_400_000 ? 'week' : 'later';
  return { key, order: ORDER.indexOf(key), label: labels.tasks.board.dueGroups[key] };
}
