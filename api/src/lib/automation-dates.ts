// When an automation that starts on a date is due (docs/research/automations.md, AUT-001 to AUT-004). India time.
const DAY = 86_400_000;
const IST = 330 * 60_000;

export interface DateRule {
  /** Days from the date: below zero is before it, zero is the day itself. */
  days: number;
  /** Time of day in India, "10:00". */
  time: string;
  yearly?: boolean;
}

/** The day in India, as YYYY-MM-DD, of a date or a moment. Null when it is neither. */
export function indiaDay(v: unknown): string | null {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : new Date(v.getTime() + IST).toISOString().slice(0, 10);
  if (typeof v !== 'string') return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return Number.isNaN(Date.parse(v)) ? null : v;
  return /^\d{4}-\d{2}-\d{2}[T ]/.test(v) ? indiaDay(new Date(v)) : null;
}

/** The moment for one day. */
function momentOf(day: string, rule: DateRule): Date {
  const [h, m] = rule.time.split(':').map(Number);
  return new Date(Date.parse(`${day}T00:00:00Z`) + rule.days * DAY + (h! * 60 + m!) * 60_000 - IST);
}

/** The same day in another year. 29 February is kept on the 28th in years without one. */
function inYear(day: string, year: number): string {
  const rest = day.slice(4);
  const leap = new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1;
  return `${year}${rest === '-02-29' && !leap ? '-02-28' : rest}`;
}

/**
 * The day this rule is due for now, or null. Due means its moment passed less than a day ago, and not before the
 * automation was switched on, so old records are never messaged. The day returned names the run, so it happens once.
 */
export function dueDay(value: unknown, rule: DateRule, since: Date, at: Date): string | null {
  const day = indiaDay(value);
  if (!day) return null;
  const year = Number(day.slice(0, 4));
  const thisYear = at.getUTCFullYear();
  // A yearly date can fall due in the year next to its own once days are added or taken away. The first is a year on.
  const days = rule.yearly ? [thisYear - 1, thisYear, thisYear + 1].filter((y) => y > year).map((y) => inYear(day, y)) : [day];
  return (
    days.find((d) => {
      const moment = momentOf(d, rule).getTime();
      return moment <= at.getTime() && at.getTime() - moment < DAY && moment >= since.getTime();
    }) ?? null
  );
}
