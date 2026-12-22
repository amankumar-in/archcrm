import { expect, it } from 'vitest';
import { dueDay, indiaDay } from '../src/lib/automation-dates.js';

const long = new Date('2020-01-01T00:00:00Z');
const at = (s: string) => new Date(s);
const ten = { days: 0, time: '10:00' };

it('is due at the chosen time in India, on, before or after the day', () => {
  expect(dueDay('2026-12-25', ten, long, at('2026-12-25T04:29:00Z'))).toBeNull(); // 9:59 am
  expect(dueDay('2026-12-25', ten, long, at('2026-12-25T04:30:00Z'))).toBe('2026-12-25');
  expect(dueDay('2026-12-25', { ...ten, days: -3 }, long, at('2026-12-22T05:00:00Z'))).toBe('2026-12-25');
  expect(dueDay('2026-12-25', { ...ten, days: 7 }, long, at('2027-01-01T05:00:00Z'))).toBe('2026-12-25');
});

it('leaves out moments more than a day old, and those before it was switched on', () => {
  expect(dueDay('2026-12-25', ten, long, at('2026-12-26T04:29:00Z'))).toBe('2026-12-25');
  expect(dueDay('2026-12-25', ten, long, at('2026-12-26T04:30:00Z'))).toBeNull();
  expect(dueDay('2026-12-25', ten, at('2026-12-25T06:00:00Z'), at('2026-12-25T07:00:00Z'))).toBeNull();
});

it('reads a moment as its day in India', () => {
  expect(indiaDay('2026-12-24T19:00:00.000Z')).toBe('2026-12-25');
  expect(indiaDay('2026-12-25')).toBe('2026-12-25');
  for (const v of [null, '', 'soon', 12, '2026-13-45']) expect(indiaDay(v)).toBeNull();
});

it('repeats every year from the first anniversary, over a year end and for 29 February', () => {
  const yearly = { ...ten, yearly: true };
  expect(dueDay('2025-06-10', yearly, long, at('2025-06-10T05:00:00Z'))).toBeNull();
  expect(dueDay('2025-06-10', yearly, long, at('2026-06-10T05:00:00Z'))).toBe('2026-06-10');
  expect(dueDay('2025-01-02', { ...yearly, days: -5 }, long, at('2026-12-28T05:00:00Z'))).toBe('2027-01-02');
  expect(dueDay('2025-12-30', { ...yearly, days: 5 }, long, at('2027-01-04T05:00:00Z'))).toBe('2026-12-30');
  expect(dueDay('2024-02-29', yearly, long, at('2026-02-28T05:00:00Z'))).toBe('2026-02-28');
  expect(dueDay('2024-02-29', yearly, long, at('2028-02-29T05:00:00Z'))).toBe('2028-02-29');
});
