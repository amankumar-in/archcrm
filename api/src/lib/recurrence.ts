// Dates of recurring profiles (invoices and expenses): every N weeks, months or years, keeping the day of the month
// where the month has it.

/** Next date of a recurring profile after this one. */
export function step(d: string, every: number, unit: 'week' | 'month' | 'year') {
  const dt = new Date(`${d}T00:00:00Z`);
  if (unit === 'week') dt.setUTCDate(dt.getUTCDate() + 7 * every);
  else if (unit === 'month') {
    const day = dt.getUTCDate();
    dt.setUTCDate(1);
    dt.setUTCMonth(dt.getUTCMonth() + every);
    const last = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0)).getUTCDate();
    dt.setUTCDate(Math.min(day, last));
  } else dt.setUTCFullYear(dt.getUTCFullYear() + every);
  return dt.toISOString().slice(0, 10);
}
